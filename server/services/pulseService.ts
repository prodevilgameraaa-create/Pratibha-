import crypto from 'node:crypto';
import {
  buildInactivityReminderCopy,
  computeRatePercent,
  DEFAULT_PULSE_TIMEZONE,
  DEFAULT_QUIET_END,
  DEFAULT_QUIET_START,
  evaluateChannelDelivery,
  evaluateInactivityTier,
  getInactiveDays,
  isBlockedByReminderFrequency,
  isSafeInAppTargetUrl,
  maskRecipientKey,
  validateAnnouncementInput,
  validatePulsePreferencesInput,
} from '../../src/lib/pulseRules.ts';
import type {
  PulseAudience,
  PulseCampaignRecord,
  PulseCategory,
  PulseChannel,
  PulseChannelReadiness,
  PulseDeliveryLogRecord,
  PulseDeliveryStatus,
  PulseFrequency,
  PulseNotification,
  PulseOwnerOverviewData,
  PulsePreferences,
} from '../../src/types/pratibha.ts';
import { getDb } from './db.ts';
import { isSmtpConfigured, sendTransactionalEmail } from './emailService.ts';
import { getWebPushConfig, isWebPushConfigured, sendWebPushNotification } from './webPushService.ts';

export interface PulseRecipientContext {
  recipientKey: string;
  userId?: string | null;
  subscriberId?: string | null;
  email?: string | null;
}

interface PulsePrefRow {
  recipient_key: string;
  user_id: string | null;
  subscriber_id: string | null;
  email: string | null;
  reminders_enabled: number;
  reminder_frequency: string;
  in_app_enabled: number;
  push_enabled: number;
  email_enabled: number;
  learning_enabled: number;
  achievement_enabled: number;
  promotional_enabled: number;
  subscription_enabled: number;
  quiet_hours_enabled: number;
  quiet_start: string;
  quiet_end: string;
  timezone: string;
  unsubscribed_email: number;
  last_meaningful_activity_at: string | null;
  updated_at: string;
}

interface PulseNotifRow {
  id: string;
  recipient_key: string;
  user_id: string | null;
  subscriber_id: string | null;
  category: string;
  title: string;
  body: string;
  target_url: string | null;
  dedupe_key: string;
  metadata_json: string | null;
  read_at: string | null;
  clicked_at: string | null;
  deleted_at: string | null;
  created_at: string;
}

interface PulseCampaignRow {
  id: string;
  title: string;
  body: string;
  category: string;
  target_url: string | null;
  audience: string;
  send_push: number;
  send_email: number;
  status: string;
  created_by: string;
  total_targeted: number;
  total_sent: number;
  total_failed: number;
  created_at: string;
}

let schedulerTimer: NodeJS.Timeout | null = null;
let schedulerBootTimer: NodeJS.Timeout | null = null;
let lastSchedulerRunAt: string | null = null;
let lastSchedulerSummary: {
  inactivitySent: number;
  inactivitySkipped: number;
  renewalSent: number;
} | null = null;
const SCHEDULER_INTERVAL_MINUTES = 60;

export function resolveRecipientKey(params: {
  userId?: string | null;
  subscriberId?: string | null;
}): string | null {
  if (params.userId && params.userId.trim()) return `user:${params.userId.trim()}`;
  if (params.subscriberId && params.subscriberId.trim()) return `sub:${params.subscriberId.trim()}`;
  return null;
}

function rowToPrefs(row: PulsePrefRow): PulsePreferences {
  return {
    remindersEnabled: row.reminders_enabled === 1,
    reminderFrequency: (row.reminder_frequency as PulseFrequency) || 'smart',
    inAppEnabled: row.in_app_enabled === 1,
    pushEnabled: row.push_enabled === 1,
    emailEnabled: row.email_enabled === 1,
    learningEnabled: row.learning_enabled === 1,
    achievementEnabled: row.achievement_enabled === 1,
    promotionalEnabled: row.promotional_enabled === 1,
    subscriptionEnabled: row.subscription_enabled === 1,
    quietHoursEnabled: row.quiet_hours_enabled === 1,
    quietStart: row.quiet_start || DEFAULT_QUIET_START,
    quietEnd: row.quiet_end || DEFAULT_QUIET_END,
    timezone: row.timezone || DEFAULT_PULSE_TIMEZONE,
    unsubscribedEmail: row.unsubscribed_email === 1,
    lastMeaningfulActivityAt: row.last_meaningful_activity_at ?? null,
    updatedAt: row.updated_at,
  };
}

function rowToNotification(row: PulseNotifRow): PulseNotification {
  let metadata: Record<string, unknown> | undefined;
  if (row.metadata_json) {
    try {
      const parsed = JSON.parse(row.metadata_json);
      if (parsed && typeof parsed === 'object') metadata = parsed as Record<string, unknown>;
    } catch {
      metadata = undefined;
    }
  }
  return {
    id: row.id,
    category: row.category as PulseCategory,
    title: row.title,
    body: row.body,
    targetUrl: row.target_url ?? null,
    readAt: row.read_at ?? null,
    clickedAt: row.clicked_at ?? null,
    createdAt: row.created_at,
    metadata,
  };
}

function rowToCampaign(row: PulseCampaignRow): PulseCampaignRecord {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: row.category as PulseCategory,
    targetUrl: row.target_url ?? null,
    audience: row.audience as PulseAudience,
    sendPush: row.send_push === 1,
    sendEmail: row.send_email === 1,
    status: row.status as PulseCampaignRecord['status'],
    createdBy: row.created_by,
    totalTargeted: row.total_targeted,
    totalSent: row.total_sent,
    totalFailed: row.total_failed,
    createdAt: row.created_at,
  };
}

export function getPulseChannelReadiness(): PulseChannelReadiness {
  const pushCfg = getWebPushConfig();
  const smtpReady = isSmtpConfigured();

  return {
    inApp: {
      configured: true,
      note: 'In-app notification centre and unread badge are active and stored in SQLite.',
    },
    push: {
      configured: pushCfg.configured,
      publicKey: pushCfg.publicKey,
      note: pushCfg.configured
        ? 'Browser Web Push is configured via VAPID keys. Users must grant browser permission.'
        : 'Not live yet — configure VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT on the server to enable browser push.',
    },
    email: {
      configured: smtpReady,
      note: smtpReady
        ? 'Transactional email delivery is configured via SMTP.'
        : 'Not live yet — configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM on the server to enable email notifications.',
    },
    scheduler: {
      running: schedulerTimer !== null,
      intervalMinutes: SCHEDULER_INTERVAL_MINUTES,
      lastRunAt: lastSchedulerRunAt,
      lastRunSummary: lastSchedulerSummary,
    },
  };
}

function getOrCreatePrefRow(recipient: PulseRecipientContext): PulsePrefRow {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM pulse_preferences WHERE recipient_key = ? LIMIT 1')
    .get(recipient.recipientKey) as unknown as PulsePrefRow | undefined;

  if (existing) {
    // Keep linked identifiers/email fresh when provided
    const nextUserId = recipient.userId ?? existing.user_id;
    const nextSubId = recipient.subscriberId ?? existing.subscriber_id;
    const nextEmail = recipient.email ?? existing.email;
    if (
      nextUserId !== existing.user_id ||
      nextSubId !== existing.subscriber_id ||
      nextEmail !== existing.email
    ) {
      db.prepare(
        `UPDATE pulse_preferences
         SET user_id = ?, subscriber_id = ?, email = ?
         WHERE recipient_key = ?`,
      ).run(nextUserId, nextSubId, nextEmail, recipient.recipientKey);
      return {
        ...existing,
        user_id: nextUserId,
        subscriber_id: nextSubId,
        email: nextEmail,
      };
    }
    return existing;
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO pulse_preferences (
      recipient_key, user_id, subscriber_id, email,
      reminders_enabled, reminder_frequency,
      in_app_enabled, push_enabled, email_enabled,
      learning_enabled, achievement_enabled, promotional_enabled, subscription_enabled,
      quiet_hours_enabled, quiet_start, quiet_end, timezone,
      unsubscribed_email, last_meaningful_activity_at, updated_at
    ) VALUES (?, ?, ?, ?, 1, 'smart', 1, 0, 0, 1, 1, 1, 1, 1, ?, ?, ?, 0, ?, ?)`,
  ).run(
    recipient.recipientKey,
    recipient.userId ?? null,
    recipient.subscriberId ?? null,
    recipient.email ?? null,
    DEFAULT_QUIET_START,
    DEFAULT_QUIET_END,
    DEFAULT_PULSE_TIMEZONE,
    now,
    now,
  );

  return db
    .prepare('SELECT * FROM pulse_preferences WHERE recipient_key = ? LIMIT 1')
    .get(recipient.recipientKey) as unknown as PulsePrefRow;
}

export function getPulsePreferences(recipient: PulseRecipientContext): PulsePreferences {
  return rowToPrefs(getOrCreatePrefRow(recipient));
}

export function updatePulsePreferences(
  recipient: PulseRecipientContext,
  rawInput: Record<string, unknown>,
): { ok: true; preferences: PulsePreferences } | { ok: false; error: string } {
  const checked = validatePulsePreferencesInput(rawInput);
  if (!checked.ok) return checked;

  const existing = getOrCreatePrefRow(recipient);
  const v = checked.value;
  const now = new Date().toISOString();

  // If user re-enables emailEnabled explicitly, also allow clearing unsubscribedEmail only if explicitly sent
  const unsubscribedEmail =
    v.unsubscribedEmail !== undefined ? (v.unsubscribedEmail ? 1 : 0) : existing.unsubscribed_email;

  getDb()
    .prepare(
      `UPDATE pulse_preferences SET
        reminders_enabled = ?,
        reminder_frequency = ?,
        in_app_enabled = ?,
        push_enabled = ?,
        email_enabled = ?,
        learning_enabled = ?,
        achievement_enabled = ?,
        promotional_enabled = ?,
        subscription_enabled = ?,
        quiet_hours_enabled = ?,
        quiet_start = ?,
        quiet_end = ?,
        timezone = ?,
        unsubscribed_email = ?,
        updated_at = ?
      WHERE recipient_key = ?`,
    )
    .run(
      v.remindersEnabled !== undefined ? (v.remindersEnabled ? 1 : 0) : existing.reminders_enabled,
      v.reminderFrequency ?? existing.reminder_frequency,
      v.inAppEnabled !== undefined ? (v.inAppEnabled ? 1 : 0) : existing.in_app_enabled,
      v.pushEnabled !== undefined ? (v.pushEnabled ? 1 : 0) : existing.push_enabled,
      v.emailEnabled !== undefined ? (v.emailEnabled ? 1 : 0) : existing.email_enabled,
      v.learningEnabled !== undefined ? (v.learningEnabled ? 1 : 0) : existing.learning_enabled,
      v.achievementEnabled !== undefined
        ? v.achievementEnabled
          ? 1
          : 0
        : existing.achievement_enabled,
      v.promotionalEnabled !== undefined
        ? v.promotionalEnabled
          ? 1
          : 0
        : existing.promotional_enabled,
      v.subscriptionEnabled !== undefined
        ? v.subscriptionEnabled
          ? 1
          : 0
        : existing.subscription_enabled,
      v.quietHoursEnabled !== undefined
        ? v.quietHoursEnabled
          ? 1
          : 0
        : existing.quiet_hours_enabled,
      v.quietStart ?? existing.quiet_start,
      v.quietEnd ?? existing.quiet_end,
      v.timezone ?? existing.timezone,
      unsubscribedEmail,
      now,
      recipient.recipientKey,
    );

  return { ok: true, preferences: getPulsePreferences(recipient) };
}

export function recordMeaningfulActivity(
  recipient: PulseRecipientContext,
  timestampIso: string = new Date().toISOString(),
): void {
  getOrCreatePrefRow(recipient);
  getDb()
    .prepare(
      `UPDATE pulse_preferences
       SET last_meaningful_activity_at = ?, updated_at = ?
       WHERE recipient_key = ?`,
    )
    .run(timestampIso, timestampIso, recipient.recipientKey);
}

function logDeliveryAttempt(params: {
  notificationId: string | null;
  recipientKey: string;
  channel: PulseChannel;
  status: PulseDeliveryStatus;
  errorCode?: string | null;
  errorMessage?: string | null;
  providerMessageId?: string | null;
  campaignId?: string | null;
  sentAt: string;
}): void {
  const id = `plog_${crypto.randomBytes(6).toString('hex')}`;
  getDb()
    .prepare(
      `INSERT INTO pulse_delivery_logs (
        id, notification_id, recipient_key, channel, status,
        error_code, error_message, provider_message_id, campaign_id, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      params.notificationId,
      params.recipientKey,
      params.channel,
      params.status,
      params.errorCode ?? null,
      params.errorMessage ? params.errorMessage.slice(0, 240) : null,
      params.providerMessageId ?? null,
      params.campaignId ?? null,
      params.sentAt,
    );
}

export async function createAndDeliverNotification(params: {
  recipient: PulseRecipientContext;
  category: PulseCategory;
  title: string;
  body: string;
  targetUrl?: string | null;
  dedupeKey: string;
  metadata?: Record<string, unknown>;
  tryPush?: boolean;
  tryEmail?: boolean;
  isCriticalTransactional?: boolean;
  campaignId?: string | null;
  nowIso?: string;
}): Promise<{
  created: boolean;
  notificationId: string | null;
  inAppSent: boolean;
  pushSent: number;
  emailSent: boolean;
  failedCount: number;
  skippedCount: number;
}> {
  const db = getDb();
  const nowIso = params.nowIso ?? new Date().toISOString();
  const prefsRow = getOrCreatePrefRow(params.recipient);
  const prefs = rowToPrefs(prefsRow);
  const safeTargetUrl = isSafeInAppTargetUrl(params.targetUrl);

  // Deduplication check — never send repeated notifications for the same event
  const existing = db
    .prepare('SELECT id FROM pulse_notifications WHERE dedupe_key = ? LIMIT 1')
    .get(params.dedupeKey) as { id: string } | undefined;
  if (existing) {
    return {
      created: false,
      notificationId: existing.id,
      inAppSent: false,
      pushSent: 0,
      emailSent: false,
      failedCount: 0,
      skippedCount: 1,
    };
  }

  let notificationId: string | null = null;
  let inAppSent = false;
  let pushSent = 0;
  let emailSent = false;
  let failedCount = 0;
  let skippedCount = 0;

  // 1. In-App Channel
  const inAppDecision = evaluateChannelDelivery({
    prefs,
    category: params.category,
    channel: 'in_app',
    nowIso,
    isCriticalTransactional: params.isCriticalTransactional,
  });

  if (inAppDecision.allow) {
    const id = `pntf_${crypto.randomBytes(8).toString('hex')}`;
    const insertRes = db
      .prepare(
        `INSERT OR IGNORE INTO pulse_notifications (
          id, recipient_key, user_id, subscriber_id, category, title, body,
          target_url, dedupe_key, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        params.recipient.recipientKey,
        params.recipient.userId ?? prefsRow.user_id ?? null,
        params.recipient.subscriberId ?? prefsRow.subscriber_id ?? null,
        params.category,
        params.title.trim().slice(0, 120),
        params.body.trim().slice(0, 600),
        safeTargetUrl,
        params.dedupeKey,
        params.metadata ? JSON.stringify(params.metadata) : null,
        nowIso,
      );

    if (Number(insertRes.changes) === 0) {
      return {
        created: false,
        notificationId: null,
        inAppSent: false,
        pushSent: 0,
        emailSent: false,
        failedCount: 0,
        skippedCount: 1,
      };
    }

    notificationId = id;
    inAppSent = true;
    logDeliveryAttempt({
      notificationId: id,
      recipientKey: params.recipient.recipientKey,
      channel: 'in_app',
      status: 'sent',
      campaignId: params.campaignId ?? null,
      sentAt: nowIso,
    });
  } else {
    skippedCount += 1;
    logDeliveryAttempt({
      notificationId: null,
      recipientKey: params.recipient.recipientKey,
      channel: 'in_app',
      status: 'skipped',
      errorCode: inAppDecision.reason ?? 'SKIPPED',
      errorMessage: `Skipped in-app: ${inAppDecision.reason ?? 'preferences'}`,
      campaignId: params.campaignId ?? null,
      sentAt: nowIso,
    });
  }

  // 2. Browser Web Push Channel (only when explicitly requested AND VAPID configured)
  if (params.tryPush) {
    const pushDecision = evaluateChannelDelivery({
      prefs,
      category: params.category,
      channel: 'push',
      nowIso,
      isCriticalTransactional: params.isCriticalTransactional,
    });
    if (!pushDecision.allow) {
      skippedCount += 1;
      logDeliveryAttempt({
        notificationId,
        recipientKey: params.recipient.recipientKey,
        channel: 'push',
        status: 'skipped',
        errorCode: pushDecision.reason ?? 'SKIPPED',
        campaignId: params.campaignId ?? null,
        sentAt: nowIso,
      });
    } else if (!isWebPushConfigured()) {
      skippedCount += 1;
      logDeliveryAttempt({
        notificationId,
        recipientKey: params.recipient.recipientKey,
        channel: 'push',
        status: 'skipped',
        errorCode: 'PUSH_NOT_CONFIGURED',
        errorMessage: 'Web Push VAPID credentials are not configured.',
        campaignId: params.campaignId ?? null,
        sentAt: nowIso,
      });
    } else {
      const subs = db
        .prepare(
          `SELECT id, endpoint, p256dh, auth FROM pulse_push_subscriptions
           WHERE recipient_key = ? AND revoked_at IS NULL`,
        )
        .all(params.recipient.recipientKey) as Array<{
        id: string;
        endpoint: string;
        p256dh: string;
        auth: string;
      }>;

      for (const sub of subs) {
        const res = await sendWebPushNotification({
          subscription: sub,
          payload: {
            title: params.title.trim().slice(0, 120),
            body: params.body.trim().slice(0, 240),
            targetUrl: safeTargetUrl || '/dashboard',
            notificationId: notificationId || params.dedupeKey,
          },
        });
        if (res.ok) {
          pushSent += 1;
          logDeliveryAttempt({
            notificationId,
            recipientKey: params.recipient.recipientKey,
            channel: 'push',
            status: 'sent',
            campaignId: params.campaignId ?? null,
            sentAt: nowIso,
          });
        } else {
          failedCount += 1;
          if (res.code === 'SUBSCRIPTION_EXPIRED') {
            db.prepare('UPDATE pulse_push_subscriptions SET revoked_at = ? WHERE id = ?').run(
              nowIso,
              sub.id,
            );
          }
          logDeliveryAttempt({
            notificationId,
            recipientKey: params.recipient.recipientKey,
            channel: 'push',
            status: 'failed',
            errorCode: res.code,
            errorMessage: res.error,
            campaignId: params.campaignId ?? null,
            sentAt: nowIso,
          });
        }
      }
    }
  }

  // 3. Email Channel (only when explicitly requested AND recipient has email AND SMTP configured)
  if (params.tryEmail) {
    const emailAddress = params.recipient.email || prefsRow.email;
    const emailDecision = evaluateChannelDelivery({
      prefs,
      category: params.category,
      channel: 'email',
      nowIso,
      isCriticalTransactional: params.isCriticalTransactional,
    });
    if (!emailDecision.allow) {
      skippedCount += 1;
      logDeliveryAttempt({
        notificationId,
        recipientKey: params.recipient.recipientKey,
        channel: 'email',
        status: 'skipped',
        errorCode: emailDecision.reason ?? 'SKIPPED',
        campaignId: params.campaignId ?? null,
        sentAt: nowIso,
      });
    } else if (!emailAddress) {
      skippedCount += 1;
      logDeliveryAttempt({
        notificationId,
        recipientKey: params.recipient.recipientKey,
        channel: 'email',
        status: 'skipped',
        errorCode: 'NO_EMAIL_ADDRESS',
        campaignId: params.campaignId ?? null,
        sentAt: nowIso,
      });
    } else if (!isSmtpConfigured()) {
      skippedCount += 1;
      logDeliveryAttempt({
        notificationId,
        recipientKey: params.recipient.recipientKey,
        channel: 'email',
        status: 'skipped',
        errorCode: 'SMTP_NOT_CONFIGURED',
        errorMessage: 'SMTP provider is not configured on the server.',
        campaignId: params.campaignId ?? null,
        sentAt: nowIso,
      });
    } else {
      const appUrl = process.env.APP_URL?.trim() || '';
      const linkLine =
        safeTargetUrl && appUrl ? `\n\nOpen in PRATIBHA: ${appUrl.replace(/\/$/, '')}${safeTargetUrl}` : '';
      const unsubLine = params.isCriticalTransactional
        ? ''
        : '\n\nManage your notification preferences anytime in Settings → Notifications.';
      const res = await sendTransactionalEmail({
        to: emailAddress,
        subject: `PRATIBHA: ${params.title.trim().slice(0, 120)}`,
        text: `${params.body.trim()}${linkLine}${unsubLine}`,
      });
      if (res.ok) {
        emailSent = true;
        logDeliveryAttempt({
          notificationId,
          recipientKey: params.recipient.recipientKey,
          channel: 'email',
          status: 'sent',
          providerMessageId: res.messageId,
          campaignId: params.campaignId ?? null,
          sentAt: nowIso,
        });
      } else {
        failedCount += 1;
        logDeliveryAttempt({
          notificationId,
          recipientKey: params.recipient.recipientKey,
          channel: 'email',
          status: 'failed',
          errorCode: res.code,
          errorMessage: res.error,
          campaignId: params.campaignId ?? null,
          sentAt: nowIso,
        });
      }
    }
  }

  return {
    created: inAppSent || pushSent > 0 || emailSent,
    notificationId,
    inAppSent,
    pushSent,
    emailSent,
    failedCount,
    skippedCount,
  };
}

export function listNotificationsForRecipient(params: {
  recipientKey: string;
  category?: string;
  unreadOnly?: boolean;
  limit?: number;
}): { notifications: PulseNotification[]; unreadCount: number } {
  const db = getDb();
  const limit = Math.min(Math.max(Number(params.limit) || 50, 1), 100);

  const clauses = ['recipient_key = ?', 'deleted_at IS NULL'];
  const bind: (string | number)[] = [params.recipientKey];
  if (params.category && params.category !== 'all') {
    clauses.push('category = ?');
    bind.push(params.category);
  }
  if (params.unreadOnly) {
    clauses.push('read_at IS NULL');
  }

  const rows = db
    .prepare(
      `SELECT * FROM pulse_notifications
       WHERE ${clauses.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(...bind, limit) as unknown as PulseNotifRow[];

  const unreadRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM pulse_notifications
       WHERE recipient_key = ? AND deleted_at IS NULL AND read_at IS NULL`,
    )
    .get(params.recipientKey) as { cnt: number };

  return {
    notifications: rows.map(rowToNotification),
    unreadCount: Number(unreadRow?.cnt ?? 0),
  };
}

export function markNotificationRead(recipientKey: string, notificationId: string): boolean {
  const res = getDb()
    .prepare(
      `UPDATE pulse_notifications
       SET read_at = COALESCE(read_at, ?)
       WHERE id = ? AND recipient_key = ? AND deleted_at IS NULL`,
    )
    .run(new Date().toISOString(), notificationId, recipientKey);
  return Number(res.changes) > 0;
}

export function markNotificationClicked(recipientKey: string, notificationId: string): boolean {
  const now = new Date().toISOString();
  const res = getDb()
    .prepare(
      `UPDATE pulse_notifications
       SET clicked_at = COALESCE(clicked_at, ?), read_at = COALESCE(read_at, ?)
       WHERE id = ? AND recipient_key = ? AND deleted_at IS NULL`,
    )
    .run(now, now, notificationId, recipientKey);
  return Number(res.changes) > 0;
}

export function markAllNotificationsRead(recipientKey: string): number {
  const res = getDb()
    .prepare(
      `UPDATE pulse_notifications
       SET read_at = ?
       WHERE recipient_key = ? AND deleted_at IS NULL AND read_at IS NULL`,
    )
    .run(new Date().toISOString(), recipientKey);
  return Number(res.changes);
}

export function deleteNotificationForRecipient(recipientKey: string, notificationId: string): boolean {
  const res = getDb()
    .prepare(
      `UPDATE pulse_notifications
       SET deleted_at = ?
       WHERE id = ? AND recipient_key = ? AND deleted_at IS NULL`,
    )
    .run(new Date().toISOString(), notificationId, recipientKey);
  return Number(res.changes) > 0;
}

export function savePushSubscription(params: {
  recipient: PulseRecipientContext;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string | null;
}): { ok: true } | { ok: false; error: string } {
  const endpoint = params.endpoint.trim();
  const p256dh = params.p256dh.trim();
  const auth = params.auth.trim();
  if (!endpoint.startsWith('https://') || endpoint.length > 1000) {
    return { ok: false, error: 'Push subscription endpoint must be a valid HTTPS URL.' };
  }
  if (!p256dh || !auth) {
    return { ok: false, error: 'Push subscription keys are required.' };
  }

  getOrCreatePrefRow(params.recipient);
  const now = new Date().toISOString();
  const id = `psub_${crypto.randomBytes(6).toString('hex')}`;
  getDb()
    .prepare(
      `INSERT INTO pulse_push_subscriptions (
        id, recipient_key, user_id, endpoint, p256dh, auth, user_agent, created_at, revoked_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
      ON CONFLICT(endpoint) DO UPDATE SET
        recipient_key = excluded.recipient_key,
        user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent,
        revoked_at = NULL`,
    )
    .run(
      id,
      params.recipient.recipientKey,
      params.recipient.userId ?? null,
      endpoint,
      p256dh,
      auth,
      params.userAgent ? params.userAgent.slice(0, 200) : null,
      now,
    );

  // Enable push preference once browser permission + valid subscription exist
  getDb()
    .prepare('UPDATE pulse_preferences SET push_enabled = 1, updated_at = ? WHERE recipient_key = ?')
    .run(now, params.recipient.recipientKey);

  return { ok: true };
}

export function revokePushSubscription(recipientKey: string, endpoint?: string): void {
  const now = new Date().toISOString();
  const db = getDb();
  if (endpoint) {
    db.prepare(
      'UPDATE pulse_push_subscriptions SET revoked_at = ? WHERE recipient_key = ? AND endpoint = ?',
    ).run(now, recipientKey, endpoint.trim());
  } else {
    db.prepare(
      'UPDATE pulse_push_subscriptions SET revoked_at = ? WHERE recipient_key = ? AND revoked_at IS NULL',
    ).run(now, recipientKey);
  }
  const activeCount = (
    db
      .prepare(
        'SELECT COUNT(*) AS cnt FROM pulse_push_subscriptions WHERE recipient_key = ? AND revoked_at IS NULL',
      )
      .get(recipientKey) as { cnt: number }
  ).cnt;
  if (activeCount === 0) {
    db.prepare('UPDATE pulse_preferences SET push_enabled = 0, updated_at = ? WHERE recipient_key = ?').run(
      now,
      recipientKey,
    );
  }
}

/**
 * Generates personalized in-app notifications strictly from REAL SQLite rows.
 * Never invents progress, achievements, or deadlines.
 */
export async function syncPersonalizedNotificationsForRecipient(
  recipient: PulseRecipientContext,
): Promise<number> {
  const db = getDb();
  let createdCount = 0;

  if (recipient.userId) {
    // 1. Real unfinished mission drafts (without a passing submission)
    const drafts = db
      .prepare(
        `SELECT mission_id, updated_at FROM mission_drafts
         WHERE user_id = ? AND LENGTH(TRIM(text_content)) > 0
         ORDER BY updated_at DESC LIMIT 1`,
      )
      .all(recipient.userId) as Array<{ mission_id: string; updated_at: string }>;
    for (const draft of drafts) {
      const done = db
        .prepare(
          `SELECT 1 FROM submissions WHERE user_id = ? AND mission_id = ? AND verdict = 'Ready' LIMIT 1`,
        )
        .get(recipient.userId, draft.mission_id);
      if (!done) {
        const res = await createAndDeliverNotification({
          recipient,
          category: 'learning',
          title: 'Continue your saved mission draft',
          body: `Your draft for mission "${draft.mission_id}" is saved and ready whenever you want to finish it.`,
          targetUrl: `/missions/${encodeURIComponent(draft.mission_id)}`,
          dedupeKey: `draft:${recipient.recipientKey}:${draft.mission_id}:${draft.updated_at.slice(0, 10)}`,
        });
        if (res.created) createdCount += 1;
      }
    }

    // 2. Real unlocked achievements (completed milestones)
    const unlocked = db
      .prepare(
        `SELECT achievement_id, title, description, unlocked_at FROM achievements
         WHERE user_id = ? AND unlocked_at IS NOT NULL
         ORDER BY unlocked_at DESC LIMIT 2`,
      )
      .all(recipient.userId) as Array<{
      achievement_id: string;
      title: string;
      description: string;
      unlocked_at: string;
    }>;
    for (const ach of unlocked) {
      const res = await createAndDeliverNotification({
        recipient,
        category: 'achievement',
        title: `Milestone unlocked: ${ach.title}`,
        body: ach.description || 'You reached a new verified learning milestone in PRATIBHA.',
        targetUrl: '/prooffolio',
        dedupeKey: `ach:${recipient.recipientKey}:${ach.achievement_id}`,
      });
      if (res.created) createdCount += 1;
    }

    // 3. Real saved projects
    const projects = db
      .prepare(
        `SELECT project_key, title, updated_at FROM projects
         WHERE user_id = ?
         ORDER BY updated_at DESC LIMIT 1`,
      )
      .all(recipient.userId) as Array<{ project_key: string; title: string; updated_at: string }>;
    for (const proj of projects) {
      const res = await createAndDeliverNotification({
        recipient,
        category: 'project',
        title: `Project in progress: ${proj.title}`,
        body: `Your project plan "${proj.title}" is saved. Review your next step whenever you're ready.`,
        targetUrl: '/prooffolio',
        dedupeKey: `proj:${recipient.recipientKey}:${proj.project_key}:${proj.updated_at.slice(0, 10)}`,
      });
      if (res.created) createdCount += 1;
    }

    // 4. Real saved/in-progress skill path
    const skillRows = db
      .prepare(
        `SELECT sp.skill_id, sp.updated_at FROM skill_path_progress sp
         WHERE sp.user_id = ?
         ORDER BY sp.updated_at DESC LIMIT 1`,
      )
      .all(recipient.userId) as Array<{ skill_id: string; updated_at: string }>;
    for (const sk of skillRows) {
      const res = await createAndDeliverNotification({
        recipient,
        category: 'learning',
        title: 'Continue your saved skill path',
        body: `Your progress in skill path "${sk.skill_id}" is saved. Pick up the next lesson anytime.`,
        targetUrl: `/skill-library/${encodeURIComponent(sk.skill_id)}`,
        dedupeKey: `skillpath:${recipient.recipientKey}:${sk.skill_id}:${sk.updated_at.slice(0, 10)}`,
      });
      if (res.created) createdCount += 1;
    }
  }

  // 5. Real subscription renewal/expiry notice (within 5 days or expired)
  const subKey = recipient.subscriberId;
  if (subKey || recipient.userId) {
    const subRow = (
      subKey
        ? db
            .prepare(
              `SELECT subscriber_id, plan, status, is_live_subscription, mode, billing_cycle, current_period_end, cancel_at_cycle_end
               FROM subscriptions WHERE subscriber_id = ? LIMIT 1`,
            )
            .get(subKey)
        : db
            .prepare(
              `SELECT subscriber_id, plan, status, is_live_subscription, mode, billing_cycle, current_period_end, cancel_at_cycle_end
               FROM subscriptions WHERE user_id = ? LIMIT 1`,
            )
            .get(recipient.userId!)
    ) as
      | {
          subscriber_id: string;
          plan: string;
          status: string;
          is_live_subscription: number;
          mode: string;
          billing_cycle: string | null;
          current_period_end: string | null;
          cancel_at_cycle_end: number;
        }
      | undefined;

    if (subRow && subRow.current_period_end && subRow.is_live_subscription === 1 && subRow.mode === 'live') {
      const endMs = Date.parse(subRow.current_period_end);
      const diffDays = (endMs - Date.now()) / (86400 * 1000);
      if (diffDays > 0 && diffDays <= 5 && subRow.status === 'active') {
        const daysRounded = Math.max(1, Math.ceil(diffDays));
        const res = await createAndDeliverNotification({
          recipient,
          category: 'subscription',
          title: 'Upcoming PRO renewal',
          body: `Your ${subRow.billing_cycle === 'annual' ? 'Annual' : 'Monthly'} PRATIBHA PRO access is paid through ${new Date(endMs).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} (${daysRounded} day${daysRounded === 1 ? '' : 's'} remaining).`,
          targetUrl: '/subscription',
          dedupeKey: `sub:upcoming:${subRow.subscriber_id}:${subRow.current_period_end.slice(0, 10)}`,
          isCriticalTransactional: false,
        });
        if (res.created) createdCount += 1;
      } else if (diffDays <= 0 && (subRow.status === 'expired' || subRow.plan === 'pro')) {
        const res = await createAndDeliverNotification({
          recipient,
          category: 'subscription',
          title: 'PRATIBHA PRO access expired',
          body: 'Your paid PRO period has ended. Your account, projects, and learning progress remain safely saved.',
          targetUrl: '/pro',
          dedupeKey: `sub:expired:${subRow.subscriber_id}:${subRow.current_period_end.slice(0, 10)}`,
          isCriticalTransactional: true,
        });
        if (res.created) createdCount += 1;
      }
    }
  }

  return createdCount;
}

/**
 * Emits verified transactional subscription event notifications strictly from backend events.
 */
export async function emitSubscriptionEventNotification(params: {
  subscriberId: string;
  userId?: string | null;
  event: 'activated' | 'upcoming_renewal' | 'payment_failed' | 'cancelled' | 'expired';
  billingCycle?: 'monthly' | 'annual';
  amountInr?: number;
  periodEndIso?: string | null;
  referenceId: string;
}): Promise<void> {
  const db = getDb();
  let userId = params.userId ?? null;
  let email: string | null = null;
  if (!userId) {
    const subRow = db
      .prepare('SELECT user_id FROM subscriptions WHERE subscriber_id = ? LIMIT 1')
      .get(params.subscriberId) as { user_id: string | null } | undefined;
    userId = subRow?.user_id ?? null;
  }
  if (userId) {
    const userRow = db
      .prepare('SELECT email FROM users WHERE id = ? LIMIT 1')
      .get(userId) as { email: string } | undefined;
    email = userRow?.email ?? null;
  }

  const recipientKey = resolveRecipientKey({ userId, subscriberId: params.subscriberId });
  if (!recipientKey) return;

  const cycleLabel = params.billingCycle === 'annual' ? 'Annual PRO (365 days)' : 'Monthly PRO (30 days)';
  const periodDate = params.periodEndIso
    ? new Date(params.periodEndIso).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  let title = '';
  let body = '';
  let targetUrl = '/subscription';
  let isCriticalTransactional = true;

  switch (params.event) {
    case 'activated':
      title = 'PRATIBHA PRO activated';
      body = `Your verified payment${params.amountInr !== undefined ? ` of ₹${params.amountInr.toFixed(2)}` : ''} is confirmed for ${cycleLabel}.${periodDate ? ` Paid through ${periodDate}.` : ''}`;
      targetUrl = '/pro-workspace';
      break;
    case 'upcoming_renewal':
      title = 'Upcoming PRO renewal';
      body = `Your ${cycleLabel} plan is paid through ${periodDate || 'the end of this billing period'}.`;
      isCriticalTransactional = false;
      break;
    case 'payment_failed':
      title = 'Payment was not completed';
      body = 'Your recent PRATIBHA PRO payment failed or was not verified. PRO access was not granted, and your existing learning progress is safe.';
      targetUrl = '/pro';
      break;
    case 'cancelled':
      title = 'Subscription cancelled';
      body = `Your auto-renewal has been cancelled.${periodDate ? ` Existing paid access remains available through ${periodDate}.` : ''} Your account and projects stay saved.`;
      break;
    case 'expired':
      title = 'PRATIBHA PRO expired';
      body = 'Your paid PRO period has ended and PRO-only permissions have been paused. All of your projects and learning progress remain preserved.';
      targetUrl = '/pro';
      break;
  }

  await createAndDeliverNotification({
    recipient: { recipientKey, userId, subscriberId: params.subscriberId, email },
    category: 'subscription',
    title,
    body,
    targetUrl,
    dedupeKey: `subevt:${params.event}:${params.subscriberId}:${params.referenceId}`,
    tryPush: true,
    tryEmail: true,
    isCriticalTransactional,
  });
}

function getRealUserContextForReminder(userId: string | null): {
  displayName: string | null;
  unfinishedMissionTitle: string | null;
  activeSkillTitle: string | null;
  incompleteProjectTitle: string | null;
} {
  if (!userId) {
    return {
      displayName: null,
      unfinishedMissionTitle: null,
      activeSkillTitle: null,
      incompleteProjectTitle: null,
    };
  }
  const db = getDb();
  const profile = db
    .prepare('SELECT display_name, selected_skill_id FROM profiles WHERE user_id = ? LIMIT 1')
    .get(userId) as { display_name?: string; selected_skill_id?: string | null } | undefined;
  const draft = db
    .prepare(
      `SELECT mission_id FROM mission_drafts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1`,
    )
    .get(userId) as { mission_id: string } | undefined;
  const proj = db
    .prepare(`SELECT title FROM projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1`)
    .get(userId) as { title: string } | undefined;

  return {
    displayName: profile?.display_name || null,
    unfinishedMissionTitle: draft?.mission_id || null,
    activeSkillTitle: profile?.selected_skill_id || null,
    incompleteProjectTitle: proj?.title || null,
  };
}

/**
 * Scheduled server-side job checking real inactivity timestamps (2d / 5d / 7d)
 * and upcoming subscription renewals (within 3 days).
 * Enforces: max 1 inactivity reminder per day, tier deduplication per inactivity cycle,
 * quiet hours in user's local timezone, and immediate reset when the user returns.
 */
export async function runPulseSchedulerOnce(nowIso: string = new Date().toISOString()): Promise<{
  inactivitySent: number;
  inactivitySkipped: number;
  renewalSent: number;
  ranAt: string;
}> {
  const db = getDb();
  let inactivitySent = 0;
  let inactivitySkipped = 0;
  let renewalSent = 0;

  // Ensure every registered user row has a pulse_preferences record
  const users = db
    .prepare('SELECT id, email, subscriber_id, updated_at FROM users')
    .all() as Array<{ id: string; email: string; subscriber_id: string; updated_at: string }>;
  for (const u of users) {
    const key = resolveRecipientKey({ userId: u.id });
    if (key) {
      const existing = db
        .prepare('SELECT recipient_key FROM pulse_preferences WHERE recipient_key = ? LIMIT 1')
        .get(key);
      if (!existing) {
        getOrCreatePrefRow({
          recipientKey: key,
          userId: u.id,
          subscriberId: u.subscriber_id,
          email: u.email,
        });
        db.prepare(
          'UPDATE pulse_preferences SET last_meaningful_activity_at = ? WHERE recipient_key = ?',
        ).run(u.updated_at, key);
      }
    }
  }

  const prefRows = db
    .prepare('SELECT * FROM pulse_preferences WHERE reminders_enabled = 1')
    .all() as unknown as PulsePrefRow[];

  for (const row of prefRows) {
    const tier = evaluateInactivityTier(row.last_meaningful_activity_at, nowIso);
    if (!tier) continue;

    const lastReminder = db
      .prepare(
        `SELECT created_at FROM pulse_notifications
         WHERE recipient_key = ? AND category = 'reminder'
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(row.recipient_key) as { created_at: string } | undefined;

    if (
      isBlockedByReminderFrequency({
        frequency: (row.reminder_frequency as PulseFrequency) || 'smart',
        lastReminderSentAtIso: lastReminder?.created_at ?? null,
        nowIso,
      })
    ) {
      inactivitySkipped += 1;
      continue;
    }

    const cycleKey = (row.last_meaningful_activity_at || '').slice(0, 19);
    const dedupeKey = `inactivity:${row.recipient_key}:tier${tier}:${cycleKey}`;
    const ctx = getRealUserContextForReminder(row.user_id);
    const copy = buildInactivityReminderCopy({ tier, ...ctx });

    const res = await createAndDeliverNotification({
      recipient: {
        recipientKey: row.recipient_key,
        userId: row.user_id,
        subscriberId: row.subscriber_id,
        email: row.email,
      },
      category: 'reminder',
      title: copy.title,
      body: copy.body,
      targetUrl: copy.targetUrl,
      dedupeKey,
      metadata: { inactivityTierDays: tier },
      tryPush: true,
      tryEmail: true,
      nowIso,
    });
    if (res.created) inactivitySent += 1;
    else inactivitySkipped += 1;
  }

  // Upcoming renewals within 3 days
  const activeSubs = db
    .prepare(
      `SELECT subscriber_id, user_id, billing_cycle, current_period_end
       FROM subscriptions
       WHERE status = 'active' AND is_live_subscription = 1 AND mode = 'live'
         AND current_period_end IS NOT NULL`,
    )
    .all() as Array<{
    subscriber_id: string;
    user_id: string | null;
    billing_cycle: string | null;
    current_period_end: string;
  }>;

  const nowMs = Date.parse(nowIso);
  for (const sub of activeSubs) {
    const endMs = Date.parse(sub.current_period_end);
    const daysLeft = (endMs - nowMs) / (86400 * 1000);
    if (daysLeft > 0 && daysLeft <= 3) {
      await emitSubscriptionEventNotification({
        subscriberId: sub.subscriber_id,
        userId: sub.user_id,
        event: 'upcoming_renewal',
        billingCycle: sub.billing_cycle === 'annual' ? 'annual' : 'monthly',
        periodEndIso: sub.current_period_end,
        referenceId: `day_${sub.current_period_end.slice(0, 10)}`,
      });
      renewalSent += 1;
    }
  }

  lastSchedulerRunAt = nowIso;
  lastSchedulerSummary = { inactivitySent, inactivitySkipped, renewalSent };
  return { inactivitySent, inactivitySkipped, renewalSent, ranAt: nowIso };
}

export function startPulseScheduler(): void {
  if (schedulerTimer) return;
  schedulerBootTimer = setTimeout(() => {
    runPulseSchedulerOnce().catch(() => undefined);
  }, 30_000);
  if (typeof schedulerBootTimer.unref === 'function') schedulerBootTimer.unref();

  schedulerTimer = setInterval(() => {
    runPulseSchedulerOnce().catch(() => undefined);
  }, SCHEDULER_INTERVAL_MINUTES * 60 * 1000);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();
}

export function stopPulseScheduler(): void {
  if (schedulerBootTimer) {
    clearTimeout(schedulerBootTimer);
    schedulerBootTimer = null;
  }
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

export async function createOwnerPulseAnnouncement(params: {
  rawBody: Record<string, unknown>;
  ownerEmail: string;
}): Promise<
  | { ok: true; campaign: PulseCampaignRecord }
  | { ok: false; status: number; code: string; error: string }
> {
  const checked = validateAnnouncementInput(params.rawBody);
  if (!checked.ok) {
    return { ok: false, status: 400, code: 'INVALID_ANNOUNCEMENT', error: checked.error };
  }

  const db = getDb();
  const { title, body, category, targetUrl, audience, sendPush, sendEmail } = checked.value;
  const nowIso = new Date().toISOString();
  const campaignId = `pcmp_${crypto.randomBytes(6).toString('hex')}`;

  // Build target recipient list strictly from stored pulse_preferences
  const allPrefs = db
    .prepare('SELECT * FROM pulse_preferences')
    .all() as unknown as PulsePrefRow[];

  const targets = allPrefs.filter((p) => {
    if (audience === 'all') return true;
    const days = getInactiveDays(p.last_meaningful_activity_at, nowIso);
    if (audience === 'inactive_2d') return days >= 2;
    if (audience === 'inactive_5d') return days >= 5;
    if (audience === 'inactive_7d') return days >= 7;

    // pro / free filter against verified live subscriptions
    const subRow = p.subscriber_id
      ? (db
          .prepare(
            `SELECT plan, status, is_live_subscription, mode, current_period_end
             FROM subscriptions WHERE subscriber_id = ? LIMIT 1`,
          )
          .get(p.subscriber_id) as
          | {
              plan: string;
              status: string;
              is_live_subscription: number;
              mode: string;
              current_period_end: string | null;
            }
          | undefined)
      : undefined;
    const isLivePro =
      Boolean(subRow) &&
      subRow!.plan === 'pro' &&
      subRow!.is_live_subscription === 1 &&
      subRow!.mode === 'live' &&
      subRow!.status === 'active' &&
      (!subRow!.current_period_end || Date.parse(subRow!.current_period_end) > Date.now());
    return audience === 'pro' ? isLivePro : !isLivePro;
  });

  let totalSent = 0;
  let totalFailed = 0;

  db.prepare(
    `INSERT INTO pulse_campaigns (
      id, title, body, category, target_url, audience,
      send_push, send_email, status, created_by,
      total_targeted, total_sent, total_failed, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'sent', ?, ?, 0, 0, ?)`,
  ).run(
    campaignId,
    title,
    body,
    category,
    targetUrl,
    audience,
    sendPush ? 1 : 0,
    sendEmail ? 1 : 0,
    params.ownerEmail,
    targets.length,
    nowIso,
  );

  for (const target of targets) {
    const res = await createAndDeliverNotification({
      recipient: {
        recipientKey: target.recipient_key,
        userId: target.user_id,
        subscriberId: target.subscriber_id,
        email: target.email,
      },
      category,
      title,
      body,
      targetUrl,
      dedupeKey: `campaign:${campaignId}:${target.recipient_key}`,
      tryPush: sendPush,
      tryEmail: sendEmail,
      campaignId,
      nowIso,
    });
    if (res.created) totalSent += 1;
    totalFailed += res.failedCount;
  }

  const finalStatus: PulseCampaignRecord['status'] =
    targets.length === 0 ? 'sent' : totalSent > 0 && totalFailed > 0 ? 'partial' : totalFailed > 0 && totalSent === 0 ? 'failed' : 'sent';

  db.prepare(
    'UPDATE pulse_campaigns SET total_sent = ?, total_failed = ?, status = ? WHERE id = ?',
  ).run(totalSent, totalFailed, finalStatus, campaignId);

  const row = db
    .prepare('SELECT * FROM pulse_campaigns WHERE id = ? LIMIT 1')
    .get(campaignId) as unknown as PulseCampaignRow;
  return { ok: true, campaign: rowToCampaign(row) };
}

export function getPulseOwnerOverview(): PulseOwnerOverviewData {
  const db = getDb();
  const nowIso = new Date().toISOString();

  const prefRows = db
    .prepare('SELECT * FROM pulse_preferences')
    .all() as unknown as PulsePrefRow[];

  let pushOptInCount = 0;
  let emailOptInCount = 0;
  let remindersOptInCount = 0;
  let activeWithin2Days = 0;
  let inactive2To4Days = 0;
  let inactive5To6Days = 0;
  let inactive7PlusDays = 0;

  for (const p of prefRows) {
    if (p.push_enabled === 1) pushOptInCount += 1;
    if (p.email_enabled === 1 && p.unsubscribed_email === 0) emailOptInCount += 1;
    if (p.reminders_enabled === 1) remindersOptInCount += 1;

    const days = getInactiveDays(p.last_meaningful_activity_at, nowIso);
    if (days >= 7) inactive7PlusDays += 1;
    else if (days >= 5) inactive5To6Days += 1;
    else if (days >= 2) inactive2To4Days += 1;
    else activeWithin2Days += 1;
  }

  const channelAgg = db
    .prepare(
      `SELECT channel, status, COUNT(*) AS cnt
       FROM pulse_delivery_logs
       GROUP BY channel, status`,
    )
    .all() as Array<{ channel: PulseChannel; status: PulseDeliveryStatus; cnt: number }>;

  const byChannel = {
    in_app: { sent: 0, failed: 0, skipped: 0 },
    push: { sent: 0, failed: 0, skipped: 0 },
    email: { sent: 0, failed: 0, skipped: 0 },
  };
  for (const row of channelAgg) {
    if (row.channel in byChannel && row.status in byChannel[row.channel]) {
      byChannel[row.channel][row.status] = Number(row.cnt);
    }
  }

  const totalDelivered = byChannel.in_app.sent + byChannel.push.sent + byChannel.email.sent;
  const totalFailed = byChannel.in_app.failed + byChannel.push.failed + byChannel.email.failed;
  const totalSkipped = byChannel.in_app.skipped + byChannel.push.skipped + byChannel.email.skipped;

  const notifCounts = db
    .prepare(
      `SELECT COUNT(*) AS sent,
              SUM(CASE WHEN clicked_at IS NOT NULL THEN 1 ELSE 0 END) AS clicked
       FROM pulse_notifications`,
    )
    .get() as { sent: number; clicked: number | null };

  const activePushDevices = (
    db
      .prepare('SELECT COUNT(*) AS cnt FROM pulse_push_subscriptions WHERE revoked_at IS NULL')
      .get() as { cnt: number }
  ).cnt;

  const campaigns = (
    db.prepare('SELECT * FROM pulse_campaigns ORDER BY created_at DESC LIMIT 30').all() as unknown as PulseCampaignRow[]
  ).map(rowToCampaign);

  const logRows = db
    .prepare(
      `SELECT l.*, n.category, n.title
       FROM pulse_delivery_logs l
       LEFT JOIN pulse_notifications n ON n.id = l.notification_id
       ORDER BY l.sent_at DESC
       LIMIT 60`,
    )
    .all() as Array<{
    id: string;
    notification_id: string | null;
    recipient_key: string;
    channel: PulseChannel;
    status: PulseDeliveryStatus;
    error_code: string | null;
    error_message: string | null;
    campaign_id: string | null;
    sent_at: string;
    category: PulseCategory | null;
    title: string | null;
  }>;

  const recentLogs: PulseDeliveryLogRecord[] = logRows.map((l) => ({
    id: l.id,
    notificationId: l.notification_id,
    recipientMasked: maskRecipientKey(l.recipient_key),
    category: l.category ?? null,
    title: l.title ?? null,
    channel: l.channel,
    status: l.status,
    errorCode: l.error_code,
    errorMessage: l.error_message,
    campaignId: l.campaign_id,
    sentAt: l.sent_at,
  }));

  const totalUsersTracked = prefRows.length;
  const totalNotifSent = Number(notifCounts?.sent ?? 0);
  const totalClicked = Number(notifCounts?.clicked ?? 0);

  return {
    metrics: {
      totalUsersTracked,
      totalSent: totalNotifSent,
      totalDelivered,
      totalFailed,
      totalSkipped,
      totalClicked,
      clickThroughRatePercent: computeRatePercent(totalClicked, totalNotifSent),
      pushOptInCount,
      pushOptInRatePercent: computeRatePercent(pushOptInCount, totalUsersTracked),
      emailOptInCount,
      emailOptInRatePercent: computeRatePercent(emailOptInCount, totalUsersTracked),
      remindersOptInCount,
      remindersOptInRatePercent: computeRatePercent(remindersOptInCount, totalUsersTracked),
      inactive2To4Days,
      inactive5To6Days,
      inactive7PlusDays,
      activeWithin2Days,
      activePushDevices: Number(activePushDevices),
    },
    byChannel,
    channels: getPulseChannelReadiness(),
    campaigns,
    recentLogs,
  };
}
