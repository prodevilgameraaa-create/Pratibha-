import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeExtendedEarningsMetrics,
  computeSmartPricingEstimate,
  evaluateOpportunityMatch,
  moderateWorkshopQuestion,
  sanitizePublicPortfolioShowcase,
  validateBusinessIdeaValidationResponse,
  validateEarningRoadmapResponse,
  validateProposalBuilderResponse,
} from './earningRules.ts';
import type { Earning, OpportunityListing, PortfolioProject, Submission, User } from '../types/pratibha.ts';

test('computeSmartPricingEstimate calculates honest cost, range, and profit', () => {
  const est = computeSmartPricingEstimate({
    hoursRequired: 6,
    complexity: 'standard',
    toolsCostInr: 200,
    extraExpensesInr: 100,
    revisionsIncluded: 2,
    experienceLevel: 'beginner',
  });

  // 6 * 220 * 1.35 = 1782 labor
  assert.equal(est.laborValueInr, 1782);
  assert.equal(est.directCostsInr, 300);
  assert.ok(est.suggestedLowInr >= est.minimumBreakEvenInr);
  assert.ok(est.suggestedHighInr > est.suggestedLowInr);
  assert.equal(
    est.estimatedNetProfitBeforeTaxInr,
    est.estimatedGrossInr - est.estimatedExpensesInr,
  );
  assert.match(est.disclaimer, /never guarantees/i);
});

test('computeExtendedEarningsMetrics separates received income, pending, expenses, refunds, and streams', () => {
  const entries: Earning[] = [
    {
      id: '1',
      amount: 1500,
      category: 'Poster Design',
      date: '2026-12-05',
      status: 'Received',
      description: 'Bakery Menu',
      createdAt: '2026-12-05T10:00:00Z',
      entryType: 'income',
      revenueSource: 'service',
    },
    {
      id: '2',
      amount: 800,
      category: 'Digital Template',
      date: '2026-12-08',
      status: 'Received',
      description: 'Notion Planner',
      createdAt: '2026-12-08T10:00:00Z',
      entryType: 'income',
      revenueSource: 'digital-product',
    },
    {
      id: '3',
      amount: 900,
      category: 'Content Writing',
      date: '2026-12-10',
      status: 'Pending',
      description: 'Product copy pending',
      createdAt: '2026-12-10T10:00:00Z',
    },
    {
      id: '4',
      amount: 300,
      category: 'Software Tools',
      date: '2026-12-11',
      status: 'Received',
      description: 'Font license',
      createdAt: '2026-12-11T10:00:00Z',
      entryType: 'expense',
    },
    {
      id: '5',
      amount: 200,
      category: 'Client Refund',
      date: '2026-12-12',
      status: 'Received',
      description: 'Scope adjustment refund',
      createdAt: '2026-12-12T10:00:00Z',
      entryType: 'refund',
    },
  ];

  const metrics = computeExtendedEarningsMetrics(entries, new Date('2026-12-15T00:00:00Z'));
  assert.equal(metrics.totalReceivedInr, 2300);
  assert.equal(metrics.pendingPaymentsInr, 900);
  assert.equal(metrics.totalExpensesInr, 300);
  assert.equal(metrics.totalRefundsInr, 200);
  assert.equal(metrics.netProfitInr, 1800);
  assert.equal(metrics.serviceIncomeInr, 1500);
  assert.equal(metrics.digitalProductIncomeInr, 800);
  assert.equal(metrics.monthlySeries.length, 1);
  assert.equal(metrics.monthlySeries[0].netInr, 1800);
});

test('evaluateOpportunityMatch requires verified missions and portfolio before marking qualified', () => {
  const user: User = {
    id: 'u1',
    displayName: 'Asha',
    selectedSkillId: 'canva-poster-design',
    onboardingAnswers: {
      displayName: 'Asha',
      interests: ['Design'],
      existingAbilities: [],
      hoursPerDay: 2,
      device: 'laptop',
      preferredWorkType: 'visual-design',
      experienceLevel: 'tried-a-little',
    },
    recommendation: null,
    createdAt: '2026-12-01T00:00:00Z',
  };

  const listing: OpportunityListing = {
    id: 'opp-1',
    listingType: 'verified-opportunity',
    title: 'Local Event Poster Package',
    channel: 'Local Businesses',
    requiredSkillIds: ['canva-poster-design'],
    minCompletedMissions: 2,
    minPortfolioCount: 1,
    minExperience: 'complete-beginner',
    recommendedHoursPerDay: 1,
    deviceRequirement: 'any',
    summary: 'Design an event flyer for a neighbourhood community event.',
    deliverableExample: '1 print PDF + 1 WhatsApp square PNG',
    typicalBeginnerRangeInr: '₹400 – ₹1,200 (educational benchmark)',
    safetyNote: 'Use a parent/guardian for payment.',
  };

  const unqualified = evaluateOpportunityMatch({ user, submissions: [], portfolioProjects: [] }, listing);
  assert.equal(unqualified.qualified, false);
  assert.ok(unqualified.missingRequirements.length >= 2);

  const approvedSubs: Submission[] = [
    {
      id: 's1',
      missionId: 'cpd-1',
      skillId: 'canva-poster-design',
      submissionType: 'image',
      content: 'Poster 1',
      version: 1,
      verdict: 'Ready',
      feedback: {
        verdict: 'Ready',
        summary: 'Great work',
        strengths: ['Clear text'],
        improvements: [],
        nextSteps: [],
        completionEligible: true,
        portfolioSummary: 'Workshop poster',
      },
      createdAt: '2026-12-02T00:00:00Z',
    },
    {
      id: 's2',
      missionId: 'cpd-2',
      skillId: 'canva-poster-design',
      submissionType: 'image',
      content: 'Poster 2',
      version: 1,
      verdict: 'Ready',
      feedback: {
        verdict: 'Ready',
        summary: 'Balanced layout',
        strengths: ['Good contrast'],
        improvements: [],
        nextSteps: [],
        completionEligible: true,
        portfolioSummary: 'Festival offer flyer',
      },
      createdAt: '2026-12-03T00:00:00Z',
    },
  ];
  const portfolio: PortfolioProject[] = [
    {
      id: 'p1',
      missionId: 'cpd-1',
      submissionId: 's1',
      title: 'Workshop Poster',
      skillId: 'canva-poster-design',
      skillTitle: 'Canva Poster Design',
      projectDescription: 'Clean workshop poster',
      aiFeedbackSummary: 'Verified ready',
      submissionType: 'image',
      completionDate: '2026-12-02T00:00:00Z',
      visibility: 'preview-ready',
    },
  ];

  const qualified = evaluateOpportunityMatch(
    { user, submissions: approvedSubs, portfolioProjects: portfolio },
    listing,
  );
  assert.equal(qualified.qualified, true);
  assert.equal(qualified.readinessLabel, 'Ready to explore');
  assert.equal(qualified.matchScore, 100);
});

test('moderateWorkshopQuestion blocks links, phone numbers, emails, and spam', () => {
  assert.equal(moderateWorkshopQuestion('Hi').ok, false);
  assert.equal(moderateWorkshopQuestion('Check https://spam.example.com for jobs').ok, false);
  assert.equal(moderateWorkshopQuestion('Call me on 9876543210 right now').ok, false);
  assert.equal(moderateWorkshopQuestion('Mail me at test@example.com please').ok, false);
  assert.equal(moderateWorkshopQuestion('Guaranteed income in 1 day without work').ok, false);

  const valid = moderateWorkshopQuestion('How many portfolio samples should a beginner build first?');
  assert.equal(valid.ok, true);
});

test('sanitizePublicPortfolioShowcase filters private items and strips PII', () => {
  const projects: PortfolioProject[] = [
    {
      id: '1',
      missionId: 'm1',
      submissionId: 's1',
      title: 'Private Work',
      skillId: 'content-writing',
      skillTitle: 'Content Writing',
      projectDescription: 'Private draft',
      aiFeedbackSummary: 'Ok',
      submissionType: 'text',
      completionDate: '2026-12-01',
      visibility: 'private',
    },
    {
      id: '2',
      missionId: 'm2',
      submissionId: 's2',
      title: 'Public Poster',
      skillId: 'canva-poster-design',
      skillTitle: 'Canva Poster Design',
      projectDescription: 'Flyer by me, contact 9876543210 or user@example.com',
      aiFeedbackSummary: 'Strong layout',
      submissionType: 'image',
      completionDate: '2026-12-02',
      visibility: 'preview-ready',
    },
  ];
  const out = sanitizePublicPortfolioShowcase(projects);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, 'Public Poster');
  assert.doesNotMatch(out[0].description, /9876543210/);
  assert.doesNotMatch(out[0].description, /user@example\.com/);
});

test('AI validators enforce structured earning roadmap, proposal, and idea validation schemas', () => {
  const roadmapCheck = validateEarningRoadmapResponse(
    {
      summary: 'A practical 4-week foundation roadmap focused on static websites.',
      weeks: [
        { week: 'Week 1', focusTitle: 'HTML & CSS basics', learningActivities: ['Build card'], deliverable: 'Landing section' },
        { week: 'Week 2', focusTitle: 'Portfolio page', learningActivities: ['Add responsive layout'], deliverable: 'Personal site' },
        { week: 'Week 3', focusTitle: 'Sample local site', learningActivities: ['Write real copy'], deliverable: 'Bakery demo site' },
      ],
      nextOpportunityPrep: 'Share preview-ready work with local mentors.',
    },
    {
      skills: 'HTML/CSS',
      enjoyCreating: 'Websites',
      experienceLevel: 'complete-beginner',
      goalToBuild: 'Local shop site',
      weeklyHours: 6,
      preferenceMode: 'freelancing',
    },
  );
  assert.equal(roadmapCheck.ok, true);

  const proposalCheck = validateProposalBuilderResponse({
    overview: 'Custom 3-page responsive website proposal for your local tutoring centre.',
    understandingRequirements: 'Parents need clear batch timings and fee details on mobile.',
    proposedSolution: 'Mobile-first layout using clean typography and WhatsApp inquiry guidance.',
    deliverables: ['Home page', 'Batch schedule section'],
    timelineMilestones: ['Day 1-2: Wireframe', 'Day 3-5: Build'],
    pricingBreakdown: '₹2,000 flat scope including 2 revision rounds.',
    portfolioProof: ['Day 2 Verified Poster'],
    nextSteps: 'Approve written scope to begin.',
  });
  assert.equal(proposalCheck.ok, true);

  const ideaCheck = validateBusinessIdeaValidationResponse(
    {
      problemAnalysis: 'Small tuition teachers struggle to organize weekly parent updates cleanly.',
      targetAudience: 'Independent coaching teachers in Tier 2 towns.',
      existingAlternatives: ['WhatsApp broadcast messages', 'Printed notices'],
      requiredSkillsAndResources: ['Canva', 'Clear copywriting'],
      potentialDifficulties: ['Low software budget among solo tutors'],
      lowCostValidationExperiments: ['Design 1 free sample report template for 2 local teachers'],
      basicBusinessModel: 'One-time template pack or small monthly update package.',
      possibleRevenuePaths: ['Template pack sales', 'Custom monthly setup service'],
    },
    { ideaTitle: 'Tutor Update Kit', ideaPitch: 'Weekly parent summary templates' },
  );
  assert.equal(ideaCheck.ok, true);
});
