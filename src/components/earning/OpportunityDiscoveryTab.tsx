import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Compass, Lock, MessageSquare, ShieldCheck, Sparkles, Loader2 } from 'lucide-react';
import { OPPORTUNITY_CATALOG, OPPORTUNITY_CHANNELS } from '../../data/earningHubData.ts';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { evaluateOpportunityMatch } from '../../lib/earningRules.ts';
import { isSubmissionApproved } from '../../lib/missionRules.ts';
import { requestOpportunityMentor } from '../../services/aiClient.ts';
import type { OpportunityMentorResponse } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function OpportunityDiscoveryTab({ hasVerifiedPro }: { hasVerifiedPro: boolean }) {
  const { state } = usePratibhaStore();
  const [question, setQuestion] = useState('');
  const [mentorRes, setMentorRes] = useState<OpportunityMentorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchResults = useMemo(
    () =>
      OPPORTUNITY_CATALOG.map((listing) =>
        evaluateOpportunityMatch(
          {
            user: state.user,
            submissions: state.submissions,
            portfolioProjects: state.portfolioProjects,
          },
          listing,
        ),
      ),
    [state.portfolioProjects, state.submissions, state.user],
  );

  const completedMissionsCount = useMemo(
    () => new Set(state.submissions.filter(isSubmissionApproved).map((s) => s.missionId)).size,
    [state.submissions],
  );

  const handleAskMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasVerifiedPro) return;
    setError(null);
    setLoading(true);
    try {
      const res = await requestOpportunityMentor({
        question,
        skillSummary: state.user?.selectedSkillId || 'Beginner digital creator',
        completedMissionsCount,
        portfolioCount: state.portfolioProjects.length,
      });
      setMentorRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Opportunity Mentor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest Matching Engine */}
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-cyan-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Opportunity Readiness &amp; Matching Engine
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Evaluated strictly against your verified Skill DNA, completed missions ({completedMissionsCount}),
              and Prooffolio items ({state.portfolioProjects.length}). PRATIBHA never auto-applies or invents fake job posts.
            </p>
          </div>
          <Link
            to="/missions"
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
          >
            Build More Proof
          </Link>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {matchResults.map((match) => (
            <div
              key={match.listing.id}
              className={`flex flex-col justify-between rounded-xl border p-4 ${
                match.qualified
                  ? 'border-emerald-500/40 bg-emerald-500/[0.06] dark:bg-emerald-500/10'
                  : 'border-slate-200 bg-slate-50/70 dark:border-white/10 dark:bg-[#050816]'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                  <span
                    className={`rounded-md px-2 py-0.5 ${
                      match.listing.listingType === 'educational-example'
                        ? 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                        : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                    }`}
                  >
                    {match.listing.listingType === 'educational-example'
                      ? 'Educational Example'
                      : 'Verified Readiness Track'}
                  </span>
                  <span
                    className={`font-mono-num ${
                      match.qualified ? 'text-emerald-600 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {match.readinessLabel} ({match.matchScore}%)
                  </span>
                </div>

                <h3 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  {match.listing.title}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Channel: {match.listing.channel} · Benchmark: {match.listing.typicalBeginnerRangeInr}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {match.listing.summary}
                </p>

                {match.matchReasons.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-emerald-700 dark:text-emerald-300">
                    {match.matchReasons.map((r, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {match.missingRequirements.length > 0 && (
                  <ul className="mt-2.5 space-y-1 text-xs text-amber-700 dark:text-amber-300">
                    {match.missingRequirements.map((req, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="mt-3 border-t border-slate-200 pt-2.5 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
                <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-cyan-400" />
                {match.listing.safetyNote}
              </p>
            </div>
          ))}
        </div>
      </Glass3DCard>

      {/* 8 Legitimate Discovery Channels */}
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-6">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Legitimate Opportunity Discovery Guide (8 Channels)
        </h2>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          Understand how ethical outreach works across every beginner channel—plus exact red flags to avoid.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {OPPORTUNITY_CHANNELS.map((ch) => (
            <div
              key={ch.name}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-white/10 dark:bg-[#050816]"
            >
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {ch.name}
              </h3>
              <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">{ch.howItWorks}</p>
              <p className="mt-2 text-cyan-800 dark:text-cyan-300">
                <strong>Beginner move:</strong> {ch.beginnerTip}
              </p>
              <p className="mt-1.5 text-rose-700 dark:text-rose-300">
                <strong>Scam check:</strong> {ch.redFlag}
              </p>
            </div>
          ))}
        </div>
      </Glass3DCard>

      {/* AI Opportunity Mentor (Pro) */}
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-violet-500 dark:text-cyan-300" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI Opportunity Mentor
            </h2>
          </div>
          <span className="rounded-md bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
            PRATIBHA PRO
          </span>
        </div>

        {!hasVerifiedPro ? (
          <div className="mt-4 rounded-xl border border-violet-500/25 bg-violet-500/10 p-4 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
              <Lock className="h-3.5 w-3.5 text-violet-500" />
              Interactive AI Opportunity Mentor is part of PRATIBHA PRO (₹299/month)
            </p>
            <p className="mt-1 text-slate-600 dark:text-slate-300">
              Ask tailored questions about your portfolio readiness, channel selection, or vetting a client brief safely.
            </p>
            <Link
              to="/pro"
              className="mt-3 inline-flex rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white"
            >
              Unlock PRATIBHA PRO
            </Link>
          </div>
        ) : (
          <form onSubmit={handleAskMentor} className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask e.g.: Which sample project should I add next before reaching out to local coaching centres? Or: Is someone asking ₹500 registration fee legit?"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
            {error && <p className="text-xs text-rose-500">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{loading ? 'Analyzing Readiness...' : 'Ask AI Opportunity Mentor'}</span>
            </button>
          </form>
        )}

        {mentorRes && (
          <div className="mt-5 space-y-3 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-4 text-xs">
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">{mentorRes.answer}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="font-semibold text-slate-900 dark:text-cyan-200">Suggested Channels:</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                  {mentorRes.recommendedChannels.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-cyan-200">Readiness Checklist:</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                  {mentorRes.readinessChecklist.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-amber-900 dark:text-amber-200">
              <strong>Scam Check:</strong> {mentorRes.scamCheckTip}
            </p>
            <p className="font-semibold text-violet-700 dark:text-violet-300">
              Next Action: {mentorRes.nextAction}
            </p>
          </div>
        )}
      </Glass3DCard>
    </div>
  );
}
