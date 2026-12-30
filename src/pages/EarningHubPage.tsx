import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell.tsx';
import { BusinessGrowthAndIdeaTab } from '../components/earning/BusinessGrowthAndIdeaTab.tsx';
import { ClientCommsStudioTab } from '../components/earning/ClientCommsStudioTab.tsx';
import { DigitalProductStudioTab } from '../components/earning/DigitalProductStudioTab.tsx';
import { EarningJourneyTab } from '../components/earning/EarningJourneyTab.tsx';
import { FreelancingAcademyTab } from '../components/earning/FreelancingAcademyTab.tsx';
import { OpportunityDiscoveryTab } from '../components/earning/OpportunityDiscoveryTab.tsx';
import { PratibhaLiveWorkshopsTab } from '../components/earning/PratibhaLiveWorkshopsTab.tsx';
import { PricingCalculatorTab } from '../components/earning/PricingCalculatorTab.tsx';
import { ProjectManagerTab } from '../components/earning/ProjectManagerTab.tsx';
import { ProposalBuilderTab } from '../components/earning/ProposalBuilderTab.tsx';
import { ServiceBuilderTab } from '../components/earning/ServiceBuilderTab.tsx';
import { Glass3DCard } from '../components/ui/Glass3DCard.tsx';
import { Pratibha3DIcon, type Pratibha3DIconName } from '../components/ui/Pratibha3DIcon.tsx';
import { useSubscription } from '../hooks/useSubscription.tsx';
import type { EarningHubTabId } from '../types/pratibha.ts';

interface TabConfig {
  id: EarningHubTabId;
  label: string;
  icon3D: Pratibha3DIconName;
  proTag?: boolean;
}

const HUB_TABS: TabConfig[] = [
  { id: 'journey', label: 'Start Your Journey', icon3D: 'hub' },
  { id: 'academy', label: 'Freelancing Academy', icon3D: 'academy' },
  { id: 'services', label: 'Service Builder', icon3D: 'builder' },
  { id: 'products', label: 'Digital Product Studio', icon3D: 'portfolio' },
  { id: 'opportunities', label: 'Opportunities & Mentor', icon3D: 'opportunities' },
  { id: 'comms', label: 'Client Comms', icon3D: 'mentor' },
  { id: 'proposals', label: 'Proposal Builder', icon3D: 'missions' },
  { id: 'pricing', label: 'Pricing Calculator', icon3D: 'pricing' },
  { id: 'projects', label: 'Project Manager', icon3D: 'crm' },
  { id: 'growth', label: 'Growth & Idea Validator', icon3D: 'pro', proTag: true },
  { id: 'live', label: 'PRATIBHA LIVE', icon3D: 'live' },
];

const VALID_TABS = new Set<EarningHubTabId>(HUB_TABS.map((t) => t.id));

export default function EarningHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { subscription } = useSubscription();
  const hasVerifiedPro =
    subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  const activeTab: EarningHubTabId = useMemo(() => {
    const raw = searchParams.get('tab') as EarningHubTabId | null;
    return raw && VALID_TABS.has(raw) ? raw : 'journey';
  }, [searchParams]);

  const setTab = (tabId: EarningHubTabId) => {
    setSearchParams({ tab: tabId });
  };

  return (
    <AppShell
      title="PRATIBHA Earning Hub"
      subtitle="Learn real freelancing, build structured services or digital products, check opportunity readiness, and manage projects honestly."
    >
      {/* Subsection Navigation Deck */}
      <Glass3DCard accent="violet" interactiveTilt={false} className="mb-6 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-white/10">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Earning Ecosystem Modules (12-Subsection Suite)
          </p>
          <Link
            to="/earnings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-800 hover:bg-cyan-500/20 dark:text-cyan-200"
          >
            <Pratibha3DIcon name="earnings" size="sm" active />
            <span>Open Earnings Dashboard</span>
          </Link>
        </div>

        <div
          className="mt-3 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="tablist"
          aria-label="PRATIBHA Earning Hub Sections"
        >
          {HUB_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`hub-tab-${tab.id}`}
                onClick={() => setTab(tab.id)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-cyan-400/50 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300'
                }`}
              >
                <Pratibha3DIcon name={tab.icon3D} size="sm" active={active} />
                <span>{tab.label}</span>
                {tab.proTag && !hasVerifiedPro && (
                  <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
                    PRO
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Glass3DCard>

      {activeTab === 'journey' && <EarningJourneyTab hasVerifiedPro={hasVerifiedPro} />}
      {activeTab === 'academy' && <FreelancingAcademyTab />}
      {activeTab === 'services' && <ServiceBuilderTab />}
      {activeTab === 'products' && <DigitalProductStudioTab hasVerifiedPro={hasVerifiedPro} />}
      {activeTab === 'opportunities' && <OpportunityDiscoveryTab hasVerifiedPro={hasVerifiedPro} />}
      {activeTab === 'comms' && <ClientCommsStudioTab />}
      {activeTab === 'proposals' && <ProposalBuilderTab />}
      {activeTab === 'pricing' && <PricingCalculatorTab />}
      {activeTab === 'projects' && <ProjectManagerTab />}
      {activeTab === 'growth' && <BusinessGrowthAndIdeaTab hasVerifiedPro={hasVerifiedPro} />}
      {activeTab === 'live' && <PratibhaLiveWorkshopsTab />}
    </AppShell>
  );
}
