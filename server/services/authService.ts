import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Request, Response } from 'express';
import {
  ACCOUNT_ID_ALPHABET,
  RECOVERY_CODE_ALPHABET,
  maskAccountIdForLog,
  normalizeEmail,
  sanitizeDisplayName,
  validateAccountIdFormat,
  validatePasswordPair,
  validatePasswordStrength,
  validateRecoveryCodeFormat,
} from '../../src/lib/authAndSyncRules.ts';
import { enforceSafeSignupRole } from '../../src/lib/ownerModerationRules.ts';
import { DEFAULT_ACHIEVEMENTS } from '../../src/lib/missionRules.ts';
import { validateOwnerPasscodeInput } from '../../src/lib/subscriptionRules.ts';
import { normalizeWebsiteProjectState } from '../../src/lib/websiteBuilderRules.ts';
import type {
  AccountRecoveryStatus,
  Achievement,
  AppPreferences,
  AuthUser,
  Earning,
  EarningHubWorkspaceData,
  FocusSession,
  MissionDraft,
  PortfolioProject,
  PratibhaState,
  ProjectMentorPlan,
  RecoveryCodeStatus,
  Submission,
} from '../../src/types/pratibha.ts';
import { getDb } from './db.ts';
import {
  getConfiguredOwnerEmail,
  isMerchantAdminKeyConfigured,
  verifyMerchantAdminKey,
} from './upiService.ts';

function normalizeStoredUserRole(role: string): AuthUser['role'] {
  if (role === 'owner') return 'owner';
  if (role === 'educator') return 'educator';
  return 'student';
}

const AUTH_COOKIE_NAME = 'pratibha_auth_sid';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const RECOVERY_CHALLENGE_TTL_MS = 1000 * 60 * 10; // 10 minutes
const RECOVERY_ATTEMPT_WINDOW_MS = 1000 * 60 * 15; // 15 minutes
const MAX_RECOVERY_FAILURES_PER_PAIR = 5;
const MAX_RECOVERY_FAILURES_PER_ACCOUNT = 10;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const GENERIC_RECOVERY_ERROR =
  'Account ID or recovery code could not be verified. Check your details and try again.';

function hashSecret(raw: string, salt: string): string {
  return crypto.scryptSync(raw, salt, 64, SCRYPT_PARAMS).toString('hex');
}

function verifySecret(raw: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(raw, salt, 64, SCRYPT_PARAMS);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const DUMMY_HASH = hashSecret('pratibha-constant-time-dummy-secret', DUMMY_SALT);

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function randomFromAlphabet(alphabet: string, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[crypto.randomInt(alphabet.length)];
  }
  return out;
}

export function generateUniqueAccountId(): string {
  const db = getDb();
  const check = db.prepare('SELECT 1 FROM users WHERE account_id = ? LIMIT 1');
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = `PRA-${randomFromAlphabet(ACCOUNT_ID_ALPHABET, 4)}-${randomFromAlphabet(ACCOUNT_ID_ALPHABET, 4)}`;
    if (!check.get(candidate)) return candidate;
  }
  throw new Error('Unable to generate a unique PRATIBHA Account ID.');
}

function generateRecoveryCode(): string {
  const g1 = randomFromAlphabet(RECOVERY_CODE_ALPHABET, 4);
  const g2 = randomFromAlphabet(RECOVERY_CODE_ALPHABET, 4);
  const g3 = randomFromAlphabet(RECOVERY_CODE_ALPHABET, 4);
  const g4 = randomFromAlphabet(RECOVERY_CODE_ALPHABET, 4);
  return `PRTB-${g1}-${g2}-${g3}-${g4}`;
}

function makeRetiredRecoverySentinel(): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashSecret(crypto.randomBytes(32).toString('hex'), salt);
  return { salt, hash };
}

function normalizeRecoveryStatus(raw: string | null | undefined): RecoveryCodeStatus {
  if (raw === 'used') return 'used';
  if (raw === 'revoked') return 'revoked';
  return 'active';
}

function recordSafePasswordEvent(params: {
  userId: string;
  eventType: 'password_reset' | 'password_change' | 'recovery_regenerated' | 'recovery_failed';
  outcome: 'success' | 'failed';
  method: string;
  accountId: string;
  ownerEmail?: string | null;
}): void {
  const db = getDb();
  const now = new Date().toISOString();
  const masked = maskAccountIdForLog(params.accountId);
  db.prepare(`
    INSERT INTO password_resets (id, user_id, used_at, event_type, outcome, method, account_id_masked)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    `pr_${crypto.randomBytes(6).toString('hex')}`,
    params.userId,
    now,
    params.eventType,
    params.outcome,
    params.method,
    masked,
  );

  if (params.ownerEmail) {
    const actionMap: Record<typeof params.eventType, string> = {
      password_reset: 'OWNER_PASSWORD_RESET',
      password_change: 'OWNER_PASSWORD_CHANGED',
      recovery_regenerated: 'OWNER_RECOVERY_CODE_REGENERATED',
      recovery_failed: 'OWNER_RECOVERY_ATTEMPT_FAILED',
    };
    const detailMap: Record<typeof params.eventType, string> = {
      password_reset: `Owner password reset completed via ${params.method} (${masked}); all prior sessions revoked.`,
      password_change: `Owner password changed while authenticated (${masked}).`,
      recovery_regenerated: `Owner generated a new private recovery code (${masked}); previous code revoked.`,
      recovery_failed: `Failed owner recovery verification attempt (${masked}).`,
    };
    db.prepare(`
      INSERT INTO owner_audit_logs (id, actor_email, action_type, target_type, target_id, details_summary, created_at)
      VALUES (?, ?, ?, 'users', ?, ?, ?)
    `).run(
      `oa_${crypto.randomBytes(6).toString('hex')}`,
      params.ownerEmail,
      actionMap[params.eventType],
      params.userId,
      detailMap[params.eventType],
      now,
    );
  }
}

function getRecoveryScopeHashes(accountId: string, clientIp: string): { pairHash: string; accountHash: string } {
  const safeIp = (clientIp || 'unknown').trim().slice(0, 80);
  return {
    pairHash: sha256Hex(`rec-pair|${accountId}|${safeIp}`),
    accountHash: sha256Hex(`rec-acct|${accountId}`),
  };
}

function isRecoveryThrottled(accountId: string, clientIp: string): boolean {
  const db = getDb();
  const cutoff = Date.now() - RECOVERY_ATTEMPT_WINDOW_MS;
  db.prepare('DELETE FROM recovery_attempts WHERE created_at < ?').run(cutoff);
  const { pairHash, accountHash } = getRecoveryScopeHashes(accountId, clientIp);
  const pairCount = (
    db.prepare('SELECT COUNT(*) AS cnt FROM recovery_attempts WHERE scope_hash = ? AND created_at >= ?').get(
      pairHash,
      cutoff,
    ) as { cnt?: number } | undefined
  )?.cnt ?? 0;
  if (pairCount >= MAX_RECOVERY_FAILURES_PER_PAIR) return true;
  const acctCount = (
    db.prepare('SELECT COUNT(*) AS cnt FROM recovery_attempts WHERE scope_hash = ? AND created_at >= ?').get(
      accountHash,
      cutoff,
    ) as { cnt?: number } | undefined
  )?.cnt ?? 0;
  return acctCount >= MAX_RECOVERY_FAILURES_PER_ACCOUNT;
}

function recordRecoveryFailure(accountId: string, clientIp: string): void {
  const db = getDb();
  const nowMs = Date.now();
  const { pairHash, accountHash } = getRecoveryScopeHashes(accountId, clientIp);
  const ins = db.prepare('INSERT INTO recovery_attempts (id, scope_hash, created_at) VALUES (?, ?, ?)');
  ins.run(`ra_${crypto.randomBytes(6).toString('hex')}`, pairHash, nowMs);
  ins.run(`ra_${crypto.randomBytes(6).toString('hex')}`, accountHash, nowMs);
}

function parseCookies(headerValue: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headerValue) return out;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function setAuthCookie(req: Request, res: Response, rawToken: string | null): void {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const isHttps =
    req.secure ||
    (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https');

  if (!rawToken) {
    const clearFlags = isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
    res.append(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; ${clearFlags}`,
    );
    return;
  }

  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  if (isHttps) {
    res.append(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; Max-Age=${maxAge}; SameSite=None; Secure; Partitioned`,
    );
  } else {
    res.append(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; Max-Age=${maxAge}; SameSite=Lax`,
    );
  }
}

export function extractAuthTokenFromRequest(req: Pick<IncomingMessage, 'headers'>): string | null {
  const customHeader = req.headers['x-pratibha-auth'];
  if (typeof customHeader === 'string' && customHeader.trim()) {
    return customHeader.trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieVal = cookies[AUTH_COOKIE_NAME];
  return cookieVal && cookieVal.trim() ? cookieVal.trim() : null;
}

function createSessionForUser(userId: string): string {
  const db = getDb();
  const rawToken = `usr_${crypto.randomBytes(24).toString('hex')}`;
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, revoked_at, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `).run(`sess_${crypto.randomBytes(8).toString('hex')}`, userId, tokenHash, expiresAt, now.toISOString());
  return rawToken;
}

export function getAuthenticatedUserFromRequest(
  req: Pick<IncomingMessage, 'headers'>,
): AuthUser | null {
  const rawToken = extractAuthTokenFromRequest(req);
  if (!rawToken) return null;
  const tokenHash = sha256Hex(rawToken);
  const db = getDb();
  const row = db
    .prepare(`
      SELECT u.id, u.account_id, u.email, u.display_name, u.role, u.subscriber_id, u.created_at, u.updated_at, s.expires_at, s.revoked_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
      LIMIT 1
    `)
    .get(tokenHash) as
    | {
        id: string;
        account_id: string | null;
        email: string;
        display_name: string;
        role: string;
        subscriber_id: string;
        created_at: string;
        updated_at: string;
        expires_at: string;
        revoked_at: string | null;
      }
    | undefined;

  if (!row || row.revoked_at) return null;
  if (Date.parse(row.expires_at) <= Date.now()) return null;

  return {
    id: row.id,
    accountId: row.account_id || '',
    email: row.email,
    displayName: row.display_name,
    role: normalizeStoredUserRole(row.role),
    subscriberId: row.subscriber_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function registerAccount(params: {
  email: unknown;
  password: unknown;
  displayName?: unknown;
  role?: unknown;
  currentSubscriberId?: string | null;
  initialWorkspace?: PratibhaState | null;
}):
  | { ok: true; user: AuthUser; recoveryCode: string; authToken: string }
  | { ok: false; code: string; error: string; status: number } {
  const emailCheck = normalizeEmail(params.email);
  if (!emailCheck.ok) {
    const err = emailCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_EMAIL', error: err.error, status: 400 };
  }
  const passCheck = validatePasswordStrength(params.password);
  if (!passCheck.ok) {
    const err = passCheck as { ok: false; error: string };
    return { ok: false, code: 'WEAK_PASSWORD', error: err.error, status: 400 };
  }

  const configuredOwnerEmail = getConfiguredOwnerEmail();
  if (emailCheck.email === configuredOwnerEmail) {
    return {
      ok: false,
      code: 'OWNER_SIGNUP_FORBIDDEN',
      error: 'This reserved owner email cannot be created through public signup. Use the private Owner Console setup.',
      status: 403,
    };
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
    .get(emailCheck.email) as { id?: string } | undefined;
  if (existing?.id) {
    return {
      ok: false,
      code: 'EMAIL_EXISTS',
      error: 'An account with this email already exists. Please log in instead.',
      status: 409,
    };
  }

  const now = new Date().toISOString();
  const userId = `u_${crypto.randomBytes(10).toString('hex')}`;
  const accountId = generateUniqueAccountId();
  const displayName = sanitizeDisplayName(params.displayName) || emailCheck.email.split('@')[0];
  const role: 'student' | 'educator' = enforceSafeSignupRole(params.role);

  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashSecret(passCheck.password, passwordSalt);
  const recoveryCode = generateRecoveryCode();
  const recoverySalt = crypto.randomBytes(16).toString('hex');
  const recoveryHash = hashSecret(recoveryCode, recoverySalt);

  // Attach user to existing subscriber record if available, else mint a clean subscriberId
  const subscriberId =
    params.currentSubscriberId && /^sub_[a-zA-Z0-9_-]{8,}$/.test(params.currentSubscriberId)
      ? params.currentSubscriberId
      : `sub_${crypto.randomBytes(12).toString('hex')}`;

  db.prepare(`
    INSERT INTO users (
      id, account_id, email, display_name, role, password_salt, password_hash,
      recovery_salt, recovery_hash, recovery_status, recovery_generated_at,
      recovery_used_at, recovery_version, subscriber_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, NULL, 1, ?, ?, ?)
  `).run(
    userId,
    accountId,
    emailCheck.email,
    displayName,
    role,
    passwordSalt,
    passwordHash,
    recoverySalt,
    recoveryHash,
    now,
    subscriberId,
    now,
    now,
  );

  // Link subscriber row to this user
  db.prepare(`
    UPDATE subscriptions SET user_id = ? WHERE subscriber_id = ? AND user_id IS NULL
  `).run(userId, subscriberId);

  if (params.initialWorkspace) {
    saveUserWorkspace(userId, params.initialWorkspace, displayName);
  }

  const authToken = createSessionForUser(userId);
  return {
    ok: true,
    user: {
      id: userId,
      accountId,
      email: emailCheck.email,
      displayName,
      role,
      subscriberId,
      createdAt: now,
      updatedAt: now,
    },
    recoveryCode,
    authToken,
  };
}

export function loginAccount(params: {
  email: unknown;
  password: unknown;
}):
  | { ok: true; user: AuthUser; authToken: string }
  | { ok: false; code: string; error: string; status: number } {
  const emailCheck = normalizeEmail(params.email);
  if (!emailCheck.ok) {
    const err = emailCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_EMAIL', error: err.error, status: 400 };
  }
  if (typeof params.password !== 'string' || !params.password) {
    return { ok: false, code: 'PASSWORD_REQUIRED', error: 'Enter your password.', status: 400 };
  }

  const configuredOwnerEmail = getConfiguredOwnerEmail();
  if (
    configuredOwnerEmail &&
    emailCheck.email === configuredOwnerEmail &&
    Boolean(process.env.OWNER_PASSCODE?.trim()) &&
    isMerchantAdminKeyConfigured()
  ) {
    if (!verifyMerchantAdminKey(params.password)) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Incorrect email or password.',
        status: 401,
      };
    }

    const ensured = ensureEnvConfiguredOwnerAccount();
    if (!ensured.user) {
      return {
        ok: false,
        code: 'OWNER_ACCOUNT_CONFLICT',
        error:
          'Unable to sign in because the configured owner email conflicts with an existing account record.',
        status: 409,
      };
    }

    const authToken = createSessionForUser(ensured.user.id);
    return {
      ok: true,
      user: ensured.user,
      authToken,
    };
  }

  const db = getDb();
  const row = db
    .prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
    .get(emailCheck.email) as
    | {
        id: string;
        account_id: string | null;
        email: string;
        display_name: string;
        role: string;
        password_salt: string;
        password_hash: string;
        subscriber_id: string;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!row || !verifySecret(params.password, row.password_salt, row.password_hash)) {
    return {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      error: 'Incorrect email or password.',
      status: 401,
    };
  }

  const authToken = createSessionForUser(row.id);
  return {
    ok: true,
    user: {
      id: row.id,
      accountId: row.account_id || '',
      email: row.email,
      displayName: row.display_name,
      role: normalizeStoredUserRole(row.role),
      subscriberId: row.subscriber_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    authToken,
  };
}

export function ensureEnvConfiguredOwnerAccount(): {
  status:
    | 'not_configured'
    | 'already_exists'
    | 'created'
    | 'conflict_other_owner'
    | 'email_conflict'
    | 'invalid_config';
  user: AuthUser | null;
  message?: string;
} {
  const configuredOwnerEmail = getConfiguredOwnerEmail();
  const rawPasscode = process.env.OWNER_PASSCODE?.trim() ?? '';
  if (!configuredOwnerEmail || !rawPasscode) {
    return { status: 'not_configured', user: null };
  }

  const passCheck = validateOwnerPasscodeInput(rawPasscode);
  if (!passCheck.ok) {
    return {
      status: 'invalid_config',
      user: null,
      message: 'OWNER_PASSCODE does not meet minimum strength requirements.',
    };
  }
  if (process.env.NODE_ENV === 'production' && passCheck.passcode.length < 10) {
    return {
      status: 'invalid_config',
      user: null,
      message: 'OWNER_PASSCODE must be at least 10 characters in production.',
    };
  }

  const db = getDb();
  const mapRowToUser = (row: {
    id: string;
    account_id: string | null;
    email: string;
    display_name: string;
    role: string;
    subscriber_id: string;
    created_at: string;
    updated_at: string;
  }): AuthUser => ({
    id: row.id,
    accountId: row.account_id || '',
    email: row.email,
    displayName: row.display_name,
    role: normalizeStoredUserRole(row.role),
    subscriberId: row.subscriber_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  db.exec('BEGIN IMMEDIATE');
  try {
    const existingOwner = db
      .prepare(
        "SELECT id, account_id, email, display_name, role, subscriber_id, created_at, updated_at FROM users WHERE role = 'owner' LIMIT 1",
      )
      .get() as
      | {
          id: string;
          account_id: string | null;
          email: string;
          display_name: string;
          role: string;
          subscriber_id: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (existingOwner) {
      db.exec('COMMIT');
      if (existingOwner.email.trim().toLowerCase() === configuredOwnerEmail) {
        return { status: 'already_exists', user: mapRowToUser(existingOwner) };
      }
      return {
        status: 'conflict_other_owner',
        user: null,
        message: 'Another owner account already exists in the database; refusing to overwrite or duplicate.',
      };
    }

    const emailCollision = db
      .prepare('SELECT id, role FROM users WHERE email = ? LIMIT 1')
      .get(configuredOwnerEmail) as { id?: string; role?: string } | undefined;
    if (emailCollision?.id) {
      db.exec('COMMIT');
      return {
        status: 'email_conflict',
        user: null,
        message: 'A non-owner user row already uses OWNER_EMAIL; refusing to auto-elevate.',
      };
    }

    const now = new Date().toISOString();
    const userId = `u_owner_${crypto.randomBytes(8).toString('hex')}`;
    const accountId = generateUniqueAccountId();
    const displayName = 'PRATIBHA Owner';
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashSecret(passCheck.passcode, passwordSalt);
    const recoveryCode = generateRecoveryCode();
    const recoverySalt = crypto.randomBytes(16).toString('hex');
    const recoveryHash = hashSecret(recoveryCode, recoverySalt);
    const subscriberId = `sub_owner_${crypto.randomBytes(10).toString('hex')}`;

    db.prepare(`
      INSERT INTO users (
        id, account_id, email, display_name, role, password_salt, password_hash,
        recovery_salt, recovery_hash, recovery_status, recovery_generated_at,
        recovery_used_at, recovery_version, subscriber_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'owner', ?, ?, ?, ?, 'active', ?, NULL, 1, ?, ?, ?)
    `).run(
      userId,
      accountId,
      configuredOwnerEmail,
      displayName,
      passwordSalt,
      passwordHash,
      recoverySalt,
      recoveryHash,
      now,
      subscriberId,
      now,
      now,
    );

    db.exec('COMMIT');
    return {
      status: 'created',
      user: {
        id: userId,
        accountId,
        email: configuredOwnerEmail,
        displayName,
        role: 'owner',
        subscriberId,
        createdAt: now,
        updatedAt: now,
      },
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createPersistentAuthSessionForUser(userId: string): string {
  return createSessionForUser(userId);
}

export function hasExclusiveOwnerAccount(): {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
} | null {
  const db = getDb();
  const ownerEmail = getConfiguredOwnerEmail();
  const row = db
    .prepare("SELECT id, email, display_name, created_at FROM users WHERE role = 'owner' AND email = ? LIMIT 1")
    .get(ownerEmail) as
    | { id: string; email: string; display_name: string; created_at: string }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    createdAt: row.created_at,
  };
}

export function initializeExclusiveOwnerUserAccount(params: {
  password: unknown;
  displayName?: unknown;
  ownerEmail?: unknown;
  currentSubscriberId?: string | null;
}):
  | { ok: true; user: AuthUser; recoveryCode: string; authToken: string }
  | { ok: false; code: string; error: string; status: number } {
  const configuredOwnerEmail = getConfiguredOwnerEmail();

  if (typeof params.ownerEmail === 'string' && params.ownerEmail.trim()) {
    const emailCheck = normalizeEmail(params.ownerEmail);
    if (!emailCheck.ok) {
      return {
        ok: false,
        code: 'INVALID_OWNER_EMAIL',
        error: (emailCheck as { ok: false; error: string }).error,
        status: 400,
      };
    }
    if (emailCheck.email !== configuredOwnerEmail) {
      return {
        ok: false,
        code: 'OWNER_ACCESS_DENIED',
        error: 'Access Denied: Only the exclusive configured owner identity can initialize the Owner Console.',
        status: 403,
      };
    }
  }

  const passCheck = validateOwnerPasscodeInput(params.password);
  if (!passCheck.ok) {
    return {
      ok: false,
      code: 'WEAK_PASSWORD',
      error: (passCheck as { ok: false; error: string }).error,
      status: 400,
    };
  }
  const cleanPassword = passCheck.passcode;

  const db = getDb();
  const now = new Date().toISOString();
  const userId = `u_owner_${crypto.randomBytes(8).toString('hex')}`;
  const accountId = generateUniqueAccountId();
  const displayName = sanitizeDisplayName(params.displayName) || 'PRATIBHA Owner';
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashSecret(cleanPassword, passwordSalt);
  const recoveryCode = generateRecoveryCode();
  const recoverySalt = crypto.randomBytes(16).toString('hex');
  const recoveryHash = hashSecret(recoveryCode, recoverySalt);
  const subscriberId =
    params.currentSubscriberId && /^sub_[a-zA-Z0-9_-]{8,}$/.test(params.currentSubscriberId)
      ? params.currentSubscriberId
      : `sub_owner_${crypto.randomBytes(10).toString('hex')}`;

  db.exec('BEGIN IMMEDIATE');
  try {
    const existingOwner = db
      .prepare("SELECT id, email FROM users WHERE role = 'owner' LIMIT 1")
      .get() as { id?: string; email?: string } | undefined;
    if (existingOwner?.id) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'OWNER_ALREADY_INITIALIZED',
        error: 'The exclusive owner account has already been initialized. Please sign in instead.',
        status: 409,
      };
    }

    const emailCollision = db
      .prepare('SELECT id, role FROM users WHERE email = ? LIMIT 1')
      .get(configuredOwnerEmail) as { id?: string; role?: string } | undefined;
    if (emailCollision?.id) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'OWNER_EMAIL_CONFLICT',
        error: 'A non-owner user row already occupies the configured owner email.',
        status: 409,
      };
    }

    db.prepare(`
      INSERT INTO users (
        id, account_id, email, display_name, role, password_salt, password_hash,
        recovery_salt, recovery_hash, recovery_status, recovery_generated_at,
        recovery_used_at, recovery_version, subscriber_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'owner', ?, ?, ?, ?, 'active', ?, NULL, 1, ?, ?, ?)
    `).run(
      userId,
      accountId,
      configuredOwnerEmail,
      displayName,
      passwordSalt,
      passwordHash,
      recoverySalt,
      recoveryHash,
      now,
      subscriberId,
      now,
      now,
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const authToken = createSessionForUser(userId);
  return {
    ok: true,
    user: {
      id: userId,
      accountId,
      email: configuredOwnerEmail,
      displayName,
      role: 'owner',
      subscriberId,
      createdAt: now,
      updatedAt: now,
    },
    recoveryCode,
    authToken,
  };
}

export function authenticateExclusiveOwnerAccount(params: {
  email: unknown;
  password: unknown;
}):
  | { ok: true; user: AuthUser; authToken: string }
  | { ok: false; code: string; error: string; status: number } {
  const configuredOwnerEmail = getConfiguredOwnerEmail();
  const emailCheck = normalizeEmail(params.email);
  if (!emailCheck.ok) {
    return {
      ok: false,
      code: 'INVALID_EMAIL',
      error: (emailCheck as { ok: false; error: string }).error,
      status: 400,
    };
  }
  if (emailCheck.email !== configuredOwnerEmail) {
    return {
      ok: false,
      code: 'OWNER_ACCESS_DENIED',
      error: 'Access Denied: Only the verified PRATIBHA platform owner account may sign in here.',
      status: 403,
    };
  }
  if (typeof params.password !== 'string' || !params.password) {
    return { ok: false, code: 'PASSWORD_REQUIRED', error: 'Enter your private owner password.', status: 400 };
  }

  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ? AND role = 'owner' LIMIT 1")
    .get(configuredOwnerEmail) as
    | {
        id: string;
        account_id: string | null;
        email: string;
        display_name: string;
        role: string;
        password_salt: string;
        password_hash: string;
        subscriber_id: string;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!row) {
    return {
      ok: false,
      code: 'OWNER_SETUP_REQUIRED',
      error: 'Complete the one-time owner account setup first to create your private password.',
      status: 409,
    };
  }

  if (!verifySecret(params.password, row.password_salt, row.password_hash)) {
    return {
      ok: false,
      code: 'INVALID_OWNER_KEY',
      error: 'Incorrect owner password.',
      status: 401,
    };
  }

  const authToken = createSessionForUser(row.id);
  return {
    ok: true,
    user: {
      id: row.id,
      accountId: row.account_id || '',
      email: row.email,
      displayName: row.display_name,
      role: 'owner',
      subscriberId: row.subscriber_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    authToken,
  };
}

export function logoutAccountSession(req: Request): void {
  const rawToken = extractAuthTokenFromRequest(req);
  if (!rawToken) return;
  const db = getDb();
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').run(
    new Date().toISOString(),
    sha256Hex(rawToken),
  );
}

export function getAccountRecoveryStatus(userId: string): AccountRecoveryStatus | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT account_id, recovery_status, recovery_generated_at, recovery_used_at, recovery_version
      FROM users WHERE id = ? LIMIT 1
    `)
    .get(userId) as
    | {
        account_id: string | null;
        recovery_status: string | null;
        recovery_generated_at: string | null;
        recovery_used_at: string | null;
        recovery_version: number | null;
      }
    | undefined;
  if (!row) return null;

  const stats = db
    .prepare(`
      SELECT COUNT(*) AS cnt, MAX(used_at) AS last_at
      FROM password_resets
      WHERE user_id = ? AND event_type = 'password_reset' AND outcome = 'success'
    `)
    .get(userId) as { cnt?: number; last_at?: string | null } | undefined;

  return {
    accountId: row.account_id || '',
    recoveryStatus: normalizeRecoveryStatus(row.recovery_status),
    recoveryGeneratedAt: row.recovery_generated_at ?? null,
    recoveryUsedAt: row.recovery_used_at ?? null,
    recoveryVersion: row.recovery_version ?? 1,
    resetEventsCount: stats?.cnt ?? 0,
    lastResetAt: stats?.last_at ?? null,
  };
}

export function regenerateRecoveryCodeAuthenticated(params: {
  userId: string;
  currentPassword: unknown;
}):
  | { ok: true; recoveryCode: string; status: AccountRecoveryStatus }
  | { ok: false; code: string; error: string; status: number } {
  if (typeof params.currentPassword !== 'string' || !params.currentPassword) {
    return {
      ok: false,
      code: 'PASSWORD_REQUIRED',
      error: 'Enter your current password to confirm generating a new recovery code.',
      status: 400,
    };
  }

  const db = getDb();
  const row = db
    .prepare(`
      SELECT id, account_id, email, role, password_salt, password_hash, recovery_version
      FROM users WHERE id = ? LIMIT 1
    `)
    .get(params.userId) as
    | {
        id: string;
        account_id: string | null;
        email: string;
        role: string;
        password_salt: string;
        password_hash: string;
        recovery_version: number | null;
      }
    | undefined;

  if (!row || !verifySecret(params.currentPassword, row.password_salt, row.password_hash)) {
    return {
      ok: false,
      code: 'INVALID_PASSWORD',
      error: 'Current password is incorrect. Recovery code was not changed.',
      status: 401,
    };
  }

  const now = new Date().toISOString();
  const newRecoveryCode = generateRecoveryCode();
  const newRecoverySalt = crypto.randomBytes(16).toString('hex');
  const newRecoveryHash = hashSecret(newRecoveryCode, newRecoverySalt);
  const nextVersion = (row.recovery_version ?? 1) + 1;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE users
      SET recovery_salt = ?,
          recovery_hash = ?,
          recovery_status = 'active',
          recovery_generated_at = ?,
          recovery_used_at = NULL,
          recovery_version = ?,
          updated_at = ?
      WHERE id = ?
    `).run(newRecoverySalt, newRecoveryHash, now, nextVersion, now, row.id);

    // Revoke any in-flight recovery challenges issued for an older recovery code version
    db.prepare(`
      UPDATE recovery_challenges SET used_at = ? WHERE user_id = ? AND used_at IS NULL
    `).run(now, row.id);

    recordSafePasswordEvent({
      userId: row.id,
      eventType: 'recovery_regenerated',
      outcome: 'success',
      method: 'authenticated_password',
      accountId: row.account_id || '',
      ownerEmail: row.role === 'owner' ? row.email : null,
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const status = getAccountRecoveryStatus(row.id);
  return {
    ok: true,
    recoveryCode: newRecoveryCode,
    status: status ?? {
      accountId: row.account_id || '',
      recoveryStatus: 'active',
      recoveryGeneratedAt: now,
      recoveryUsedAt: null,
      recoveryVersion: nextVersion,
      resetEventsCount: 0,
      lastResetAt: null,
    },
  };
}

export function verifyRecoveryChallenge(params: {
  accountId: unknown;
  recoveryCode: unknown;
  clientIp?: string;
}):
  | { ok: true; recoveryToken: string; expiresAt: string }
  | { ok: false; code: string; error: string; status: number } {
  const idCheck = validateAccountIdFormat(params.accountId);
  if (!idCheck.ok) {
    const err = idCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_ACCOUNT_ID', error: err.error, status: 400 };
  }
  const recCheck = validateRecoveryCodeFormat(params.recoveryCode);
  if (!recCheck.ok) {
    const err = recCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_RECOVERY_CODE', error: err.error, status: 400 };
  }

  const clientIp = params.clientIp || 'unknown';
  if (isRecoveryThrottled(idCheck.accountId, clientIp)) {
    return {
      ok: false,
      code: 'RECOVERY_RATE_LIMITED',
      error: 'Too many failed verification attempts. Please wait 15 minutes before trying again.',
      status: 429,
    };
  }

  const db = getDb();
  const row = db
    .prepare(`
      SELECT id, account_id, email, role, recovery_salt, recovery_hash, recovery_status, recovery_version
      FROM users WHERE account_id = ? LIMIT 1
    `)
    .get(idCheck.accountId) as
    | {
        id: string;
        account_id: string;
        email: string;
        role: string;
        recovery_salt: string;
        recovery_hash: string;
        recovery_status: string | null;
        recovery_version: number | null;
      }
    | undefined;

  // Constant-time scrypt execution even when Account ID is unknown or code is already used/revoked
  const saltToCheck = row ? row.recovery_salt : DUMMY_SALT;
  const hashToCheck = row ? row.recovery_hash : DUMMY_HASH;
  const hashMatches = verifySecret(recCheck.code, saltToCheck, hashToCheck);
  const statusActive = row ? normalizeRecoveryStatus(row.recovery_status) === 'active' : false;

  if (!row || !hashMatches || !statusActive) {
    recordRecoveryFailure(idCheck.accountId, clientIp);
    if (row) {
      recordSafePasswordEvent({
        userId: row.id,
        eventType: 'recovery_failed',
        outcome: 'failed',
        method: 'account_id_recovery_code',
        accountId: row.account_id,
        ownerEmail: row.role === 'owner' ? row.email : null,
      });
    }
    return {
      ok: false,
      code: 'RECOVERY_MISMATCH',
      error: GENERIC_RECOVERY_ERROR,
      status: 401,
    };
  }

  const rawToken = `rch_${crypto.randomBytes(24).toString('base64url')}`;
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RECOVERY_CHALLENGE_TTL_MS).toISOString();

  db.prepare(`
    INSERT INTO recovery_challenges (id, user_id, token_hash, recovery_version, expires_at, used_at, created_at)
    VALUES (?, ?, ?, ?, ?, NULL, ?)
  `).run(
    `rc_${crypto.randomBytes(6).toString('hex')}`,
    row.id,
    tokenHash,
    row.recovery_version ?? 1,
    expiresAt,
    now.toISOString(),
  );

  return { ok: true, recoveryToken: rawToken, expiresAt };
}

export function completeRecoveryChallenge(params: {
  recoveryToken: unknown;
  newPassword: unknown;
  confirmPassword: unknown;
}): { ok: true } | { ok: false; code: string; error: string; status: number } {
  const token = typeof params.recoveryToken === 'string' ? params.recoveryToken.trim() : '';
  if (token.length < 24) {
    return {
      ok: false,
      code: 'INVALID_RECOVERY_SESSION',
      error: 'Your recovery verification session is missing or expired. Please verify your Account ID and recovery code again.',
      status: 400,
    };
  }

  const passCheck = validatePasswordPair(params.newPassword, params.confirmPassword);
  if (!passCheck.ok) {
    const err = passCheck as { ok: false; error: string };
    return { ok: false, code: 'WEAK_PASSWORD', error: err.error, status: 400 };
  }

  const db = getDb();
  const tokenHash = sha256Hex(token);
  const now = new Date().toISOString();
  const newSalt = crypto.randomBytes(16).toString('hex');
  const newHash = hashSecret(passCheck.password, newSalt);
  const retired = makeRetiredRecoverySentinel();

  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db
      .prepare(`
        SELECT c.id AS challenge_id, c.user_id, c.recovery_version AS challenge_version,
               c.expires_at, c.used_at,
               u.account_id, u.email, u.role, u.recovery_status, u.recovery_version AS user_version
        FROM recovery_challenges c
        JOIN users u ON u.id = c.user_id
        WHERE c.token_hash = ? LIMIT 1
      `)
      .get(tokenHash) as
      | {
          challenge_id: string;
          user_id: string;
          challenge_version: number;
          expires_at: string;
          used_at: string | null;
          account_id: string;
          email: string;
          role: string;
          recovery_status: string | null;
          user_version: number | null;
        }
      | undefined;

    if (
      !row ||
      row.used_at ||
      Date.parse(row.expires_at) <= Date.now() ||
      normalizeRecoveryStatus(row.recovery_status) !== 'active' ||
      (row.user_version ?? 1) !== row.challenge_version
    ) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'RECOVERY_SESSION_EXPIRED',
        error: 'This recovery session has expired or is no longer valid. Please verify your Account ID and recovery code again.',
        status: 401,
      };
    }

    // Save new password hash & permanently consume the single-use recovery code
    db.prepare(`
      UPDATE users
      SET password_salt = ?,
          password_hash = ?,
          recovery_salt = ?,
          recovery_hash = ?,
          recovery_status = 'used',
          recovery_used_at = ?,
          updated_at = ?
      WHERE id = ?
    `).run(newSalt, newHash, retired.salt, retired.hash, now, now, row.user_id);

    // Mark all recovery challenges for this user as consumed
    db.prepare('UPDATE recovery_challenges SET used_at = ? WHERE user_id = ? AND used_at IS NULL').run(
      now,
      row.user_id,
    );

    // Invalidate ALL active sessions (user + owner) immediately
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
      now,
      row.user_id,
    );
    db.prepare('UPDATE owner_sessions SET revoked_at = ? WHERE owner_email = ? AND revoked_at IS NULL').run(
      now,
      row.email,
    );

    recordSafePasswordEvent({
      userId: row.user_id,
      eventType: 'password_reset',
      outcome: 'success',
      method: 'account_id_recovery_code',
      accountId: row.account_id,
      ownerEmail: row.role === 'owner' ? row.email : null,
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { ok: true };
}

export function resetPasswordWithRecoveryCode(params: {
  email: unknown;
  recoveryCode: unknown;
  newPassword: unknown;
  clientIp?: string;
}): { ok: true } | { ok: false; code: string; error: string; status: number } {
  const emailCheck = normalizeEmail(params.email);
  if (!emailCheck.ok) {
    const err = emailCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_EMAIL', error: err.error, status: 400 };
  }
  const recCheck = validateRecoveryCodeFormat(params.recoveryCode);
  if (!recCheck.ok) {
    const err = recCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_RECOVERY_CODE', error: err.error, status: 400 };
  }
  const passCheck = validatePasswordStrength(params.newPassword);
  if (!passCheck.ok) {
    const err = passCheck as { ok: false; error: string };
    return { ok: false, code: 'WEAK_PASSWORD', error: err.error, status: 400 };
  }

  const clientIp = params.clientIp || 'unknown';
  const scopeKey = `email:${emailCheck.email}`;
  if (isRecoveryThrottled(scopeKey, clientIp)) {
    return {
      ok: false,
      code: 'RECOVERY_RATE_LIMITED',
      error: 'Too many failed recovery attempts. Please wait 15 minutes before trying again.',
      status: 429,
    };
  }

  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, account_id, email, role, recovery_salt, recovery_hash, recovery_status FROM users WHERE email = ? LIMIT 1',
    )
    .get(emailCheck.email) as
    | {
        id: string;
        account_id: string | null;
        email: string;
        role: string;
        recovery_salt: string;
        recovery_hash: string;
        recovery_status: string | null;
      }
    | undefined;

  const saltToCheck = row ? row.recovery_salt : DUMMY_SALT;
  const hashToCheck = row ? row.recovery_hash : DUMMY_HASH;
  const hashMatches = verifySecret(recCheck.code, saltToCheck, hashToCheck);
  const statusActive = row ? normalizeRecoveryStatus(row.recovery_status) === 'active' : false;

  if (!row || !hashMatches || !statusActive) {
    recordRecoveryFailure(scopeKey, clientIp);
    if (row) {
      recordSafePasswordEvent({
        userId: row.id,
        eventType: 'recovery_failed',
        outcome: 'failed',
        method: 'legacy_email_recovery_code',
        accountId: row.account_id || '',
        ownerEmail: row.role === 'owner' ? row.email : null,
      });
    }
    return {
      ok: false,
      code: 'RECOVERY_MISMATCH',
      error: GENERIC_RECOVERY_ERROR,
      status: 401,
    };
  }

  const now = new Date().toISOString();
  const newSalt = crypto.randomBytes(16).toString('hex');
  const newHash = hashSecret(passCheck.password, newSalt);
  const retired = makeRetiredRecoverySentinel();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE users
      SET password_salt = ?, password_hash = ?,
          recovery_salt = ?, recovery_hash = ?,
          recovery_status = 'used', recovery_used_at = ?, updated_at = ?
      WHERE id = ?
    `).run(newSalt, newHash, retired.salt, retired.hash, now, now, row.id);

    db.prepare('UPDATE recovery_challenges SET used_at = ? WHERE user_id = ? AND used_at IS NULL').run(
      now,
      row.id,
    );
    // Revoke prior active sessions on password reset
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
      now,
      row.id,
    );
    db.prepare('UPDATE owner_sessions SET revoked_at = ? WHERE owner_email = ? AND revoked_at IS NULL').run(
      now,
      row.email,
    );
    recordSafePasswordEvent({
      userId: row.id,
      eventType: 'password_reset',
      outcome: 'success',
      method: 'email_recovery_code',
      accountId: row.account_id || '',
      ownerEmail: row.role === 'owner' ? row.email : null,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { ok: true };
}

export function issuePasswordResetEmailToken(emailInput: unknown): {
  ok: true;
  token: string | null;
  email: string;
} | { ok: false; code: string; error: string; status: number } {
  const emailCheck = normalizeEmail(emailInput);
  if (!emailCheck.ok) {
    const err = emailCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_EMAIL', error: err.error, status: 400 };
  }
  const db = getDb();
  const user = db
    .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
    .get(emailCheck.email) as { id: string } | undefined;

  // Anti-enumeration: return ok without token if email is not registered
  if (!user) {
    return { ok: true, token: null, email: emailCheck.email };
  }

  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(`prt_${crypto.randomBytes(6).toString('hex')}`, user.id, tokenHash, expiresAt, now.toISOString());

  return { ok: true, token: rawToken, email: emailCheck.email };
}

export function resetPasswordWithEmailToken(params: {
  resetToken: unknown;
  newPassword: unknown;
}): { ok: true } | { ok: false; code: string; error: string; status: number } {
  const token = typeof params.resetToken === 'string' ? params.resetToken.trim() : '';
  if (token.length < 20) {
    return { ok: false, code: 'INVALID_RESET_TOKEN', error: 'Invalid or missing password reset token.', status: 400 };
  }
  const passCheck = validatePasswordStrength(params.newPassword);
  if (!passCheck.ok) {
    const err = passCheck as { ok: false; error: string };
    return { ok: false, code: 'WEAK_PASSWORD', error: err.error, status: 400 };
  }

  const db = getDb();
  const tokenHash = crypto.createHash('sha256').update(token, 'utf8').digest('hex');
  const row = db
    .prepare(
      `SELECT t.id AS token_id, t.user_id, t.expires_at, t.used_at, u.email
       FROM password_reset_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ? LIMIT 1`,
    )
    .get(tokenHash) as
    | { token_id: string; user_id: string; expires_at: string; used_at: string | null; email: string }
    | undefined;

  if (!row || row.used_at || Date.parse(row.expires_at) <= Date.now()) {
    return {
      ok: false,
      code: 'RESET_TOKEN_EXPIRED',
      error: 'This password reset link is invalid or has expired. Request a new link or use your Recovery Code.',
      status: 401,
    };
  }

  const now = new Date().toISOString();
  const newSalt = crypto.randomBytes(16).toString('hex');
  const newHash = hashSecret(passCheck.password, newSalt);

  db.prepare('UPDATE users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE id = ?').run(
    newSalt,
    newHash,
    now,
    row.user_id,
  );
  db.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE id = ?').run(now, row.token_id);
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
    now,
    row.user_id,
  );
  db.prepare('UPDATE owner_sessions SET revoked_at = ? WHERE owner_email = ? AND revoked_at IS NULL').run(
    now,
    row.email,
  );
  db.prepare('INSERT INTO password_resets (id, user_id, used_at) VALUES (?, ?, ?)').run(
    `pr_${crypto.randomBytes(6).toString('hex')}`,
    row.user_id,
    now,
  );

  return { ok: true };
}

export function changePasswordAuthenticated(params: {
  userId: string;
  currentPassword: unknown;
  newPassword: unknown;
}): { ok: true } | { ok: false; code: string; error: string; status: number } {
  if (typeof params.currentPassword !== 'string' || !params.currentPassword) {
    return { ok: false, code: 'PASSWORD_REQUIRED', error: 'Enter your current password.', status: 400 };
  }
  const passCheck = validatePasswordStrength(params.newPassword);
  if (!passCheck.ok) {
    const err = passCheck as { ok: false; error: string };
    return { ok: false, code: 'WEAK_PASSWORD', error: err.error, status: 400 };
  }

  const db = getDb();
  const row = db
    .prepare('SELECT password_salt, password_hash FROM users WHERE id = ? LIMIT 1')
    .get(params.userId) as { password_salt: string; password_hash: string } | undefined;

  if (!row || !verifySecret(params.currentPassword, row.password_salt, row.password_hash)) {
    return { ok: false, code: 'INVALID_PASSWORD', error: 'Current password is incorrect.', status: 401 };
  }

  const now = new Date().toISOString();
  const newSalt = crypto.randomBytes(16).toString('hex');
  const newHash = hashSecret(passCheck.password, newSalt);
  db.prepare('UPDATE users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE id = ?').run(
    newSalt,
    newHash,
    now,
    params.userId,
  );
  return { ok: true };
}

export function loadUserWorkspace(userId: string): PratibhaState | null {
  const db = getDb();
  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId) as
    | {
        user_id: string;
        display_name: string;
        selected_skill_id: string | null;
        onboarding_answers_json: string | null;
        recommendation_json: string | null;
        preferences_json: string;
        updated_at: string;
      }
    | undefined;

  if (!profile) return null;

  const userRow = db
    .prepare('SELECT created_at, display_name FROM users WHERE id = ?')
    .get(userId) as { created_at: string; display_name: string } | undefined;

  const draftsRows = db.prepare('SELECT * FROM mission_drafts WHERE user_id = ?').all(userId) as Array<{
    mission_id: string;
    text_content: string;
    asset_id: string | null;
    file_name: string | null;
    mime_type: string | null;
    updated_at: string;
  }>;
  const drafts: Record<string, MissionDraft> = {};
  for (const r of draftsRows) {
    drafts[r.mission_id] = {
      missionId: r.mission_id,
      textContent: r.text_content,
      assetId: r.asset_id ?? undefined,
      fileName: r.file_name ?? undefined,
      mimeType: r.mime_type ?? undefined,
      updatedAt: r.updated_at,
    };
  }

  const subRows = db
    .prepare('SELECT * FROM submissions WHERE user_id = ? ORDER BY created_at ASC')
    .all(userId) as Array<{
    id: string;
    mission_id: string;
    skill_id: string;
    submission_type: 'image' | 'text';
    content: string;
    asset_id: string | null;
    file_name: string | null;
    mime_type: string | null;
    version: number;
    verdict: Submission['verdict'];
    feedback_json: string;
    created_at: string;
  }>;
  const submissions: Submission[] = subRows.map((r) => ({
    id: r.id,
    missionId: r.mission_id,
    skillId: r.skill_id as Submission['skillId'],
    submissionType: r.submission_type,
    content: r.content,
    assetId: r.asset_id ?? undefined,
    fileName: r.file_name ?? undefined,
    mimeType: r.mime_type ?? undefined,
    version: r.version,
    verdict: r.verdict,
    feedback: JSON.parse(r.feedback_json),
    createdAt: r.created_at,
  }));

  const portRows = db
    .prepare('SELECT * FROM portfolio_entries WHERE user_id = ? ORDER BY completion_date DESC')
    .all(userId) as Array<{
    id: string;
    mission_id: string;
    submission_id: string;
    title: string;
    skill_id: string;
    skill_title: string;
    project_description: string;
    ai_feedback_summary: string;
    submission_type: 'image' | 'text';
    text_content: string | null;
    asset_id: string | null;
    completion_date: string;
    visibility: 'private' | 'preview-ready';
  }>;
  const portfolioProjects: PortfolioProject[] = portRows.map((r) => ({
    id: r.id,
    missionId: r.mission_id,
    submissionId: r.submission_id,
    title: r.title,
    skillId: r.skill_id as PortfolioProject['skillId'],
    skillTitle: r.skill_title,
    projectDescription: r.project_description,
    aiFeedbackSummary: r.ai_feedback_summary,
    submissionType: r.submission_type,
    textContent: r.text_content ?? undefined,
    assetId: r.asset_id ?? undefined,
    completionDate: r.completion_date,
    visibility: r.visibility,
  }));

  const earnRows = db
    .prepare('SELECT * FROM earnings WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as Array<{
    id: string;
    amount: number;
    category: string;
    date: string;
    status: Earning['status'];
    description: string;
    created_at: string;
    entry_type?: string | null;
    revenue_source?: string | null;
    project_id?: string | null;
    project_name?: string | null;
  }>;
  const earnings: Earning[] = earnRows.map((r) => ({
    id: r.id,
    amount: r.amount,
    category: r.category,
    date: r.date,
    status: r.status,
    description: r.description,
    createdAt: r.created_at,
    entryType:
      r.entry_type === 'expense' || r.entry_type === 'refund' ? r.entry_type : 'income',
    revenueSource:
      r.revenue_source === 'digital-product' || r.revenue_source === 'other'
        ? r.revenue_source
        : 'service',
    projectId: r.project_id ?? undefined,
    projectName: r.project_name ?? undefined,
  }));

  const achRows = db.prepare('SELECT * FROM achievements WHERE user_id = ?').all(userId) as Array<{
    achievement_id: Achievement['id'];
    title: string;
    description: string;
    unlocked_at: string | null;
  }>;
  const achievements: Achievement[] =
    achRows.length > 0
      ? achRows.map((r) => ({
          id: r.achievement_id,
          title: r.title,
          description: r.description,
          unlockedAt: r.unlocked_at,
        }))
      : DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: null }));

  const focusRows = db
    .prepare('SELECT * FROM focus_sessions WHERE user_id = ? ORDER BY started_at DESC')
    .all(userId) as Array<{
    id: string;
    mission_id: string;
    mission_title: string;
    planned_minutes: number;
    completed_minutes: number;
    completed: number;
    started_at: string;
    ended_at: string;
  }>;
  const focusSessions: FocusSession[] = focusRows.map((r) => ({
    id: r.id,
    missionId: r.mission_id,
    missionTitle: r.mission_title,
    plannedMinutes: r.planned_minutes,
    completedMinutes: r.completed_minutes,
    completed: r.completed === 1,
    startedAt: r.started_at,
    endedAt: r.ended_at,
  }));

  const projRows = db
    .prepare('SELECT plan_json FROM projects WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as Array<{ plan_json: string }>;
  const projectPlans: ProjectMentorPlan[] = projRows.map((r) => JSON.parse(r.plan_json));

  const proRow = db.prepare('SELECT * FROM pro_workspaces WHERE user_id = ?').get(userId) as
    | {
        website_project_json: string;
        explorer_roadmaps_json: string;
        explorer_feedback_json: string;
        explorer_progress_json: string;
        project_reviews_json: string;
      }
    | undefined;

  const hubRow = db
    .prepare('SELECT payload_json FROM earning_hub_workspaces WHERE user_id = ?')
    .get(userId) as { payload_json: string } | undefined;

  const earningHub: EarningHubWorkspaceData | undefined = hubRow
    ? (JSON.parse(hubRow.payload_json) as EarningHubWorkspaceData)
    : undefined;

  const preferences = JSON.parse(profile.preferences_json) as AppPreferences;

  return {
    user: {
      id: userId,
      displayName: profile.display_name || userRow?.display_name || '',
      onboardingAnswers: profile.onboarding_answers_json
        ? JSON.parse(profile.onboarding_answers_json)
        : null,
      selectedSkillId: (profile.selected_skill_id as PortfolioProject['skillId']) || null,
      recommendation: profile.recommendation_json ? JSON.parse(profile.recommendation_json) : null,
      createdAt: userRow?.created_at ?? profile.updated_at,
    },
    drafts,
    submissions,
    portfolioProjects,
    earnings,
    achievements,
    focusSessions,
    preferences,
    proWorkspace: {
      websiteProject: normalizeWebsiteProjectState(
        proRow ? JSON.parse(proRow.website_project_json) : undefined,
      ),
      explorerRoadmaps: proRow ? JSON.parse(proRow.explorer_roadmaps_json) : {},
      explorerChallengeFeedback: proRow ? JSON.parse(proRow.explorer_feedback_json) : {},
      explorerLessonProgress: proRow ? JSON.parse(proRow.explorer_progress_json) : {},
      projectPlans,
      projectTaskReviews: proRow ? JSON.parse(proRow.project_reviews_json) : {},
    },
    earningHub,
  };
}

export function saveUserWorkspace(
  userId: string,
  state: PratibhaState,
  fallbackDisplayName?: string,
): void {
  const db = getDb();
  const now = new Date().toISOString();
  const displayName = sanitizeDisplayName(state.user?.displayName || fallbackDisplayName || '');

  const scopedId = (rawId: string) => (rawId.startsWith(`${userId}::`) ? rawId : `${userId}::${rawId}`);

  const safePreferences = {
    theme: state.preferences?.theme === 'light' ? 'light' : 'dark',
    reducedMotion: Boolean(state.preferences?.reducedMotion),
    prefer2DConstellation: Boolean(state.preferences?.prefer2DConstellation),
  };

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO profiles (
        user_id, display_name, selected_skill_id, onboarding_answers_json,
        recommendation_json, preferences_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        display_name = excluded.display_name,
        selected_skill_id = excluded.selected_skill_id,
        onboarding_answers_json = excluded.onboarding_answers_json,
        recommendation_json = excluded.recommendation_json,
        preferences_json = excluded.preferences_json,
        updated_at = excluded.updated_at
    `).run(
      userId,
      displayName,
      state.user?.selectedSkillId ?? null,
      state.user?.onboardingAnswers ? JSON.stringify(state.user.onboardingAnswers) : null,
      state.user?.recommendation ? JSON.stringify(state.user.recommendation) : null,
      JSON.stringify(safePreferences),
      now,
    );

    if (displayName) {
      db.prepare('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?').run(
        displayName,
        now,
        userId,
      );
    }

    db.prepare('DELETE FROM mission_drafts WHERE user_id = ?').run(userId);
    const insDraft = db.prepare(`
      INSERT INTO mission_drafts (id, user_id, mission_id, text_content, asset_id, file_name, mime_type, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const draft of Object.values(state.drafts ?? {})) {
      insDraft.run(
        scopedId(draft.missionId),
        userId,
        draft.missionId,
        draft.textContent ?? '',
        draft.assetId ?? null,
        draft.fileName ?? null,
        draft.mimeType ?? null,
        draft.updatedAt ?? now,
      );
    }

    db.prepare('DELETE FROM submissions WHERE user_id = ?').run(userId);
    const insSub = db.prepare(`
      INSERT INTO submissions (
        id, user_id, mission_id, skill_id, submission_type, content,
        asset_id, file_name, mime_type, version, verdict, feedback_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of state.submissions ?? []) {
      insSub.run(
        scopedId(s.id),
        userId,
        s.missionId,
        s.skillId,
        s.submissionType,
        s.content,
        s.assetId ?? null,
        s.fileName ?? null,
        s.mimeType ?? null,
        s.version,
        s.verdict,
        JSON.stringify(s.feedback),
        s.createdAt,
      );
    }

    db.prepare('DELETE FROM portfolio_entries WHERE user_id = ?').run(userId);
    const insPort = db.prepare(`
      INSERT INTO portfolio_entries (
        id, user_id, mission_id, submission_id, title, skill_id, skill_title,
        project_description, ai_feedback_summary, submission_type, text_content,
        asset_id, completion_date, visibility
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of state.portfolioProjects ?? []) {
      insPort.run(
        scopedId(p.id),
        userId,
        p.missionId,
        p.submissionId,
        p.title,
        p.skillId,
        p.skillTitle,
        p.projectDescription,
        p.aiFeedbackSummary,
        p.submissionType,
        p.textContent ?? null,
        p.assetId ?? null,
        p.completionDate,
        p.visibility,
      );
    }

    db.prepare('DELETE FROM earnings WHERE user_id = ?').run(userId);
    const insEarn = db.prepare(`
      INSERT INTO earnings (
        id, user_id, amount, category, date, status, description, created_at,
        entry_type, revenue_source, project_id, project_name
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of state.earnings ?? []) {
      insEarn.run(
        scopedId(e.id),
        userId,
        e.amount,
        e.category,
        e.date,
        e.status,
        e.description,
        e.createdAt,
        e.entryType ?? 'income',
        e.revenueSource ?? 'service',
        e.projectId ?? null,
        e.projectName ?? null,
      );
    }

    db.prepare('DELETE FROM achievements WHERE user_id = ?').run(userId);
    const insAch = db.prepare(`
      INSERT INTO achievements (id, user_id, achievement_id, title, description, unlocked_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const a of state.achievements ?? []) {
      insAch.run(scopedId(a.id), userId, a.id, a.title, a.description, a.unlockedAt ?? null);
    }

    db.prepare('DELETE FROM focus_sessions WHERE user_id = ?').run(userId);
    const insFocus = db.prepare(`
      INSERT INTO focus_sessions (
        id, user_id, mission_id, mission_title, planned_minutes,
        completed_minutes, completed, started_at, ended_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of state.focusSessions ?? []) {
      insFocus.run(
        scopedId(f.id),
        userId,
        f.missionId,
        f.missionTitle,
        f.plannedMinutes,
        f.completedMinutes,
        f.completed ? 1 : 0,
        f.startedAt,
        f.endedAt,
      );
    }

    const pro = state.proWorkspace;
    db.prepare('DELETE FROM projects WHERE user_id = ?').run(userId);
    const insProj = db.prepare(`
      INSERT INTO projects (id, user_id, project_key, title, plan_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const plan of pro?.projectPlans ?? []) {
      insProj.run(
        scopedId(plan.generatedAt),
        userId,
        plan.generatedAt,
        plan.projectTitle,
        JSON.stringify(plan),
        plan.generatedAt,
      );
    }

    db.prepare(`
      INSERT INTO pro_workspaces (
        user_id, website_project_json, explorer_roadmaps_json,
        explorer_feedback_json, explorer_progress_json, project_reviews_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        website_project_json = excluded.website_project_json,
        explorer_roadmaps_json = excluded.explorer_roadmaps_json,
        explorer_feedback_json = excluded.explorer_feedback_json,
        explorer_progress_json = excluded.explorer_progress_json,
        project_reviews_json = excluded.project_reviews_json,
        updated_at = excluded.updated_at
    `).run(
      userId,
      JSON.stringify(normalizeWebsiteProjectState(pro?.websiteProject)),
      JSON.stringify(pro?.explorerRoadmaps ?? {}),
      JSON.stringify(pro?.explorerChallengeFeedback ?? {}),
      JSON.stringify(pro?.explorerLessonProgress ?? {}),
      JSON.stringify(pro?.projectTaskReviews ?? {}),
      now,
    );

    if (state.earningHub) {
      db.prepare(`
        INSERT INTO earning_hub_workspaces (user_id, payload_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          payload_json = excluded.payload_json,
          updated_at = excluded.updated_at
      `).run(userId, JSON.stringify(state.earningHub), now);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
