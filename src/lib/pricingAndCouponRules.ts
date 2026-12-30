export type BillingCycle = 'monthly' | 'annual';

export const PRO_MONTHLY_PRICE_INR = 299;
export const PRO_ANNUAL_PRICE_INR = 2499;
export const PRO_MONTHLY_DURATION_DAYS = 30;
export const PRO_ANNUAL_DURATION_DAYS = 365;

export const PRO_MONTHLY_PRICE_PAISE = PRO_MONTHLY_PRICE_INR * 100;
export const PRO_ANNUAL_PRICE_PAISE = PRO_ANNUAL_PRICE_INR * 100;

export const PRO_ANNUAL_MONTHLY_FULL_INR = PRO_MONTHLY_PRICE_INR * 12; // 3588
export const PRO_ANNUAL_SAVINGS_INR = PRO_ANNUAL_MONTHLY_FULL_INR - PRO_ANNUAL_PRICE_INR; // 1089
export const PRO_ANNUAL_SAVINGS_PERCENT = Math.round(
  (PRO_ANNUAL_SAVINGS_INR / PRO_ANNUAL_MONTHLY_FULL_INR) * 100,
); // 30
export const PRO_ANNUAL_EQUIVALENT_MONTHLY_INR = Math.round(PRO_ANNUAL_PRICE_INR / 12); // 208
export const PRO_ANNUAL_EQUIVALENT_MONTHLY_EXACT = Math.round((PRO_ANNUAL_PRICE_INR / 12) * 100) / 100; // 208.25

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export interface PlanPricingConfig {
  id: BillingCycle;
  label: string;
  shortLabel: string;
  priceInr: number;
  pricePaise: number;
  durationDays: number;
  equivalentMonthlyInr: number;
  savingsVsMonthlyInr: number;
  savingsPercent: number;
  renewalSummary: string;
}

export const PRO_PLANS: Record<BillingCycle, PlanPricingConfig> = {
  monthly: {
    id: 'monthly',
    label: 'Monthly PRO',
    shortLabel: 'Monthly',
    priceInr: PRO_MONTHLY_PRICE_INR,
    pricePaise: PRO_MONTHLY_PRICE_PAISE,
    durationDays: PRO_MONTHLY_DURATION_DAYS,
    equivalentMonthlyInr: PRO_MONTHLY_PRICE_INR,
    savingsVsMonthlyInr: 0,
    savingsPercent: 0,
    renewalSummary: '30 days from successful payment. Renews monthly under verified billing agreement.',
  },
  annual: {
    id: 'annual',
    label: 'Annual PRO',
    shortLabel: 'Annual',
    priceInr: PRO_ANNUAL_PRICE_INR,
    pricePaise: PRO_ANNUAL_PRICE_PAISE,
    durationDays: PRO_ANNUAL_DURATION_DAYS,
    equivalentMonthlyInr: PRO_ANNUAL_EQUIVALENT_MONTHLY_INR,
    savingsVsMonthlyInr: PRO_ANNUAL_SAVINGS_INR,
    savingsPercent: PRO_ANNUAL_SAVINGS_PERCENT,
    renewalSummary: '365 days from successful payment. Save ₹1,089 vs 12 monthly payments.',
  },
};

export const SEEDED_COUPONS = [
  {
    id: 'cpn_raghav',
    code: 'RAGHAV',
    discountPercent: 20,
    description: '20% off eligible PRATIBHA PRO plans',
    enabled: true,
    eligiblePlans: ['monthly', 'annual'] as BillingCycle[],
    startsAt: null as string | null,
    endsAt: null as string | null,
    maxTotalUses: null as number | null,
    perUserLimit: null as number | null,
  },
  {
    id: 'cpn_paliwal',
    code: 'PALIWAL',
    discountPercent: 10,
    description: '10% off eligible PRATIBHA PRO plans',
    enabled: true,
    eligiblePlans: ['monthly', 'annual'] as BillingCycle[],
    startsAt: null as string | null,
    endsAt: null as string | null,
    maxTotalUses: null as number | null,
    perUserLimit: null as number | null,
  },
  {
    id: 'cpn_25_12_26',
    code: '25/12/26',
    discountPercent: 30,
    description: 'Special 30% discount valid strictly on 25 December 2026 (IST)',
    enabled: true,
    eligiblePlans: ['monthly', 'annual'] as BillingCycle[],
    // 25 Dec 2026 00:00:00.000 IST -> 24 Dec 2026 18:30:00.000 UTC
    startsAt: '2026-12-24T18:30:00.000Z',
    // 25 Dec 2026 23:59:59.999 IST -> 25 Dec 2026 18:29:59.999 UTC
    endsAt: '2026-12-25T18:29:59.999Z',
    maxTotalUses: null as number | null,
    perUserLimit: null as number | null,
  },
] as const;

export function normalizeBillingCycle(raw: unknown): BillingCycle {
  return raw === 'annual' ? 'annual' : 'monthly';
}

export function getPlanConfig(billingCycle: BillingCycle): PlanPricingConfig {
  return billingCycle === 'annual' ? PRO_PLANS.annual : PRO_PLANS.monthly;
}

export function normalizeCouponCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Formats an INR amount cleanly in Indian grouping.
 * - Whole rupees by default drop decimals when `alwaysShowPaise` is false.
 * - Non-whole rupees (e.g. 239.2 -> "₹239.20") always display 2 decimal digits.
 */
export function formatInr(amountInr: number, options?: { alwaysShowPaise?: boolean }): string {
  const safe = Math.round(Number(amountInr || 0) * 100) / 100;
  const hasPaise = Math.abs(safe - Math.round(safe)) > 0.001;
  const showDecimals = Boolean(options?.alwaysShowPaise || hasPaise);
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return `${new Date(ms).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })} IST`;
}

/**
 * Converts an IST calendar date string (`YYYY-MM-DD`) into UTC ISO start/end boundaries
 * covering 00:00:00.000 IST through 23:59:59.999 IST.
 */
export function getIstDateBoundsIso(dateStr: string): {
  startsAt: string;
  endsAt: string;
} | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const startUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999) - IST_OFFSET_MS;
  return {
    startsAt: new Date(startUtcMs).toISOString(),
    endsAt: new Date(endUtcMs).toISOString(),
  };
}

/**
 * Extracts `YYYY-MM-DD` date string in India Standard Time (IST).
 */
export function toIstDateKey(nowMs: number = Date.now()): string {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface CouponRuleCandidate {
  id?: string;
  code: string;
  discountPercent: number;
  description?: string;
  enabled: boolean;
  eligiblePlans: BillingCycle[];
  startsAt: string | null;
  endsAt: string | null;
  maxTotalUses: number | null;
  perUserLimit: number | null;
}

export type CouponEligibilityResult =
  | { ok: true }
  | { ok: false; code: string; error: string };

export function evaluateCouponEligibility(params: {
  coupon: CouponRuleCandidate | null;
  billingCycle: BillingCycle;
  totalUses?: number;
  userUses?: number;
  nowMs?: number;
}): CouponEligibilityResult {
  const { coupon, billingCycle } = params;
  const nowMs = params.nowMs ?? Date.now();
  const totalUses = params.totalUses ?? 0;
  const userUses = params.userUses ?? 0;

  if (!coupon) {
    return {
      ok: false,
      code: 'COUPON_NOT_FOUND',
      error: 'Invalid coupon code. Please check the spelling and try again.',
    };
  }
  if (!coupon.enabled) {
    return {
      ok: false,
      code: 'COUPON_DISABLED',
      error: `Coupon "${coupon.code}" is currently disabled.`,
    };
  }
  if (!coupon.eligiblePlans.includes(billingCycle)) {
    const planLabel = billingCycle === 'annual' ? 'Annual PRO' : 'Monthly PRO';
    return {
      ok: false,
      code: 'COUPON_PLAN_INELIGIBLE',
      error: `Coupon "${coupon.code}" is not eligible for the ${planLabel} plan.`,
    };
  }
  if (coupon.startsAt) {
    const startMs = Date.parse(coupon.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        ok: false,
        code: 'COUPON_NOT_STARTED',
        error: `Coupon "${coupon.code}" is not active yet. It starts on ${formatIstDateTime(coupon.startsAt)}.`,
      };
    }
  }
  if (coupon.endsAt) {
    const endMs = Date.parse(coupon.endsAt);
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return {
        ok: false,
        code: 'COUPON_EXPIRED',
        error: `Coupon "${coupon.code}" has expired (ended ${formatIstDateTime(coupon.endsAt)}).`,
      };
    }
  }
  if (
    typeof coupon.maxTotalUses === 'number' &&
    coupon.maxTotalUses > 0 &&
    totalUses >= coupon.maxTotalUses
  ) {
    return {
      ok: false,
      code: 'COUPON_MAX_USES_REACHED',
      error: `Coupon "${coupon.code}" has reached its maximum usage limit.`,
    };
  }
  if (
    typeof coupon.perUserLimit === 'number' &&
    coupon.perUserLimit > 0 &&
    userUses >= coupon.perUserLimit
  ) {
    return {
      ok: false,
      code: 'COUPON_USER_LIMIT_REACHED',
      error: `You have already reached the usage limit for coupon "${coupon.code}".`,
    };
  }
  if (
    !Number.isFinite(coupon.discountPercent) ||
    coupon.discountPercent <= 0 ||
    coupon.discountPercent >= 100
  ) {
    return {
      ok: false,
      code: 'COUPON_INVALID_DISCOUNT',
      error: `Coupon "${coupon.code}" has an invalid discount configuration.`,
    };
  }
  return { ok: true };
}

export interface CalculatedPricingBreakdown {
  billingCycle: BillingCycle;
  planLabel: string;
  durationDays: number;
  originalAmountPaise: number;
  originalAmountInr: number;
  couponCode: string | null;
  discountPercent: number;
  discountAmountPaise: number;
  discountAmountInr: number;
  finalAmountPaise: number;
  finalAmountInr: number;
}

/**
 * Computes exact INR pricing strictly in integer paise to prevent floating-point drift.
 * Examples:
 *  - Monthly (29900 paise) + 20% = 5980 paise off -> 23920 paise (₹239.20)
 *  - Monthly (29900 paise) + 10% = 2990 paise off -> 26910 paise (₹269.10)
 *  - Monthly (29900 paise) + 30% = 8970 paise off -> 20930 paise (₹209.30)
 *  - Annual (249900 paise) + 20% = 49980 paise off -> 199920 paise (₹1,999.20)
 *  - Annual (249900 paise) + 10% = 24990 paise off -> 224910 paise (₹2,249.10)
 *  - Annual (249900 paise) + 30% = 74970 paise off -> 174930 paise (₹1,749.30)
 */
export function calculatePlanPricing(params: {
  billingCycle: BillingCycle;
  coupon?: { code: string; discountPercent: number } | null;
}): CalculatedPricingBreakdown {
  const plan = getPlanConfig(params.billingCycle);
  const originalAmountPaise = plan.pricePaise;
  const pct =
    params.coupon && Number.isFinite(params.coupon.discountPercent)
      ? Math.max(0, Math.min(99, params.coupon.discountPercent))
      : 0;
  const discountAmountPaise = pct > 0 ? Math.round((originalAmountPaise * pct) / 100) : 0;
  const finalAmountPaise = Math.max(100, originalAmountPaise - discountAmountPaise);
  return {
    billingCycle: plan.id,
    planLabel: plan.label,
    durationDays: plan.durationDays,
    originalAmountPaise,
    originalAmountInr: originalAmountPaise / 100,
    couponCode: pct > 0 && params.coupon ? params.coupon.code : null,
    discountPercent: pct,
    discountAmountPaise,
    discountAmountInr: discountAmountPaise / 100,
    finalAmountPaise,
    finalAmountInr: finalAmountPaise / 100,
  };
}

/**
 * Adds exactly 30 days (monthly) or 365 days (annual) from max(currentPeriodEnd, now).
 * Ensures renewals extend paid-through time without losing remaining paid days,
 * and expired/new activations start strictly from `nowMs`.
 */
export function addBillingCycleDurationIso(
  billingCycle: BillingCycle,
  baseIso?: string | null,
  nowMs: number = Date.now(),
): string {
  const durationDays = getPlanConfig(billingCycle).durationDays;
  const parsedBase = baseIso ? Date.parse(baseIso) : NaN;
  const startMs = Number.isFinite(parsedBase) && parsedBase > nowMs ? parsedBase : nowMs;
  return new Date(startMs + durationDays * MS_PER_DAY).toISOString();
}

export interface ValidatedCouponInput {
  code: string;
  discountPercent: number;
  description: string;
  enabled: boolean;
  eligiblePlans: BillingCycle[];
  startsAt: string | null;
  endsAt: string | null;
  maxTotalUses: number | null;
  perUserLimit: number | null;
}

export function validateCouponInput(
  raw: unknown,
): { ok: true; value: ValidatedCouponInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Coupon payload must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const code = normalizeCouponCode(obj.code);
  if (!code || code.length < 2 || code.length > 32 || !/^[A-Z0-9/_-]+$/.test(code)) {
    return {
      ok: false,
      error: 'Coupon code must be 2–32 characters using letters, numbers, "/", "-", or "_".',
    };
  }

  const discountPercent = Number(obj.discountPercent);
  if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 95) {
    return {
      ok: false,
      error: 'Discount percentage must be between 1% and 95%.',
    };
  }
  const roundedDiscount = Math.round(discountPercent * 100) / 100;

  const description =
    typeof obj.description === 'string' ? obj.description.trim().slice(0, 160) : '';
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;

  const rawPlans = Array.isArray(obj.eligiblePlans) ? obj.eligiblePlans : ['monthly', 'annual'];
  const eligiblePlans: BillingCycle[] = [];
  if (rawPlans.includes('monthly')) eligiblePlans.push('monthly');
  if (rawPlans.includes('annual')) eligiblePlans.push('annual');
  if (eligiblePlans.length === 0) {
    return { ok: false, error: 'Select at least one eligible plan (Monthly PRO or Annual PRO).' };
  }

  const parseDateBoundary = (
    value: unknown,
    kind: 'start' | 'end',
  ): { ok: true; iso: string | null } | { ok: false; error: string } => {
    if (value === null || value === undefined || value === '') {
      return { ok: true, iso: null };
    }
    if (typeof value !== 'string') {
      return { ok: false, error: `Invalid ${kind} date value.` };
    }
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const bounds = getIstDateBoundsIso(trimmed);
      if (!bounds) return { ok: false, error: `Invalid IST ${kind} date.` };
      return { ok: true, iso: kind === 'start' ? bounds.startsAt : bounds.endsAt };
    }
    const ms = Date.parse(trimmed);
    if (!Number.isFinite(ms)) {
      return { ok: false, error: `Invalid ${kind} date/time format.` };
    }
    return { ok: true, iso: new Date(ms).toISOString() };
  };

  const startRes = parseDateBoundary(obj.startsAt, 'start');
  if (!startRes.ok) return { ok: false, error: (startRes as { ok: false; error: string }).error };
  const endRes = parseDateBoundary(obj.endsAt, 'end');
  if (!endRes.ok) return { ok: false, error: (endRes as { ok: false; error: string }).error };

  if (startRes.iso && endRes.iso && Date.parse(startRes.iso) > Date.parse(endRes.iso)) {
    return { ok: false, error: 'Start date must be before or equal to the end date.' };
  }

  const parseLimit = (value: unknown, label: string): { ok: true; num: number | null } | { ok: false; error: string } => {
    if (value === null || value === undefined || value === '') {
      return { ok: true, num: null };
    }
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 1_000_000) {
      return { ok: false, error: `${label} must be a positive whole number.` };
    }
    return { ok: true, num: n };
  };

  const maxTotalRes = parseLimit(obj.maxTotalUses, 'Maximum total uses');
  if (!maxTotalRes.ok) return { ok: false, error: (maxTotalRes as { ok: false; error: string }).error };
  const perUserRes = parseLimit(obj.perUserLimit, 'Per-user usage limit');
  if (!perUserRes.ok) return { ok: false, error: (perUserRes as { ok: false; error: string }).error };

  return {
    ok: true,
    value: {
      code,
      discountPercent: roundedDiscount,
      description,
      enabled,
      eligiblePlans,
      startsAt: startRes.iso,
      endsAt: endRes.iso,
      maxTotalUses: maxTotalRes.num,
      perUserLimit: perUserRes.num,
    },
  };
}
