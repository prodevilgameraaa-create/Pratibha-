import {
  getInMemoryAuthToken,
  setInMemoryAuthToken,
  setInMemorySessionToken,
} from './aiClient.ts';
import type {
  AccountRecoveryStatus,
  AuthUser,
  PratibhaState,
  TestingFeedbackPayload,
} from '../types/pratibha.ts';

export class AuthApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'AUTH_ERROR', status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function requestAuth<T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PUT'; body?: unknown },
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const authToken = getInMemoryAuthToken();
  if (authToken) {
    headers['x-pratibha-auth'] = authToken;
  }

  const res = await fetch(path, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const json = (await res.json().catch(() => null)) as
    | (T & { ok: true })
    | { ok: false; code?: string; error?: string }
    | null;

  if (!res.ok || !json || !json.ok) {
    const err = json && !json.ok ? json : null;
    throw new AuthApiError(
      err?.error || `Request failed (${res.status}). Please retry.`,
      err?.code || 'AUTH_ERROR',
      res.status,
    );
  }

  return json;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const res = await requestAuth<{ user: AuthUser | null }>('/api/auth/me', {
    method: 'GET',
  });
  return res.user ?? null;
}

export async function registerAccountClient(payload: {
  email: string;
  password: string;
  displayName?: string;
  role?: 'student' | 'educator';
  initialWorkspace?: PratibhaState;
}): Promise<{ user: AuthUser; recoveryCode: string }> {
  const res = await requestAuth<{
    user: AuthUser;
    recoveryCode: string;
    authToken?: string;
  }>('/api/auth/register', {
    method: 'POST',
    body: payload,
  });

  if (typeof res.authToken === 'string' && res.authToken) {
    setInMemoryAuthToken(res.authToken);
  }
  return { user: res.user, recoveryCode: res.recoveryCode };
}

export async function loginAccountClient(payload: {
  email: string;
  password: string;
}): Promise<{
  user: AuthUser;
  workspace: PratibhaState | null;
}> {
  const res = await requestAuth<{
    user: AuthUser;
    authToken?: string;
    sessionToken?: string;
    workspace: PratibhaState | null;
  }>('/api/auth/login', {
    method: 'POST',
    body: payload,
  });

  if (typeof res.authToken === 'string' && res.authToken) {
    setInMemoryAuthToken(res.authToken);
  }
  if (typeof res.sessionToken === 'string' && res.sessionToken) {
    setInMemorySessionToken(res.sessionToken);
  }

  return {
    user: res.user,
    workspace: res.workspace ?? null,
  };
}

export async function logoutAccountClient(): Promise<void> {
  try {
    await requestAuth<{ ok: true }>('/api/auth/logout', { method: 'POST', body: {} });
  } finally {
    setInMemoryAuthToken(null);
  }
}

export async function verifyRecoveryChallengeClient(payload: {
  accountId: string;
  recoveryCode: string;
}): Promise<{ recoveryToken: string; expiresAt: string }> {
  const res = await requestAuth<{ recoveryToken: string; expiresAt: string }>(
    '/api/auth/recovery/verify',
    {
      method: 'POST',
      body: payload,
    },
  );
  return {
    recoveryToken: res.recoveryToken,
    expiresAt: res.expiresAt,
  };
}

export async function completeRecoveryChallengeClient(payload: {
  recoveryToken: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ message: string }> {
  const res = await requestAuth<{ message: string }>('/api/auth/recovery/complete', {
    method: 'POST',
    body: payload,
  });
  setInMemoryAuthToken(null);
  return { message: res.message };
}

export async function fetchAccountRecoveryStatus(): Promise<AccountRecoveryStatus> {
  const res = await requestAuth<{ status: AccountRecoveryStatus }>(
    '/api/account/recovery-status',
    { method: 'GET' },
  );
  return res.status;
}

export async function regenerateRecoveryCodeClient(payload: {
  currentPassword: string;
}): Promise<{ recoveryCode: string; status: AccountRecoveryStatus }> {
  const res = await requestAuth<{ recoveryCode: string; status: AccountRecoveryStatus }>(
    '/api/account/recovery-code/regenerate',
    {
      method: 'POST',
      body: payload,
    },
  );
  return {
    recoveryCode: res.recoveryCode,
    status: res.status,
  };
}

export async function resetPasswordWithRecoveryClient(payload: {
  email: string;
  recoveryCode: string;
  newPassword: string;
}): Promise<void> {
  await requestAuth<{ ok: true }>('/api/auth/reset-password', {
    method: 'POST',
    body: payload,
  });
}

export async function changePasswordClient(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await requestAuth<{ ok: true }>('/api/auth/change-password', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchCloudWorkspace(): Promise<PratibhaState | null> {
  const res = await requestAuth<{ workspace: PratibhaState | null }>('/api/account/workspace', {
    method: 'GET',
  });
  return res.workspace ?? null;
}

export async function saveCloudWorkspace(workspace: PratibhaState): Promise<string> {
  const res = await requestAuth<{ syncedAt: string }>('/api/account/workspace', {
    method: 'PUT',
    body: { workspace },
  });
  return res.syncedAt;
}

export async function submitTestingFeedbackClient(
  payload: TestingFeedbackPayload,
): Promise<{ feedbackId: string; createdAt: string }> {
  const res = await requestAuth<{ feedbackId: string; createdAt: string }>('/api/testing/feedback', {
    method: 'POST',
    body: payload,
  });
  return {
    feedbackId: res.feedbackId,
    createdAt: res.createdAt,
  };
}
