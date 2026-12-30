import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatInr,
  getPlanConfig,
  PRO_ANNUAL_PRICE_INR,
  PRO_MONTHLY_PRICE_INR,
  type BillingCycle,
} from '../lib/pricingAndCouponRules.ts';
import { getEffectiveServerNowMs } from '../lib/subscriptionCountdown.ts';
import type { UpiAppOption } from '../lib/subscriptionRules.ts';
import {
  BillingApiError,
  cancelProSubscription,
  createSubscriptionCheckout,
  fetchSubscriptionStatus,
  loadRazorpayCheckoutScript,
  submitUpiPaymentProofClient,
  verifyLiveRazorpayPayment,
} from '../services/subscriptionClient.ts';
import type { PaymentConfigInfo, SubscriptionState } from '../types/pratibha.ts';

interface SubscriptionContextValue {
  subscription: SubscriptionState;
  paymentConfig: PaymentConfigInfo;
  loading: boolean;
  busy: boolean;
  error: string | null;
  serverTime: string | null;
  getServerNowMs: () => number;
  clearError: () => void;
  refreshSubscription: () => Promise<void>;
  startUpgradeCheckout: (options?: {
    billingCycle?: BillingCycle;
    couponCode?: string;
  }) => Promise<void>;
  submitUpiProof: (payload: {
    utr: string;
    payerApp: UpiAppOption;
    payerName: string;
    billingCycle?: BillingCycle;
    couponCode?: string;
  }) => Promise<boolean>;
  cancelSubscription: (immediate?: boolean) => Promise<void>;
}

const DEFAULT_SUBSCRIPTION: SubscriptionState = {
  subscriberId: '',
  plan: 'free',
  status: 'free',
  mode: 'live',
  isLiveSubscription: false,
  livePaymentsConfigured: false,
  hasProAccess: false,
  monthlyPriceInr: PRO_MONTHLY_PRICE_INR,
  annualPriceInr: PRO_ANNUAL_PRICE_INR,
  billingCycle: null,
  lastCouponCode: null,
  provider: 'razorpay',
  providerSubscriptionId: null,
  nextBillingAt: null,
  currentPeriodEnd: null,
  cancelAtCycleEnd: false,
  lastError: null,
  paymentHistory: [],
  pendingUpiProof: null,
  updatedAt: '',
};

const DEFAULT_PAYMENT_CONFIG: PaymentConfigInfo = {
  payeePhone: '7800973502',
  payeeName: 'PRATIBHA PRO',
  upiId: null,
  upiUri: null,
  razorpayConfigured: false,
  razorpayAnnualSubscriptionConfigured: false,
  monthlyPriceInr: PRO_MONTHLY_PRICE_INR,
  annualPriceInr: PRO_ANNUAL_PRICE_INR,
};

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [subscription, setSubscription] = useState<SubscriptionState>(DEFAULT_SUBSCRIPTION);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigInfo>(DEFAULT_PAYMENT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverTime, setServerTime] = useState<string | null>(null);
  const serverAnchorRef = useRef<{ serverMs: number; perfMs: number } | null>(null);

  const syncServerClock = useCallback((nextServerTime?: string | null) => {
    if (!nextServerTime) return;
    const parsed = Date.parse(nextServerTime);
    if (!Number.isFinite(parsed)) return;
    const perfNow = typeof performance !== 'undefined' ? performance.now() : 0;
    serverAnchorRef.current = { serverMs: parsed, perfMs: perfNow };
    setServerTime(nextServerTime);
  }, []);

  const getServerNowMs = useCallback((): number => {
    const anchor = serverAnchorRef.current;
    if (anchor) {
      const perfNow = typeof performance !== 'undefined' ? performance.now() : anchor.perfMs;
      return getEffectiveServerNowMs({
        serverTimeMs: anchor.serverMs,
        anchorPerfMs: anchor.perfMs,
        currentPerfMs: perfNow,
      });
    }
    return Date.now();
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const refreshSubscription = useCallback(async () => {
    try {
      const res = await fetchSubscriptionStatus();
      syncServerClock(res.subscription.serverTime ?? res.serverTime);
      setSubscription(res.subscription);
      setPaymentConfig(res.paymentConfig);
    } catch (err) {
      if (err instanceof BillingApiError) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [syncServerClock]);

  useEffect(() => {
    void refreshSubscription();
  }, [refreshSubscription]);

  // Re-verify subscription with server the moment active countdown reaches zero
  useEffect(() => {
    if (
      !subscription.hasProAccess ||
      !subscription.isLiveSubscription ||
      subscription.mode !== 'live' ||
      !subscription.currentPeriodEnd
    ) {
      return;
    }
    const endMs = Date.parse(subscription.currentPeriodEnd);
    if (!Number.isFinite(endMs)) return;

    const remainingMs = endMs - getServerNowMs();
    if (remainingMs <= 0) {
      void refreshSubscription();
      return;
    }

    // Cap single setTimeout to 24h (browser max safe 32-bit timeout is ~24.8 days)
    const maxChunkMs = 24 * 60 * 60 * 1000;
    const delayMs = remainingMs > maxChunkMs ? maxChunkMs : remainingMs + 150;
    const timer = window.setTimeout(() => {
      void refreshSubscription();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    subscription.hasProAccess,
    subscription.isLiveSubscription,
    subscription.mode,
    subscription.currentPeriodEnd,
    serverTime,
    getServerNowMs,
    refreshSubscription,
  ]);

  // Re-sync with authoritative server time when tab regains visibility/focus
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshSubscription();
      }
    };
    const onFocus = () => {
      void refreshSubscription();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshSubscription]);

  const startUpgradeCheckout = useCallback(
    async (options?: { billingCycle?: BillingCycle; couponCode?: string }) => {
      const billingCycle = options?.billingCycle ?? 'monthly';
      const couponCode = options?.couponCode ?? '';
      setError(null);
      setBusy(true);
      try {
        const checkout = await createSubscriptionCheckout({ billingCycle, couponCode });
        setSubscription(checkout.subscription);

        if (!checkout.keyId || (!checkout.subscriptionId && !checkout.orderId)) {
          throw new BillingApiError(
            'Missing Razorpay checkout parameters.',
            'CHECKOUT_INVALID',
            502,
          );
        }

        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded) {
          throw new BillingApiError(
            'Unable to load Razorpay Checkout script. Please check your network and retry.',
            'RAZORPAY_SCRIPT_FAILED',
            502,
          );
        }

        const RazorpayCtor = (
          window as unknown as {
            Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;

        const plan = getPlanConfig(billingCycle);
        const appliedNote = checkout.quote?.couponCode
          ? ` (Coupon ${checkout.quote.couponCode})`
          : '';
        const checkoutOpts: Record<string, unknown> = {
          key: checkout.keyId,
          name: 'PRATIBHA PRO',
          description: `${plan.label} — ${formatInr(checkout.amountInr)}${appliedNote}`,
          theme: { color: '#7C3AED' },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_subscription_id?: string;
            razorpay_order_id?: string;
            razorpay_signature: string;
          }) => {
            try {
              const verified = await verifyLiveRazorpayPayment(response);
              syncServerClock(verified.serverTime);
              setSubscription(verified);
            } catch (verifyErr) {
              setError(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Payment verification failed. Pro access was not enabled.',
              );
            }
          },
          modal: {
            ondismiss: () => {
              void refreshSubscription();
            },
          },
        };

        if (checkout.checkoutType === 'order' && checkout.orderId) {
          checkoutOpts.order_id = checkout.orderId;
          checkoutOpts.amount = checkout.amountPaise;
          checkoutOpts.currency = checkout.currency ?? 'INR';
        } else if (checkout.subscriptionId) {
          checkoutOpts.subscription_id = checkout.subscriptionId;
        }

        await new Promise<void>((resolve) => {
          const origHandler = checkoutOpts.handler as (res: Record<string, string>) => Promise<void>;
          checkoutOpts.handler = async (res: Record<string, string>) => {
            await origHandler(res);
            resolve();
          };
          checkoutOpts.modal = {
            ondismiss: () => {
              void refreshSubscription();
              resolve();
            },
          };
          const rzp = new RazorpayCtor(checkoutOpts);
          rzp.open();
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to complete subscription checkout.',
        );
        await refreshSubscription();
      } finally {
        setBusy(false);
      }
    },
    [refreshSubscription],
  );

  const submitUpiProof = useCallback(
    async (payload: {
      utr: string;
      payerApp: UpiAppOption;
      payerName: string;
      billingCycle?: BillingCycle;
      couponCode?: string;
    }) => {
      setError(null);
      setBusy(true);
      try {
        const res = await submitUpiPaymentProofClient(payload);
        setSubscription(res.subscription);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to submit UPI reference.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const cancelSubscription = useCallback(async (immediate = false) => {
    setError(null);
    setBusy(true);
    try {
      const updated = await cancelProSubscription(immediate);
      setSubscription(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel subscription.');
    } finally {
      setBusy(false);
    }
  }, []);

  const value = useMemo<SubscriptionContextValue>(
    () => ({
      subscription,
      paymentConfig,
      loading,
      busy,
      error,
      serverTime,
      getServerNowMs,
      clearError,
      refreshSubscription,
      startUpgradeCheckout,
      submitUpiProof,
      cancelSubscription,
    }),
    [
      subscription,
      paymentConfig,
      loading,
      busy,
      error,
      serverTime,
      getServerNowMs,
      clearError,
      refreshSubscription,
      startUpgradeCheckout,
      submitUpiProof,
      cancelSubscription,
    ],
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used inside SubscriptionProvider');
  }
  return ctx;
}
