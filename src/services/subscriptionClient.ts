import {
  getInMemoryAuthToken,
  getInMemorySessionToken,
  setInMemorySessionToken,
} from './aiClient.ts';
import type { BillingCycle } from '../lib/pricingAndCouponRules.ts';
import type { UpiAppOption } from '../lib/subscriptionRules.ts';
import type {
  PaymentConfigInfo,
  PricingQuote,
  SubscriptionState,
  UpiPaymentProof,
} from '../types/pratibha.ts';

export class BillingApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'BILLING_ERROR', status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface StatusResponse {
  serverTime?: string;
  subscription: SubscriptionState;
  paymentConfig: PaymentConfigInfo;
}

export interface CheckoutResponse {
  mode: 'live';
  checkoutType?: 'order' | 'subscription';
  keyId: string;
  subscriptionId?: string;
  orderId?: string;
  currency?: string;
  amountInr: number;
  amountPaise?: number;
  quote?: PricingQuote;
  subscription: SubscriptionState;
}

async function requestBilling<T>(
  path: string,
  options?: { method?: 'GET' | 'POST'; body?: unknown; headers?: Record<string, string> },
): Promise<T & { subscription?: SubscriptionState; sessionToken?: string }> {
  const headers: Record<string, string> = { ...(options?.headers ?? {}) };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getInMemorySessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const authToken = getInMemoryAuthToken();
  if (authToken) {
    headers['x-pratibha-auth'] = authToken;
  }

  const res = await fetch(path, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const json = (await res.json().catch(() => null)) as
    | (T & { ok: true; subscription?: SubscriptionState; sessionToken?: string })
    | { ok: false; code?: string; error?: string }
    | null;

  if (!res.ok || !json || !json.ok) {
    const err = json && !json.ok ? json : null;
    throw new BillingApiError(
      err?.error || `Subscription request failed (${res.status}).`,
      err?.code || 'BILLING_ERROR',
      res.status,
    );
  }

  if (typeof json.sessionToken === 'string' && json.sessionToken) {
    setInMemorySessionToken(json.sessionToken);
  }

  return json;
}

export async function fetchSubscriptionStatus(): Promise<StatusResponse> {
  const res = await requestBilling<StatusResponse>('/api/subscription/status', {
    method: 'GET',
  });
  return {
    serverTime: res.serverTime ?? res.subscription.serverTime,
    subscription: res.subscription,
    paymentConfig: res.paymentConfig,
  };
}

export async function quoteSubscriptionPricing(payload: {
  billingCycle: BillingCycle;
  couponCode?: string;
}): Promise<PricingQuote> {
  const res = await requestBilling<{ quote: PricingQuote }>('/api/subscription/quote', {
    method: 'POST',
    body: {
      billingCycle: payload.billingCycle,
      couponCode: payload.couponCode ?? '',
    },
  });
  return res.quote;
}

export async function createSubscriptionCheckout(payload?: {
  billingCycle?: BillingCycle;
  couponCode?: string;
}): Promise<CheckoutResponse> {
  return requestBilling<CheckoutResponse>('/api/subscription/checkout', {
    method: 'POST',
    body: {
      billingCycle: payload?.billingCycle ?? 'monthly',
      couponCode: payload?.couponCode ?? '',
    },
  });
}

export async function submitUpiPaymentProofClient(payload: {
  utr: string;
  payerApp: UpiAppOption;
  payerName: string;
  billingCycle?: BillingCycle;
  couponCode?: string;
}): Promise<{ subscription: SubscriptionState; proof: UpiPaymentProof }> {
  const res = await requestBilling<{ subscription: SubscriptionState; proof: UpiPaymentProof }>(
    '/api/subscription/upi/submit',
    {
      method: 'POST',
      body: {
        utr: payload.utr,
        payerApp: payload.payerApp,
        payerName: payload.payerName,
        billingCycle: payload.billingCycle ?? 'monthly',
        couponCode: payload.couponCode ?? '',
      },
    },
  );
  return { subscription: res.subscription, proof: res.proof };
}

export async function verifyLiveRazorpayPayment(payload: {
  razorpay_payment_id: string;
  razorpay_subscription_id?: string;
  razorpay_order_id?: string;
  razorpay_signature: string;
}): Promise<SubscriptionState> {
  const res = await requestBilling<{ subscription: SubscriptionState }>(
    '/api/subscription/verify',
    {
      method: 'POST',
      body: payload,
    },
  );
  return res.subscription;
}

export async function cancelProSubscription(immediate = false): Promise<SubscriptionState> {
  const res = await requestBilling<{ subscription: SubscriptionState }>(
    '/api/subscription/cancel',
    {
      method: 'POST',
      body: { immediate },
    },
  );
  return res.subscription;
}

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const win = window as unknown as { Razorpay?: unknown };
  if (win.Razorpay) return Promise.resolve(true);

  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(Boolean((window as unknown as { Razorpay?: unknown }).Razorpay));
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }
  return razorpayScriptPromise;
}
