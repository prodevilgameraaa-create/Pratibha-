export interface AffiliateCalcInput {
  clicks: number;
  conversionRatePct: number;
  productPriceInr: number;
  commissionRatePct: number;
  refundRatePct: number;
}

export interface AffiliateCalcResult {
  estimatedOrders: number;
  grossSalesInr: number;
  grossCommissionInr: number;
  refundAdjustmentInr: number;
  estimatedNetCommissionInr: number;
  epcInr: number;
}

export function calculateAffiliateCommission(input: AffiliateCalcInput): AffiliateCalcResult {
  const clicks = Math.max(0, Number.isFinite(input.clicks) ? input.clicks : 0);
  const conv = Math.min(100, Math.max(0, Number.isFinite(input.conversionRatePct) ? input.conversionRatePct : 0));
  const price = Math.max(0, Number.isFinite(input.productPriceInr) ? input.productPriceInr : 0);
  const comm = Math.min(100, Math.max(0, Number.isFinite(input.commissionRatePct) ? input.commissionRatePct : 0));
  const refund = Math.min(100, Math.max(0, Number.isFinite(input.refundRatePct) ? input.refundRatePct : 0));

  const estimatedOrders = clicks * (conv / 100);
  const grossSalesInr = estimatedOrders * price;
  const grossCommissionInr = grossSalesInr * (comm / 100);
  const refundAdjustmentInr = grossCommissionInr * (refund / 100);
  const estimatedNetCommissionInr = Math.max(0, grossCommissionInr - refundAdjustmentInr);
  const epcInr = clicks > 0 ? estimatedNetCommissionInr / clicks : 0;

  return {
    estimatedOrders: Math.round(estimatedOrders * 10) / 10,
    grossSalesInr: Math.round(grossSalesInr),
    grossCommissionInr: Math.round(grossCommissionInr),
    refundAdjustmentInr: Math.round(refundAdjustmentInr),
    estimatedNetCommissionInr: Math.round(estimatedNetCommissionInr),
    epcInr: Math.round(epcInr * 100) / 100,
  };
}

export interface DropshippingCalcInput {
  orders: number;
  sellingPriceInr: number;
  supplierCostInr: number;
  shippingCostInr: number;
  adSpendTotalInr: number;
  paymentFeePct: number;
  refundRatePct: number;
  platformMonthlyInr: number;
}

export interface DropshippingCalcResult {
  grossRevenueInr: number;
  refundsLossInr: number;
  productAndShippingCostInr: number;
  paymentFeesInr: number;
  totalCostsInr: number;
  netProfitInr: number;
  profitMarginPct: number;
  breakEvenOrders: number | null;
}

export function calculateDropshippingProfit(input: DropshippingCalcInput): DropshippingCalcResult {
  const orders = Math.max(0, Math.round(Number.isFinite(input.orders) ? input.orders : 0));
  const price = Math.max(0, input.sellingPriceInr || 0);
  const supplier = Math.max(0, input.supplierCostInr || 0);
  const shipping = Math.max(0, input.shippingCostInr || 0);
  const ads = Math.max(0, input.adSpendTotalInr || 0);
  const feePct = Math.min(20, Math.max(0, input.paymentFeePct || 0));
  const refundPct = Math.min(100, Math.max(0, input.refundRatePct || 0));
  const fixed = Math.max(0, input.platformMonthlyInr || 0);

  const grossRevenueInr = orders * price;
  const refundsLossInr = grossRevenueInr * (refundPct / 100);
  const productAndShippingCostInr = orders * (supplier + shipping);
  const paymentFeesInr = grossRevenueInr * (feePct / 100);
  const totalCostsInr = productAndShippingCostInr + paymentFeesInr + ads + fixed + refundsLossInr;
  const netProfitInr = grossRevenueInr - totalCostsInr;
  const profitMarginPct = grossRevenueInr > 0 ? (netProfitInr / grossRevenueInr) * 100 : 0;

  const netPerOrderBeforeFixed =
    price * (1 - feePct / 100 - refundPct / 100) - (supplier + shipping);
  const breakEvenOrders =
    netPerOrderBeforeFixed > 0 ? Math.ceil((ads + fixed) / netPerOrderBeforeFixed) : null;

  return {
    grossRevenueInr: Math.round(grossRevenueInr),
    refundsLossInr: Math.round(refundsLossInr),
    productAndShippingCostInr: Math.round(productAndShippingCostInr),
    paymentFeesInr: Math.round(paymentFeesInr),
    totalCostsInr: Math.round(totalCostsInr),
    netProfitInr: Math.round(netProfitInr),
    profitMarginPct: Math.round(profitMarginPct * 10) / 10,
    breakEvenOrders,
  };
}

export interface ResellingCalcInput {
  unitsBought: number;
  unitsSold: number;
  wholesaleUnitCostInr: number;
  retailUnitPriceInr: number;
  packagingPerUnitInr: number;
  shippingTotalInr: number;
  returnsCount: number;
}

export interface ResellingCalcResult {
  inventorySpendInr: number;
  netUnitsKept: number;
  grossSalesInr: number;
  totalExpensesInr: number;
  profitInr: number;
  markupPct: number;
  marginPct: number;
  unsoldUnits: number;
}

export function calculateResellingMargin(input: ResellingCalcInput): ResellingCalcResult {
  const bought = Math.max(0, Math.round(input.unitsBought || 0));
  const sold = Math.min(bought, Math.max(0, Math.round(input.unitsSold || 0)));
  const wholesale = Math.max(0, input.wholesaleUnitCostInr || 0);
  const retail = Math.max(0, input.retailUnitPriceInr || 0);
  const packaging = Math.max(0, input.packagingPerUnitInr || 0);
  const shipping = Math.max(0, input.shippingTotalInr || 0);
  const returns = Math.min(sold, Math.max(0, Math.round(input.returnsCount || 0)));

  const netUnitsKept = Math.max(0, sold - returns);
  const inventorySpendInr = bought * wholesale;
  const grossSalesInr = netUnitsKept * retail;
  const totalExpensesInr = inventorySpendInr + sold * packaging + shipping;
  const profitInr = grossSalesInr - totalExpensesInr;
  const markupPct = wholesale > 0 ? ((retail - wholesale) / wholesale) * 100 : 0;
  const marginPct = retail > 0 ? ((retail - wholesale - packaging) / retail) * 100 : 0;

  return {
    inventorySpendInr: Math.round(inventorySpendInr),
    netUnitsKept,
    grossSalesInr: Math.round(grossSalesInr),
    totalExpensesInr: Math.round(totalExpensesInr),
    profitInr: Math.round(profitInr),
    markupPct: Math.round(markupPct * 10) / 10,
    marginPct: Math.round(marginPct * 10) / 10,
    unsoldUnits: Math.max(0, bought - sold),
  };
}

export interface DigitalProductPricingInput {
  priceInr: number;
  platformFeePct: number;
  discountPct: number;
  creationHours: number;
  toolCostInr: number;
  expectedSales: number;
}

export interface DigitalProductPricingResult {
  effectivePriceInr: number;
  feePerSaleInr: number;
  netPerSaleInr: number;
  totalEstimatedNetInr: number;
  afterToolsInr: number;
  estimatedHourlyValueInr: number;
}

export function calculateDigitalProductPricing(
  input: DigitalProductPricingInput,
): DigitalProductPricingResult {
  const price = Math.max(0, input.priceInr || 0);
  const feePct = Math.min(50, Math.max(0, input.platformFeePct || 0));
  const discountPct = Math.min(90, Math.max(0, input.discountPct || 0));
  const hours = Math.max(0.5, input.creationHours || 1);
  const toolCost = Math.max(0, input.toolCostInr || 0);
  const sales = Math.max(0, Math.round(input.expectedSales || 0));

  const effectivePriceInr = price * (1 - discountPct / 100);
  const feePerSaleInr = effectivePriceInr * (feePct / 100);
  const netPerSaleInr = Math.max(0, effectivePriceInr - feePerSaleInr);
  const totalEstimatedNetInr = netPerSaleInr * sales;
  const afterToolsInr = totalEstimatedNetInr - toolCost;
  const estimatedHourlyValueInr = afterToolsInr / hours;

  return {
    effectivePriceInr: Math.round(effectivePriceInr),
    feePerSaleInr: Math.round(feePerSaleInr),
    netPerSaleInr: Math.round(netPerSaleInr),
    totalEstimatedNetInr: Math.round(totalEstimatedNetInr),
    afterToolsInr: Math.round(afterToolsInr),
    estimatedHourlyValueInr: Math.round(estimatedHourlyValueInr),
  };
}

export interface CompoundingPoint {
  year: number;
  contributedInr: number;
  projectedNominalInr: number;
  inflationAdjustedInr: number;
}

export interface CompoundingResult {
  points: CompoundingPoint[];
  finalContributedInr: number;
  finalNominalInr: number;
  finalGainInr: number;
  finalRealInr: number;
}

export function calculateCompoundingProjection(params: {
  initialAmountInr: number;
  monthlyContributionInr: number;
  annualRatePct: number;
  inflationRatePct: number;
  years: number;
}): CompoundingResult {
  const initial = Math.max(0, params.initialAmountInr || 0);
  const monthly = Math.max(0, params.monthlyContributionInr || 0);
  const annualRate = Math.min(30, Math.max(-10, params.annualRatePct || 0)) / 100;
  const inflation = Math.min(20, Math.max(0, params.inflationRatePct || 0)) / 100;
  const years = Math.min(40, Math.max(1, Math.round(params.years || 1)));

  const monthlyRate = annualRate / 12;
  let balance = initial;
  let contributed = initial;
  const points: CompoundingPoint[] = [
    {
      year: 0,
      contributedInr: Math.round(contributed),
      projectedNominalInr: Math.round(balance),
      inflationAdjustedInr: Math.round(balance),
    },
  ];

  for (let y = 1; y <= years; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      balance = (balance + monthly) * (1 + monthlyRate);
      contributed += monthly;
    }
    const realValue = balance / Math.pow(1 + inflation, y);
    points.push({
      year: y,
      contributedInr: Math.round(contributed),
      projectedNominalInr: Math.round(balance),
      inflationAdjustedInr: Math.round(realValue),
    });
  }

  const last = points[points.length - 1];
  return {
    points,
    finalContributedInr: last.contributedInr,
    finalNominalInr: last.projectedNominalInr,
    finalGainInr: last.projectedNominalInr - last.contributedInr,
    finalRealInr: last.inflationAdjustedInr,
  };
}

export interface PortfolioSimHolding {
  assetId: string;
  label: string;
  category: string;
  amountInr: number;
  scenarioReturnPct: number;
}

export function calculatePortfolioSimulation(holdings: PortfolioSimHolding[]) {
  const valid = holdings.filter((h) => h.amountInr > 0);
  const totalInvestedInr = valid.reduce((sum, h) => sum + h.amountInr, 0);
  const details = valid.map((h) => {
    const endingInr = h.amountInr * (1 + h.scenarioReturnPct / 100);
    const changeInr = endingInr - h.amountInr;
    const weightPct = totalInvestedInr > 0 ? (h.amountInr / totalInvestedInr) * 100 : 0;
    return {
      ...h,
      endingInr: Math.round(endingInr),
      changeInr: Math.round(changeInr),
      weightPct: Math.round(weightPct * 10) / 10,
    };
  });
  const totalEndingInr = details.reduce((sum, d) => sum + d.endingInr, 0);
  const totalChangeInr = totalEndingInr - totalInvestedInr;
  const weightedReturnPct = totalInvestedInr > 0 ? (totalChangeInr / totalInvestedInr) * 100 : 0;

  const uniqueCategories = new Set(valid.map((h) => h.category)).size;
  const maxWeight = details.reduce((m, d) => Math.max(m, d.weightPct), 0);
  const diversificationLabel =
    valid.length === 0
      ? 'Not allocated'
      : uniqueCategories >= 3 && maxWeight <= 55
        ? 'Broadly diversified (educational)'
        : uniqueCategories >= 2 && maxWeight <= 75
          ? 'Moderately diversified'
          : 'Highly concentrated';

  return {
    totalInvestedInr: Math.round(totalInvestedInr),
    totalEndingInr: Math.round(totalEndingInr),
    totalChangeInr: Math.round(totalChangeInr),
    weightedReturnPct: Math.round(weightedReturnPct * 10) / 10,
    diversificationLabel,
    details,
  };
}

export interface IdeaValidationScores {
  problemClarity: number;
  audienceReachability: number;
  skillMatch: number;
  startupAffordability: number;
  schoolOrLegalSafety: number;
  differentiation: number;
}

export function evaluateBusinessIdeaScore(scores: IdeaValidationScores) {
  const vals = Object.values(scores).map((n) => Math.min(5, Math.max(1, Math.round(n || 1))));
  const sum = vals.reduce((a, b) => a + b, 0);
  const maxSum = 30;
  const percentage = Math.round((sum / maxSum) * 100);
  const status =
    percentage >= 75
      ? 'Strong learning project candidate'
      : percentage >= 55
        ? 'Promising — refine weak areas before testing'
        : 'Needs clearer problem definition or lower risk';
  return { sum, maxSum, percentage, status };
}

export function detectSensitiveFinancialData(text: string): boolean {
  const lower = text.toLowerCase();
  if (/(?<!\d)\d{12,16}(?!\d)/.test(text.replace(/[\s-]/g, ''))) return true;
  if (/\b(otp|upi\s*pin|cvv|atm\s*pin|netbanking\s*password|bank\s*password|ifsc\s*code)\b/i.test(lower)) {
    return true;
  }
  return false;
}

export interface BusinessIdeaExplorerResult {
  businessIdea: string;
  problemItSolves: string;
  targetAudience: string;
  skillsRequired: string[];
  toolsRequired: string[];
  estimatedStartingCosts: string;
  possibleRisks: string[];
  beginnerRoadmap: string[];
  firstPracticalProject: string;
  evaluationChecklist: string[];
  safetyAndEligibilityNote: string;
}

function cleanArr(val: unknown, max = 8): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim())
    .slice(0, max);
}

export function validateBusinessIdeaExplorerResponse(
  raw: unknown,
): { ok: true; value: BusinessIdeaExplorerResult } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI response is not a valid object.' };
  }
  const obj = raw as Record<string, unknown>;
  const reqStr = ['businessIdea', 'problemItSolves', 'targetAudience', 'estimatedStartingCosts', 'firstPracticalProject'] as const;
  for (const k of reqStr) {
    if (typeof obj[k] !== 'string' || (obj[k] as string).trim().length < 8) {
      return { ok: false, error: `Missing or short field: ${k}` };
    }
  }
  const skillsRequired = cleanArr(obj.skillsRequired, 6);
  const toolsRequired = cleanArr(obj.toolsRequired, 6);
  const possibleRisks = cleanArr(obj.possibleRisks, 6);
  const beginnerRoadmap = cleanArr(obj.beginnerRoadmap, 6);
  const evaluationChecklist = cleanArr(obj.evaluationChecklist, 6);
  if (beginnerRoadmap.length < 3 || possibleRisks.length < 2) {
    return { ok: false, error: 'Response must include roadmap steps and possible risks.' };
  }
  return {
    ok: true,
    value: {
      businessIdea: (obj.businessIdea as string).trim(),
      problemItSolves: (obj.problemItSolves as string).trim(),
      targetAudience: (obj.targetAudience as string).trim(),
      skillsRequired,
      toolsRequired,
      estimatedStartingCosts: (obj.estimatedStartingCosts as string).trim(),
      possibleRisks,
      beginnerRoadmap,
      firstPracticalProject: (obj.firstPracticalProject as string).trim(),
      evaluationChecklist,
      safetyAndEligibilityNote:
        typeof obj.safetyAndEligibilityNote === 'string' && obj.safetyAndEligibilityNote.trim()
          ? obj.safetyAndEligibilityNote.trim()
          : 'Starting a business, receiving payments, or signing supplier agreements may require adult/guardian involvement and legal eligibility. No sales or income are guaranteed.',
    },
  };
}

export interface InvestmentMentorReply {
  answer: string;
  keyTakeaways: string[];
  riskReminder: string;
  followUpSuggestions: string[];
}

export function validateInvestmentMentorResponse(
  raw: unknown,
): { ok: true; value: InvestmentMentorReply } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Investment Mentor response is not valid JSON.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.answer !== 'string' || obj.answer.trim().length < 20) {
    return { ok: false, error: 'Investment Mentor answer is missing or too brief.' };
  }
  return {
    ok: true,
    value: {
      answer: obj.answer.trim(),
      keyTakeaways: cleanArr(obj.keyTakeaways, 5),
      riskReminder:
        typeof obj.riskReminder === 'string' && obj.riskReminder.trim()
          ? obj.riskReminder.trim()
          : 'All investments carry risk and past performance never guarantees future results. Involve a parent/guardian and a qualified advisor for real financial decisions.',
      followUpSuggestions: cleanArr(obj.followUpSuggestions, 4),
    },
  };
}
