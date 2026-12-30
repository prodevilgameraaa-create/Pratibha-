import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILTIN_SKILL_LIBRARY } from '../data/skillLibrary/index.ts';
import {
  ALL_BUILTIN_EARNING_ROADMAPS,
  buildCustomSkillEarningRoadmap,
  getBuiltinEarningRoadmap,
  VERIFIED_PLATFORMS,
} from '../data/earningRoadmaps/index.ts';
import {
  calculateEducationalPricing,
  computeEarningAchievements,
  computeOpportunityTotals,
  sanitizeOpportunityInput,
  type EarningOpportunityRecord,
} from './earningRoadmapRules.ts';

test('Every single one of the 90 built-in skills has a unique, complete Earning Roadmap', () => {
  assert.equal(BUILTIN_SKILL_LIBRARY.length, 90, 'Must preserve exact 90 built-in skills');
  const freeCount = BUILTIN_SKILL_LIBRARY.filter((s) => s.accessLevel === 'free').length;
  const proCount = BUILTIN_SKILL_LIBRARY.filter((s) => s.accessLevel === 'pro').length;
  assert.equal(freeCount, 40, 'Must preserve exact 40 FREE skills');
  assert.equal(proCount, 50, 'Must preserve exact 50 PRO skills');

  assert.equal(
    ALL_BUILTIN_EARNING_ROADMAPS.length,
    90,
    `Expected 90 earning roadmaps, found ${ALL_BUILTIN_EARNING_ROADMAPS.length}`,
  );

  const seenIds = new Set<string>();
  const seenSummaries = new Set<string>();
  for (const r of ALL_BUILTIN_EARNING_ROADMAPS) {
    assert.ok(!seenIds.has(r.skillId), `Duplicate earning roadmap ID: ${r.skillId}`);
    seenIds.add(r.skillId);
    assert.ok(!seenSummaries.has(r.summary), `Non-unique summary detected on ${r.skillId}`);
    seenSummaries.add(r.summary);

    assert.ok(r.whatCanBeSold.services.length >= 2, `${r.skillId} missing services`);
    assert.ok(r.whoNeedsIt.length >= 2, `${r.skillId} missing customer types`);
    assert.ok(r.platformIds.length >= 2, `${r.skillId} missing matched platforms`);
    for (const pid of r.platformIds) {
      assert.ok(
        Boolean(VERIFIED_PLATFORMS[pid]),
        `${r.skillId} references unknown platform ID "${pid}"`,
      );
    }
    assert.ok(r.portfolioIdeas.recommendedProjects.length >= 2, `${r.skillId} missing portfolio ideas`);
    assert.equal(r.packaging.tiers.length, 3, `${r.skillId} must have 3 offer tiers`);
    assert.ok(r.outreachApproach.realisticScenario.length > 30, `${r.skillId} missing realistic scenario`);
    assert.ok(r.communicationTemplates.outreachMessage.length > 30, `${r.skillId} missing outreach template`);
    assert.ok(r.simulation.challenge.length > 30, `${r.skillId} missing practice simulation`);
  }

  const missing = BUILTIN_SKILL_LIBRARY.filter((s) => !getBuiltinEarningRoadmap(s.id)).map((s) => s.id);
  assert.deepEqual(missing, [], `Skills missing dedicated earning roadmap: ${missing.join(', ')}`);
});

test('Finance & bookkeeping skills remain strictly educational-only with safety notices', () => {
  const financeIds = [
    'personal-budgeting',
    'financial-literacy',
    'entrepreneurship-fundamentals',
    'business-accounting-basics',
  ];
  for (const id of financeIds) {
    const r = getBuiltinEarningRoadmap(id);
    assert.ok(r, `Missing finance roadmap ${id}`);
    assert.equal(r.isFinanceEducationalOnly, true, `${id} must be educational only`);
    assert.ok(r.financeSafetyNotice && r.financeSafetyNotice.length > 30, `${id} missing safety notice`);
  }
});

test('Verified platform policies match official rules accurately', () => {
  assert.match(VERIFIED_PLATFORMS.fiverr.feesSummary, /20%/);
  assert.equal(VERIFIED_PLATFORMS.fiverr.requiresGuardianUnder18, true);

  assert.match(VERIFIED_PLATFORMS.etsy.feesSummary, /\$0\.20/);
  assert.match(VERIFIED_PLATFORMS.etsy.feesSummary, /6\.5%/);
  assert.equal(VERIFIED_PLATFORMS.etsy.requiresGuardianUnder18, true);

  assert.match(VERIFIED_PLATFORMS.upwork.minAgeSummary, /18\+/);
  assert.match(VERIFIED_PLATFORMS.upwork.feesSummary, /0%–15%/);

  assert.match(VERIFIED_PLATFORMS.gumroad.feesSummary, /10% \+ \$0\.50/);
  assert.match(VERIFIED_PLATFORMS.gumroad.feesSummary, /30%/);

  assert.match(VERIFIED_PLATFORMS.kdp.minAgeSummary, /18\+/);
  assert.match(VERIFIED_PLATFORMS.kdp.feesSummary, /70%/);
  assert.match(VERIFIED_PLATFORMS.kdp.feesSummary, /60%/);
});

test('Opportunity Tracker strictly separates practice, potential, confirmed, pending & received', () => {
  const base: Omit<EarningOpportunityRecord, 'id' | 'recordKind' | 'paymentStatus' | 'projectStatus' | 'agreedValueInr' | 'receivedAmountInr' | 'proposalStatus'> = {
    skillId: 'canva-poster-design',
    skillTitle: 'Canva Poster Designing',
    customerName: 'Sample',
    opportunityType: 'Service',
    channel: 'Local',
    contactStatus: 'contacted',
    followUpDate: '',
    notes: '',
    createdAt: '',
    updatedAt: '',
  };

  const rows: EarningOpportunityRecord[] = [
    { ...base, id: '1', recordKind: 'practice', proposalStatus: 'sent', projectStatus: 'delivered', agreedValueInr: 5000, paymentStatus: 'received', receivedAmountInr: 5000 },
    { ...base, id: '2', recordKind: 'potential', proposalStatus: 'sent', projectStatus: 'not-started', agreedValueInr: 3000, paymentStatus: 'none', receivedAmountInr: 0 },
    { ...base, id: '3', recordKind: 'confirmed', proposalStatus: 'accepted', projectStatus: 'in-progress', agreedValueInr: 2000, paymentStatus: 'pending', receivedAmountInr: 0 },
    { ...base, id: '4', recordKind: 'confirmed', proposalStatus: 'accepted', projectStatus: 'delivered', agreedValueInr: 1500, paymentStatus: 'received', receivedAmountInr: 1500 },
  ];

  const totals = computeOpportunityTotals(rows);
  assert.equal(totals.practiceCount, 1);
  assert.equal(totals.potentialCount, 1);
  assert.equal(totals.confirmedCount, 2);
  assert.equal(totals.deliveredProjectsCount, 1, 'Practice delivery MUST NOT count as real project delivered');
  assert.equal(totals.agreedPipelineInr, 3000);
  assert.equal(totals.pendingPaymentsInr, 2000);
  assert.equal(totals.receivedPaymentsInr, 1500, 'ONLY confirmed received payment counts');
  assert.equal(totals.receivedPaymentRecordsCount, 1);

  const sanitizedPractice = sanitizeOpportunityInput({
    skillId: 'canva-poster-design',
    customerName: 'Mock Cafe',
    recordKind: 'practice',
    paymentStatus: 'received',
    receivedAmountInr: 9999,
  });
  assert.equal(sanitizedPractice.ok, true);
  if (sanitizedPractice.ok) {
    assert.equal(sanitizedPractice.data.paymentStatus, 'none');
    assert.equal(sanitizedPractice.data.receivedAmountInr, 0);
  }
});

test('Honest achievement badges never unlock on practice-only or pending amounts', () => {
  const badges = computeEarningAchievements({
    skillsStartedLearning: 2,
    lessonsCompleted: 5,
    portfolioProjectsCompleted: 0,
    opportunitiesResearched: 3,
    proposalsPrepared: 1,
    simulationsCompleted: 2,
    communicationPractices: 4,
    projectsDelivered: 0,
    verifiedPaymentsReceivedCount: 0,
    verifiedPaymentsReceivedInr: 0,
    pendingPaymentsInr: 5000,
    potentialPipelineInr: 10000,
    practiceEntriesCount: 5,
  });

  const byId = new Map(badges.map((b) => [b.id, b.unlocked]));
  assert.equal(byId.get('first-portfolio'), false);
  assert.equal(byId.get('first-proposal'), true);
  assert.equal(byId.get('first-simulation'), true);
  assert.equal(byId.get('first-verified-project'), false);
  assert.equal(byId.get('first-confirmed-payment'), false);
});

test('Custom AI Skill Creator builder and educational pricing calculator work accurately', () => {
  const custom = buildCustomSkillEarningRoadmap({
    skillId: 'custom-blender-3d-packaging',
    skillTitle: 'Blender 3D Packaging',
    deliverable: '3D product box render',
    tools: ['Blender'],
  });
  assert.equal(custom.isCustomSkill, true);
  assert.equal(custom.packaging.tiers.length, 3);
  assert.ok(custom.platformIds.every((pid) => Boolean(VERIFIED_PLATFORMS[pid])));

  const est = calculateEducationalPricing({
    estimatedHours: 4,
    hourlyValueBasisInr: 250,
    toolOrMaterialCostInr: 200,
    platformFeePercent: 20,
    complexityMultiplier: 1,
    experienceLevel: 'beginner',
  });
  assert.equal(est.baseCostInr, 1200);
  assert.equal(est.suggestedQuoteInr, 1500);
  assert.equal(est.netAfterFeeAndCostsInr, 1000);
});
