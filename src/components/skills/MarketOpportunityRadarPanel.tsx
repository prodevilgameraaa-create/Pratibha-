import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  Info,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Wrench,
} from 'lucide-react';
import type { MarketRadarItem } from '../../data/skillLibrary/marketRadarData.ts';

type RadarGroupFilter = 'All' | MarketRadarItem['radarGroup'];

const RADAR_GROUPS: RadarGroupFilter[] = [
  'All',
  'AI Opportunity',
  'Emerging Digital Skills',
  'Growing Technology',
  'New Business Models',
  'Customer Demand Shift',
  'Declining / Saturated',
  'New Tool Worth Learning',
];

function groupAccent(group: MarketRadarItem['radarGroup']): {
  border: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  switch (group) {
    case 'AI Opportunity':
      return {
        border: 'border-violet-500/35',
        badge: 'bg-violet-500/15 text-violet-200 border border-violet-400/30',
        icon: Sparkles,
      };
    case 'Declining / Saturated':
      return {
        border: 'border-rose-500/35',
        badge: 'bg-rose-500/15 text-rose-200 border border-rose-400/30',
        icon: TrendingDown,
      };
    case 'New Tool Worth Learning':
      return {
        border: 'border-amber-500/35',
        badge: 'bg-amber-500/15 text-amber-200 border border-amber-400/30',
        icon: Wrench,
      };
    case 'Emerging Digital Skills':
    case 'Growing Technology':
      return {
        border: 'border-cyan-500/35',
        badge: 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30',
        icon: Compass,
      };
    default:
      return {
        border: 'border-emerald-500/35',
        badge: 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30',
        icon: ShieldCheck,
      };
  }
}

export function MarketOpportunityRadarPanel({
  items,
  skillTitleById,
  onSelectSkill,
}: {
  items: MarketRadarItem[];
  skillTitleById: Map<string, string>;
  onSelectSkill: (skillId: string) => void;
}) {
  const [activeGroup, setActiveGroup] = useState<RadarGroupFilter>('All');

  const filtered = useMemo(
    () =>
      activeGroup === 'All'
        ? items
        : items.filter((item) => item.radarGroup === activeGroup),
    [items, activeGroup],
  );

  return (
    <section className="space-y-5" aria-label="Market Opportunity Radar">
      {/* Honesty / Transparency Header */}
      <div className="rounded-2xl border border-cyan-400/30 bg-[#080C1F] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Market Opportunity Radar
              </h2>
              <span className="rounded-md border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                Educational Background — Not Live Market Stats
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Understand which digital skills are shifting, what new models emphasize reliability over
              hype, and which crowded areas carry higher beginner risk. Baseline notes never invent
              customer counts, income figures, or growth percentages.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2 text-xs text-slate-300">
            <Info className="h-4 w-4 shrink-0 text-cyan-300" />
            <span>
              <strong className="text-white">{items.length}</strong> reviewed briefs
            </span>
          </div>
        </div>

        {/* Group Filter Strip */}
        <div className="mt-4 flex flex-wrap gap-2">
          {RADAR_GROUPS.map((group) => {
            const active = activeGroup === group;
            return (
              <button
                key={group}
                type="button"
                onClick={() => setActiveGroup(group)}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-white/10 bg-[#050816] text-slate-300 hover:border-cyan-400/40 hover:text-white'
                }`}
              >
                {group}
              </button>
            );
          })}
        </div>
      </div>

      {/* Radar Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.map((item) => {
          const accent = groupAccent(item.radarGroup);
          const Icon = accent.icon;

          return (
            <article
              key={item.id}
              className={`flex flex-col justify-between rounded-2xl border ${accent.border} bg-[#080C1F] p-5`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold ${accent.badge}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.radarGroup}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {item.difficulty} · Verified {item.lastVerifiedDate}
                  </span>
                </div>

                <h3 className="mt-3 font-display text-lg font-bold text-white">
                  {item.opportunityName}
                </h3>

                <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
                  <div>
                    <span className="font-semibold text-cyan-200">What is changing: </span>
                    {item.whatIsChanging}
                  </div>
                  <div>
                    <span className="font-semibold text-emerald-200">Why it matters: </span>
                    {item.whyItMatters}
                  </div>
                </div>

                {/* Possible Risks */}
                <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Risks to Watch
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-300">
                    {item.possibleRisks.map((risk) => (
                      <li key={risk}>{risk}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
                <div>
                  <p className="text-[11px] font-medium text-slate-400">Source &amp; Confidence</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    {item.source}{' '}
                    <span className="font-mono-num text-amber-200">
                      ({item.dataConfidence === 'verified-live' ? 'Verified Live' : 'Educational Background'})
                    </span>
                  </p>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-slate-400">
                    Related Skill Paths
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {item.relatedSkillIds.map((skillId) => (
                      <button
                        key={skillId}
                        type="button"
                        onClick={() => onSelectSkill(skillId)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1 text-xs font-medium text-cyan-200 transition-colors hover:border-cyan-400/60 hover:text-white"
                      >
                        <span>{skillTitleById.get(skillId) || skillId}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
