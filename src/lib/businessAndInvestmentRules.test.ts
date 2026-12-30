import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateAffiliateCommission,
  calculateCompoundingProjection,
  calculateDigitalProductPricing,
  calculateDropshippingProfit,
  calculatePortfolioSimulation,
  calculateResellingMargin,
  detectSensitiveFinancialData,
  evaluateBusinessIdeaScore,
  validateBusinessIdeaExplorerResponse,
  validateInvestmentMentorResponse,
} from './businessAndInvestmentRules.ts';

test('calculateAffiliateCommission computes orders, gross, refund adjustment, and net EPC', () => {
  const res = calculateAffiliateCommission({
    clicks: 1000,
    conversionRatePct: 2,
    productPriceInr: 1000,
    commissionRatePct: 5,
    refundRatePct: 10,
  });
  assert.equal(res.estimatedOrders, 20);
  assert.equal(res.grossSalesInr, 20000);
  assert.equal(res.grossCommissionInr, 1000);
  assert.equal(res.refundAdjustmentInr, 100);
  assert.equal(res.estimatedNetCommissionInr, 900);
  assert.equal(res.epcInr, 0.9);
});

test('calculateDropshippingProfit detects unprofitable high-refund scenarios', () => {
  const res = calculateDropshippingProfit({
    orders: 20,
    sellingPriceInr: 800,
    supplierCostInr: 400,
    shippingCostInr: 100,
    adSpendTotalInr: 8000,
    paymentFeePct: 2,
    refundRatePct: 25,
    platformMonthlyInr: 1500,
  });
  assert.equal(res.grossRevenueInr, 16000);
  assert.ok(res.netProfitInr < 0);
  assert.equal(res.refundsLossInr, 4000);
});

test('calculateResellingMargin tracks unsold stock and returns honestly', () => {
  const res = calculateResellingMargin({
    unitsBought: 20,
    unitsSold: 10,
    wholesaleUnitCostInr: 100,
    retailUnitPriceInr: 180,
    packagingPerUnitInr: 10,
    shippingTotalInr: 200,
    returnsCount: 1,
  });
  assert.equal(res.inventorySpendInr, 2000);
  assert.equal(res.netUnitsKept, 9);
  assert.equal(res.unsoldUnits, 10);
  assert.ok(res.profitInr < 0);
});

test('calculateDigitalProductPricing reflects discount, platform fee, and hourly value', () => {
  const res = calculateDigitalProductPricing({
    priceInr: 200,
    platformFeePct: 10,
    discountPct: 25,
    creationHours: 10,
    toolCostInr: 200,
    expectedSales: 20,
  });
  assert.equal(res.effectivePriceInr, 150);
  assert.equal(res.feePerSaleInr, 15);
  assert.equal(res.netPerSaleInr, 135);
  assert.equal(res.afterToolsInr, 2500);
  assert.equal(res.estimatedHourlyValueInr, 250);
});

test('calculateCompoundingProjection produces nominal > real when inflation > 0', () => {
  const res = calculateCompoundingProjection({
    initialAmountInr: 10000,
    monthlyContributionInr: 1000,
    annualRatePct: 10,
    inflationRatePct: 6,
    years: 10,
  });
  assert.equal(res.points.length, 11);
  assert.ok(res.finalNominalInr > res.finalContributedInr);
  assert.ok(res.finalNominalInr > res.finalRealInr);
});

test('calculatePortfolioSimulation labels diversification vs concentration accurately', () => {
  const concentrated = calculatePortfolioSimulation([
    { assetId: 'a1', label: 'Stock A', category: 'Large-Cap Stock', amountInr: 100000, scenarioReturnPct: -20 },
  ]);
  assert.equal(concentrated.diversificationLabel, 'Highly concentrated');
  assert.equal(concentrated.totalEndingInr, 80000);

  const diversified = calculatePortfolioSimulation([
    { assetId: 'a1', label: 'FD', category: 'Fixed Income', amountInr: 30000, scenarioReturnPct: 6 },
    { assetId: 'a2', label: 'Index', category: 'Index Fund', amountInr: 40000, scenarioReturnPct: 10 },
    { assetId: 'a3', label: 'Gold', category: 'Gold', amountInr: 30000, scenarioReturnPct: 8 },
  ]);
  assert.equal(diversified.diversificationLabel, 'Broadly diversified (educational)');
});

test('evaluateBusinessIdeaScore calculates percentage and status', () => {
  const res = evaluateBusinessIdeaScore({
    problemClarity: 5,
    audienceReachability: 4,
    skillMatch: 4,
    startupAffordability: 5,
    schoolOrLegalSafety: 5,
    differentiation: 3,
  });
  assert.equal(res.sum, 26);
  assert.equal(res.percentage, 87);
  assert.equal(res.status, 'Strong learning project candidate');
});

test('detectSensitiveFinancialData flags OTP, UPI PIN, card numbers, and passwords', () => {
  assert.equal(detectSensitiveFinancialData('Here is my OTP 482910'), true);
  assert.equal(detectSensitiveFinancialData('My UPI PIN is 1234'), true);
  assert.equal(detectSensitiveFinancialData('Card 4111 1111 1111 1111'), true);
  assert.equal(detectSensitiveFinancialData('What is compounding over 10 years?'), false);
});

test('validateBusinessIdeaExplorerResponse and validateInvestmentMentorResponse validate safely', () => {
  const bad = validateBusinessIdeaExplorerResponse({ businessIdea: 'Short' });
  assert.equal(bad.ok, false);

  const goodIdea = validateBusinessIdeaExplorerResponse({
    businessIdea: 'Printable Exam Revision Planner Kit',
    problemItSolves: 'Students lose track of syllabus topics before board exams.',
    targetAudience: 'Class 9-12 students in India',
    skillsRequired: ['Canva layout', 'Proofreading'],
    toolsRequired: ['Canva Free', 'Google Docs'],
    estimatedStartingCosts: '₹0 - ₹300 hypothetical for test printing',
    possibleRisks: ['Low initial visibility', 'Copying copyrighted layouts'],
    beginnerRoadmap: ['Draft outline', 'Test with 1 sample', 'Collect honest feedback'],
    firstPracticalProject: 'Design one clean weekly revision PDF template.',
    evaluationChecklist: ['Original text', 'Mobile readable'],
  });
  assert.equal(goodIdea.ok, true);

  const goodMentor = validateInvestmentMentorResponse({
    answer: 'Compounding means earlier gains stay invested and can generate further gains over long horizons.',
    keyTakeaways: ['Time matters', 'Returns fluctuate'],
    followUpSuggestions: ['Explain inflation'],
  });
  assert.equal(goodMentor.ok, true);
});
