import crypto from 'node:crypto';
import {
  calculatePlanPricing,
  evaluateCouponEligibility,
  normalizeBillingCycle,
  normalizeCouponCode,
  validateCouponInput,
  type BillingCycle,
  type CalculatedPricingBreakdown,
} from '../../src/lib/pricingAndCouponRules.ts';
import type { CouponRedemptionRecord, CouponWithStats } from '../../src/types/pratibha.ts';
import { getDb } from './db.ts';

interface CouponRow {
  id: string;
  code: string;
  discount_percent: number;
  description: string;
  enabled: number;
  eligible_plans_json: string;
  starts_at: string | null;
  ends_at: string | null;
  max_total_uses: number | null;
  per_user_limit: number | null;
  created_at: string;
  updated_at: string;
}

function parseEligiblePlans(json: string): BillingCycle[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return ['monthly', 'annual'];
    const plans: BillingCycle[] = [];
    if (parsed.includes('monthly')) plans.push('monthly');
    if (parsed.includes('annual')) plans.push('annual');
    return plans.length > 0 ? plans : ['monthly', 'annual'];
  } catch {
    return ['monthly', 'annual'];
  }
}

export function getCouponUsageCounts(params: {
  couponId: string;
  subscriberId?: string | null;
  userId?: string | null;
}): { totalUses: number; userUses: number } {
  const db = getDb();
  const totalRow = db
    .prepare('SELECT COUNT(*) as cnt FROM coupon_redemptions WHERE coupon_id = ?')
    .get(params.couponId) as { cnt?: number } | undefined;
  const totalUses = Number(totalRow?.cnt ?? 0);

  let userUses = 0;
  if (params.userId) {
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM coupon_redemptions WHERE coupon_id = ? AND user_id = ?')
      .get(params.couponId, params.userId) as { cnt?: number } | undefined;
    userUses = Number(row?.cnt ?? 0);
  } else if (params.subscriberId) {
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM coupon_redemptions WHERE coupon_id = ? AND subscriber_id = ?')
      .get(params.couponId, params.subscriberId) as { cnt?: number } | undefined;
    userUses = Number(row?.cnt ?? 0);
  }
  return { totalUses, userUses };
}

export function getCouponByCode(rawCode: string): CouponRow | null {
  const code = normalizeCouponCode(rawCode);
  if (!code) return null;
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? LIMIT 1')
    .get(code) as CouponRow | undefined;
  return row ?? null;
}

export function getCouponById(id: string): CouponRow | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM coupons WHERE id = ? LIMIT 1').get(id) as CouponRow | undefined;
  return row ?? null;
}

/**
 * Authoritative server-side pricing quote calculator.
 * Always computes final payable amount in integer paise from DB coupon state and current server clock (IST-aware).
 */
export function computeServerPricingQuote(params: {
  billingCycle: unknown;
  couponCode?: unknown;
  subscriberId?: string | null;
  userId?: string | null;
  nowMs?: number;
}):
  | {
      ok: true;
      quote: CalculatedPricingBreakdown & {
        couponId: string | null;
        couponDescription: string | null;
        couponEndsAt: string | null;
      };
    }
  | { ok: false; code: string; error: string; status: number } {
  const billingCycle = normalizeBillingCycle(params.billingCycle);
  const rawCoupon = typeof params.couponCode === 'string' ? params.couponCode : '';
  const cleanCode = normalizeCouponCode(rawCoupon);

  if (!cleanCode) {
    const base = calculatePlanPricing({ billingCycle, coupon: null });
    return {
      ok: true,
      quote: {
        ...base,
        couponId: null,
        couponDescription: null,
        couponEndsAt: null,
      },
    };
  }

  const row = getCouponByCode(cleanCode);
  if (!row) {
    return {
      ok: false,
      code: 'COUPON_NOT_FOUND',
      error: 'Invalid coupon code. Please check the spelling and try again.',
      status: 400,
    };
  }

  const usage = getCouponUsageCounts({
    couponId: row.id,
    subscriberId: params.subscriberId,
    userId: params.userId,
  });

  const eligiblePlans = parseEligiblePlans(row.eligible_plans_json);
  const eligibility = evaluateCouponEligibility({
    coupon: {
      id: row.id,
      code: row.code,
      discountPercent: row.discount_percent,
      description: row.description,
      enabled: row.enabled === 1,
      eligiblePlans,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      maxTotalUses: row.max_total_uses,
      perUserLimit: row.per_user_limit,
    },
    billingCycle,
    totalUses: usage.totalUses,
    userUses: usage.userUses,
    nowMs: params.nowMs,
  });

  if (!eligibility.ok) {
    const fail = eligibility as { ok: false; code: string; error: string };
    return { ok: false, code: fail.code, error: fail.error, status: 400 };
  }

  const breakdown = calculatePlanPricing({
    billingCycle,
    coupon: { code: row.code, discountPercent: row.discount_percent },
  });

  return {
    ok: true,
    quote: {
      ...breakdown,
      couponId: row.id,
      couponDescription: row.description || null,
      couponEndsAt: row.ends_at || null,
    },
  };
}

/**
 * Records a verified coupon redemption idempotently (keyed by UNIQUE payment_reference).
 * Never call before payment capture / owner UPI approval!
 */
export function recordCouponRedemption(params: {
  couponId?: string | null;
  couponCode?: string | null;
  subscriberId: string;
  userId?: string | null;
  billingCycle: BillingCycle;
  originalAmountInr: number;
  discountPercent: number;
  discountAmountInr: number;
  finalAmountInr: number;
  paymentReference: string;
  paymentProvider: 'razorpay' | 'upi';
  redeemedAt?: string;
}): void {
  const cleanCode = normalizeCouponCode(params.couponCode ?? '');
  if (!cleanCode && !params.couponId) return;

  const couponRow = params.couponId ? getCouponById(params.couponId) : getCouponByCode(cleanCode);
  if (!couponRow) return;

  const db = getDb();
  const id = `red_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT OR IGNORE INTO coupon_redemptions (
      id, coupon_id, coupon_code, subscriber_id, user_id, billing_cycle,
      original_amount_inr, discount_percent, discount_amount_inr, final_amount_inr,
      payment_reference, payment_provider, redeemed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    couponRow.id,
    couponRow.code,
    params.subscriberId,
    params.userId ?? null,
    params.billingCycle,
    params.originalAmountInr,
    params.discountPercent,
    params.discountAmountInr,
    params.finalAmountInr,
    params.paymentReference,
    params.paymentProvider,
    params.redeemedAt ?? new Date().toISOString(),
  );
}

export function listCouponsWithStats(): CouponWithStats[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all() as unknown as CouponRow[];
  const statsRows = db
    .prepare(`
      SELECT
        coupon_id,
        COUNT(*) as total_uses,
        COUNT(DISTINCT COALESCE(NULLIF(user_id, ''), subscriber_id)) as unique_customers,
        SUM(CASE WHEN billing_cycle = 'monthly' THEN 1 ELSE 0 END) as monthly_uses,
        SUM(CASE WHEN billing_cycle = 'annual' THEN 1 ELSE 0 END) as annual_uses,
        MAX(redeemed_at) as last_redeemed_at,
        COALESCE(SUM(discount_amount_inr), 0) as total_discount_inr
      FROM coupon_redemptions
      GROUP BY coupon_id
    `)
    .all() as Array<{
    coupon_id: string;
    total_uses: number;
    unique_customers: number;
    monthly_uses: number;
    annual_uses: number;
    last_redeemed_at: string | null;
    total_discount_inr: number;
  }>;

  const statMap = new Map(statsRows.map((s) => [s.coupon_id, s]));
  return rows.map((row) => {
    const stat = statMap.get(row.id);
    const totalUses = Number(stat?.total_uses ?? 0);
    const remainingUses =
      typeof row.max_total_uses === 'number' && row.max_total_uses > 0
        ? Math.max(0, row.max_total_uses - totalUses)
        : null;
    return {
      id: row.id,
      code: row.code,
      discountPercent: row.discount_percent,
      description: row.description,
      enabled: row.enabled === 1,
      eligiblePlans: parseEligiblePlans(row.eligible_plans_json),
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      maxTotalUses: row.max_total_uses,
      perUserLimit: row.per_user_limit,
      totalUses,
      remainingUses,
      uniqueCustomers: Number(stat?.unique_customers ?? 0),
      monthlyUses: Number(stat?.monthly_uses ?? 0),
      annualUses: Number(stat?.annual_uses ?? 0),
      lastRedeemedAt: stat?.last_redeemed_at ?? null,
      totalDiscountGivenInr: Math.round(Number(stat?.total_discount_inr ?? 0) * 100) / 100,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function listCouponRedemptions(limit = 200): CouponRedemptionRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM coupon_redemptions ORDER BY redeemed_at DESC LIMIT ?')
    .all(Math.max(1, Math.min(500, limit))) as Array<{
    id: string;
    coupon_id: string;
    coupon_code: string;
    subscriber_id: string;
    user_id: string | null;
    billing_cycle: BillingCycle;
    original_amount_inr: number;
    discount_percent: number;
    discount_amount_inr: number;
    final_amount_inr: number;
    payment_reference: string;
    payment_provider: 'razorpay' | 'upi';
    redeemed_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    couponId: r.coupon_id,
    couponCode: r.coupon_code,
    subscriberId: r.subscriber_id,
    userId: r.user_id,
    billingCycle: r.billing_cycle,
    originalAmountInr: r.original_amount_inr,
    discountPercent: r.discount_percent,
    discountAmountInr: r.discount_amount_inr,
    finalAmountInr: r.final_amount_inr,
    paymentReference: r.payment_reference,
    paymentProvider: r.payment_provider,
    redeemedAt: r.redeemed_at,
  }));
}

export function createCouponAsOwner(
  rawInput: unknown,
): { ok: true; coupon: CouponWithStats } | { ok: false; code: string; error: string; status: number } {
  const validated = validateCouponInput(rawInput);
  if (!validated.ok) {
    return {
      ok: false,
      code: 'INVALID_COUPON',
      error: (validated as { ok: false; error: string }).error,
      status: 400,
    };
  }
  const v = validated.value;
  if (getCouponByCode(v.code)) {
    return {
      ok: false,
      code: 'COUPON_EXISTS',
      error: `A coupon with code "${v.code}" already exists.`,
      status: 409,
    };
  }

  const db = getDb();
  const id = `cpn_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO coupons (
      id, code, discount_percent, description, enabled, eligible_plans_json,
      starts_at, ends_at, max_total_uses, per_user_limit, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    v.code,
    v.discountPercent,
    v.description,
    v.enabled ? 1 : 0,
    JSON.stringify(v.eligiblePlans),
    v.startsAt,
    v.endsAt,
    v.maxTotalUses,
    v.perUserLimit,
    now,
    now,
  );

  const created = listCouponsWithStats().find((c) => c.id === id);
  if (!created) {
    return { ok: false, code: 'CREATE_FAILED', error: 'Unable to load newly created coupon.', status: 500 };
  }
  return { ok: true, coupon: created };
}

export function updateCouponAsOwner(
  id: string,
  rawInput: unknown,
): { ok: true; coupon: CouponWithStats } | { ok: false; code: string; error: string; status: number } {
  const existing = getCouponById(id);
  if (!existing) {
    return { ok: false, code: 'COUPON_NOT_FOUND', error: 'Coupon not found.', status: 404 };
  }

  const merged = {
    code: existing.code,
    discountPercent: existing.discount_percent,
    description: existing.description,
    enabled: existing.enabled === 1,
    eligiblePlans: parseEligiblePlans(existing.eligible_plans_json),
    startsAt: existing.starts_at,
    endsAt: existing.ends_at,
    maxTotalUses: existing.max_total_uses,
    perUserLimit: existing.per_user_limit,
    ...(rawInput && typeof rawInput === 'object' ? (rawInput as Record<string, unknown>) : {}),
  };

  const validated = validateCouponInput(merged);
  if (!validated.ok) {
    return {
      ok: false,
      code: 'INVALID_COUPON',
      error: (validated as { ok: false; error: string }).error,
      status: 400,
    };
  }
  const v = validated.value;
  const dup = getCouponByCode(v.code);
  if (dup && dup.id !== id) {
    return {
      ok: false,
      code: 'COUPON_EXISTS',
      error: `Another coupon already uses code "${v.code}".`,
      status: 409,
    };
  }

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE coupons SET
      code = ?, discount_percent = ?, description = ?, enabled = ?,
      eligible_plans_json = ?, starts_at = ?, ends_at = ?,
      max_total_uses = ?, per_user_limit = ?, updated_at = ?
    WHERE id = ?
  `).run(
    v.code,
    v.discountPercent,
    v.description,
    v.enabled ? 1 : 0,
    JSON.stringify(v.eligiblePlans),
    v.startsAt,
    v.endsAt,
    v.maxTotalUses,
    v.perUserLimit,
    now,
    id,
  );

  const updated = listCouponsWithStats().find((c) => c.id === id);
  if (!updated) {
    return { ok: false, code: 'UPDATE_FAILED', error: 'Unable to load updated coupon.', status: 500 };
  }
  return { ok: true, coupon: updated };
}

export function setCouponEnabledAsOwner(
  id: string,
  enabled: boolean,
): { ok: true; coupon: CouponWithStats } | { ok: false; code: string; error: string; status: number } {
  const existing = getCouponById(id);
  if (!existing) {
    return { ok: false, code: 'COUPON_NOT_FOUND', error: 'Coupon not found.', status: 404 };
  }
  const db = getDb();
  db.prepare('UPDATE coupons SET enabled = ?, updated_at = ? WHERE id = ?').run(
    enabled ? 1 : 0,
    new Date().toISOString(),
    id,
  );
  const updated = listCouponsWithStats().find((c) => c.id === id);
  if (!updated) {
    return { ok: false, code: 'UPDATE_FAILED', error: 'Unable to load updated coupon.', status: 500 };
  }
  return { ok: true, coupon: updated };
}

export function deleteCouponAsOwner(
  id: string,
): { ok: true; deletedCode: string } | { ok: false; code: string; error: string; status: number } {
  const existing = getCouponById(id);
  if (!existing) {
    return { ok: false, code: 'COUPON_NOT_FOUND', error: 'Coupon not found.', status: 404 };
  }
  const db = getDb();
  const usageRow = db
    .prepare('SELECT COUNT(*) as cnt FROM coupon_redemptions WHERE coupon_id = ?')
    .get(id) as { cnt?: number } | undefined;
  const totalUses = Number(usageRow?.cnt ?? 0);
  if (totalUses > 0) {
    return {
      ok: false,
      code: 'COUPON_HAS_REDEMPTIONS',
      error: `Cannot delete "${existing.code}" because it has ${totalUses} verified paid redemption${totalUses === 1 ? '' : 's'}. Disable it instead to preserve billing records.`,
      status: 409,
    };
  }
  db.prepare('DELETE FROM coupons WHERE id = ?').run(id);
  return { ok: true, deletedCode: existing.code };
}
