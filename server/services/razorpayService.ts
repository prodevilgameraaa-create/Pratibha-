import crypto from 'node:crypto';

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  planId: string;
  annualPlanId: string;
  webhookSecret: string;
}

export function getRazorpayConfig(): RazorpayConfig {
  return {
    keyId: process.env.RAZORPAY_KEY_ID?.trim() ?? '',
    keySecret: process.env.RAZORPAY_KEY_SECRET?.trim() ?? '',
    planId: process.env.RAZORPAY_PLAN_ID?.trim() ?? '',
    annualPlanId: process.env.RAZORPAY_ANNUAL_PLAN_ID?.trim() ?? '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? '',
  };
}

export function isLiveRazorpayConfigured(): boolean {
  const cfg = getRazorpayConfig();
  return Boolean(cfg.keyId && cfg.keySecret);
}

export function isRazorpaySubscriptionPlanConfigured(billingCycle: 'monthly' | 'annual'): boolean {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) return false;
  return billingCycle === 'annual' ? Boolean(cfg.annualPlanId) : Boolean(cfg.planId);
}

export function timingSafeHexEquals(expectedHex: string, receivedHex: string): boolean {
  if (!expectedHex || !receivedHex) return false;
  const cleanExpected = expectedHex.trim().toLowerCase();
  const cleanReceived = receivedHex.trim().toLowerCase();
  if (!/^[a-f0-9]+$/.test(cleanExpected) || !/^[a-f0-9]+$/.test(cleanReceived)) {
    return false;
  }
  const a = Buffer.from(cleanExpected, 'hex');
  const b = Buffer.from(cleanReceived, 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayPaymentSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  keySecret?: string;
}): boolean {
  const secret = params.keySecret ?? getRazorpayConfig().keySecret;
  if (!secret || !params.paymentId || !params.subscriptionId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.paymentId}|${params.subscriptionId}`)
    .digest('hex');
  return timingSafeHexEquals(expected, params.signature);
}

export function verifyRazorpayOrderSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret?: string;
}): boolean {
  const secret = params.keySecret ?? getRazorpayConfig().keySecret;
  if (!secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  return timingSafeHexEquals(expected, params.signature);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: Buffer | string;
  signature: string;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret ?? getRazorpayConfig().webhookSecret;
  if (!secret || !params.signature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(params.rawBody)
    .digest('hex');
  return timingSafeHexEquals(expected, params.signature);
}

function getBasicAuthHeader(cfg: RazorpayConfig): string {
  return `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`;
}

export interface RazorpaySubscriptionRemote {
  id: string;
  status: string;
  current_end?: number | null;
  charge_at?: number | null;
  plan_id?: string;
}

export interface RazorpayOrderRemote {
  id: string;
  entity?: string;
  amount: number;
  amount_paid?: number;
  currency: string;
  receipt?: string;
  status: string;
  notes?: Record<string, string>;
}

export interface RazorpayPaymentRemote {
  id: string;
  order_id?: string | null;
  subscription_id?: string | null;
  amount: number;
  currency: string;
  status: string;
  captured?: boolean;
  error_description?: string | null;
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RazorpayOrderRemote> {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) {
    throw new Error('Razorpay live merchant credentials are not configured.');
  }

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: getBasicAuthHeader(cfg),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(params.amountPaise),
      currency: params.currency ?? 'INR',
      receipt: params.receipt.slice(0, 40),
      notes: params.notes,
    }),
  });

  const data = (await response.json().catch(() => null)) as
    | (RazorpayOrderRemote & { error?: { description?: string } })
    | null;

  if (!response.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Failed to create Razorpay order.');
  }
  return data;
}

export async function fetchRazorpayOrder(orderId: string): Promise<RazorpayOrderRemote> {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) {
    throw new Error('Razorpay live merchant credentials are not configured.');
  }
  const safeId = encodeURIComponent(orderId);
  const response = await fetch(`https://api.razorpay.com/v1/orders/${safeId}`, {
    method: 'GET',
    headers: { Authorization: getBasicAuthHeader(cfg) },
  });
  const data = (await response.json().catch(() => null)) as
    | (RazorpayOrderRemote & { error?: { description?: string } })
    | null;
  if (!response.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Unable to verify order status with Razorpay.');
  }
  return data;
}

export async function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPaymentRemote> {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) {
    throw new Error('Razorpay live merchant credentials are not configured.');
  }
  const safeId = encodeURIComponent(paymentId);
  const response = await fetch(`https://api.razorpay.com/v1/payments/${safeId}`, {
    method: 'GET',
    headers: { Authorization: getBasicAuthHeader(cfg) },
  });
  const data = (await response.json().catch(() => null)) as
    | (RazorpayPaymentRemote & { error?: { description?: string } })
    | null;
  if (!response.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Unable to verify payment status with Razorpay.');
  }
  return data;
}

export async function createRazorpaySubscription(params: {
  subscriberId: string;
  billingCycle?: 'monthly' | 'annual';
}): Promise<RazorpaySubscriptionRemote> {
  const cfg = getRazorpayConfig();
  const billingCycle = params.billingCycle ?? 'monthly';
  const planId = billingCycle === 'annual' ? cfg.annualPlanId : cfg.planId;
  if (!cfg.keyId || !cfg.keySecret || !planId) {
    throw new Error('Razorpay live subscription plan credentials are not configured.');
  }

  const response = await fetch('https://api.razorpay.com/v1/subscriptions', {
    method: 'POST',
    headers: {
      Authorization: getBasicAuthHeader(cfg),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      plan_id: planId,
      total_count: billingCycle === 'annual' ? 10 : 120,
      quantity: 1,
      customer_notify: 0,
      notes: {
        subscriberId: params.subscriberId,
        billingCycle,
        product: 'PRATIBHA PRO',
        merchant_phone: process.env.MERCHANT_PAYMENT_PHONE?.trim() || '7800973502',
      },
    }),
  });

  const data = (await response.json().catch(() => null)) as
    | (RazorpaySubscriptionRemote & { error?: { description?: string } })
    | null;

  if (!response.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Failed to create Razorpay subscription.');
  }
  return data;
}

export async function fetchRazorpaySubscription(
  subscriptionId: string,
): Promise<RazorpaySubscriptionRemote> {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) {
    throw new Error('Razorpay live merchant credentials are not configured.');
  }

  const safeId = encodeURIComponent(subscriptionId);
  const response = await fetch(`https://api.razorpay.com/v1/subscriptions/${safeId}`, {
    method: 'GET',
    headers: {
      Authorization: getBasicAuthHeader(cfg),
    },
  });

  const data = (await response.json().catch(() => null)) as
    | (RazorpaySubscriptionRemote & { error?: { description?: string } })
    | null;

  if (!response.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Unable to verify subscription status with Razorpay.');
  }
  return data;
}

export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd = true,
): Promise<RazorpaySubscriptionRemote> {
  const cfg = getRazorpayConfig();
  if (!cfg.keyId || !cfg.keySecret) {
    throw new Error('Razorpay live merchant credentials are not configured.');
  }

  const safeId = encodeURIComponent(subscriptionId);
  const response = await fetch(`https://api.razorpay.com/v1/subscriptions/${safeId}/cancel`, {
    method: 'POST',
    headers: {
      Authorization: getBasicAuthHeader(cfg),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0 }),
  });

  const data = (await response.json().catch(() => null)) as
    | (RazorpaySubscriptionRemote & { error?: { description?: string } })
    | null;

  if (!response.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Unable to cancel subscription with Razorpay.');
  }
  return data;
}
