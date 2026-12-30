import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GOOGLE_AI_STUDIO_WORKFLOW_15,
  PUBLIC_SOFTWARE_OVERVIEW,
  sanitizeStageForClient,
  SOFTWARE_PROJECTS_A_TO_E,
  SOFTWARE_ROADMAP_STAGES,
} from '../../server/data/softwareMasterclassData.ts';
import {
  canAccessSoftwareMasterclass,
  computeSoftwareCourseCompletion,
  createEmptySoftwareProgress,
  gradeSoftwareQuiz,
  isValidMentorMode,
  SOFTWARE_STAGE_ORDER,
} from './softwareMasterclassRules.ts';

test('AI Software Builder Masterclass contains all 10 roadmap stages in order and all 22 unique modules', () => {
  assert.deepEqual(
    SOFTWARE_ROADMAP_STAGES.map((s) => s.id),
    SOFTWARE_STAGE_ORDER,
  );
  const moduleNums = SOFTWARE_ROADMAP_STAGES.flatMap((s) =>
    s.modules.map((m) => m.moduleNumber),
  ).sort((a, b) => a - b);
  assert.equal(moduleNums.length, 22);
  assert.deepEqual(
    moduleNums,
    Array.from({ length: 22 }, (_, i) => i + 1),
  );
  for (const stage of SOFTWARE_ROADMAP_STAGES) {
    assert.ok(stage.fullLesson.length >= 2, `Stage ${stage.id} missing full lesson`);
    assert.ok(stage.prompts.length >= 1, `Stage ${stage.id} missing copyable prompts`);
    assert.ok(stage.assignment.instructions.length >= 2, `Stage ${stage.id} missing assignment`);
    assert.ok(stage.quiz.length >= 2, `Stage ${stage.id} missing quiz`);
    assert.ok(stage.completionRequirements.length >= 2, `Stage ${stage.id} missing requirements`);
  }
});

test('All 5 guided real software projects (A–E) and 15 Google AI Studio workflow steps are complete', () => {
  assert.deepEqual(
    SOFTWARE_PROJECTS_A_TO_E.map((p) => p.id),
    ['project-a', 'project-b', 'project-c', 'project-d', 'project-e'],
  );
  for (const p of SOFTWARE_PROJECTS_A_TO_E) {
    assert.ok(p.coreFeatures.length >= 5);
    assert.ok(p.buildSteps.length >= 5);
    assert.ok(p.starterPrompt.length > 60);
    assert.ok(p.testingChecklist.length >= 5);
  }
  assert.equal(GOOGLE_AI_STUDIO_WORKFLOW_15.length, 15);
  assert.deepEqual(
    GOOGLE_AI_STUDIO_WORKFLOW_15.map((s) => s.stepNumber),
    Array.from({ length: 15 }, (_, i) => i + 1),
  );
});

test('canAccessSoftwareMasterclass restricts Free users and allows verified PRO or verified Owner', () => {
  assert.equal(canAccessSoftwareMasterclass({ hasVerifiedPro: false, isOwner: false }), false);
  assert.equal(canAccessSoftwareMasterclass({ hasVerifiedPro: true, isOwner: false }), true);
  assert.equal(canAccessSoftwareMasterclass({ hasVerifiedPro: false, isOwner: true }), true);
});

test('PUBLIC_SOFTWARE_OVERVIEW and sanitizeStageForClient never leak protected content or quiz answers', () => {
  const overviewKeys = Object.keys(PUBLIC_SOFTWARE_OVERVIEW);
  assert.ok(!overviewKeys.includes('stages'));
  assert.ok(!overviewKeys.includes('projects'));
  assert.ok(!overviewKeys.includes('prompts'));
  assert.ok(!overviewKeys.includes('fullLesson'));

  const sanitized = sanitizeStageForClient(SOFTWARE_ROADMAP_STAGES[0]);
  for (const q of sanitized.quiz) {
    assert.equal('correctIndex' in q, false);
    assert.equal('explanation' in q, false);
  }
});

test('gradeSoftwareQuiz grades accurately on the server and computeSoftwareCourseCompletion tracks progress cleanly', () => {
  const stage = SOFTWARE_ROADMAP_STAGES[0];
  const perfectAnswers: Record<string, number> = {};
  for (const q of stage.quiz) {
    perfectAnswers[q.id] = q.correctIndex;
  }
  const passRes = gradeSoftwareQuiz(stage.quiz, perfectAnswers);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.score, stage.quiz.length);

  const failRes = gradeSoftwareQuiz(stage.quiz, {});
  assert.equal(failRes.passed, false);
  assert.equal(failRes.score, 0);

  const progress = createEmptySoftwareProgress();
  assert.equal(computeSoftwareCourseCompletion(progress, 10, 22, 15).overallPercent, 0);
  progress.completedStages = ['idea'];
  progress.completedModules = [1, 2];
  progress.completedWorkflowSteps = [1, 2];
  const stats = computeSoftwareCourseCompletion(progress, 10, 22, 15);
  assert.equal(stats.stagesDone, 1);
  assert.equal(stats.modulesDone, 2);
  assert.equal(stats.workflowDone, 2);
  assert.equal(stats.overallPercent, Math.round((5 / 47) * 100));

  assert.equal(isValidMentorMode('diagnose_error'), true);
  assert.equal(isValidMentorMode('fake_mode'), false);
});
