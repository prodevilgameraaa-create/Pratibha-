import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEarningsSummary,
  computeMissionStatus,
  computeStreakDays,
  DEFAULT_ACHIEVEMENTS,
  evaluateAchievements,
  isMissionUnlocked,
  validateDesignAssistantResponse,
  validateMissionAssistantResponse,
  validateProofFeedbackResponse,
  validateSkillRecommendationResponse,
  validateWritingAssistantResponse,
} from './missionRules.ts';
import { ILLUSTRATIVE_INDIA_BEACONS, latLonToVector3 } from '../components/three/earthTextures.ts';
import { CONTENT_WRITING_MISSIONS } from '../data/skills.ts';
import type { Earning, FocusSession, ProofFeedback, Submission } from '../types/pratibha.ts';

function makeSubmission(
  missionId: string,
  version: number,
  verdict: 'Ready' | 'Almost there' | 'Needs improvement',
  completionEligible: boolean,
  createdAt = '2026-12-10T10:00:00.000Z',
): Submission {
  const feedback: ProofFeedback = {
    verdict,
    summary: 'Evaluation summary text',
    strengths: ['Clear phrasing'],
    improvements: completionEligible ? [] : ['Add concrete example'],
    nextSteps: ['Proceed or revise'],
    completionEligible,
    portfolioSummary: 'Completed practical writing task.',
  };
  return {
    id: `sub-${missionId}-${version}`,
    missionId,
    skillId: 'content-writing',
    submissionType: 'text',
    content: 'Sample submitted work content here.',
    version,
    verdict,
    feedback,
    createdAt,
  };
}

test('sequential mission unlocking enforces previous mission Ready completion', () => {
  const day1 = CONTENT_WRITING_MISSIONS[0];
  const day2 = CONTENT_WRITING_MISSIONS[1];
  const day3 = CONTENT_WRITING_MISSIONS[2];

  assert.equal(isMissionUnlocked(day1, CONTENT_WRITING_MISSIONS, []), true);
  assert.equal(isMissionUnlocked(day2, CONTENT_WRITING_MISSIONS, []), false);

  const needsWorkSub = makeSubmission(day1.id, 1, 'Almost there', false);
  assert.equal(isMissionUnlocked(day2, CONTENT_WRITING_MISSIONS, [needsWorkSub]), false);
  assert.equal(computeMissionStatus(day1, CONTENT_WRITING_MISSIONS, [needsWorkSub], {}), 'Needs Improvement');

  const readySub = makeSubmission(day1.id, 2, 'Ready', true);
  assert.equal(isMissionUnlocked(day2, CONTENT_WRITING_MISSIONS, [needsWorkSub, readySub]), true);
  assert.equal(isMissionUnlocked(day3, CONTENT_WRITING_MISSIONS, [needsWorkSub, readySub]), false);
  assert.equal(computeMissionStatus(day1, CONTENT_WRITING_MISSIONS, [needsWorkSub, readySub], {}), 'Completed');
  assert.equal(computeMissionStatus(day2, CONTENT_WRITING_MISSIONS, [needsWorkSub, readySub], {}), 'Available');
});

test('draft marks unlocked mission as In Progress', () => {
  const day1 = CONTENT_WRITING_MISSIONS[0];
  const status = computeMissionStatus(day1, CONTENT_WRITING_MISSIONS, [], {
    [day1.id]: {
      missionId: day1.id,
      textContent: 'Draft in progress',
      updatedAt: '2026-12-10T12:00:00.000Z',
    },
  });
  assert.equal(status, 'In Progress');
});

test('earnings tracker excludes Pending amounts from totalReceived and milestones', () => {
  const earnings: Earning[] = [
    {
      id: 'e1',
      amount: 1500,
      category: 'Poster Design',
      date: '2026-12-05',
      status: 'Pending',
      description: 'Waiting on client approval',
      createdAt: '2026-12-05T10:00:00.000Z',
    },
    {
      id: 'e2',
      amount: 600,
      category: 'Content Writing',
      date: '2026-12-08',
      status: 'Received',
      description: 'Shop product descriptions',
      createdAt: '2026-12-08T10:00:00.000Z',
    },
  ];
  const summary = computeEarningsSummary(earnings, new Date('2026-12-12T10:00:00.000Z'));
  assert.equal(summary.totalReceived, 600);
  assert.equal(summary.pendingAmount, 1500);
  assert.equal(summary.monthlyReceived, 600);
  assert.equal(summary.currentMilestone, 0);
  assert.equal(summary.nextMilestone, 1000);
  assert.equal(summary.progressPercent, 60);
});

test('streak computation counts consecutive days and achievements unlock strictly on real conditions', () => {
  const ref = new Date(2026, 11, 12, 18, 0, 0); // Dec 12, 2026 local
  const sessions: FocusSession[] = [];
  const subs: Submission[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const d = new Date(2026, 11, 12 - offset, 12, 0, 0);
    sessions.push({
      id: `f-${offset}`,
      missionId: 'cw-day-1',
      missionTitle: 'Day 1',
      plannedMinutes: 25,
      completedMinutes: 25,
      completed: true,
      startedAt: d.toISOString(),
      endedAt: d.toISOString(),
    });
  }
  assert.equal(computeStreakDays(subs, sessions, ref), 7);

  const initialAch = DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: null }));
  const evaluated = evaluateAchievements(
    {
      submissions: [makeSubmission('cw-day-1', 1, 'Ready', true, ref.toISOString())],
      portfolioProjects: [],
      earnings: [
        {
          id: 'e-pending',
          amount: 5000,
          category: 'Design',
          date: '2026-12-12',
          status: 'Pending',
          description: 'Pending only',
          createdAt: ref.toISOString(),
        },
      ],
      focusSessions: sessions,
    },
    initialAch,
    ref.toISOString(),
  );

  const unlockedIds = new Set(evaluated.filter((a) => a.unlockedAt !== null).map((a) => a.id));
  assert.equal(unlockedIds.has('first-mission-completed'), true);
  assert.equal(unlockedIds.has('first-project-approved'), true);
  assert.equal(unlockedIds.has('seven-day-streak'), true);
  assert.equal(unlockedIds.has('first-portfolio-project'), false);
  assert.equal(unlockedIds.has('first-100-received'), false);
  assert.equal(unlockedIds.has('milestone-1000'), false);
});

test('AI validation prevents non-Ready verdicts from marking completionEligible true', () => {
  const invalidVerdict = validateProofFeedbackResponse({
    verdict: 'Almost there',
    summary: 'Good start but missing CTA.',
    strengths: ['Nice colours'],
    improvements: ['Add clear CTA'],
    nextSteps: ['Resubmit with CTA'],
    completionEligible: true,
    portfolioSummary: 'Draft poster',
  });
  assert.equal(invalidVerdict.ok, true);
  if (invalidVerdict.ok) {
    assert.equal(invalidVerdict.value.completionEligible, false);
  }

  const badSkill = validateSkillRecommendationResponse({
    recommendedSkillId: 'video-editing',
    explanation: 'Some explanation',
    whyReasonable: 'Some reason',
    firstAction: 'Start',
  });
  assert.equal(badSkill.ok, false);
});

test('AI Mission, Writing, and Design assistant validators reject malformed payloads and accept structured output', () => {
  assert.equal(validateMissionAssistantResponse(null).ok, false);
  assert.equal(validateMissionAssistantResponse({ answer: 'short' }).ok, false);
  const validMission = validateMissionAssistantResponse({
    answer: 'Focus on the single benefit a student needs first before explaining how your product works.',
    hints: ['Name the exact user problem in line 1', 'Keep your call-to-action direct'],
    exampleIdea: 'For example, for a study lamp: "Zero-glare focus light for late-night revision."',
    nextStep: 'Draft three 1-line hooks first and pick the clearest one.',
  });
  assert.equal(validMission.ok, true);

  assert.equal(validateWritingAssistantResponse({}).ok, false);
  const validWriting = validateWritingAssistantResponse({
    overallReadability: 'Clear opening, though sentence two packs three ideas together.',
    headlineSuggestions: ['Study Longer Without Eye Strain'],
    grammarIssues: ['Missing comma after introductory phrase in paragraph 1.'],
    unclearSentences: [
      {
        original: 'This lamp is very good and works for students who study late and want brightness.',
        issue: 'Combines too many general claims in one run-on line.',
        suggestion: 'Built for late-night study sessions with adjustable warm brightness.',
      },
    ],
    alternativeWording: ['Replace "very good" with a concrete benefit like "flicker-free LED light".'],
  });
  assert.equal(validWriting.ok, true);

  assert.equal(validateDesignAssistantResponse({ overallImpression: 'ok' }).ok, false);
  const validDesign = validateDesignAssistantResponse({
    overallImpression: 'Strong dark background with clear event title at the top.',
    readabilityIssues: ['Footer venue text looks smaller than comfortable mobile reading size.'],
    hierarchyFeedback: ['Event title leads clearly, followed by date badge.'],
    contrastFeedback: ['Light cyan text stands out sharply on deep navy.'],
    layoutSuggestions: ['Increase bottom margin below the Register button for breathing room.'],
  });
  assert.equal(validDesign.ok, true);
});

test('India illustrative beacons lie strictly on the spherical Earth surface radius', () => {
  const radius = 1.65;
  for (const beacon of ILLUSTRATIVE_INDIA_BEACONS) {
    const [x, y, z] = latLonToVector3(beacon.lat, beacon.lon, radius);
    const dist = Math.hypot(x, y, z);
    assert.ok(Math.abs(dist - radius) < 1e-6, `Expected radius ${radius} for ${beacon.name}, got ${dist}`);
  assert.ok(y > 0, `${beacon.name} should be in the northern hemisphere`);
  }
});

test('Proof Checker normalizes verdict casing and rejects fabricated Pass verdicts', async () => {
  const { normalizeProofVerdict } = await import('./missionRules.ts');
  const { isSupportedSubmissionImageFile } = await import('../utils/imageOptimizer.ts');

  assert.equal(normalizeProofVerdict('Needs Improvement'), 'Needs improvement');
  assert.equal(normalizeProofVerdict('Almost There'), 'Almost there');
  assert.equal(normalizeProofVerdict('ready'), 'Ready');
  assert.equal(normalizeProofVerdict('Pass'), null);

  const normalized = validateProofFeedbackResponse({
    verdict: 'Needs Improvement',
    summary: 'Missing call to action and too brief.',
    strengths: ['Clear headline'],
    improvements: ['Add call to action'],
    nextSteps: ['Resubmit'],
    completionEligible: true,
    portfolioSummary: 'Draft',
  });
  assert.equal(normalized.ok, true);
  if (normalized.ok) {
    assert.equal(normalized.value.verdict, 'Needs improvement');
    assert.equal(normalized.value.completionEligible, false);
  }

  assert.equal(isSupportedSubmissionImageFile({ type: 'image/jpg', name: 'poster.jpg' }), true);
  assert.equal(isSupportedSubmissionImageFile({ type: '', name: 'poster.webp' }), true);
  assert.equal(isSupportedSubmissionImageFile({ type: 'application/pdf', name: 'poster.pdf' }), false);
});

