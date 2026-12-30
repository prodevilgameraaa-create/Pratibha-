export type SubscriptionBadgeStatus = 'ACTIVE' | 'EXPIRED' | 'PENDING' | 'FREE';

export interface CountdownBreakdown {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
  formatted: string;
  compact: string;
}

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/**
 * Computes the offset between authoritative server clock and local browser clock.
 * Positive offset means server is ahead of the client clock.
 */
export function computeServerClockOffsetMs(
  serverTimeIso: string | null | undefined,
  clientNowMs: number = Date.now(),
): number {
  if (!serverTimeIso) return 0;
  const serverMs = Date.parse(serverTimeIso);
  if (!Number.isFinite(serverMs)) return 0;
  return serverMs - clientNowMs;
}

/**
 * Computes authoritative current epoch ms using a previously captured server offset.
 * Note: Callers that need tampering resistance against mid-session device clock changes
 * should pass `anchorServerMs` and `anchorPerfMs` (monotonic `performance.now()`).
 */
export function getEffectiveServerNowMs(params: {
  serverTimeMs?: number | null;
  anchorPerfMs?: number | null;
  currentPerfMs?: number | null;
  clockOffsetMs?: number;
  clientNowMs?: number;
}): number {
  if (
    typeof params.serverTimeMs === 'number' &&
    Number.isFinite(params.serverTimeMs) &&
    typeof params.anchorPerfMs === 'number' &&
    Number.isFinite(params.anchorPerfMs) &&
    typeof params.currentPerfMs === 'number' &&
    Number.isFinite(params.currentPerfMs) &&
    params.currentPerfMs >= params.anchorPerfMs
  ) {
    return params.serverTimeMs + (params.currentPerfMs - params.anchorPerfMs);
  }
  const clientNow = params.clientNowMs ?? Date.now();
  return clientNow + (params.clockOffsetMs ?? 0);
}

/**
 * Breaks down remaining subscription time into Days, Hours, Minutes, Seconds.
 * Never returns negative values; clamps at exact zero when expired.
 */
export function computeRemainingBreakdown(
  periodEndIso: string | null | undefined,
  serverNowMs: number = Date.now(),
): CountdownBreakdown {
  if (!periodEndIso) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      expired: true,
      formatted: '00 DAYS : 00 HOURS : 00 MINUTES : 00 SECONDS',
      compact: '0d 00h 00m 00s',
    };
  }
  const endMs = Date.parse(periodEndIso);
  if (!Number.isFinite(endMs)) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      expired: true,
      formatted: '00 DAYS : 00 HOURS : 00 MINUTES : 00 SECONDS',
      compact: '0d 00h 00m 00s',
    };
  }

  const rawRemaining = endMs - serverNowMs;
  if (rawRemaining <= 0) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      expired: true,
      formatted: '00 DAYS : 00 HOURS : 00 MINUTES : 00 SECONDS',
      compact: '0d 00h 00m 00s',
    };
  }

  // Round up partial remaining second so the clock visibly counts 3 → 2 → 1 → 00
  const totalSeconds = Math.ceil(rawRemaining / MS_PER_SECOND);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs: rawRemaining,
    days,
    hours,
    minutes,
    seconds,
    expired: false,
    formatted: `${days} ${days === 1 ? 'DAY' : 'DAYS'} : ${pad2(hours)} HOURS : ${pad2(minutes)} MINUTES : ${pad2(seconds)} SECONDS`,
    compact: `${days}d ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`,
  };
}

export function isPendingSubscriptionStatus(
  status: string | null | undefined,
  hasPendingProof?: boolean,
): boolean {
  return status === 'pending_checkout' || Boolean(hasPendingProof);
}

/**
 * Computes normalized owner/display badge status strictly from authoritative server time.
 * Never reports ACTIVE once `currentPeriodEnd <= serverNowMs`.
 */
export function getNormalizedSubscriptionBadgeStatus(
  sub: {
    plan?: string | null;
    status?: string | null;
    hasProAccess?: boolean;
    isLiveSubscription?: boolean;
    mode?: string | null;
    currentPeriodEnd?: string | null;
    pendingUpiProof?: { status?: string | null } | null;
  },
  serverNowMs: number = Date.now(),
): SubscriptionBadgeStatus {
  const endMs = sub.currentPeriodEnd ? Date.parse(sub.currentPeriodEnd) : NaN;
  const hasFutureEnd = Number.isFinite(endMs) && endMs > serverNowMs;
  const isLivePro =
    sub.plan === 'pro' &&
    Boolean(sub.isLiveSubscription ?? true) &&
    (sub.mode ?? 'live') === 'live' &&
    (sub.status === 'active' || sub.status === 'cancelled');

  if (isLivePro && hasFutureEnd && sub.hasProAccess !== false) {
    return 'ACTIVE';
  }
  if (sub.status === 'expired' || (Number.isFinite(endMs) && endMs <= serverNowMs && sub.status !== 'pending_checkout')) {
    return 'EXPIRED';
  }
  if (isPendingSubscriptionStatus(sub.status, sub.pendingUpiProof?.status === 'pending')) {
    return 'PENDING';
  }
  return 'FREE';
}

export function formatSubscriptionPlanLabel(
  billingCycle: 'monthly' | 'annual' | null | undefined,
  isActive: boolean,
): string {
  if (!isActive) {
    if (billingCycle === 'annual') return 'Annual PRO (365d)';
    if (billingCycle === 'monthly') return 'Monthly PRO (30d)';
    return 'Free Plan';
  }
  return billingCycle === 'annual' ? 'Annual PRO (365d)' : 'Monthly PRO (30d)';
}

export function formatExactUtcOrIstTimestamp(iso: string | null | undefined): string {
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
    second: '2-digit',
    hour12: true,
  })} IST`;
}

export function getCycleProgressPercent(
  periodStartIso: string | null | undefined,
  periodEndIso: string | null | undefined,
  serverNowMs: number = Date.now(),
): number {
  if (!periodStartIso || !periodEndIso) return 0;
  const startMs = Date.parse(periodStartIso);
  const endMs = Date.parse(periodEndIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return 0;
  const pct = ((endMs - serverNowMs) / (endMs - startMs)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct * 10) / 10));
}
