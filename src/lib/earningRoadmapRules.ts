/**
 * Pure domain rules, types, opportunity aggregation, achievement logic,
 * and pricing/validation helpers for the PRATIBHA Skill-to-Earning System.
 *
 * Strictly zero mock data, zero fabricated earnings, zero unverified badges.
 */

export type EarningStageNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface EarningStageMeta {
  number: EarningStageNumber;
  id: string;
  shortTitle: string;
  title: string;
  subtitle: string;
}

export const EARNING_STAGES: readonly EarningStageMeta[] = [
  {
    number: 1,
    id: 'what-to-sell',
    shortTitle: 'What to Sell',
    title: 'Stage 1 — What Can You Sell?',
    subtitle: 'Turn this skill into concrete services, digital assets, physical goods, or value-based business offers.',
  },
  {
    number: 2,
    id: 'where-to-find',
    shortTitle: 'Find Channels',
    title: 'Stage 2 — Where Can You Find Customers?',
    subtitle: 'Verified, skill-matched platforms and offline channels with real fees, age rules, and trade-offs.',
  },
  {
    number: 3,
    id: 'first-customer',
    shortTitle: 'First Customer',
    title: 'Stage 3 — How to Find Your First Customer',
    subtitle: 'Research, approach, propose, follow up, and handle rejection professionally without spam.',
  },
  {
    number: 4,
    id: 'portfolio',
    shortTitle: 'Portfolio',
    title: 'Stage 4 — Build a Professional Portfolio',
    subtitle: 'Show real proof of work using PRATIBHA missions and self-initiated sample projects—no fake clients.',
  },
  {
    number: 5,
    id: 'first-offer',
    shortTitle: 'First Offer',
    title: 'Stage 5 — Create Your First Offer & Pricing',
    subtitle: 'Package clear deliverables, turnaround, revision limits, and value-based beginner to advanced tiers.',
  },
  {
    number: 6,
    id: 'communication',
    shortTitle: 'Templates',
    title: 'Stage 6 — Customer Communication Templates',
    subtitle: 'Editable, respectful scripts tailored to this exact skill for every stage of a real client conversation.',
  },
  {
    number: 7,
    id: 'simulation',
    shortTitle: 'Simulation',
    title: 'Stage 7 — Complete a Real-World Simulation',
    subtitle: 'Practice responding to a fictional client brief and receive structured AI feedback before pitching real people.',
  },
  {
    number: 8,
    id: 'tracker',
    shortTitle: 'Tracker',
    title: 'Stage 8 — First Customer Tracker',
    subtitle: 'Track practice leads, potential opportunities, confirmed orders, pending invoices, and actually received payments separately.',
  },
] as const;

export type OpportunityModelTag =
  | 'freelancing'
  | 'digital-product'
  | 'physical-product'
  | 'local-service'
  | 'b2b-service'
  | 'publishing'
  | 'ecommerce'
  | 'software-product'
  | 'employment-internship'
  | 'entrepreneurship'
  | 'finance-education';

export interface VerifiedPlatform {
  id: string;
  name: string;
  kind: 'marketplace' | 'digital-marketplace' | 'publishing' | 'local' | 'direct-outreach' | 'creator-community' | 'education' | 'networking' | 'portfolio-showcase' | 'ecommerce';
  verificationStatus: 'official-policy-verified' | 'channel-guidance';
  lastVerifiedLabel: string;
  whatItIs: string;
  whatCanBeSold: string;
  minAgeSummary: string;
  requiresGuardianUnder18: boolean;
  under13Allowed: boolean;
  feesSummary: string;
  portfolioSetup: string;
  presentationTips: string;
  pros: string[];
  cons: string[];
  officialPolicyUrl?: string;
  safetyReminder: string;
}

export interface OfferTier {
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  packageName: string;
  idealFor: string;
  deliverables: string[];
  turnaround: string;
  revisions: string;
  valueExplanation: string;
}

export interface CommunicationTemplates {
  firstIntroduction: string;
  outreachMessage: string;
  proposalTemplate: string;
  portfolioIntroduction: string;
  followUpMessage: string;
  requirementQuestions: string;
  projectDelivery: string;
  feedbackRequest: string;
  referralRequest: string;
}

export interface PracticeSimulationBrief {
  title: string;
  fictionalClientName: string;
  clientContext: string;
  challenge: string;
  deliverablesRequested: string[];
  constraints: string[];
  evaluationCriteria: string[];
  proExtensionPrompt: string;
}

export interface SkillEarningRoadmap {
  skillId: string;
  skillTitle: string;
  isCustomSkill?: boolean;
  isFinanceEducationalOnly?: boolean;
  financeSafetyNotice?: string;
  businessModels: OpportunityModelTag[];
  summary: string;
  // Core 10 skill-specific intelligence fields
  whatCanBeSold: {
    services: string[];
    digitalProducts: string[];
    physicalProducts: string[];
    businessOpportunities: string[];
    beginnerOpportunities: string[];
    advancedOpportunities: string[];
    realExamples: string[];
  };
  whoNeedsIt: string[];
  whereToFindCustomers: string[];
  platformIds: string[];
  portfolioIdeas: {
    recommendedProjects: string[];
    structureChecklist: string[];
    presentationTips: string[];
    beforeAfterTip: string;
  };
  packaging: {
    serviceHeadline: string;
    revisionPolicy: string;
    deliveryExpectations: string;
    tiers: [OfferTier, OfferTier, OfferTier];
    pricingFactors: string[];
  };
  outreachApproach: {
    identificationSteps: string[];
    researchTips: string[];
    approachMethod: string;
    followUpRhythm: string;
    rejectionHandling: string;
    realisticScenario: string;
  };
  beginnerProjects: string[];
  commonChallenges: string[];
  nextSteps: string[];
  communicationTemplates: CommunicationTemplates;
  simulation: PracticeSimulationBrief;
  proAdvancedLessons: string[];
}

export type OpportunityRecordKind = 'practice' | 'potential' | 'confirmed';
export type ContactStatus = 'not-contacted' | 'researched' | 'contacted' | 'replied' | 'declined';
export type ProposalStatus = 'none' | 'drafted' | 'sent' | 'accepted' | 'rejected';
export type ProjectStatus = 'not-started' | 'in-progress' | 'delivered' | 'cancelled';
export type PaymentStatus = 'none' | 'pending' | 'received';

export interface EarningOpportunityRecord {
  id: string;
  skillId: string;
  skillTitle: string;
  recordKind: OpportunityRecordKind;
  customerName: string;
  opportunityType: string;
  channel: string;
  contactStatus: ContactStatus;
  proposalStatus: ProposalStatus;
  followUpDate: string;
  projectStatus: ProjectStatus;
  agreedValueInr: number;
  paymentStatus: PaymentStatus;
  receivedAmountInr: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityTotals {
  practiceCount: number;
  potentialCount: number;
  confirmedCount: number;
  proposalsPreparedCount: number;
  deliveredProjectsCount: number;
  agreedPipelineInr: number;
  pendingPaymentsInr: number;
  receivedPaymentsInr: number;
  receivedPaymentRecordsCount: number;
}

export interface EarningRoadmapProgressRow {
  skillId: string;
  completedStages: EarningStageNumber[];
  commsPracticedCount: number;
  opportunitiesResearchedCount: number;
  proposalsPreparedCount: number;
  simulationsCompletedCount: number;
  updatedAt: string;
}

export interface EarningDashboardMetrics {
  skillsStartedLearning: number;
  lessonsCompleted: number;
  portfolioProjectsCompleted: number;
  opportunitiesResearched: number;
  proposalsPrepared: number;
  simulationsCompleted: number;
  communicationPractices: number;
  projectsDelivered: number;
  verifiedPaymentsReceivedCount: number;
  verifiedPaymentsReceivedInr: number;
  pendingPaymentsInr: number;
  potentialPipelineInr: number;
  practiceEntriesCount: number;
}

export interface EarningAchievementBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  requirementText: string;
  currentValue: number;
  targetValue: number;
}

export interface EarningSimulationSubmission {
  id: string;
  skillId: string;
  scenarioTitle: string;
  submissionText: string;
  isPractice: true;
  aiVerdict: 'Strong' | 'Developing' | 'Needs Work' | string;
  aiScore: number;
  strengths: string[];
  improvements: string[];
  revisedSnippetTip: string;
  summaryFeedback: string;
  createdAt: string;
}

export interface PricingEstimateInput {
  estimatedHours: number;
  hourlyValueBasisInr: number;
  toolOrMaterialCostInr: number;
  platformFeePercent: number;
  complexityMultiplier: number;
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
}

export interface PricingEstimateResult {
  baseCostInr: number;
  platformFeeAllowanceInr: number;
  suggestedQuoteInr: number;
  netAfterFeeAndCostsInr: number;
  educationalNote: string;
}

/**
 * Pure aggregation that strictly separates practice, potential, confirmed,
 * pending payments, and actually received payments.
 *
 * - Practice entries NEVER contribute to pipeline, pending, or received totals.
 * - Potential / proposed entries NEVER contribute to confirmed or received totals.
 * - Pending payments NEVER contribute to received totals.
 * - Received totals ONLY count confirmed records with paymentStatus === 'received'
 *   and positive receivedAmountInr.
 */
export function computeOpportunityTotals(
  records: ReadonlyArray<EarningOpportunityRecord>,
): OpportunityTotals {
  let practiceCount = 0;
  let potentialCount = 0;
  let confirmedCount = 0;
  let proposalsPreparedCount = 0;
  let deliveredProjectsCount = 0;
  let agreedPipelineInr = 0;
  let pendingPaymentsInr = 0;
  let receivedPaymentsInr = 0;
  let receivedPaymentRecordsCount = 0;

  for (const r of records) {
    if (r.proposalStatus === 'drafted' || r.proposalStatus === 'sent' || r.proposalStatus === 'accepted') {
      proposalsPreparedCount += 1;
    }

    if (r.recordKind === 'practice') {
      practiceCount += 1;
      continue;
    }

    if (r.recordKind === 'potential') {
      potentialCount += 1;
      if (r.agreedValueInr > 0 && Number.isFinite(r.agreedValueInr)) {
        agreedPipelineInr += Math.round(r.agreedValueInr);
      }
      continue;
    }

    if (r.recordKind === 'confirmed') {
      confirmedCount += 1;
      if (r.projectStatus === 'delivered') {
        deliveredProjectsCount += 1;
      }
      if (r.paymentStatus === 'pending' && r.agreedValueInr > 0 && Number.isFinite(r.agreedValueInr)) {
        pendingPaymentsInr += Math.round(r.agreedValueInr);
      }
      if (r.paymentStatus === 'received' && r.receivedAmountInr > 0 && Number.isFinite(r.receivedAmountInr)) {
        receivedPaymentsInr += Math.round(r.receivedAmountInr);
        receivedPaymentRecordsCount += 1;
      }
    }
  }

  return {
    practiceCount,
    potentialCount,
    confirmedCount,
    proposalsPreparedCount,
    deliveredProjectsCount,
    agreedPipelineInr,
    pendingPaymentsInr,
    receivedPaymentsInr,
    receivedPaymentRecordsCount,
  };
}

/**
 * Evaluates the 5 honest achievement badges strictly against genuine user records.
 * Unverified or practice-only entries NEVER unlock real project/payment badges.
 */
export function computeEarningAchievements(
  metrics: EarningDashboardMetrics,
): EarningAchievementBadge[] {
  return [
    {
      id: 'first-portfolio',
      title: 'First Portfolio',
      description: 'Saved at least 1 real completed project in Prooffolio.',
      requirementText: 'Complete 1 portfolio project',
      unlocked: metrics.portfolioProjectsCompleted >= 1,
      currentValue: metrics.portfolioProjectsCompleted,
      targetValue: 1,
    },
    {
      id: 'first-proposal',
      title: 'First Proposal',
      description: 'Drafted or sent at least 1 structured service or product proposal.',
      requirementText: 'Prepare 1 proposal',
      unlocked: metrics.proposalsPrepared >= 1,
      currentValue: metrics.proposalsPrepared,
      targetValue: 1,
    },
    {
      id: 'first-simulation',
      title: 'First Completed Simulation',
      description: 'Completed and reviewed at least 1 fictional client practice simulation.',
      requirementText: 'Complete 1 practice simulation',
      unlocked: metrics.simulationsCompleted >= 1,
      currentValue: metrics.simulationsCompleted,
      targetValue: 1,
    },
    {
      id: 'first-verified-project',
      title: 'First Verified Project',
      description: 'Marked at least 1 confirmed (non-practice) customer project as delivered.',
      requirementText: 'Deliver 1 confirmed customer project',
      unlocked: metrics.projectsDelivered >= 1,
      currentValue: metrics.projectsDelivered,
      targetValue: 1,
    },
    {
      id: 'first-confirmed-payment',
      title: 'First Confirmed Payment',
      description: 'Recorded at least 1 actually received payment (excluding pending or proposed amounts).',
      requirementText: 'Receive 1 confirmed payment',
      unlocked: metrics.verifiedPaymentsReceivedCount >= 1 && metrics.verifiedPaymentsReceivedInr > 0,
      currentValue: metrics.verifiedPaymentsReceivedCount,
      targetValue: 1,
    },
  ];
}

/**
 * Resolves the user's current active stage number (1..8) based on completed stages.
 */
export function resolveCurrentEarningStage(completedStages: ReadonlyArray<number>): EarningStageNumber {
  const done = new Set(completedStages);
  for (const stage of EARNING_STAGES) {
    if (!done.has(stage.number)) {
      return stage.number;
    }
  }
  return 8;
}

/**
 * Educational pricing calculator (never promises guaranteed income).
 */
export function calculateEducationalPricing(input: PricingEstimateInput): PricingEstimateResult {
  const hours = Math.max(0.5, Math.min(500, Number(input.estimatedHours) || 1));
  const rate = Math.max(50, Math.min(50000, Number(input.hourlyValueBasisInr) || 100));
  const costs = Math.max(0, Math.min(500000, Number(input.toolOrMaterialCostInr) || 0));
  const feePct = Math.max(0, Math.min(45, Number(input.platformFeePercent) || 0));
  const expFactor =
    input.experienceLevel === 'advanced' ? 1.4 : input.experienceLevel === 'intermediate' ? 1.15 : 1;
  const complexity = Math.max(0.8, Math.min(2.5, Number(input.complexityMultiplier) || 1));

  const labor = hours * rate * expFactor * complexity;
  const baseCostInr = Math.round(labor + costs);
  const feeMultiplier = feePct > 0 ? 1 / (1 - feePct / 100) : 1;
  const suggestedQuoteInr = Math.round((baseCostInr * feeMultiplier) / 10) * 10;
  const platformFeeAllowanceInr = Math.round((suggestedQuoteInr * feePct) / 100);
  const netAfterFeeAndCostsInr = Math.max(0, suggestedQuoteInr - platformFeeAllowanceInr - Math.round(costs));

  return {
    baseCostInr,
    platformFeeAllowanceInr,
    suggestedQuoteInr,
    netAfterFeeAndCostsInr,
    educationalNote:
      'Educational estimate only. Actual pricing depends on customer budget, portfolio proof, deliverable scope, region, taxes, and platform fees. No income is guaranteed.',
  };
}

/**
 * Sanitizes opportunity tracker payloads safely.
 */
export function sanitizeOpportunityInput(raw: Record<string, unknown>): {
  ok: true;
  data: {
    skillId: string;
    skillTitle: string;
    recordKind: OpportunityRecordKind;
    customerName: string;
    opportunityType: string;
    channel: string;
    contactStatus: ContactStatus;
    proposalStatus: ProposalStatus;
    followUpDate: string;
    projectStatus: ProjectStatus;
    agreedValueInr: number;
    paymentStatus: PaymentStatus;
    receivedAmountInr: number;
    notes: string;
  };
} | { ok: false; error: string } {
  const skillId = String(raw.skillId || '').trim().slice(0, 120);
  const skillTitle = String(raw.skillTitle || '').trim().slice(0, 160);
  const customerName = String(raw.customerName || '').trim().slice(0, 140);
  const opportunityType = String(raw.opportunityType || 'Service').trim().slice(0, 80);
  const channel = String(raw.channel || 'Direct Outreach').trim().slice(0, 80);

  if (!skillId) return { ok: false, error: 'Please select a skill for this opportunity.' };
  if (!customerName) return { ok: false, error: 'Customer or lead label is required.' };

  const validKinds: OpportunityRecordKind[] = ['practice', 'potential', 'confirmed'];
  const recordKind: OpportunityRecordKind = validKinds.includes(raw.recordKind as OpportunityRecordKind)
    ? (raw.recordKind as OpportunityRecordKind)
    : 'potential';

  const validContacts: ContactStatus[] = ['not-contacted', 'researched', 'contacted', 'replied', 'declined'];
  const contactStatus: ContactStatus = validContacts.includes(raw.contactStatus as ContactStatus)
    ? (raw.contactStatus as ContactStatus)
    : 'researched';

  const validProposals: ProposalStatus[] = ['none', 'drafted', 'sent', 'accepted', 'rejected'];
  const proposalStatus: ProposalStatus = validProposals.includes(raw.proposalStatus as ProposalStatus)
    ? (raw.proposalStatus as ProposalStatus)
    : 'none';

  const validProjects: ProjectStatus[] = ['not-started', 'in-progress', 'delivered', 'cancelled'];
  const projectStatus: ProjectStatus = validProjects.includes(raw.projectStatus as ProjectStatus)
    ? (raw.projectStatus as ProjectStatus)
    : 'not-started';

  const validPayments: PaymentStatus[] = ['none', 'pending', 'received'];
  let paymentStatus: PaymentStatus = validPayments.includes(raw.paymentStatus as PaymentStatus)
    ? (raw.paymentStatus as PaymentStatus)
    : 'none';

  const agreedValueInr = Math.max(0, Math.min(100_000_000, Math.round(Number(raw.agreedValueInr) || 0)));
  let receivedAmountInr = Math.max(0, Math.min(100_000_000, Math.round(Number(raw.receivedAmountInr) || 0)));

  // Enforce integrity: practice or potential leads can NEVER record received payment
  if (recordKind !== 'confirmed') {
    paymentStatus = 'none';
    receivedAmountInr = 0;
  } else if (paymentStatus !== 'received') {
    receivedAmountInr = 0;
  }

  return {
    ok: true,
    data: {
      skillId,
      skillTitle: skillTitle || skillId,
      recordKind,
      customerName,
      opportunityType,
      channel,
      contactStatus,
      proposalStatus,
      followUpDate: String(raw.followUpDate || '').trim().slice(0, 32),
      projectStatus,
      agreedValueInr,
      paymentStatus,
      receivedAmountInr,
      notes: String(raw.notes || '').trim().slice(0, 2000),
    },
  };
}

export function isValidStageNumber(n: unknown): n is EarningStageNumber {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 8;
}
