import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PratibhaState } from '../../src/types/pratibha.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  changePasswordAuthenticated,
  completeRecoveryChallenge,
  getAccountRecoveryStatus,
  getAuthenticatedUserFromRequest,
  issuePasswordResetEmailToken,
  loadUserWorkspace,
  loginAccount,
  logoutAccountSession,
  regenerateRecoveryCodeAuthenticated,
  registerAccount,
  resetPasswordWithEmailToken,
  resetPasswordWithRecoveryCode,
  saveUserWorkspace,
  setAuthCookie,
  verifyRecoveryChallenge,
} from '../services/authService.ts';
import { isSmtpConfigured, sendTransactionalEmail } from '../services/emailService.ts';
import {
  bindSubscriberSessionToUser,
  getOrCreateSubscriberSession,
} from '../services/subscriptionStore.ts';

export const authRouter = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
  message: 'Too many authentication attempts. Please wait a minute before trying again.',
});

const recoveryRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many recovery attempts. Please wait 15 minutes before trying again.',
});

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

authRouter.get('/auth/me', (req: Request, res: Response) => {
  const user = getAuthenticatedUserFromRequest(req);
  res.json({
    ok: true,
    user,
  });
});

authRouter.post('/auth/register', authRateLimiter, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const subSession = await getOrCreateSubscriberSession(req);
    const result = registerAccount({
      email: body.email,
      password: body.password,
      displayName: body.displayName,
      role: body.role,
      currentSubscriberId: subSession.record.subscriberId,
      initialWorkspace:
        body.initialWorkspace && typeof body.initialWorkspace === 'object'
          ? (body.initialWorkspace as PratibhaState)
          : null,
    });

    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }

    setAuthCookie(req, res, result.authToken);
    res.status(201).json({
      ok: true,
      user: result.user,
      recoveryCode: result.recoveryCode,
      authToken: result.authToken,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'REGISTER_FAILED',
      error: 'Unable to create account right now.',
    });
  }
});

authRouter.post('/auth/login', authRateLimiter, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const result = loginAccount({
      email: body.email,
      password: body.password,
    });
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }

    setAuthCookie(req, res, result.authToken);
    const boundSub = await bindSubscriberSessionToUser(req, res, result.user.subscriberId);
    const workspace = loadUserWorkspace(result.user.id);

    res.json({
      ok: true,
      user: result.user,
      authToken: result.authToken,
      workspace,
      sessionToken: boundSub.sessionToken,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'LOGIN_FAILED',
      error: 'Unable to sign in right now.',
    });
  }
});

authRouter.post('/auth/logout', (req: Request, res: Response) => {
  logoutAccountSession(req);
  setAuthCookie(req, res, null);
  res.json({ ok: true });
});

authRouter.post('/auth/forgot-password', recoveryRateLimiter, async (req: Request, res: Response) => {
  if (!isSmtpConfigured()) {
    res.status(503).json({
      ok: false,
      code: 'SMTP_NOT_CONFIGURED',
      error:
        'Email password reset is not configured yet. Please reset your password using your PRATIBHA Account ID and private recovery code.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const issued = issuePasswordResetEmailToken(body.email);
  if (!issued.ok) {
    const fail = issued as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }

  if (issued.token) {
    const appBase = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const sent = await sendTransactionalEmail({
      to: issued.email,
      subject: 'PRATIBHA Password Reset Request',
      text: [
        'We received a request to reset your PRATIBHA account password.',
        `Reset token (expires in 1 hour): ${issued.token}`,
        `Open: ${appBase}/forgot-password`,
        'If you did not request this, you can safely ignore this email.',
      ].join('\n\n'),
    });
    if (!sent.ok) {
      res.status(502).json({
        ok: false,
        code: sent.code,
        error: 'Unable to send reset email right now. Please try again later or use your Account ID and Recovery Code.',
      });
      return;
    }
  }

  res.json({
    ok: true,
    message: 'If an account matches that email, a password reset link has been sent.',
  });
});

// Two-step Account ID + Private Recovery Code flow
authRouter.post('/auth/recovery/verify', recoveryRateLimiter, (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = verifyRecoveryChallenge({
    accountId: body.accountId,
    recoveryCode: body.recoveryCode,
    clientIp: getClientIp(req),
  });
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({
    ok: true,
    recoveryToken: result.recoveryToken,
    expiresAt: result.expiresAt,
  });
});

authRouter.post('/auth/recovery/complete', recoveryRateLimiter, (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = completeRecoveryChallenge({
    recoveryToken: body.recoveryToken,
    newPassword: body.newPassword,
    confirmPassword: body.confirmPassword,
  });
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  // Clear auth cookie on the current browser too after revoking all server sessions
  setAuthCookie(req, res, null);
  res.json({
    ok: true,
    message: 'Your password has been updated and all prior sessions have been signed out.',
  });
});

authRouter.get('/account/recovery-status', (req: Request, res: Response) => {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Sign in required.' });
    return;
  }
  const status = getAccountRecoveryStatus(user.id);
  if (!status) {
    res.status(404).json({ ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Account not found.' });
    return;
  }
  res.json({ ok: true, status });
});

authRouter.post('/account/recovery-code/regenerate', authRateLimiter, (req: Request, res: Response) => {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Sign in required.' });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = regenerateRecoveryCodeAuthenticated({
    userId: user.id,
    currentPassword: body.currentPassword,
  });
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({
    ok: true,
    recoveryCode: result.recoveryCode,
    status: result.status,
  });
});

authRouter.post('/auth/reset-password', recoveryRateLimiter, (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = body.resetToken
    ? resetPasswordWithEmailToken({
        resetToken: body.resetToken,
        newPassword: body.newPassword,
      })
    : resetPasswordWithRecoveryCode({
        email: body.email,
        recoveryCode: body.recoveryCode,
        newPassword: body.newPassword,
        clientIp: getClientIp(req),
      });
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  setAuthCookie(req, res, null);
  res.json({ ok: true });
});

authRouter.post('/auth/change-password', authRateLimiter, (req: Request, res: Response) => {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Sign in required.' });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const result = changePasswordAuthenticated({
    userId: user.id,
    currentPassword: body.currentPassword,
    newPassword: body.newPassword,
  });
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({ ok: true });
});

authRouter.get('/account/workspace', (req: Request, res: Response) => {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Sign in to sync progress.' });
    return;
  }
  try {
    const workspace = loadUserWorkspace(user.id);
    res.json({ ok: true, workspace });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'WORKSPACE_LOAD_FAILED',
      error: 'Unable to load synced workspace.',
    });
  }
});

authRouter.put('/account/workspace', (req: Request, res: Response) => {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Sign in to save cloud progress.' });
    return;
  }
  const body = req.body as { workspace?: PratibhaState } | undefined;
  if (!body?.workspace || typeof body.workspace !== 'object') {
    res.status(400).json({ ok: false, code: 'INVALID_WORKSPACE', error: 'Invalid workspace payload.' });
    return;
  }
  try {
    saveUserWorkspace(user.id, body.workspace, user.displayName);
    res.json({ ok: true, syncedAt: new Date().toISOString() });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'WORKSPACE_SAVE_FAILED',
      error: 'Unable to save workspace progress to server database.',
    });
  }
});
