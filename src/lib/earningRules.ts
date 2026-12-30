import type {
  BusinessGrowthReview,
  BusinessIdeaValidation,
  ClientCommunicationDraft,
  ClientCommScenario,
  ClientCommTone,
  Earning,
  EarningPreferenceMode,
  EarningRoadmap,
  ExperienceLevel,
  OpportunityListing,
  OpportunityMatchResult,
  OpportunityMentorResponse,
  PortfolioAssistantResponse,
  PortfolioProject,
  PricingEstimateInput,
  PricingEstimateResult,
  ProposalDocument,
  SkillId,
  Submission,
  User,
} from '../types/pratibha.ts';
import { isSubmissionApproved } from './missionRules.ts';

function cleanStrings(val: unknown, max = 8): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim())
    .slice(0, max);
}

const EXPERIENCE_BASE_RATES_INR: Record<PricingEstimateInput['experienceLevel'], number> = {
  beginner: 220,
  intermediate: 420,
  experienced: 750,
};

const COMPLEXITY_MULTIPLIERS: Record<PricingEstimateInput['complexity'], number> = {
  basic: 1,
  standard: 1.35,
  advanced: 1.75,
};

export function computeSmartPricingEstimate(input: PricingEstimateInput): PricingEstimateResult {
  const hours = Math.max(0.5, Math.min(400, Number.isFinite(input.hoursRequired) ? input.hoursRequired : 1));
  const toolsCostInr = Math.max(0, Math.min(500000, Number.isFinite(input.toolsCostInr) ? input.toolsCostInr : 0));
  const extraExpensesInr = Math.max(
    0,
    Math.min(500000, Number.isFinite(input.extraExpensesInr) ? input.extraExpensesInr : 0),
  );
  const revisions = Math.max(0, Math.min(20, Math.round(Number.isFinite(input.revisionsIncluded) ? input.revisionsIncluded : 0)));

  const baseHourlyRateInr = EXPERIENCE_BASE_RATES_INR[input.experienceLevel] ?? 220;
  const complexityMultiplier = COMPLEXITY_MULTIPLIERS[input.complexity] ?? 1;

  const laborValueInr = Math.round(hours * baseHourlyRateInr * complexityMultiplier);
  // Each included revision adds ~10% buffer of base labor, capped sensibly
  const revisionBufferInr = Math.round(laborValueInr * Math.min(0.6, revisions * 0.1));
  const directCostsInr = Math.round(toolsCostInr + extraExpensesInr);

  const minimumBreakEvenInr = laborValueInr + directCostsInr;
  const suggestedLowInr = Math.max(minimumBreakEvenInr, Math.round((laborValueInr + revisionBufferInr + directCostsInr) * 0.95));
  const suggestedHighInr = Math.max(suggestedLowInr + 100, Math.round((laborValueInr + revisionBufferInr + directCostsInr) * 1.25));

  const estimatedGrossInr = Math.round((suggestedLowInr + suggestedHighInr) / 2);
  const estimatedExpensesInr = directCostsInr;
  const estimatedNetProfitBeforeTaxInr = estimatedGrossInr - estimatedExpensesInr;
  const effectiveHourlyProfitInr = Math.round(estimatedNetProfitBeforeTaxInr / hours);

  return {
    baseHourlyRateInr,
    complexityMultiplier,
    laborValueInr,
    revisionBufferInr,
    directCostsInr,
    minimumBreakEvenInr,
    suggestedLowInr,
    suggestedHighInr,
    estimatedGrossInr,
    estimatedExpensesInr,
    estimatedNetProfitBeforeTaxInr,
    effectiveHourlyProfitInr,
    disclaimer:
      'Educational estimate only. Actual project pricing depends on client scope, local market expectations, and agreed terms—PRATIBHA never guarantees client rates.',
  };
}

export interface ExtendedEarningsMetrics {
  totalReceivedInr: number;
  pendingPaymentsInr: number;
  totalExpensesInr: number;
  totalRefundsInr: number;
  netProfitInr: number;
  serviceIncomeInr: number;
  digitalProductIncomeInr: number;
  otherIncomeInr: number;
  monthlySeries: Array<{
    monthKey: string;
    label: string;
    incomeInr: number;
    expenseInr: number;
    netInr: number;
  }>;
}

export function computeExtendedEarningsMetrics(
  earnings: Earning[],
  referenceDate: Date = new Date(),
): ExtendedEarningsMetrics {
  let totalReceivedInr = 0;
  let pendingPaymentsInr = 0;
  let totalExpensesInr = 0;
  let totalRefundsInr = 0;
  let serviceIncomeInr = 0;
  let digitalProductIncomeInr = 0;
  let otherIncomeInr = 0;

  const monthMap = new Map<string, { incomeInr: number; expenseInr: number }>();

  for (const item of earnings) {
    const amount = Number.isFinite(item.amount) && item.amount > 0 ? Math.round(item.amount) : 0;
    const entryType = item.entryType ?? 'income';
    const d = new Date(item.date);
    const monthKey = !Number.isNaN(d.getTime())
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      : `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;

    const bucket = monthMap.get(monthKey) ?? { incomeInr: 0, expenseInr: 0 };

    if (entryType === 'expense') {
      totalExpensesInr += amount;
      bucket.expenseInr += amount;
    } else if (entryType === 'refund') {
      totalRefundsInr += amount;
      bucket.expenseInr += amount;
    } else {
      if (item.status === 'Received') {
        totalReceivedInr += amount;
        bucket.incomeInr += amount;
        const source = item.revenueSource ?? 'service';
        if (source === 'digital-product') {
          digitalProductIncomeInr += amount;
        } else if (source === 'other') {
          otherIncomeInr += amount;
        } else {
          serviceIncomeInr += amount;
        }
      } else {
        pendingPaymentsInr += amount;
      }
    }

    monthMap.set(monthKey, bucket);
  }

  const netProfitInr = totalReceivedInr - totalExpensesInr - totalRefundsInr;

  const monthlySeries = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([monthKey, totals]) => {
      const [y, m] = monthKey.split('-').map(Number);
      const dt = new Date(y || 2026, (m || 1) - 1, 1);
      const label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      return {
        monthKey,
        label,
        incomeInr: totals.incomeInr,
        expenseInr: totals.expenseInr,
        netInr: totals.incomeInr - totals.expenseInr,
      };
    });

  return {
    totalReceivedInr,
    pendingPaymentsInr,
    totalExpensesInr,
    totalRefundsInr,
    netProfitInr,
    serviceIncomeInr,
    digitalProductIncomeInr,
    otherIncomeInr,
    monthlySeries,
  };
}

const EXP_RANK: Record<ExperienceLevel, number> = {
  'complete-beginner': 0,
  'tried-a-little': 1,
  'some-practice': 2,
};

export function evaluateOpportunityMatch(
  params: {
    user: User | null;
    submissions: Submission[];
    portfolioProjects: PortfolioProject[];
  },
  listing: OpportunityListing,
): OpportunityMatchResult {
  const selectedSkillId = params.user?.selectedSkillId ?? null;
  const approvedMissionIds = new Set(
    params.submissions.filter(isSubmissionApproved).map((s) => s.missionId),
  );
  const completedMissionsCount = approvedMissionIds.size;
  const portfolioCount = params.portfolioProjects.length;
  const userExp = params.user?.onboardingAnswers?.experienceLevel ?? 'complete-beginner';
  const hoursPerDay = params.user?.onboardingAnswers?.hoursPerDay ?? 1;
  const device = params.user?.onboardingAnswers?.device ?? 'phone';

  const matchReasons: string[] = [];
  const missingRequirements: string[] = [];
  let score = 0;

  if (selectedSkillId && listing.requiredSkillIds.includes(selectedSkillId)) {
    score += 35;
    matchReasons.push(`Matches your active Skill DNA (${selectedSkillId === 'canva-poster-design' ? 'Canva Poster Design' : 'Content Writing'}).`);
  } else {
    missingRequirements.push(
      `Requires skill practice in ${listing.requiredSkillIds
        .map((id) => (id === 'canva-poster-design' ? 'Canva Poster Design' : 'Content Writing'))
        .join(' or ')}.`,
    );
  }

  if (completedMissionsCount >= listing.minCompletedMissions) {
    score += 25;
    matchReasons.push(`You completed ${completedMissionsCount} verified mission(s) (requires ${listing.minCompletedMissions}).`);
  } else {
    missingRequirements.push(
      `Complete ${listing.minCompletedMissions - completedMissionsCount} more mission(s) with a Ready verdict.`,
    );
  }

  if (portfolioCount >= listing.minPortfolioCount) {
    score += 20;
    matchReasons.push(`You have ${portfolioCount} proof project(s) in Prooffolio (requires ${listing.minPortfolioCount}).`);
  } else {
    missingRequirements.push(
      `Add ${listing.minPortfolioCount - portfolioCount} more verified project(s) to Prooffolio first.`,
    );
  }

  if (EXP_RANK[userExp] >= EXP_RANK[listing.minExperience]) {
    score += 10;
    matchReasons.push('Aligned with your current experience level.');
  } else {
    missingRequirements.push(`Recommended after building a bit more practice (${listing.minExperience.replace(/-/g, ' ')}).`);
  }

  if (hoursPerDay >= listing.recommendedHoursPerDay) {
    score += 5;
    matchReasons.push(`Fits your ${hoursPerDay} hr/day schedule.`);
  } else {
    missingRequirements.push(`Suggests around ${listing.recommendedHoursPerDay} hr/day availability.`);
  }

  if (listing.deviceRequirement === 'any' || listing.deviceRequirement === device) {
    score += 5;
  } else {
    missingRequirements.push(`Best completed on a ${listing.deviceRequirement} workflow.`);
  }

  const qualified = missingRequirements.length === 0;
  const readinessLabel: OpportunityMatchResult['readinessLabel'] = qualified
    ? 'Ready to explore'
    : score >= 55
      ? 'Almost qualified'
      : 'Build foundation first';

  return {
    listing,
    qualified,
    readinessLabel,
    matchScore: Math.min(100, score),
    matchReasons,
    missingRequirements,
  };
}

const BLOCKED_URL_PATTERN = /(https?:\/\/|www\.|bit\.ly|t\.me|wa\.me)/i;
const PHONE_PII_PATTERN = /(\+?\d[\d\s\-()]{7,}\d)/;
const EMAIL_PII_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const SPAM_PHRASES = [
  'guaranteed income',
  'earn fast',
  'send fee',
  'crypto signal',
  'buy followers',
  'dm me on whatsapp',
  'click my link',
];

export function moderateWorkshopQuestion(
  rawText: unknown,
): { ok: true; sanitized: string } | { ok: false; error: string } {
  if (typeof rawText !== 'string') {
    return { ok: false, error: 'Please write a valid text question.' };
  }
  const cleaned = rawText.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 8) {
    return { ok: false, error: 'Please write at least 8 characters so the mentor can answer clearly.' };
  }
  if (cleaned.length > 350) {
    return { ok: false, error: 'Please keep workshop questions concise (350 characters or fewer).' };
  }
  if (BLOCKED_URL_PATTERN.test(cleaned)) {
    return { ok: false, error: 'External links are blocked in PRATIBHA LIVE Q&A for learner safety.' };
  }
  if (PHONE_PII_PATTERN.test(cleaned) || EMAIL_PII_PATTERN.test(cleaned)) {
    return {
      ok: false,
      error: 'Please remove phone numbers or email addresses before posting publicly to protect your privacy.',
    };
  }
  const lower = cleaned.toLowerCase();
  if (SPAM_PHRASES.some((phrase) => lower.includes(phrase))) {
    return { ok: false, error: 'Question held by safety moderation. Ask a learning or project question without promotional text.' };
  }
  return { ok: true, sanitized: cleaned };
}

export function sanitizePublicPortfolioShowcase(projects: PortfolioProject[]): Array<{
  id: string;
  title: string;
  skillTitle: string;
  description: string;
  aiSummary: string;
  completionDate: string;
}> {
  return projects
    .filter((p) => p.visibility === 'preview-ready')
    .map((p) => ({
      id: p.id,
      title: p.title,
      skillTitle: p.skillTitle,
      description: p.projectDescription.replace(PHONE_PII_PATTERN, '[redacted]').replace(EMAIL_PII_PATTERN, '[redacted]'),
      aiSummary: p.aiFeedbackSummary.replace(PHONE_PII_PATTERN, '[redacted]').replace(EMAIL_PII_PATTERN, '[redacted]'),
      completionDate: p.completionDate,
    }));
}

// ==========================================
// AI RESPONSE VALIDATORS (EARNING HUB)
// ==========================================

export function validateEarningRoadmapResponse(
  raw: unknown,
  meta: {
    skills: string;
    enjoyCreating: string;
    experienceLevel: string;
    goalToBuild: string;
    weeklyHours: number;
    preferenceMode: EarningPreferenceMode;
  },
): { ok: true; value: Omit<EarningRoadmap, 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Earning roadmap response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.summary !== 'string' || obj.summary.trim().length < 12) {
    return { ok: false, error: 'Earning roadmap is missing summary guidance.' };
  }

  const weeks: EarningRoadmap['weeks'] = [];
  if (Array.isArray(obj.weeks)) {
    for (const item of obj.weeks.slice(0, 8)) {
      if (!item || typeof item !== 'object') continue;
      const w = item as Record<string, unknown>;
      if (typeof w.week === 'string' && typeof w.focusTitle === 'string' && typeof w.deliverable === 'string') {
        weeks.push({
          week: w.week.trim(),
          focusTitle: w.focusTitle.trim(),
          learningActivities: cleanStrings(w.learningActivities, 5),
          deliverable: w.deliverable.trim(),
        });
      }
    }
  }
  if (weeks.length < 3) {
    return { ok: false, error: 'Earning roadmap must include at least 3 structured weeks/stages.' };
  }

  return {
    ok: true,
    value: {
      ...meta,
      summary: obj.summary.trim(),
      weeks,
      nextOpportunityPrep:
        typeof obj.nextOpportunityPrep === 'string' && obj.nextOpportunityPrep.trim()
          ? obj.nextOpportunityPrep.trim()
          : 'Prepare 2-3 verified proof samples before exploring legitimate beginner opportunities.',
      disclaimer:
        'Completing this roadmap builds practical skills and portfolio proof. It does not guarantee income or clients.',
    },
  };
}

export function validateServiceBuilderResponse(raw: unknown): {
  ok: true;
  value: {
    title: string;
    problemSolved: string;
    targetAudience: string;
    deliverable: string;
    includedItems: string[];
    excludedItems: string[];
    deliveryTimeline: string;
    pricingFactors: string;
    requiredTools: string[];
    portfolioAngle: string;
  };
} | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI Service Builder response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.title !== 'string' || obj.title.trim().length < 4) {
    return { ok: false, error: 'AI Service Builder response is missing a service title.' };
  }
  if (typeof obj.problemSolved !== 'string' || obj.problemSolved.trim().length < 10) {
    return { ok: false, error: 'AI Service Builder response is missing problem clarity.' };
  }
  if (typeof obj.deliverable !== 'string' || obj.deliverable.trim().length < 8) {
    return { ok: false, error: 'AI Service Builder response is missing deliverables.' };
  }

  return {
    ok: true,
    value: {
      title: obj.title.trim(),
      problemSolved: obj.problemSolved.trim(),
      targetAudience:
        typeof obj.targetAudience === 'string' && obj.targetAudience.trim()
          ? obj.targetAudience.trim()
          : 'Local small businesses and creators needing clear creative work.',
      deliverable: obj.deliverable.trim(),
      includedItems: cleanStrings(obj.includedItems, 6),
      excludedItems: cleanStrings(obj.excludedItems, 6),
      deliveryTimeline:
        typeof obj.deliveryTimeline === 'string' && obj.deliveryTimeline.trim()
          ? obj.deliveryTimeline.trim()
          : '3–5 working days',
      pricingFactors:
        typeof obj.pricingFactors === 'string' && obj.pricingFactors.trim()
          ? obj.pricingFactors.trim()
          : 'Hours required, asset complexity, and number of revisions.',
      requiredTools: cleanStrings(obj.requiredTools, 6),
      portfolioAngle:
        typeof obj.portfolioAngle === 'string' && obj.portfolioAngle.trim()
          ? obj.portfolioAngle.trim()
          : 'Showcase before/after clarity or real mission samples from your Prooffolio.',
    },
  };
}

export function validateDigitalProductMentorResponse(raw: unknown): {
  ok: true;
  value: {
    originalityAssessment: string;
    improvementChecklist: string[];
    publishingReadinessNotes: string[];
    policyReminders: string[];
    nextStep: string;
  };
} | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI Digital Product Mentor response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.originalityAssessment !== 'string' || obj.originalityAssessment.trim().length < 10) {
    return { ok: false, error: 'Missing originality assessment in AI Digital Product Mentor response.' };
  }
  return {
    ok: true,
    value: {
      originalityAssessment: obj.originalityAssessment.trim(),
      improvementChecklist: cleanStrings(obj.improvementChecklist, 6),
      publishingReadinessNotes: cleanStrings(obj.publishingReadinessNotes, 6),
      policyReminders: cleanStrings(obj.policyReminders, 5),
      nextStep:
        typeof obj.nextStep === 'string' && obj.nextStep.trim()
          ? obj.nextStep.trim()
          : 'Test your digital product files on both mobile and desktop before sharing.',
    },
  };
}

export function validateClientCommunicationResponse(
  raw: unknown,
  meta: { scenario: ClientCommScenario; tone: ClientCommTone },
): {
  ok: true;
  value: Omit<ClientCommunicationDraft, 'id' | 'generatedAt'>;
} | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Client Communication response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.messageBody !== 'string' || obj.messageBody.trim().length < 15) {
    return { ok: false, error: 'Client Communication response is missing a message draft.' };
  }
  return {
    ok: true,
    value: {
      scenario: meta.scenario,
      tone: meta.tone,
      subjectLine:
        typeof obj.subjectLine === 'string' && obj.subjectLine.trim()
          ? obj.subjectLine.trim()
          : `${meta.scenario} — Project Note`,
      messageBody: obj.messageBody.trim(),
      keyChecklist: cleanStrings(obj.keyChecklist, 5),
      safetyReminder:
        typeof obj.safetyReminder === 'string' && obj.safetyReminder.trim()
          ? obj.safetyReminder.trim()
          : 'Never send personal phone numbers, home address, or upfront fees; involve a guardian if under 18.',
    },
  };
}

export function validateProposalBuilderResponse(raw: unknown): {
  ok: true;
  value: ProposalDocument['sections'];
} | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Proposal Builder response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.overview !== 'string' || obj.overview.trim().length < 12) {
    return { ok: false, error: 'Proposal Builder response is missing project overview.' };
  }
  if (typeof obj.proposedSolution !== 'string' || obj.proposedSolution.trim().length < 12) {
    return { ok: false, error: 'Proposal Builder response is missing proposed solution.' };
  }

  return {
    ok: true,
    value: {
      overview: obj.overview.trim(),
      understandingRequirements:
        typeof obj.understandingRequirements === 'string' && obj.understandingRequirements.trim()
          ? obj.understandingRequirements.trim()
          : 'Aligned strictly with your stated scope and deliverables.',
      proposedSolution: obj.proposedSolution.trim(),
      deliverables: cleanStrings(obj.deliverables, 8),
      timelineMilestones: cleanStrings(obj.timelineMilestones, 6),
      pricingBreakdown:
        typeof obj.pricingBreakdown === 'string' && obj.pricingBreakdown.trim()
          ? obj.pricingBreakdown.trim()
          : 'Clear scope-based fee covering agreed deliverables and revisions.',
      portfolioProof: cleanStrings(obj.portfolioProof, 5),
      nextSteps:
        typeof obj.nextSteps === 'string' && obj.nextSteps.trim()
          ? obj.nextSteps.trim()
          : 'Confirm scope and timeline in writing before starting Day 1.',
    },
  };
}

export function validateBusinessIdeaValidationResponse(
  raw: unknown,
  meta: { ideaTitle: string; ideaPitch: string },
): { ok: true; value: Omit<BusinessIdeaValidation, 'id' | 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Business Idea Validator response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.problemAnalysis !== 'string' || obj.problemAnalysis.trim().length < 12) {
    return { ok: false, error: 'Idea validator response is missing problem analysis.' };
  }
  if (typeof obj.targetAudience !== 'string' || obj.targetAudience.trim().length < 8) {
    return { ok: false, error: 'Idea validator response is missing target audience.' };
  }
  return {
    ok: true,
    value: {
      ideaTitle: meta.ideaTitle.trim(),
      ideaPitch: meta.ideaPitch.trim(),
      problemAnalysis: obj.problemAnalysis.trim(),
      targetAudience: obj.targetAudience.trim(),
      existingAlternatives: cleanStrings(obj.existingAlternatives, 6),
      requiredSkillsAndResources: cleanStrings(obj.requiredSkillsAndResources, 6),
      potentialDifficulties: cleanStrings(obj.potentialDifficulties, 6),
      lowCostValidationExperiments: cleanStrings(obj.lowCostValidationExperiments, 5),
      basicBusinessModel:
        typeof obj.basicBusinessModel === 'string' && obj.basicBusinessModel.trim()
          ? obj.basicBusinessModel.trim()
          : 'Start small with direct feedback before building complex infrastructure.',
      possibleRevenuePaths: cleanStrings(obj.possibleRevenuePaths, 5),
      cautionNote:
        'Educational analysis only—no market-size forecasts or profit guarantees are implied.',
    },
  };
}

export function validateBusinessGrowthReviewResponse(
  raw: unknown,
  focusArea: string,
): { ok: true; value: Omit<BusinessGrowthReview, 'id' | 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Business Growth Mentor response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.diagnosisSummary !== 'string' || obj.diagnosisSummary.trim().length < 12) {
    return { ok: false, error: 'Business Growth Mentor response is missing diagnosis summary.' };
  }
  return {
    ok: true,
    value: {
      focusArea,
      diagnosisSummary: obj.diagnosisSummary.trim(),
      unclearOfferings: cleanStrings(obj.unclearOfferings, 5),
      portfolioGaps: cleanStrings(obj.portfolioGaps, 5),
      workflowImprovements: cleanStrings(obj.workflowImprovements, 5),
      nextRecommendedMilestone:
        typeof obj.nextRecommendedMilestone === 'string' && obj.nextRecommendedMilestone.trim()
          ? obj.nextRecommendedMilestone.trim()
          : 'Refine one flagship sample project and clarify your deliverable checklist.',
    },
  };
}

export function validateOpportunityMentorResponse(
  raw: unknown,
): { ok: true; value: Omit<OpportunityMentorResponse, 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI Opportunity Mentor response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.answer !== 'string' || obj.answer.trim().length < 12) {
    return { ok: false, error: 'AI Opportunity Mentor response is missing guidance.' };
  }
  return {
    ok: true,
    value: {
      answer: obj.answer.trim(),
      recommendedChannels: cleanStrings(obj.recommendedChannels, 5),
      readinessChecklist: cleanStrings(obj.readinessChecklist, 6),
      scamCheckTip:
        typeof obj.scamCheckTip === 'string' && obj.scamCheckTip.trim()
          ? obj.scamCheckTip.trim()
          : 'Verify any opportunity independently and walk away immediately if asked for a registration or security fee.',
      nextAction:
        typeof obj.nextAction === 'string' && obj.nextAction.trim()
          ? obj.nextAction.trim()
          : 'Complete one verified portfolio piece aligned with your target service.',
    },
  };
}

export function validatePortfolioAssistantResponse(
  raw: unknown,
): { ok: true; value: Omit<PortfolioAssistantResponse, 'generatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Portfolio Assistant response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.rolePositioning !== 'string' || obj.rolePositioning.trim().length < 10) {
    return { ok: false, error: 'Portfolio Assistant response is missing role positioning.' };
  }
  const polishedDescriptions: PortfolioAssistantResponse['polishedDescriptions'] = [];
  if (Array.isArray(obj.polishedDescriptions)) {
    for (const item of obj.polishedDescriptions.slice(0, 8)) {
      if (!item || typeof item !== 'object') continue;
      const p = item as Record<string, unknown>;
      if (typeof p.projectId === 'string' && typeof p.title === 'string' && typeof p.clientReadySummary === 'string') {
        polishedDescriptions.push({
          projectId: p.projectId.trim(),
          title: p.title.trim(),
          clientReadySummary: p.clientReadySummary.trim(),
        });
      }
    }
  }
  return {
    ok: true,
    value: {
      rolePositioning: obj.rolePositioning.trim(),
      polishedDescriptions,
      missingCaseStudyDetails: cleanStrings(obj.missingCaseStudyDetails, 5),
      safetyChecklist: cleanStrings(obj.safetyChecklist, 5),
    },
  };
}
