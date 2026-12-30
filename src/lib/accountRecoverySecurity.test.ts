import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Point SQLite at an isolated temp database BEFORE importing server modules
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pratibha-recovery-test-'));
const tmpDbPath = path.join(tmpDir, 'test.db');
process.env.SQLITE_DB_PATH = tmpDbPath;
process.env.OWNER_EMAIL = 'owner-recovery-test@example.com';

const { getDb } = await import('../../server/services/db.ts');
const {
  completeRecoveryChallenge,
  getAccountRecoveryStatus,
  getAuthenticatedUserFromRequest,
  initializeExclusiveOwnerUserAccount,
  loginAccount,
  regenerateRecoveryCodeAuthenticated,
  registerAccount,
  verifyRecoveryChallenge,
} = await import('../../server/services/authService.ts');

after(() => {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failures
  }
});

function fakeReqWithToken(token: string) {
  return { headers: { 'x-pratibha-auth': token } };
}

test('1 & 2. New accounts receive unique permanent PRA-XXXX-XXXX IDs with zero duplicates', () => {
  const ids = new Set<string>();
  const count = 30;
  for (let i = 0; i < count; i++) {
    const res = registerAccount({
      email: `unique-user-${i}@example.com`,
      password: 'SafePassword123',
      displayName: `Learner ${i}`,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;
    assert.match(res.user.accountId, /^PRA-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.equal(ids.has(res.user.accountId), false, 'Account ID must never duplicate');
    ids.add(res.user.accountId);
    assert.match(res.recoveryCode, /^PRTB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  }
  assert.equal(ids.size, count);

  // Confirm recovery code is stored only as a hash, never plaintext
  const db = getDb();
  const sample = db.prepare('SELECT account_id, recovery_hash FROM users LIMIT 1').get() as {
    account_id: string;
    recovery_hash: string;
  };
  assert.equal(sample.recovery_hash.startsWith('PRTB-'), false);
  assert.equal(sample.recovery_hash.length, 128);
});

test('3, 6 & 8. Correct Account ID + recovery code permit reset, invalidate sessions, and prevent code reuse', () => {
  const reg = registerAccount({
    email: 'reset-happy@example.com',
    password: 'OldPassword123',
    displayName: 'Ananya',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  const secondLogin = loginAccount({ email: 'reset-happy@example.com', password: 'OldPassword123' });
  assert.equal(secondLogin.ok, true);
  if (!secondLogin.ok) return;

  // Both sessions are valid before reset
  assert.ok(getAuthenticatedUserFromRequest(fakeReqWithToken(reg.authToken)));
  assert.ok(getAuthenticatedUserFromRequest(fakeReqWithToken(secondLogin.authToken)));

  // Step 1-2 verification
  const verified = verifyRecoveryChallenge({
    accountId: reg.user.accountId,
    recoveryCode: reg.recoveryCode,
    clientIp: '10.0.0.1',
  });
  assert.equal(verified.ok, true);
  if (!verified.ok) return;

  // Mismatched confirmation password rejected without consuming code
  const mismatch = completeRecoveryChallenge({
    recoveryToken: verified.recoveryToken,
    newPassword: 'NewPassword456',
    confirmPassword: 'DifferentPassword789',
  });
  assert.equal(mismatch.ok, false);

  // Valid completion
  const completed = completeRecoveryChallenge({
    recoveryToken: verified.recoveryToken,
    newPassword: 'NewPassword456',
    confirmPassword: 'NewPassword456',
  });
  assert.equal(completed.ok, true);

  // Existing sessions MUST be invalidated immediately
  assert.equal(getAuthenticatedUserFromRequest(fakeReqWithToken(reg.authToken)), null);
  assert.equal(getAuthenticatedUserFromRequest(fakeReqWithToken(secondLogin.authToken)), null);

  // Old password rejected, new password works
  assert.equal(loginAccount({ email: 'reset-happy@example.com', password: 'OldPassword123' }).ok, false);
  const newLogin = loginAccount({ email: 'reset-happy@example.com', password: 'NewPassword456' });
  assert.equal(newLogin.ok, true);

  // Recovery code is single-use: trying to reuse it must fail
  const reuse = verifyRecoveryChallenge({
    accountId: reg.user.accountId,
    recoveryCode: reg.recoveryCode,
    clientIp: '10.0.0.2',
  });
  assert.equal(reuse.ok, false);
  if (!reuse.ok) assert.equal(reuse.code, 'RECOVERY_MISMATCH');

  // Reusing the completed challenge token must fail
  const tokenReuse = completeRecoveryChallenge({
    recoveryToken: verified.recoveryToken,
    newPassword: 'AnotherPassword999',
    confirmPassword: 'AnotherPassword999',
  });
  assert.equal(tokenReuse.ok, false);

  // Recovery status reports used (never exposing the code)
  const status = getAccountRecoveryStatus(reg.user.id);
  assert.ok(status);
  assert.equal(status.recoveryStatus, 'used');
  assert.equal(status.resetEventsCount, 1);
  assert.equal(JSON.stringify(status).includes(reg.recoveryCode), false);
});

test('4 & 5. Incorrect recovery code and Account ID alone are rejected with generic non-enumerating errors', () => {
  const reg = registerAccount({
    email: 'reject-test@example.com',
    password: 'Password123',
    displayName: 'Rohan',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  // Account ID alone (empty recovery code)
  const missingCode = verifyRecoveryChallenge({
    accountId: reg.user.accountId,
    recoveryCode: '',
    clientIp: '10.0.0.3',
  });
  assert.equal(missingCode.ok, false);

  // Wrong recovery code vs unknown Account ID return identical generic error message
  const wrongCode = verifyRecoveryChallenge({
    accountId: reg.user.accountId,
    recoveryCode: 'PRTB-AAAA-BBBB-CCCC-DDDD',
    clientIp: '10.0.0.4',
  });
  const unknownId = verifyRecoveryChallenge({
    accountId: 'PRA-ZZZZ-9999',
    recoveryCode: 'PRTB-AAAA-BBBB-CCCC-DDDD',
    clientIp: '10.0.0.5',
  });
  assert.equal(wrongCode.ok, false);
  assert.equal(unknownId.ok, false);
  if (!wrongCode.ok && !unknownId.ok) {
    assert.equal(wrongCode.error, unknownId.error);
    assert.equal(wrongCode.status, 401);
  }
});

test('7. Replaced recovery code invalidates previous code and pending challenge', () => {
  const reg = registerAccount({
    email: 'replace-code@example.com',
    password: 'Password123',
    displayName: 'Meera',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  // Create a pending challenge using the old code
  const oldChallenge = verifyRecoveryChallenge({
    accountId: reg.user.accountId,
    recoveryCode: reg.recoveryCode,
    clientIp: '10.0.0.6',
  });
  assert.equal(oldChallenge.ok, true);
  if (!oldChallenge.ok) return;

  // Wrong current password cannot regenerate recovery code
  const badRegen = regenerateRecoveryCodeAuthenticated({
    userId: reg.user.id,
    currentPassword: 'WrongPassword1',
  });
  assert.equal(badRegen.ok, false);

  // Correct current password generates new recovery code and revokes old one
  const regen = regenerateRecoveryCodeAuthenticated({
    userId: reg.user.id,
    currentPassword: 'Password123',
  });
  assert.equal(regen.ok, true);
  if (!regen.ok) return;
  assert.notEqual(regen.recoveryCode, reg.recoveryCode);
  assert.equal(regen.status.recoveryVersion, 2);

  // Pending challenge from old code version is invalidated
  const staleComplete = completeRecoveryChallenge({
    recoveryToken: oldChallenge.recoveryToken,
    newPassword: 'HijackPassword123',
    confirmPassword: 'HijackPassword123',
  });
  assert.equal(staleComplete.ok, false);

  // Old code rejected
  const oldTry = verifyRecoveryChallenge({
    accountId: reg.user.accountId,
    recoveryCode: reg.recoveryCode,
    clientIp: '10.0.0.7',
  });
  assert.equal(oldTry.ok, false);

  // New code works!
  const newTry = verifyRecoveryChallenge({
    accountId: reg.user.accountId,
    recoveryCode: regen.recoveryCode,
    clientIp: '10.0.0.8',
  });
  assert.equal(newTry.ok, true);
});

test('9. Cross-account ID + recovery code mix is rejected', () => {
  const userA = registerAccount({
    email: 'user-a@example.com',
    password: 'PasswordA123',
    displayName: 'User A',
  });
  const userB = registerAccount({
    email: 'user-b@example.com',
    password: 'PasswordB123',
    displayName: 'User B',
  });
  assert.equal(userA.ok && userB.ok, true);
  if (!userA.ok || !userB.ok) return;

  const crossTry = verifyRecoveryChallenge({
    accountId: userA.user.accountId,
    recoveryCode: userB.recoveryCode,
    clientIp: '10.0.0.9',
  });
  assert.equal(crossTry.ok, false);
});

test('10. Owner account recovery enforces identical single-use, session invalidation, rate limiting, and secret-free audit logs', () => {
  const ownerInit = initializeExclusiveOwnerUserAccount({
    ownerEmail: 'owner-recovery-test@example.com',
    password: 'OwnerPassword123',
    displayName: 'Platform Owner',
  });
  assert.equal(ownerInit.ok, true);
  if (!ownerInit.ok) return;
  assert.match(ownerInit.user.accountId, /^PRA-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  // Wrong code cannot reset owner
  const wrongOwner = verifyRecoveryChallenge({
    accountId: ownerInit.user.accountId,
    recoveryCode: 'PRTB-1111-2222-3333-4444',
    clientIp: '10.0.0.20',
  });
  assert.equal(wrongOwner.ok, false);

  // Valid owner recovery reset
  const verified = verifyRecoveryChallenge({
    accountId: ownerInit.user.accountId,
    recoveryCode: ownerInit.recoveryCode,
    clientIp: '10.0.0.21',
  });
  assert.equal(verified.ok, true);
  if (!verified.ok) return;

  const completed = completeRecoveryChallenge({
    recoveryToken: verified.recoveryToken,
    newPassword: 'OwnerNewPassword456',
    confirmPassword: 'OwnerNewPassword456',
  });
  assert.equal(completed.ok, true);

  // Prior owner session revoked
  assert.equal(getAuthenticatedUserFromRequest(fakeReqWithToken(ownerInit.authToken)), null);

  // Old owner recovery code cannot be reused
  const reuse = verifyRecoveryChallenge({
    accountId: ownerInit.user.accountId,
    recoveryCode: ownerInit.recoveryCode,
    clientIp: '10.0.0.22',
  });
  assert.equal(reuse.ok, false);

  // Rate limit triggers after 5 failed attempts on same Account ID + IP
  for (let i = 0; i < 5; i++) {
    verifyRecoveryChallenge({
      accountId: ownerInit.user.accountId,
      recoveryCode: 'PRTB-XXXX-YYYY-ZZZZ-2222',
      clientIp: '10.9.9.9',
    });
  }
  const throttled = verifyRecoveryChallenge({
    accountId: ownerInit.user.accountId,
    recoveryCode: 'PRTB-XXXX-YYYY-ZZZZ-2222',
    clientIp: '10.9.9.9',
  });
  assert.equal(throttled.ok, false);
  if (!throttled.ok) assert.equal(throttled.status, 429);

  // Audit logs contain NO passwords and NO plaintext recovery codes
  const db = getDb();
  const auditRows = db.prepare('SELECT details_summary FROM owner_audit_logs').all() as Array<{
    details_summary: string;
  }>;
  assert.ok(auditRows.some((r) => r.details_summary.includes('Owner password reset completed')));
  const joined = auditRows.map((r) => r.details_summary).join(' ');
  assert.equal(joined.includes(ownerInit.recoveryCode), false);
  assert.equal(joined.includes('OwnerNewPassword456'), false);
  assert.equal(joined.includes('OwnerPassword123'), false);

  const resetRows = db.prepare('SELECT event_type, outcome, account_id_masked FROM password_resets').all() as Array<{
    event_type: string;
    outcome: string;
    account_id_masked: string | null;
  }>;
  assert.ok(resetRows.some((r) => r.event_type === 'password_reset' && r.outcome === 'success'));
  assert.ok(resetRows.every((r) => !r.account_id_masked || r.account_id_masked.includes('****')));
});
