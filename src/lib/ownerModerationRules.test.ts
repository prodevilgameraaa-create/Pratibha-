import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOwnerAnalyticsCsv,
  canAccessOwnerConsole,
  canApproveCaseStudyForPublicDisplay,
  canTransitionLiveSession,
  enforceSafeSignupRole,
  isExclusiveOwnerAccount,
  mapAiClassificationToFinalStatus,
  sanitizePublicQuestionView,
  validateAiQuestionModerationResult,
  validateCaseStudyAiEvaluation,
  validateCaseStudyInput,
  validateLiveSessionInput,
} from './ownerModerationRules.ts';
import type { OwnerModeratedQuestion } from '../types/pratibha.ts';

test('owner role enforcement blocks public owner registration and verifies strict server-side email/token isolation', () => {
  assert.equal(enforceSafeSignupRole('owner'), 'student');
  assert.equal(enforceSafeSignupRole('admin'), 'student');
  assert.equal(enforceSafeSignupRole('educator'), 'educator');

  assert.equal(
    isExclusiveOwnerAccount({ email: 'prodevil695@gmail.com', role: 'student' }, 'prodevil695@gmail.com'),
    false,
  );
  assert.equal(
    isExclusiveOwnerAccount({ email: 'other@example.com', role: 'owner' }, 'prodevil695@gmail.com'),
    false,
  );
  assert.equal(
    isExclusiveOwnerAccount({ email: 'PRODEVIL695@GMAIL.COM', role: 'owner' }, 'prodevil695@gmail.com'),
    true,
  );

  assert.equal(
    canAccessOwnerConsole({
      hasVerifiedOwnerToken: false,
      tokenExpired: false,
      tokenRevoked: false,
    }),
    false,
  );
  assert.equal(
    canAccessOwnerConsole({
      hasVerifiedOwnerToken: true,
      tokenExpired: true,
      tokenRevoked: false,
    }),
    false,
  );
  assert.equal(
    canAccessOwnerConsole({
      hasVerifiedOwnerToken: true,
      tokenExpired: false,
      tokenRevoked: true,
    }),
    false,
  );
  assert.equal(
    canAccessOwnerConsole({
      hasVerifiedOwnerToken: true,
      tokenExpired: false,
      tokenRevoked: false,
      appUserEmail: 'student@example.com',
      appUserRole: 'student',
      configuredOwnerEmail: 'prodevil695@gmail.com',
    }),
    false,
  );
  assert.equal(
    canAccessOwnerConsole({
      hasVerifiedOwnerToken: true,
      tokenExpired: false,
      tokenRevoked: false,
      appUserEmail: 'prodevil695@gmail.com',
      appUserRole: 'student',
      configuredOwnerEmail: 'prodevil695@gmail.com',
    }),
    false,
  );
  assert.equal(
    canAccessOwnerConsole({
      hasVerifiedOwnerToken: true,
      tokenExpired: false,
      tokenRevoked: false,
      appUserEmail: 'prodevil695@gmail.com',
      appUserRole: 'owner',
      configuredOwnerEmail: 'prodevil695@gmail.com',
    }),
    true,
  );
});

test('AI moderation validation prevents false rejection of simple beginner questions and strips private AI notes publicly', () => {
  const beginnerFix = validateAiQuestionModerationResult({
    classification: 'REJECTED',
    relevanceScore: 68,
    reasonCategory: 'beginner_or_short_genuine',
    privateReasoning: 'Short question with minor spelling error.',
    politeExplanation: '',
  });
  assert.equal(beginnerFix.ok, true);
  if (beginnerFix.ok) {
    assert.equal(beginnerFix.value.classification, 'NEEDS_REVIEW');
    assert.equal(mapAiClassificationToFinalStatus(beginnerFix.value.classification), 'pending');
  }

  const baseQuestion: OwnerModeratedQuestion = {
    id: 'q1',
    sessionId: 'live-ws-1',
    sessionTitle: 'From First Mission',
    parentQuestionId: null,
    actorKey: 'u:student1',
    authorLabel: 'Riya',
    questionText: 'How to explain my first poster project without fake clients?',
    aiClassification: 'NEEDS_REVIEW',
    aiRelevanceScore: 72,
    aiReasonCategory: 'unclear_needs_context',
    aiPrivateNotes: 'Internal AI note: route to owner.',
    userExplanation: 'Waiting for owner confirmation before public display.',
    finalStatus: 'pending',
    ownerOverride: false,
    isPinned: false,
    isAnswered: false,
    hostAnswerText: null,
    upvotesCount: 0,
    reportCount: 0,
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
  };

  // Another student must NOT see pending question at all
  assert.equal(sanitizePublicQuestionView(baseQuestion, 'u:student2', false), null);

  // Author sees status and polite note, NEVER aiPrivateNotes or aiRelevanceScore
  const mine = sanitizePublicQuestionView(baseQuestion, 'u:student1', false);
  assert.ok(mine);
  assert.equal(mine?.isMine, true);
  assert.equal(mine?.userExplanation, 'Waiting for owner confirmation before public display.');
  assert.equal('aiPrivateNotes' in (mine as unknown as Record<string, unknown>), false);
});

test('case studies require honest reflection fields, supporting proof, and explicit creator permission before public approval', () => {
  const validInput = validateCaseStudyInput({
    missionId: 'poster-day-1',
    missionTitle: 'Event Poster Layout',
    projectTitle: 'Neighbourhood Science Club Poster',
    wantedToBuild: 'A clear 1-page event flyer parents can read quickly on WhatsApp.',
    skillsUsed: ['Canva Poster Design', 'Hierarchy'],
    problemsFaced: 'Initial text crowded the bottom edge and dates blended with background colors.',
    howSolved: 'Created high-contrast cream typography block and separated date badges cleanly.',
    actuallyCreated: 'Completed final A4 poster PNG and verified it via PRATIBHA Proof Checker.',
    whatLearned: 'Spacing and contrast matter more than extra decorative graphics.',
    improveNext: 'Prepare a bilingual Hindi + English layout next time.',
    creatorPublicPermission: false,
  });
  assert.equal(validInput.ok, true);

  assert.equal(
    canApproveCaseStudyForPublicDisplay({
      caseStudy: { creatorPublicPermission: false, aiSupportedByProject: true },
    }).ok,
    false,
  );
  assert.equal(
    canApproveCaseStudyForPublicDisplay({
      caseStudy: { creatorPublicPermission: true, aiSupportedByProject: true },
    }).ok,
    true,
  );
  assert.equal(
    validateCaseStudyAiEvaluation({
      completenessStatus: 'complete',
      supportedByProject: true,
      feedbackSummary: 'Honest, well-structured walkthrough matched to Mission 1.',
    }).ok,
    true,
  );
});

test('live session lifecycle transitions and formula-safe CSV analytics export behave reliably', () => {
  assert.equal(
    validateLiveSessionInput({
      title: 'Live Critique Session',
      description: 'Reviewing student case studies and honest portfolios.',
      topic: 'Honest Prooffolio Writing',
      category: 'Portfolio building',
      scheduledDate: '2026-12-20',
      scheduledTime: '17:00',
      durationMinutes: 45,
    }).ok,
    true,
  );

  assert.equal(canTransitionLiveSession('scheduled', 'go_live').ok, true);
  assert.equal(canTransitionLiveSession('live', 'pause').ok, true);
  assert.equal(canTransitionLiveSession('paused', 'resume').ok, true);
  assert.equal(canTransitionLiveSession('ended', 'go_live').ok, false);

  const csv = buildOwnerAnalyticsCsv({
    questions: [
      {
        id: 'q99',
        sessionId: 's1',
        sessionTitle: 'Honest Prooffolio',
        parentQuestionId: null,
        actorKey: 'u:1',
        authorLabel: 'Aarav',
        questionText: '=cmd|test',
        aiClassification: 'APPROVED',
        aiRelevanceScore: 95,
        aiReasonCategory: 'relevant_question',
        aiPrivateNotes: '',
        userExplanation: null,
        finalStatus: 'approved',
        ownerOverride: false,
        isPinned: false,
        isAnswered: false,
        hostAnswerText: null,
        upvotesCount: 3,
        reportCount: 0,
        createdAt: '2026-12-18T10:00:00.000Z',
        updatedAt: '2026-12-18T10:00:00.000Z',
      },
    ],
    caseStudies: [],
  });
  assert.equal(csv.includes(`"'=cmd|test"`), true);
});
