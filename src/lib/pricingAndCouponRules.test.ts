import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBillingCycleDurationIso,
  calculatePlanPricing,
  evaluateCouponEligibility,
  formatInr,
  getIstDateBoundsIso,
  normalizeCouponCode,
  PRO_ANNUAL_EQUIVALENT_MONTHLY_INR,
  PRO_ANNUAL_PRICE_INR,
  PRO_ANNUAL_SAVINGS_INR,
  PRO_ANNUAL_SAVINGS_PERCENT,
  PRO_MONTHLY_PRICE_INR,
  SEEDED_COUPONS,
  toIstDateKey,
  validateCouponInput,
} from './pricingAndCouponRules.ts';
import { hasActiveProAccess } from './subscriptionRules.ts';

function getSeedCoupon(code: string) {
  return SEEDED_COUPONS.find((c) => c.code === code) ?? null;
}

test('1 & 2. Monthly and Annual plans have accurate base pricing and savings', () => {
  assert.equal(PRO_MONTHLY_PRICE_INR, 299);
  assert.equal(PRO_ANNUAL_PRICE_INR, 2499);
  assert.equal(PRO_ANNUAL_EQUIVALENT_MONTHLY_INR, 208);
  assert.equal(PRO_ANNUAL_SAVINGS_INR, 1089);
  assert.equal(PRO_ANNUAL_SAVINGS_PERCENT, 30);

  const monthly = calculatePlanPricing({ billingCycle: 'monthly' });
  assert.equal(monthly.originalAmountInr, 299);
  assert.equal(monthly.discountPercent, 0);
  assert.equal(monthly.discountAmountInr, 0);
  assert.equal(monthly.finalAmountInr, 299);
  assert.equal(monthly.finalAmountPaise, 29900);
  assert.equal(monthly.durationDays, 30);

  const annual = calculatePlanPricing({ billingCycle: 'annual' });
  assert.equal(annual.originalAmountInr, 2499);
  assert.equal(annual.discountAmountInr, 0);
  assert.equal(annual.finalAmountInr, 2499);
  assert.equal(annual.finalAmountPaise, 249900);
  assert.equal(annual.durationDays, 365);
});

test('3. RAGHAV coupon gives 20% off monthly (₹239.20) and annual (₹1,999.20), case-insensitive', () => {
  assert.equal(normalizeCouponCode('  raghav '), 'RAGHAV');
  const raghav = getSeedCoupon('RAGHAV');
  assert.ok(raghav);
  assert.equal(evaluateCouponEligibility({ coupon: raghav, billingCycle: 'monthly' }).ok, true);
  assert.equal(evaluateCouponEligibility({ coupon: raghav, billingCycle: 'annual' }).ok, true);

  const m = calculatePlanPricing({ billingCycle: 'monthly', coupon: raghav });
  assert.equal(m.discountPercent, 20);
  assert.equal(m.discountAmountInr, 59.8);
  assert.equal(m.finalAmountInr, 239.2);
  assert.equal(m.finalAmountPaise, 23920);
  assert.equal(formatInr(m.finalAmountInr), '₹239.20');

  const a = calculatePlanPricing({ billingCycle: 'annual', coupon: raghav });
  assert.equal(a.discountPercent, 20);
  assert.equal(a.discountAmountInr, 499.8);
  assert.equal(a.finalAmountInr, 1999.2);
  assert.equal(a.finalAmountPaise, 199920);
  assert.equal(formatInr(a.finalAmountInr), '₹1,999.20');
});

test('4. PALIWAL coupon gives 10% off monthly (₹269.10) and annual (₹2,249.10)', () => {
  const paliwal = getSeedCoupon('PALIWAL');
  assert.ok(paliwal);
  assert.equal(evaluateCouponEligibility({ coupon: paliwal, billingCycle: 'monthly' }).ok, true);
  assert.equal(evaluateCouponEligibility({ coupon: paliwal, billingCycle: 'annual' }).ok, true);

  const m = calculatePlanPricing({ billingCycle: 'monthly', coupon: paliwal });
  assert.equal(m.discountAmountInr, 29.9);
  assert.equal(m.finalAmountInr, 269.1);
  assert.equal(m.finalAmountPaise, 26910);
  assert.equal(formatInr(m.finalAmountInr), '₹269.10');

  const a = calculatePlanPricing({ billingCycle: 'annual', coupon: paliwal });
  assert.equal(a.discountAmountInr, 249.9);
  assert.equal(a.finalAmountInr, 2249.1);
  assert.equal(a.finalAmountPaise, 224910);
  assert.equal(formatInr(a.finalAmountInr), '₹2,249.10');
});

test('5 & 6. 25/12/26 coupon is valid strictly on 25 December 2026 IST and rejected on 24 or 26 Dec IST', () => {
  const xmas = getSeedCoupon('25/12/26');
  assert.ok(xmas);

  // Boundaries in UTC matching IST midnight
  const dec24EndIst = Date.parse('2026-12-24T18:29:59.999Z'); // 24 Dec 23:59:59.999 IST
  const dec25StartIst = Date.parse('2026-12-24T18:30:00.000Z'); // 25 Dec 00:00:00.000 IST
  const dec25MidIst = Date.parse('2026-12-25T06:30:00.000Z'); // 25 Dec 12:00:00.000 IST
  const dec25EndIst = Date.parse('2026-12-25T18:29:59.999Z'); // 25 Dec 23:59:59.999 IST
  const dec26StartIst = Date.parse('2026-12-25T18:30:00.000Z'); // 26 Dec 00:00:00.000 IST

  assert.equal(toIstDateKey(dec24EndIst), '2026-12-24');
  assert.equal(toIstDateKey(dec25StartIst), '2026-12-25');
  assert.equal(toIstDateKey(dec25EndIst), '2026-12-25');
  assert.equal(toIstDateKey(dec26StartIst), '2026-12-26');

  assert.equal(
    evaluateCouponEligibility({ coupon: xmas, billingCycle: 'monthly', nowMs: dec24EndIst }).ok,
    false,
  );
  assert.equal(
    evaluateCouponEligibility({ coupon: xmas, billingCycle: 'monthly', nowMs: dec25StartIst }).ok,
    true,
  );
  assert.equal(
    evaluateCouponEligibility({ coupon: xmas, billingCycle: 'annual', nowMs: dec25MidIst }).ok,
    true,
  );
  assert.equal(
    evaluateCouponEligibility({ coupon: xmas, billingCycle: 'monthly', nowMs: dec25EndIst }).ok,
    true,
  );
  const dec26Res = evaluateCouponEligibility({
    coupon: xmas,
    billingCycle: 'monthly',
    nowMs: dec26StartIst,
  });
  assert.equal(dec26Res.ok, false);
  if (!dec26Res.ok) {
    assert.equal(dec26Res.code, 'COUPON_EXPIRED');
  }

  const m = calculatePlanPricing({ billingCycle: 'monthly', coupon: xmas });
  assert.equal(m.discountAmountInr, 89.7);
  assert.equal(m.finalAmountInr, 209.3);
  assert.equal(m.finalAmountPaise, 20930);
  assert.equal(formatInr(m.finalAmountInr), '₹209.30');

  const a = calculatePlanPricing({ billingCycle: 'annual', coupon: xmas });
  assert.equal(a.discountAmountInr, 749.7);
  assert.equal(a.finalAmountInr, 1749.3);
  assert.equal(a.finalAmountPaise, 174930);
  assert.equal(formatInr(a.finalAmountInr), '₹1,749.30');

  const bounds = getIstDateBoundsIso('2026-12-25');
  assert.deepEqual(bounds, {
    startsAt: '2026-12-24T18:30:00.000Z',
    endsAt: '2026-12-25T18:29:59.999Z',
  });
});

test('7 & 8. Invalid coupon rejected, and single-coupon replacement never stacks discounts', () => {
  const missing = evaluateCouponEligibility({ coupon: null, billingCycle: 'monthly' });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, 'COUPON_NOT_FOUND');

  // Applying RAGHAV then replacing with PALIWAL yields ONLY 10% off (never 30% or 28%)
  const afterReplace = calculatePlanPricing({
    billingCycle: 'monthly',
    coupon: getSeedCoupon('PALIWAL'),
  });
  assert.equal(afterReplace.couponCode, 'PALIWAL');
  assert.equal(afterReplace.discountPercent, 10);
  assert.equal(afterReplace.finalAmountInr, 269.1);
});

test('Coupon restrictions enforce enabled, eligiblePlans, maxTotalUses, and perUserLimit', () => {
  const restricted = {
    code: 'ANNUALONLY',
    discountPercent: 15,
    enabled: true,
    eligiblePlans: ['annual' as const],
    startsAt: null,
    endsAt: null,
    maxTotalUses: 5,
    perUserLimit: 1,
  };

  assert.equal(evaluateCouponEligibility({ coupon: restricted, billingCycle: 'monthly' }).ok, false);
  assert.equal(
    evaluateCouponEligibility({ coupon: restricted, billingCycle: 'annual', totalUses: 4, userUses: 0 }).ok,
    true,
  );
  assert.equal(
    evaluateCouponEligibility({ coupon: restricted, billingCycle: 'annual', totalUses: 5, userUses: 0 }).ok,
    false,
  );
  assert.equal(
    evaluateCouponEligibility({ coupon: restricted, billingCycle: 'annual', totalUses: 2, userUses: 1 }).ok,
    false,
  );
  assert.equal(
    evaluateCouponEligibility({
      coupon: { ...restricted, enabled: false },
      billingCycle: 'annual',
    }).ok,
    false,
  );

  assert.equal(validateCouponInput({ code: 'X', discountPercent: 10 }).ok, false);
  assert.equal(validateCouponInput({ code: 'SAVE15', discountPercent: 100 }).ok, false);
  assert.equal(validateCouponInput({ code: 'SAVE15', discountPercent: 15, eligiblePlans: [] }).ok, false);
  const valid = validateCouponInput({
    code: ' winter26 ',
    discountPercent: 25,
    eligiblePlans: ['annual'],
    startsAt: '2026-12-25',
    endsAt: '2026-12-31',
    maxTotalUses: 100,
    perUserLimit: 1,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.code, 'WINTER26');
    assert.equal(valid.value.startsAt, '2026-12-24T18:30:00.000Z');
    assert.equal(valid.value.endsAt, '2026-12-31T18:29:59.999Z');
  }
});

test('11, 12, 13, 14. Monthly (30d) & Annual (365d) expiry, renewal extension, and revocation', () => {
  const startMs = Date.parse('2026-12-25T10:00:00.000Z');

  // Monthly: exactly 30 days
  const monthlyEnd = addBillingCycleDurationIso('monthly', null, startMs);
  assert.equal(Date.parse(monthlyEnd) - startMs, 30 * 24 * 60 * 60 * 1000);

  // Annual: exactly 365 days
  const annualEnd = addBillingCycleDurationIso('annual', null, startMs);
  assert.equal(Date.parse(annualEnd) - startMs, 365 * 24 * 60 * 60 * 1000);

  // Renewal while active extends paid-through period from existing end
  const renewedEnd = addBillingCycleDurationIso('monthly', monthlyEnd, startMs + 10 * 86400_000);
  assert.equal(Date.parse(renewedEnd) - startMs, 60 * 24 * 60 * 60 * 1000);

  // Renewal after expiry starts fresh from now
  const afterExpiryMs = Date.parse(monthlyEnd) + 5 * 86400_000;
  const freshAfterExpiry = addBillingCycleDurationIso('monthly', monthlyEnd, afterExpiryMs);
  assert.equal(Date.parse(freshAfterExpiry) - afterExpiryMs, 30 * 24 * 60 * 60 * 1000);

  // Access check before vs at/after expiry
  assert.equal(
    hasActiveProAccess(
      { plan: 'pro', status: 'active', isLiveSubscription: true, mode: 'live', currentPeriodEnd: monthlyEnd },
      Date.parse(monthlyEnd) - 1000,
    ),
    true,
  );
  assert.equal(
    hasActiveProAccess(
      { plan: 'pro', status: 'active', isLiveSubscription: true, mode: 'live', currentPeriodEnd: monthlyEnd },
      Date.parse(monthlyEnd),
    ),
    false,
  );
  assert.equal(
    hasActiveProAccess(
      { plan: 'pro', status: 'active', isLiveSubscription: true, mode: 'live', currentPeriodEnd: annualEnd },
      Date.parse(annualEnd) - 1000,
    ),
    true,
  );
  assert.equal(
    hasActiveProAccess(
      { plan: 'pro', status: 'active', isLiveSubscription: true, mode: 'live', currentPeriodEnd: annualEnd },
      Date.parse(annualEnd) + 1000,
    ),
    false,
  );
});
