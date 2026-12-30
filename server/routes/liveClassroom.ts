import { Router } from 'express';
import type { Request, Response } from 'express';
import { isValidChatMode } from '../../src/lib/liveClassroomRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  broadcastClassroomSnapshot,
  buildClassroomSnapshot,
  evaluateCallerAccessForSession,
  getClassroomLiveStats,
  getLiveSessionById,
  handleHostModerationAction,
  handleParticipantHandToggle,
  handleParticipantMediaUpdate,
  handleReportClassroomMessage,
  handleSendClassroomChat,
  issueClassroomLiveKitTokenForCaller,
  mintClassroomWsToken,
  resolveClassroomCaller,
  sanitizePublicSessionPreview,
  upsertClassroomParticipant,
} from '../services/liveClassroomService.ts';
import { getLiveKitConfig } from '../services/livekitService.ts';

export const liveClassroomRouter = Router();

const classroomReadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
});

const classroomActionLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 90,
});

const classroomChatLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
});

function getSessionId(req: Request): string {
  return typeof req.params.sessionId === 'string' ? req.params.sessionId.trim() : '';
}

/**
 * Returns public preview metadata for the session plus the caller's server-verified access state.
 * Never leaks participant lists, chat messages, moderation logs, or media tokens when access is denied.
 */
liveClassroomRouter.get(
  '/live-classroom/:sessionId/access',
  classroomReadLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }

      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      const stats = getClassroomLiveStats(session.id);

      if (!evalRes.allowed) {
        const denied = evalRes as {
          allowed: false;
          code: string;
          error: string;
        };
        res.json({
          ok: true,
          session: sanitizePublicSessionPreview(session),
          livekitConfigured: getLiveKitConfig().configured,
          activeParticipantCount: stats.connectedCount,
          access: {
            allowed: false,
            code: denied.code,
            error: denied.error,
          },
        });
        return;
      }

      res.json({
        ok: true,
        session: sanitizePublicSessionPreview(session),
        livekitConfigured: getLiveKitConfig().configured,
        activeParticipantCount: stats.connectedCount,
        access: {
          allowed: true,
          role: evalRes.role,
          isOwner: caller.isExclusiveOwner,
        },
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'ACCESS_CHECK_FAILED',
        error: 'Unable to verify classroom access right now.',
      });
    }
  },
);

liveClassroomRouter.post(
  '/live-classroom/:sessionId/join',
  classroomActionLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }

      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      if (!evalRes.allowed) {
        const denied = evalRes as {
          allowed: false;
          code: string;
          error: string;
          status: number;
        };
        res.status(denied.status).json({
          ok: false,
          code: denied.code,
          error: denied.error,
          session: sanitizePublicSessionPreview(session),
        });
        return;
      }

      upsertClassroomParticipant({
        session,
        caller,
        role: evalRes.role,
      });

      const wsJoinToken = mintClassroomWsToken({
        sessionId: session.id,
        actorKey: caller.actorKey,
        role: evalRes.role,
      });

      broadcastClassroomSnapshot(session.id);
      const snapshot = buildClassroomSnapshot(session.id, caller.actorKey);
      if (!snapshot) {
        res.status(500).json({
          ok: false,
          code: 'SNAPSHOT_ERROR',
          error: 'Unable to initialize classroom state.',
        });
        return;
      }

      res.json({
        ok: true,
        wsJoinToken,
        snapshot,
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'JOIN_FAILED',
        error: 'Unable to join classroom right now.',
      });
    }
  },
);

liveClassroomRouter.get(
  '/live-classroom/:sessionId/state',
  classroomReadLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }
      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      if (!evalRes.allowed) {
        const denied = evalRes as {
          allowed: false;
          code: string;
          error: string;
          status: number;
        };
        res.status(denied.status).json({
          ok: false,
          code: denied.code,
          error: denied.error,
        });
        return;
      }
      upsertClassroomParticipant({ session, caller, role: evalRes.role });
      const snapshot = buildClassroomSnapshot(session.id, caller.actorKey);
      if (!snapshot) {
        res.status(500).json({ ok: false, code: 'SNAPSHOT_ERROR', error: 'Unable to load classroom state.' });
        return;
      }
      res.json({ ok: true, snapshot });
    } catch {
      res.status(500).json({ ok: false, code: 'STATE_ERROR', error: 'Unable to load classroom state.' });
    }
  },
);

liveClassroomRouter.post(
  '/live-classroom/:sessionId/livekit-token',
  classroomActionLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const tokenRes = await issueClassroomLiveKitTokenForCaller({ sessionId, caller });
      if (!tokenRes.ok) {
        const fail = tokenRes as {
          ok: false;
          code: string;
          error: string;
          status: number;
          setupRequired?: boolean;
        };
        res.status(fail.status).json({
          ok: false,
          code: fail.code,
          error: fail.error,
          setupRequired: Boolean(fail.setupRequired),
        });
        return;
      }
      res.json(tokenRes);
    } catch {
      res.status(500).json({
        ok: false,
        code: 'LIVEKIT_TOKEN_ERROR',
        error: 'Unable to issue media room token right now.',
      });
    }
  },
);

liveClassroomRouter.post(
  '/live-classroom/:sessionId/chat',
  classroomChatLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }
      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      if (!evalRes.allowed) {
        const denied = evalRes as { allowed: false; code: string; error: string; status: number };
        res.status(denied.status).json({ ok: false, code: denied.code, error: denied.error });
        return;
      }
      upsertClassroomParticipant({ session, caller, role: evalRes.role });
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = handleSendClassroomChat({
        sessionId: session.id,
        actorKey: caller.actorKey,
        text: body.text,
      });
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }
      res.status(201).json({ ok: true, message: result.message, snapshot: result.snapshot });
    } catch {
      res.status(500).json({ ok: false, code: 'CHAT_FAILED', error: 'Unable to send message right now.' });
    }
  },
);

liveClassroomRouter.post(
  '/live-classroom/:sessionId/chat/:messageId/report',
  classroomActionLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const messageId = typeof req.params.messageId === 'string' ? req.params.messageId.trim() : '';
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }
      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      if (!evalRes.allowed) {
        const denied = evalRes as { allowed: false; code: string; error: string; status: number };
        res.status(denied.status).json({ ok: false, code: denied.code, error: denied.error });
        return;
      }
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = handleReportClassroomMessage({
        sessionId: session.id,
        actorKey: caller.actorKey,
        messageId,
        reason: body.reason,
      });
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, code: 'REPORT_FAILED', error: 'Unable to submit report.' });
    }
  },
);

liveClassroomRouter.post(
  '/live-classroom/:sessionId/hand',
  classroomActionLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }
      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      if (!evalRes.allowed) {
        const denied = evalRes as { allowed: false; code: string; error: string; status: number };
        res.status(denied.status).json({ ok: false, code: denied.code, error: denied.error });
        return;
      }
      upsertClassroomParticipant({ session, caller, role: evalRes.role });
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = handleParticipantHandToggle({
        sessionId: session.id,
        actorKey: caller.actorKey,
        raised: Boolean(body.raised),
      });
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }
      res.json({ ok: true, snapshot: result.snapshot });
    } catch {
      res.status(500).json({ ok: false, code: 'HAND_TOGGLE_FAILED', error: 'Unable to update raised hand state.' });
    }
  },
);

liveClassroomRouter.post(
  '/live-classroom/:sessionId/media',
  classroomActionLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }
      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      if (!evalRes.allowed) {
        const denied = evalRes as { allowed: false; code: string; error: string; status: number };
        res.status(denied.status).json({ ok: false, code: denied.code, error: denied.error });
        return;
      }
      upsertClassroomParticipant({ session, caller, role: evalRes.role });
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await handleParticipantMediaUpdate({
        sessionId: session.id,
        actorKey: caller.actorKey,
        micEnabled: typeof body.micEnabled === 'boolean' ? body.micEnabled : undefined,
        camEnabled: typeof body.camEnabled === 'boolean' ? body.camEnabled : undefined,
        isSpeaking: typeof body.isSpeaking === 'boolean' ? body.isSpeaking : undefined,
      });
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }
      res.json({ ok: true, snapshot: result.snapshot });
    } catch {
      res.status(500).json({ ok: false, code: 'MEDIA_UPDATE_FAILED', error: 'Unable to update media state.' });
    }
  },
);

liveClassroomRouter.post(
  '/live-classroom/:sessionId/moderate',
  classroomActionLimiter,
  async (req: Request, res: Response) => {
    try {
      const sessionId = getSessionId(req);
      const session = getLiveSessionById(sessionId);
      if (!session) {
        res.status(404).json({ ok: false, code: 'SESSION_NOT_FOUND', error: 'Live session not found.' });
        return;
      }
      const ownerTokenHint =
        typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'] : null;
      const caller = await resolveClassroomCaller(req, ownerTokenHint);
      const evalRes = evaluateCallerAccessForSession(caller, session);
      if (!evalRes.allowed) {
        const denied = evalRes as { allowed: false; code: string; error: string; status: number };
        res.status(denied.status).json({ ok: false, code: denied.code, error: denied.error });
        return;
      }
      upsertClassroomParticipant({ session, caller, role: evalRes.role });
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await handleHostModerationAction({
        sessionId: session.id,
        actorKey: caller.actorKey,
        action: typeof body.action === 'string' ? body.action : '',
        targetParticipantId:
          typeof body.targetParticipantId === 'string' ? body.targetParticipantId : undefined,
        messageId: typeof body.messageId === 'string' ? body.messageId : undefined,
        reportId: typeof body.reportId === 'string' ? body.reportId : undefined,
        text: typeof body.text === 'string' ? body.text : undefined,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
        chatMode: isValidChatMode(body.chatMode) ? body.chatMode : undefined,
        reason: typeof body.reason === 'string' ? body.reason : undefined,
      });
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }
      res.json({ ok: true, snapshot: result.snapshot, message: result.message });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'MODERATION_FAILED',
        error: 'Unable to apply moderation control right now.',
      });
    }
  },
);
