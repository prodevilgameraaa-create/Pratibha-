import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canCompleteDay,
  computeMasterclassCompletionPercent,
  createEmptyMasterclassProgress,
  gradeQuizSubmission,
  resolveMasterclassAccessRole,
  validateFinalProjectSubmission,
} from './masterclassRules.ts';

test('Masterclass access grants Owner without Pro purchase and blocks free/expired users', () => {
  const freeSub = {
    plan: 'free' as const,
    status: 'free' as const,
    currentPeriodEnd: null,
    isLiveSubscription: false,
    mode: 'live' as const,
  };
  const activeProSub = {
    plan: 'pro' as const,
    status: 'active' as const,
    currentPeriodEnd: new Date(Date.now() + 86_400_000).toISOString(),
    isLiveSubscription: true,
    mode: 'live' as const,
  };
  const expiredProSub = {
    plan: 'pro' as const,
    status: 'expired' as const,
    currentPeriodEnd: new Date(Date.now() - 86_400_000).toISOString(),
    isLiveSubscription: true,
    mode: 'live' as const,
  };

  assert.deepEqual(
    resolveMasterclassAccessRole({
      subscription: freeSub,
      authUser: null,
      ownerEmailConfigured: 'prodevil695@gmail.com',
    }),
    { allowed: false, role: 'free' },
  );

  assert.deepEqual(
    resolveMasterclassAccessRole({
      subscription: expiredProSub,
      authUser: null,
      ownerEmailConfigured: 'prodevil695@gmail.com',
    }),
    { allowed: false, role: 'free' },
  );

  assert.deepEqual(
    resolveMasterclassAccessRole({
      subscription: activeProSub,
      authUser: null,
      ownerEmailConfigured: 'prodevil695@gmail.com',
    }),
    { allowed: true, role: 'pro' },
  );

  // Exclusive owner gets full access even with a free subscription
  assert.deepEqual(
    resolveMasterclassAccessRole({
      subscription: freeSub,
      authUser: {
        id: 'u_owner_1',
        accountId: 'PRA-7K92-MX41',
        email: 'prodevil695@gmail.com',
        displayName: 'PRATIBHA Owner',
        role: 'owner',
        subscriberId: 'sub_owner_1',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ownerEmailConfigured: 'prodevil695@gmail.com',
    }),
    { allowed: true, role: 'owner' },
  );
});

test('Day completion requires all steps, practical task, and passed quiz', () => {
  const incomplete = canCompleteDay({
    dayNumber: 1,
    totalStepsInDay: 4,
    completedStepIds: ['s1', 's2'],
    taskCompleted: false,
    quizPassed: false,
  });
  assert.equal(incomplete.ok, false);
  assert.equal(incomplete.missing.length, 3);

  const ready = canCompleteDay({
    dayNumber: 1,
    totalStepsInDay: 4,
    completedStepIds: ['s1', 's2', 's3', 's4'],
    taskCompleted: true,
    quizPassed: true,
  });
  assert.equal(ready.ok, true);
  assert.equal(ready.missing.length, 0);
});

test('Quiz grading grades accurately and enforces 2/3 pass threshold', () => {
  const result = gradeQuizSubmission({
    dayNumber: 2,
    questions: [
      { id: 'q1', correctIndex: 1, explanation: 'Exp 1' },
      { id: 'q2', correctIndex: 0, explanation: 'Exp 2' },
      { id: 'q3', correctIndex: 2, explanation: 'Exp 3' },
    ],
    answers: { q1: 1, q2: 0, q3: 0 },
  });
  assert.equal(result.score, 2);
  assert.equal(result.total, 3);
  assert.equal(result.passed, true);

  const failed = gradeQuizSubmission({
    dayNumber: 2,
    questions: [
      { id: 'q1', correctIndex: 1, explanation: 'Exp 1' },
      { id: 'q2', correctIndex: 0, explanation: 'Exp 2' },
      { id: 'q3', correctIndex: 2, explanation: 'Exp 3' },
    ],
    answers: { q1: 1, q2: 2, q3: 0 },
  });
  assert.equal(failed.score, 1);
  assert.equal(failed.passed, false);
});

test('Completion percentage and Final Project submission validation behave deterministically', () => {
  const progress = createEmptyMasterclassProgress();
  progress.completedDays = [1, 2, 3];
  assert.equal(computeMasterclassCompletionPercent(progress), 20);

  const badUrl = validateFinalProjectSubmission({
    websiteConcept: 'Local Bakery Showcase Website',
    projectBrief: 'Three-page bakery site with menu, timings, and WhatsApp order link.',
    originalPrompts: 'Hey ChatGPT, create a Google AI Studio prompt for a bakery website.',
    websitePreviewNotes: 'Tested mobile and desktop layout.',
    testedFunctionality: 'Menu filter and contact form tested manually.',
    githubRepoUrl: 'http://not-github.com/test',
    liveDeploymentUrl: 'https://my-bakery.onrender.com',
    finalScreenshotNotes: 'Saved screenshots of home and menu pages.',
    projectExplanation: 'Planned via ChatGPT, built in AI Studio Build Mode, deployed on Render.',
  });
  assert.equal(badUrl.ok, false);

  const valid = validateFinalProjectSubmission({
    websiteConcept: 'Local Bakery Showcase Website',
    projectBrief: 'Three-page bakery site with menu, timings, and WhatsApp order link.',
    originalPrompts: 'Hey ChatGPT, create a Google AI Studio prompt for a bakery website.',
    websitePreviewNotes: 'Tested mobile and desktop layout.',
    testedFunctionality: 'Menu filter and contact form tested manually.',
    githubRepoUrl: 'https://github.com/student-demo/local-bakery-site',
    liveDeploymentUrl: 'https://local-bakery-site.onrender.com',
    finalScreenshotNotes: 'Saved screenshots of home and menu pages.',
    projectExplanation: 'Planned via ChatGPT, built in AI Studio Build Mode, deployed on Render.',
  });
  assert.equal(valid.ok, true);
});
