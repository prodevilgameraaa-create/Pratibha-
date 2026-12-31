import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Request, Response } from 'express';
import {
  canApproveManualUpiProof,
  computeOwnerDashboardMetrics,
  hasActiveProAccess,
  PRO_ANNUAL_PRICE_INR,
  PRO_MONTHLY_PRICE_INR,
  type UpiAppOption,
  validateUpiUtr,
} from '../../src/lib/subscriptionRules.ts';
import {
  addBillingCycleDurationIso,
  formatInr,
  normalizeBillingCycle,
  type BillingCycle,
} from '../../src/lib/pricingAndCouponRules.ts';
import { computeServerPricingQuote, recordCouponRedemption } from './couponService.ts';
import { emitSubscriptionEventNotification } from './pulseService.ts';
import type {
  AuthUser,
  OwnerAuthState,
  OwnerDashboardData,
  PaymentHistoryRecord,
  SubscriptionState,
  UpiPaymentProof,
} from '../../src/types/pratibha.ts';
import { normalizeEmail } from '../../src/lib/authAndSyncRules.ts';
import { isExclusiveOwnerAccount } from '../../src/lib/ownerModerationRules.ts';
import {
  authenticateExclusiveOwnerAccount,
  createPersistentAuthSessionForUser,
  ensureEnvConfiguredOwnerAccount,
  getAuthenticatedUserFromRequest,
  hasExclusiveOwnerAccount,
  initializeExclusiveOwnerUserAccount,
} from './authService.ts';
import { getDb } from './db.ts';
import { getLiveKitConfig } from './livekitService.ts';
import {
  buildOwnerOverviewAndAnalytics,
  listAnnouncementsFromDb,
  listAuditLogsFromDb,
  listCaseStudiesForOwnerFromDb,
  listLiveQuestionsForOwnerFromDb,
  listLiveSessionsFromDb,
  listModerationHistoryFromDb,
  listParticipantsFromDb,
  recordOwnerAuditLog,
} from './ownerDashboardService.ts';
import { isLiveRazorpayConfigured, timingSafeHexEquals } from './razorpayService.ts';
import {
  getConfiguredOwnerEmail,
  getPublicPaymentConfig,
  isMerchantAdminKeyConfigured,
  verifyMerchantAdminKey,
} from './upiService.ts';

import { getSessionSigningSecret } from './runtimeConfig.ts';

const SESSION_COOKIE_NAME = 'pratibha_sub_sid';

export function getSigningSecret(): string {
  return getSessionSigningSecret();
}

export interface StoredSubscriberRecord extends SubscriptionState {
  userId?: string | null;
  accountId?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  pendingCheckoutId: string | null;
  pendingCheckoutCreatedAt: string | null;
  processedPaymentIds: string[];
}

export function createDefaultSubscriber(subscriberId: string): StoredSubscriberRecord {
  const now = new Date().toISOString();
  const liveConfigured = isLiveRazorpayConfigured();
  return {
    subscriberId,
    userId: null,
    plan: 'free',
    status: 'free',
    mode: liveConfigured ? 'live' : 'test',
    isLiveSubscription: false,
    livePaymentsConfigured: liveConfigured,
    hasProAccess: false,
    monthlyPriceInr: PRO_MONTHLY_PRICE_INR,
    annualPriceInr: PRO_ANNUAL_PRICE_INR,
    billingCycle: null,
    lastCouponCode: null,
    provider: 'razorpay',
    providerSubscriptionId: null,
    nextBillingAt: null,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    cancelAtCycleEnd: false,
    lastError: null,
    paymentHistory: [],
    pendingUpiProof: null,
    updatedAt: now,
    pendingCheckoutId: null,
    pendingCheckoutCreatedAt: null,
    processedPaymentIds: [],
  };
}

export function withDerivedFields(
  record: StoredSubscriberRecord,
  nowMs: number = Date.now(),
): StoredSubscriberRecord {
  const liveConfigured = isLiveRazorpayConfigured();
  let status = record.status;
  let plan = record.plan;
  let isLiveSubscription = record.isLiveSubscription;
  let nextBillingAt = record.nextBillingAt;

  if (!isLiveSubscription || record.mode !== 'live') {
    if (plan === 'pro' || status === 'active' || status === 'cancelled') {
      plan = 'free';
      status = 'free';
      nextBillingAt = null;
    }
    isLiveSubscription = false;
  }

  const endMs = record.currentPeriodEnd ? Date.parse(record.currentPeriodEnd) : NaN;
  if (
    (status === 'active' || status === 'cancelled') &&
    (!Number.isFinite(endMs) || endMs <= nowMs)
  ) {
    status = 'expired';
    plan = 'free';
    isLiveSubscription = false;
    nextBillingAt = null;
  }

  // Never expose an active timer when an order is merely pending or failed
  const isActiveState = status === 'active' || status === 'cancelled';
  const remainingMs =
    isActiveState && isLiveSubscription && Number.isFinite(endMs) && endMs > nowMs
      ? endMs - nowMs
      : 0;

  const next: StoredSubscriberRecord = {
    ...record,
    plan,
    status,
    isLiveSubscription,
    nextBillingAt,
    livePaymentsConfigured: liveConfigured,
    monthlyPriceInr: PRO_MONTHLY_PRICE_INR,
    annualPriceInr: PRO_ANNUAL_PRICE_INR,
    billingCycle: record.billingCycle ?? (plan === 'pro' ? 'monthly' : null),
    remainingMs,
    hasProAccess: false,
  };
  next.hasProAccess = hasActiveProAccess(next, nowMs);
  return next;
}

export function toPublicSubscriptionState(record: StoredSubscriberRecord): SubscriptionState {
  const nowMs = Date.now();
  const normalized = withDerivedFields(record, nowMs);
  return {
    subscriberId: normalized.subscriberId,
    plan: normalized.plan,
    status: normalized.status,
    mode: normalized.mode,
    isLiveSubscription: normalized.isLiveSubscription,
    livePaymentsConfigured: normalized.livePaymentsConfigured,
    hasProAccess: normalized.hasProAccess,
    monthlyPriceInr: normalized.monthlyPriceInr,
    annualPriceInr: normalized.annualPriceInr ?? PRO_ANNUAL_PRICE_INR,
    billingCycle: normalized.billingCycle ?? null,
    lastCouponCode: normalized.lastCouponCode ?? null,
    provider: normalized.provider,
    providerSubscriptionId: normalized.providerSubscriptionId,
    nextBillingAt: normalized.nextBillingAt,
    currentPeriodStart: normalized.currentPeriodStart ?? null,
    currentPeriodEnd: normalized.currentPeriodEnd,
    cancelAtCycleEnd: normalized.cancelAtCycleEnd,
    lastError: normalized.lastError,
    paymentHistory: normalized.paymentHistory,
    pendingUpiProof: normalized.pendingUpiProof ?? null,
    serverTime: new Date(nowMs).toISOString(),
    remainingMs: normalized.remainingMs ?? 0,
    updatedAt: normalized.updatedAt,
  };
}

export function loadSubscriberById(subscriberId: string): StoredSubscriberRecord | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM subscriptions WHERE subscriber_id = ? LIMIT 1')
    .get(subscriberId) as
    | {
        subscriber_id: string;
        user_id: string | null;
        plan: SubscriptionState['plan'];
        status: SubscriptionState['status'];
        mode: SubscriptionState['mode'];
        is_live_subscription: number;
        provider: 'razorpay' | 'upi';
        provider_subscription_id: string | null;
        next_billing_at: string | null;
        current_period_start?: string | null;
        current_period_end: string | null;
        cancel_at_cycle_end: number;
        last_error: string | null;
        pending_checkout_id: string | null;
        pending_checkout_created_at: string | null;
        processed_payment_ids_json: string;
        pending_upi_proof_json: string | null;
        billing_cycle: BillingCycle | null;
        last_coupon_code: string | null;
        updated_at: string;
      }
    | undefined;

  if (!row) return null;

  const paymentRows = db
    .prepare('SELECT * FROM payment_records WHERE subscriber_id = ? ORDER BY recorded_at DESC LIMIT 50')
    .all(subscriberId) as Array<{
    id: string;
    provider_payment_id: string;
    provider_subscription_id: string;
    amount_inr: number;
    status: PaymentHistoryRecord['status'];
    mode: PaymentHistoryRecord['mode'];
    description: string;
    recorded_at: string;
    billing_cycle: BillingCycle | null;
    original_amount_inr: number | null;
    coupon_code: string | null;
    discount_percent: number | null;
    discount_amount_inr: number | null;
  }>;

  const paymentHistory: PaymentHistoryRecord[] = paymentRows.map((p) => ({
    id: p.id,
    providerPaymentId: p.provider_payment_id,
    providerSubscriptionId: p.provider_subscription_id,
    amountInr: p.amount_inr,
    status: p.status,
    mode: p.mode,
    description: p.description,
    recordedAt: p.recorded_at,
    billingCycle: p.billing_cycle ?? null,
    originalAmountInr: p.original_amount_inr ?? null,
    couponCode: p.coupon_code ?? null,
    discountPercent: p.discount_percent ?? null,
    discountAmountInr: p.discount_amount_inr ?? null,
  }));

  const nowMs = Date.now();
  const rowEndMs = row.current_period_end ? Date.parse(row.current_period_end) : NaN;
  const shouldPersistExpiry =
    (row.status === 'active' || row.status === 'cancelled') &&
    (!Number.isFinite(rowEndMs) || rowEndMs <= nowMs);

  let effectivePlan = row.plan;
  let effectiveStatus = row.status;
  let effectiveIsLive = row.is_live_subscription === 1;
  let effectiveNextBilling = row.next_billing_at;
  let effectiveUpdatedAt = row.updated_at;

  if (shouldPersistExpiry) {
    const expiredAtIso = new Date(nowMs).toISOString();
    effectivePlan = 'free';
    effectiveStatus = 'expired';
    effectiveIsLive = false;
    effectiveNextBilling = null;
    effectiveUpdatedAt = expiredAtIso;
    db.prepare(`
      UPDATE subscriptions
      SET plan = 'free',
          status = 'expired',
          is_live_subscription = 0,
          next_billing_at = NULL,
          updated_at = ?
      WHERE subscriber_id = ?
        AND status IN ('active', 'cancelled')
    `).run(expiredAtIso, row.subscriber_id);

    emitSubscriptionEventNotification({
      subscriberId: row.subscriber_id,
      userId: row.user_id,
      event: 'expired',
      billingCycle: normalizeBillingCycle(row.billing_cycle),
      periodEndIso: row.current_period_end,
      referenceId: `auto_expire_${row.subscriber_id}_${row.current_period_end ?? 'none'}`,
    }).catch(() => undefined);
  }

  return withDerivedFields(
    {
      subscriberId: row.subscriber_id,
      userId: row.user_id,
      plan: effectivePlan,
      status: effectiveStatus,
      mode: row.mode,
      isLiveSubscription: effectiveIsLive,
      livePaymentsConfigured: isLiveRazorpayConfigured(),
      hasProAccess: false,
      monthlyPriceInr: PRO_MONTHLY_PRICE_INR,
      annualPriceInr: PRO_ANNUAL_PRICE_INR,
      billingCycle: row.billing_cycle ?? null,
      lastCouponCode: row.last_coupon_code ?? null,
      provider: row.provider,
      providerSubscriptionId: row.provider_subscription_id,
      nextBillingAt: effectiveNextBilling,
      currentPeriodStart: row.current_period_start ?? null,
      currentPeriodEnd: row.current_period_end,
      cancelAtCycleEnd: row.cancel_at_cycle_end === 1,
      lastError: row.last_error,
      paymentHistory,
      pendingUpiProof: row.pending_upi_proof_json ? JSON.parse(row.pending_upi_proof_json) : null,
      updatedAt: effectiveUpdatedAt,
      pendingCheckoutId: row.pending_checkout_id,
      pendingCheckoutCreatedAt: row.pending_checkout_created_at,
      processedPaymentIds: JSON.parse(row.processed_payment_ids_json || '[]'),
    },
    nowMs,
  );
}

export function saveSubscriberRecord(record: StoredSubscriberRecord): void {
  const db = getDb();
  const normalized = withDerivedFields(record);

  db.prepare(`
    INSERT INTO subscriptions (
      subscriber_id, user_id, plan, status, mode, is_live_subscription,
      provider, provider_subscription_id, next_billing_at, current_period_start, current_period_end,
      cancel_at_cycle_end, last_error, pending_checkout_id, pending_checkout_created_at,
      processed_payment_ids_json, pending_upi_proof_json, billing_cycle, last_coupon_code, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(subscriber_id) DO UPDATE SET
      user_id = COALESCE(excluded.user_id, subscriptions.user_id),
      plan = excluded.plan,
      status = excluded.status,
      mode = excluded.mode,
      is_live_subscription = excluded.is_live_subscription,
      provider = excluded.provider,
      provider_subscription_id = excluded.provider_subscription_id,
      next_billing_at = excluded.next_billing_at,
      current_period_start = excluded.current_period_start,
      current_period_end = excluded.current_period_end,
      cancel_at_cycle_end = excluded.cancel_at_cycle_end,
      last_error = excluded.last_error,
      pending_checkout_id = excluded.pending_checkout_id,
      pending_checkout_created_at = excluded.pending_checkout_created_at,
      processed_payment_ids_json = excluded.processed_payment_ids_json,
      pending_upi_proof_json = excluded.pending_upi_proof_json,
      billing_cycle = excluded.billing_cycle,
      last_coupon_code = excluded.last_coupon_code,
      updated_at = excluded.updated_at
  `).run(
    normalized.subscriberId,
    normalized.userId ?? null,
    normalized.plan,
    normalized.status,
    normalized.mode,
    normalized.isLiveSubscription ? 1 : 0,
    normalized.provider,
    normalized.providerSubscriptionId,
    normalized.nextBillingAt,
    normalized.currentPeriodStart ?? null,
    normalized.currentPeriodEnd,
    normalized.cancelAtCycleEnd ? 1 : 0,
    normalized.lastError,
    normalized.pendingCheckoutId,
    normalized.pendingCheckoutCreatedAt,
    JSON.stringify(normalized.processedPaymentIds ?? []),
    normalized.pendingUpiProof ? JSON.stringify(normalized.pendingUpiProof) : null,
    normalized.billingCycle ?? null,
    normalized.lastCouponCode ?? null,
    normalized.updatedAt,
  );

  const insertPayment = db.prepare(`
    INSERT OR IGNORE INTO payment_records (
      id, subscriber_id, provider_payment_id, provider_subscription_id,
      amount_inr, status, mode, description, recorded_at,
      billing_cycle, original_amount_inr, coupon_code, discount_percent, discount_amount_inr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of normalized.paymentHistory) {
    insertPayment.run(
      p.id,
      normalized.subscriberId,
      p.providerPaymentId,
      p.providerSubscriptionId,
      p.amountInr,
      p.status,
      p.mode,
      p.description,
      p.recordedAt,
      p.billingCycle ?? null,
      p.originalAmountInr ?? null,
      p.couponCode ?? null,
      p.discountPercent ?? null,
      p.discountAmountInr ?? null,
    );
  }
}

/**
 * Authoritative server sweep that flips elapsed active/cancelled subscriptions
 * to EXPIRED inside SQLite and removes PRO access immediately.
 */
export function expireElapsedSubscriptions(nowMs: number = Date.now()): number {
  const db = getDb();
  const nowIso = new Date(nowMs).toISOString();
  const rows = db
    .prepare(`
      SELECT subscriber_id, user_id, billing_cycle, current_period_end
      FROM subscriptions
      WHERE status IN ('active', 'cancelled')
    `)
    .all() as Array<{
    subscriber_id: string;
    user_id: string | null;
    billing_cycle: BillingCycle | null;
    current_period_end: string | null;
  }>;

  let expiredCount = 0;
  const updateStmt = db.prepare(`
    UPDATE subscriptions
    SET plan = 'free',
        status = 'expired',
        is_live_subscription = 0,
        next_billing_at = NULL,
        updated_at = ?
    WHERE subscriber_id = ?
      AND status IN ('active', 'cancelled')
  `);

  for (const row of rows) {
    const endMs = row.current_period_end ? Date.parse(row.current_period_end) : NaN;
    if (!Number.isFinite(endMs) || endMs <= nowMs) {
      const info = updateStmt.run(nowIso, row.subscriber_id);
      if (info.changes > 0) {
        expiredCount += 1;
        emitSubscriptionEventNotification({
          subscriberId: row.subscriber_id,
          userId: row.user_id,
          event: 'expired',
          billingCycle: normalizeBillingCycle(row.billing_cycle),
          periodEndIso: row.current_period_end,
          referenceId: `auto_expire_${row.subscriber_id}_${row.current_period_end ?? 'none'}`,
        }).catch(() => undefined);
      }
    }
  }

  return expiredCount;
}

let expirySweepTimer: ReturnType<typeof setInterval> | null = null;

export function startSubscriptionExpiryScheduler(): void {
  if (expirySweepTimer) return;
  try {
    expireElapsedSubscriptions();
  } catch {
    // non-fatal boot sweep
  }
  expirySweepTimer = setInterval(() => {
    try {
      expireElapsedSubscriptions();
    } catch {
      // keep scheduler alive across transient DB locks
    }
  }, 30 * 1000);
  if (typeof expirySweepTimer.unref === 'function') {
    expirySweepTimer.unref();
  }
}

function loadAllSubscribers(): StoredSubscriberRecord[] {
  const db = getDb();
  expireElapsedSubscriptions();
  const rows = db
    .prepare(`
      SELECT
        s.subscriber_id,
        COALESCE(u_direct.id, u_sub.id) AS resolved_user_id,
        COALESCE(u_direct.account_id, u_sub.account_id) AS account_id,
        COALESCE(u_direct.display_name, u_sub.display_name) AS customer_name,
        COALESCE(u_direct.email, u_sub.email) AS customer_email
      FROM subscriptions s
      LEFT JOIN users u_direct ON u_direct.id = s.user_id
      LEFT JOIN users u_sub ON u_sub.subscriber_id = s.subscriber_id
    `)
    .all() as Array<{
    subscriber_id: string;
    resolved_user_id: string | null;
    account_id: string | null;
    customer_name: string | null;
    customer_email: string | null;
  }>;

  const out: StoredSubscriberRecord[] = [];
  for (const r of rows) {
    const rec = loadSubscriberById(r.subscriber_id);
    if (!rec) continue;
    out.push({
      ...rec,
      userId: rec.userId ?? r.resolved_user_id ?? null,
      accountId: r.account_id ?? null,
      customerName: r.customer_name ?? null,
      customerEmail: r.customer_email ?? null,
    });
  }
  return out;
}

function loadAllUpiProofs(): UpiPaymentProof[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM upi_proofs ORDER BY submitted_at DESC LIMIT 500')
    .all() as Array<{
    id: string;
    subscriber_id: string;
    utr: string;
    payer_app: UpiPaymentProof['payerApp'];
    payer_name: string;
    amount_inr: number;
    status: UpiPaymentProof['status'];
    submitted_at: string;
    reviewed_at: string | null;
    rejection_reason: string | null;
    billing_cycle: BillingCycle | null;
    original_amount_inr: number | null;
    coupon_code: string | null;
    discount_percent: number | null;
    discount_amount_inr: number | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    subscriberId: r.subscriber_id,
    utr: r.utr,
    payerApp: r.payer_app,
    payerName: r.payer_name,
    amountInr: r.amount_inr,
    status: r.status,
    submittedAt: r.submitted_at,
    reviewedAt: r.reviewed_at,
    rejectionReason: r.rejection_reason,
    billingCycle: r.billing_cycle ?? 'monthly',
    originalAmountInr: r.original_amount_inr ?? r.amount_inr,
    couponCode: r.coupon_code ?? null,
    discountPercent: r.discount_percent ?? 0,
    discountAmountInr: r.discount_amount_inr ?? 0,
  }));
}

export function signSessionToken(subscriberId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: subscriberId, iat: Date.now() }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('hex');
  if (!timingSafeHexEquals(expected, sig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
    };
    if (typeof decoded.sub === 'string' && /^sub_[a-zA-Z0-9_-]{8,}$/.test(decoded.sub)) {
      return decoded.sub;
    }
  } catch {
    return null;
  }
  return null;
}

function parseCookies(headerValue: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headerValue) return out;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function extractSubscriberIdFromRequest(req: Pick<IncomingMessage, 'headers'>): {
  subscriberId: string | null;
  token: string | null;
} {
  // Prefer authenticated user's bound subscriberId so Pro access syncs across devices
  const authUser = getAuthenticatedUserFromRequest(req);
  if (authUser?.subscriberId && /^sub_[a-zA-Z0-9_-]{8,}$/.test(authUser.subscriberId)) {
    return {
      subscriberId: authUser.subscriberId,
      token: signSessionToken(authUser.subscriberId),
    };
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const subId = verifySessionToken(token);
    if (subId) {
      return { subscriberId: subId, token };
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const subId = verifySessionToken(cookieToken);
    if (subId) {
      return { subscriberId: subId, token: cookieToken };
    }
  }

  return { subscriberId: null, token: null };
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const isHttps =
    req.secure ||
    (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https');
  const maxAgeSeconds = 60 * 60 * 24 * 90;

  if (isHttps) {
    res.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAgeSeconds}; SameSite=None; Secure; Partitioned`,
    );
  } else {
    res.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAgeSeconds}; SameSite=Lax`,
    );
  }
}

export async function bindSubscriberSessionToUser(
  req: Request,
  res: Response,
  subscriberId: string,
): Promise<{ record: StoredSubscriberRecord; sessionToken: string }> {
  const token = signSessionToken(subscriberId);
  const existing = loadSubscriberById(subscriberId);
  const record = withDerivedFields(existing ?? createDefaultSubscriber(subscriberId));
  saveSubscriberRecord(record);
  setSessionCookie(req, res, token);
  return { record, sessionToken: token };
}

export async function getOrCreateSubscriberSession(
  req: Request,
  res?: Response,
): Promise<{
  record: StoredSubscriberRecord;
  sessionToken: string;
}> {
  const extracted = extractSubscriberIdFromRequest(req);
  let subscriberId = extracted.subscriberId;
  let token = extracted.token;

  if (!subscriberId) {
    subscriberId = `sub_${crypto.randomBytes(12).toString('hex')}`;
    token = signSessionToken(subscriberId);
  }

  const existing = loadSubscriberById(subscriberId);
  const record = withDerivedFields(existing ?? createDefaultSubscriber(subscriberId));
  if (!existing) {
    saveSubscriberRecord(record);
  }

  if (res && token) {
    setSessionCookie(req, res, token);
  }

  return {
    record,
    sessionToken: token ?? signSessionToken(subscriberId),
  };
}

export async function updateSubscriberRecord(
  subscriberId: string,
  updater: (current: StoredSubscriberRecord) => StoredSubscriberRecord,
): Promise<StoredSubscriberRecord> {
  const current = withDerivedFields(
    loadSubscriberById(subscriberId) ?? createDefaultSubscriber(subscriberId),
  );
  const updated = withDerivedFields({
    ...updater(current),
    updatedAt: new Date().toISOString(),
  });
  saveSubscriberRecord(updated);
  return updated;
}

export async function findAndUpdateByProviderSubscriptionId(
  providerSubscriptionId: string,
  updater: (current: StoredSubscriberRecord) => StoredSubscriberRecord,
): Promise<StoredSubscriberRecord | null> {
  const db = getDb();
  const row = db
    .prepare('SELECT subscriber_id FROM subscriptions WHERE provider_subscription_id = ? LIMIT 1')
    .get(providerSubscriptionId) as { subscriber_id?: string } | undefined;
  if (!row?.subscriber_id) return null;
  return updateSubscriberRecord(row.subscriber_id, updater);
}

export async function submitUpiPaymentProof(params: {
  subscriberId: string;
  userId?: string | null;
  utr: string;
  payerApp: UpiAppOption;
  payerName: string;
  billingCycle?: unknown;
  couponCode?: unknown;
}): Promise<
  | { ok: true; record: StoredSubscriberRecord; proof: UpiPaymentProof }
  | { ok: false; code: string; error: string; status: number }
> {
  const utrCheck = validateUpiUtr(params.utr);
  if (!utrCheck.ok) {
    const err = utrCheck as { ok: false; error: string };
    return { ok: false, code: 'INVALID_UTR', error: err.error, status: 400 };
  }

  // Always recalculate exact payable amount on the server (never trust frontend discount/amount)
  const quoteRes = computeServerPricingQuote({
    billingCycle: params.billingCycle,
    couponCode: params.couponCode,
    subscriberId: params.subscriberId,
    userId: params.userId ?? null,
  });
  if (!quoteRes.ok) {
    const fail = quoteRes as { ok: false; code: string; error: string; status: number };
    return fail;
  }
  const q = quoteRes.quote;

  const db = getDb();
  const cleanUtr = utrCheck.utr;
  const paymentKey = `UPI-${cleanUtr}`;

  const dupProof = db
    .prepare(
      "SELECT id FROM upi_proofs WHERE utr = ? AND status IN ('pending', 'approved') LIMIT 1",
    )
    .get(cleanUtr) as { id?: string } | undefined;

  const dupPayment = db
    .prepare('SELECT id FROM payment_records WHERE provider_payment_id = ? LIMIT 1')
    .get(paymentKey) as { id?: string } | undefined;

  if (dupProof || dupPayment) {
    return {
      ok: false,
      code: 'DUPLICATE_UTR',
      error: 'This UPI UTR / Reference number has already been submitted or processed.',
      status: 409,
    };
  }

  const current = withDerivedFields(
    loadSubscriberById(params.subscriberId) ?? createDefaultSubscriber(params.subscriberId),
  );
  const now = new Date().toISOString();
  const proof: UpiPaymentProof = {
    id: `upi_${crypto.randomBytes(8).toString('hex')}`,
    subscriberId: params.subscriberId,
    utr: cleanUtr,
    payerApp: params.payerApp,
    payerName: params.payerName.trim().slice(0, 60) || 'PRATIBHA Learner',
    amountInr: q.finalAmountInr,
    status: 'pending',
    submittedAt: now,
    reviewedAt: null,
    rejectionReason: null,
    billingCycle: q.billingCycle,
    originalAmountInr: q.originalAmountInr,
    couponCode: q.couponCode,
    discountPercent: q.discountPercent,
    discountAmountInr: q.discountAmountInr,
  };

  db.prepare(`
    INSERT INTO upi_proofs (
      id, subscriber_id, utr, payer_app, payer_name, amount_inr,
      status, submitted_at, reviewed_at, rejection_reason,
      billing_cycle, original_amount_inr, coupon_code, discount_percent, discount_amount_inr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)
  `).run(
    proof.id,
    proof.subscriberId,
    proof.utr,
    proof.payerApp,
    proof.payerName,
    proof.amountInr,
    proof.status,
    proof.submittedAt,
    q.billingCycle,
    q.originalAmountInr,
    q.couponCode,
    q.discountPercent,
    q.discountAmountInr,
  );

  const updated = withDerivedFields({
    ...current,
    provider: current.hasProAccess ? current.provider : 'upi',
    status: current.hasProAccess ? current.status : 'pending_checkout',
    pendingUpiProof: proof,
    lastCouponCode: q.couponCode ?? current.lastCouponCode ?? null,
    lastError: null,
    updatedAt: now,
  });
  saveSubscriberRecord(updated);
  return { ok: true, record: updated, proof };
}

export async function listUpiProofsForAdmin(): Promise<UpiPaymentProof[]> {
  return loadAllUpiProofs();
}

export async function reviewUpiProofAsAdmin(params: {
  proofId: string;
  decision: 'approve' | 'reject';
  rejectionReason?: string;
}): Promise<
  | { ok: true; proof: UpiPaymentProof; proofs: UpiPaymentProof[] }
  | { ok: false; code: string; error: string; status: number }
> {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM upi_proofs WHERE id = ? LIMIT 1')
    .get(params.proofId) as
    | {
        id: string;
        subscriber_id: string;
        utr: string;
        payer_app: UpiPaymentProof['payerApp'];
        payer_name: string;
        amount_inr: number;
        status: UpiPaymentProof['status'];
        submitted_at: string;
        reviewed_at: string | null;
        rejection_reason: string | null;
        billing_cycle: BillingCycle | null;
        original_amount_inr: number | null;
        coupon_code: string | null;
        discount_percent: number | null;
        discount_amount_inr: number | null;
      }
    | undefined;

  if (!row) {
    return {
      ok: false,
      code: 'PROOF_NOT_FOUND',
      error: 'Submitted UPI payment proof was not found.',
      status: 404,
    };
  }

  const billingCycle = normalizeBillingCycle(row.billing_cycle);
  const target: UpiPaymentProof = {
    id: row.id,
    subscriberId: row.subscriber_id,
    utr: row.utr,
    payerApp: row.payer_app,
    payerName: row.payer_name,
    amountInr: row.amount_inr,
    status: row.status,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    rejectionReason: row.rejection_reason,
    billingCycle,
    originalAmountInr: row.original_amount_inr ?? row.amount_inr,
    couponCode: row.coupon_code ?? null,
    discountPercent: row.discount_percent ?? 0,
    discountAmountInr: row.discount_amount_inr ?? 0,
  };

  const utrValid = validateUpiUtr(target.utr).ok;
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();

  if (params.decision === 'approve') {
    if (!canApproveManualUpiProof({ adminAuthorized: true, proofStatus: target.status, utrValid })) {
      return {
        ok: false,
        code: 'CANNOT_APPROVE_PROOF',
        error: `Cannot approve proof with status "${target.status}".`,
        status: 400,
      };
    }

    const approvedProof: UpiPaymentProof = {
      ...target,
      status: 'approved',
      reviewedAt: now,
      rejectionReason: null,
    };
    db.prepare(
      "UPDATE upi_proofs SET status = 'approved', reviewed_at = ?, rejection_reason = NULL WHERE id = ?",
    ).run(now, target.id);

    const currentSub = withDerivedFields(
      loadSubscriberById(target.subscriberId) ?? createDefaultSubscriber(target.subscriberId),
      nowMs,
    );
    const nextPeriod = addBillingCycleDurationIso(billingCycle, currentSub.currentPeriodEnd, nowMs);
    const paymentRef = `UPI-${target.utr}`;
    const cycleLabel = billingCycle === 'annual' ? 'Annual (365d)' : 'Monthly (30d)';
    const couponNote = target.couponCode ? ` · Coupon ${target.couponCode}` : '';

    const withHistory = addPaymentHistoryEntry(currentSub, {
      providerPaymentId: paymentRef,
      providerSubscriptionId: approvedProof.id,
      amountInr: target.amountInr,
      status: 'captured',
      mode: 'live',
      description: `Verified UPI payment · ${cycleLabel}${couponNote} (${target.payerApp})`,
      recordedAt: now,
      billingCycle,
      originalAmountInr: target.originalAmountInr ?? target.amountInr,
      couponCode: target.couponCode ?? null,
      discountPercent: target.discountPercent ?? 0,
      discountAmountInr: target.discountAmountInr ?? 0,
    });

    if (target.couponCode) {
      recordCouponRedemption({
        couponCode: target.couponCode,
        subscriberId: target.subscriberId,
        userId: currentSub.userId ?? null,
        billingCycle,
        originalAmountInr: target.originalAmountInr ?? target.amountInr,
        discountPercent: target.discountPercent ?? 0,
        discountAmountInr: target.discountAmountInr ?? 0,
        finalAmountInr: target.amountInr,
        paymentReference: paymentRef,
        paymentProvider: 'upi',
        redeemedAt: now,
      });
    }

    saveSubscriberRecord(
      withDerivedFields({
        ...withHistory,
        plan: 'pro',
        status: 'active',
        mode: 'live',
        isLiveSubscription: true,
        billingCycle,
        lastCouponCode: target.couponCode ?? withHistory.lastCouponCode ?? null,
        provider: 'upi',
        providerSubscriptionId: approvedProof.id,
        nextBillingAt: nextPeriod,
        currentPeriodStart:
          hasActiveProAccess(currentSub) && currentSub.currentPeriodStart
            ? currentSub.currentPeriodStart
            : now,
        currentPeriodEnd: nextPeriod,
        cancelAtCycleEnd: false,
        pendingUpiProof: approvedProof,
        lastError: null,
        updatedAt: now,
      }),
    );

    emitSubscriptionEventNotification({
      subscriberId: target.subscriberId,
      userId: currentSub.userId ?? null,
      event: 'activated',
      billingCycle,
      amountInr: target.amountInr,
      periodEndIso: nextPeriod,
      referenceId: approvedProof.id,
    }).catch(() => undefined);

    return { ok: true, proof: approvedProof, proofs: loadAllUpiProofs() };
  }

  if (target.status !== 'pending') {
    return {
      ok: false,
      code: 'CANNOT_REJECT_PROOF',
      error: `Cannot reject proof with status "${target.status}".`,
      status: 400,
    };
  }

  const reason =
    params.rejectionReason?.trim().slice(0, 160) ||
    `UPI payment could not be matched to a ${formatInr(target.amountInr)} credit. Please re-check your UTR and retry.`;
  const rejectedProof: UpiPaymentProof = {
    ...target,
    status: 'rejected',
    reviewedAt: now,
    rejectionReason: reason,
  };
  db.prepare("UPDATE upi_proofs SET status = 'rejected', reviewed_at = ?, rejection_reason = ? WHERE id = ?").run(
    now,
    reason,
    target.id,
  );

  const currentSub = withDerivedFields(
    loadSubscriberById(target.subscriberId) ?? createDefaultSubscriber(target.subscriberId),
  );
  saveSubscriberRecord(
    withDerivedFields({
      ...currentSub,
      status: currentSub.hasProAccess ? currentSub.status : 'payment_failed',
      pendingUpiProof: rejectedProof,
      lastError: currentSub.hasProAccess ? null : reason,
      updatedAt: now,
    }),
  );

  emitSubscriptionEventNotification({
    subscriberId: target.subscriberId,
    userId: currentSub.userId ?? null,
    event: 'payment_failed',
    billingCycle: normalizeBillingCycle(target.billingCycle),
    amountInr: target.amountInr,
    referenceId: rejectedProof.id,
  }).catch(() => undefined);

  return { ok: true, proof: rejectedProof, proofs: loadAllUpiProofs() };
}

export async function verifyProAccessForRequest(
  req: Pick<IncomingMessage, 'headers'>,
): Promise<{
  allowed: boolean;
  record: StoredSubscriberRecord | null;
}> {
  const extracted = extractSubscriberIdFromRequest(req);
  if (!extracted.subscriberId) {
    return { allowed: false, record: null };
  }
  const rawRecord = loadSubscriberById(extracted.subscriberId);
  if (!rawRecord) {
    return { allowed: false, record: null };
  }
  const record = withDerivedFields(rawRecord);
  return {
    allowed: record.hasProAccess,
    record,
  };
}

export function addPaymentHistoryEntry(
  record: StoredSubscriberRecord,
  entry: Omit<PaymentHistoryRecord, 'id'>,
): StoredSubscriberRecord {
  const duplicate = record.processedPaymentIds.includes(entry.providerPaymentId);
  if (duplicate) {
    return record;
  }
  const fullEntry: PaymentHistoryRecord = {
    ...entry,
    id: `payrec_${crypto.randomBytes(6).toString('hex')}`,
  };
  return {
    ...record,
    processedPaymentIds: [entry.providerPaymentId, ...record.processedPaymentIds].slice(0, 100),
    paymentHistory: [fullEntry, ...record.paymentHistory].slice(0, 50),
  };
}

export function addOneMonthIso(baseIso?: string | null): string {
  return addBillingCycleDurationIso('monthly', baseIso);
}

export function addBillingCycleIso(
  billingCycle: BillingCycle,
  baseIso?: string | null,
  nowMs: number = Date.now(),
): string {
  return addBillingCycleDurationIso(billingCycle, baseIso, nowMs);
}

const OWNER_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function signAndPersistOwnerSession(params: {
  mode: 'env' | 'account';
  ownerUserId?: string | null;
  ownerEmail: string;
}): { ownerToken: string; expiresAt: string } {
  const expiresAtMs = Date.now() + OWNER_TOKEN_TTL_MS;
  const expiresAt = new Date(expiresAtMs).toISOString();
  const sid = `osess_${crypto.randomBytes(8).toString('hex')}`;

  const payload = Buffer.from(
    JSON.stringify({
      sid,
      role: 'owner',
      mode: params.mode,
      uid: params.ownerUserId ?? null,
      email: params.ownerEmail,
      exp: expiresAtMs,
    }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`owner:${payload}`)
    .digest('hex');
  const ownerToken = `${payload}.${sig}`;

  const db = getDb();
  db.prepare(`
    INSERT INTO owner_sessions (id, token_hash, owner_email, expires_at, revoked_at, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `).run(sid, sha256Hex(ownerToken), params.ownerEmail, expiresAt, new Date().toISOString());

  return { ownerToken, expiresAt };
}

export function getEffectiveConfiguredOwnerEmail(): string {
  return getConfiguredOwnerEmail();
}

export async function verifyOwnerBearerTokenSession(
  token: string,
): Promise<{ userId: string | null; ownerEmail: string; expiresAt: string } | null> {
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`owner:${payloadB64}`)
    .digest('hex');
  if (!timingSafeHexEquals(expected, sig)) return null;

  let decoded: {
    sid?: unknown;
    role?: unknown;
    mode?: unknown;
    uid?: unknown;
    email?: unknown;
    exp?: unknown;
  };
  try {
    decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sid?: unknown;
      role?: unknown;
      mode?: unknown;
      uid?: unknown;
      email?: unknown;
      exp?: unknown;
    };
  } catch {
    return null;
  }

  if (decoded.role !== 'owner') return null;
  if (typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) return null;

  const configuredOwnerEmail = getConfiguredOwnerEmail();
  const db = getDb();
  const sessRow = db
    .prepare('SELECT owner_email, expires_at, revoked_at FROM owner_sessions WHERE token_hash = ? LIMIT 1')
    .get(sha256Hex(token.trim())) as
    | { owner_email: string; expires_at: string; revoked_at: string | null }
    | undefined;

  if (!sessRow || sessRow.revoked_at) return null;
  if (Date.parse(sessRow.expires_at) <= Date.now()) return null;
  if (sessRow.owner_email.trim().toLowerCase() !== configuredOwnerEmail) return null;

  if (isMerchantAdminKeyConfigured() && decoded.mode === 'env') {
    return {
      userId: null,
      ownerEmail: configuredOwnerEmail,
      expiresAt: sessRow.expires_at,
    };
  }

  if (decoded.mode !== 'account' || typeof decoded.uid !== 'string' || !decoded.uid) {
    return null;
  }

  // Re-verify real DB account identity & owner role on every protected owner request
  const ownerRow = db
    .prepare("SELECT id, email, role FROM users WHERE id = ? AND role = 'owner' AND email = ? LIMIT 1")
    .get(decoded.uid, configuredOwnerEmail) as
    | { id: string; email: string; role: string }
    | undefined;

  if (!ownerRow) return null;

  return {
    userId: ownerRow.id,
    ownerEmail: ownerRow.email,
    expiresAt: sessRow.expires_at,
  };
}

export async function verifyOwnerBearerToken(token: string): Promise<boolean> {
  return Boolean(await verifyOwnerBearerTokenSession(token));
}

export function logoutOwnerBearerToken(token: string): void {
  const clean = token.trim();
  if (!clean) return;
  const db = getDb();
  db.prepare('UPDATE owner_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL').run(
    new Date().toISOString(),
    sha256Hex(clean),
  );
}

export async function getOwnerAuthState(appUser?: AuthUser | null): Promise<OwnerAuthState> {
  const envManaged = isMerchantAdminKeyConfigured();
  const livekit = getLiveKitConfig();
  const configuredOwnerEmail = getConfiguredOwnerEmail();
  const ownerAccount = hasExclusiveOwnerAccount();
  const isVerifiedOwner = Boolean(
    appUser &&
      ownerAccount &&
      appUser.id === ownerAccount.id &&
      isExclusiveOwnerAccount(appUser, configuredOwnerEmail),
  );

  return {
    requiresSetup: !ownerAccount && !envManaged,
    envManaged,
    ownerEmailConfigured: true,
    ownerInitialized: Boolean(ownerAccount),
    livekitConfigured: livekit.configured,
    accessDeniedForCurrentUser: Boolean(appUser && !isVerifiedOwner),
    authenticatedOwner:
      isVerifiedOwner && appUser
        ? {
            email: appUser.email,
            displayName: appUser.displayName,
            role: 'owner',
          }
        : null,
  };
}

export async function claimOwnerCredential(
  rawPassword: unknown,
  rawOwnerEmail?: unknown,
  rawDisplayName?: unknown,
  currentSubscriberId?: string | null,
): Promise<
  | {
      ok: true;
      ownerToken: string;
      authToken: string;
      user: AuthUser;
      recoveryCode: string;
      expiresAt: string;
      ownerEmail: string;
      verifiedRole: 'owner';
      envManaged: false;
    }
  | { ok: false; code: string; error: string; status: number }
> {
  if (isMerchantAdminKeyConfigured()) {
    return {
      ok: false,
      code: 'ENV_ADMIN_MANAGED',
      error: 'Owner access is managed via server Secrets.',
      status: 409,
    };
  }

  const initRes = initializeExclusiveOwnerUserAccount({
    password: rawPassword,
    displayName: rawDisplayName,
    ownerEmail: rawOwnerEmail,
    currentSubscriberId,
  });

  if (!initRes.ok) {
    return initRes;
  }

  const session = signAndPersistOwnerSession({
    mode: 'account',
    ownerUserId: initRes.user.id,
    ownerEmail: initRes.user.email,
  });

  recordOwnerAuditLog({
    actorEmail: initRes.user.email,
    actionType: 'OWNER_ACCOUNT_INITIALIZED',
    targetType: 'users',
    targetId: initRes.user.id,
    detailsSummary: `Initialized exclusive PRATIBHA owner account (${initRes.user.email}, role: owner).`,
  });

  return {
    ok: true,
    ownerToken: session.ownerToken,
    authToken: initRes.authToken,
    user: initRes.user,
    recoveryCode: initRes.recoveryCode,
    expiresAt: session.expiresAt,
    ownerEmail: initRes.user.email,
    verifiedRole: 'owner',
    envManaged: false,
  };
}

export async function loginOwnerWithPasscode(
  rawPassword: unknown,
  rawOwnerEmail?: unknown,
): Promise<
  | {
      ok: true;
      ownerToken: string;
      authToken: string | null;
      user: AuthUser | null;
      expiresAt: string;
      ownerEmail: string;
      verifiedRole: 'owner';
      envManaged: boolean;
    }
  | { ok: false; code: string; error: string; status: number }
> {
  const configuredOwnerEmail = getConfiguredOwnerEmail();

  if (isMerchantAdminKeyConfigured()) {
    if (typeof rawPassword !== 'string' || !rawPassword.trim()) {
      return { ok: false, code: 'PASSCODE_REQUIRED', error: 'Enter your owner passcode.', status: 400 };
    }
    const emailCandidate =
      typeof rawOwnerEmail === 'string' && rawOwnerEmail.trim()
        ? normalizeEmail(rawOwnerEmail)
        : null;
    if (!emailCandidate || !emailCandidate.ok || emailCandidate.email !== configuredOwnerEmail) {
      return {
        ok: false,
        code: 'OWNER_ACCESS_DENIED',
        error: 'Access Denied: Only the verified PRATIBHA platform owner account can unlock this dashboard.',
        status: 403,
      };
    }
    if (!verifyMerchantAdminKey(rawPassword.trim())) {
      return { ok: false, code: 'INVALID_OWNER_KEY', error: 'Incorrect owner passcode.', status: 401 };
    }
    const ensured = ensureEnvConfiguredOwnerAccount();
    const ownerUser = ensured.user;
    const authToken = ownerUser ? createPersistentAuthSessionForUser(ownerUser.id) : null;
    const session = signAndPersistOwnerSession({
      mode: ownerUser ? 'account' : 'env',
      ownerUserId: ownerUser?.id ?? null,
      ownerEmail: configuredOwnerEmail,
    });
    recordOwnerAuditLog({
      actorEmail: configuredOwnerEmail,
      actionType: 'OWNER_LOGIN',
      targetType: 'owner_sessions',
      targetId: ownerUser?.id ?? 'env',
      detailsSummary: 'Authenticated owner session via server secret.',
    });
    return {
      ok: true,
      ownerToken: session.ownerToken,
      authToken,
      user: ownerUser,
      expiresAt: session.expiresAt,
      ownerEmail: configuredOwnerEmail,
      verifiedRole: 'owner',
      envManaged: true,
    };
  }

  const authRes = authenticateExclusiveOwnerAccount({
    email: rawOwnerEmail,
    password: rawPassword,
  });
  if (!authRes.ok) {
    return authRes;
  }

  const session = signAndPersistOwnerSession({
    mode: 'account',
    ownerUserId: authRes.user.id,
    ownerEmail: authRes.user.email,
  });

  recordOwnerAuditLog({
    actorEmail: authRes.user.email,
    actionType: 'OWNER_LOGIN',
    targetType: 'owner_sessions',
    targetId: authRes.user.id,
    detailsSummary: `Authenticated exclusive owner identity (${authRes.user.email}, role: owner).`,
  });

  return {
    ok: true,
    ownerToken: session.ownerToken,
    authToken: authRes.authToken,
    user: authRes.user,
    expiresAt: session.expiresAt,
    ownerEmail: authRes.user.email,
    verifiedRole: 'owner',
    envManaged: false,
  };
}

export async function verifyAuthenticatedOwnerSession(
  appUser: AuthUser | null,
): Promise<
  | {
      ok: true;
      ownerToken: string;
      expiresAt: string;
      ownerEmail: string;
      verifiedRole: 'owner';
      envManaged: boolean;
    }
  | { ok: false; code: string; error: string; status: number }
> {
  if (!appUser) {
    return {
      ok: false,
      code: 'OWNER_AUTH_REQUIRED',
      error: 'Sign in with your verified owner account to unlock the Owner Console.',
      status: 401,
    };
  }

  const configuredOwnerEmail = getConfiguredOwnerEmail();
  const db = getDb();
  const ownerRow = db
    .prepare("SELECT id, email, role FROM users WHERE id = ? AND role = 'owner' AND email = ? LIMIT 1")
    .get(appUser.id, configuredOwnerEmail) as
    | { id: string; email: string; role: string }
    | undefined;

  if (!ownerRow || !isExclusiveOwnerAccount(appUser, configuredOwnerEmail)) {
    return {
      ok: false,
      code: 'OWNER_ACCESS_DENIED',
      error: 'Access Denied: Only the verified PRATIBHA platform owner account may access this console.',
      status: 403,
    };
  }

  const session = signAndPersistOwnerSession({
    mode: 'account',
    ownerUserId: ownerRow.id,
    ownerEmail: ownerRow.email,
  });

  recordOwnerAuditLog({
    actorEmail: ownerRow.email,
    actionType: 'OWNER_SESSION_VERIFIED',
    targetType: 'owner_sessions',
    targetId: ownerRow.id,
    detailsSummary: `Verified server-side owner role for ${ownerRow.email}.`,
  });

  return {
    ok: true,
    ownerToken: session.ownerToken,
    expiresAt: session.expiresAt,
    ownerEmail: ownerRow.email,
    verifiedRole: 'owner',
    envManaged: isMerchantAdminKeyConfigured(),
  };
}

export async function getOwnerDashboardSnapshot(sessionMeta?: {
  ownerEmail?: string | null;
  expiresAt?: string | null;
}): Promise<OwnerDashboardData> {
  const pub = getPublicPaymentConfig();
  const subscribers = loadAllSubscribers();
  const upiProofs = loadAllUpiProofs();
  const serverNowMs = Date.now();
  const metrics = computeOwnerDashboardMetrics({
    subscribers,
    upiProofs,
    nowMs: serverNowMs,
  });
  const livekit = getLiveKitConfig();
  const liveSessions = listLiveSessionsFromDb();
  const announcements = listAnnouncementsFromDb();
  const participants = listParticipantsFromDb();
  const questions = listLiveQuestionsForOwnerFromDb();
  const moderationHistory = listModerationHistoryFromDb();
  const caseStudies = listCaseStudiesForOwnerFromDb();
  const auditLogs = listAuditLogsFromDb();
  const { overview, analytics } = buildOwnerOverviewAndAnalytics({
    activeProCount: metrics.activeProCount,
    liveSessions,
    questions,
    participants,
    caseStudies,
  });

  return {
    payoutPhone: pub.payeePhone,
    payeeName: pub.payeeName,
    upiId: pub.upiId,
    razorpayConfigured: pub.razorpayConfigured,
    envManaged: isMerchantAdminKeyConfigured(),
    ownerEmail: sessionMeta?.ownerEmail || getEffectiveConfiguredOwnerEmail(),
    sessionExpiresAt:
      sessionMeta?.expiresAt || new Date(serverNowMs + OWNER_TOKEN_TTL_MS).toISOString(),
    serverTime: new Date(serverNowMs).toISOString(),
    livekitConfigured: livekit.configured,
    livekitUrl: livekit.url,
    verifiedRevenueInr: metrics.verifiedRevenueInr,
    capturedPaymentsCount: metrics.capturedPaymentsCount,
    activeProCount: metrics.activeProCount,
    pendingUpiCount: metrics.pendingUpiCount,
    approvedUpiCount: metrics.approvedUpiCount,
    rejectedUpiCount: metrics.rejectedUpiCount,
    totalSubscribers: metrics.totalSubscribers,
    upiProofs,
    subscribers: metrics.subscribers,
    overview,
    liveSessions,
    announcements,
    participants,
    questions,
    moderationHistory,
    caseStudies,
    analytics,
    auditLogs,
    courseSupportTickets: [],
  };
}

export async function revokeSubscriberProAsOwner(subscriberId: string): Promise<
  | { ok: true; dashboard: OwnerDashboardData }
  | { ok: false; code: string; error: string; status: number }
> {
  const existing = loadSubscriberById(subscriberId);
  if (!existing) {
    return {
      ok: false,
      code: 'SUBSCRIBER_NOT_FOUND',
      error: 'Subscriber record was not found.',
      status: 404,
    };
  }

  const now = new Date().toISOString();
  saveSubscriberRecord(
    withDerivedFields({
      ...existing,
      plan: 'free',
      status: 'expired',
      isLiveSubscription: false,
      nextBillingAt: null,
      currentPeriodEnd: new Date(Date.now() - 1000).toISOString(),
      cancelAtCycleEnd: false,
      lastError: 'PRATIBHA PRO access revoked by owner.',
      updatedAt: now,
    }),
  );
  recordOwnerAuditLog({
    actorEmail: getEffectiveConfiguredOwnerEmail() || 'owner',
    actionType: 'REVOKE_PRO_ACCESS',
    targetType: 'subscriber',
    targetId: subscriberId,
    detailsSummary: `Revoked PRATIBHA PRO access for ${subscriberId}.`,
  });
  return { ok: true, dashboard: await getOwnerDashboardSnapshot() };
}
