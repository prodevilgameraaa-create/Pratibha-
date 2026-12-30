import type { PratibhaState, TestingFeedbackPayload } from '../types/pratibha.ts';

export function normalizeEmail(raw: unknown): { ok: true; email: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Email address is required.' };
  }
  const clean = raw.trim().toLowerCase();
  if (clean.length < 5 || clean.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  return { ok: true, email: clean };
}

export function validatePasswordStrength(
  raw: unknown,
): { ok: true; password: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Password is required.' };
  }
  if (raw.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (raw.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  if (!/[A-Za-z]/.test(raw) || !/[0-9]/.test(raw)) {
    return { ok: false, error: 'Include at least one letter and one number in your password.' };
  }
  return { ok: true, password: raw };
}

export const ACCOUNT_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ACCOUNT_ID_REGEX = /^PRA-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function formatAccountIdInput(raw: string): string {
  const alnum = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!alnum) return '';
  const body = alnum.startsWith('PRA') ? alnum.slice(3) : alnum;
  const trimmed = body.slice(0, 8);
  if (trimmed.length === 0) return alnum.slice(0, 3);
  if (trimmed.length <= 4) return `PRA-${trimmed}`;
  return `PRA-${trimmed.slice(0, 4)}-${trimmed.slice(4)}`;
}

export function validateAccountIdFormat(
  raw: unknown,
): { ok: true; accountId: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Enter your PRATIBHA Account ID (format: PRA-XXXX-XXXX).' };
  }
  const normalized = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!ACCOUNT_ID_REGEX.test(normalized)) {
    return { ok: false, error: 'Enter a valid PRATIBHA Account ID in the format PRA-XXXX-XXXX.' };
  }
  return { ok: true, accountId: normalized };
}

export function formatRecoveryCodeInput(raw: string): string {
  const alnum = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!alnum) return '';
  const body = alnum.startsWith('PRTB') ? alnum.slice(4) : alnum;
  const trimmed = body.slice(0, 16);
  if (!trimmed) return alnum.slice(0, 4);
  const parts = trimmed.match(/.{1,4}/g) ?? [];
  return `PRTB-${parts.join('-')}`;
}

export function validateRecoveryCodeFormat(
  raw: unknown,
): { ok: true; code: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Recovery code is required.' };
  }
  const normalized = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (normalized.length < 8 || normalized.length > 36) {
    return { ok: false, error: 'Enter the exact private Recovery Code provided for your account.' };
  }
  return { ok: true, code: normalized };
}

export function validatePasswordPair(
  newPassword: unknown,
  confirmPassword: unknown,
): { ok: true; password: string } | { ok: false; error: string } {
  const strength = validatePasswordStrength(newPassword);
  if (!strength.ok) return strength;
  if (typeof confirmPassword !== 'string' || confirmPassword !== strength.password) {
    return { ok: false, error: 'New password and confirmation password do not match.' };
  }
  return { ok: true, password: strength.password };
}

export function maskAccountIdForLog(accountId: string): string {
  const clean = accountId.trim().toUpperCase();
  if (clean.length < 4) return 'PRA-****-****';
  return `PRA-****-${clean.slice(-4)}`;
}

export function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, 60);
}

/**
 * Prevents empty local workspace state from overwriting a non-empty cloud workspace on first login.
 */
export function choosePreferredWorkspaceSnapshot(params: {
  localState: PratibhaState;
  remoteState: PratibhaState | null;
}): PratibhaState {
  if (!params.remoteState) return params.localState;
  const localWeight =
    (params.localState.user?.selectedSkillId ? 2 : 0) +
    params.localState.submissions.length * 3 +
    params.localState.portfolioProjects.length * 3 +
    params.localState.earnings.length +
    (params.localState.proWorkspace?.websiteProject.completedSteps.length ?? 0);

  const remoteWeight =
    (params.remoteState.user?.selectedSkillId ? 2 : 0) +
    params.remoteState.submissions.length * 3 +
    params.remoteState.portfolioProjects.length * 3 +
    params.remoteState.earnings.length +
    (params.remoteState.proWorkspace?.websiteProject.completedSteps.length ?? 0);

  if (remoteWeight === 0 && localWeight > 0) {
    return params.localState;
  }
  if (remoteWeight >= localWeight) {
    return params.remoteState;
  }
  return params.localState;
}

const ALLOWED_TESTER_ROLES = new Set([
  'Student',
  'Teacher / School Coordinator',
  'Parent',
  'Internal QA',
]);

export function validateTestingFeedbackInput(
  raw: unknown,
): { ok: true; value: TestingFeedbackPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Feedback submission must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const testerName = typeof obj.testerName === 'string' ? obj.testerName.trim().slice(0, 80) : '';
  const testerRole =
    typeof obj.testerRole === 'string' && ALLOWED_TESTER_ROLES.has(obj.testerRole)
      ? (obj.testerRole as TestingFeedbackPayload['testerRole'])
      : null;

  const workedWell = typeof obj.workedWell === 'string' ? obj.workedWell.trim().slice(0, 1200) : '';
  const feltConfusing = typeof obj.feltConfusing === 'string' ? obj.feltConfusing.trim().slice(0, 1200) : '';
  const bugsEncountered =
    typeof obj.bugsEncountered === 'string' ? obj.bugsEncountered.trim().slice(0, 1200) : '';
  const aiFeedbackHelpful =
    typeof obj.aiFeedbackHelpful === 'string' ? obj.aiFeedbackHelpful.trim().slice(0, 600) : '';
  const studentsWouldUse =
    typeof obj.studentsWouldUse === 'string' ? obj.studentsWouldUse.trim().slice(0, 600) : '';
  const schoolsWouldAdopt =
    typeof obj.schoolsWouldAdopt === 'string' ? obj.schoolsWouldAdopt.trim().slice(0, 600) : '';

  if (testerName.length < 2) {
    return { ok: false, error: 'Please enter your name or tester label (min 2 characters).' };
  }
  if (!testerRole) {
    return { ok: false, error: 'Please choose your tester role.' };
  }
  if (workedWell.length < 5 && feltConfusing.length < 5 && bugsEncountered.length < 5) {
    return {
      ok: false,
      error: 'Please fill in at least one observation on what worked, confused you, or failed.',
    };
  }
  if (!aiFeedbackHelpful || !studentsWouldUse || !schoolsWouldAdopt) {
    return {
      ok: false,
      error: 'Please answer the 3 evaluation questions about AI usefulness and school readiness.',
    };
  }

  return {
    ok: true,
    value: {
      testerName,
      testerRole,
      workedWell: workedWell || 'No notes provided.',
      feltConfusing: feltConfusing || 'None noted.',
      bugsEncountered: bugsEncountered || 'None encountered.',
      aiFeedbackHelpful,
      studentsWouldUse,
      schoolsWouldAdopt,
    },
  };
}
