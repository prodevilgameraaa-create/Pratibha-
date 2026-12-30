import type {
  AuthUser,
  MasterclassFinalProjectPayload,
  MasterclassProgressState,
  MasterclassQuizResult,
  SubscriptionState,
} from '../types/pratibha.ts';
import { isExclusiveOwnerAccount } from './ownerModerationRules.ts';
import { hasActiveProAccess } from './subscriptionRules.ts';

export const MASTERCLASS_TOTAL_DAYS = 15;

export const DEFAULT_TESTING_CHECKLIST_KEYS = [
  'all_buttons_tested',
  'all_pages_navigated',
  'links_verified',
  'mobile_layout_checked',
  'forms_and_validation_checked',
  'console_errors_cleared',
] as const;

export function resolveMasterclassAccessRole(params: {
  subscription: Pick<
    SubscriptionState,
    'plan' | 'status' | 'currentPeriodEnd' | 'isLiveSubscription' | 'mode'
  > | null;
  authUser: AuthUser | null;
  ownerEmailConfigured: string;
  ownerTokenVerified?: boolean;
  nowMs?: number;
}): { allowed: boolean; role: 'free' | 'pro' | 'owner' } {
  if (
    params.ownerTokenVerified ||
    isExclusiveOwnerAccount(params.authUser, params.ownerEmailConfigured)
  ) {
    return { allowed: true, role: 'owner' };
  }

  if (params.subscription && hasActiveProAccess(params.subscription, params.nowMs)) {
    return { allowed: true, role: 'pro' };
  }

  return { allowed: false, role: 'free' };
}

export function createEmptyMasterclassProgress(): MasterclassProgressState {
  return {
    currentDay: 1,
    completedDays: [],
    completedStepsByDay: {},
    completedTaskDays: [],
    quizResultsByDay: {},
    testingChecklist: {
      all_buttons_tested: false,
      all_pages_navigated: false,
      links_verified: false,
      mobile_layout_checked: false,
      forms_and_validation_checked: false,
      console_errors_cleared: false,
    },
    clientFeedback: {
      clientNameOrType: '',
      whatWorkedWell: '',
      requestedChanges: '',
      mustFixBeforeLaunch: '',
      futureImprovements: '',
    },
    finalProject: {
      websiteConcept: '',
      projectBrief: '',
      originalPrompts: '',
      websitePreviewNotes: '',
      testedFunctionality: '',
      githubRepoUrl: '',
      liveDeploymentUrl: '',
      finalScreenshotNotes: '',
      projectExplanation: '',
    },
    finalEvaluation: null,
    publishedCaseStudyId: null,
    updatedAt: new Date(0).toISOString(),
  };
}

export function normalizeMasterclassProgress(
  raw: Partial<MasterclassProgressState> | null | undefined,
): MasterclassProgressState {
  const base = createEmptyMasterclassProgress();
  if (!raw || typeof raw !== 'object') return base;

  const currentDay =
    typeof raw.currentDay === 'number' &&
    Number.isInteger(raw.currentDay) &&
    raw.currentDay >= 1 &&
    raw.currentDay <= MASTERCLASS_TOTAL_DAYS
      ? raw.currentDay
      : 1;

  const completedDays = Array.isArray(raw.completedDays)
    ? Array.from(
        new Set(
          raw.completedDays.filter(
            (d): d is number =>
              typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= MASTERCLASS_TOTAL_DAYS,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];

  const completedTaskDays = Array.isArray(raw.completedTaskDays)
    ? Array.from(
        new Set(
          raw.completedTaskDays.filter(
            (d): d is number =>
              typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= MASTERCLASS_TOTAL_DAYS,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];

  const completedStepsByDay: Record<number, string[]> = {};
  if (raw.completedStepsByDay && typeof raw.completedStepsByDay === 'object') {
    for (const [k, v] of Object.entries(raw.completedStepsByDay)) {
      const dayNum = Number(k);
      if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= MASTERCLASS_TOTAL_DAYS && Array.isArray(v)) {
        completedStepsByDay[dayNum] = Array.from(
          new Set(v.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)),
        );
      }
    }
  }

  const testingChecklist = { ...base.testingChecklist };
  if (raw.testingChecklist && typeof raw.testingChecklist === 'object') {
    for (const [k, v] of Object.entries(raw.testingChecklist)) {
      if (typeof v === 'boolean') {
        testingChecklist[k] = v;
      }
    }
  }

  const cf = raw.clientFeedback;
  const clientFeedback = {
    clientNameOrType: typeof cf?.clientNameOrType === 'string' ? cf.clientNameOrType.slice(0, 120) : '',
    whatWorkedWell: typeof cf?.whatWorkedWell === 'string' ? cf.whatWorkedWell.slice(0, 1500) : '',
    requestedChanges: typeof cf?.requestedChanges === 'string' ? cf.requestedChanges.slice(0, 1500) : '',
    mustFixBeforeLaunch:
      typeof cf?.mustFixBeforeLaunch === 'string' ? cf.mustFixBeforeLaunch.slice(0, 1500) : '',
    futureImprovements:
      typeof cf?.futureImprovements === 'string' ? cf.futureImprovements.slice(0, 1500) : '',
    aiActionPlan: cf?.aiActionPlan,
  };

  const fp = raw.finalProject;
  const finalProject: MasterclassFinalProjectPayload = {
    websiteConcept: typeof fp?.websiteConcept === 'string' ? fp.websiteConcept.slice(0, 1000) : '',
    projectBrief: typeof fp?.projectBrief === 'string' ? fp.projectBrief.slice(0, 2000) : '',
    originalPrompts: typeof fp?.originalPrompts === 'string' ? fp.originalPrompts.slice(0, 3500) : '',
    websitePreviewNotes:
      typeof fp?.websitePreviewNotes === 'string' ? fp.websitePreviewNotes.slice(0, 1500) : '',
    testedFunctionality:
      typeof fp?.testedFunctionality === 'string' ? fp.testedFunctionality.slice(0, 2000) : '',
    githubRepoUrl: typeof fp?.githubRepoUrl === 'string' ? fp.githubRepoUrl.slice(0, 300) : '',
    liveDeploymentUrl:
      typeof fp?.liveDeploymentUrl === 'string' ? fp.liveDeploymentUrl.slice(0, 300) : '',
    finalScreenshotNotes:
      typeof fp?.finalScreenshotNotes === 'string' ? fp.finalScreenshotNotes.slice(0, 1000) : '',
    projectExplanation:
      typeof fp?.projectExplanation === 'string' ? fp.projectExplanation.slice(0, 2500) : '',
  };

  return {
    currentDay,
    completedDays,
    completedStepsByDay,
    completedTaskDays,
    quizResultsByDay:
      raw.quizResultsByDay && typeof raw.quizResultsByDay === 'object'
        ? (raw.quizResultsByDay as Record<number, MasterclassQuizResult>)
        : {},
    testingChecklist,
    clientFeedback,
    finalProject,
    finalEvaluation: raw.finalEvaluation ?? null,
    publishedCaseStudyId:
      typeof raw.publishedCaseStudyId === 'string' ? raw.publishedCaseStudyId : null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
  };
}

export function computeMasterclassCompletionPercent(
  progress: Pick<MasterclassProgressState, 'completedDays'>,
): number {
  const uniqueCompleted = new Set(
    (progress.completedDays ?? []).filter(
      (d) => Number.isInteger(d) && d >= 1 && d <= MASTERCLASS_TOTAL_DAYS,
    ),
  );
  return Math.round((uniqueCompleted.size / MASTERCLASS_TOTAL_DAYS) * 100);
}

export function canCompleteDay(params: {
  dayNumber: number;
  totalStepsInDay: number;
  completedStepIds: string[];
  taskCompleted: boolean;
  quizPassed: boolean;
}): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (params.completedStepIds.length < params.totalStepsInDay) {
    missing.push(
      `Complete all ${params.totalStepsInDay} step-by-step instructions (${params.completedStepIds.length}/${params.totalStepsInDay} done).`,
    );
  }
  if (!params.taskCompleted) {
    missing.push('Check off the daily practical task.');
  }
  if (!params.quizPassed) {
    missing.push('Pass the Day knowledge quiz (at least 2/3 correct).');
  }
  return {
    ok: missing.length === 0,
    missing,
  };
}

export function gradeQuizSubmission(params: {
  dayNumber: number;
  questions: Array<{ id: string; correctIndex: number; explanation: string }>;
  answers: Record<string, number>;
}): MasterclassQuizResult {
  const feedback = params.questions.map((q) => {
    const selected = typeof params.answers[q.id] === 'number' ? params.answers[q.id] : -1;
    const correct = selected === q.correctIndex;
    return {
      questionId: q.id,
      correct,
      selectedIndex: selected,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    };
  });
  const score = feedback.filter((f) => f.correct).length;
  const total = params.questions.length;
  const minPass = Math.max(1, Math.ceil(total * 0.66));
  return {
    dayNumber: params.dayNumber,
    score,
    total,
    passed: score >= minPass,
    completedAt: new Date().toISOString(),
    feedback,
  };
}

export function validateFinalProjectSubmission(
  payload: MasterclassFinalProjectPayload,
): { ok: true } | { ok: false; error: string } {
  if (payload.websiteConcept.trim().length < 12) {
    return { ok: false, error: 'Describe your website concept in at least 12 characters.' };
  }
  if (payload.projectBrief.trim().length < 15) {
    return { ok: false, error: 'Include your project brief (who it helps and core pages).' };
  }
  if (payload.originalPrompts.trim().length < 15) {
    return { ok: false, error: 'Paste the original AI prompts you created and refined.' };
  }
  if (payload.testedFunctionality.trim().length < 12) {
    return {
      ok: false,
      error: 'List the features you personally tested (and note any remaining limitations honestly).',
    };
  }
  const gh = payload.githubRepoUrl.trim();
  if (gh && !/^https:\/\/github\.com\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+/i.test(gh)) {
    return {
      ok: false,
      error: 'GitHub Repository URL must start with https://github.com/username/repo-name.',
    };
  }
  const live = payload.liveDeploymentUrl.trim();
  if (live && !/^https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i.test(live)) {
    return {
      ok: false,
      error: 'Live Deployment URL must be a valid https:// link (for example, *.onrender.com).',
    };
  }
  if (payload.projectExplanation.trim().length < 20) {
    return {
      ok: false,
      error: 'Write a short explanation (20+ chars) of how you built, tested, and would explain this project.',
    };
  }
  return { ok: true };
}
