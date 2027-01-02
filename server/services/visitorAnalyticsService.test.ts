import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pratibha-analytics-test-'));
const tempDbPath = path.join(tempDir, 'analytics.db');
process.env.SQLITE_DB_PATH = tempDbPath;

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WHATSAPP_WEBVIEW_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 WhatsApp/2.24';
const HOST = 'pratibha-by-paliwal.onrender.com';

let recordAnonymousPageView: typeof import('./visitorAnalyticsService.ts').recordAnonymousPageView;
let recordAnonymousHeartbeat: typeof import('./visitorAnalyticsService.ts').recordAnonymousHeartbeat;
let getOwnerVisitorAnalyticsSnapshot: typeof import('./visitorAnalyticsService.ts').getOwnerVisitorAnalyticsSnapshot;
let getDb: typeof import('./db.ts').getDb;

before(async () => {
  const svc = await import('./visitorAnalyticsService.ts');
  const dbMod = await import('./db.ts');
  recordAnonymousPageView = svc.recordAnonymousPageView;
  recordAnonymousHeartbeat = svc.recordAnonymousHeartbeat;
  getOwnerVisitorAnalyticsSnapshot = svc.getOwnerVisitorAnalyticsSnapshot;
  getDb = dbMod.getDb;
  getDb();
});

after(() => {
  try {
    getDb().close();
  } catch {
    // Ignore close errors during cleanup
  }
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function clearAnalyticsTables(): void {
  const db = getDb();
  db.exec('DELETE FROM visitor_page_views; DELETE FROM visitor_sessions;');
}

test('single session navigating /, /account, /onboarding creates 1 visitor, 3 page views, and accurate duration on flush', () => {
  clearAnalyticsTables();
  const baseMs = Date.parse('2026-12-25T05:00:00.000Z'); // 10:30 AM IST

  assert.equal(
    recordAnonymousPageView({
      visitorId: 'v_teacher001',
      sessionId: 's_class001',
      path: '/',
      eventKey: 'pv_route_001',
      userAgent: DESKTOP_UA,
      currentHost: HOST,
      countryCodeHeader: 'IN',
      nowMs: baseMs,
    }).recorded,
    true,
  );
  assert.equal(
    recordAnonymousPageView({
      visitorId: 'v_teacher001',
      sessionId: 's_class001',
      path: '/account',
      eventKey: 'pv_route_002',
      userAgent: DESKTOP_UA,
      currentHost: HOST,
      countryCodeHeader: 'IN',
      nowMs: baseMs + 2_000,
    }).recorded,
    true,
  );
  assert.equal(
    recordAnonymousPageView({
      visitorId: 'v_teacher001',
      sessionId: 's_class001',
      path: '/onboarding',
      eventKey: 'pv_route_003',
      userAgent: DESKTOP_UA,
      currentHost: HOST,
      countryCodeHeader: 'IN',
      nowMs: baseMs + 4_000,
    }).recorded,
    true,
  );

  // Without flush heartbeat, duration stops at 4 seconds (last route change)
  let snap = getOwnerVisitorAnalyticsSnapshot({ preset: 'today', nowMs: baseMs + 35_000 });
  assert.equal(snap.kpis.totalVisitors, 1);
  assert.equal(snap.kpis.uniqueVisitors, 1);
  assert.equal(snap.kpis.visitorsToday, 1);
  assert.equal(snap.kpis.activeVisitorsNow, 1);
  assert.equal(snap.kpis.totalPageViews, 3);
  assert.equal(snap.kpis.avgSessionDurationSeconds, 4);

  // Flush heartbeat when switching tab / closing page at t+35s updates duration accurately
  assert.equal(
    recordAnonymousHeartbeat({
      visitorId: 'v_teacher001',
      sessionId: 's_class001',
      path: '/onboarding',
      userAgent: DESKTOP_UA,
      countryCodeHeader: 'IN',
      nowMs: baseMs + 35_000,
    }).recorded,
    true,
  );

  snap = getOwnerVisitorAnalyticsSnapshot({ preset: 'today', nowMs: baseMs + 40_000 });
  assert.equal(snap.kpis.totalVisitors, 1);
  assert.equal(snap.kpis.uniqueVisitors, 1);
  assert.equal(snap.kpis.totalPageViews, 3);
  assert.equal(snap.kpis.avgSessionDurationSeconds, 35);
  assert.equal(snap.kpis.rangeAvgSessionDurationSeconds, 35);
  assert.deepEqual(
    snap.topPages.map((p) => p.path).sort(),
    ['/', '/account', '/onboarding'],
  );
  assert.equal(snap.countries[0]?.countryCode, 'IN');
  assert.equal(snap.countries[0]?.countryName, 'India');
  assert.equal(snap.devices[0]?.device, 'desktop');
});

test('page refreshes and duplicate eventKeys do not inflate unique visitors or sessions', () => {
  clearAnalyticsTables();
  const baseMs = Date.parse('2026-12-25T06:00:00.000Z');

  assert.equal(
    recordAnonymousPageView({
      visitorId: 'v_refresh001',
      sessionId: 's_refresh001',
      path: '/',
      eventKey: 'pv_same_event',
      userAgent: DESKTOP_UA,
      currentHost: HOST,
      nowMs: baseMs,
    }).recorded,
    true,
  );

  // Exact duplicate eventKey ignored
  const dup = recordAnonymousPageView({
    visitorId: 'v_refresh001',
    sessionId: 's_refresh001',
    path: '/',
    eventKey: 'pv_same_event',
    userAgent: DESKTOP_UA,
    currentHost: HOST,
    nowMs: baseMs + 500,
  });
  assert.equal(dup.recorded, false);
  assert.equal(dup.ignoredReason, 'duplicate_event');

  // Refresh in same tab (new eventKey, same visitorId + sessionId) adds a pageview, NOT a session/unique visitor
  assert.equal(
    recordAnonymousPageView({
      visitorId: 'v_refresh001',
      sessionId: 's_refresh001',
      path: '/',
      eventKey: 'pv_refresh_002',
      userAgent: DESKTOP_UA,
      currentHost: HOST,
      nowMs: baseMs + 10_000,
    }).recorded,
    true,
  );

  const snap = getOwnerVisitorAnalyticsSnapshot({ preset: 'today', nowMs: baseMs + 12_000 });
  assert.equal(snap.kpis.totalVisitors, 1);
  assert.equal(snap.kpis.uniqueVisitors, 1);
  assert.equal(snap.kpis.totalPageViews, 2);
});

test('multiple tabs share unique visitor while separate browsers count as separate unique visitors', () => {
  clearAnalyticsTables();
  const baseMs = Date.parse('2026-12-25T07:00:00.000Z');

  // Browser A, Tab 1
  recordAnonymousPageView({
    visitorId: 'v_browserA01',
    sessionId: 's_tabA0001',
    path: '/',
    eventKey: 'pv_a_tab1_01',
    userAgent: DESKTOP_UA,
    currentHost: HOST,
    nowMs: baseMs,
  });
  // Browser A, Tab 2 (same visitorId, new sessionId)
  recordAnonymousPageView({
    visitorId: 'v_browserA01',
    sessionId: 's_tabA0002',
    path: '/skill-library',
    eventKey: 'pv_a_tab2_01',
    userAgent: DESKTOP_UA,
    currentHost: HOST,
    nowMs: baseMs + 5_000,
  });
  // Browser B (new visitorId and sessionId via WhatsApp WebView)
  recordAnonymousPageView({
    visitorId: 'v_browserB01',
    sessionId: 's_tabB0001',
    path: '/',
    eventKey: 'pv_b_tab1_01',
    referrer: 'https://www.google.co.in/search?q=pratibha',
    userAgent: WHATSAPP_WEBVIEW_UA,
    currentHost: HOST,
    nowMs: baseMs + 10_000,
  });

  const snap = getOwnerVisitorAnalyticsSnapshot({ preset: 'today', nowMs: baseMs + 15_000 });
  assert.equal(snap.kpis.totalVisitors, 3);
  assert.equal(snap.kpis.uniqueVisitors, 2);
  assert.equal(snap.kpis.totalPageViews, 3);
  assert.equal(snap.kpis.activeVisitorsNow, 3);
  assert.equal(snap.devices.find((d) => d.device === 'mobile')?.visitors, 1);
  assert.equal(snap.devices.find((d) => d.device === 'desktop')?.visitors, 2);
  assert.equal(snap.trafficSources.find((s) => s.source === 'google')?.visitors, 1);
});

test('expired heartbeats (>5m) and future-skewed timestamps (>+60s) are excluded from activeVisitorsNow', () => {
  clearAnalyticsTables();
  const nowMs = Date.parse('2026-12-25T08:00:00.000Z');

  // Fresh active session (4m ago)
  recordAnonymousPageView({
    visitorId: 'v_active001',
    sessionId: 's_active001',
    path: '/',
    eventKey: 'pv_active01',
    userAgent: DESKTOP_UA,
    currentHost: HOST,
    nowMs: nowMs - 4 * 60 * 1000,
  });
  // Expired session (5m 10s ago)
  recordAnonymousPageView({
    visitorId: 'v_expired001',
    sessionId: 's_expired001',
    path: '/',
    eventKey: 'pv_expired01',
    userAgent: DESKTOP_UA,
    currentHost: HOST,
    nowMs: nowMs - (5 * 60 * 1000 + 10_000),
  });
  // Future-skewed session (+2m ahead)
  recordAnonymousPageView({
    visitorId: 'v_future001',
    sessionId: 's_future001',
    path: '/',
    eventKey: 'pv_future01',
    userAgent: DESKTOP_UA,
    currentHost: HOST,
    nowMs: nowMs + 2 * 60 * 1000,
  });

  const snap = getOwnerVisitorAnalyticsSnapshot({ preset: 'today', nowMs });
  assert.equal(snap.kpis.totalVisitors, 3);
  assert.equal(snap.kpis.activeVisitorsNow, 1);
});

test('out-of-order requests never move last_seen_at backwards and heartbeat-first backfills attribution', () => {
  clearAnalyticsTables();
  const baseMs = Date.parse('2026-12-25T09:00:00.000Z');

  // Heartbeat arrives before first real pageview
  recordAnonymousHeartbeat({
    visitorId: 'v_race0001',
    sessionId: 's_race0001',
    path: '/',
    userAgent: DESKTOP_UA,
    nowMs: baseMs + 5_000,
  });

  // First real pageview arrives out-of-order (timestamp 5s earlier) with Google referrer
  recordAnonymousPageView({
    visitorId: 'v_race0001',
    sessionId: 's_race0001',
    path: '/about',
    referrer: 'https://www.google.com/search?q=pratibha+by+paliwal',
    eventKey: 'pv_race_001',
    userAgent: DESKTOP_UA,
    currentHost: HOST,
    countryCodeHeader: 'IN',
    nowMs: baseMs,
  });

  const row = getDb()
    .prepare(
      'SELECT last_seen_at, entry_path, traffic_source, referrer_host, country_code, page_views_count FROM visitor_sessions WHERE session_id = ?',
    )
    .get('s_race0001') as {
    last_seen_at: string;
    entry_path: string;
    traffic_source: string;
    referrer_host: string | null;
    country_code: string | null;
    page_views_count: number;
  };

  assert.equal(row.last_seen_at, new Date(baseMs + 5_000).toISOString());
  assert.equal(row.entry_path, '/about');
  assert.equal(row.traffic_source, 'google');
  assert.equal(row.referrer_host, 'google.com');
  assert.equal(row.country_code, 'IN');
  assert.equal(row.page_views_count, 1);
});

test('owner traffic, bots, and WhatsApp preview crawlers are excluded while IST midnight rolls correctly', () => {
  clearAnalyticsTables();
  const utcLateNight = Date.parse('2026-12-24T19:00:00.000Z'); // 2026-12-25 00:30 IST

  assert.deepEqual(
    recordAnonymousPageView({
      visitorId: 'v_owner0001',
      sessionId: 's_owner0001',
      path: '/',
      eventKey: 'pv_owner01',
      userAgent: DESKTOP_UA,
      isOwnerTraffic: true,
      nowMs: utcLateNight,
    }),
    { recorded: false, ignoredReason: 'owner_traffic' },
  );
  assert.deepEqual(
    recordAnonymousPageView({
      visitorId: 'v_bot00001',
      sessionId: 's_bot00001',
      path: '/',
      eventKey: 'pv_bot0001',
      userAgent: 'Googlebot/2.1 (+http://www.google.com/bot.html)',
      nowMs: utcLateNight,
    }),
    { recorded: false, ignoredReason: 'bot' },
  );
  assert.deepEqual(
    recordAnonymousPageView({
      visitorId: 'v_waprev01',
      sessionId: 's_waprev01',
      path: '/',
      eventKey: 'pv_waprev01',
      userAgent: 'WhatsApp/2.24.10.20 A',
      nowMs: utcLateNight,
    }),
    { recorded: false, ignoredReason: 'bot' },
  );

  // Real student at 00:30 IST (previous UTC day!) counts toward 2026-12-25 IST
  assert.equal(
    recordAnonymousPageView({
      visitorId: 'v_ist00001',
      sessionId: 's_ist00001',
      path: '/',
      eventKey: 'pv_ist0001',
      userAgent: DESKTOP_UA,
      currentHost: HOST,
      nowMs: utcLateNight,
    }).recorded,
    true,
  );

  const todayIstSnap = getOwnerVisitorAnalyticsSnapshot({ preset: 'today', nowMs: utcLateNight });
  assert.equal(todayIstSnap.range.startDate, '2026-12-25');
  assert.equal(todayIstSnap.kpis.totalVisitors, 1);
  assert.equal(todayIstSnap.kpis.visitorsToday, 1);
  assert.equal(todayIstSnap.kpis.rangeVisitors, 1);

  const yesterdayIstSnap = getOwnerVisitorAnalyticsSnapshot({ preset: 'yesterday', nowMs: utcLateNight });
  assert.equal(yesterdayIstSnap.range.startDate, '2026-12-24');
  assert.equal(yesterdayIstSnap.kpis.rangeVisitors, 0);
  assert.equal(yesterdayIstSnap.kpis.rangeAvgSessionDurationSeconds, 0);
});
