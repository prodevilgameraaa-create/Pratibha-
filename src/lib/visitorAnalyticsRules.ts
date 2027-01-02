export type TrafficSource = 'google' | 'direct' | 'referral' | 'social';
export type DeviceCategory = 'desktop' | 'mobile' | 'tablet';
export type VisitorRangePreset = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';

export const ACTIVE_VISITOR_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_SESSION_GAP_SECONDS = 30 * 60; // Cap single heartbeat gap at 30 minutes
export const MAX_SESSION_DURATION_SECONDS = 6 * 60 * 60; // Cap single session duration at 6 hours
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const BOT_UA_PATTERN =
  /(googlebot|bingbot|yandexbot|duckduckbot|baiduspider|applebot|claudebot|gptbot|bytespider|dotbot|mj12bot|ahrefsbot|semrushbot|discordbot|telegrambot|twitterbot|linkedinbot|facebot|facebookexternalhit|mediapartners|uptimerobot|\bbot\b|crawler|spider|slurp|pinterest|curl\/|wget\/|python-requests|python-urllib|httpx\/|axios\/|got\/|go-http-client|java\/|perl\/|php\/|pingdom|statuscake|lighthouse|gtmetrix|pagespeed|bingpreview)/i;

const REAL_BROWSER_ENGINE_PATTERN = /(mozilla\/5\.0.*applewebkit|chrome\/|safari\/|firefox\/)/i;

const SOCIAL_HOST_PATTERNS = [
  'instagram.com',
  'l.instagram.com',
  'facebook.com',
  'm.facebook.com',
  'l.facebook.com',
  'fb.com',
  'fb.me',
  'twitter.com',
  'x.com',
  't.co',
  'linkedin.com',
  'lnkd.in',
  'youtube.com',
  'youtu.be',
  'm.youtube.com',
  'reddit.com',
  'old.reddit.com',
  'pinterest.com',
  'pin.it',
  'threads.net',
  'snapchat.com',
  'tiktok.com',
  'vm.tiktok.com',
  'whatsapp.com',
  'wa.me',
  't.me',
  'telegram.org',
  'discord.com',
];

export function toAnalyticsIstDateKey(ms: number = Date.now()): string {
  const ist = new Date(ms + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidDateKey(value: string | null | undefined): value is string {
  if (!value || typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d) + deltaDays * MS_PER_DAY;
  const dt = new Date(utcMs);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate(),
  ).padStart(2, '0')}`;
}

export function enumerateDateKeys(startDate: string, endDate: string, maxDays = 180): string[] {
  if (!isValidDateKey(startDate) || !isValidDateKey(endDate) || startDate > endDate) {
    return [];
  }
  const out: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate && out.length < maxDays) {
    out.push(cursor);
    cursor = shiftDateKey(cursor, 1);
  }
  return out;
}

export function formatShortDateLabel(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });
}

export function resolveVisitorDateRange(params: {
  preset?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  nowMs?: number;
}): {
  preset: VisitorRangePreset;
  startDate: string;
  endDate: string;
  days: string[];
} {
  const todayKey = toAnalyticsIstDateKey(params.nowMs ?? Date.now());
  const rawPreset = typeof params.preset === 'string' ? params.preset.toLowerCase().trim() : '30d';

  if (rawPreset === 'today') {
    return {
      preset: 'today',
      startDate: todayKey,
      endDate: todayKey,
      days: [todayKey],
    };
  }
  if (rawPreset === 'yesterday') {
    const yKey = shiftDateKey(todayKey, -1);
    return {
      preset: 'yesterday',
      startDate: yKey,
      endDate: yKey,
      days: [yKey],
    };
  }
  if (rawPreset === '7d') {
    const start = shiftDateKey(todayKey, -6);
    return { preset: '7d', startDate: start, endDate: todayKey, days: enumerateDateKeys(start, todayKey) };
  }
  if (rawPreset === '90d') {
    const start = shiftDateKey(todayKey, -89);
    return { preset: '90d', startDate: start, endDate: todayKey, days: enumerateDateKeys(start, todayKey) };
  }
  if (rawPreset === 'custom') {
    const rawStart = typeof params.startDate === 'string' ? params.startDate.trim() : '';
    const rawEnd = typeof params.endDate === 'string' ? params.endDate.trim() : '';
    if (isValidDateKey(rawStart) && isValidDateKey(rawEnd)) {
      const [s, e] = rawStart <= rawEnd ? [rawStart, rawEnd] : [rawEnd, rawStart];
      const clampedStart =
        enumerateDateKeys(s, e, 366).length > 180 ? shiftDateKey(e, -179) : s;
      return {
        preset: 'custom',
        startDate: clampedStart,
        endDate: e,
        days: enumerateDateKeys(clampedStart, e, 180),
      };
    }
  }

  const start30 = shiftDateKey(todayKey, -29);
  return {
    preset: '30d',
    startDate: start30,
    endDate: todayKey,
    days: enumerateDateKeys(start30, todayKey),
  };
}

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent || typeof userAgent !== 'string') return false;
  if (BOT_UA_PATTERN.test(userAgent)) return true;
  if (/whatsapp/i.test(userAgent) && !REAL_BROWSER_ENGINE_PATTERN.test(userAgent)) {
    return true;
  }
  return false;
}

export function extractReferrerHost(referrer: string | null | undefined): string | null {
  if (!referrer || typeof referrer !== 'string') return null;
  const trimmed = referrer.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return host ? host.slice(0, 120) : null;
  } catch {
    return null;
  }
}

export function classifyTrafficSource(
  referrer: string | null | undefined,
  currentHost?: string | null,
): TrafficSource {
  const refHost = extractReferrerHost(referrer);
  if (!refHost) return 'direct';

  if (currentHost) {
    const cleanCurrent = currentHost.split(':')[0].toLowerCase().replace(/^www\./, '');
    if (cleanCurrent && (refHost === cleanCurrent || refHost.endsWith(`.${cleanCurrent}`))) {
      return 'direct';
    }
  }

  if (
    refHost === 'google.com' ||
    refHost.startsWith('google.') ||
    refHost.includes('.google.')
  ) {
    return 'google';
  }

  if (
    SOCIAL_HOST_PATTERNS.some((domain) => refHost === domain || refHost.endsWith(`.${domain}`))
  ) {
    return 'social';
  }

  return 'referral';
}

export function classifyDeviceCategory(
  userAgent: string | null | undefined,
  viewportWidth?: unknown,
): DeviceCategory {
  const ua = typeof userAgent === 'string' ? userAgent.toLowerCase() : '';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet';
  }
  if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    return 'mobile';
  }
  const vw = typeof viewportWidth === 'number' ? viewportWidth : Number(viewportWidth);
  if (Number.isFinite(vw) && vw > 0) {
    if (vw < 640) return 'mobile';
    if (vw < 1024) return 'tablet';
  }
  return 'desktop';
}

export function normalizePagePath(rawPath: unknown): string {
  if (typeof rawPath !== 'string') return '/';
  let cleaned = rawPath.trim();
  if (!cleaned) return '/';
  // Strip origin if a full URL was sent
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      cleaned = new URL(cleaned).pathname;
    } catch {
      return '/';
    }
  }
  // Remove query string and hash to prevent storing tokens/emails/PII
  cleaned = cleaned.split('?')[0].split('#')[0];
  if (!cleaned.startsWith('/')) cleaned = `/${cleaned}`;
  cleaned = cleaned.replace(/\/{2,}/g, '/');
  if (cleaned.length > 1 && cleaned.endsWith('/')) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned.slice(0, 120) || '/';
}

export function shouldExcludeTrackedPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return lower === '/owner' || lower.startsWith('/owner/') || lower.startsWith('/api/');
}

export function sanitizeVisitorToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(trimmed)) return null;
  return trimmed;
}

export function sanitizeCountryCode(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return null;
  if (code === 'XX' || code === 'T1' || code === 'ZZ') return null;
  return code;
}

export function getCountryDisplayName(code: string): string {
  try {
    const formatter = new Intl.DisplayNames(['en'], { type: 'region' });
    return formatter.of(code) || code;
  } catch {
    return code;
  }
}

export function isSessionCurrentlyActive(
  lastSeenAtIso: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!lastSeenAtIso) return false;
  const seenMs = Date.parse(lastSeenAtIso);
  if (!Number.isFinite(seenMs)) return false;
  return seenMs <= nowMs + 60_000 && nowMs - seenMs <= ACTIVE_VISITOR_WINDOW_MS;
}

export function computeUpdatedSessionDuration(params: {
  previousDurationSeconds: number;
  previousLastSeenMs: number;
  nowMs: number;
}): number {
  const deltaSec = Math.max(0, Math.floor((params.nowMs - params.previousLastSeenMs) / 1000));
  const boundedDelta = Math.min(deltaSec, MAX_SESSION_GAP_SECONDS);
  return Math.min(MAX_SESSION_DURATION_SECONDS, Math.max(0, params.previousDurationSeconds) + boundedDelta);
}

export function formatSessionDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  const total = Math.round(seconds);
  if (total < 60) return `${total}s`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export interface DailyVisitorPoint {
  date: string;
  label: string;
  visitors: number;
  uniqueVisitors: number;
  pageViews: number;
}

export interface TrendBucketPoint {
  bucket: string;
  label: string;
  visitors: number;
  uniqueVisitors: number;
  pageViews: number;
}

function getIsoWeekStartKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return shiftDateKey(dateKey, diffToMonday);
}

export function aggregateWeeklyVisitorTrends(daily: DailyVisitorPoint[]): TrendBucketPoint[] {
  const map = new Map<string, TrendBucketPoint>();
  for (const pt of daily) {
    const wk = getIsoWeekStartKey(pt.date);
    const existing = map.get(wk);
    if (existing) {
      existing.visitors += pt.visitors;
      existing.uniqueVisitors += pt.uniqueVisitors;
      existing.pageViews += pt.pageViews;
    } else {
      map.set(wk, {
        bucket: wk,
        label: `Wk ${formatShortDateLabel(wk)}`,
        visitors: pt.visitors,
        uniqueVisitors: pt.uniqueVisitors,
        pageViews: pt.pageViews,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.bucket.localeCompare(b.bucket));
}

export function aggregateMonthlyVisitorTrends(daily: DailyVisitorPoint[]): TrendBucketPoint[] {
  const map = new Map<string, TrendBucketPoint>();
  for (const pt of daily) {
    const monthKey = pt.date.slice(0, 7); // YYYY-MM
    const [y, m] = monthKey.split('-').map(Number);
    const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', {
      timeZone: 'UTC',
      month: 'short',
      year: '2-digit',
    });
    const existing = map.get(monthKey);
    if (existing) {
      existing.visitors += pt.visitors;
      existing.uniqueVisitors += pt.uniqueVisitors;
      existing.pageViews += pt.pageViews;
    } else {
      map.set(monthKey, {
        bucket: monthKey,
        label,
        visitors: pt.visitors,
        uniqueVisitors: pt.uniqueVisitors,
        pageViews: pt.pageViews,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.bucket.localeCompare(b.bucket));
}

export function computeCouponRemainingUses(
  maxTotalUses: number | null | undefined,
  totalUses: number,
): number | null {
  if (typeof maxTotalUses !== 'number' || maxTotalUses <= 0) return null;
  return Math.max(0, maxTotalUses - Math.max(0, totalUses));
}

export type CouponFilterStatus = 'all' | 'active' | 'upcoming' | 'expired' | 'disabled' | 'exhausted';

export function deriveCouponLifecycleKey(
  coupon: {
    enabled: boolean;
    startsAt: string | null;
    endsAt: string | null;
    maxTotalUses: number | null;
    totalUses: number;
  },
  nowMs: number = Date.now(),
): Exclude<CouponFilterStatus, 'all'> {
  if (!coupon.enabled) return 'disabled';
  if (coupon.startsAt) {
    const startMs = Date.parse(coupon.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return 'upcoming';
  }
  if (coupon.endsAt) {
    const endMs = Date.parse(coupon.endsAt);
    if (Number.isFinite(endMs) && nowMs > endMs) return 'expired';
  }
  if (
    typeof coupon.maxTotalUses === 'number' &&
    coupon.maxTotalUses > 0 &&
    coupon.totalUses >= coupon.maxTotalUses
  ) {
    return 'exhausted';
  }
  return 'active';
}
