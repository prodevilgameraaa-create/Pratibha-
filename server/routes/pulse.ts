import { Router } from 'express';
import type { Request, Response } from 'express';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { recordOwnerAuditLog } from '../services/ownerDashboardService.ts';
import {
  createOwnerPulseAnnouncement,
  deleteNotificationForRecipient,
  getPulseChannelReadiness,
  getPulseOwnerOverview,
  getPulsePreferences,
  listNotificationsForRecipient,
  markAllNotificationsRead,
  markNotificationClicked,
  markNotificationRead,
  recordMeaningfulActivity,
  resolveRecipientKey,
  revokePushSubscription,
  runPulseSchedulerOnce,
  savePushSubscription,
  syncPersonalizedNotificationsForRecipient,
  updatePulsePreferences,
  type PulseRecipientContext,
} from '../services/pulseService.ts';
import { getOrCreateSubscriberSession } from '../services/subscriptionStore.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const pulseRouter = Router();

const pulseReadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 90,
});

const pulseWriteLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 45,
});

const pulseOwnerLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
});

function isSameOriginRequest(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') return true;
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
      error: 'Cross-origin requests are not permitted.',
    });
    return true;
  }
  return false;
}

async function resolveRequestRecipient(req: Request, res: Response): Promise<{
  recipient: PulseRecipientContext;
  sessionToken: string;
} | null> {
  const authUser = getAuthenticatedUserFromRequest(req);
  const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);
  const recipientKey = resolveRecipientKey({
    userId: authUser?.id ?? record.userId ?? null,
    subscriberId: record.subscriberId,
  });
  if (!recipientKey) {
    res.status(401).json({ ok: false, code: 'NO_RECIPIENT', error: 'Unable to identify session.' });
    return null;
  }
  return {
    recipient: {
      recipientKey,
      userId: authUser?.id ?? record.userId ?? null,
      subscriberId: record.subscriberId,
      email: authUser?.email ?? null,
    },
    sessionToken,
  };
}

// ==========================================
// User-scoped PRATIBHA PULSE endpoints
// ==========================================

pulseRouter.get('/pulse/channels', pulseReadLimiter, (_req: Request, res: Response) => {
  res.json({
    ok: true,
    channels: getPulseChannelReadiness(),
  });
});

pulseRouter.get('/pulse/notifications', pulseReadLimiter, async (req: Request, res: Response) => {
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;

    // Generate any newly applicable personalized notifications strictly from real DB records
    await syncPersonalizedNotificationsForRecipient(resolved.recipient).catch(() => undefined);

    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const unreadOnly = req.query.unreadOnly === 'true';
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 50;

    const { notifications, unreadCount } = listNotificationsForRecipient({
      recipientKey: resolved.recipient.recipientKey,
      category,
      unreadOnly,
      limit,
    });

    res.json({
      ok: true,
      notifications,
      unreadCount,
      channels: getPulseChannelReadiness(),
      sessionToken: resolved.sessionToken,
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_FETCH_FAILED', error: 'Unable to load notifications.' });
  }
});

pulseRouter.post('/pulse/notifications/:id/read', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    const updated = markNotificationRead(resolved.recipient.recipientKey, String(req.params.id));
    if (!updated) {
      res.status(404).json({ ok: false, code: 'NOT_FOUND', error: 'Notification not found.' });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_UPDATE_FAILED', error: 'Unable to mark notification read.' });
  }
});

pulseRouter.post('/pulse/notifications/read-all', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    const count = markAllNotificationsRead(resolved.recipient.recipientKey);
    res.json({ ok: true, updatedCount: count });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_UPDATE_FAILED', error: 'Unable to mark all notifications read.' });
  }
});

pulseRouter.post('/pulse/notifications/:id/click', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    markNotificationClicked(resolved.recipient.recipientKey, String(req.params.id));
    recordMeaningfulActivity(resolved.recipient);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_CLICK_FAILED', error: 'Unable to record click.' });
  }
});

pulseRouter.delete('/pulse/notifications/:id', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    const deleted = deleteNotificationForRecipient(resolved.recipient.recipientKey, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ ok: false, code: 'NOT_FOUND', error: 'Notification not found.' });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_DELETE_FAILED', error: 'Unable to delete notification.' });
  }
});

pulseRouter.post('/pulse/activity', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    recordMeaningfulActivity(resolved.recipient);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_ACTIVITY_FAILED', error: 'Unable to update activity.' });
  }
});

pulseRouter.get('/pulse/preferences', pulseReadLimiter, async (req: Request, res: Response) => {
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    res.json({
      ok: true,
      preferences: getPulsePreferences(resolved.recipient),
      channels: getPulseChannelReadiness(),
      sessionToken: resolved.sessionToken,
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_PREFS_FETCH_FAILED', error: 'Unable to load preferences.' });
  }
});

pulseRouter.put('/pulse/preferences', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updated = updatePulsePreferences(resolved.recipient, body);
    if (!updated.ok) {
      res.status(400).json({ ok: false, code: 'INVALID_PREFERENCES', error: updated.error });
      return;
    }
    res.json({
      ok: true,
      preferences: updated.preferences,
      channels: getPulseChannelReadiness(),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_PREFS_UPDATE_FAILED', error: 'Unable to save preferences.' });
  }
});

pulseRouter.post('/pulse/push/subscribe', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      endpoint?: unknown;
      keys?: { p256dh?: unknown; auth?: unknown };
    };
    const result = savePushSubscription({
      recipient: resolved.recipient,
      endpoint: typeof body.endpoint === 'string' ? body.endpoint : '',
      p256dh: typeof body.keys?.p256dh === 'string' ? body.keys.p256dh : '',
      auth: typeof body.keys?.auth === 'string' ? body.keys.auth : '',
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
    });
    if (!result.ok) {
      res.status(400).json({ ok: false, code: 'INVALID_PUSH_SUB', error: result.error });
      return;
    }
    res.json({
      ok: true,
      preferences: getPulsePreferences(resolved.recipient),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PUSH_SUBSCRIBE_FAILED', error: 'Unable to save push subscription.' });
  }
});

pulseRouter.post('/pulse/push/unsubscribe', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as { endpoint?: unknown };
    revokePushSubscription(
      resolved.recipient.recipientKey,
      typeof body.endpoint === 'string' ? body.endpoint : undefined,
    );
    res.json({
      ok: true,
      preferences: getPulsePreferences(resolved.recipient),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PUSH_UNSUBSCRIBE_FAILED', error: 'Unable to remove push subscription.' });
  }
});

pulseRouter.post('/pulse/email/unsubscribe', pulseWriteLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  try {
    const resolved = await resolveRequestRecipient(req, res);
    if (!resolved) return;
    updatePulsePreferences(resolved.recipient, { unsubscribedEmail: true, emailEnabled: false });
    res.json({
      ok: true,
      preferences: getPulsePreferences(resolved.recipient),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'EMAIL_UNSUB_FAILED', error: 'Unable to unsubscribe email.' });
  }
});

// ==========================================
// Owner-only PRATIBHA PULSE Management
// ==========================================

pulseRouter.get('/owner/pulse/overview', pulseOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    res.json({
      ok: true,
      overview: getPulseOwnerOverview(),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_OWNER_FETCH_FAILED', error: 'Unable to load Pulse analytics.' });
  }
});

pulseRouter.post('/owner/pulse/announcements', pulseOwnerLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = await createOwnerPulseAnnouncement({
      rawBody: body,
      ownerEmail: session.ownerEmail || 'owner',
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, code: result.code, error: result.error });
      return;
    }
    recordOwnerAuditLog({
      actorEmail: session.ownerEmail || 'owner',
      actionType: 'PULSE_ANNOUNCEMENT_SENT',
      targetType: 'pulse_campaign',
      targetId: result.campaign.id,
      detailsSummary: `Sent Pulse announcement "${result.campaign.title}" to ${result.campaign.audience} (${result.campaign.totalSent}/${result.campaign.totalTargeted} sent)`,
    });
    res.status(201).json({
      ok: true,
      campaign: result.campaign,
      overview: getPulseOwnerOverview(),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_ANNOUNCE_FAILED', error: 'Unable to send announcement.' });
  }
});

pulseRouter.post('/owner/pulse/run-scheduler', pulseOwnerLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const summary = await runPulseSchedulerOnce();
    recordOwnerAuditLog({
      actorEmail: session.ownerEmail || 'owner',
      actionType: 'PULSE_SCHEDULER_RUN',
      targetType: 'pulse_scheduler',
      targetId: 'manual',
      detailsSummary: `Manual Pulse check: ${summary.inactivitySent} reminders sent, ${summary.inactivitySkipped} skipped, ${summary.renewalSent} renewals checked`,
    });
    res.json({
      ok: true,
      summary,
      overview: getPulseOwnerOverview(),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PULSE_SCHEDULER_FAILED', error: 'Unable to run scheduler check.' });
  }
});
