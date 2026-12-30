import { normalizeProofVerdict } from './missionRules.ts';
import { getNormalizedSubscriptionBadgeStatus } from './subscriptionCountdown.ts';
import { WEBSITE_BUILDER_STEPS_15 } from './websiteBuilderRules.ts';
import type {
  AdvancedProofFeedback,
  ExplorerSkillTrack,
  OwnerDashboardData,
  OwnerSubscriberSummary,
  PaymentHistoryRecord,
  ProjectMentorPlan,
  ProjectMentorReview,
  SkillExplorerFeedback,
  SkillExplorerRoadmap,
  SubscriptionState,
  UpiPaymentProof,
  WebsiteFinalReview,
  WebsiteStepGuide,
} from '../types/pratibha.ts';

export {
  PRO_ANNUAL_DURATION_DAYS,
  PRO_ANNUAL_EQUIVALENT_MONTHLY_INR,
  PRO_ANNUAL_PRICE_INR,
  PRO_ANNUAL_SAVINGS_INR,
  PRO_ANNUAL_SAVINGS_PERCENT,
  PRO_MONTHLY_DURATION_DAYS,
  PRO_MONTHLY_PRICE_INR,
} from './pricingAndCouponRules.ts';

export const PRO_PLAN_NAME = 'PRATIBHA PRO';

export const WEBSITE_BUILDER_STEPS = WEBSITE_BUILDER_STEPS_15;

export const EXPLORER_SKILL_TRACKS: ExplorerSkillTrack[] = [
  'Website development',
  'Graphic design',
  'UI/UX design',
  'Video editing',
  'Content writing',
  'Digital marketing',
  'Basic app development',
  'AI productivity',
  'Automation',
];

function cleanList(val: unknown, max = 6): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, max);
}

/**
 * Pure server/client rule determining whether a subscription state grants Pro access.
 * - Strictly paid: Free, pending_checkout, payment_failed, expired, or non-live/test records NEVER grant Pro access.
 * - Active live subscriptions grant access only if currentPeriodEnd (when set) has not elapsed.
 * - Cancelled live subscriptions keep access strictly until currentPeriodEnd, then lose access.
 */
export function hasActiveProAccess(
  sub: Pick<SubscriptionState, 'plan' | 'status' | 'currentPeriodEnd' | 'isLiveSubscription' | 'mode'>,
  nowMs: number = Date.now(),
): boolean {
  if (sub.plan !== 'pro') return false;
  if (!sub.isLiveSubscription || sub.mode !== 'live') return false;
  if (sub.status === 'active') {
    if (!sub.currentPeriodEnd) return false;
    const endMs = Date.parse(sub.currentPeriodEnd);
    return Number.isFinite(endMs) && endMs > nowMs;
  }
  if (sub.status === 'cancelled') {
    if (!sub.currentPeriodEnd) return false;
    const endMs = Date.parse(sub.currentPeriodEnd);
    return Number.isFinite(endMs) && endMs > nowMs;
  }
  return false;
}

/**
 * Ensures test-mode payments NEVER qualify as a live paid subscription.
 */
export function canActivateLiveSubscription(params: {
  livePaymentsConfigured: boolean;
  signatureValid: boolean;
  providerStatus: string;
  mode: 'live' | 'test';
}): boolean {
  if (!params.livePaymentsConfigured) return false;
  if (params.mode !== 'live') return false;
  if (!params.signatureValid) return false;
  const normalized = params.providerStatus.toLowerCase();
  return normalized === 'active' || normalized === 'authenticated';
}

export const VALID_UPI_APPS = [
  'PhonePe',
  'Google Pay',
  'Paytm',
  'BHIM / Other UPI',
] as const;

export type UpiAppOption = (typeof VALID_UPI_APPS)[number];

export function isValidUpiVpa(raw: string): boolean {
  const clean = raw.trim();
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(clean);
}

export function validateUpiUtr(
  raw: unknown,
): { ok: true; utr: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Enter your 12-digit UPI Transaction / UTR number.' };
  }
  const clean = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9]{10,24}$/.test(clean)) {
    return {
      ok: false,
      error: 'UTR / Transaction ID must be 10 to 24 letters or digits (typically 12 digits).',
    };
  }
  if (/^([A-Z0-9])\1+$/.test(clean)) {
    return {
      ok: false,
      error: 'Please enter the actual UTR reference shown in your UPI payment receipt.',
    };
  }
  return { ok: true, utr: clean };
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountInr: number;
  note: string;
}): string | null {
  if (!isValidUpiVpa(params.upiId)) return null;
  const qs = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.payeeName.trim() || 'PRATIBHA PRO',
    am: params.amountInr.toFixed(2),
    cu: 'INR',
    tn: params.note.trim() || 'PRATIBHA PRO Monthly',
  });
  return `upi://pay?${qs.toString()}`;
}

export function canApproveManualUpiProof(params: {
  adminAuthorized: boolean;
  proofStatus: string;
  utrValid: boolean;
}): boolean {
  return params.adminAuthorized && params.proofStatus === 'pending' && params.utrValid;
}

export function validateOwnerPasscodeInput(
  raw: unknown,
): { ok: true; passcode: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Owner passcode must be a text string.' };
  }
  const clean = raw.trim();
  if (clean.length < 8) {
    return {
      ok: false,
      error: 'Owner passcode must be at least 8 characters long.',
    };
  }
  if (clean.length > 128) {
    return {
      ok: false,
      error: 'Owner passcode must be 128 characters or fewer.',
    };
  }
  return { ok: true, passcode: clean };
}

export function computeOwnerDashboardMetrics(params: {
  subscribers: Array<
    Pick<
      SubscriptionState,
      | 'subscriberId'
      | 'plan'
      | 'billingCycle'
      | 'status'
      | 'mode'
      | 'isLiveSubscription'
      | 'provider'
      | 'currentPeriodStart'
      | 'currentPeriodEnd'
      | 'nextBillingAt'
      | 'paymentHistory'
      | 'pendingUpiProof'
      | 'updatedAt'
    > & {
      userId?: string | null;
      accountId?: string | null;
      customerName?: string | null;
      customerEmail?: string | null;
    }
  >;
  upiProofs: UpiPaymentProof[];
  nowMs?: number;
}): Pick<
  OwnerDashboardData,
  | 'verifiedRevenueInr'
  | 'capturedPaymentsCount'
  | 'activeProCount'
  | 'pendingUpiCount'
  | 'approvedUpiCount'
  | 'rejectedUpiCount'
  | 'totalSubscribers'
  | 'subscribers'
> {
  const nowMs = params.nowMs ?? Date.now();
  let verifiedRevenueInr = 0;
  let capturedPaymentsCount = 0;
  let activeProCount = 0;

  const pendingSubscriberIds = new Set<string>();
  for (const proof of params.upiProofs) {
    if (proof.status === 'pending') pendingSubscriberIds.add(proof.subscriberId);
  }

  const summaries: OwnerSubscriberSummary[] = params.subscribers.map((sub) => {
    const active = hasActiveProAccess(sub, nowMs);
    if (active) {
      activeProCount += 1;
    }
    const hasPendingPayment =
      pendingSubscriberIds.has(sub.subscriberId) ||
      sub.status === 'pending_checkout' ||
      sub.pendingUpiProof?.status === 'pending';

    const displayStatus = getNormalizedSubscriptionBadgeStatus(
      {
        plan: sub.plan,
        status: sub.status,
        hasProAccess: active,
        isLiveSubscription: sub.isLiveSubscription,
        mode: sub.mode,
        currentPeriodEnd: sub.currentPeriodEnd,
        pendingUpiProof: hasPendingPayment ? { status: 'pending' } : sub.pendingUpiProof,
      },
      nowMs,
    );

    const endMs = sub.currentPeriodEnd ? Date.parse(sub.currentPeriodEnd) : NaN;
    const remainingMs =
      active && Number.isFinite(endMs) && endMs > nowMs ? endMs - nowMs : 0;

    const capturedPayments = (sub.paymentHistory ?? []).filter(
      (p: PaymentHistoryRecord) => p.status === 'captured' && p.mode === 'live' && p.amountInr > 0,
    );
    const totalCapturedInr =
      Math.round(capturedPayments.reduce((sum, p) => sum + p.amountInr, 0) * 100) / 100;
    verifiedRevenueInr = Math.round((verifiedRevenueInr + totalCapturedInr) * 100) / 100;
    capturedPaymentsCount += capturedPayments.length;

    return {
      subscriberId: sub.subscriberId,
      userId: sub.userId ?? null,
      accountId: sub.accountId ?? null,
      customerName: sub.customerName ?? null,
      customerEmail: sub.customerEmail ?? null,
      plan: active ? sub.plan : 'free',
      billingCycle: sub.billingCycle ?? null,
      status: displayStatus === 'EXPIRED' && sub.status !== 'expired' ? 'expired' : sub.status,
      displayStatus,
      mode: sub.mode,
      hasProAccess: active,
      provider: sub.provider,
      currentPeriodStart: sub.currentPeriodStart ?? null,
      currentPeriodEnd: sub.currentPeriodEnd,
      nextBillingAt: active ? sub.nextBillingAt : null,
      remainingMs,
      hasPendingPayment,
      verifiedPaymentsCount: capturedPayments.length,
      totalCapturedInr,
      updatedAt: sub.updatedAt,
    };
  });

  summaries.sort((a, b) => {
    const rank = (s: OwnerSubscriberSummary) =>
      s.displayStatus === 'ACTIVE' ? 0 : s.displayStatus === 'PENDING' ? 1 : s.displayStatus === 'EXPIRED' ? 2 : 3;
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return Date.parse(b.updatedAt || '0') - Date.parse(a.updatedAt || '0');
  });

  let pendingUpiCount = 0;
  let approvedUpiCount = 0;
  let rejectedUpiCount = 0;
  for (const proof of params.upiProofs) {
    if (proof.status === 'pending') pendingUpiCount += 1;
    else if (proof.status === 'approved') approvedUpiCount += 1;
    else if (proof.status === 'rejected') rejectedUpiCount += 1;
  }

  return {
    verifiedRevenueInr,
    capturedPaymentsCount,
    activeProCount,
    pendingUpiCount,
    approvedUpiCount,
    rejectedUpiCount,
    totalSubscribers: summaries.length,
    subscribers: summaries,
  };
}

export function validateWebsiteStepGuide(
  raw: unknown,
  expectedStepNumber: number,
): { ok: true; value: WebsiteStepGuide } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Website mentor response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.explanation !== 'string' || obj.explanation.trim().length < 15) {
    return { ok: false, error: 'Website mentor response is missing step explanation.' };
  }
  if (typeof obj.codeWalkthrough !== 'string' || obj.codeWalkthrough.trim().length < 10) {
    return { ok: false, error: 'Website mentor response is missing code explanation.' };
  }

  const def = WEBSITE_BUILDER_STEPS.find((s) => s.stepNumber === expectedStepNumber);
  return {
    ok: true,
    value: {
      stepNumber: expectedStepNumber,
      stepTitle:
        typeof obj.stepTitle === 'string' && obj.stepTitle.trim()
          ? obj.stepTitle.trim()
          : def?.title ?? `Step ${expectedStepNumber}`,
      explanation: obj.explanation.trim(),
      keyConcept:
        typeof obj.keyConcept === 'string' && obj.keyConcept.trim()
          ? obj.keyConcept.trim()
          : 'Build one clear piece at a time and test what you wrote.',
      codeSnippet: typeof obj.codeSnippet === 'string' ? obj.codeSnippet.trim() : '',
      codeWalkthrough: obj.codeWalkthrough.trim(),
      checklist: cleanList(obj.checklist, 5),
      debugOrDesignTip:
        typeof obj.debugOrDesignTip === 'string' && obj.debugOrDesignTip.trim()
          ? obj.debugOrDesignTip.trim()
          : 'Inspect browser DevTools or spacing before moving to the next step.',
      portfolioTakeaway:
        typeof obj.portfolioTakeaway === 'string' && obj.portfolioTakeaway.trim()
          ? obj.portfolioTakeaway.trim()
          : 'Document the problem solved and decision made in this step.',
    },
  };
}

export function validateSkillExplorerRoadmap(
  raw: unknown,
  skillTrack: ExplorerSkillTrack,
): { ok: true; value: Omit<SkillExplorerRoadmap, 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Skill Explorer roadmap response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.overview !== 'string' || obj.overview.trim().length < 15) {
    return { ok: false, error: 'Skill Explorer roadmap is missing an overview.' };
  }

  const lessons: SkillExplorerRoadmap['lessons'] = [];
  if (Array.isArray(obj.lessons)) {
    for (const item of obj.lessons.slice(0, 6)) {
      if (!item || typeof item !== 'object') continue;
      const l = item as Record<string, unknown>;
      if (
        typeof l.title === 'string' &&
        typeof l.summary === 'string' &&
        typeof l.assignment === 'string' &&
        typeof l.deliverable === 'string' &&
        l.title.trim() &&
        l.summary.trim()
      ) {
        lessons.push({
          title: l.title.trim(),
          summary: l.summary.trim(),
          assignment: l.assignment.trim(),
          deliverable: l.deliverable.trim(),
        });
      }
    }
  }
  if (lessons.length < 2) {
    return { ok: false, error: 'Skill Explorer roadmap must include at least 2 practical lessons.' };
  }

  const challengeRaw = obj.skillChallenge as Record<string, unknown> | undefined;
  const finalRaw = obj.finalProject as Record<string, unknown> | undefined;

  if (
    !challengeRaw ||
    typeof challengeRaw.title !== 'string' ||
    typeof challengeRaw.brief !== 'string'
  ) {
    return { ok: false, error: 'Skill Explorer roadmap is missing a practical skill challenge.' };
  }
  if (
    !finalRaw ||
    typeof finalRaw.title !== 'string' ||
    typeof finalRaw.description !== 'string'
  ) {
    return { ok: false, error: 'Skill Explorer roadmap is missing a final project brief.' };
  }

  return {
    ok: true,
    value: {
      skillTrack,
      overview: obj.overview.trim(),
      lessons,
      skillChallenge: {
        title: challengeRaw.title.trim(),
        brief: challengeRaw.brief.trim(),
        successCriteria: cleanList(challengeRaw.successCriteria, 5),
      },
      finalProject: {
        title: finalRaw.title.trim(),
        description: finalRaw.description.trim(),
        portfolioOutcome:
          typeof finalRaw.portfolioOutcome === 'string' && finalRaw.portfolioOutcome.trim()
            ? finalRaw.portfolioOutcome.trim()
            : 'Completed capstone project ready for your Prooffolio.',
      },
    },
  };
}

export function validateSkillExplorerFeedback(
  raw: unknown,
): { ok: true; value: SkillExplorerFeedback } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Skill Explorer feedback is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const verdict = normalizeProofVerdict(obj.verdict);
  if (!verdict) {
    return { ok: false, error: 'Invalid verdict in Skill Explorer feedback.' };
  }
  if (typeof obj.summary !== 'string' || obj.summary.trim().length < 10) {
    return { ok: false, error: 'Missing summary in Skill Explorer feedback.' };
  }
  return {
    ok: true,
    value: {
      verdict,
      summary: obj.summary.trim(),
      strengths: cleanList(obj.strengths, 5),
      improvements: cleanList(obj.improvements, 5),
      nextAction:
        typeof obj.nextAction === 'string' && obj.nextAction.trim()
          ? obj.nextAction.trim()
          : 'Revise your deliverable and run another check.',
    },
  };
}

export function validateProjectMentorPlan(
  raw: unknown,
  ideaSummary: string,
): { ok: true; value: Omit<ProjectMentorPlan, 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Project Mentor roadmap is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.projectTitle !== 'string' || obj.projectTitle.trim().length < 3) {
    return { ok: false, error: 'Project Mentor roadmap is missing a project title.' };
  }
  if (typeof obj.roadmapSummary !== 'string' || obj.roadmapSummary.trim().length < 12) {
    return { ok: false, error: 'Project Mentor roadmap is missing a roadmap summary.' };
  }

  const tasks: ProjectMentorPlan['tasks'] = [];
  if (Array.isArray(obj.tasks)) {
    obj.tasks.slice(0, 8).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const t = item as Record<string, unknown>;
      if (
        typeof t.title === 'string' &&
        typeof t.explanation === 'string' &&
        typeof t.deliverable === 'string' &&
        t.title.trim() &&
        t.explanation.trim()
      ) {
        tasks.push({
          id: typeof t.id === 'string' && t.id.trim() ? t.id.trim() : `task-${idx + 1}`,
          title: t.title.trim(),
          explanation: t.explanation.trim(),
          skillsNeeded: cleanList(t.skillsNeeded, 4),
          deliverable: t.deliverable.trim(),
          completed: false,
        });
      }
    });
  }

  if (tasks.length < 3) {
    return { ok: false, error: 'Project Mentor roadmap must break the idea into at least 3 tasks.' };
  }

  return {
    ok: true,
    value: {
      projectTitle: obj.projectTitle.trim(),
      ideaSummary: ideaSummary.trim(),
      recommendedSkills: cleanList(obj.recommendedSkills, 6),
      recommendedTools: cleanList(obj.recommendedTools, 6),
      roadmapSummary: obj.roadmapSummary.trim(),
      tasks,
    },
  };
}

export function validateWebsiteFinalReview(
  raw: unknown,
): { ok: true; value: Omit<WebsiteFinalReview, 'reviewedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Final website review response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const verdict = normalizeProofVerdict(obj.verdict);
  if (!verdict) {
    return { ok: false, error: 'Invalid verdict in website final review.' };
  }
  if (typeof obj.summary !== 'string' || obj.summary.trim().length < 12) {
    return { ok: false, error: 'Website final review is missing a summary.' };
  }
  return {
    ok: true,
    value: {
      verdict,
      summary: obj.summary.trim(),
      strengths: cleanList(obj.strengths, 5),
      improvements: cleanList(obj.improvements, 5),
      readinessChecklist: cleanList(obj.readinessChecklist, 6),
    },
  };
}

export function validateProjectMentorReview(
  raw: unknown,
  taskId: string,
): { ok: true; value: Omit<ProjectMentorReview, 'reviewedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Project Mentor review is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const verdict = normalizeProofVerdict(obj.verdict);
  if (!verdict) {
    return { ok: false, error: 'Invalid verdict in Project Mentor review.' };
  }
  if (typeof obj.summary !== 'string' || obj.summary.trim().length < 10) {
    return { ok: false, error: 'Missing summary in Project Mentor review.' };
  }
  return {
    ok: true,
    value: {
      taskId,
      verdict,
      summary: obj.summary.trim(),
      strengths: cleanList(obj.strengths, 5),
      improvements: cleanList(obj.improvements, 5),
      nextStep:
        typeof obj.nextStep === 'string' && obj.nextStep.trim()
          ? obj.nextStep.trim()
          : 'Refine your work based on the improvements listed above.',
    },
  };
}

export function validateAdvancedProofFeedback(
  raw: unknown,
): { ok: true; value: AdvancedProofFeedback } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Advanced Proof Checker response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const verdict = normalizeProofVerdict(obj.verdict);
  if (!verdict) {
    return { ok: false, error: 'Invalid verdict in Advanced Proof Checker response.' };
  }
  const requiredFields = [
    'overallSummary',
    'qualityReview',
    'accuracyReview',
    'designReview',
    'creativityReview',
    'completenessReview',
  ] as const;

  for (const field of requiredFields) {
    if (typeof obj[field] !== 'string' || (obj[field] as string).trim().length < 8) {
      return { ok: false, error: `Missing ${field} in Advanced Proof Checker response.` };
    }
  }

  const completionEligible = verdict === 'Ready' && (obj.completionEligible === true || obj.completionEligible === 'true');

  return {
    ok: true,
    value: {
      verdict,
      overallSummary: (obj.overallSummary as string).trim(),
      qualityReview: (obj.qualityReview as string).trim(),
      accuracyReview: (obj.accuracyReview as string).trim(),
      designReview: (obj.designReview as string).trim(),
      creativityReview: (obj.creativityReview as string).trim(),
      completenessReview: (obj.completenessReview as string).trim(),
      improvementsNeeded: cleanList(obj.improvementsNeeded, 6),
      nextSteps: cleanList(obj.nextSteps, 5),
      completionEligible,
    },
  };
}
