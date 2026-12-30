import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  emptyBusinessLearningState,
  mergeBusinessLearningStates,
  mergeMentorMessages,
  sanitizeBusinessLearningState,
  sanitizeMentorMessages,
  type BusinessLearningStateSync,
  type InvestmentChatMessageSync,
} from '../../src/lib/businessLearningSyncRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getDb } from '../services/db.ts';
import { getOrCreateSubscriberSession } from '../services/subscriptionStore.ts';

export const businessLearningRouter = Router();

const learningReadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

const learningWriteLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

async function resolveActor(
  req: Request,
  res: Response,
): Promise<{ actorKey: string; userId: string | null }> {
  const user = getAuthenticatedUserFromRequest(req);
  if (user) {
    return { actorKey: `u:${user.id}`, userId: user.id };
  }
  const sub = await getOrCreateSubscriberSession(req, res);
  return { actorKey: `s:${sub.record.subscriberId}`, userId: null };
}

function loadBusinessState(actorKey: string): {
  state: BusinessLearningStateSync;
  updatedAt: string | null;
} {
  const db = getDb();
  const row = db
    .prepare('SELECT state_json, updated_at FROM business_learning_progress WHERE actor_key = ?')
    .get(actorKey) as { state_json?: string; updated_at?: string } | undefined;
  if (!row?.state_json) {
    return { state: emptyBusinessLearningState(), updatedAt: null };
  }
  try {
    return {
      state: sanitizeBusinessLearningState(JSON.parse(row.state_json)),
      updatedAt: row.updated_at ?? null,
    };
  } catch {
    return { state: emptyBusinessLearningState(), updatedAt: null };
  }
}

function saveBusinessState(
  actorKey: string,
  userId: string | null,
  rawState: unknown,
): { state: BusinessLearningStateSync; updatedAt: string } {
  const db = getDb();
  const clean = sanitizeBusinessLearningState(rawState);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO business_learning_progress (actor_key, user_id, state_json, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(actor_key) DO UPDATE SET
      user_id = COALESCE(excluded.user_id, business_learning_progress.user_id),
      state_json = excluded.state_json,
      updated_at = excluded.updated_at
  `).run(actorKey, userId, JSON.stringify(clean), now);
  return { state: clean, updatedAt: now };
}

function loadMentorMessages(actorKey: string): {
  messages: InvestmentChatMessageSync[];
  updatedAt: string | null;
} {
  const db = getDb();
  const row = db
    .prepare('SELECT messages_json, updated_at FROM investment_mentor_history WHERE actor_key = ?')
    .get(actorKey) as { messages_json?: string; updated_at?: string } | undefined;
  if (!row?.messages_json) {
    return { messages: [], updatedAt: null };
  }
  try {
    return {
      messages: sanitizeMentorMessages(JSON.parse(row.messages_json)),
      updatedAt: row.updated_at ?? null,
    };
  } catch {
    return { messages: [], updatedAt: null };
  }
}

function saveMentorMessages(
  actorKey: string,
  userId: string | null,
  rawMessages: unknown,
): { messages: InvestmentChatMessageSync[]; updatedAt: string } {
  const db = getDb();
  const clean = sanitizeMentorMessages(rawMessages);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO investment_mentor_history (actor_key, user_id, messages_json, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(actor_key) DO UPDATE SET
      user_id = COALESCE(excluded.user_id, investment_mentor_history.user_id),
      messages_json = excluded.messages_json,
      updated_at = excluded.updated_at
  `).run(actorKey, userId, JSON.stringify(clean), now);
  return { messages: clean, updatedAt: now };
}

// Fetch caller's server-saved business learning progress and investment mentor history
businessLearningRouter.get('/business-learning', learningReadLimiter, async (req: Request, res: Response) => {
  try {
    const { actorKey } = await resolveActor(req, res);
    const biz = loadBusinessState(actorKey);
    const chat = loadMentorMessages(actorKey);
    res.json({
      ok: true,
      state: biz.state,
      messages: chat.messages,
      updatedAt: biz.updatedAt ?? chat.updatedAt,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'BUSINESS_LEARNING_LOAD_FAILED',
      error: 'Unable to load saved business learning progress from the server.',
    });
  }
});

// Save business learning progress atomically
businessLearningRouter.put('/business-learning', learningWriteLimiter, async (req: Request, res: Response) => {
  try {
    const { actorKey, userId } = await resolveActor(req, res);
    const body = (req.body ?? {}) as { state?: unknown };
    if (!body.state || typeof body.state !== 'object') {
      res.status(400).json({ ok: false, code: 'INVALID_STATE', error: 'Invalid business learning payload.' });
      return;
    }
    const saved = saveBusinessState(actorKey, userId, body.state);
    res.json({ ok: true, state: saved.state, updatedAt: saved.updatedAt });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'BUSINESS_LEARNING_SAVE_FAILED',
      error: 'Unable to save business learning progress to the server.',
    });
  }
});

// Save investment mentor chat history (capped at 40 sanitized messages)
businessLearningRouter.put('/business-learning/mentor-history', learningWriteLimiter, async (req: Request, res: Response) => {
  try {
    const { actorKey, userId } = await resolveActor(req, res);
    const body = (req.body ?? {}) as { messages?: unknown };
    if (!Array.isArray(body.messages)) {
      res.status(400).json({ ok: false, code: 'INVALID_MESSAGES', error: 'Messages must be an array.' });
      return;
    }
    const saved = saveMentorMessages(actorKey, userId, body.messages);
    res.json({ ok: true, messages: saved.messages, updatedAt: saved.updatedAt });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'MENTOR_HISTORY_SAVE_FAILED',
      error: 'Unable to save mentor chat history to the server.',
    });
  }
});

// Safe idempotent migration: merges legacy localStorage data with server state without overwriting
businessLearningRouter.post('/business-learning/migrate', learningWriteLimiter, async (req: Request, res: Response) => {
  try {
    const { actorKey, userId } = await resolveActor(req, res);
    const body = (req.body ?? {}) as { state?: unknown; messages?: unknown };
    const existingBiz = loadBusinessState(actorKey);
    const existingChat = loadMentorMessages(actorKey);

    const mergedState = body.state
      ? mergeBusinessLearningStates(existingBiz.state, sanitizeBusinessLearningState(body.state))
      : existingBiz.state;
    const mergedMessages = Array.isArray(body.messages)
      ? mergeMentorMessages(existingChat.messages, sanitizeMentorMessages(body.messages))
      : existingChat.messages;

    const savedBiz = saveBusinessState(actorKey, userId, mergedState);
    const savedChat = saveMentorMessages(actorKey, userId, mergedMessages);
    res.json({
      ok: true,
      state: savedBiz.state,
      messages: savedChat.messages,
      updatedAt: savedBiz.updatedAt,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'MIGRATION_FAILED',
      error: 'Unable to migrate local progress to the server.',
    });
  }
});
