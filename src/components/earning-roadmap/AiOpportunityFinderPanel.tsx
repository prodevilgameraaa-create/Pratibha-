import React, { useState } from 'react';
import { AlertTriangle, Lock, Search, ShieldCheck, Sparkles } from 'lucide-react';
import {
  earningRoadmapClient,
  type EarningRoadmapCatalogItem,
  type OpportunityFinderResult,
} from '../../services/earningRoadmapClient';

interface Props {
  catalog: EarningRoadmapCatalogItem[];
  selectedSkillId: string;
  onSelectSkill: (skillId: string) => void;
  hasProAccess: boolean;
}

export const AiOpportunityFinderPanel: React.FC<Props> = ({
  catalog,
  selectedSkillId,
  onSelectSkill,
  hasProAccess,
}) => {
  const [region, setRegion] = useState('India & global online channels');
  const [context, setContext] = useState('');
  const [useAdvanced, setUseAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OpportunityFinderResult | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await earningRoadmapClient.runOpportunityFinder({
        skillId: selectedSkillId,
        targetRegion: region,
        learnerContext: context,
        advanced: useAdvanced && hasProAccess,
      });
      setResult(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run AI Opportunity Finder.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleRun}
        className="rounded-2xl border border-cyan-400/25 bg-slate-950/80 p-5 space-y-4"
      >
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <Search className="h-5 w-5 text-cyan-300" />
            AI Opportunity Finder
          </h3>
          <p className="mt-1 text-xs text-slate-300">
            Select any skill to get customer categories, industries, ethical research methods, search query ideas, scam checks, and channel comparisons. We never invent live customer leads or auto-message anyone.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-xs text-slate-300">
            Skill
            <select
              value={selectedSkillId}
              onChange={(e) => onSelectSkill(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              {catalog.map((item) => (
                <option key={item.skillId} value={item.skillId}>
                  {item.skillTitle} {item.isFinanceEducationalOnly ? '(Educational Only)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-300">
            Setting / Region
            <input
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="e.g., Local city in India + online"
              className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </label>
        </div>

        <label className="block text-xs text-slate-300">
          Optional Note (device, age/guardian setup, interests)
          <input
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="e.g., Student using laptop 1 hour/day, parent can supervise marketplace account"
            className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {hasProAccess ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-violet-200">
              <input
                type="checkbox"
                checked={useAdvanced}
                onChange={(e) => setUseAdvanced(e.target.checked)}
              />
              <Sparkles className="h-3.5 w-3.5 text-violet-300" />
              Enable Advanced PRO Niche & Retainer Analysis
            </label>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Lock className="h-3.5 w-3.5" />
              Basic Finder is FREE · PRO unlocks advanced niche & retainer positioning
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            <Search className="h-3.5 w-3.5" />
            {loading ? 'Generating Research Guide...' : 'Find Opportunity Channels'}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}
      </form>

      {result && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-950/25 p-3 text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <strong>Honesty Check:</strong> {result.importantHonestyNote}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {result.customerCategories.map((c) => (
              <div
                key={c.category}
                className="rounded-xl border border-white/10 bg-slate-900/70 p-4 text-xs"
              >
                <div className="text-sm font-bold text-white">{c.category}</div>
                <p className="mt-1.5 text-slate-300">{c.whyTheyNeedIt}</p>
                <div className="mt-2 rounded-lg bg-cyan-950/40 px-2.5 py-1.5 text-cyan-200">
                  <strong>Starter Offer:</strong> {c.bestStarterOffer}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 text-xs">
              <h4 className="mb-2 font-semibold uppercase tracking-wider text-cyan-300">
                Industries & Search Queries to Run Yourself
              </h4>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {result.industries.map((ind) => (
                  <span
                    key={ind}
                    className="rounded-md bg-white/5 px-2 py-0.5 text-slate-200"
                  >
                    {ind}
                  </span>
                ))}
              </div>
              <ul className="space-y-1 text-slate-200">
                {result.searchQueries.map((q) => (
                  <li key={q} className="rounded bg-slate-950/60 px-2.5 py-1 font-mono text-[11px] text-cyan-200">
                    {q}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/15 p-4 text-xs">
              <h4 className="mb-2 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-emerald-300">
                <ShieldCheck className="h-4 w-4" /> Scam & Legitimacy Checks
              </h4>
              <ul className="space-y-1.5 text-emerald-50">
                {result.legitimacyAndScamChecks.map((s) => (
                  <li key={s}>• {s}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 text-xs">
              <h4 className="mb-2 font-semibold uppercase tracking-wider text-violet-300">
                How to Research & Prepare
              </h4>
              <ul className="space-y-1 text-slate-200">
                {result.researchMethods.map((m) => (
                  <li key={m}>• {m}</li>
                ))}
              </ul>
              <div className="mt-3 border-t border-white/10 pt-2">
                <div className="mb-1 font-semibold text-white">Outreach Prep Checklist</div>
                {result.outreachPrepChecklist.map((p) => (
                  <div key={p} className="text-slate-300">✓ {p}</div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 text-xs">
              <h4 className="mb-2 font-semibold uppercase tracking-wider text-cyan-300">
                Channel Comparison
              </h4>
              <div className="space-y-2">
                {result.channelComparisons.map((ch) => (
                  <div key={ch.channel} className="rounded-lg bg-slate-950/60 p-2.5">
                    <div className="font-semibold text-white">{ch.channel}</div>
                    <div className="text-emerald-200/90">Best for: {ch.bestFor}</div>
                    <div className="text-amber-200/90">Watch out: {ch.caution}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {result.advancedAngles.length > 0 && (
            <div className="rounded-xl border border-violet-400/35 bg-violet-950/25 p-4 text-xs">
              <h4 className="mb-2 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-violet-200">
                <Sparkles className="h-4 w-4 text-violet-300" /> Advanced PRO Positioning Angles
              </h4>
              <ul className="space-y-1 text-violet-50">
                {result.advancedAngles.map((a) => (
                  <li key={a}>• {a}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
