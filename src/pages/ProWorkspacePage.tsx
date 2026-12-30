import React, { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Sparkles } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { AdvancedProofCheckerTab } from '../components/pro/AdvancedProofCheckerTab.tsx';
import { ProjectMentorTab } from '../components/pro/ProjectMentorTab.tsx';
import { SkillExplorerTab } from '../components/pro/SkillExplorerTab.tsx';
import {
  SubscriptionCountdownCard,
  SubscriptionExpiredNotice,
} from '../components/pro/SubscriptionCountdownCard.tsx';
import { Glass3DCard } from '../components/ui/Glass3DCard.tsx';
import { MagneticButton } from '../components/ui/MagneticButton.tsx';
import { Pratibha3DIcon, type Pratibha3DIconName } from '../components/ui/Pratibha3DIcon.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { useSubscription } from '../hooks/useSubscription.tsx';
import { PRO_MONTHLY_PRICE_INR } from '../lib/subscriptionRules.ts';

const ProEmblem3D = lazy(() => import('../components/three/ProEmblem3D.tsx'));

type ProTabId = 'explorer' | 'project' | 'proof';

const PRO_TABS: Array<{
  id: ProTabId;
  label: string;
  icon3D: Pratibha3DIconName;
}> = [
  { id: 'explorer', label: 'AI Skill Explorer', icon3D: 'skills' },
  { id: 'project', label: 'Personal AI Project Mentor', icon3D: 'mentor' },
  { id: 'proof', label: 'Advanced Proof Checker', icon3D: 'portfolio' },
];

export default function ProWorkspacePage() {
  const { state } = usePratibhaStore();
  const { user } = useAuth();
  const { subscription, loading, getServerNowMs, refreshSubscription } = useSubscription();
  const [activeTab, setActiveTab] = useState<ProTabId>('explorer');

  const isOwner = user?.role === 'owner';

  const hasVerifiedPro =
    isOwner ||
    (subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live');

  if (loading) {
    return (
      <AppShell
        title="PRATIBHA PRO Studio"
        subtitle="Verifying your subscription status with the server..."
      >
        <Glass3DCard accent="cyan" className="p-8 text-center text-sm text-slate-500 dark:text-slate-300">
          Checking subscription access...
        </Glass3DCard>
      </AppShell>
    );
  }

  if (!hasVerifiedPro) {
    const isExpired = subscription.status === 'expired';
    return (
      <AppShell
        title="PRATIBHA PRO Studio"
        subtitle={
          isExpired
            ? 'Your PRATIBHA PRO subscription has expired. Renew to unlock PRO tools again.'
            : 'Upgrade to PRATIBHA PRO to unlock all 4 premium interactive AI mentorship tools.'
        }
      >
        <div className="mx-auto max-w-2xl space-y-6">
          {isExpired && (
            <SubscriptionExpiredNotice
              billingCycle={subscription.billingCycle}
              currentPeriodStart={subscription.currentPeriodStart}
              currentPeriodEnd={subscription.currentPeriodEnd}
            />
          )}

          <Glass3DCard forceDark accent="violet" className="p-8 text-center">
            <div className="mx-auto h-44 w-44 overflow-hidden rounded-2xl border border-white/10 bg-[#050816]">
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#050816] text-cyan-300">
                    <Sparkles className="h-10 w-10" />
                  </div>
                }
              >
                <ProEmblem3D reducedMotion={state.preferences.reducedMotion} />
              </Suspense>
            </div>
            <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Lock className="h-4 w-4" />
              <span>{isExpired ? 'Subscription Expired — Access Locked' : 'Paid Pro Access Gate'}</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              {isExpired ? 'Renew PRATIBHA PRO to Continue' : 'PRATIBHA PRO Membership Required'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {isExpired
                ? 'Your account, completed Free Plan missions, Skill Constellation, and Prooffolio progress are safely preserved. Purchase a new monthly or annual subscription to unlock all PRO courses, tools, and features again.'
                : `Pro Studio unlocks the AI Software Builder Masterclass (22 modules, 5 real projects & live AI mentor), AI Skill Explorer (9 tracks), Personal AI Project Mentor, and the 6-axis Advanced Proof Checker with an active paid PRATIBHA PRO subscription (₹${PRO_MONTHLY_PRICE_INR}/month). Your Free Plan missions remain open at any time.`}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <MagneticButton
                to="/pro"
                className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-2.5 text-sm font-semibold text-white"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {isExpired
                    ? 'Purchase New Subscription'
                    : `Upgrade to PRATIBHA PRO — ₹${PRO_MONTHLY_PRICE_INR}/month`}
                </span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
              <Link
                to="/missions"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm text-slate-200 hover:bg-white/5"
              >
                Back to Free Missions
              </Link>
            </div>
          </Glass3DCard>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="PRATIBHA PRO Studio"
      subtitle="Active PRATIBHA PRO Membership · Interactive AI Mentorship Studio"
    >
      <div className="space-y-6">
        {/* Live Server-Synced Subscription Countdown */}
        {!isOwner && subscription.currentPeriodEnd && (
          <SubscriptionCountdownCard
            billingCycle={subscription.billingCycle}
            currentPeriodStart={subscription.currentPeriodStart}
            currentPeriodEnd={subscription.currentPeriodEnd}
            cancelAtCycleEnd={subscription.cancelAtCycleEnd}
            getServerNowMs={getServerNowMs}
            onExpired={() => void refreshSubscription()}
          />
        )}

        {/* Single-Row Tab Bar with 3D Icons */}
        <div
          role="tablist"
          aria-label="PRATIBHA PRO Tools"
          className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface"
        >
          {PRO_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white shadow-md'
                    : 'bg-transparent text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                <Pratibha3DIcon name={tab.icon3D} size="sm" active={active} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Featured Replacement Course Banner: AI Software Builder Masterclass */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-500/35 bg-[#080C1F] p-5">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-cyan-300">
              PRO Flagship Course · 22 Modules · 5 Real Projects
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-white">
              AI Software Builder Masterclass
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Replaced the old 15-step IDE with a complete software engineering academy powered by
              Google AI Studio, databases, Gemini AI integration, security checks, and deployment.
              Your separate 15-Day AI Website Building Masterclass stays intact.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/software-masterclass"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
            >
              <span>Open Software Masterclass</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/masterclass"
              className="inline-flex min-h-[42px] items-center rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
            >
              15-Day Web Masterclass
            </Link>
          </div>
        </div>

        {activeTab === 'explorer' && <SkillExplorerTab />}
        {activeTab === 'project' && <ProjectMentorTab />}
        {activeTab === 'proof' && <AdvancedProofCheckerTab />}
      </div>
    </AppShell>
  );
}
