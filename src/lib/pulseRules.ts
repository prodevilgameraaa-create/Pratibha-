import type {
  PulseAudience,
  PulseCategory,
  PulseChannel,
  PulseFrequency,
  PulsePreferences,
} from '../types/pratibha.ts';

export const DEFAULT_PULSE_TIMEZONE = 'Asia/Kolkata';
export const DEFAULT_QUIET_START = '22:00';
export const DEFAULT_QUIET_END = '07:00';

export const INACTIVITY_TIERS_DAYS = [2, 5, 7] as const;
export type InactivityTier = (typeof INACTIVITY_TIERS_DAYS)[number];

const MS_PER_HOUR = 3600 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export const ALLOWED_PULSE_CATEGORIES: readonly PulseCategory[] = [
  'reminder',
  'learning',
  'achievement',
  'project',
  'subscription',
  'challenge',
  'announcement',
];

export const ALLOWED_PULSE_FREQUENCIES: readonly PulseFrequency[] = ['smart', 'daily', 'weekly'];

export const ALLOWED_PULSE_AUDIENCES: readonly PulseAudience[] = [
  'all',
  'pro',
  'free',
  'inactive_2d',
  'inactive_5d',
  'inactive_7d',
];

export const COMMON_TIMEZONES: readonly string[] = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

export function isValidTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== 'string' || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isValidHourMinute(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function parseHourMinute(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Only permit relative in-app paths starting with a single "/" (blocks javascript:, //evil, http(s):).
 */
export function isSafeInAppTargetUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (trimmed.length > 200) return null;
  // Block backslashes or control characters
  if (/[\\\r\n\t\0]/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Returns the local hour/minute and YYYY-MM-DD key inside the specified IANA timezone.
 */
export function getLocalClockInTimeZone(
  isoOrDate: string | Date,
  timezone: string,
): { minutesOfDay: number; dateKey: string } {
  const safeTz = isValidTimeZone(timezone) ? timezone : DEFAULT_PULSE_TIMEZONE;
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  const hour = Number(map.hour ?? 0) % 24;
  const minute = Number(map.minute ?? 0);
  return {
    minutesOfDay: hour * 60 + minute,
    dateKey: `${map.year}-${map.month}-${map.day}`,
  };
}

/**
 * Determines whether the given timestamp falls inside the user's quiet hours in their local timezone.
 * Correctly handles overnight windows such as 22:00 -> 07:00.
 */
export function isWithinQuietHours(
  nowIso: string | Date,
  timezone: string,
  quietHoursEnabled: boolean,
  quietStart: string,
  quietEnd: string,
): boolean {
  if (!quietHoursEnabled) return false;
  if (!isValidHourMinute(quietStart) || !isValidHourMinute(quietEnd)) return false;
  const startMin = parseHourMinute(quietStart);
  const endMin = parseHourMinute(quietEnd);
  if (startMin === endMin) return false;

  const { minutesOfDay } = getLocalClockInTimeZone(nowIso, timezone);
  if (startMin < endMin) {
    return minutesOfDay >= startMin && minutesOfDay < endMin;
  }
  // Overnight window (e.g., 22:00 -> 07:00)
  return minutesOfDay >= startMin || minutesOfDay < endMin;
}

/**
 * Evaluates which inactivity reminder tier (2, 5, or 7 days) applies right now.
 * Returns null if the user has been active within the past 48 hours or timestamp is invalid.
 */
export function evaluateInactivityTier(
  lastMeaningfulActivityIso: string | null | undefined,
  nowIso: string = new Date().toISOString(),
): InactivityTier | null {
  if (!lastMeaningfulActivityIso) return null;
  const lastMs = Date.parse(lastMeaningfulActivityIso);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(lastMs) || !Number.isFinite(nowMs)) return null;
  const elapsedMs = nowMs - lastMs;
  if (elapsedMs < 2 * MS_PER_DAY) return null;
  if (elapsedMs >= 7 * MS_PER_DAY) return 7;
  if (elapsedMs >= 5 * MS_PER_DAY) return 5;
  return 2;
}

export function getInactiveDays(
  lastMeaningfulActivityIso: string | null | undefined,
  nowIso: string = new Date().toISOString(),
): number {
  if (!lastMeaningfulActivityIso) return 0;
  const lastMs = Date.parse(lastMeaningfulActivityIso);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(lastMs) || !Number.isFinite(nowMs) || nowMs <= lastMs) return 0;
  return Math.floor((nowMs - lastMs) / MS_PER_DAY);
}

/**
 * Enforces anti-spam frequency caps:
 * - Maximum 1 inactivity reminder per 24 hours regardless of frequency setting.
 * - 'weekly' frequency waits 7 days between inactivity reminders.
 * - 'smart' / 'daily' allow at most 1 per 24 hours (with tier deduplication per inactivity cycle).
 */
export function isBlockedByReminderFrequency(params: {
  frequency: PulseFrequency;
  lastReminderSentAtIso: string | null | undefined;
  nowIso: string;
}): boolean {
  if (!params.lastReminderSentAtIso) return false;
  const lastMs = Date.parse(params.lastReminderSentAtIso);
  const nowMs = Date.parse(params.nowIso);
  if (!Number.isFinite(lastMs) || !Number.isFinite(nowMs)) return false;
  const elapsed = nowMs - lastMs;
  if (elapsed < MS_PER_DAY) return true; // Hard anti-spam cap: max 1 inactivity reminder/day
  if (params.frequency === 'weekly' && elapsed < 7 * MS_PER_DAY) return true;
  return false;
}

export interface ChannelDecision {
  allow: boolean;
  reason?:
    | 'CHANNEL_DISABLED'
    | 'CATEGORY_DISABLED'
    | 'EMAIL_UNSUBSCRIBED'
    | 'QUIET_HOURS';
}

/**
 * Determines whether a notification may be delivered on a specific channel under user preferences & quiet hours.
 * Verified transactional subscription events always show in-app when inAppEnabled (or even critical status)
 * and bypass promotional opt-out.
 */
export function evaluateChannelDelivery(params: {
  prefs: Pick<
    PulsePreferences,
    | 'remindersEnabled'
    | 'inAppEnabled'
    | 'pushEnabled'
    | 'emailEnabled'
    | 'learningEnabled'
    | 'achievementEnabled'
    | 'promotionalEnabled'
    | 'subscriptionEnabled'
    | 'quietHoursEnabled'
    | 'quietStart'
    | 'quietEnd'
    | 'timezone'
    | 'unsubscribedEmail'
  >;
  category: PulseCategory;
  channel: PulseChannel;
  nowIso: string;
  isCriticalTransactional?: boolean;
}): ChannelDecision {
  const { prefs, category, channel, nowIso, isCriticalTransactional } = params;

  // Channel-level opt-in checks
  if (channel === 'in_app' && !prefs.inAppEnabled && !isCriticalTransactional) {
    return { allow: false, reason: 'CHANNEL_DISABLED' };
  }
  if (channel === 'push' && !prefs.pushEnabled) {
    return { allow: false, reason: 'CHANNEL_DISABLED' };
  }
  if (channel === 'email') {
    if (prefs.unsubscribedEmail && !isCriticalTransactional) {
      return { allow: false, reason: 'EMAIL_UNSUBSCRIBED' };
    }
    if (!prefs.emailEnabled && !isCriticalTransactional) {
      return { allow: false, reason: 'CHANNEL_DISABLED' };
    }
  }

  // Category-level opt-in checks
  if (category === 'reminder' && !prefs.remindersEnabled) {
    return { allow: false, reason: 'CATEGORY_DISABLED' };
  }
  if ((category === 'learning' || category === 'project' || category === 'challenge') && !prefs.learningEnabled) {
    return { allow: false, reason: 'CATEGORY_DISABLED' };
  }
  if (category === 'achievement' && !prefs.achievementEnabled) {
    return { allow: false, reason: 'CATEGORY_DISABLED' };
  }
  if (category === 'announcement' && !prefs.promotionalEnabled) {
    return { allow: false, reason: 'CATEGORY_DISABLED' };
  }
  if (category === 'subscription' && !prefs.subscriptionEnabled && !isCriticalTransactional) {
    return { allow: false, reason: 'CATEGORY_DISABLED' };
  }

  // Quiet hours apply to push & email for non-critical messages
  if (channel !== 'in_app' && !isCriticalTransactional) {
    if (
      isWithinQuietHours(
        nowIso,
        prefs.timezone,
        prefs.quietHoursEnabled,
        prefs.quietStart,
        prefs.quietEnd,
      )
    ) {
      return { allow: false, reason: 'QUIET_HOURS' };
    }
  }

  return { allow: true };
}

/**
 * Generates calm, helpful, non-guilt inactivity reminder copy strictly grounded in real user data.
 */
export function buildInactivityReminderCopy(params: {
  tier: InactivityTier;
  displayName?: string | null;
  unfinishedMissionTitle?: string | null;
  activeSkillTitle?: string | null;
  incompleteProjectTitle?: string | null;
}): { title: string; body: string; targetUrl: string } {
  const firstName = (params.displayName || '').trim().split(/\s+/)[0];
  const greeting = firstName ? `${firstName}, ` : '';

  if (params.tier === 2) {
    const skillNote = params.activeSkillTitle
      ? `your ${params.activeSkillTitle} path`
      : 'your learning workspace';
    return {
      title: 'Pick up where you left off',
      body: `${greeting}whenever you have a few calm minutes today, ${skillNote} is ready for your next step.`,
      targetUrl: params.unfinishedMissionTitle ? '/missions' : '/dashboard',
    };
  }

  if (params.tier === 5) {
    if (params.unfinishedMissionTitle) {
      return {
        title: `Unfinished mission: ${params.unfinishedMissionTitle}`,
        body: `${greeting}your draft for "${params.unfinishedMissionTitle}" is safely saved. Continue at your own pace when you're ready.`,
        targetUrl: '/missions',
      };
    }
    return {
      title: 'Your next mission is waiting',
      body: `${greeting}your saved progress is intact. Take one small step on ${params.activeSkillTitle || 'your active skill path'} whenever it suits you.`,
      targetUrl: '/missions',
    };
  }

  // Tier 7
  const focusItem = params.incompleteProjectTitle
    ? `your project "${params.incompleteProjectTitle}"`
    : params.activeSkillTitle
      ? `your ${params.activeSkillTitle} path`
      : 'your PRATIBHA workspace';
  return {
    title: 'We kept your workspace ready',
    body: `${greeting}all of your progress is saved in ${focusItem}. Come back anytime to explore the next lesson or build something practical.`,
    targetUrl: params.incompleteProjectTitle ? '/prooffolio' : '/dashboard',
  };
}

export function validatePulsePreferencesInput(raw: Record<string, unknown>): {
  ok: true;
  value: Partial<
    Pick<
      PulsePreferences,
      | 'remindersEnabled'
      | 'reminderFrequency'
      | 'inAppEnabled'
      | 'pushEnabled'
      | 'emailEnabled'
      | 'learningEnabled'
      | 'achievementEnabled'
      | 'promotionalEnabled'
      | 'subscriptionEnabled'
      | 'quietHoursEnabled'
      | 'quietStart'
      | 'quietEnd'
      | 'timezone'
      | 'unsubscribedEmail'
    >
  >;
} | { ok: false; error: string } {
  const out: Record<string, unknown> = {};
  const boolFields = [
    'remindersEnabled',
    'inAppEnabled',
    'pushEnabled',
    'emailEnabled',
    'learningEnabled',
    'achievementEnabled',
    'promotionalEnabled',
    'subscriptionEnabled',
    'quietHoursEnabled',
    'unsubscribedEmail',
  ] as const;

  for (const field of boolFields) {
    if (field in raw && raw[field] !== undefined) {
      if (typeof raw[field] !== 'boolean') {
        return { ok: false, error: `Field "${field}" must be a boolean.` };
      }
      out[field] = raw[field];
    }
  }

  if (raw.reminderFrequency !== undefined) {
    if (
      typeof raw.reminderFrequency !== 'string' ||
      !ALLOWED_PULSE_FREQUENCIES.includes(raw.reminderFrequency as PulseFrequency)
    ) {
      return { ok: false, error: 'Invalid reminder frequency. Choose smart, daily, or weekly.' };
    }
    out.reminderFrequency = raw.reminderFrequency;
  }

  if (raw.quietStart !== undefined) {
    if (typeof raw.quietStart !== 'string' || !isValidHourMinute(raw.quietStart)) {
      return { ok: false, error: 'Quiet hours start must be in HH:MM (24-hour) format.' };
    }
    out.quietStart = raw.quietStart;
  }

  if (raw.quietEnd !== undefined) {
    if (typeof raw.quietEnd !== 'string' || !isValidHourMinute(raw.quietEnd)) {
      return { ok: false, error: 'Quiet hours end must be in HH:MM (24-hour) format.' };
    }
    out.quietEnd = raw.quietEnd;
  }

  if (raw.timezone !== undefined) {
    if (typeof raw.timezone !== 'string' || !isValidTimeZone(raw.timezone)) {
      return { ok: false, error: 'Please select a valid IANA time zone.' };
    }
    out.timezone = raw.timezone;
  }

  return { ok: true, value: out as ReturnType<typeof validatePulsePreferencesInput> extends { ok: true; value: infer V } ? V : never };
}

export function validateAnnouncementInput(raw: Record<string, unknown>):
  | {
      ok: true;
      value: {
        title: string;
        body: string;
        category: PulseCategory;
        targetUrl: string | null;
        audience: PulseAudience;
        sendPush: boolean;
        sendEmail: boolean;
      };
    }
  | { ok: false; error: string } {
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const body = typeof raw.body === 'string' ? raw.body.trim() : '';
  if (title.length < 3 || title.length > 90) {
    return { ok: false, error: 'Announcement title must be between 3 and 90 characters.' };
  }
  if (body.length < 8 || body.length > 500) {
    return { ok: false, error: 'Announcement message must be between 8 and 500 characters.' };
  }

  const categoryRaw = typeof raw.category === 'string' ? raw.category.trim() : 'announcement';
  const allowedAnnouncementCats: PulseCategory[] = ['announcement', 'challenge', 'learning'];
  if (!allowedAnnouncementCats.includes(categoryRaw as PulseCategory)) {
    return { ok: false, error: 'Category must be announcement, challenge, or learning.' };
  }

  const audienceRaw = typeof raw.audience === 'string' ? raw.audience.trim() : 'all';
  if (!ALLOWED_PULSE_AUDIENCES.includes(audienceRaw as PulseAudience)) {
    return { ok: false, error: 'Invalid target audience.' };
  }

  const rawUrl = raw.targetUrl;
  let targetUrl: string | null = null;
  if (typeof rawUrl === 'string' && rawUrl.trim().length > 0) {
    targetUrl = isSafeInAppTargetUrl(rawUrl);
    if (!targetUrl) {
      return { ok: false, error: 'Target link must be a valid relative app path starting with "/".' };
    }
  }

  return {
    ok: true,
    value: {
      title,
      body,
      category: categoryRaw as PulseCategory,
      targetUrl,
      audience: audienceRaw as PulseAudience,
      sendPush: raw.sendPush === true,
      sendEmail: raw.sendEmail === true,
    },
  };
}

export function computeRatePercent(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return 0;
  return Math.round((Math.max(0, numerator) / denominator) * 1000) / 10;
}

export function maskRecipientKey(recipientKey: string): string {
  if (recipientKey.length <= 10) return `${recipientKey.slice(0, 4)}***`;
  return `${recipientKey.slice(0, 8)}…${recipientKey.slice(-4)}`;
}
