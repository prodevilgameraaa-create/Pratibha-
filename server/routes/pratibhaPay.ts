import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PratibhaPayStatus } from '../../src/lib/pratibhaPayRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import {
  checkOfficialGooglePayAuthorization,
  connectGooglePayMerchant,
  createMerchantAccount,
  createPratibhaPayOrder,
  deleteMerchantAccount,
  disconnectMerchantAccount,
  fetchGooglePayTransactionDetailsFromGoogle,
  getActivePaymentMode,
  getGooglePayQrBinary,
  getOwnerPayDashboardSnapshot,
  getPratibhaPayOrderForSubscriber,
  getPratibhaPayPublicConfig,
  initiateDirectGooglePayOrder,
  listMerchantAccounts,
  listPaymentActivityLogs,
  manualReviewPaymentTransactionAsOwner,
  markTransactionRefundedAsOwner,
  processIncomingPaymentEvent,
  reconcilePratibhaPayOrders,
  reconnectMerchantAccount,
  resetGooglePayQrToDefault,
  saveGooglePayQrUpload,
  setDefaultMerchantAccount,
  simulateTestPaymentEvent,
  submitOrderUtrForTwoStepVerification,
  testMerchantAccountConnection,
  updateMerchantAccount,
  verifyMerchantAccountConnection,
  type TestSimulationScenario,
} from '../services/pratibhaPayService.ts';
import { getOrCreateSubscriberSession } from '../services/subscriptionStore.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const pratibhaPayRouter = Router();

const payPublicLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

const payOwnerLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

/**
 * Raw-body webhook listener mounted BEFORE express.json() in server.ts.
 * Verifies HMAC signature, replay protection, order match, exact amount & currency.
 */
export function handlePratibhaPayWebhook(req: Request, res: Response): void {
  const provider = String(req.params.provider || 'google_pay_provider').trim().toLowerCase();
  const rawBuffer = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}), 'utf8');
  const rawBody = rawBuffer.toString('utf8');

  const sigHeader = String(
    req.headers['x-pratibha-signature'] || req.headers['x-razorpay-signature'] || '',
  ).trim();

  // Reject stale replayed webhooks if x-pratibha-timestamp header is supplied (>5 min skew)
  const tsHeader = String(req.headers['x-pratibha-timestamp'] || '').trim();
  if (tsHeader) {
    const tsMs = /^\d+$/.test(tsHeader) ? Number(tsHeader) * (tsHeader.length <= 10 ? 1000 : 1) : Date.parse(tsHeader);
    if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
      res.status(401).json({
        ok: false,
        code: 'WEBHOOK_TIMESTAMP_EXPIRED',
        error: 'Webhook timestamp outside replay protection window.',
      });
      return;
    }
  }

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    res.status(400).json({
      ok: false,
      code: 'MALFORMED_WEBHOOK_JSON',
      error: 'Invalid JSON webhook payload.',
    });
    return;
  }

  // Support both native PRATIBHA PAY payload and Razorpay webhook envelope
  const rzpPayload =
    parsed.payload && typeof parsed.payload === 'object'
      ? ((parsed.payload as Record<string, unknown>).payment as Record<string, unknown> | undefined)
          ?.entity as Record<string, unknown> | undefined
      : undefined;

  const eventId = String(
    req.headers['x-razorpay-event-id'] ||
      parsed.eventId ||
      parsed.event_id ||
      `evt_${Date.now()}`,
  );
  const eventName = String(parsed.eventName || parsed.event || 'payment.webhook');
  const orderId = String(
    parsed.orderId || parsed.order_id || rzpPayload?.order_id || '',
  ).trim();
  const txRef = String(
    parsed.transactionReference || parsed.transaction_reference || rzpPayload?.id || '',
  ).trim();
  const amountPaise = Number(parsed.amountPaise ?? parsed.amount_paise ?? rzpPayload?.amount ?? 0);
  const currency = String(parsed.currency || rzpPayload?.currency || 'INR');

  let incomingStatus: PratibhaPayStatus = 'UNDER_REVIEW';
  const rawStatus = String(parsed.status || '').toUpperCase();
  if (
    rawStatus === 'SUCCESS' ||
    rawStatus === 'VERIFIED' ||
    rawStatus === 'FAILED' ||
    rawStatus === 'REJECTED' ||
    rawStatus === 'CANCELLED' ||
    rawStatus === 'REFUNDED' ||
    rawStatus === 'PROCESSING' ||
    rawStatus === 'PAYMENT_PENDING' ||
    rawStatus === 'UNDER_REVIEW'
  ) {
    incomingStatus = rawStatus;
  } else if (rawStatus === 'REVERSED' || rawStatus === 'CHARGEBACK') {
    incomingStatus = 'REFUNDED';
  } else if (eventName === 'payment.captured' || eventName === 'order.paid') {
    incomingStatus = 'SUCCESS';
  } else if (eventName === 'payment.failed') {
    incomingStatus = 'FAILED';
  } else if (
    eventName === 'refund.processed' ||
    eventName === 'payment.refunded' ||
    eventName === 'payment.reversed'
  ) {
    incomingStatus = 'REFUNDED';
  }

  const mode = parsed.mode === 'test' && getActivePaymentMode() === 'test' ? 'test' : 'live';

  const result = processIncomingPaymentEvent({
    provider,
    rawBody,
    signatureHeader: sigHeader,
    mode,
    eventId,
    eventName,
    orderId,
    transactionReference: txRef,
    amountPaise,
    currency,
    incomingStatus,
    paymentMethod: typeof parsed.paymentMethod === 'string' ? parsed.paymentMethod : undefined,
    customerId:
      typeof parsed.customerId === 'string'
        ? parsed.customerId
        : typeof parsed.customer_id === 'string'
          ? parsed.customer_id
          : null,
    merchantRecipient:
      typeof parsed.merchantRecipient === 'string'
        ? parsed.merchantRecipient
        : typeof parsed.merchant_recipient === 'string'
          ? parsed.merchant_recipient
          : null,
  });

  res.status(result.status).json(result);
}

// Public customer checkout config (zero secrets)
pratibhaPayRouter.get('/pay/config', payPublicLimiter, (_req: Request, res: Response) => {
  res.json({ ok: true, config: getPratibhaPayPublicConfig() });
});

// Serves exact untouched Google Pay QR image bytes (PNG/JPEG/WebP only, zero SVG/HTML)
pratibhaPayRouter.get('/pay/gpay-qr', payPublicLimiter, (_req: Request, res: Response) => {
  const qr = getGooglePayQrBinary();
  if (!qr) {
    res.status(404).json({ ok: false, code: 'QR_NOT_FOUND', error: 'No Google Pay QR image uploaded yet.' });
    return;
  }
  res.setHeader('Content-Type', qr.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', String(qr.buffer.length));
  res.end(qr.buffer);
});

// Customer generates unique PRATIBHA PAY order with server-calculated pricing & coupon
pratibhaPayRouter.post('/pay/orders', payPublicLimiter, async (req: Request, res: Response) => {
  try {
    const authUser = getAuthenticatedUserFromRequest(req);
    const { record, sessionToken } = await getOrCreateSubscriberSession(req, res);
    const result = createPratibhaPayOrder({
      subscriberId: record.subscriberId,
      userId: authUser?.id ?? null,
      customerEmail: authUser?.email ?? null,
      customerName: authUser?.displayName ?? null,
      billingCycle: req.body?.billingCycle,
      couponCode: req.body?.couponCode,
      paymentMethod: req.body?.paymentMethod,
      merchantAccountId: req.body?.merchantAccountId,
    });
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    res.status(201).json({ ok: true, order: result.order, sessionToken });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'ORDER_CREATE_FAILED',
      error: 'Unable to create PRATIBHA PAY order right now.',
    });
  }
});

// Customer checks their own order status
pratibhaPayRouter.get('/pay/orders/:orderId', payPublicLimiter, async (req: Request, res: Response) => {
  try {
    const { record } = await getOrCreateSubscriberSession(req);
    const order = getPratibhaPayOrderForSubscriber(String(req.params.orderId), record.subscriberId);
    if (!order) {
      res.status(404).json({ ok: false, code: 'ORDER_NOT_FOUND', error: 'Order not found.' });
      return;
    }
    res.json({ ok: true, order });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'ORDER_LOOKUP_FAILED',
      error: 'Unable to fetch payment order status.',
    });
  }
});

// Customer requests official Google Pay India Payment Request API payload (only when merchant configured)
pratibhaPayRouter.post(
  '/pay/orders/:orderId/initiate-gpay',
  payPublicLimiter,
  async (req: Request, res: Response) => {
    try {
      const { record } = await getOrCreateSubscriberSession(req);
      const originUrl =
        (process.env.APP_URL || '').trim() ||
        `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      const result = initiateDirectGooglePayOrder({
        orderId: String(req.params.orderId),
        subscriberId: record.subscriberId,
        originUrl,
      });
      if (!result.ok) {
        const fail = result as {
          ok: false;
          code: string;
          status: number;
          error: string;
          missingCredentials: string[];
          docsUrl: string;
        };
        res.status(fail.status).json(fail);
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({
        ok: false,
        code: 'GPAY_INIT_FAILED',
        error: 'Unable to prepare Google Pay merchant payment request.',
      });
    }
  },
);

// Customer submits UTR/RRN for an order -> triggers strict backend two-step verification
pratibhaPayRouter.post(
  '/pay/orders/:orderId/submit-utr',
  payPublicLimiter,
  async (req: Request, res: Response) => {
    try {
      const { record } = await getOrCreateSubscriberSession(req);
      const result = await submitOrderUtrForTwoStepVerification({
        orderId: String(req.params.orderId),
        subscriberId: record.subscriberId,
        utr: req.body?.utr,
        payerDisplayName: req.body?.payerDisplayName,
      });
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }
      res.status(result.status === 'REJECTED' ? 400 : 200).json(result);
    } catch {
      res.status(500).json({
        ok: false,
        code: 'UTR_VERIFICATION_ERROR',
        error: 'Unable to submit UTR for verification right now.',
      });
    }
  },
);

// Owner Payment Control Centre Dashboard
pratibhaPayRouter.get('/owner/pay/dashboard', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const dashboard = getOwnerPayDashboardSnapshot({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      mode: typeof req.query.mode === 'string' ? req.query.mode : undefined,
      range: typeof req.query.range === 'string' ? req.query.range : undefined,
      method: typeof req.query.method === 'string' ? req.query.method : undefined,
      plan: typeof req.query.plan === 'string' ? req.query.plan : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
    });
    res.json({ ok: true, dashboard });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'PAY_DASHBOARD_FAILED',
      error: 'Unable to load PRATIBHA PAY dashboard.',
    });
  }
});

pratibhaPayRouter.get('/owner/pay/accounts', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  res.json({ ok: true, accounts: listMerchantAccounts() });
});

pratibhaPayRouter.post('/owner/pay/accounts', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const result = createMerchantAccount(req.body, session.ownerEmail);
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.status(201).json({ ok: true, account: result.account, accounts: result.accounts });
});

pratibhaPayRouter.patch('/owner/pay/accounts/:id', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const result = updateMerchantAccount(String(req.params.id), req.body ?? {}, session.ownerEmail);
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({ ok: true, account: result.account, accounts: result.accounts });
});

pratibhaPayRouter.post(
  '/owner/pay/google-pay/connect',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const result = await connectGooglePayMerchant(req.body ?? {}, session.ownerEmail);
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    res.status(result.created ? 201 : 200).json(result);
  },
);

// Honest official Google Pay merchant/provider authorization status check (never fakes login)
pratibhaPayRouter.post(
  '/owner/pay/google-pay/authorize',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const result = checkOfficialGooglePayAuthorization(session.ownerEmail);
    res.json(result);
  },
);

// Upload / replace owner Google Pay QR image (exact untouched PNG/JPEG/WebP bytes, max 2 MB)
pratibhaPayRouter.post(
  '/owner/pay/gpay-qr',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const result = saveGooglePayQrUpload({
      dataUrl: req.body?.dataUrl,
      fileName: req.body?.fileName,
      upiId: req.body?.upiId,
      actorEmail: session.ownerEmail,
    });
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    res.status(200).json({ ok: true, qr: result.qr });
  },
);

// Remove custom uploaded QR and restore default attached QR
pratibhaPayRouter.delete(
  '/owner/pay/gpay-qr',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const result = resetGooglePayQrToDefault(session.ownerEmail);
    res.json(result);
  },
);

pratibhaPayRouter.post('/owner/pay/accounts/:id/default', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const result = setDefaultMerchantAccount(String(req.params.id), session.ownerEmail);
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({ ok: true, account: result.account, accounts: result.accounts });
});

pratibhaPayRouter.post('/owner/pay/accounts/:id/verify', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const result = verifyMerchantAccountConnection(String(req.params.id), session.ownerEmail);
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({ ok: true, account: result.account, accounts: result.accounts });
});

pratibhaPayRouter.post(
  '/owner/pay/accounts/:id/test-connection',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const result = await testMerchantAccountConnection(String(req.params.id), session.ownerEmail);
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    res.json(result);
  },
);

pratibhaPayRouter.post(
  '/owner/pay/orders/:orderId/verify-gpay',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const result = await fetchGooglePayTransactionDetailsFromGoogle(
      String(req.params.orderId),
      session.ownerEmail,
    );
    if (!result.ok) {
      const fail = result as { ok: false; status: number; code: string; error: string };
      res.status(fail.status).json(fail);
      return;
    }
    res.json(result);
  },
);

pratibhaPayRouter.post('/owner/pay/accounts/:id/disconnect', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const result = disconnectMerchantAccount(String(req.params.id), session.ownerEmail);
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({ ok: true, account: result.account, accounts: result.accounts });
});

pratibhaPayRouter.post('/owner/pay/accounts/:id/reconnect', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const result = await reconnectMerchantAccount(String(req.params.id), session.ownerEmail);
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json(result);
});

pratibhaPayRouter.get('/owner/pay/activity-logs', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const limit = Number(req.query.limit ?? 100);
  res.json({ ok: true, logs: listPaymentActivityLogs(Number.isFinite(limit) ? limit : 100) });
});

pratibhaPayRouter.delete('/owner/pay/accounts/:id', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const result = deleteMerchantAccount(String(req.params.id), session.ownerEmail);
  if (!result.ok) {
    const fail = result as { ok: false; code: string; error: string; status: number };
    res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
    return;
  }
  res.json({ ok: true, accounts: result.accounts });
});

pratibhaPayRouter.post('/owner/pay/reconcile', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  const out = reconcilePratibhaPayOrders(session.ownerEmail);
  res.json({ ok: true, ...out });
});

pratibhaPayRouter.post(
  '/owner/pay/transactions/:id/review',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const rawDecision = String(req.body?.decision || '');
    if (rawDecision !== 'approve' && rawDecision !== 'reject' && rawDecision !== 'reverse') {
      res.status(400).json({
        ok: false,
        code: 'INVALID_DECISION',
        error: 'Decision must be approve, reject, or reverse.',
      });
      return;
    }
    const result = manualReviewPaymentTransactionAsOwner({
      transactionId: String(req.params.id),
      decision: rawDecision,
      bankRecordChecked: req.body?.bankRecordChecked === true,
      actualVerifiedUtr:
        typeof req.body?.actualVerifiedUtr === 'string' ? req.body.actualVerifiedUtr : undefined,
      receivedAmountInr:
        typeof req.body?.receivedAmountInr === 'number'
          ? req.body.receivedAmountInr
          : typeof req.body?.receivedAmountInr === 'string' && req.body.receivedAmountInr.trim()
            ? Number(req.body.receivedAmountInr)
            : undefined,
      reviewNote: typeof req.body?.reviewNote === 'string' ? req.body.reviewNote : undefined,
      actorEmail: session.ownerEmail,
    });
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    res.json(result);
  },
);

pratibhaPayRouter.post(
  '/owner/pay/transactions/:id/refund',
  payOwnerLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;
    const result = markTransactionRefundedAsOwner(String(req.params.id), session.ownerEmail);
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    res.json({ ok: true, dashboard: result.dashboard });
  },
);

const ALLOWED_SIM_SCENARIOS: readonly TestSimulationScenario[] = [
  'success',
  'failed',
  'cancelled',
  'wrong_amount',
  'wrong_customer',
  'duplicate_ref',
  'duplicate',
  'invalid_signature',
  'refund',
  'expired',
];

pratibhaPayRouter.post('/owner/pay/test/simulate', payOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  if (getActivePaymentMode() === 'live') {
    res.status(403).json({
      ok: false,
      code: 'SIMULATOR_DISABLED_IN_LIVE_MODE',
      error: 'Test Mode simulator is strictly disabled while Live Mode is active.',
    });
    return;
  }
  const rawScenario = String(req.body?.scenario || 'success') as TestSimulationScenario;
  if (!ALLOWED_SIM_SCENARIOS.includes(rawScenario)) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_SCENARIO',
      error: 'Select a valid Test Mode simulation scenario.',
    });
    return;
  }
  try {
    const out = simulateTestPaymentEvent({
      scenario: rawScenario,
      billingCycle: req.body?.billingCycle,
      couponCode: req.body?.couponCode,
      paymentMethod: req.body?.paymentMethod,
      merchantAccountId: req.body?.merchantAccountId,
      actorEmail: session.ownerEmail,
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({
      ok: false,
      code: 'SIMULATION_FAILED',
      error: err instanceof Error ? err.message : 'Test simulation failed.',
    });
  }
});
