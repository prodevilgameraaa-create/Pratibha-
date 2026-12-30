import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBillingCycleDurationIso,
  PRO_ANNUAL_DURATION_DAYS,
  PRO_MONTHLY_DURATION_DAYS,
} from './pricingAndCouponRules.ts';
import {
  computeRemainingBreakdown,
  computeServerClockOffsetMs,
  formatSubscriptionPlanLabel,
  getCycleProgressPercent,
  getEffectiveServerNowMs,
  getNormalizedSubscriptionBadgeStatus,
} from './subscriptionCountdown.ts';
import { hasActiveProAccess } from './subscriptionRules.ts';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

test('monthly activation sets exact 30-day window from server timestamp', () => {
  const startMs = Date.parse('2026-12-30T10:00:00.000Z');
  const endIso = addBillingCycleDurationIso('monthly', null, startMs);
  assert.equal(PRO_MONTHLY_DURATION_DAYS, 30);
  assert.equal(Date.parse(endIso) - startMs, 30 * MS_PER_DAY);

  const b = computeRemainingBreakdown(endIso, startMs + 1000);
  assert.equal(b.expired, false);
  assert.equal(b.days, 29);
  assert.equal(b.hours, 23);
  assert.equal(b.minutes, 59);
  assert.equal(b.seconds, 59);
  assert.equal(b.formatted, '29 DAYS : 23 HOURS : 59 MINUTES : 59 SECONDS');
});

test('annual activation sets exact 365-day window from server timestamp', () => {
  const startMs = Date.parse('2026-12-30T10:00:00.000Z');
  const endIso = addBillingCycleDurationIso('annual', null, startMs);
  assert.equal(PRO_ANNUAL_DURATION_DAYS, 365);
  assert.equal(Date.parse(endIso) - startMs, 365 * MS_PER_DAY);

  const b = computeRemainingBreakdown(endIso, startMs + 1000);
  assert.equal(b.expired, false);
  assert.equal(b.days, 364);
  assert.equal(b.hours, 23);
  assert.equal(b.minutes, 59);
  assert.equal(b.seconds, 59);
});

test('countdown decrements by one second each tick and expires cleanly at zero', () => {
  const endIso = '2026-12-30T10:00:03.000Z';
  const t3 = computeRemainingBreakdown(endIso, Date.parse('2026-12-30T10:00:00.000Z'));
  const t2 = computeRemainingBreakdown(endIso, Date.parse('2026-12-30T10:00:01.000Z'));
  const t1 = computeRemainingBreakdown(endIso, Date.parse('2026-12-30T10:00:02.000Z'));
  const t0 = computeRemainingBreakdown(endIso, Date.parse('2026-12-30T10:00:03.000Z'));
  const tAfter = computeRemainingBreakdown(endIso, Date.parse('2026-12-30T10:00:05.000Z'));

  assert.equal(t3.seconds, 3);
  assert.equal(t3.expired, false);
  assert.equal(t2.seconds, 2);
  assert.equal(t1.seconds, 1);
  assert.equal(t0.seconds, 0);
  assert.equal(t0.totalMs, 0);
  assert.equal(t0.expired, true);
  assert.equal(t0.formatted, '00 DAYS : 00 HOURS : 00 MINUTES : 00 SECONDS');
  assert.equal(tAfter.expired, true);
  assert.equal(tAfter.totalMs, 0);
});

test('device clock tampering cannot extend countdown when monotonic server anchor is used', () => {
  const realServerMs = Date.parse('2026-12-30T10:00:00.000Z');
  const manipulatedClientMs = realServerMs - 60 * MS_PER_DAY; // User rolls clock back 60 days
  const offset = computeServerClockOffsetMs(new Date(realServerMs).toISOString(), manipulatedClientMs);
  assert.equal(offset, 60 * MS_PER_DAY);

  // Monotonic clock advances 5 seconds even if user rolls Date.now() back again
  const effectiveNow = getEffectiveServerNowMs({
    serverTimeMs: realServerMs,
    anchorPerfMs: 1000,
    currentPerfMs: 6000,
    clockOffsetMs: 0,
    clientNowMs: manipulatedClientMs - 30 * MS_PER_DAY,
  });
  assert.equal(effectiveNow, realServerMs + 5000);
});

test('hasActiveProAccess rejects expired, pending, failed, and free states', () => {
  const now = Date.parse('2026-12-30T10:00:00.000Z');
  assert.equal(
    hasActiveProAccess(
      {
        plan: 'pro',
        status: 'active',
        currentPeriodEnd: new Date(now + 1000).toISOString(),
        isLiveSubscription: true,
        mode: 'live',
      },
      now,
    ),
    true,
  );
  assert.equal(
    hasActiveProAccess(
      {
        plan: 'pro',
        status: 'active',
        currentPeriodEnd: new Date(now).toISOString(),
        isLiveSubscription: true,
        mode: 'live',
      },
      now,
    ),
    false,
  );
  assert.equal(
    hasActiveProAccess(
      {
        plan: 'pro',
        status: 'pending_checkout',
        currentPeriodEnd: new Date(now + 30 * MS_PER_DAY).toISOString(),
        isLiveSubscription: true,
        mode: 'live',
      },
      now,
    ),
    false,
  );
  assert.equal(
    hasActiveProAccess(
      {
        plan: 'pro',
        status: 'payment_failed',
        currentPeriodEnd: new Date(now + 30 * MS_PER_DAY).toISOString(),
        isLiveSubscription: true,
        mode: 'live',
      },
      now,
    ),
    false,
  );
});

test('normalized owner badge statuses return ACTIVE, EXPIRED, PENDING, or FREE', () => {
  const now = Date.parse('2026-12-30T10:00:00.000Z');
  assert.equal(
    getNormalizedSubscriptionBadgeStatus(
      {
        plan: 'pro',
        status: 'active',
        hasProAccess: true,
        isLiveSubscription: true,
        mode: 'live',
        currentPeriodEnd: new Date(now + 3600_000).toISOString(),
      },
      now,
    ),
    'ACTIVE',
  );
  assert.equal(
    getNormalizedSubscriptionBadgeStatus(
      {
        plan: 'pro',
        status: 'active',
        hasProAccess: true,
        isLiveSubscription: true,
        mode: 'live',
        currentPeriodEnd: new Date(now).toISOString(),
      },
      now,
    ),
    'EXPIRED',
  );
  assert.equal(
    getNormalizedSubscriptionBadgeStatus(
      {
        plan: 'free',
        status: 'expired',
        hasProAccess: false,
        currentPeriodEnd: new Date(now - 5000).toISOString(),
      },
      now,
    ),
    'EXPIRED',
  );
  assert.equal(
    getNormalizedSubscriptionBadgeStatus(
      {
        plan: 'free',
        status: 'pending_checkout',
        hasProAccess: false,
        currentPeriodEnd: null,
      },
      now,
    ),
    'PENDING',
  );
  assert.equal(
    getNormalizedSubscriptionBadgeStatus(
      {
        plan: 'free',
        status: 'free',
        hasProAccess: false,
        currentPeriodEnd: null,
      },
      now,
    ),
    'FREE',
  );
});

test('plan labels and cycle progress percentage calculate cleanly', () => {
  assert.equal(formatSubscriptionPlanLabel('monthly', true), 'Monthly PRO (30d)');
  assert.equal(formatSubscriptionPlanLabel('annual', true), 'Annual PRO (365d)');
  assert.equal(formatSubscriptionPlanLabel(null, false), 'Free Plan');

  const start = '2026-12-01T00:00:00.000Z';
  const end = '2026-12-31T00:00:00.000Z';
  assert.equal(getCycleProgressPercent(start, end, Date.parse('2026-12-16T00:00:00.000Z')), 50);
  assert.equal(getCycleProgressPercent(start, end, Date.parse('2027-01-01T00:00:00.000Z')), 0);
  assert.equal(getCycleProgressPercent(start, end, Date.parse('2026-11-30T00:00:00.000Z')), 100);
});
