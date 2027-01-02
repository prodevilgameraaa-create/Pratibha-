import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_VISITOR_WINDOW_MS,
  aggregateMonthlyVisitorTrends,
  aggregateWeeklyVisitorTrends,
  classifyDeviceCategory,
  classifyTrafficSource,
  computeCouponRemainingUses,
  computeUpdatedSessionDuration,
  deriveCouponLifecycleKey,
  formatSessionDuration,
  isBotUserAgent,
  isSessionCurrentlyActive,
  normalizePagePath,
  resolveVisitorDateRange,
  sanitizeCountryCode,
  sanitizeVisitorToken,
  shouldExcludeTrackedPath,
} from './visitorAnalyticsRules.ts';

test('classifyTrafficSource categorizes google, social, direct, and referral accurately', () => {
  assert.equal(classifyTrafficSource('', 'pratibha.app'), 'direct');
  assert.equal(classifyTrafficSource('https://pratibha.app/missions', 'pratibha.app'), 'direct');
  assert.equal(classifyTrafficSource('https://www.google.co.in/search?q=pratibha', 'pratibha.app'), 'google');
  assert.equal(classifyTrafficSource('https://l.instagram.com/?u=https://pratibha.app', 'pratibha.app'), 'social');
  assert.equal(classifyTrafficSource('https://www.youtube.com/watch?v=abc', 'pratibha.app'), 'social');
  assert.equal(classifyTrafficSource('https://someblog.example/review', 'pratibha.app'), 'referral');
});

test('classifyDeviceCategory detects desktop, tablet, and mobile', () => {
  assert.equal(classifyDeviceCategory('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile'), 'mobile');
  assert.equal(classifyDeviceCategory('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)'), 'tablet');
  assert.equal(classifyDeviceCategory('Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0.0.0', 1440), 'desktop');
  assert.equal(classifyDeviceCategory('Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0.0.0', 390), 'mobile');
});

test('isBotUserAgent filters known bots without blocking standard or WhatsApp in-app browsers', () => {
  assert.equal(isBotUserAgent('Googlebot/2.1'), true);
  assert.equal(isBotUserAgent('Bingbot/2.0'), true);
  assert.equal(isBotUserAgent('curl/8.4.0'), true);
  assert.equal(isBotUserAgent('WhatsApp/2.24.10.20 A'), true);
  assert.equal(isBotUserAgent('WhatsApp/2.23.20.0 N'), true);
  assert.equal(
    isBotUserAgent(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 WhatsApp/2.24',
    ),
    false,
  );
  assert.equal(isBotUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0 Safari/537.36'), false);
});

test('normalizePagePath strips query strings and excludes owner/API paths', () => {
  assert.equal(normalizePagePath('/skill-library/canva/?token=secret#top'), '/skill-library/canva');
  assert.equal(normalizePagePath('https://pratibha.app/pro/?coupon=RAGHAV'), '/pro');
  assert.equal(shouldExcludeTrackedPath('/owner'), true);
  assert.equal(shouldExcludeTrackedPath('/owner/coupons'), true);
  assert.equal(shouldExcludeTrackedPath('/api/health'), true);
  assert.equal(shouldExcludeTrackedPath('/dashboard'), false);
});

test('sanitizeCountryCode and sanitizeVisitorToken enforce strict privacy boundaries', () => {
  assert.equal(sanitizeCountryCode('in'), 'IN');
  assert.equal(sanitizeCountryCode('XX'), null);
  assert.equal(sanitizeCountryCode('invalid'), null);
  assert.equal(sanitizeVisitorToken('v_abc123456789'), 'v_abc123456789');
  assert.equal(sanitizeVisitorToken('bad id with spaces'), null);
  assert.equal(sanitizeVisitorToken('short'), null);
});

test('active visitor window enforces strict 5-minute heartbeat freshness', () => {
  const now = Date.parse('2026-12-24T12:00:00.000Z');
  assert.equal(isSessionCurrentlyActive(new Date(now - ACTIVE_VISITOR_WINDOW_MS + 1000).toISOString(), now), true);
  assert.equal(isSessionCurrentlyActive(new Date(now - ACTIVE_VISITOR_WINDOW_MS - 1000).toISOString(), now), false);
});

test('session duration caps idle gaps and formats cleanly', () => {
  assert.equal(
    computeUpdatedSessionDuration({
      previousDurationSeconds: 120,
      previousLastSeenMs: 1000,
      nowMs: 1000 + 60 * 1000,
    }),
    180,
  );
  assert.equal(
    computeUpdatedSessionDuration({
      previousDurationSeconds: 60,
      previousLastSeenMs: 1000,
      nowMs: 1000 + 10 * 60 * 60 * 1000,
    }),
    1860,
  );
  assert.equal(formatSessionDuration(134), '2m 14s');
  assert.equal(formatSessionDuration(3900), '1h 05m');
});

test('resolveVisitorDateRange and weekly/monthly aggregations handle IST dates accurately', () => {
  const nowMs = Date.parse('2026-12-24T19:00:00.000Z'); // 25 Dec 2026 00:30 IST
  const todayRange = resolveVisitorDateRange({ preset: 'today', nowMs });
  assert.equal(todayRange.startDate, '2026-12-25');
  assert.equal(todayRange.endDate, '2026-12-25');

  const customRange = resolveVisitorDateRange({
    preset: 'custom',
    startDate: '2026-12-20',
    endDate: '2026-12-18',
    nowMs,
  });
  assert.equal(customRange.startDate, '2026-12-18');
  assert.equal(customRange.endDate, '2026-12-20');
  assert.equal(customRange.days.length, 3);

  const weekly = aggregateWeeklyVisitorTrends([
    { date: '2026-11-30', label: '30 Nov', visitors: 2, uniqueVisitors: 2, pageViews: 5 },
    { date: '2026-12-01', label: '1 Dec', visitors: 3, uniqueVisitors: 2, pageViews: 7 },
    { date: '2026-12-08', label: '8 Dec', visitors: 4, uniqueVisitors: 3, pageViews: 9 },
  ]);
  assert.equal(weekly.length, 2);
  assert.equal(weekly[0].visitors, 5);
  assert.equal(weekly[1].pageViews, 9);

  const monthly = aggregateMonthlyVisitorTrends([
    { date: '2026-11-30', label: '30 Nov', visitors: 2, uniqueVisitors: 2, pageViews: 5 },
    { date: '2026-12-01', label: '1 Dec', visitors: 3, uniqueVisitors: 2, pageViews: 7 },
    { date: '2026-12-08', label: '8 Dec', visitors: 4, uniqueVisitors: 3, pageViews: 9 },
  ]);
  assert.equal(monthly.length, 2);
  assert.equal(monthly[1].visitors, 7);
});

test('coupon lifecycle key and remaining redemptions compute accurately', () => {
  const now = Date.parse('2026-12-24T12:00:00.000Z');
  assert.equal(computeCouponRemainingUses(null, 5), null);
  assert.equal(computeCouponRemainingUses(10, 4), 6);
  assert.equal(computeCouponRemainingUses(10, 12), 0);

  assert.equal(
    deriveCouponLifecycleKey({ enabled: false, startsAt: null, endsAt: null, maxTotalUses: null, totalUses: 0 }, now),
    'disabled',
  );
  assert.equal(
    deriveCouponLifecycleKey(
      { enabled: true, startsAt: '2026-12-24T18:30:00.000Z', endsAt: '2026-12-25T18:29:59.999Z', maxTotalUses: null, totalUses: 0 },
      now,
    ),
    'upcoming',
  );
  assert.equal(
    deriveCouponLifecycleKey(
      { enabled: true, startsAt: null, endsAt: '2026-12-20T18:29:59.999Z', maxTotalUses: null, totalUses: 0 },
      now,
    ),
    'expired',
  );
  assert.equal(
    computeCouponRemainingUses(5, 5),
    0,
  );
  assert.equal(
    deriveCouponLifecycleKey(
      { enabled: true, startsAt: null, endsAt: null, maxTotalUses: 5, totalUses: 5 },
      now,
    ),
    'exhausted',
  );
});
