import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Clock, ShieldCheck, Sparkles } from 'lucide-react';
import {
  computeRemainingBreakdown,
  formatExactUtcOrIstTimestamp,
  formatSubscriptionPlanLabel,
  getCycleProgressPercent,
} from '../../lib/subscriptionCountdown.ts';
import type { BillingCycle } from '../../lib/pricingAndCouponRules.ts';

interface SubscriptionCountdownCardProps {
  billingCycle?: BillingCycle | null;
  currentPeriodStart?: string | null;
  currentPeriodEnd: string | null;
  cancelAtCycleEnd?: boolean;
  getServerNowMs: () => number;
  onExpired?: () => void;
  compact?: boolean;
}

export function SubscriptionCountdownCard({
  billingCycle,
  currentPeriodStart,
  currentPeriodEnd,
  cancelAtCycleEnd = false,
  getServerNowMs,
  onExpired,
  compact = false,
}: SubscriptionCountdownCardProps) {
  const [serverNowMs, setServerNowMs] = useState<number>(() => getServerNowMs());
  const firedForEndRef = useRef<string | null>(null);

  useEffect(() => {
    setServerNowMs(getServerNowMs());
    const id = window.setInterval(() => {
      setServerNowMs(getServerNowMs());
    }, 1000);
    return () => window.clearInterval(id);
  }, [getServerNowMs, currentPeriodEnd]);

  const breakdown = useMemo(
    () => computeRemainingBreakdown(currentPeriodEnd, serverNowMs),
    [currentPeriodEnd, serverNowMs],
  );

  const progressPct = useMemo(
    () => getCycleProgressPercent(currentPeriodStart, currentPeriodEnd, serverNowMs),
    [currentPeriodStart, currentPeriodEnd, serverNowMs],
  );

  useEffect(() => {
    if (
      breakdown.expired &&
      currentPeriodEnd &&
      onExpired &&
      firedForEndRef.current !== currentPeriodEnd
    ) {
      firedForEndRef.current = currentPeriodEnd;
      onExpired();
    }
  }, [breakdown.expired, currentPeriodEnd, onExpired]);

  const planLabel = formatSubscriptionPlanLabel(billingCycle, !breakdown.expired);
  const segments = [
    { value: String(breakdown.days), label: breakdown.days === 1 ? 'DAY' : 'DAYS' },
    { value: String(breakdown.hours).padStart(2, '0'), label: 'HOURS' },
    { value: String(breakdown.minutes).padStart(2, '0'), label: 'MINUTES' },
    { value: String(breakdown.seconds).padStart(2, '0'), label: 'SECONDS' },
  ];

  return (
    <section
      data-testid="subscription-countdown"
      aria-label="PRATIBHA PRO subscription countdown"
      className={`rounded-2xl border border-cyan-400/25 bg-[#080C1F] ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
            <Clock className="h-4 w-4 shrink-0" />
            <span>{planLabel} · Time Remaining</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {cancelAtCycleEnd
              ? 'Auto-renewal stopped. Access stays active until this countdown reaches zero.'
              : 'Synced to authoritative server time. Access locks automatically when the timer reaches zero.'}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${
            breakdown.expired
              ? 'bg-rose-500/15 text-rose-300'
              : 'bg-emerald-500/15 text-emerald-300'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{breakdown.expired ? 'EXPIRED' : 'ACTIVE'}</span>
        </span>
      </div>

      {/* Exact live countdown blocks: DD DAYS : HH HOURS : MM MINUTES : SS SECONDS */}
      <div
        data-testid="subscription-countdown-formatted"
        className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3"
        aria-live="off"
      >
        {segments.map((seg, idx) => (
          <React.Fragment key={seg.label}>
            <div className="min-w-[74px] flex-1 rounded-xl border border-white/10 bg-[#050816] px-3 py-2.5 text-center sm:min-w-[88px] sm:flex-none sm:px-4 sm:py-3">
              <div className="font-mono-num font-display text-2xl font-bold leading-none text-white sm:text-3xl">
                {seg.value}
              </div>
              <div className="mt-1 text-[10px] font-semibold tracking-wider text-cyan-300">
                {seg.label}
              </div>
            </div>
            {idx < segments.length - 1 && (
              <span
                aria-hidden="true"
                className="hidden font-mono-num text-xl font-bold text-slate-500 sm:inline"
              >
                :
              </span>
            )}
          </React.Fragment>
        ))}
        <span className="sr-only">{breakdown.formatted}</span>
      </div>

      {/* Progress bar */}
      {currentPeriodStart && currentPeriodEnd && (
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE] transition-[width] duration-700"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Activation & Expiry dates */}
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-3 text-xs text-slate-300">
        <div>
          <span className="text-slate-400">Activated: </span>
          <span className="font-mono-num text-white">
            {formatExactUtcOrIstTimestamp(currentPeriodStart)}
          </span>
        </div>
        <div>
          <span className="text-slate-400">Expires: </span>
          <span className="font-mono-num text-cyan-300">
            {formatExactUtcOrIstTimestamp(currentPeriodEnd)}
          </span>
        </div>
      </div>
    </section>
  );
}

interface SubscriptionExpiredNoticeProps {
  billingCycle?: BillingCycle | null;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  compact?: boolean;
}

export function SubscriptionExpiredNotice({
  billingCycle,
  currentPeriodStart,
  currentPeriodEnd,
  compact = false,
}: SubscriptionExpiredNoticeProps) {
  return (
    <section
      data-testid="subscription-expired-notice"
      role="status"
      className={`rounded-2xl border border-rose-500/40 bg-[#1A0B14] text-white ${
        compact ? 'p-4 sm:p-5' : 'p-6 sm:p-7'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Subscription Status: EXPIRED</span>
          </div>
          <h3 className={`mt-2 font-display font-bold text-white ${compact ? 'text-lg' : 'text-2xl'}`}>
            Your PRATIBHA PRO subscription has expired
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-rose-100/85">
            PRO-only courses, tools, and features are now locked. Your account, completed Free Plan
            missions, Skill Constellation, and Prooffolio progress remain completely safe and intact.
          </p>
          {(currentPeriodStart || currentPeriodEnd) && (
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-rose-200/80">
              <span>
                Last Plan:{' '}
                <strong className="text-white">
                  {formatSubscriptionPlanLabel(billingCycle, false)}
                </strong>
              </span>
              {currentPeriodStart && (
                <span className="font-mono-num">
                  Activated: {formatExactUtcOrIstTimestamp(currentPeriodStart)}
                </span>
              )}
              {currentPeriodEnd && (
                <span className="font-mono-num">
                  Expired: {formatExactUtcOrIstTimestamp(currentPeriodEnd)}
                </span>
              )}
            </div>
          )}
        </div>

        <Link
          to="/pro"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 whitespace-nowrap"
        >
          <Sparkles className="h-4 w-4" />
          <span>Purchase New Subscription</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
