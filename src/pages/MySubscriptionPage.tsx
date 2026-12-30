import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CreditCard,
  Info,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import {
  SubscriptionCountdownCard,
  SubscriptionExpiredNotice,
} from '../components/pro/SubscriptionCountdownCard.tsx';
import { ModalPortal } from '../components/ui/ModalPortal.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { useSubscription } from '../hooks/useSubscription.tsx';
import {
  buildBusinessMailtoHref,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';
import {
  formatInr,
  PRO_ANNUAL_EQUIVALENT_MONTHLY_INR,
  PRO_ANNUAL_PRICE_INR,
  PRO_MONTHLY_PRICE_INR,
} from '../lib/pricingAndCouponRules.ts';

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function MySubscriptionPage() {
  const { user } = useAuth();
  const {
    subscription,
    paymentConfig,
    loading,
    busy,
    error,
    getServerNowMs,
    clearError,
    refreshSubscription,
    cancelSubscription,
  } = useSubscription();

  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const hasVerifiedPro =
    subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  return (
    <AppShell
      title="My Subscription & Billing"
      subtitle="Transparent plan status, Monthly & Annual pricing, next billing date, payment verification history, and student billing notices."
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {(error || subscription.lastError) && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
              <span>{error || subscription.lastError}</span>
            </div>
            {error && (
              <button type="button" onClick={clearError} className="underline">
                Dismiss
              </button>
            )}
          </div>
        )}

        {/* Live Countdown or Expired Notice */}
        {!loading && hasVerifiedPro && subscription.currentPeriodEnd && (
          <SubscriptionCountdownCard
            billingCycle={subscription.billingCycle}
            currentPeriodStart={subscription.currentPeriodStart}
            currentPeriodEnd={subscription.currentPeriodEnd}
            cancelAtCycleEnd={subscription.cancelAtCycleEnd}
            getServerNowMs={getServerNowMs}
            onExpired={() => void refreshSubscription()}
          />
        )}

        {!loading && !hasVerifiedPro && subscription.status === 'expired' && (
          <SubscriptionExpiredNotice
            billingCycle={subscription.billingCycle}
            currentPeriodStart={subscription.currentPeriodStart}
            currentPeriodEnd={subscription.currentPeriodEnd}
            compact
          />
        )}

        {/* Current Plan Summary */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                Active Billing Summary
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                {loading
                  ? 'Checking status...'
                  : hasVerifiedPro
                    ? `PRATIBHA PRO (${subscription.billingCycle === 'annual' ? 'Annual' : 'Monthly'})`
                    : subscription.status === 'expired'
                      ? 'PRATIBHA PRO — EXPIRED'
                      : 'FREE PLAN'}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {user
                  ? `Bound to account: ${user.email}`
                  : 'Currently bound to browser session. Sign in on Account & Sync to carry Pro across devices.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void refreshSubscription()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              {hasVerifiedPro ? (
                <>
                  <Link
                    to="/pro-workspace"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Open Pro Studio</span>
                  </Link>
                  {subscription.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelOpen(true)}
                      className="inline-flex min-h-[40px] items-center rounded-lg border border-rose-500/40 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      Cancel Renewal
                    </button>
                  )}
                </>
              ) : (
                <Link
                  to="/pro"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>View Monthly &amp; Annual Plans</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">Plan Status</p>
              <p className="mt-1 text-sm font-semibold capitalize text-slate-900 dark:text-cyan-300">
                {subscription.status.replace('_', ' ')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pro Rates</p>
              <p className="mt-1 font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                ₹{PRO_MONTHLY_PRICE_INR}/30d · {formatInr(PRO_ANNUAL_PRICE_INR)}/365d
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Annual ≈ ₹{PRO_ANNUAL_EQUIVALENT_MONTHLY_INR}/month
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {subscription.status === 'cancelled' ? 'Pro Access Ends' : 'Paid Through'}
              </p>
              <p className="mt-1 font-mono-num text-base font-bold text-slate-900 dark:text-white">
                {hasVerifiedPro
                  ? formatDate(
                      subscription.status === 'cancelled'
                        ? subscription.currentPeriodEnd
                        : subscription.nextBillingAt || subscription.currentPeriodEnd,
                    )
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">Payment Channel</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {subscription.provider === 'upi'
                  ? `UPI (${paymentConfig.payeePhone})`
                  : paymentConfig.razorpayConfigured
                    ? 'Razorpay Live'
                    : `UPI (${paymentConfig.payeePhone})`}
              </p>
            </div>
          </div>
        </section>

        {/* Honest Provider & Student Safety Notices */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0B1024]">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Info className="h-4 w-4 text-cyan-400" />
              <span>Payment Provider Configuration</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {paymentConfig.razorpayConfigured
                ? 'Razorpay server-verified orders and webhooks are configured alongside direct UPI UTR verification.'
                : `Razorpay integration is prepared in code but not live yet — merchant account approval, KYC, and bank details must be completed (by a parent or legal guardian where required). Direct UPI payments go to ${paymentConfig.payeePhone} and unlock only after verification.`}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0B1024]">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-violet-400" />
              <span>Student &amp; Parent Billing Policy</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              The Free Plan stays open permanently for all learners. Students under 18 should obtain
              parent or guardian permission before purchasing PRATIBHA PRO. When a plan expires,
              your account, projects, and learning progress remain preserved.
            </p>
          </div>
        </section>

        {/* Payment History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Verified Payment History
          </h3>
          {subscription.paymentHistory.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
              No verified payments recorded yet. Submitting a UPI UTR or completing checkout will
              appear here once confirmed.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-[#050816] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Reference ID</th>
                    <th className="px-4 py-3 font-medium">Plan</th>
                    <th className="px-4 py-3 font-medium">Coupon</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                  {subscription.paymentHistory.map((item) => (
                    <tr key={item.id} className="text-slate-700 dark:text-slate-200">
                      <td className="px-4 py-3 font-mono-num">{formatDate(item.recordedAt)}</td>
                      <td className="px-4 py-3 font-mono-num">{item.providerPaymentId}</td>
                      <td className="px-4 py-3 capitalize">{item.billingCycle ?? 'monthly'}</td>
                      <td className="px-4 py-3 font-mono-num text-violet-600 dark:text-violet-300">
                        {item.couponCode ? `${item.couponCode} (${item.discountPercent ?? 0}%)` : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono-num">
                        {formatInr(item.amountInr, { alwaysShowPaise: true })}
                      </td>
                      <td className="px-4 py-3 capitalize">{item.status.replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Billing Support & Policy Links */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0B1024]">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-cyan-400" />
              <span>
                Billing or refund questions? Contact{' '}
                <strong className="text-slate-900 dark:text-white">{OFFICIAL_BUSINESS_NAME}</strong>{' '}
                at{' '}
                <a
                  href={buildBusinessMailtoHref('PRATIBHA Billing & Refund Enquiry')}
                  className="font-mono-num font-semibold text-cyan-600 underline dark:text-cyan-300"
                >
                  {OFFICIAL_BUSINESS_EMAIL}
                </a>
                .
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/refund" className="font-medium text-cyan-600 hover:underline dark:text-cyan-300">
                Refund &amp; Cancellation Policy
              </Link>
              <Link to="/terms" className="font-medium text-cyan-600 hover:underline dark:text-cyan-300">
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </section>
      </div>

      {confirmCancelOpen && (
        <ModalPortal
          ariaLabel="Cancel subscription confirmation"
          onClose={() => setConfirmCancelOpen(false)}
          backdropClassName="bg-black/75 backdrop-blur-sm"
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0B1024] p-6 text-white shadow-2xl">
            <h3 className="font-display text-lg font-bold">Cancel PRATIBHA PRO?</h3>
            <p className="mt-2 text-sm text-slate-300">
              Your Free Plan missions, Skill Constellation, and Prooffolio stay permanently saved.
              Cancelling stops future renewals while keeping access through the end of your paid
              period.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(false)}
                className="min-h-[40px] rounded-lg border border-white/15 px-4 py-2 text-xs text-slate-200 hover:bg-white/5"
              >
                Keep Pro
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await cancelSubscription(false);
                  setConfirmCancelOpen(false);
                }}
                className="min-h-[40px] rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </AppShell>
  );
}
