import test from 'node:test';
import assert from 'node:assert/strict';
import {
  choosePreferredWorkspaceSnapshot,
  formatAccountIdInput,
  formatRecoveryCodeInput,
  maskAccountIdForLog,
  normalizeEmail,
  sanitizeDisplayName,
  validateAccountIdFormat,
  validatePasswordPair,
  validatePasswordStrength,
  validateRecoveryCodeFormat,
  validateTestingFeedbackInput,
} from './authAndSyncRules.ts';
import type { PratibhaState } from '../types/pratibha.ts';

function makeMinimalState(overrides?: Partial<PratibhaState>): PratibhaState {
  return {
    user: null,
    drafts: {},
    submissions: [],
    portfolioProjects: [],
    earnings: [],
    achievements: [],
    focusSessions: [],
    preferences: { theme: 'dark', reducedMotion: false, prefer2DConstellation: false },
    ...overrides,
  };
}

test('email, password, recovery code, and display name validators enforce safe bounds', () => {
  assert.equal(normalizeEmail('bad-email').ok, false);
  const okEmail = normalizeEmail('  Student@School.edu  ');
  assert.equal(okEmail.ok, true);
  if (okEmail.ok) assert.equal(okEmail.email, 'student@school.edu');

  assert.equal(validatePasswordStrength('short1').ok, false);
  assert.equal(validatePasswordStrength('onlyletters').ok, false);
  assert.equal(validatePasswordStrength('Pratibha2026').ok, true);

  assert.equal(validatePasswordPair('Pratibha2026', 'Mismatch2026').ok, false);
  assert.equal(validatePasswordPair('Pratibha2026', 'Pratibha2026').ok, true);

  assert.equal(formatAccountIdInput('pra7k92mx41'), 'PRA-7K92-MX41');
  assert.equal(validateAccountIdFormat('PRA-7K92-MX41').ok, true);
  assert.equal(validateAccountIdFormat('BAD-ID').ok, false);
  assert.equal(maskAccountIdForLog('PRA-7K92-MX41'), 'PRA-****-MX41');

  assert.equal(formatRecoveryCodeInput('prtbabcd1234efgh5678'), 'PRTB-ABCD-1234-EFGH-5678');
  assert.equal(validateRecoveryCodeFormat('123').ok, false);
  const rec = validateRecoveryCodeFormat('  prtb-9942-abcd  ');
  assert.equal(rec.ok, true);
  if (rec.ok) assert.equal(rec.code, 'PRTB-9942-ABCD');

  assert.equal(sanitizeDisplayName('  Aarav   Sharma  '), 'Aarav Sharma');
});

test('choosePreferredWorkspaceSnapshot preserves non-empty cloud or local progress safely', () => {
  const emptyLocal = makeMinimalState();
  const activeRemote = makeMinimalState({
    user: {
      id: 'u1',
      displayName: 'Ananya',
      onboardingAnswers: null,
      selectedSkillId: 'content-writing',
      recommendation: null,
      createdAt: '2026-12-10T00:00:00.000Z',
    },
  });

  const chosen = choosePreferredWorkspaceSnapshot({ localState: emptyLocal, remoteState: activeRemote });
  assert.equal(chosen.user?.selectedSkillId, 'content-writing');

  const activeLocal = makeMinimalState({
    user: {
      id: 'u2',
      displayName: 'Rohan',
      onboardingAnswers: null,
      selectedSkillId: 'canva-poster-design',
      recommendation: null,
      createdAt: '2026-12-11T00:00:00.000Z',
    },
  });
  const chosenLocal = choosePreferredWorkspaceSnapshot({ localState: activeLocal, remoteState: emptyLocal });
  assert.equal(chosenLocal.user?.selectedSkillId, 'canva-poster-design');
});

test('validateTestingFeedbackInput rejects empty submissions and accepts valid QA notes', () => {
  assert.equal(validateTestingFeedbackInput({}).ok, false);
  const res = validateTestingFeedbackInput({
    testerName: 'Meera Nair',
    testerRole: 'Teacher / School Coordinator',
    workedWell: 'Skill DNA onboarding and proof feedback are easy for students.',
    feltConfusing: 'Payment instructions need a short summary.',
    bugsEncountered: 'None encountered.',
    aiFeedbackHelpful: 'Yes, honest critique helped improve drafts.',
    studentsWouldUse: 'Yes, especially Class 9-12 clubs.',
    schoolsWouldAdopt: 'Likely as an afternoon skill lab.',
  });
  assert.equal(res.ok, true);
});
