import type {
  Achievement,
  AchievementId,
  DesignAssistantResponse,
  Earning,
  FocusSession,
  Mission,
  MissionAssistantResponse,
  MissionDraft,
  MissionStatus,
  PortfolioProject,
  ProofFeedback,
  ProofVerdict,
  SkillId,
  SkillRecommendation,
  Submission,
  WritingAssistantResponse,
} from '../types/pratibha.ts';

export const DEFAULT_ACHIEVEMENTS: Omit<Achievement, 'unlockedAt'>[] = [
  {
    id: 'first-mission-completed',
    title: 'First Mission Completed',
    description: 'Complete your first practical mission with verified deliverables.',
  },
  {
    id: 'first-project-approved',
    title: 'First Project Approved',
    description: 'Receive a Ready verdict from the AI Proof Checker.',
  },
  {
    id: 'first-portfolio-project',
    title: 'First Portfolio Project',
    description: 'Add your first verified project to your Prooffolio.',
  },
  {
    id: 'seven-day-streak',
    title: 'Seven-Day Learning Streak',
    description: 'Practice and submit or focus consistently for 7 consecutive days.',
  },
  {
    id: 'first-100-received',
    title: 'First ₹100 Received',
    description: 'Record ₹100 or more in confirmed received earnings.',
  },
  {
    id: 'milestone-1000',
    title: '₹1,000 Milestone',
    description: 'Reach ₹1,000 in total confirmed received earnings.',
  },
  {
    id: 'milestone-10000',
    title: '₹10,000 Milestone',
    description: 'Reach ₹10,000 in total confirmed received earnings.',
  },
];

export function isSubmissionApproved(sub: Pick<Submission, 'verdict' | 'feedback'>): boolean {
  return sub.feedback.completionEligible === true && sub.verdict === 'Ready';
}

export function getLatestSubmissionForMission(
  missionId: string,
  submissions: Submission[],
): Submission | undefined {
  const matching = submissions.filter((s) => s.missionId === missionId);
  if (matching.length === 0) return undefined;
  return matching.reduce((latest, curr) => (curr.version > latest.version ? curr : latest), matching[0]);
}

export function isMissionCompleted(missionId: string, submissions: Submission[]): boolean {
  return submissions.some((s) => s.missionId === missionId && isSubmissionApproved(s));
}

export function isMissionUnlocked(
  mission: Mission,
  skillMissions: Mission[],
  submissions: Submission[],
): boolean {
  if (mission.day === 1) return true;
  const previous = skillMissions.find((m) => m.day === mission.day - 1);
  if (!previous) return false;
  return isMissionCompleted(previous.id, submissions);
}

export function computeMissionStatus(
  mission: Mission,
  skillMissions: Mission[],
  submissions: Submission[],
  drafts: Record<string, MissionDraft>,
  reviewingMissionId?: string | null,
): MissionStatus {
  if (reviewingMissionId === mission.id) {
    return 'Under Review';
  }
  if (isMissionCompleted(mission.id, submissions)) {
    return 'Completed';
  }
  const latest = getLatestSubmissionForMission(mission.id, submissions);
  if (latest && !isSubmissionApproved(latest)) {
    return 'Needs Improvement';
  }
  if (!isMissionUnlocked(mission, skillMissions, submissions)) {
    return 'Locked';
  }
  const draft = drafts[mission.id];
  if (draft && (draft.textContent.trim().length > 0 || Boolean(draft.assetId))) {
    return 'In Progress';
  }
  return 'Available';
}

export function getCurrentActiveMission(
  skillMissions: Mission[],
  submissions: Submission[],
): Mission | undefined {
  const ordered = [...skillMissions].sort((a, b) => a.day - b.day);
  const firstIncomplete = ordered.find((m) => !isMissionCompleted(m.id, submissions));
  return firstIncomplete ?? ordered[ordered.length - 1];
}

function toLocalDayKey(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function computeStreakDays(
  submissions: Submission[],
  focusSessions: FocusSession[],
  referenceDate: Date = new Date(),
): number {
  const activeDays = new Set<string>();
  for (const s of submissions) {
    const key = toLocalDayKey(s.createdAt);
    if (key) activeDays.add(key);
  }
  for (const f of focusSessions) {
    if (f.completedMinutes >= 1) {
      const key = toLocalDayKey(f.endedAt || f.startedAt);
      if (key) activeDays.add(key);
    }
  }
  if (activeDays.size === 0) return 0;

  const cursor = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const todayKey = toLocalDayKey(cursor.toISOString());

  // Allow streak to be counted from today or yesterday if today hasn't had activity yet
  if (!activeDays.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    const yesterdayKey = toLocalDayKey(cursor.toISOString());
    if (!activeDays.has(yesterdayKey)) {
      return 0;
    }
  }

  let streak = 0;
  while (true) {
    const key = toLocalDayKey(cursor.toISOString());
    if (!activeDays.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface EarningsSummary {
  totalReceived: number;
  pendingAmount: number;
  monthlyReceived: number;
  currentMilestone: number;
  nextMilestone: number | null;
  progressPercent: number;
}

export function computeEarningsSummary(
  earnings: Earning[],
  referenceDate: Date = new Date(),
): EarningsSummary {
  const targetYear = referenceDate.getFullYear();
  const targetMonth = referenceDate.getMonth();

  let totalReceived = 0;
  let pendingAmount = 0;
  let monthlyReceived = 0;

  for (const entry of earnings) {
    if (entry.entryType && entry.entryType !== 'income') {
      continue;
    }
    const amount = Number.isFinite(entry.amount) && entry.amount > 0 ? entry.amount : 0;
    if (entry.status === 'Received') {
      totalReceived += amount;
      const d = new Date(entry.date);
      if (!Number.isNaN(d.getTime()) && d.getFullYear() === targetYear && d.getMonth() === targetMonth) {
        monthlyReceived += amount;
      }
    } else if (entry.status === 'Pending') {
      pendingAmount += amount;
    }
  }

  let currentMilestone = 0;
  let nextMilestone: number | null = 1000;
  let progressPercent = 0;

  if (totalReceived >= 10000) {
    currentMilestone = 10000;
    nextMilestone = null;
    progressPercent = 100;
  } else if (totalReceived >= 1000) {
    currentMilestone = 1000;
    nextMilestone = 10000;
    progressPercent = Math.min(100, Math.round(((totalReceived - 1000) / 9000) * 100));
  } else {
    currentMilestone = 0;
    nextMilestone = 1000;
    progressPercent = Math.min(100, Math.round((totalReceived / 1000) * 100));
  }

  return {
    totalReceived,
    pendingAmount,
    monthlyReceived,
    currentMilestone,
    nextMilestone,
    progressPercent,
  };
}

export function evaluateAchievements(
  params: {
    submissions: Submission[];
    portfolioProjects: PortfolioProject[];
    earnings: Earning[];
    focusSessions: FocusSession[];
  },
  existing: Achievement[],
  nowIso: string = new Date().toISOString(),
): Achievement[] {
  const approvedCount = params.submissions.filter(isSubmissionApproved).length;
  const streak = computeStreakDays(params.submissions, params.focusSessions, new Date(nowIso));
  const { totalReceived } = computeEarningsSummary(params.earnings, new Date(nowIso));

  const satisfied = new Set<AchievementId>();
  if (approvedCount >= 1) {
    satisfied.add('first-mission-completed');
    satisfied.add('first-project-approved');
  }
  if (params.portfolioProjects.length >= 1) {
    satisfied.add('first-portfolio-project');
  }
  if (streak >= 7) {
    satisfied.add('seven-day-streak');
  }
  if (totalReceived >= 100) {
    satisfied.add('first-100-received');
  }
  if (totalReceived >= 1000) {
    satisfied.add('milestone-1000');
  }
  if (totalReceived >= 10000) {
    satisfied.add('milestone-10000');
  }

  const existingMap = new Map(existing.map((a) => [a.id, a]));
  return DEFAULT_ACHIEVEMENTS.map((def) => {
    const prev = existingMap.get(def.id);
    if (prev?.unlockedAt) {
      return { ...def, unlockedAt: prev.unlockedAt };
    }
    return {
      ...def,
      unlockedAt: satisfied.has(def.id) ? nowIso : null,
    };
  });
}

const VALID_VERDICTS: ReadonlySet<ProofVerdict> = new Set([
  'Ready',
  'Almost there',
  'Needs improvement',
]);

export function normalizeProofVerdict(raw: unknown): ProofVerdict | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (VALID_VERDICTS.has(cleaned as ProofVerdict)) {
    return cleaned as ProofVerdict;
  }
  const lower = cleaned.toLowerCase();
  if (lower === 'ready') return 'Ready';
  if (lower === 'almost there' || lower === 'almost_there' || lower === 'almost-there') {
    return 'Almost there';
  }
  if (
    lower === 'needs improvement' ||
    lower === 'needs_improvement' ||
    lower === 'needs-improvement' ||
    lower === 'need improvement'
  ) {
    return 'Needs improvement';
  }
  return null;
}

export function validateProofFeedbackResponse(
  raw: unknown,
): { ok: true; value: ProofFeedback } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI response is not a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const verdict = normalizeProofVerdict(obj.verdict);
  if (!verdict) {
    return { ok: false, error: 'Invalid verdict value in AI response.' };
  }
  if (typeof obj.summary !== 'string' || obj.summary.trim().length < 5) {
    return { ok: false, error: 'Missing evaluation summary in AI response.' };
  }
  const normalizeList = (val: unknown): string[] =>
    Array.isArray(val)
      ? val.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((s) => s.trim())
      : [];

  const strengths = normalizeList(obj.strengths);
  const problems = normalizeList(obj.problems);
  const improvements = normalizeList(obj.improvements);
  const nextSteps = normalizeList(obj.nextSteps);

  const rawEligible =
    typeof obj.completionEligible === 'boolean'
      ? obj.completionEligible
      : obj.completionEligible === 'true'
        ? true
        : obj.completionEligible === 'false'
          ? false
          : null;

  if (rawEligible === null) {
    return { ok: false, error: 'Missing boolean completionEligible flag in AI response.' };
  }

  // Enforce consistency: only "Ready" verdict can mark completionEligible true
  const completionEligible = verdict === 'Ready' ? rawEligible : false;

  const portfolioSummary =
    typeof obj.portfolioSummary === 'string' && obj.portfolioSummary.trim().length > 0
      ? obj.portfolioSummary.trim()
      : obj.summary.trim();

  return {
    ok: true,
    value: {
      verdict,
      summary: obj.summary.trim(),
      strengths,
      problems,
      improvements,
      nextSteps,
      completionEligible,
      portfolioSummary,
    },
  };
}

const VALID_SKILLS: ReadonlySet<SkillId> = new Set(['canva-poster-design', 'content-writing']);

export function validateSkillRecommendationResponse(
  raw: unknown,
): { ok: true; value: Omit<SkillRecommendation, 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Recommendation response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const skillId = obj.recommendedSkillId;
  if (typeof skillId !== 'string' || !VALID_SKILLS.has(skillId as SkillId)) {
    return { ok: false, error: 'Recommended skill must be canva-poster-design or content-writing.' };
  }
  if (typeof obj.explanation !== 'string' || obj.explanation.trim().length < 10) {
    return { ok: false, error: 'Missing explanation in recommendation response.' };
  }
  if (typeof obj.whyReasonable !== 'string' || obj.whyReasonable.trim().length < 10) {
    return { ok: false, error: 'Missing starting rationale in recommendation response.' };
  }
  if (typeof obj.firstAction !== 'string' || obj.firstAction.trim().length < 5) {
    return { ok: false, error: 'Missing first suggested action in recommendation response.' };
  }

  return {
    ok: true,
    value: {
      recommendedSkillId: skillId as SkillId,
      explanation: obj.explanation.trim(),
      whyReasonable: obj.whyReasonable.trim(),
      firstAction: obj.firstAction.trim(),
    },
  };
}

function normalizeStringArray(val: unknown, maxItems = 6): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, maxItems);
}

export function validateMissionAssistantResponse(
  raw: unknown,
): { ok: true; value: MissionAssistantResponse } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI Mission Assistant response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.answer !== 'string' || obj.answer.trim().length < 10) {
    return { ok: false, error: 'AI Mission Assistant response is missing an answer.' };
  }
  const hints = normalizeStringArray(obj.hints, 5);
  const exampleIdea =
    typeof obj.exampleIdea === 'string' && obj.exampleIdea.trim().length > 0
      ? obj.exampleIdea.trim()
      : 'Start by outlining the key details required by the mission criteria.';
  const nextStep =
    typeof obj.nextStep === 'string' && obj.nextStep.trim().length > 0
      ? obj.nextStep.trim()
      : 'Draft your first version in the workspace and check it against each acceptance item.';

  return {
    ok: true,
    value: {
      answer: obj.answer.trim(),
      hints,
      exampleIdea,
      nextStep,
    },
  };
}

export function validateWritingAssistantResponse(
  raw: unknown,
): { ok: true; value: WritingAssistantResponse } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI Writing Assistant response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.overallReadability !== 'string' || obj.overallReadability.trim().length < 8) {
    return { ok: false, error: 'AI Writing Assistant response is missing overall readability review.' };
  }

  const headlineSuggestions = normalizeStringArray(obj.headlineSuggestions, 5);
  const grammarIssues = normalizeStringArray(obj.grammarIssues, 6);
  const alternativeWording = normalizeStringArray(obj.alternativeWording, 6);

  const unclearSentences: WritingAssistantResponse['unclearSentences'] = [];
  if (Array.isArray(obj.unclearSentences)) {
    for (const item of obj.unclearSentences.slice(0, 5)) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      if (
        typeof entry.original === 'string' &&
        typeof entry.issue === 'string' &&
        typeof entry.suggestion === 'string' &&
        entry.original.trim() &&
        entry.issue.trim() &&
        entry.suggestion.trim()
      ) {
        unclearSentences.push({
          original: entry.original.trim(),
          issue: entry.issue.trim(),
          suggestion: entry.suggestion.trim(),
        });
      }
    }
  }

  return {
    ok: true,
    value: {
      overallReadability: obj.overallReadability.trim(),
      headlineSuggestions,
      grammarIssues,
      unclearSentences,
      alternativeWording,
    },
  };
}

export function validateDesignAssistantResponse(
  raw: unknown,
): { ok: true; value: DesignAssistantResponse } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI Design Assistant response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.overallImpression !== 'string' || obj.overallImpression.trim().length < 10) {
    return { ok: false, error: 'AI Design Assistant response is missing overall visual impression.' };
  }

  return {
    ok: true,
    value: {
      overallImpression: obj.overallImpression.trim(),
      readabilityIssues: normalizeStringArray(obj.readabilityIssues, 6),
      hierarchyFeedback: normalizeStringArray(obj.hierarchyFeedback, 6),
      contrastFeedback: normalizeStringArray(obj.contrastFeedback, 6),
      layoutSuggestions: normalizeStringArray(obj.layoutSuggestions, 6),
    },
  };
}

