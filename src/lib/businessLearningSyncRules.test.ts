import assert from 'node:assert/strict';
import test from 'node:test';
import {
  emptyBusinessLearningState,
  mergeBusinessLearningStates,
  mergeMentorMessages,
  sanitizeBusinessLearningState,
} from './businessLearningSyncRules.ts';

test('mergeBusinessLearningStates unions progress without losing server or legacy localStorage records', () => {
  const server = {
    ...emptyBusinessLearningState(),
    completedLessons: ['l1', 'l2'],
    quizScores: { q1: { score: 3, total: 5, updatedAt: '2026-01-01T00:00:00Z' } },
    expenseEntries: [
      { id: 'e1', label: 'Paper', category: 'Material' as const, amountInr: 100, kind: 'expense' as const, createdAt: '2026-01-01T00:00:00Z' },
    ],
  };
  const local = {
    ...emptyBusinessLearningState(),
    completedLessons: ['l2', 'l3'],
    completedMissions: ['m1'],
    quizScores: { q1: { score: 4, total: 5, updatedAt: '2026-01-02T00:00:00Z' } },
    expenseEntries: [
      { id: 'e2', label: 'Sale', category: 'Sample Sale' as const, amountInr: 250, kind: 'income' as const, createdAt: '2026-01-02T00:00:00Z' },
    ],
  };

  const merged = mergeBusinessLearningStates(server, local);
  assert.deepEqual(merged.completedLessons.sort(), ['l1', 'l2', 'l3']);
  assert.deepEqual(merged.completedMissions, ['m1']);
  assert.equal(merged.quizScores.q1.score, 4);
  assert.equal(merged.expenseEntries.length, 2);
});

test('sanitizeBusinessLearningState rejects malformed entries and clamps invalid numeric values', () => {
  const clean = sanitizeBusinessLearningState({
    completedLessons: ['ok', '', 123, 'ok'],
    quizScores: { bad: { score: 999, total: 5 } },
    expenseEntries: [{ id: 'x', label: 'Invalid', category: 'Hacked', amountInr: -50, kind: 'weird' }],
  });
  assert.deepEqual(clean.completedLessons, ['ok']);
  assert.equal(clean.quizScores.bad.score, 5);
  assert.equal(clean.expenseEntries[0].category, 'Other');
  assert.equal(clean.expenseEntries[0].amountInr, 0);
  assert.equal(clean.expenseEntries[0].kind, 'expense');
});

test('mergeMentorMessages deduplicates by id and keeps chronological order capped at 40', () => {
  const merged = mergeMentorMessages(
    [{ id: 'm1', role: 'user', text: 'First', createdAt: '2026-01-01T00:00:00Z' }],
    [
      { id: 'm1', role: 'user', text: 'First', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'm2', role: 'assistant', text: 'Reply', createdAt: '2026-01-01T00:01:00Z' },
    ],
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'm1');
  assert.equal(merged[1].id, 'm2');
});
