import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  formatInr,
  formatIstDateTime,
  PRO_ANNUAL_EQUIVALENT_MONTHLY_INR,
  PRO_ANNUAL_PRICE_INR,
  PRO_ANNUAL_SAVINGS_INR,
  PRO_ANNUAL_SAVINGS_PERCENT,
  PRO_MONTHLY_PRICE_INR,
  type BillingCycle,
} from '../../lib/pricingAndCouponRules.ts';
import {
  buildUpiPaymentUri,
  type UpiAppOption,
} from '../../lib/subscriptionRules.ts';
import { quoteSubscriptionPricing } from '../../services/subscriptionClient.ts';
import {
  createPratibhaPayOrderClient,
  fetchPratibhaPayConfig,
  fetchPratibhaPayOrderClient,
  submitPratibhaPayOrderUtrClient,
  type ClientPayOrder,
  type ClientPayPublicConfig,
} from '../../services/pratibhaPayClient.ts';
import { CUSTOMER_STATUS_MESSAGES } from '../../lib/pratibhaPayRules.ts';
import type {
  PaymentConfigInfo,
  PricingQuote,
  SubscriptionState,
} from '../../types/pratibha.ts';

interface PlanAndCouponCheckoutProps {
  selectedCycle: BillingCycle;
  onSelectCycle: (cycle: BillingCycle) => void;
  hasVerifiedPro: boolean;
  subscription: SubscriptionState;
  paymentConfig: PaymentConfigInfo;
  defaultPayerName: string;
  loading: boolean;
  busy: boolean;
  onStartRazorpayCheckout: (opts: { billingCycle: BillingCycle; couponCode: string }) => void;
  onSubmitUpiProof: (payload: {
    utr: string;
    payerApp: UpiAppOption;
    payerName: string;
    billingCycle: BillingCycle;
    couponCode: string;
  }) => Promise<boolean>;
  onRefreshSubscription: () => void;
}

const FREE_FEATURES = [
  'Beginner skill paths (Canva Poster Design & Content Writing)',
  'Basic AI Mission, Writing, and Design guidance',
  '14-day missions, Skill Constellation & progress tracking',
  'Basic AI Proof Checker with standard usage limits',
  'Personal Prooffolio preview & EKAGRA focus timer',
];

const PRO_SHARED_FEATURES = [
  'All 90 skill paths (including 50 PRO paths) + AI Skill Creator',
  'AI Software Builder Masterclass — 22 modules & 5 real software projects',
  'Full Earning Roadmap for every skill + AI Opportunity Mentor',
  'Personal AI Project Mentor & 6-axis Advanced Proof Checker',
  'Live interactive workshops & priority mentor guidance',
];

export function PlanAndCouponCheckout({
  selectedCycle,
  onSelectCycle,
  hasVerifiedPro,
  subscription,
  paymentConfig,
  defaultPayerName,
  loading,
  busy,
  onStartRazorpayCheckout,
  onRefreshSubscription,
}: PlanAndCouponCheckoutProps) {
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [quote, setQuote] = useState<PricingQuote | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);

  // Google Pay QR checkout & UTR submission state
  const [payConfig, setPayConfig] = useState<ClientPayPublicConfig | null>(null);
  const [activeOrder, setActiveOrder] = useState<ClientPayOrder | null>(null);
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderUtrInput, setOrderUtrInput] = useState('');
  const [gpayDisplayName, setGpayDisplayName] = useState(defaultPayerName);
  const [orderUtrBusy, setOrderUtrBusy] = useState(false);
  const [orderUtrNotice, setOrderUtrNotice] = useState<string | null>(null);
  const [orderUtrError, setOrderUtrError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPratibhaPayConfig()
      .then((cfg) => {
        if (!active) return;
        setPayConfig(cfg);
      })
      .catch(() => {
        // Graceful fallback
      });
    return () => {
      active = false;
    };
  }, []);

  // Re-fetch authoritative server quote whenever the selected plan changes or an applied coupon changes
  useEffect(() => {
    let active = true;
    const run = async () => {
      setQuoteBusy(true);
      try {
        const res = await quoteSubscriptionPricing({
          billingCycle: selectedCycle,
          couponCode: appliedCouponCode,
        });
        if (!active) return;
        setQuote(res);
        setCouponError(null);
      } catch (err) {
        if (!active) return;
        // If previously applied coupon is ineligible for the newly chosen plan, clear it cleanly and load base quote
        setCouponError(err instanceof Error ? err.message : 'Coupon cannot be applied to this plan.');
        setCouponNotice(null);
        if (appliedCouponCode) {
          setAppliedCouponCode('');
          try {
            const base = await quoteSubscriptionPricing({
              billingCycle: selectedCycle,
              couponCode: '',
            });
            if (active) setQuote(base);
          } catch {
            // keep previous state on network error
          }
        }
      } finally {
        if (active) setQuoteBusy(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [selectedCycle, appliedCouponCode]);

  const effectiveAmountInr =
    quote && quote.billingCycle === selectedCycle
      ? quote.finalAmountInr
      : selectedCycle === 'annual'
        ? PRO_ANNUAL_PRICE_INR
        : PRO_MONTHLY_PRICE_INR;

  const effectiveOriginalInr =
    quote && quote.billingCycle === selectedCycle
      ? quote.originalAmountInr
      : selectedCycle === 'annual'
        ? PRO_ANNUAL_PRICE_INR
        : PRO_MONTHLY_PRICE_INR;

  const effectiveDiscountPercent = quote?.couponCode ? quote.discountPercent : 0;
  const effectiveDiscountAmountInr = quote?.couponCode ? quote.discountAmountInr : 0;
  const effectiveCouponCode = quote?.couponCode ?? '';

  const checkoutUpiId =
    payConfig?.gpayQr?.upiId || payConfig?.manualUpiId || paymentConfig.upiId || null;

  const checkoutPayeeName = payConfig?.payeeName || paymentConfig.payeeName || 'PRATIBHA';

  const dynamicUpiUri = checkoutUpiId
    ? buildUpiPaymentUri({
        upiId: checkoutUpiId,
        payeeName: checkoutPayeeName,
        amountInr: effectiveAmountInr,
        note: `PRATIBHA PRO ${selectedCycle === 'annual' ? 'Annual' : 'Monthly'}${effectiveCouponCode ? ` (${effectiveCouponCode})` : ''}`,
      })
    : null;

  const uploadedQrUrl = payConfig?.gpayQr?.hasQr ? payConfig.gpayQr.qrUrl : null;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = couponInput.trim();
    if (!raw) {
      setCouponError('Please enter a coupon code first.');
      setCouponNotice(null);
      return;
    }
    setQuoteBusy(true);
    setCouponError(null);
    setCouponNotice(null);
    try {
      const prevCode = appliedCouponCode;
      const res = await quoteSubscriptionPricing({
        billingCycle: selectedCycle,
        couponCode: raw,
      });
      setQuote(res);
      const nextCode = res.couponCode ?? '';
      setAppliedCouponCode(nextCode);
      setCouponInput(nextCode);
      if (prevCode && prevCode !== nextCode) {
        setCouponNotice(
          `Replaced "${prevCode}" with "${nextCode}" — ${res.discountPercent}% discount applied (only one coupon per checkout).`,
        );
      } else {
        setCouponNotice(`Coupon "${nextCode}" applied — ${res.discountPercent}% off!`);
      }
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Invalid or expired coupon code.');
    } finally {
      setQuoteBusy(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode('');
    setCouponInput('');
    setCouponError(null);
    setCouponNotice(null);
  };

  const handleSubmitOrderUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUtr = orderUtrInput.trim();
    if (!cleanUtr) {
      setOrderUtrError('Please enter your UPI transaction reference number (UTR/RRN).');
      return;
    }
    setOrderUtrBusy(true);
    setOrderUtrNotice(null);
    setOrderUtrError(null);
    setOrderError(null);
    try {
      let targetOrder = activeOrder;
      if (
        !targetOrder ||
        targetOrder.billingCycle !== selectedCycle ||
        (targetOrder.couponCode ?? '') !== effectiveCouponCode ||
        targetOrder.status === 'EXPIRED' ||
        targetOrder.status === 'CANCELLED' ||
        targetOrder.status === 'REJECTED'
      ) {
        targetOrder = await createPratibhaPayOrderClient({
          billingCycle: selectedCycle,
          couponCode: effectiveCouponCode || undefined,
          paymentMethod: 'manual_upi',
        });
        setActiveOrder(targetOrder);
      }

      const res = await submitPratibhaPayOrderUtrClient(
        targetOrder.id,
        cleanUtr,
        gpayDisplayName.trim() || undefined,
      );
      setActiveOrder(res.order);
      setOrderUtrInput('');
      setOrderUtrNotice(res.customerMessage);
      if (res.proActivated || res.proRevoked) {
        onRefreshSubscription();
      }
    } catch (err) {
      setOrderUtrError(
        err instanceof Error ? err.message : 'Unable to submit transaction reference for verification.',
      );
    } finally {
      setOrderUtrBusy(false);
    }
  };

  const handleRefreshOrderStatus = async () => {
    if (!activeOrder) return;
    setOrderBusy(true);
    setOrderError(null);
    try {
      const refreshed = await fetchPratibhaPayOrderClient(activeOrder.id);
      setActiveOrder(refreshed);
      if (refreshed.status === 'VERIFIED' || refreshed.status === 'SUCCESS') {
        onRefreshSubscription();
      }
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to refresh order status.');
    } finally {
      setOrderBusy(false);
    }
  };

  const pendingProof = subscription.pendingUpiProof;

  return (
    <div className="space-y-8">
      {/* Premium 3-Plan Comparison Grid */}
      <section aria-label="Subscription plans comparison" className="grid gap-6 lg:grid-cols-3">
        {/* FREE PLAN */}
        <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Starter Access
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                FREE PLAN
              </h3>
            </div>
            <span className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/15 dark:text-slate-300">
              Forever
            </span>
          </div>

          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-slate-900 font-mono-num dark:text-white">
              ₹0
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">no expiry</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Foundation missions, AI feedback, and Prooffolio — permanently free for every learner.
          </p>

          <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
            {FREE_FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-500 dark:text-cyan-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        {/* MONTHLY PRO */}
        <article
          className={`flex flex-col rounded-2xl border p-6 transition-colors ${
            selectedCycle === 'monthly'
              ? 'border-cyan-400 bg-[#080C1F] text-white shadow-[0_0_40px_-18px_rgba(34,211,238,0.45)]'
              : 'border-white/15 bg-[#080C1F] text-white hover:border-cyan-400/50'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Flexible Billing
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-white">MONTHLY PRO</h3>
            </div>
            <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200">
              30 days
            </span>
          </div>

          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="font-display text-4xl font-bold text-white font-mono-num">
              ₹{PRO_MONTHLY_PRICE_INR}
            </span>
            <span className="text-xs text-slate-300">/ 30 days</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Full PRATIBHA PRO access for 30 days from verified payment. Renews automatically under
            a verified billing agreement when live billing is active.
          </p>

          <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-100">
            {PRO_SHARED_FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {!hasVerifiedPro && (
            <button
              type="button"
              onClick={() => {
                onSelectCycle('monthly');
                document
                  .getElementById('upi-checkout')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                selectedCycle === 'monthly'
                  ? 'bg-cyan-400 text-[#050816] hover:bg-cyan-300'
                  : 'border border-cyan-400/40 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20'
              }`}
            >
              <span>
                {selectedCycle === 'monthly' ? 'Selected · Monthly PRO' : 'Choose Monthly PRO'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </article>

        {/* ANNUAL PRO */}
        <article
          className={`flex flex-col rounded-2xl border p-6 transition-colors ${
            selectedCycle === 'annual'
              ? 'border-violet-400 bg-gradient-to-b from-[#130C2E] to-[#080C1F] text-white shadow-[0_0_50px_-16px_rgba(124,58,237,0.75)]'
              : 'border-violet-500/40 bg-[#0B0F26] text-white hover:border-violet-400'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Best Value · Save {PRO_ANNUAL_SAVINGS_PERCENT}%
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-white">ANNUAL PRO</h3>
            </div>
            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
              365 days
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-4xl font-bold text-white font-mono-num">
              {formatInr(PRO_ANNUAL_PRICE_INR)}
            </span>
            <span className="text-xs text-slate-300">/ 365 days</span>
          </div>
          <div className="mt-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
            <p className="font-semibold">
              Just ~{formatInr(PRO_ANNUAL_EQUIVALENT_MONTHLY_INR)}/month equivalent
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-200/90">
              Save {formatInr(PRO_ANNUAL_SAVINGS_INR)} compared with 12 monthly payments (
              {formatInr(PRO_MONTHLY_PRICE_INR * 12)}).
            </p>
          </div>

          <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-100">
            {PRO_SHARED_FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
                <span>{item}</span>
              </li>
            ))}
            <li className="flex items-start gap-2 font-medium text-cyan-200">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span>Uninterrupted 365-day access + biggest coupon savings</span>
            </li>
          </ul>

          {!hasVerifiedPro && (
            <button
              type="button"
              onClick={() => {
                onSelectCycle('annual');
                document
                  .getElementById('upi-checkout')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                selectedCycle === 'annual'
                  ? 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                  : 'border border-violet-400/50 bg-[#7C3AED]/25 text-violet-100 hover:bg-[#7C3AED]/40'
              }`}
            >
              <span>
                {selectedCycle === 'annual' ? 'Selected · Annual PRO' : 'Choose Annual PRO'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </article>
      </section>

      {/* Checkout & Coupon Section */}
      {!hasVerifiedPro && (
        <section
          id="upi-checkout"
          className="rounded-2xl border border-violet-500/40 bg-[#080C1F] p-6 text-white shadow-[0_0_45px_-20px_rgba(34,211,238,0.4)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <Tag className="h-4 w-4" />
                <span>Secure Checkout &amp; Coupon Code</span>
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-bold text-white">
                {selectedCycle === 'annual' ? 'Annual PRO Checkout' : 'Monthly PRO Checkout'} —{' '}
                <span className="font-mono-num text-cyan-300">
                  {formatInr(effectiveAmountInr)}
                </span>
              </h3>
              <p className="mt-1 text-xs text-slate-300">
                All prices and coupon discounts are verified and recalculated on the server before
                creating a payment order.
              </p>
            </div>

            {/* Plan Switcher */}
            <div
              role="group"
              aria-label="Choose billing cycle"
              className="inline-flex rounded-xl border border-white/15 bg-[#050816] p-1"
            >
              <button
                type="button"
                onClick={() => onSelectCycle('monthly')}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCycle === 'monthly'
                    ? 'bg-cyan-400 text-[#050816]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Monthly · ₹{PRO_MONTHLY_PRICE_INR}
              </button>
              <button
                type="button"
                onClick={() => onSelectCycle('annual')}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCycle === 'annual'
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Annual · {formatInr(PRO_ANNUAL_PRICE_INR)}
              </button>
            </div>
          </div>

          {/* Coupon Code Form + Server Price Breakdown */}
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-white/10 bg-[#050816] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="checkout-coupon-input"
                  className="text-xs font-semibold uppercase tracking-wider text-violet-300"
                >
                  Apply Coupon Code
                </label>
                <span className="text-[11px] text-slate-400">
                  One coupon per checkout · case-insensitive
                </span>
              </div>

              <form onSubmit={(e) => void handleApplyCoupon(e)} className="mt-3 flex flex-wrap gap-2.5">
                <input
                  id="checkout-coupon-input"
                  type="text"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value);
                    if (couponError) setCouponError(null);
                  }}
                  maxLength={32}
                  placeholder="Enter your coupon code"
                  className="min-h-[44px] min-w-[200px] flex-1 rounded-lg border border-white/15 bg-[#0B1024] px-3.5 py-2 font-mono-num text-sm uppercase text-white placeholder:normal-case placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={quoteBusy || busy}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7C3AED] px-6 py-2 text-xs font-bold tracking-wider text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
                >
                  {quoteBusy ? 'CHECKING...' : 'APPLY'}
                </button>
                {effectiveCouponCode && (
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-300 hover:border-rose-400/50 hover:text-rose-200"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </form>

              {couponError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{couponError}</span>
                </div>
              )}

              {couponNotice && !couponError && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-3 text-xs text-emerald-100"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  <span>{couponNotice}</span>
                </div>
              )}

              {effectiveCouponCode && quote?.couponEndsAt && (
                <p className="mt-2 text-[11px] text-amber-200">
                  Valid until {formatIstDateTime(quote.couponEndsAt)}.
                </p>
              )}

              {paymentConfig.razorpayConfigured && (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled={busy || quoteBusy || loading}
                    onClick={() =>
                      onStartRazorpayCheckout({
                        billingCycle: selectedCycle,
                        couponCode: effectiveCouponCode,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-60"
                  >
                    <span>Pay with Razorpay (Optional)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Server-Calculated Price Summary Card */}
            <aside className="rounded-xl border border-cyan-400/30 bg-[#050816] p-5 lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Checkout Price Breakdown
              </p>

              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <dt>Selected Plan</dt>
                  <dd className="font-semibold text-white">
                    {selectedCycle === 'annual' ? 'Annual PRO (365 days)' : 'Monthly PRO (30 days)'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <dt>Original Price</dt>
                  <dd className="font-mono-num text-white">
                    {formatInr(effectiveOriginalInr, { alwaysShowPaise: true })}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <dt>Applied Coupon</dt>
                  <dd className="font-mono-num text-violet-300">
                    {effectiveCouponCode ? effectiveCouponCode : 'None'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <dt>Discount %</dt>
                  <dd className="font-mono-num text-emerald-300">{effectiveDiscountPercent}%</dd>
                </div>

                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <dt>Discount Amount</dt>
                  <dd className="font-mono-num text-emerald-300">
                    -{formatInr(effectiveDiscountAmountInr, { alwaysShowPaise: true })}
                  </dd>
                </div>

                <div className="border-t border-white/15 pt-3 flex items-baseline justify-between gap-2">
                  <dt className="text-sm font-bold text-white">Final Payable Amount</dt>
                  <dd
                    data-testid="checkout-final-amount"
                    className="font-display text-2xl font-bold text-cyan-300 font-mono-num"
                  >
                    {formatInr(effectiveAmountInr, { alwaysShowPaise: true })}
                  </dd>
                </div>
              </dl>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                Server verified total. No card details, UPI PINs, or payment credentials are stored
                by PRATIBHA. Access never activates until payment verification succeeds.
              </p>
            </aside>
          </div>

          {/* Customer Google Pay QR Payment & Verification Submission */}
          <div className="mt-6 grid gap-6 border-t border-white/10 pt-6 lg:grid-cols-12">
            {/* Left: Uploaded Google Pay QR + Amount + Open UPI App */}
            <div className="space-y-4 rounded-xl border border-cyan-400/30 bg-[#050816] p-5 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Pay with Google Pay
                </p>
                <span
                  data-testid="checkout-amount-badge"
                  className="rounded-md bg-cyan-500/15 px-2.5 py-1 font-mono-num text-sm font-bold text-cyan-200"
                >
                  {formatInr(effectiveAmountInr)}
                </span>
              </div>

              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl bg-white p-4">
                {uploadedQrUrl ? (
                  <img
                    src={uploadedQrUrl}
                    alt={`Google Pay QR code to pay ${formatInr(effectiveAmountInr)}`}
                    data-testid="customer-gpay-qr"
                    className="max-h-72 w-auto max-w-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 py-8 text-center text-slate-500">
                    <QrCode className="h-10 w-10 text-slate-400" />
                    <p className="text-xs font-medium">Payment QR not uploaded yet</p>
                  </div>
                )}
              </div>

              {dynamicUpiUri && dynamicUpiUri.startsWith('upi://pay?') && (
                <a
                  href={dynamicUpiUri}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-xs font-bold text-[#050816] transition-colors hover:bg-cyan-300"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Open UPI Payment App · {formatInr(effectiveAmountInr)}</span>
                </a>
              )}

              <p className="text-[11px] leading-relaxed text-slate-400">
                Scan the QR above or tap to open a supported UPI app and pay{' '}
                <strong className="text-white">{formatInr(effectiveAmountInr)}</strong>. After
                paying, enter your transaction reference number in the verification form.
              </p>
            </div>

            {/* Right: Submit UTR/RRN + Optional Google Pay Display Name */}
            <div className="rounded-xl border border-white/10 bg-[#050816] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Submit for Verification
                </p>
                <span className="rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                  Pending Manual Verification
                </span>
              </div>

              {activeOrder &&
              (activeOrder.status === 'UNDER_REVIEW' ||
                activeOrder.status === 'VERIFICATION_PENDING' ||
                activeOrder.status === 'VERIFIED' ||
                activeOrder.status === 'SUCCESS') ? (
                <div
                  data-testid="active-pratibha-order"
                  className="mt-4 space-y-4 rounded-xl border border-cyan-400/35 bg-[#0B1024] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-[200px] flex-1 items-start gap-2.5">
                      <Clock className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
                      <div>
                        <h4 className="font-display text-base font-bold text-white">
                          {activeOrder.status === 'VERIFIED' || activeOrder.status === 'SUCCESS'
                            ? 'Payment Verified — PRO Active'
                            : 'Pending Manual Verification'}
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-300">
                          {CUSTOMER_STATUS_MESSAGES[activeOrder.status]}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={orderBusy}
                      onClick={() => void handleRefreshOrderStatus()}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${orderBusy ? 'animate-spin' : ''}`} />
                      <span>Check Status</span>
                    </button>
                  </div>

                  <dl className="grid gap-3 rounded-lg border border-white/10 bg-[#050816] p-3 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-400">Order ID</dt>
                      <dd className="mt-0.5 font-mono-num font-semibold text-cyan-300">
                        {activeOrder.id}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Amount</dt>
                      <dd className="mt-0.5 font-mono-num font-semibold text-white">
                        {formatInr(activeOrder.finalAmountInr, { alwaysShowPaise: true })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Transaction Reference (UTR/RRN)</dt>
                      <dd className="mt-0.5 font-mono-num text-violet-200">
                        {activeOrder.submittedUtr || activeOrder.transactionReference || '—'}
                      </dd>
                    </div>
                    {activeOrder.payerDisplayName && (
                      <div>
                        <dt className="text-slate-400">Google Pay Display Name (Supporting Info)</dt>
                        <dd className="mt-0.5 text-slate-200">{activeOrder.payerDisplayName}</dd>
                      </div>
                    )}
                  </dl>
                  {orderUtrNotice && (
                    <p role="status" className="text-[11px] text-cyan-200">
                      {orderUtrNotice}
                    </p>
                  )}
                </div>
              ) : pendingProof && pendingProof.status === 'pending' ? (
                <div className="mt-4 space-y-4 rounded-xl border border-cyan-400/35 bg-[#0B1024] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-[200px] flex-1 items-start gap-2.5">
                      <Clock className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
                      <div>
                        <h4 className="font-display text-base font-bold text-white">
                          Pending Manual Verification
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-300">
                          Payment submitted — verification pending. PRO activates only after genuine
                          verification.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onRefreshSubscription}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>
                  <p className="font-mono-num text-xs text-cyan-300">UTR: {pendingProof.utr}</p>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSubmitOrderUtr(e)} className="mt-4 space-y-4">
                  <p className="text-xs leading-relaxed text-slate-300">
                    After paying <strong className="text-white">{formatInr(effectiveAmountInr)}</strong>{' '}
                    for {selectedCycle === 'annual' ? 'Annual PRO' : 'Monthly PRO'}, submit your
                    details below. PRATIBHA PRO unlocks only after your payment is genuinely
                    verified.
                  </p>

                  <div>
                    <label
                      htmlFor="order-utr-input"
                      className="block text-xs font-medium text-slate-200"
                    >
                      Transaction reference number (UTR/RRN) *
                    </label>
                    <input
                      id="order-utr-input"
                      type="text"
                      required
                      minLength={6}
                      maxLength={32}
                      value={orderUtrInput}
                      onChange={(e) => {
                        setOrderUtrInput(e.target.value);
                        if (orderUtrError) setOrderUtrError(null);
                      }}
                      placeholder="e.g. 412398765432"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0B1024] px-3.5 py-2 font-mono-num text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="gpay-display-name-input"
                      className="block text-xs font-medium text-slate-200"
                    >
                      Name displayed in your Google Pay account (optional)
                    </label>
                    <input
                      id="gpay-display-name-input"
                      type="text"
                      maxLength={80}
                      value={gpayDisplayName}
                      onChange={(e) => setGpayDisplayName(e.target.value)}
                      placeholder="Supporting info only — not proof of payment"
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#0B1024] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-400">
                      Optional supporting information only. Display names are never used as proof of
                      payment.
                    </p>
                  </div>

                  {(orderError || orderUtrError) && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <span>{orderUtrError || orderError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={orderUtrBusy || orderBusy || loading || quoteBusy}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{orderUtrBusy ? 'Submitting...' : 'Submit for Verification'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
