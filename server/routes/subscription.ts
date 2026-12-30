import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  formatInr,
  getPlanConfig,
  normalizeBillingCycle,
  type BillingCycle,
} from '../../src/lib/pricingAndCouponRules.ts';
import {
  canActivateLiveSubscription,
  PRO_MONTHLY_PRICE_INR,
  VALID_UPI_APPS,
  type UpiAppOption,
} from '../../src/lib/subscriptionRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  computeServerPricingQuote,
  recordCouponRedemption,
} from '../services/couponService.ts';
import { getDb } from '../services/db.ts';
import { emitSubscriptionEventNotification } from '../services/pulseService.ts';
import {
  cancelRazorpaySubscription,
  createRazorpayOrder,
  createRazorpaySubscription,
  fetchRazorpayPayment,
  fetchRazorpaySubscription,
  getRazorpayConfig,
  isLiveRazorpayConfigured,
  isRazorpaySubscriptionPlanConfigured,
  verifyRazorpayOrderSignature,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpayService.ts';
import {
  addBillingCycleIso,
  addPaymentHistoryEntry,
  findAndUpdateByProviderSubscriptionId,
  getOrCreateSubscriberSession,
  listUpiProofsForAdmin,
  reviewUpiProofAsAdmin,
  submitUpiPaymentProof,
  toPublicSubscriptionState,
  updateSubscriberRecord,
} from '../services/subscriptionStore.ts';
import { getMerchantPaymentPhone, getPublicPaymentConfig } from '../services/upiService.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const subscriptionRouter = Router();

const billingRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
});

const adminRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
});

function isSameOriginRequest(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') {
    return true;
  }
  try {
    const originHost = new URL(originHeader).host;
    const forwardedHost = req.headers['x-forwarded-host'];
    const hostHeader =
      (typeof forwardedHost === 'string' && forwardedHost.split(',')[0].trim()) ||
      req.headers.host ||
      '';
    return Boolean(originHost && hostHeader && originHost === hostHeader);
  } catch {
    return false;
  }
}

function rejectCrossOrigin(req: Request, res: Response): boolean {
  if (!isSameOriginRequest(req)) {
    res.status(403).json({
      ok: false,
      code: 'FORBIDDEN_ORIGIN',
      error: 'Cross-origin billing requests are not permitted.',
    });
    return true;
  }
  return false;
}

subscriptionRouter.get('/subscription/status', async (req: Request, res: Response) => {
  try {
    const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);
    const pubState = toPublicSubscriptionState(record);
    res.json({
      ok: true,
      serverTime: pubState.serverTime,
      subscription: pubState,
      paymentConfig: getPublicPaymentConfig(),
      sessionToken,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'SUBSCRIPTION_STATUS_ERROR',
      error: 'Unable to load subscription status right now.',
    });
  }
});

/**
 * Authoritative server-side quote endpoint for Monthly (₹299) and Annual (₹2,499) plans
 * plus single case-insensitive coupon validation (IST-aware).
 */
subscriptionRouter.post(
  '/subscription/quote',
  billingRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    try {
      const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = computeServerPricingQuote({
        billingCycle: body.billingCycle,
        couponCode: body.couponCode,
        subscriberId: record.subscriberId,
        userId: record.userId ?? null,
      });

      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({
          ok: false,
          code: fail.code,
          error: fail.error,
        });
        return;
      }

      const { couponId: _hiddenCouponId, ...publicQuote } = result.quote;
      res.json({
        ok: true,
        quote: publicQuote,
        sessionToken,
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'QUOTE_FAILED',
        error: 'Unable to calculate pricing right now.',
      });
    }
  },
);

/**
 * Server-side checkout creation:
 * - Recalculates final payable amount in integer paise on the server (NEVER trusts frontend discounts/amounts).
 * - Creates a Razorpay Order (`order_...`) when a coupon is applied OR no recurring plan ID is configured for that cycle.
 * - Uses Razorpay Subscription (`sub_...`) only when no coupon discount overrides the recurring plan price and the plan ID is configured.
 */
subscriptionRouter.post(
  '/subscription/checkout',
  billingRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const billingCycle = normalizeBillingCycle(body.billingCycle);
    const plan = getPlanConfig(billingCycle);

    if (!isLiveRazorpayConfigured()) {
      const rawCoupon = typeof body.couponCode === 'string' ? body.couponCode.trim() : '';
      let summary = `${plan.label}: ${formatInr(plan.priceInr)}`;
      if (rawCoupon) {
        const quoteRes = computeServerPricingQuote({
          billingCycle,
          couponCode: rawCoupon,
        });
        if (!quoteRes.ok) {
          const fail = quoteRes as { ok: false; code: string; error: string; status: number };
          res.status(fail.status).json({
            ok: false,
            code: fail.code,
            error: fail.error,
          });
          return;
        }
        if (quoteRes.quote.couponCode) {
          summary = `${plan.label} with ${quoteRes.quote.couponCode}: ${formatInr(quoteRes.quote.finalAmountInr)}`;
        }
      }
      res.status(503).json({
        ok: false,
        code: 'PAYMENTS_NOT_CONFIGURED',
        error: `Automated Razorpay checkout requires approved merchant credentials on the server. You can pay via UPI to ${getMerchantPaymentPhone()} below and submit your UTR for verification (${summary}).`,
      });
      return;
    }

    try {
      const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);
      if (record.hasProAccess && record.status === 'active') {
        res.status(409).json({
          ok: false,
          code: 'ALREADY_SUBSCRIBED',
          error: 'PRATIBHA PRO is already active on this workspace.',
        });
        return;
      }

      // Always recalculate exact price & validate coupon on the server
      const quoteRes = computeServerPricingQuote({
        billingCycle,
        couponCode: body.couponCode,
        subscriberId: record.subscriberId,
        userId: record.userId ?? null,
      });
      if (!quoteRes.ok) {
        const fail = quoteRes as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({
          ok: false,
          code: fail.code,
          error: fail.error,
        });
        return;
      }
      const quote = quoteRes.quote;
      const cfg = getRazorpayConfig();
      const db = getDb();
      const now = new Date().toISOString();

      // Use Razorpay Subscription ONLY when no coupon modifies price AND planId is configured
      if (!quote.couponCode && isRazorpaySubscriptionPlanConfigured(billingCycle)) {
        const remote = await createRazorpaySubscription({
          subscriberId: record.subscriberId,
          billingCycle,
        });
        const updated = await updateSubscriberRecord(record.subscriberId, (cur) => ({
          ...cur,
          mode: 'live',
          provider: 'razorpay',
          billingCycle,
          lastCouponCode: null,
          status: cur.hasProAccess ? cur.status : 'pending_checkout',
          providerSubscriptionId: remote.id,
          pendingCheckoutId: remote.id,
          pendingCheckoutCreatedAt: now,
          lastError: null,
        }));

        res.json({
          ok: true,
          mode: 'live',
          checkoutType: 'subscription',
          keyId: cfg.keyId,
          subscriptionId: remote.id,
          amountInr: quote.finalAmountInr,
          amountPaise: quote.finalAmountPaise,
          quote: {
            billingCycle: quote.billingCycle,
            planLabel: quote.planLabel,
            durationDays: quote.durationDays,
            originalAmountPaise: quote.originalAmountPaise,
            originalAmountInr: quote.originalAmountInr,
            couponCode: quote.couponCode,
            discountPercent: quote.discountPercent,
            discountAmountPaise: quote.discountAmountPaise,
            discountAmountInr: quote.discountAmountInr,
            finalAmountPaise: quote.finalAmountPaise,
            finalAmountInr: quote.finalAmountInr,
          },
          subscription: toPublicSubscriptionState(updated),
          sessionToken,
        });
        return;
      }

      // Otherwise create a server-verified Razorpay Order with exact discounted paise amount
      const localOrderId = `ord_${crypto.randomBytes(6).toString('hex')}`;
      const remoteOrder = await createRazorpayOrder({
        amountPaise: quote.finalAmountPaise,
        currency: 'INR',
        receipt: localOrderId,
        notes: {
          localOrderId,
          subscriberId: record.subscriberId,
          billingCycle: quote.billingCycle,
          couponCode: quote.couponCode ?? '',
          discountPercent: String(quote.discountPercent),
          product: 'PRATIBHA PRO',
        },
      });

      db.prepare(`
        INSERT INTO payment_orders (
          id, provider_order_id, subscriber_id, user_id, billing_cycle,
          original_amount_paise, coupon_id, coupon_code, discount_percent,
          discount_amount_paise, final_amount_paise, currency, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', 'created', ?, ?)
      `).run(
        localOrderId,
        remoteOrder.id,
        record.subscriberId,
        record.userId ?? null,
        quote.billingCycle,
        quote.originalAmountPaise,
        quote.couponId,
        quote.couponCode,
        quote.discountPercent,
        quote.discountAmountPaise,
        quote.finalAmountPaise,
        now,
        now,
      );

      const updated = await updateSubscriberRecord(record.subscriberId, (cur) => ({
        ...cur,
        mode: 'live',
        provider: 'razorpay',
        billingCycle: quote.billingCycle,
        lastCouponCode: quote.couponCode ?? cur.lastCouponCode ?? null,
        status: cur.hasProAccess ? cur.status : 'pending_checkout',
        providerSubscriptionId: remoteOrder.id,
        pendingCheckoutId: remoteOrder.id,
        pendingCheckoutCreatedAt: now,
        lastError: null,
      }));

      res.json({
        ok: true,
        mode: 'live',
        checkoutType: 'order',
        keyId: cfg.keyId,
        orderId: remoteOrder.id,
        amountInr: quote.finalAmountInr,
        amountPaise: quote.finalAmountPaise,
        currency: 'INR',
        quote: {
          billingCycle: quote.billingCycle,
          planLabel: quote.planLabel,
          durationDays: quote.durationDays,
          originalAmountPaise: quote.originalAmountPaise,
          originalAmountInr: quote.originalAmountInr,
          couponCode: quote.couponCode,
          discountPercent: quote.discountPercent,
          discountAmountPaise: quote.discountAmountPaise,
          discountAmountInr: quote.discountAmountInr,
          finalAmountPaise: quote.finalAmountPaise,
          finalAmountInr: quote.finalAmountInr,
        },
        subscription: toPublicSubscriptionState(updated),
        sessionToken,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        code: 'CHECKOUT_CREATE_FAILED',
        error: err instanceof Error ? err.message : 'Unable to start subscription checkout.',
      });
    }
  },
);

subscriptionRouter.post(
  '/subscription/upi/submit',
  billingRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawUtr = typeof body.utr === 'string' ? body.utr : '';
    const rawApp = typeof body.payerApp === 'string' ? body.payerApp.trim() : '';
    const payerName = typeof body.payerName === 'string' ? body.payerName.trim() : '';
    const billingCycle = normalizeBillingCycle(body.billingCycle);
    const couponCode = typeof body.couponCode === 'string' ? body.couponCode : '';

    const validApp = (VALID_UPI_APPS as readonly string[]).includes(rawApp)
      ? (rawApp as UpiAppOption)
      : null;

    if (!validApp) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_UPI_APP',
        error: 'Please select which UPI app you used to complete your transfer.',
      });
      return;
    }

    try {
      const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);
      if (record.hasProAccess && record.status === 'active') {
        res.status(409).json({
          ok: false,
          code: 'ALREADY_SUBSCRIBED',
          error: 'PRATIBHA PRO is already active on this workspace.',
        });
        return;
      }

      const result = await submitUpiPaymentProof({
        subscriberId: record.subscriberId,
        userId: record.userId ?? null,
        utr: rawUtr,
        payerApp: validApp,
        payerName,
        billingCycle,
        couponCode,
      });

      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({
          ok: false,
          code: fail.code,
          error: fail.error,
        });
        return;
      }

      res.status(201).json({
        ok: true,
        proof: result.proof,
        subscription: toPublicSubscriptionState(result.record),
        sessionToken,
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'UPI_SUBMIT_FAILED',
        error: 'Unable to submit your UPI payment reference right now.',
      });
    }
  },
);

subscriptionRouter.post(
  '/subscription/admin/proofs',
  adminRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    if (!(await authorizeOwnerRequest(req, res))) return;

    try {
      const proofs = await listUpiProofsForAdmin();
      res.json({ ok: true, proofs });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'ADMIN_LIST_FAILED',
        error: 'Unable to load submitted UPI payment proofs.',
      });
    }
  },
);

subscriptionRouter.post(
  '/subscription/admin/review',
  adminRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    if (!(await authorizeOwnerRequest(req, res))) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const proofId = typeof body.proofId === 'string' ? body.proofId.trim() : '';
    const decision =
      body.decision === 'approve' || body.decision === 'reject' ? body.decision : null;
    const rejectionReason =
      typeof body.rejectionReason === 'string' ? body.rejectionReason.trim() : undefined;

    if (!proofId || !decision) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REVIEW_REQUEST',
        error: 'Proof ID and decision (approve or reject) are required.',
      });
      return;
    }

    try {
      const result = await reviewUpiProofAsAdmin({
        proofId,
        decision,
        rejectionReason,
      });
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({
          ok: false,
          code: fail.code,
          error: fail.error,
        });
        return;
      }

      res.json({
        ok: true,
        proof: result.proof,
        proofs: result.proofs,
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'ADMIN_REVIEW_FAILED',
        error: 'Unable to review UPI payment proof right now.',
      });
    }
  },
);

/**
 * Verifies BOTH Razorpay Orders (`order_id|payment_id|signature`) AND Subscriptions (`payment_id|subscription_id|signature`).
 * Strictly verifies signature, fetches authoritative provider status and amount, checks idempotency,
 * activates PRO for 30 days (monthly) or 365 days (annual), and records coupon redemption ONLY upon capture.
 */
subscriptionRouter.post(
  '/subscription/verify',
  billingRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;

    if (!isLiveRazorpayConfigured()) {
      res.status(400).json({
        ok: false,
        code: 'LIVE_PAYMENTS_NOT_CONFIGURED',
        error: 'Live Razorpay merchant credentials are not configured on the server.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const paymentId = typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const orderId = typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const subscriptionId =
      typeof body.razorpay_subscription_id === 'string' ? body.razorpay_subscription_id.trim() : '';
    const signature = typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

    if (!paymentId || !signature || (!orderId && !subscriptionId)) {
      res.status(400).json({
        ok: false,
        code: 'MISSING_PAYMENT_PROOF',
        error: 'Payment verification requires payment ID, signature, and order or subscription ID.',
      });
      return;
    }

    try {
      const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);

      if (record.processedPaymentIds.includes(paymentId)) {
        res.json({
          ok: true,
          duplicateIgnored: true,
          subscription: toPublicSubscriptionState(record),
          sessionToken,
        });
        return;
      }

      // ---- Branch A: Server-verified Razorpay Order (Annual / Coupon / One-time) ----
      if (orderId) {
        const db = getDb();
        const orderRow = db
          .prepare('SELECT * FROM payment_orders WHERE provider_order_id = ? LIMIT 1')
          .get(orderId) as
          | {
              id: string;
              provider_order_id: string;
              subscriber_id: string;
              user_id: string | null;
              billing_cycle: BillingCycle;
              original_amount_paise: number;
              coupon_id: string | null;
              coupon_code: string | null;
              discount_percent: number;
              discount_amount_paise: number;
              final_amount_paise: number;
              currency: string;
              status: string;
            }
          | undefined;

        if (!orderRow || orderRow.subscriber_id !== record.subscriberId) {
          res.status(403).json({
            ok: false,
            code: 'ORDER_MISMATCH',
            error: 'Order reference does not match your pending checkout session.',
          });
          return;
        }

        const sigValid = verifyRazorpayOrderSignature({
          orderId,
          paymentId,
          signature,
        });
        if (!sigValid) {
          db.prepare("UPDATE payment_orders SET status = 'failed', failure_reason = ?, updated_at = ? WHERE id = ?").run(
            'Invalid signature',
            new Date().toISOString(),
            orderRow.id,
          );
          await updateSubscriberRecord(record.subscriberId, (cur) => ({
            ...cur,
            status: cur.hasProAccess ? cur.status : 'payment_failed',
            isLiveSubscription: cur.hasProAccess ? cur.isLiveSubscription : false,
            lastError: 'Payment signature could not be verified.',
          }));
          res.status(403).json({
            ok: false,
            code: 'INVALID_PAYMENT_SIGNATURE',
            error: 'Payment signature verification failed. Pro access was not enabled.',
          });
          return;
        }

        const remotePayment = await fetchRazorpayPayment(paymentId);
        const amountMatches =
          Number(remotePayment.amount) === Number(orderRow.final_amount_paise) &&
          String(remotePayment.currency || '').toUpperCase() === 'INR';
        const statusCaptured =
          String(remotePayment.status || '').toLowerCase() === 'captured' ||
          remotePayment.captured === true;

        if (!amountMatches || !statusCaptured) {
          const reason = !amountMatches
            ? 'Captured amount does not match server order total.'
            : `Payment provider reported status "${remotePayment.status}".`;
          db.prepare("UPDATE payment_orders SET status = 'failed', failure_reason = ?, updated_at = ? WHERE id = ?").run(
            reason,
            new Date().toISOString(),
            orderRow.id,
          );
          const failed = await updateSubscriberRecord(record.subscriberId, (cur) => ({
            ...cur,
            plan: cur.hasProAccess ? cur.plan : 'free',
            status: cur.hasProAccess ? cur.status : 'payment_failed',
            isLiveSubscription: cur.hasProAccess ? cur.isLiveSubscription : false,
            lastError: reason,
          }));
          res.status(402).json({
            ok: false,
            code: 'PAYMENT_NOT_CAPTURED',
            error: `${reason} Pro access remains locked.`,
            subscription: toPublicSubscriptionState(failed),
          });
          return;
        }

        const nowMs = Date.now();
        const now = new Date(nowMs).toISOString();
        const billingCycle = normalizeBillingCycle(orderRow.billing_cycle);
        const periodEndIso = addBillingCycleIso(billingCycle, record.currentPeriodEnd, nowMs);

        db.prepare(
          "UPDATE payment_orders SET status = 'paid', provider_payment_id = ?, failure_reason = NULL, updated_at = ? WHERE id = ?",
        ).run(paymentId, now, orderRow.id);

        if (orderRow.coupon_code) {
          recordCouponRedemption({
            couponId: orderRow.coupon_id,
            couponCode: orderRow.coupon_code,
            subscriberId: record.subscriberId,
            userId: orderRow.user_id ?? record.userId ?? null,
            billingCycle,
            originalAmountInr: orderRow.original_amount_paise / 100,
            discountPercent: orderRow.discount_percent,
            discountAmountInr: orderRow.discount_amount_paise / 100,
            finalAmountInr: orderRow.final_amount_paise / 100,
            paymentReference: paymentId,
            paymentProvider: 'razorpay',
            redeemedAt: now,
          });
        }

        const cycleLabel = billingCycle === 'annual' ? 'Annual (365d)' : 'Monthly (30d)';
        const couponNote = orderRow.coupon_code ? ` · Coupon ${orderRow.coupon_code}` : '';
        const updated = await updateSubscriberRecord(record.subscriberId, (cur) => {
          const withHistory = addPaymentHistoryEntry(cur, {
            providerPaymentId: paymentId,
            providerSubscriptionId: orderId,
            amountInr: orderRow.final_amount_paise / 100,
            status: 'captured',
            mode: 'live',
            description: `PRATIBHA PRO ${cycleLabel}${couponNote} verified via Razorpay`,
            recordedAt: now,
            billingCycle,
            originalAmountInr: orderRow.original_amount_paise / 100,
            couponCode: orderRow.coupon_code,
            discountPercent: orderRow.discount_percent,
            discountAmountInr: orderRow.discount_amount_paise / 100,
          });
          return {
            ...withHistory,
            plan: 'pro',
            status: 'active',
            mode: 'live',
            isLiveSubscription: true,
            billingCycle,
            lastCouponCode: orderRow.coupon_code ?? cur.lastCouponCode ?? null,
            provider: 'razorpay',
            providerSubscriptionId: orderId,
            pendingCheckoutId: null,
            nextBillingAt: periodEndIso,
            currentPeriodStart:
              cur.hasProAccess && cur.currentPeriodStart ? cur.currentPeriodStart : now,
            currentPeriodEnd: periodEndIso,
            cancelAtCycleEnd: false,
            lastError: null,
          };
        });

        emitSubscriptionEventNotification({
          subscriberId: record.subscriberId,
          userId: updated.userId ?? null,
          event: 'activated',
          billingCycle,
          amountInr: orderRow.final_amount_paise / 100,
          periodEndIso,
          referenceId: paymentId,
        }).catch(() => undefined);

        res.json({
          ok: true,
          subscription: toPublicSubscriptionState(updated),
          sessionToken,
        });
        return;
      }

      // ---- Branch B: Server-verified Razorpay Subscription (Recurring without coupon override) ----
      if (record.providerSubscriptionId && record.providerSubscriptionId !== subscriptionId) {
        res.status(403).json({
          ok: false,
          code: 'SUBSCRIPTION_MISMATCH',
          error: 'Subscription reference does not match your pending checkout session.',
        });
        return;
      }

      const signatureValid = verifyRazorpayPaymentSignature({
        paymentId,
        subscriptionId,
        signature,
      });

      if (!signatureValid) {
        await updateSubscriberRecord(record.subscriberId, (cur) => ({
          ...cur,
          status: cur.hasProAccess ? cur.status : 'payment_failed',
          isLiveSubscription: cur.hasProAccess ? cur.isLiveSubscription : false,
          lastError: 'Payment signature could not be verified.',
        }));
        res.status(403).json({
          ok: false,
          code: 'INVALID_PAYMENT_SIGNATURE',
          error: 'Payment signature verification failed. Pro access was not enabled.',
        });
        return;
      }

      const remote = await fetchRazorpaySubscription(subscriptionId);
      const allowed = canActivateLiveSubscription({
        livePaymentsConfigured: true,
        signatureValid,
        providerStatus: remote.status,
        mode: 'live',
      });

      if (!allowed) {
        const failed = await updateSubscriberRecord(record.subscriberId, (cur) => ({
          ...cur,
          plan: 'free',
          status: 'payment_failed',
          isLiveSubscription: false,
          lastError: `Payment provider reported status "${remote.status}".`,
        }));
        res.status(402).json({
          ok: false,
          code: 'PROVIDER_NOT_ACTIVE',
          error: `Subscription status from provider is "${remote.status}". Pro access remains locked.`,
          subscription: toPublicSubscriptionState(failed),
        });
        return;
      }

      const billingCycle = normalizeBillingCycle(record.billingCycle);
      const planCfg = getPlanConfig(billingCycle);
      const periodEndIso =
        typeof remote.current_end === 'number' && remote.current_end > 0
          ? new Date(remote.current_end * 1000).toISOString()
          : addBillingCycleIso(billingCycle, record.currentPeriodEnd);
      const nextBillingIso =
        typeof remote.charge_at === 'number' && remote.charge_at > 0
          ? new Date(remote.charge_at * 1000).toISOString()
          : periodEndIso;

      const updated = await updateSubscriberRecord(record.subscriberId, (cur) => {
        const withHistory = addPaymentHistoryEntry(cur, {
          providerPaymentId: paymentId,
          providerSubscriptionId: subscriptionId,
          amountInr: planCfg.priceInr,
          status: 'captured',
          mode: 'live',
          description: `PRATIBHA PRO ${planCfg.label} verified via Razorpay`,
          recordedAt: new Date().toISOString(),
          billingCycle,
          originalAmountInr: planCfg.priceInr,
          couponCode: null,
          discountPercent: 0,
          discountAmountInr: 0,
        });
        return {
          ...withHistory,
          plan: 'pro',
          status: 'active',
          mode: 'live',
          isLiveSubscription: true,
          billingCycle,
          provider: 'razorpay',
          providerSubscriptionId: subscriptionId,
          pendingCheckoutId: null,
          nextBillingAt: nextBillingIso,
          currentPeriodStart:
            cur.hasProAccess && cur.currentPeriodStart
              ? cur.currentPeriodStart
              : new Date().toISOString(),
          currentPeriodEnd: periodEndIso,
          cancelAtCycleEnd: false,
          lastError: null,
        };
      });

      res.json({
        ok: true,
        subscription: toPublicSubscriptionState(updated),
        sessionToken,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        code: 'VERIFY_FAILED',
        error: err instanceof Error ? err.message : 'Unable to verify payment right now.',
      });
    }
  },
);

subscriptionRouter.post(
  '/subscription/cancel',
  billingRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;

    try {
      const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);
      if (
        !record.isLiveSubscription ||
        record.plan !== 'pro' ||
        (record.status !== 'active' && record.status !== 'cancelled')
      ) {
        res.status(400).json({
          ok: false,
          code: 'NO_ACTIVE_SUBSCRIPTION',
          error: 'No active PRATIBHA PRO subscription found to cancel.',
        });
        return;
      }

      if (
        record.provider === 'razorpay' &&
        record.providerSubscriptionId &&
        record.providerSubscriptionId.startsWith('sub_')
      ) {
        await cancelRazorpaySubscription(record.providerSubscriptionId, true);
      }

      const updated = await updateSubscriberRecord(record.subscriberId, (cur) => ({
        ...cur,
        plan: 'pro',
        status: 'cancelled',
        nextBillingAt: null,
        cancelAtCycleEnd: true,
        lastError: null,
      }));

      emitSubscriptionEventNotification({
        subscriberId: record.subscriberId,
        userId: updated.userId ?? null,
        event: 'cancelled',
        billingCycle: normalizeBillingCycle(updated.billingCycle),
        periodEndIso: updated.currentPeriodEnd,
        referenceId: `cancel_${record.providerSubscriptionId || Date.now()}`,
      }).catch(() => undefined);

      res.json({
        ok: true,
        subscription: toPublicSubscriptionState(updated),
        sessionToken,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        code: 'CANCEL_FAILED',
        error: err instanceof Error ? err.message : 'Unable to cancel subscription right now.',
      });
    }
  },
);

export async function handleRazorpayWebhook(req: Request, res: Response): Promise<void> {
  const signatureHeader = req.headers['x-razorpay-signature'];
  const signature = typeof signatureHeader === 'string' ? signatureHeader.trim() : '';
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');

  if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
    res.status(401).json({
      ok: false,
      code: 'INVALID_WEBHOOK_SIGNATURE',
      error: 'Webhook signature could not be verified.',
    });
    return;
  }

  try {
    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
    const eventIdHeader = req.headers['x-razorpay-event-id'];
    const eventPayload = JSON.parse(rawBody.toString('utf8')) as {
      event?: string;
      payload?: {
        subscription?: {
          entity?: { id?: string; current_end?: number; charge_at?: number; notes?: Record<string, string> };
        };
        order?: {
          entity?: { id?: string; amount?: number; notes?: Record<string, string> };
        };
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            subscription_id?: string;
            amount?: number;
            error_description?: string;
          };
        };
      };
    };

    const eventName = eventPayload.event ?? '';
    const eventId =
      typeof eventIdHeader === 'string' && eventIdHeader.trim()
        ? eventIdHeader.trim()
        : `hash_${payloadHash}`;

    const db = getDb();
    const existingEvent = db
      .prepare('SELECT event_id FROM payment_webhook_events WHERE event_id = ? LIMIT 1')
      .get(eventId) as { event_id?: string } | undefined;

    if (existingEvent) {
      res.json({ ok: true, duplicateIgnored: true });
      return;
    }

    db.prepare(`
      INSERT INTO payment_webhook_events (event_id, event_name, provider, payload_hash, received_at)
      VALUES (?, ?, 'razorpay', ?, ?)
    `).run(eventId, eventName, payloadHash, new Date().toISOString());

    const subEntity = eventPayload.payload?.subscription?.entity;
    const orderEntity = eventPayload.payload?.order?.entity;
    const payEntity = eventPayload.payload?.payment?.entity;
    const providerOrderId = orderEntity?.id || payEntity?.order_id || '';
    const providerSubId = subEntity?.id || payEntity?.subscription_id || '';

    // Handle Order-based payment webhooks (captured / order.paid / payment.failed)
    if (providerOrderId && (eventName === 'payment.captured' || eventName === 'order.paid' || eventName === 'payment.failed')) {
      const orderRow = db
        .prepare('SELECT * FROM payment_orders WHERE provider_order_id = ? LIMIT 1')
        .get(providerOrderId) as
        | {
            id: string;
            subscriber_id: string;
            user_id: string | null;
            billing_cycle: BillingCycle;
            original_amount_paise: number;
            coupon_id: string | null;
            coupon_code: string | null;
            discount_percent: number;
            discount_amount_paise: number;
            final_amount_paise: number;
          }
        | undefined;

      if (orderRow) {
        const now = new Date().toISOString();
        const billingCycle = normalizeBillingCycle(orderRow.billing_cycle);
        const payId = payEntity?.id || `wh_ord_${providerOrderId}_${eventName}`;

        if (eventName === 'payment.failed') {
          db.prepare("UPDATE payment_orders SET status = 'failed', failure_reason = ?, updated_at = ? WHERE id = ?").run(
            payEntity?.error_description || 'Payment failed',
            now,
            orderRow.id,
          );
          await updateSubscriberRecord(orderRow.subscriber_id, (cur) => {
            const withHistory = addPaymentHistoryEntry(cur, {
              providerPaymentId: payId,
              providerSubscriptionId: providerOrderId,
              amountInr: orderRow.final_amount_paise / 100,
              status: 'failed',
              mode: 'live',
              description: `Razorpay payment failed (${billingCycle})`,
              recordedAt: now,
              billingCycle,
              originalAmountInr: orderRow.original_amount_paise / 100,
              couponCode: orderRow.coupon_code,
              discountPercent: orderRow.discount_percent,
              discountAmountInr: orderRow.discount_amount_paise / 100,
            });
            return {
              ...withHistory,
              plan: cur.hasProAccess ? cur.plan : 'free',
              status: cur.hasProAccess ? cur.status : 'payment_failed',
              lastError: 'Payment failed. Pro access was not activated.',
            };
          });
        } else {
          // Verify exact captured amount against authoritative server order total before activating PRO
          if (
            typeof payEntity?.amount === 'number' &&
            payEntity.amount !== orderRow.final_amount_paise
          ) {
            db.prepare(
              "UPDATE payment_orders SET status = 'failed', failure_reason = ?, updated_at = ? WHERE id = ?",
            ).run('Webhook amount mismatch with server order total.', now, orderRow.id);
            await updateSubscriberRecord(orderRow.subscriber_id, (cur) => ({
              ...cur,
              plan: cur.hasProAccess ? cur.plan : 'free',
              status: cur.hasProAccess ? cur.status : 'payment_failed',
              isLiveSubscription: cur.hasProAccess ? cur.isLiveSubscription : false,
              lastError: 'Captured webhook amount did not match order total. Pro access was not activated.',
            }));
            res.status(400).json({ ok: false, code: 'WEBHOOK_AMOUNT_MISMATCH' });
            return;
          }

          db.prepare(
            "UPDATE payment_orders SET status = 'paid', provider_payment_id = ?, failure_reason = NULL, updated_at = ? WHERE id = ?",
          ).run(payId, now, orderRow.id);

          if (orderRow.coupon_code) {
            recordCouponRedemption({
              couponId: orderRow.coupon_id,
              couponCode: orderRow.coupon_code,
              subscriberId: orderRow.subscriber_id,
              userId: orderRow.user_id,
              billingCycle,
              originalAmountInr: orderRow.original_amount_paise / 100,
              discountPercent: orderRow.discount_percent,
              discountAmountInr: orderRow.discount_amount_paise / 100,
              finalAmountInr: orderRow.final_amount_paise / 100,
              paymentReference: payId,
              paymentProvider: 'razorpay',
              redeemedAt: now,
            });
          }

          await updateSubscriberRecord(orderRow.subscriber_id, (cur) => {
            if (cur.processedPaymentIds.includes(payId)) return cur;
            const periodEnd = addBillingCycleIso(billingCycle, cur.currentPeriodEnd);
            const withHistory = addPaymentHistoryEntry(cur, {
              providerPaymentId: payId,
              providerSubscriptionId: providerOrderId,
              amountInr: orderRow.final_amount_paise / 100,
              status: 'captured',
              mode: 'live',
              description: `Razorpay webhook: ${eventName} (${billingCycle})`,
              recordedAt: now,
              billingCycle,
              originalAmountInr: orderRow.original_amount_paise / 100,
              couponCode: orderRow.coupon_code,
              discountPercent: orderRow.discount_percent,
              discountAmountInr: orderRow.discount_amount_paise / 100,
            });
            return {
              ...withHistory,
              plan: 'pro',
              status: 'active',
              mode: 'live',
              isLiveSubscription: true,
              billingCycle,
              lastCouponCode: orderRow.coupon_code ?? cur.lastCouponCode ?? null,
              currentPeriodStart:
                cur.hasProAccess && cur.currentPeriodStart ? cur.currentPeriodStart : now,
              currentPeriodEnd: periodEnd,
              nextBillingAt: periodEnd,
              cancelAtCycleEnd: false,
              lastError: null,
            };
          });
        }
        res.json({ ok: true });
        return;
      }
    }

    // Handle refund webhooks for both order-based and subscription-based Razorpay payments
    if (eventName === 'refund.processed' || eventName === 'payment.refunded') {
      const refundedPaymentId = payEntity?.id || '';
      const now = new Date().toISOString();
      if (refundedPaymentId) {
        const orderRow = db
          .prepare('SELECT id, subscriber_id, billing_cycle, final_amount_paise FROM payment_orders WHERE provider_payment_id = ? LIMIT 1')
          .get(refundedPaymentId) as
          | { id: string; subscriber_id: string; billing_cycle: BillingCycle; final_amount_paise: number }
          | undefined;
        if (orderRow) {
          db.prepare("UPDATE payment_orders SET status = 'refunded', refunded_at = ?, updated_at = ? WHERE id = ?").run(
            now,
            now,
            orderRow.id,
          );
          await updateSubscriberRecord(orderRow.subscriber_id, (cur) => {
            const refundEntryId = `rf_${refundedPaymentId}`;
            const withHistory = addPaymentHistoryEntry(cur, {
              providerPaymentId: refundEntryId,
              providerSubscriptionId: orderRow.id,
              amountInr: orderRow.final_amount_paise / 100,
              status: 'refunded',
              mode: 'live',
              description: `Razorpay refund processed (${orderRow.billing_cycle})`,
              recordedAt: now,
              billingCycle: orderRow.billing_cycle,
            });
            return {
              ...withHistory,
              plan: 'free',
              status: 'expired',
              isLiveSubscription: false,
              nextBillingAt: null,
              currentPeriodEnd: new Date(Date.now() - 1000).toISOString(),
              lastError: 'Payment was refunded. Pro access has been revoked.',
            };
          });
          res.json({ ok: true, refunded: true });
          return;
        }
      }
      res.json({ ok: true, ignored: true });
      return;
    }

    if (!providerSubId) {
      res.json({ ok: true, ignored: true });
      return;
    }

    const updatedSub = await findAndUpdateByProviderSubscriptionId(providerSubId, (cur) => {
      const billingCycle = normalizeBillingCycle(subEntity?.notes?.billingCycle ?? cur.billingCycle);
      const planCfg = getPlanConfig(billingCycle);
      const paidInr =
        typeof payEntity?.amount === 'number' && payEntity.amount > 0
          ? payEntity.amount / 100
          : planCfg.priceInr || PRO_MONTHLY_PRICE_INR;

      if (eventName === 'subscription.activated' || eventName === 'subscription.charged') {
        const payId = payEntity?.id || `wh_${providerSubId}_${eventName}_${eventId}`;
        const periodEnd =
          typeof subEntity?.current_end === 'number' && subEntity.current_end > 0
            ? new Date(subEntity.current_end * 1000).toISOString()
            : addBillingCycleIso(billingCycle, cur.currentPeriodEnd);
        const nextCharge =
          typeof subEntity?.charge_at === 'number' && subEntity.charge_at > 0
            ? new Date(subEntity.charge_at * 1000).toISOString()
            : periodEnd;

        const withHistory = addPaymentHistoryEntry(cur, {
          providerPaymentId: payId,
          providerSubscriptionId: providerSubId,
          amountInr: paidInr,
          status: 'captured',
          mode: 'live',
          description: `Razorpay webhook: ${eventName} (${planCfg.label})`,
          recordedAt: new Date().toISOString(),
          billingCycle,
          originalAmountInr: paidInr,
          couponCode: null,
          discountPercent: 0,
          discountAmountInr: 0,
        });
        return {
          ...withHistory,
          plan: 'pro',
          status: 'active',
          mode: 'live',
          isLiveSubscription: true,
          billingCycle,
          currentPeriodStart:
            cur.hasProAccess && cur.currentPeriodStart
              ? cur.currentPeriodStart
              : new Date().toISOString(),
          currentPeriodEnd: periodEnd,
          nextBillingAt: nextCharge,
          cancelAtCycleEnd: false,
          lastError: null,
        };
      }

      if (eventName === 'subscription.cancelled') {
        return {
          ...cur,
          status: 'cancelled',
          cancelAtCycleEnd: true,
          nextBillingAt: null,
        };
      }

      if (eventName === 'subscription.expired' || eventName === 'subscription.halted') {
        return {
          ...cur,
          plan: 'free',
          status: eventName === 'subscription.expired' ? 'expired' : 'payment_failed',
          nextBillingAt: null,
          currentPeriodEnd: new Date(Date.now() - 1000).toISOString(),
          lastError: `Subscription updated by Razorpay (${eventName}).`,
        };
      }

      if (eventName === 'payment.failed') {
        const payId = payEntity?.id || `wh_fail_${eventId}`;
        const withHistory = addPaymentHistoryEntry(cur, {
          providerPaymentId: payId,
          providerSubscriptionId: providerSubId,
          amountInr: paidInr,
          status: 'failed',
          mode: 'live',
          description: 'Razorpay payment failed webhook',
          recordedAt: new Date().toISOString(),
          billingCycle,
        });
        return {
          ...withHistory,
          plan: cur.hasProAccess ? cur.plan : 'free',
          status: cur.hasProAccess ? cur.status : 'payment_failed',
          lastError: 'Renewal payment failed. Please update your payment method.',
        };
      }

      return cur;
    });

    if (updatedSub) {
      const cycle = normalizeBillingCycle(updatedSub.billingCycle);
      if (eventName === 'subscription.activated' || eventName === 'subscription.charged') {
        emitSubscriptionEventNotification({
          subscriberId: updatedSub.subscriberId,
          userId: updatedSub.userId ?? null,
          event: 'activated',
          billingCycle: cycle,
          periodEndIso: updatedSub.currentPeriodEnd,
          referenceId: eventId,
        }).catch(() => undefined);
      } else if (eventName === 'subscription.cancelled') {
        emitSubscriptionEventNotification({
          subscriberId: updatedSub.subscriberId,
          userId: updatedSub.userId ?? null,
          event: 'cancelled',
          billingCycle: cycle,
          periodEndIso: updatedSub.currentPeriodEnd,
          referenceId: eventId,
        }).catch(() => undefined);
      } else if (eventName === 'subscription.expired') {
        emitSubscriptionEventNotification({
          subscriberId: updatedSub.subscriberId,
          userId: updatedSub.userId ?? null,
          event: 'expired',
          billingCycle: cycle,
          referenceId: eventId,
        }).catch(() => undefined);
      } else if (eventName === 'subscription.halted' || eventName === 'payment.failed') {
        emitSubscriptionEventNotification({
          subscriberId: updatedSub.subscriberId,
          userId: updatedSub.userId ?? null,
          event: 'payment_failed',
          billingCycle: cycle,
          referenceId: eventId,
        }).catch(() => undefined);
      }
    }

    res.json({ ok: true });
  } catch {
    res.status(400).json({ ok: false, code: 'INVALID_WEBHOOK_PAYLOAD' });
  }
}
