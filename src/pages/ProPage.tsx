import React, { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CreditCard,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { PlanAndCouponCheckout } from '../components/pro/PlanAndCouponCheckout.tsx';
import {
  SubscriptionCountdownCard,
  SubscriptionExpiredNotice,
} from '../components/pro/SubscriptionCountdownCard.tsx';
import { ModalPortal } from '../components/ui/ModalPortal.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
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
  PRO_ANNUAL_SAVINGS_INR,
  PRO_MONTHLY_PRICE_INR,
  type BillingCycle,
} from '../lib/pricingAndCouponRules.ts';

const HeroEarthScene = lazy(() => import('../components/three/HeroEarthScene.tsx'));
const ProEmblem3D = lazy(() => import('../components/three/ProEmblem3D.tsx'));

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return '—';
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatStatusLabel(
  status: string,
  isLiveSubscription: boolean,
  mode: 'live' | 'test',
  billingCycle?: 'monthly' | 'annual' | null,
): string {
  const cycleLabel = billingCycle === 'annual' ? 'Annual · 365 days' : 'Monthly · 30 days';
  switch (status) {
    case 'active':
      return isLiveSubscription && mode === 'live' ? `Active (${cycleLabel})` : 'Free Plan';
    case 'cancelled':
      return isLiveSubscription && mode === 'live'
        ? `Cancelled (Access Until Cycle End)`
        : 'Free Plan';
    case 'pending_checkout':
      return 'Pending Payment Verification';
    case 'payment_failed':
      return 'Payment Verification Failed — Pro Locked';
    case 'expired':
      return 'Expired — Free Plan Active';
    default:
      return 'Free Plan';
  }
}

export default function ProPage() {
  const { state } = usePratibhaStore();
  const {
    subscription,
    paymentConfig,
    loading,
    busy,
    error,
    getServerNowMs,
    clearError,
    refreshSubscription,
    startUpgradeCheckout,
    submitUpiProof,
    cancelSubscription,
  } = useSubscription();

  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>('annual');
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const hasVerifiedPro =
    subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  const scrollToCheckout = () => {
    document.getElementById('upi-checkout')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <AppShell
      title="PRATIBHA PRO"
      subtitle="Monthly (₹299) and Annual (₹2,499 — save ₹1,089) AI mentorship plans. Free plan stays available permanently."
    >
      <div className="space-y-8">
        {/* Hero Card with Animated 3D Earth */}
        <section className="overflow-hidden rounded-2xl border border-violet-500/30 bg-[#050816] text-[#F8FAFC] shadow-[0_0_60px_-20px_rgba(124,58,237,0.45)]">
          <div className="grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                PRATIBHA PRO · Monthly &amp; Annual Plans
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
                Build Complete Real-World Projects With Personal AI Mentorship
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Unlock all 90 skill paths (including 50 PRO paths), Earning Roadmaps, AI Software
                Builder Masterclass (22 modules &amp; 5 real software projects), Project Mentor, and
                6-axis Proof Checker reviews.
              </p>

              <div className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-2">
                <div>
                  <span className="font-display text-3xl font-bold text-white font-mono-num">
                    ₹{PRO_MONTHLY_PRICE_INR}
                  </span>
                  <span className="ml-1 text-xs text-slate-300">/ 30 days</span>
                </div>
                <span className="text-slate-600">or</span>
                <div>
                  <span className="font-display text-3xl font-bold text-cyan-300 font-mono-num">
                    {formatInr(PRO_ANNUAL_PRICE_INR)}
                  </span>
                  <span className="ml-1 text-xs text-emerald-300">
                    / 365 days (~₹{PRO_ANNUAL_EQUIVALENT_MONTHLY_INR}/mo · save{' '}
                    {formatInr(PRO_ANNUAL_SAVINGS_INR)})
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {hasVerifiedPro ? (
                  <Link
                    to="/pro-workspace"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-cyan-400 px-6 py-3 text-sm font-semibold text-[#050816] transition-colors hover:bg-cyan-300 whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Open Pro Studio</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={busy || loading}
                    onClick={scrollToCheckout}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60 whitespace-nowrap"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>Choose Plan &amp; Apply Coupon</span>
                  </button>
                )}

                <Link
                  to="/missions"
                  className="inline-flex min-h-[46px] items-center rounded-lg border border-white/15 bg-[#0B1024] px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white whitespace-nowrap"
                >
                  Continue on Free Plan
                </Link>
              </div>

              <div className="mt-5 flex items-start gap-2.5 text-xs text-slate-400">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  Pro Studio unlocks strictly after backend payment verification. Under 18 or using a
                  family account? Please have a parent or legal guardian review and approve payment.
                </span>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="h-[230px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#050816] sm:h-[260px]">
                <Suspense
                  fallback={
                    <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                      Loading 3D Planet Earth...
                    </div>
                  }
                >
                  <HeroEarthScene reducedMotion={state.preferences.reducedMotion} />
                </Suspense>
              </div>
              <div className="flex items-center gap-4 rounded-xl border border-violet-400/25 bg-[#0B1024]/90 p-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#050816]">
                  <Suspense
                    fallback={
                      <div className="flex h-full w-full items-center justify-center text-cyan-300">
                        <Sparkles className="h-6 w-6" />
                      </div>
                    }
                  >
                    <ProEmblem3D reducedMotion={state.preferences.reducedMotion} />
                  </Suspense>
                </div>
                <div className="min-w-0 text-xs">
                  <p className="font-display font-bold text-white">PRATIBHA PRO 3D Access Crest</p>
                  <p className="mt-0.5 text-slate-300">
                    Unlocks AI Software Builder Masterclass, 50 PRO skill paths, Earning Roadmaps &amp;
                    6-Axis Proof Checker.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Billing Error Notice */}
        {(error || subscription.lastError) && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{error || subscription.lastError}</span>
            </div>
            {error && (
              <button
                type="button"
                onClick={clearError}
                className="text-xs font-medium text-rose-300 underline"
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        {/* Live Active Countdown or Expired Notice */}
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

        {/* Pricing Comparison + Coupon Checkout */}
        <PlanAndCouponCheckout
          selectedCycle={selectedCycle}
          onSelectCycle={setSelectedCycle}
          hasVerifiedPro={hasVerifiedPro}
          subscription={subscription}
          paymentConfig={paymentConfig}
          defaultPayerName={state.user?.displayName ?? ''}
          loading={loading}
          busy={busy}
          onStartRazorpayCheckout={(opts) => void startUpgradeCheckout(opts)}
          onSubmitUpiProof={submitUpiProof}
          onRefreshSubscription={() => void refreshSubscription()}
        />

        {/* My Subscription Management Section */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                My Subscription
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Billing status, active cycle duration, expiry/renewal date, and verified payment
                history. Your account, projects, and progress remain saved even if a plan expires.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasVerifiedPro ? (
                <>
                  <Link
                    to="/pro-workspace"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    <span>Open Pro Studio</span>
                  </Link>
                  {subscription.status !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmCancelOpen(true)}
                      className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                    >
                      Cancel Subscription
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy || loading}
                  onClick={scrollToCheckout}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                >
                  <span>Upgrade to PRO</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">Current Plan</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                {hasVerifiedPro ? 'PRATIBHA PRO' : 'FREE PLAN'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">Subscription Status</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-cyan-300">
                {formatStatusLabel(
                  subscription.status,
                  subscription.isLiveSubscription,
                  subscription.mode,
                  subscription.billingCycle,
                )}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">Plan Rates</p>
              <p className="mt-1 font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                ₹{PRO_MONTHLY_PRICE_INR}/mo · {formatInr(PRO_ANNUAL_PRICE_INR)}/yr
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {subscription.status === 'cancelled' ? 'Access Ends On' : 'Paid Through / Renewal'}
              </p>
              <p className="mt-1 font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                {hasVerifiedPro
                  ? formatDate(
                      subscription.status === 'cancelled'
                        ? subscription.currentPeriodEnd
                        : subscription.nextBillingAt || subscription.currentPeriodEnd,
                    )
                  : '—'}
              </p>
            </div>
          </div>

          {/* Payment History Table */}
          <div className="mt-6">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Payment History</h4>
            {subscription.paymentHistory.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
                No verified payments recorded yet. Your Free Plan access and mission progress stay
                active regardless of subscription status.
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
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-white/10 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-cyan-400" />
              <span>
                Need billing or refund help? Email{' '}
                <strong className="text-slate-900 dark:text-white">{OFFICIAL_BUSINESS_NAME}</strong>{' '}
                at{' '}
                <a
                  href={buildBusinessMailtoHref('PRATIBHA PRO Support Enquiry')}
                  className="font-mono-num font-semibold text-cyan-600 underline dark:text-cyan-300"
                >
                  {OFFICIAL_BUSINESS_EMAIL}
                </a>
                .
              </span>
            </div>
            <Link to="/refund" className="font-medium text-cyan-600 hover:underline dark:text-cyan-300">
              Refund &amp; Cancellation Policy
            </Link>
          </div>
        </section>
      </div>

      {/* Cancel Confirmation Dialog */}
      {confirmCancelOpen && (
        <ModalPortal
          ariaLabel="Cancel PRATIBHA PRO subscription"
          onClose={() => setConfirmCancelOpen(false)}
          backdropClassName="bg-black/75 backdrop-blur-sm"
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0B1024] p-6 text-white shadow-2xl">
            <h3 className="font-display text-lg font-bold">Cancel PRATIBHA PRO?</h3>
            <p className="mt-2 text-sm text-slate-300">
              Your Free Plan missions, Skill Constellation, and Prooffolio stay permanently safe.
              Cancelling stops future renewals while keeping access through your paid period end.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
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
                Cancel Auto-Renewal
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </AppShell>
  );
}
