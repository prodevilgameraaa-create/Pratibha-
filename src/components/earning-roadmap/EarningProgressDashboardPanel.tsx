import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Lock, TrendingUp } from 'lucide-react';
import {
  earningRoadmapClient,
  type EarningDashboardResponse,
} from '../../services/earningRoadmapClient';

interface Props {
  onOpenSkill: (skillId: string) => void;
}

export const EarningProgressDashboardPanel: React.FC<Props> = ({ onOpenSkill }) => {
  const [data, setData] = useState<EarningDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    earningRoadmapClient
      .getDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-6 text-sm text-slate-300">
        Loading your genuine earning progress...
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-5 text-sm text-rose-200">
        {error || 'Dashboard unavailable.'}
      </div>
    );
  }

  const { metrics, achievements, activeRoadmaps, opportunities } = data;
  const statCards = [
    { label: 'Skills Started', value: metrics.skillsStartedLearning, tone: 'text-cyan-300' },
    { label: 'Lessons Completed', value: metrics.lessonsCompleted, tone: 'text-white' },
    { label: 'Portfolio Projects', value: metrics.portfolioProjectsCompleted, tone: 'text-violet-300' },
    { label: 'Opportunities Researched', value: metrics.opportunitiesResearched, tone: 'text-cyan-200' },
    { label: 'Proposals Prepared', value: metrics.proposalsPrepared, tone: 'text-white' },
    { label: 'Practice Simulations', value: metrics.simulationsCompleted, tone: 'text-amber-300' },
    { label: 'Comms Templates Practiced', value: metrics.communicationPractices, tone: 'text-slate-200' },
    { label: 'Projects Delivered (Real)', value: metrics.projectsDelivered, tone: 'text-emerald-300' },
  ];

  return (
    <div className="space-y-6">
      {/* Strictly Separated Financial Pipeline */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Practice Entries (Excluded)
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-200">{metrics.practiceEntriesCount}</div>
          <div className="mt-0.5 text-[11px] text-slate-400">Never counted as real revenue</div>
        </div>
        <div className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-cyan-200">
            Potential Pipeline
          </div>
          <div className="mt-1 text-2xl font-bold text-cyan-300">
            ₹{metrics.potentialPipelineInr.toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-[11px] text-cyan-200/70">Unconfirmed proposals only</div>
        </div>
        <div className="rounded-2xl border border-amber-400/25 bg-amber-950/20 p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-amber-200">
            Pending Payments
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-300">
            ₹{metrics.pendingPaymentsInr.toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-[11px] text-amber-200/70">Confirmed orders awaiting payout</div>
        </div>
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/25 p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-emerald-200">
            Verified Received
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-300">
            ₹{metrics.verifiedPaymentsReceivedInr.toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-200/80">
            {metrics.verifiedPaymentsReceivedCount} confirmed receipt(s)
          </div>
        </div>
      </div>

      {/* Real Activity Metrics */}
      <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-5">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
          <TrendingUp className="h-4 w-4 text-cyan-300" />
          Genuine Activity Metrics
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {statCards.map((c) => (
            <div key={c.label} className="rounded-xl border border-white/5 bg-slate-900/60 p-3.5">
              <div className="text-[11px] text-slate-400">{c.label}</div>
              <div className={`mt-1 text-xl font-bold ${c.tone}`}>{c.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Honest Achievement Milestones */}
      <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-5">
        <h3 className="mb-1 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
          <Award className="h-4 w-4 text-amber-300" />
          Verified Achievement Milestones
        </h3>
        <p className="mb-4 text-xs text-slate-400">
          Milestones only unlock from genuine saved records—practice entries or pending quotes never trigger project or payment badges.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {achievements.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-3.5 text-xs ${
                a.unlocked
                  ? 'border-emerald-400/40 bg-emerald-950/25 text-emerald-50'
                  : 'border-white/10 bg-slate-900/60 text-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">{a.title}</span>
                {a.unlocked ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{a.description}</p>
              <div className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {a.currentValue} / {a.targetValue} · {a.unlocked ? 'Unlocked' : 'In Progress'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Roadmaps & Recent Opportunities */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-5">
          <h4 className="mb-3 text-sm font-bold text-white">Active Skill Earning Roadmaps</h4>
          {activeRoadmaps.length === 0 ? (
            <p className="text-xs text-slate-400">
              Start completing stages on any of the 90 skill paths to see progress here.
            </p>
          ) : (
            <div className="space-y-2">
              {activeRoadmaps.map((rm) => (
                <button
                  key={rm.skillId}
                  type="button"
                  onClick={() => onOpenSkill(rm.skillId)}
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-2.5 text-left text-xs hover:border-cyan-400/40"
                >
                  <div>
                    <div className="font-semibold text-white">{rm.skillTitle}</div>
                    <div className="text-[11px] text-slate-400">Active: Stage {rm.currentStage}</div>
                  </div>
                  <span className="font-semibold text-cyan-300">{rm.completedCount}/8</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-5">
          <h4 className="mb-3 text-sm font-bold text-white">Recent Tracker Entries ({opportunities.length})</h4>
          {opportunities.length === 0 ? (
            <p className="text-xs text-slate-400">
              Nothing logged yet. Add leads inside Stage 8 of any skill’s Earning Roadmap.
            </p>
          ) : (
            <div className="space-y-2">
              {opportunities.slice(0, 6).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">{o.customerName}</div>
                    <div className="truncate text-[11px] text-slate-400">
                      {o.skillTitle} · {o.recordKind} · {o.contactStatus}
                    </div>
                  </div>
                  <div className="shrink-0 pl-3 text-right">
                    <div className="font-semibold text-slate-200">
                      ₹
                      {(o.paymentStatus === 'received'
                        ? o.receivedAmountInr
                        : o.agreedValueInr
                      ).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] uppercase text-slate-400">{o.paymentStatus}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
