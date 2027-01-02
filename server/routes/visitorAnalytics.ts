import { Router } from 'express';
import type { Request, Response } from 'express';
import { isExclusiveOwnerAccount } from '../../src/lib/ownerModerationRules.ts';
import { ACTIVE_VISITOR_WINDOW_MS } from '../../src/lib/visitorAnalyticsRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import {
  getEffectiveConfiguredOwnerEmail,
  verifyOwnerBearerTokenSession,
} from '../services/subscriptionStore.ts';
import {
  getOwnerVisitorAnalyticsSnapshot,
  recordAnonymousHeartbeat,
  recordAnonymousPageView,
} from '../services/visitorAnalyticsService.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const visitorAnalyticsRouter = Router();

const publicTrackingLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
});

const ownerAnalyticsLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

function readProxyCountryHeader(req: Request): string | null {
  const candidates = [
    req.headers['cf-ipcountry'],
    req.headers['x-vercel-ip-country'],
    req.headers['x-appengine-country'],
    req.headers['x-country-code'],
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

async function isRequestFromOwner(req: Request): Promise<boolean> {
  const user = getAuthenticatedUserFromRequest(req);
  if (user && isExclusiveOwnerAccount(user, getEffectiveConfiguredOwnerEmail())) {
    return true;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const ownerSession = await verifyOwnerBearerTokenSession(token);
      if (ownerSession) return true;
    }
  }
  return false;
}

/**
 * Public anonymous page-view ingestion endpoint.
 * Never stores emails, names, passwords, IP addresses, or GPS location.
 */
visitorAnalyticsRouter.post('/analytics/pageview', publicTrackingLimiter, async (req: Request, res: Response) => {
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const currentHost =
      (typeof req.headers['x-forwarded-host'] === 'string' &&
        req.headers['x-forwarded-host'].split(',')[0].trim()) ||
      req.headers.host ||
      null;

    const result = recordAnonymousPageView({
      visitorId: body.visitorId,
      sessionId: body.sessionId,
      path: body.path,
      referrer: body.referrer,
      eventKey: body.eventKey,
      viewportWidth: body.viewportWidth,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
      currentHost,
      countryCodeHeader: readProxyCountryHeader(req),
      isOwnerTraffic: await isRequestFromOwner(req),
    });

    res.json({
      ok: true,
      recorded: result.recorded,
      ...(result.ignoredReason ? { ignored: result.ignoredReason } : {}),
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'ANALYTICS_TRACK_FAILED',
      error: 'Unable to record page view.',
    });
  }
});

/**
 * Public anonymous session heartbeat endpoint (active window = 5 minutes).
 */
visitorAnalyticsRouter.post('/analytics/heartbeat', publicTrackingLimiter, async (req: Request, res: Response) => {
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = recordAnonymousHeartbeat({
      visitorId: body.visitorId,
      sessionId: body.sessionId,
      path: body.path,
      viewportWidth: body.viewportWidth,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
      countryCodeHeader: readProxyCountryHeader(req),
      isOwnerTraffic: await isRequestFromOwner(req),
    });

    res.json({
      ok: true,
      recorded: result.recorded,
      activeWindowSeconds: ACTIVE_VISITOR_WINDOW_MS / 1000,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'ANALYTICS_HEARTBEAT_FAILED',
      error: 'Unable to record heartbeat.',
    });
  }
});

/**
 * Strictly Owner-only Visitor Analytics endpoint.
 * Verified on the server via authorizeOwnerRequest().
 */
visitorAnalyticsRouter.get(
  '/owner/visitor-analytics',
  ownerAnalyticsLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    try {
      const analytics = getOwnerVisitorAnalyticsSnapshot({
        preset: req.query.preset,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
      });
      res.json({
        ok: true,
        analytics,
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'VISITOR_ANALYTICS_FAILED',
        error: 'Unable to load visitor analytics right now.',
      });
    }
  },
);
