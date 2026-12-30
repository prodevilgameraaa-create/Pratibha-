import type { NextFunction, Request, Response } from 'express';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isMatchingOrigin(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') {
    // Non-browser clients / same-origin requests without Origin header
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

export function sameOriginMutationGuard(req: Request, res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }
  // External server-to-server webhook is authenticated via raw HMAC signature instead
  if (req.originalUrl.startsWith('/api/subscription/webhook')) {
    next();
    return;
  }
  if (!isMatchingOrigin(req)) {
    res.status(403).json({
      ok: false,
      code: 'FORBIDDEN_ORIGIN',
      error: 'Cross-origin state-changing requests are not permitted.',
    });
    return;
  }
  next();
}
