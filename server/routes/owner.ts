import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  buildOwnerAnalyticsCsv,
  canApproveCaseStudyForPublicDisplay,
  canTransitionLiveSession,
  isExclusiveOwnerAccount,
  validateLiveSessionInput,
} from '../../src/lib/ownerModerationRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  getAuthenticatedUserFromRequest,
  hasExclusiveOwnerAccount,
  logoutAccountSession,
  setAuthCookie,
} from '../services/authService.ts';
import path from 'node:path';
import { createVerifiedSqliteBackup, getDatabaseHealthReport } from '../services/dbBackup.ts';
import { getDb } from '../services/db.ts';
import { getServerIntegrationReadiness } from '../services/runtimeConfig.ts';
import { broadcastLiveSessionEvent } from '../services/liveEventBus.ts';
import {
  broadcastClassroomSnapshot,
  disconnectAllClassroomParticipantsForSessionEnd,
} from '../services/liveClassroomService.ts';
import { issueLiveKitHostToken } from '../services/livekitService.ts';
import {
  listCaseStudiesForOwnerFromDb,
  listLiveQuestionsForOwnerFromDb,
  recordOwnerAuditLog,
} from '../services/ownerDashboardService.ts';
import {
  claimOwnerCredential,
  getEffectiveConfiguredOwnerEmail,
  getOrCreateSubscriberSession,
  getOwnerAuthState,
  getOwnerDashboardSnapshot,
  loginOwnerWithPasscode,
  logoutOwnerBearerToken,
  reviewUpiProofAsAdmin,
  revokeSubscriberProAsOwner,
  verifyAuthenticatedOwnerSession,
  verifyOwnerBearerTokenSession,
} from '../services/subscriptionStore.ts';
import {
  isMerchantAdminKeyConfigured,
  verifyMerchantAdminKey,
} from '../services/upiService.ts';

export const ownerRouter = Router();

const ownerAuthRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 15,
});

const ownerActionRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

function isSameOriginRequest(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') {
    return true;
  }
  try {
    const originHost = new URL(originHeader).host;
    const forwardedHost = req.headers['x-forwarded-host'];
    const hostHeader =
      (typeof forwardedHost === 'string' && forwardedHost.split(',')[0].trim()) ||
      req.headers.host ||
      '';
    return Boolean(originHost && hostHeader && originHost === hostHeader);
  } catch {
    return false;
  }
}

function rejectCrossOrigin(req: Request, res: Response): boolean {
  if (!isSameOriginRequest(req)) {
    res.status(403).json({
      ok: false,
      code: 'FORBIDDEN_ORIGIN',
      error: 'Cross-origin owner requests are not permitted.',
    });
    return true;
  }
  return false;
}

export async function authorizeOwnerRequest(
  req: Request,
  res: Response,
): Promise<{ ownerEmail: string; expiresAt: string; bearerToken: string | null } | null> {
  // Reject any signed-in non-owner account immediately (never elevate student/educator)
  const appUser = getAuthenticatedUserFromRequest(req);
  const configuredOwnerEmail = getEffectiveConfiguredOwnerEmail();
  if (appUser && !isExclusiveOwnerAccount(appUser, configuredOwnerEmail)) {
    res.status(403).json({
      ok: false,
      code: 'OWNER_ACCESS_DENIED',
      error: 'Access Denied: Only the verified platform owner account may access this endpoint.',
    });
    return null;
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const verified = await verifyOwnerBearerTokenSession(token);
      if (verified) {
        if (
          appUser &&
          verified.userId &&
          appUser.id !== verified.userId
        ) {
          res.status(403).json({
            ok: false,
            code: 'OWNER_ACCESS_DENIED',
            error: 'Access Denied: Owner session mismatch.',
          });
          return null;
        }
        return {
          ownerEmail: verified.ownerEmail,
          expiresAt: verified.expiresAt,
          bearerToken: token,
        };
      }
    }
  }

  if (isMerchantAdminKeyConfigured()) {
    const headerKey = req.headers['x-merchant-admin-key'];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const candidate =
      typeof headerKey === 'string' && headerKey.trim()
        ? headerKey
        : typeof body.adminKey === 'string'
          ? body.adminKey
          : '';
    if (candidate && verifyMerchantAdminKey(candidate)) {
      return {
        ownerEmail: configuredOwnerEmail,
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        bearerToken: null,
      };
    }
  }

  if (appUser) {
    res.status(403).json({
      ok: false,
      code: 'OWNER_ACCESS_DENIED',
      error: 'Access Denied: Verified owner session token is required.',
    });
    return null;
  }

  res.status(401).json({
    ok: false,
    code: 'OWNER_AUTH_REQUIRED',
    error: 'Owner authentication is required to view or manage platform controls.',
  });
  return null;
}

ownerRouter.get('/owner/auth-state', async (req: Request, res: Response) => {
  try {
    const appUser = getAuthenticatedUserFromRequest(req);
    const state = await getOwnerAuthState(appUser);
    res.json({
      ok: true,
      ...state,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'OWNER_AUTH_STATE_ERROR',
      error: 'Unable to check owner access state right now.',
    });
  }
});

ownerRouter.post('/owner/setup', ownerAuthRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;

  const currentUser = getAuthenticatedUserFromRequest(req);
  if (currentUser && !isExclusiveOwnerAccount(currentUser, getEffectiveConfiguredOwnerEmail())) {
    res.status(403).json({
      ok: false,
      code: 'OWNER_ACCESS_DENIED',
      error: 'Access Denied: Sign out of student or educator accounts before initializing owner access.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const subSession = await getOrCreateSubscriberSession(req);
    const rawPassword = body.password ?? body.passcode;
    const result = await claimOwnerCredential(
      rawPassword,
      body.ownerEmail,
      body.displayName,
      subSession.record.subscriberId,
    );
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({
        ok: false,
        code: fail.code,
        error: fail.error,
      });
      return;
    }

    setAuthCookie(req, res, result.authToken);
    res.status(201).json({
      ok: true,
      ownerToken: result.ownerToken,
      authToken: result.authToken,
      user: result.user,
      recoveryCode: result.recoveryCode,
      expiresAt: result.expiresAt,
      ownerEmail: result.ownerEmail,
      verifiedRole: result.verifiedRole,
      envManaged: result.envManaged,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'OWNER_SETUP_FAILED',
      error: 'Unable to initialize owner account right now.',
    });
  }
});

ownerRouter.post('/owner/login', ownerAuthRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;

  const currentUser = getAuthenticatedUserFromRequest(req);
  if (currentUser && !isExclusiveOwnerAccount(currentUser, getEffectiveConfiguredOwnerEmail())) {
    res.status(403).json({
      ok: false,
      code: 'OWNER_ACCESS_DENIED',
      error: 'Access Denied: Only the verified PRATIBHA platform owner account may access this console.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const rawPassword = body.password ?? body.passcode;
    const result = await loginOwnerWithPasscode(rawPassword, body.ownerEmail);
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({
        ok: false,
        code: fail.code,
        error: fail.error,
      });
      return;
    }
    if (result.authToken) {
      setAuthCookie(req, res, result.authToken);
    }
    res.json({
      ok: true,
      ownerToken: result.ownerToken,
      authToken: result.authToken,
      user: result.user,
      expiresAt: result.expiresAt,
      ownerEmail: result.ownerEmail,
      verifiedRole: result.verifiedRole,
      envManaged: result.envManaged,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'OWNER_LOGIN_FAILED',
      error: 'Unable to verify owner credentials right now.',
    });
  }
});

ownerRouter.post('/owner/verify-session', ownerAuthRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;

  try {
    const appUser = getAuthenticatedUserFromRequest(req);
    const result = await verifyAuthenticatedOwnerSession(appUser);
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({
        ok: false,
        code: fail.code,
        error: fail.error,
      });
      return;
    }

    res.json({
      ok: true,
      ownerToken: result.ownerToken,
      expiresAt: result.expiresAt,
      ownerEmail: result.ownerEmail,
      verifiedRole: result.verifiedRole,
      envManaged: result.envManaged,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'OWNER_VERIFY_FAILED',
      error: 'Unable to confirm owner session right now.',
    });
  }
});

ownerRouter.post('/owner/logout', ownerActionRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  if (session.bearerToken) {
    logoutOwnerBearerToken(session.bearerToken);
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (body.fullLogout === true) {
    logoutAccountSession(req);
    setAuthCookie(req, res, null);
  }
  recordOwnerAuditLog({
    actorEmail: session.ownerEmail,
    actionType: 'OWNER_LOGOUT',
    targetType: 'owner_sessions',
    targetId: 'session',
    detailsSummary: 'Owner logged out and terminated server session.',
  });
  res.json({ ok: true });
});

ownerRouter.get('/owner/dashboard', ownerActionRateLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    const dashboard = await getOwnerDashboardSnapshot({
      ownerEmail: session.ownerEmail,
      expiresAt: session.expiresAt,
    });
    res.json({ ok: true, dashboard });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'OWNER_DASHBOARD_FAILED',
      error: 'Unable to load owner dashboard right now.',
    });
  }
});

ownerRouter.post('/owner/live-sessions', ownerActionRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const validated = validateLiveSessionInput(req.body);
  if (!validated.ok) {
    res.status(400).json({ ok: false, code: 'INVALID_LIVE_SESSION', error: (validated as { ok: false; error: string }).error });
    return;
  }

  const v = validated.value;
  const id = `live-${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const label = `${v.scheduledDate} · ${v.scheduledTime} IST`;
  const roomName = `pratibha-${id}`;

  const db = getDb();
  db.prepare(`
    INSERT INTO live_sessions (
      id, title, description, topic, category, host_name,
      scheduled_date, scheduled_time, scheduled_at_label, duration_minutes,
      rules_text, status, livekit_room_name, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'PRATIBHA Owner Host', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    v.title,
    v.description,
    v.topic,
    v.category,
    v.scheduledDate,
    v.scheduledTime,
    label,
    v.durationMinutes,
    v.rulesText,
    v.status,
    roomName,
    now,
    now,
  );

  recordOwnerAuditLog({
    actorEmail: session.ownerEmail,
    actionType: 'CREATE_LIVE_SESSION',
    targetType: 'live_session',
    targetId: id,
    detailsSummary: `Created live session "${v.title}" (${v.status}).`,
  });
  broadcastLiveSessionEvent('session_updated', id);

  const dashboard = await getOwnerDashboardSnapshot(session);
  res.status(201).json({ ok: true, sessionId: id, dashboard });
});

ownerRouter.patch('/owner/live-sessions/:sessionId', ownerActionRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const sessionId = typeof req.params.sessionId === 'string' ? req.params.sessionId.trim() : '';
  const db = getDb();
  const existing = db.prepare('SELECT * FROM live_sessions WHERE id = ? LIMIT 1').get(sessionId) as
    | {
        id: string;
        title: string;
        status: 'draft' | 'scheduled' | 'live' | 'paused' | 'ended';
        started_at: string | null;
        paused_at: string | null;
        ended_at: string | null;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const action =
    body.action === 'publish' ||
    body.action === 'go_live' ||
    body.action === 'pause' ||
    body.action === 'resume' ||
    body.action === 'end'
      ? body.action
      : null;

  const now = new Date().toISOString();

  if (action) {
    const transition = canTransitionLiveSession(existing.status, action);
    if (!transition.ok) {
      res.status(400).json({ ok: false, code: 'INVALID_SESSION_TRANSITION', error: (transition as { ok: false; error: string }).error });
      return;
    }

    const nextStartedAt = action === 'go_live' && !existing.started_at ? now : existing.started_at;
    const nextPausedAt = action === 'pause' ? now : action === 'resume' ? null : existing.paused_at;
    const nextEndedAt = action === 'end' ? now : existing.ended_at;

    db.prepare(`
      UPDATE live_sessions
      SET status = ?, started_at = ?, paused_at = ?, ended_at = ?, updated_at = ?
      WHERE id = ?
    `).run(transition.nextStatus, nextStartedAt, nextPausedAt, nextEndedAt, now, sessionId);

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: `LIVE_SESSION_${action.toUpperCase()}`,
      targetType: 'live_session',
      targetId: sessionId,
      detailsSummary: `Transitioned "${existing.title}" from ${existing.status} to ${transition.nextStatus}.`,
    });
    broadcastLiveSessionEvent('session_updated', sessionId);
    if (action === 'end') {
      await disconnectAllClassroomParticipantsForSessionEnd(sessionId);
    } else {
      broadcastClassroomSnapshot(sessionId);
    }
  } else {
    const validated = validateLiveSessionInput(body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, code: 'INVALID_LIVE_SESSION', error: (validated as { ok: false; error: string }).error });
      return;
    }
    const v = validated.value;
    const label = `${v.scheduledDate} · ${v.scheduledTime} IST`;
    db.prepare(`
      UPDATE live_sessions
      SET title = ?, description = ?, topic = ?, category = ?,
          scheduled_date = ?, scheduled_time = ?, scheduled_at_label = ?,
          duration_minutes = ?, rules_text = ?, updated_at = ?
      WHERE id = ?
    `).run(
      v.title,
      v.description,
      v.topic,
      v.category,
      v.scheduledDate,
      v.scheduledTime,
      label,
      v.durationMinutes,
      v.rulesText,
      now,
      sessionId,
    );
    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: 'UPDATE_LIVE_SESSION',
      targetType: 'live_session',
      targetId: sessionId,
      detailsSummary: `Updated session "${v.title}".`,
    });
    broadcastLiveSessionEvent('session_updated', sessionId);
  }

  const dashboard = await getOwnerDashboardSnapshot(session);
  res.json({ ok: true, dashboard });
});

ownerRouter.post(
  '/owner/live-sessions/:sessionId/live-token',
  ownerActionRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const sessionId = typeof req.params.sessionId === 'string' ? req.params.sessionId.trim() : '';
    const db = getDb();
    const row = db
      .prepare('SELECT id, title, livekit_room_name, host_name FROM live_sessions WHERE id = ? LIMIT 1')
      .get(sessionId) as
      | { id: string; title: string; livekit_room_name: string; host_name: string }
      | undefined;

    if (!row) {
      res.status(404).json({ ok: false, error: 'Live session not found.' });
      return;
    }

    const tokenRes = await issueLiveKitHostToken({
      roomName: row.livekit_room_name,
      hostIdentity: `owner_${session.ownerEmail}`,
      hostName: row.host_name || 'PRATIBHA Owner Host',
    });

    if (!tokenRes.ok) {
      const fail = tokenRes as { ok: false; code: string; error: string; setupRequired: true };
      res.status(503).json({
        ok: false,
        code: fail.code,
        error: fail.error,
        setupRequired: true,
      });
      return;
    }

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: 'ISSUE_HOST_LIVEKIT_TOKEN',
      targetType: 'live_session',
      targetId: sessionId,
      detailsSummary: `Issued LiveKit host room token for "${row.title}".`,
    });

    res.json(tokenRes);
  },
);

ownerRouter.post(
  '/owner/live-sessions/:sessionId/announcements',
  ownerActionRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const sessionId = typeof req.params.sessionId === 'string' ? req.params.sessionId.trim() : '';
    const body = (req.body ?? {}) as Record<string, unknown>;
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';
    const pinned = body.pinned !== false;

    if (message.length < 3) {
      res.status(400).json({ ok: false, error: 'Announcement message must be at least 3 characters.' });
      return;
    }

    const db = getDb();
    const exists = db.prepare('SELECT id FROM live_sessions WHERE id = ? LIMIT 1').get(sessionId);
    if (!exists) {
      res.status(404).json({ ok: false, error: 'Live session not found.' });
      return;
    }

    const id = `ann_${crypto.randomBytes(6).toString('hex')}`;
    db.prepare(`
      INSERT INTO live_announcements (id, session_id, message, pinned, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, sessionId, message, pinned ? 1 : 0, new Date().toISOString());

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: 'POST_ANNOUNCEMENT',
      targetType: 'live_session',
      targetId: sessionId,
      detailsSummary: `Broadcasted announcement: "${message.slice(0, 90)}"`,
    });
    broadcastLiveSessionEvent('announcement_posted', sessionId);

    const dashboard = await getOwnerDashboardSnapshot(session);
    res.status(201).json({ ok: true, dashboard });
  },
);

ownerRouter.post(
  '/owner/live-sessions/:sessionId/participants/:participantId/moderate',
  ownerActionRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const sessionId = typeof req.params.sessionId === 'string' ? req.params.sessionId.trim() : '';
    const participantId = typeof req.params.participantId === 'string' ? req.params.participantId.trim() : '';
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action =
      body.action === 'mute_15m' ||
      body.action === 'mute_60m' ||
      body.action === 'unmute' ||
      body.action === 'remove'
        ? body.action
        : null;
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : 'Disruptive conduct';

    if (!action) {
      res.status(400).json({ ok: false, error: 'Valid participant moderation action required.' });
      return;
    }

    const db = getDb();
    const row = db
      .prepare('SELECT id, display_name FROM live_session_participants WHERE id = ? AND session_id = ? LIMIT 1')
      .get(participantId, sessionId) as { id: string; display_name: string } | undefined;

    if (!row) {
      res.status(404).json({ ok: false, error: 'Participant record not found for this session.' });
      return;
    }

    const now = new Date();
    if (action === 'mute_15m' || action === 'mute_60m') {
      const mins = action === 'mute_15m' ? 15 : 60;
      const until = new Date(now.getTime() + mins * 60 * 1000).toISOString();
      db.prepare('UPDATE live_session_participants SET muted_until = ?, muted_reason = ? WHERE id = ?').run(
        until,
        reason,
        participantId,
      );
    } else if (action === 'unmute') {
      db.prepare('UPDATE live_session_participants SET muted_until = NULL, muted_reason = NULL, removed_at = NULL WHERE id = ?').run(
        participantId,
      );
    } else if (action === 'remove') {
      db.prepare('UPDATE live_session_participants SET removed_at = ?, muted_reason = ? WHERE id = ?').run(
        now.toISOString(),
        reason,
        participantId,
      );
    }

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: `PARTICIPANT_${action.toUpperCase()}`,
      targetType: 'participant',
      targetId: participantId,
      detailsSummary: `Applied ${action} to ${row.display_name} in session ${sessionId}.`,
    });
    broadcastLiveSessionEvent('participant_moderated', sessionId);

    const dashboard = await getOwnerDashboardSnapshot(session);
    res.json({ ok: true, dashboard });
  },
);

ownerRouter.post(
  '/owner/questions/:questionId/moderate',
  ownerActionRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const questionId = typeof req.params.questionId === 'string' ? req.params.questionId.trim() : '';
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action =
      body.action === 'approve' ||
      body.action === 'reject' ||
      body.action === 'needs_review' ||
      body.action === 'remove' ||
      body.action === 'pin' ||
      body.action === 'unpin' ||
      body.action === 'answer'
        ? body.action
        : null;

    if (!action) {
      res.status(400).json({ ok: false, error: 'Valid question moderation action is required.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT id, session_id, final_status FROM live_questions WHERE id = ? LIMIT 1')
      .get(questionId) as { id: string; session_id: string; final_status: string } | undefined;

    if (!existing) {
      res.status(404).json({ ok: false, error: 'Question not found.' });
      return;
    }

    const now = new Date().toISOString();
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 280) : '';
    let nextStatus = existing.final_status;

    if (action === 'approve') {
      nextStatus = 'approved';
      db.prepare(`
        UPDATE live_questions
        SET final_status = 'approved', owner_override = 1, user_explanation = NULL, updated_at = ?
        WHERE id = ?
      `).run(now, questionId);
    } else if (action === 'reject') {
      nextStatus = 'rejected';
      const userMsg =
        note ||
        'Your question was held by the session host. Please refine it to focus on the workshop topic and resubmit.';
      db.prepare(`
        UPDATE live_questions
        SET final_status = 'rejected', owner_override = 1, user_explanation = ?, is_pinned = 0, updated_at = ?
        WHERE id = ?
      `).run(userMsg, now, questionId);
    } else if (action === 'needs_review') {
      nextStatus = 'pending';
      db.prepare(`
        UPDATE live_questions
        SET final_status = 'pending', owner_override = 1, user_explanation = ?, is_pinned = 0, updated_at = ?
        WHERE id = ?
      `).run(
        note || 'Moved back to host review queue.',
        now,
        questionId,
      );
    } else if (action === 'remove') {
      nextStatus = 'removed';
      db.prepare(`
        UPDATE live_questions
        SET final_status = 'removed', owner_override = 1, is_pinned = 0, updated_at = ?
        WHERE id = ?
      `).run(now, questionId);
    } else if (action === 'pin' || action === 'unpin') {
      db.prepare('UPDATE live_questions SET is_pinned = ?, updated_at = ? WHERE id = ?').run(
        action === 'pin' ? 1 : 0,
        now,
        questionId,
      );
    } else if (action === 'answer') {
      const answerText = typeof body.hostAnswerText === 'string' ? body.hostAnswerText.trim().slice(0, 1000) : '';
      db.prepare(`
        UPDATE live_questions
        SET is_answered = 1, host_answer_text = COALESCE(NULLIF(?, ''), host_answer_text), final_status = 'approved', updated_at = ?
        WHERE id = ?
      `).run(answerText, now, questionId);
      nextStatus = 'approved';
    }

    db.prepare(`
      INSERT INTO moderation_history (
        id, question_id, session_id, actor_role, action, previous_status, new_status, note, created_at
      ) VALUES (?, ?, ?, 'owner', ?, ?, ?, ?, ?)
    `).run(
      `mh_${crypto.randomBytes(6).toString('hex')}`,
      questionId,
      existing.session_id,
      action,
      existing.final_status,
      nextStatus,
      note || `Owner executed ${action}`,
      now,
    );

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: `QUESTION_${action.toUpperCase()}`,
      targetType: 'live_question',
      targetId: questionId,
      detailsSummary: `Owner marked question ${questionId} with action "${action}".`,
    });
    broadcastLiveSessionEvent('question_updated', existing.session_id);

    const dashboard = await getOwnerDashboardSnapshot(session);
    res.json({ ok: true, dashboard });
  },
);

ownerRouter.post(
  '/owner/case-studies/:caseStudyId/review',
  ownerActionRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const caseStudyId = typeof req.params.caseStudyId === 'string' ? req.params.caseStudyId.trim() : '';
    const body = (req.body ?? {}) as Record<string, unknown>;
    const decision =
      body.decision === 'approve_public' ||
      body.decision === 'keep_private' ||
      body.decision === 'needs_revision'
        ? body.decision
        : null;
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 400) : null;

    if (!decision) {
      res.status(400).json({ ok: false, error: 'Valid case study review decision required.' });
      return;
    }

    const db = getDb();
    const row = db
      .prepare('SELECT * FROM prooffolio_case_studies WHERE id = ? LIMIT 1')
      .get(caseStudyId) as
      | {
          id: string;
          project_title: string;
          creator_public_permission: number;
          ai_supported_by_project: number;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ ok: false, error: 'Case study not found.' });
      return;
    }

    if (decision === 'approve_public') {
      const check = canApproveCaseStudyForPublicDisplay({
        caseStudy: {
          creatorPublicPermission: row.creator_public_permission === 1,
          aiSupportedByProject: row.ai_supported_by_project === 1,
        },
      });
      if (!check.ok) {
        res.status(400).json({ ok: false, code: 'PERMISSION_OR_EVIDENCE_REQUIRED', error: (check as { ok: false; error: string }).error });
        return;
      }
    }

    const nextOwnerStatus =
      decision === 'approve_public'
        ? 'approved_public'
        : decision === 'needs_revision'
          ? 'needs_revision'
          : 'private';

    db.prepare(`
      UPDATE prooffolio_case_studies
      SET owner_status = ?, owner_review_note = ?, updated_at = ?
      WHERE id = ?
    `).run(nextOwnerStatus, note, new Date().toISOString(), caseStudyId);

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: `CASE_STUDY_${decision.toUpperCase()}`,
      targetType: 'case_study',
      targetId: caseStudyId,
      detailsSummary: `Updated case study "${row.project_title}" to ${nextOwnerStatus}.`,
    });

    const dashboard = await getOwnerDashboardSnapshot(session);
    res.json({ ok: true, dashboard });
  },
);

ownerRouter.get('/owner/analytics/export', ownerActionRateLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const startDate =
    typeof req.query.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.startDate)
      ? req.query.startDate
      : undefined;
  const endDate =
    typeof req.query.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.endDate)
      ? req.query.endDate
      : undefined;

  const csv = buildOwnerAnalyticsCsv({
    questions: listLiveQuestionsForOwnerFromDb(),
    caseStudies: listCaseStudiesForOwnerFromDb(),
    startDate,
    endDate,
  });

  recordOwnerAuditLog({
    actorEmail: session.ownerEmail,
    actionType: 'EXPORT_ANALYTICS_CSV',
    targetType: 'analytics',
    targetId: `${startDate || 'all'}_${endDate || 'all'}`,
    detailsSummary: 'Exported moderated Q&A and case study analytics report.',
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="pratibha-owner-analytics.csv"');
  res.send(csv);
});

ownerRouter.post('/owner/review', ownerActionRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const proofId = typeof body.proofId === 'string' ? body.proofId.trim() : '';
  const decision =
    body.decision === 'approve' || body.decision === 'reject' ? body.decision : null;
  const rejectionReason =
    typeof body.rejectionReason === 'string' ? body.rejectionReason.trim() : undefined;

  if (!proofId || !decision) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_REVIEW_REQUEST',
      error: 'Proof ID and decision (approve or reject) are required.',
    });
    return;
  }

  try {
    const result = await reviewUpiProofAsAdmin({
      proofId,
      decision,
      rejectionReason,
    });
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({
        ok: false,
        code: fail.code,
        error: fail.error,
      });
      return;
    }

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: `UPI_PROOF_${decision.toUpperCase()}`,
      targetType: 'upi_proof',
      targetId: proofId,
      detailsSummary: `${decision} UPI UTR ${result.proof.utr} (₹${result.proof.amountInr}).`,
    });

    const dashboard = await getOwnerDashboardSnapshot(session);
    res.json({
      ok: true,
      proof: result.proof,
      dashboard,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'OWNER_REVIEW_FAILED',
      error: 'Unable to review UPI payment proof right now.',
    });
  }
});

ownerRouter.post(
  '/owner/subscribers/:subscriberId/revoke',
  ownerActionRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const subscriberId =
      typeof req.params.subscriberId === 'string' ? req.params.subscriberId.trim() : '';
    if (!/^sub_[a-zA-Z0-9_-]{8,}$/.test(subscriberId)) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_SUBSCRIBER_ID',
        error: 'Valid subscriber ID is required.',
      });
      return;
    }

    try {
      const result = await revokeSubscriberProAsOwner(subscriberId);
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({
          ok: false,
          code: fail.code,
          error: fail.error,
        });
        return;
      }

      const dashboard = await getOwnerDashboardSnapshot(session);
      res.json({ ok: true, dashboard });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'OWNER_REVOKE_FAILED',
        error: 'Unable to revoke subscriber access right now.',
      });
    }
  },
);

ownerRouter.get('/owner/integrations', ownerActionRateLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const report = getServerIntegrationReadiness(Boolean(hasExclusiveOwnerAccount()));
  const databaseHealth = getDatabaseHealthReport();
  res.json({
    ok: true,
    ...report,
    databaseHealth,
  });
});

ownerRouter.post('/owner/database/backup', ownerActionRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    const backup = createVerifiedSqliteBackup();
    const backupName = path.basename(backup.backupFile);
    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: 'OWNER_DB_BACKUP_CREATED',
      targetType: 'database',
      targetId: backupName,
      detailsSummary: `Verified SQLite backup created (${backup.tableCount} tables, ${backup.sizeBytes} bytes, integrity=${backup.integrityCheck}).`,
    });
    res.json({
      ok: true,
      backup: {
        fileName: backupName,
        sizeBytes: backup.sizeBytes,
        integrityCheck: backup.integrityCheck,
        tableCount: backup.tableCount,
        createdAt: backup.createdAt,
      },
      databaseHealth: getDatabaseHealthReport(),
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'BACKUP_FAILED',
      error: 'Unable to create verified database backup right now.',
    });
  }
});
