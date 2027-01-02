import crypto from 'node:crypto';
import {
  ACTIVE_VISITOR_WINDOW_MS,
  aggregateMonthlyVisitorTrends,
  aggregateWeeklyVisitorTrends,
  classifyDeviceCategory,
  classifyTrafficSource,
  computeUpdatedSessionDuration,
  extractReferrerHost,
  formatShortDateLabel,
  getCountryDisplayName,
  isBotUserAgent,
  normalizePagePath,
  resolveVisitorDateRange,
  sanitizeCountryCode,
  sanitizeVisitorToken,
  shiftDateKey,
  shouldExcludeTrackedPath,
  toAnalyticsIstDateKey,
  type DailyVisitorPoint,
  type DeviceCategory,
  type TrafficSource,
} from '../../src/lib/visitorAnalyticsRules.ts';
import type { VisitorAnalyticsSnapshot } from '../../src/types/pratibha.ts';
import { getDb } from './db.ts';

export interface RecordPageViewInput {
  visitorId: unknown;
  sessionId: unknown;
  path: unknown;
  referrer?: unknown;
  eventKey?: unknown;
  viewportWidth?: unknown;
  userAgent?: string | null;
  currentHost?: string | null;
  countryCodeHeader?: string | null;
  isOwnerTraffic?: boolean;
  nowMs?: number;
}

export interface RecordHeartbeatInput {
  visitorId: unknown;
  sessionId: unknown;
  path?: unknown;
  viewportWidth?: unknown;
  userAgent?: string | null;
  countryCodeHeader?: string | null;
  isOwnerTraffic?: boolean;
  nowMs?: number;
}

export function recordAnonymousPageView(input: RecordPageViewInput): {
  recorded: boolean;
  ignoredReason?: string;
} {
  if (input.isOwnerTraffic) {
    return { recorded: false, ignoredReason: 'owner_traffic' };
  }
  if (isBotUserAgent(input.userAgent)) {
    return { recorded: false, ignoredReason: 'bot' };
  }

  const visitorId = sanitizeVisitorToken(input.visitorId);
  const sessionId = sanitizeVisitorToken(input.sessionId);
  if (!visitorId || !sessionId) {
    return { recorded: false, ignoredReason: 'invalid_token' };
  }

  const pathname = normalizePagePath(input.path);
  if (shouldExcludeTrackedPath(pathname)) {
    return { recorded: false, ignoredReason: 'excluded_path' };
  }

  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const istDateKey = toAnalyticsIstDateKey(nowMs);
  const rawReferrer = typeof input.referrer === 'string' ? input.referrer : '';
  const referrerHost = extractReferrerHost(rawReferrer);
  const trafficSource = classifyTrafficSource(rawReferrer, input.currentHost);
  const deviceCategory = classifyDeviceCategory(input.userAgent, input.viewportWidth);
  const countryCode = sanitizeCountryCode(input.countryCodeHeader);

  // Deduplicate repeated/double-fired page view events within the same navigation
  const eventKeyRaw = sanitizeVisitorToken(input.eventKey);
  const eventKey =
    eventKeyRaw ?? `pv_${sessionId}_${pathname}_${Math.floor(nowMs / 2000)}`;

  const db = getDb();

  const existingSession = db
    .prepare('SELECT session_id, duration_seconds, last_seen_at, page_views_count, country_code FROM visitor_sessions WHERE session_id = ? LIMIT 1')
    .get(sessionId) as
    | {
        session_id: string;
        duration_seconds: number;
        last_seen_at: string;
        page_views_count: number;
        country_code: string | null;
      }
    | undefined;

  if (!existingSession) {
    db.prepare(`
      INSERT OR IGNORE INTO visitor_sessions (
        session_id, visitor_id, first_seen_at, last_seen_at, entry_path, last_path,
        traffic_source, referrer_host, device_category, country_code,
        page_views_count, duration_seconds, ist_date_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
    `).run(
      sessionId,
      visitorId,
      nowIso,
      nowIso,
      pathname,
      pathname,
      trafficSource,
      referrerHost,
      deviceCategory,
      countryCode,
      istDateKey,
    );
  } else {
    const prevMs = Date.parse(existingSession.last_seen_at);
    const effectiveNowMs = Number.isFinite(prevMs) && nowMs < prevMs ? prevMs : nowMs;
    const effectiveNowIso = new Date(effectiveNowMs).toISOString();
    const nextDuration = Number.isFinite(prevMs)
      ? computeUpdatedSessionDuration({
          previousDurationSeconds: Number(existingSession.duration_seconds ?? 0),
          previousLastSeenMs: prevMs,
          nowMs: effectiveNowMs,
        })
      : Number(existingSession.duration_seconds ?? 0);

    if (Number(existingSession.page_views_count ?? 0) === 0) {
      db.prepare(`
        UPDATE visitor_sessions
        SET last_seen_at = ?, last_path = ?, duration_seconds = ?,
            entry_path = ?, traffic_source = ?, referrer_host = ?,
            country_code = COALESCE(country_code, ?)
        WHERE session_id = ?
      `).run(effectiveNowIso, pathname, nextDuration, pathname, trafficSource, referrerHost, countryCode, sessionId);
    } else {
      db.prepare(`
        UPDATE visitor_sessions
        SET last_seen_at = ?, last_path = ?, duration_seconds = ?,
            country_code = COALESCE(country_code, ?)
        WHERE session_id = ?
      `).run(effectiveNowIso, pathname, nextDuration, countryCode, sessionId);
    }
  }

  const pvId = `pv_${crypto.randomBytes(8).toString('hex')}`;
  const insertRes = db.prepare(`
    INSERT OR IGNORE INTO visitor_page_views (
      id, event_key, session_id, visitor_id, path,
      traffic_source, device_category, country_code, viewed_at, ist_date_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    pvId,
    eventKey,
    sessionId,
    visitorId,
    pathname,
    trafficSource,
    deviceCategory,
    countryCode,
    nowIso,
    istDateKey,
  );

  const inserted = Number((insertRes as { changes?: number }).changes ?? 0) > 0;
  if (inserted) {
    db.prepare(`
      UPDATE visitor_sessions
      SET page_views_count = page_views_count + 1
      WHERE session_id = ?
    `).run(sessionId);
  }

  return { recorded: inserted, ignoredReason: inserted ? undefined : 'duplicate_event' };
}

export function recordAnonymousHeartbeat(input: RecordHeartbeatInput): {
  recorded: boolean;
  ignoredReason?: string;
} {
  if (input.isOwnerTraffic) {
    return { recorded: false, ignoredReason: 'owner_traffic' };
  }
  if (isBotUserAgent(input.userAgent)) {
    return { recorded: false, ignoredReason: 'bot' };
  }

  const visitorId = sanitizeVisitorToken(input.visitorId);
  const sessionId = sanitizeVisitorToken(input.sessionId);
  if (!visitorId || !sessionId) {
    return { recorded: false, ignoredReason: 'invalid_token' };
  }

  const pathname = input.path ? normalizePagePath(input.path) : '/';
  if (shouldExcludeTrackedPath(pathname)) {
    return { recorded: false, ignoredReason: 'excluded_path' };
  }

  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const istDateKey = toAnalyticsIstDateKey(nowMs);
  const deviceCategory = classifyDeviceCategory(input.userAgent, input.viewportWidth);
  const countryCode = sanitizeCountryCode(input.countryCodeHeader);

  const db = getDb();
  const existing = db
    .prepare('SELECT session_id, duration_seconds, last_seen_at FROM visitor_sessions WHERE session_id = ? LIMIT 1')
    .get(sessionId) as
    | { session_id: string; duration_seconds: number; last_seen_at: string }
    | undefined;

  if (!existing) {
    db.prepare(`
      INSERT OR IGNORE INTO visitor_sessions (
        session_id, visitor_id, first_seen_at, last_seen_at, entry_path, last_path,
        traffic_source, referrer_host, device_category, country_code,
        page_views_count, duration_seconds, ist_date_key
      ) VALUES (?, ?, ?, ?, ?, ?, 'direct', NULL, ?, ?, 0, 0, ?)
    `).run(sessionId, visitorId, nowIso, nowIso, pathname, pathname, deviceCategory, countryCode, istDateKey);
    return { recorded: true };
  }

  const prevMs = Date.parse(existing.last_seen_at);
  const effectiveNowMs = Number.isFinite(prevMs) && nowMs < prevMs ? prevMs : nowMs;
  const effectiveNowIso = new Date(effectiveNowMs).toISOString();
  const nextDuration = Number.isFinite(prevMs)
    ? computeUpdatedSessionDuration({
        previousDurationSeconds: Number(existing.duration_seconds ?? 0),
        previousLastSeenMs: prevMs,
        nowMs: effectiveNowMs,
      })
    : Number(existing.duration_seconds ?? 0);

  db.prepare(`
    UPDATE visitor_sessions
    SET last_seen_at = ?, last_path = ?, duration_seconds = ?,
        country_code = COALESCE(country_code, ?)
    WHERE session_id = ?
  `).run(effectiveNowIso, pathname, nextDuration, countryCode, sessionId);

  return { recorded: true };
}

const SOURCE_LABELS: Record<TrafficSource, string> = {
  google: 'Google Search',
  direct: 'Direct',
  referral: 'Referral',
  social: 'Social Media',
};

const DEVICE_LABELS: Record<DeviceCategory, string> = {
  desktop: 'Desktop',
  mobile: 'Mobile',
  tablet: 'Tablet',
};

export function getOwnerVisitorAnalyticsSnapshot(params: {
  preset?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  nowMs?: number;
}): VisitorAnalyticsSnapshot {
  const nowMs = params.nowMs ?? Date.now();
  const range = resolveVisitorDateRange({
    preset: params.preset,
    startDate: params.startDate,
    endDate: params.endDate,
    nowMs,
  });

  const db = getDb();
  const activeCutoffIso = new Date(nowMs - ACTIVE_VISITOR_WINDOW_MS).toISOString();
  const todayKey = toAnalyticsIstDateKey(nowMs);
  const last7Start = shiftDateKey(todayKey, -6);
  const last30Start = shiftDateKey(todayKey, -29);

  // Active live visitors within last 5 minutes (matching isSessionCurrentlyActive bounds)
  const activeUpperBoundIso = new Date(nowMs + 60_000).toISOString();
  const activeRow = db
    .prepare(
      'SELECT COUNT(DISTINCT session_id) as cnt FROM visitor_sessions WHERE last_seen_at >= ? AND last_seen_at <= ?',
    )
    .get(activeCutoffIso, activeUpperBoundIso) as { cnt?: number } | undefined;
  const activeVisitorsNow = Number(activeRow?.cnt ?? 0);

  // All-time global KPIs
  const allTimeSess = db
    .prepare(`
      SELECT
        COUNT(*) as total_visitors,
        COUNT(DISTINCT visitor_id) as unique_visitors,
        COALESCE(AVG(duration_seconds), 0) as avg_duration
      FROM visitor_sessions
    `)
    .get() as { total_visitors?: number; unique_visitors?: number; avg_duration?: number } | undefined;

  const allTimePv = db
    .prepare('SELECT COUNT(*) as total_pv FROM visitor_page_views')
    .get() as { total_pv?: number } | undefined;

  const todayRow = db
    .prepare('SELECT COUNT(*) as cnt FROM visitor_sessions WHERE ist_date_key = ?')
    .get(todayKey) as { cnt?: number } | undefined;
  const last7Row = db
    .prepare('SELECT COUNT(*) as cnt FROM visitor_sessions WHERE ist_date_key >= ? AND ist_date_key <= ?')
    .get(last7Start, todayKey) as { cnt?: number } | undefined;
  const last30Row = db
    .prepare('SELECT COUNT(*) as cnt FROM visitor_sessions WHERE ist_date_key >= ? AND ist_date_key <= ?')
    .get(last30Start, todayKey) as { cnt?: number } | undefined;

  // Range-scoped KPIs
  const rangeSess = db
    .prepare(`
      SELECT
        COUNT(*) as range_visitors,
        COUNT(DISTINCT visitor_id) as range_unique,
        COALESCE(AVG(duration_seconds), 0) as range_avg_duration
      FROM visitor_sessions
      WHERE ist_date_key >= ? AND ist_date_key <= ?
    `)
    .get(range.startDate, range.endDate) as
    | { range_visitors?: number; range_unique?: number; range_avg_duration?: number }
    | undefined;

  const rangePvRow = db
    .prepare('SELECT COUNT(*) as cnt FROM visitor_page_views WHERE ist_date_key >= ? AND ist_date_key <= ?')
    .get(range.startDate, range.endDate) as { cnt?: number } | undefined;

  // Daily series (strictly zero-filled for missing days inside selected range)
  const dailySessionRows = db
    .prepare(`
      SELECT ist_date_key, COUNT(*) as visitors, COUNT(DISTINCT visitor_id) as unique_visitors
      FROM visitor_sessions
      WHERE ist_date_key >= ? AND ist_date_key <= ?
      GROUP BY ist_date_key
    `)
    .all(range.startDate, range.endDate) as Array<{
    ist_date_key: string;
    visitors: number;
    unique_visitors: number;
  }>;

  const dailyPvRows = db
    .prepare(`
      SELECT ist_date_key, COUNT(*) as page_views
      FROM visitor_page_views
      WHERE ist_date_key >= ? AND ist_date_key <= ?
      GROUP BY ist_date_key
    `)
    .all(range.startDate, range.endDate) as Array<{
    ist_date_key: string;
    page_views: number;
  }>;

  const sessMap = new Map(dailySessionRows.map((r) => [r.ist_date_key, r]));
  const pvMap = new Map(dailyPvRows.map((r) => [r.ist_date_key, Number(r.page_views ?? 0)]));

  const dailySeries: DailyVisitorPoint[] = range.days.map((date) => {
    const s = sessMap.get(date);
    return {
      date,
      label: formatShortDateLabel(date),
      visitors: Number(s?.visitors ?? 0),
      uniqueVisitors: Number(s?.unique_visitors ?? 0),
      pageViews: pvMap.get(date) ?? 0,
    };
  });

  const weeklySeries = aggregateWeeklyVisitorTrends(dailySeries);
  const monthlySeries = aggregateMonthlyVisitorTrends(dailySeries);

  const totalRangeVisitors = Number(rangeSess?.range_visitors ?? 0);

  // Traffic Sources breakdown
  const sourceRows = db
    .prepare(`
      SELECT traffic_source, COUNT(*) as cnt
      FROM visitor_sessions
      WHERE ist_date_key >= ? AND ist_date_key <= ?
      GROUP BY traffic_source
    `)
    .all(range.startDate, range.endDate) as Array<{ traffic_source: string; cnt: number }>;

  const sourceCounts = new Map<TrafficSource, number>([
    ['google', 0],
    ['direct', 0],
    ['referral', 0],
    ['social', 0],
  ]);
  for (const r of sourceRows) {
    const key: TrafficSource =
      r.traffic_source === 'google' ||
      r.traffic_source === 'direct' ||
      r.traffic_source === 'referral' ||
      r.traffic_source === 'social'
        ? r.traffic_source
        : 'referral';
    sourceCounts.set(key, (sourceCounts.get(key) ?? 0) + Number(r.cnt ?? 0));
  }
  const trafficSources = (['direct', 'google', 'social', 'referral'] as TrafficSource[])
    .map((source) => {
      const visitors = sourceCounts.get(source) ?? 0;
      return {
        source,
        label: SOURCE_LABELS[source],
        visitors,
        sharePercent: totalRangeVisitors > 0 ? Math.round((visitors / totalRangeVisitors) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.visitors - a.visitors);

  // Most visited pages
  const pageRows = db
    .prepare(`
      SELECT path, COUNT(*) as page_views, COUNT(DISTINCT visitor_id) as unique_visitors
      FROM visitor_page_views
      WHERE ist_date_key >= ? AND ist_date_key <= ?
      GROUP BY path
      ORDER BY page_views DESC, unique_visitors DESC
      LIMIT 12
    `)
    .all(range.startDate, range.endDate) as Array<{
    path: string;
    page_views: number;
    unique_visitors: number;
  }>;

  const topPages = pageRows.map((p) => ({
    path: p.path,
    pageViews: Number(p.page_views ?? 0),
    uniqueVisitors: Number(p.unique_visitors ?? 0),
  }));

  // Device category breakdown
  const deviceRows = db
    .prepare(`
      SELECT device_category, COUNT(*) as cnt
      FROM visitor_sessions
      WHERE ist_date_key >= ? AND ist_date_key <= ?
      GROUP BY device_category
    `)
    .all(range.startDate, range.endDate) as Array<{ device_category: string; cnt: number }>;

  const deviceCounts = new Map<DeviceCategory, number>([
    ['desktop', 0],
    ['mobile', 0],
    ['tablet', 0],
  ]);
  for (const r of deviceRows) {
    const key: DeviceCategory =
      r.device_category === 'desktop' || r.device_category === 'mobile' || r.device_category === 'tablet'
        ? r.device_category
        : 'desktop';
    deviceCounts.set(key, (deviceCounts.get(key) ?? 0) + Number(r.cnt ?? 0));
  }
  const devices = (['desktop', 'mobile', 'tablet'] as DeviceCategory[])
    .map((device) => {
      const visitors = deviceCounts.get(device) ?? 0;
      return {
        device,
        label: DEVICE_LABELS[device],
        visitors,
        sharePercent: totalRangeVisitors > 0 ? Math.round((visitors / totalRangeVisitors) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.visitors - a.visitors);

  // Country-level distribution (strictly from real CDN/proxy headers; never guessed)
  const countryRows = db
    .prepare(`
      SELECT country_code, COUNT(*) as cnt
      FROM visitor_sessions
      WHERE ist_date_key >= ? AND ist_date_key <= ?
        AND country_code IS NOT NULL AND TRIM(country_code) != ''
      GROUP BY country_code
      ORDER BY cnt DESC
      LIMIT 12
    `)
    .all(range.startDate, range.endDate) as Array<{ country_code: string; cnt: number }>;

  const totalCountryMapped = countryRows.reduce((sum, r) => sum + Number(r.cnt ?? 0), 0);
  const countries = countryRows.map((c) => {
    const visitors = Number(c.cnt ?? 0);
    return {
      countryCode: c.country_code,
      countryName: getCountryDisplayName(c.country_code),
      visitors,
      sharePercent: totalCountryMapped > 0 ? Math.round((visitors / totalCountryMapped) * 1000) / 10 : 0,
    };
  });

  const geoConfigured = countries.length > 0;

  return {
    range: {
      preset: range.preset,
      startDate: range.startDate,
      endDate: range.endDate,
      timezone: 'Asia/Kolkata (IST)',
    },
    kpis: {
      activeVisitorsNow,
      totalVisitors: Number(allTimeSess?.total_visitors ?? 0),
      uniqueVisitors: Number(allTimeSess?.unique_visitors ?? 0),
      visitorsToday: Number(todayRow?.cnt ?? 0),
      visitorsLast7d: Number(last7Row?.cnt ?? 0),
      visitorsLast30d: Number(last30Row?.cnt ?? 0),
      totalPageViews: Number(allTimePv?.total_pv ?? 0),
      avgSessionDurationSeconds: Math.round(Number(allTimeSess?.avg_duration ?? 0)),
      rangeVisitors: totalRangeVisitors,
      rangeUniqueVisitors: Number(rangeSess?.range_unique ?? 0),
      rangePageViews: Number(rangePvRow?.cnt ?? 0),
      rangeAvgSessionDurationSeconds: Math.round(Number(rangeSess?.range_avg_duration ?? 0)),
    },
    dailySeries,
    weeklySeries,
    monthlySeries,
    trafficSources,
    topPages,
    devices,
    countries,
    geoConfigured,
    dataPolicy: {
      activeWindowMinutes: ACTIVE_VISITOR_WINDOW_MS / 60_000,
      excludesBots: true,
      excludesOwnerTraffic: true,
      storesPersonalIdentity: false,
      geoSource: geoConfigured ? 'cdn_header' : 'unavailable',
    },
    generatedAt: new Date(nowMs).toISOString(),
  };
}
