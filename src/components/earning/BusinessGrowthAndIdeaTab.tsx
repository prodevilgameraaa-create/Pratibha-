import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lightbulb, Loader2, Lock, Sparkles, TrendingUp } from 'lucide-react';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import {
  requestBusinessGrowthReview,
  requestBusinessIdeaValidation,
} from '../../services/aiClient.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function BusinessGrowthAndIdeaTab({ hasVerifiedPro }: { hasVerifiedPro: boolean }) {
  const { state, updateEarningHub } = usePratibhaStore();
  const hub = state.earningHub;
  const validations = hub?.ideaValidations ?? [];
  const growthReviews = hub?.growthReviews ?? [];

  // Idea Validator form
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaPitch, setIdeaPitch] = useState('');
  const [targetAudienceHint, setTargetAudienceHint] = useState('');
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [ideaError, setIdeaError] = useState<string | null>(null);

  // Growth Mentor form
  const [focusArea, setFocusArea] = useState('Service Positioning & Portfolio Clarity');
  const [currentServiceOrProduct, setCurrentServiceOrProduct] = useState(
    hub?.services[0]?.title
      ? `${hub.services[0].title}: ${hub.services[0].problemSolved}`
      : '',
  );
  const [recentFeedbackOrChallenge, setRecentFeedbackOrChallenge] = useState('');
  const [growthLoading, setGrowthLoading] = useState(false);
  const [growthError, setGrowthError] = useState<string | null>(null);

  const handleValidateIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasVerifiedPro) return;
    setIdeaError(null);
    setIdeaLoading(true);
    try {
      const res = await requestBusinessIdeaValidation({
        ideaTitle,
        ideaPitch,
        targetAudienceHint,
      });
      updateEarningHub((prev) => ({
        ...prev,
        ideaValidations: [
          {
            id: `idea-${Date.now()}`,
            ...res,
            generatedAt: new Date().toISOString(),
          },
          ...prev.ideaValidations.slice(0, 5),
        ],
      }));
    } catch (err) {
      setIdeaError(err instanceof Error ? err.message : 'Unable to validate idea.');
    } finally {
      setIdeaLoading(false);
    }
  };

  const handleGrowthReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasVerifiedPro) return;
    setGrowthError(null);
    setGrowthLoading(true);
    try {
      const portfolioSummary = `${state.portfolioProjects.length} verified Prooffolio project(s): ${state.portfolioProjects
        .slice(0, 3)
        .map((p) => p.title)
        .join(', ')}`;

      const res = await requestBusinessGrowthReview({
        focusArea,
        currentServiceOrProduct,
        portfolioSummary,
        recentFeedbackOrChallenge,
      });
      updateEarningHub((prev) => ({
        ...prev,
        growthReviews: [
          {
            id: `grw-${Date.now()}`,
            ...res,
            generatedAt: new Date().toISOString(),
          },
          ...prev.growthReviews.slice(0, 5),
        ],
      }));
    } catch (err) {
      setGrowthError(err instanceof Error ? err.message : 'Unable to analyze growth workflow.');
    } finally {
      setGrowthLoading(false);
    }
  };

  if (!hasVerifiedPro) {
    return (
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-8 text-center">
        <Lock className="mx-auto h-9 w-9 text-violet-400" />
        <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
          AI Business Growth Mentor &amp; Idea Validator
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-300">
          Get honest Gemini diagnostics on your service descriptions, portfolio gaps, delivery workflow,
          and structured business idea validation with low-cost experiments—available with PRATIBHA PRO (₹299/month).
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/pro"
            className="rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-2.5 text-sm font-semibold text-white hover:brightness-110"
          >
            Upgrade to PRATIBHA PRO (₹299/mo)
          </Link>
        </div>
      </Glass3DCard>
    );
  }

  const latestIdea = validations[0] ?? null;
  const latestGrowth = growthReviews[0] ?? null;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Business Growth Mentor */}
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-cyan-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            AI Business Growth Mentor
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Reviews your saved services, real Prooffolio deliverables, and challenges to pinpoint concrete improvements.
        </p>

        <form onSubmit={handleGrowthReview} className="mt-4 space-y-3">
          <div>
            <label htmlFor="grw-focus" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Review Focus
            </label>
            <input
              id="grw-focus"
              type="text"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="grw-off" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Your Current Service or Product Description
            </label>
            <textarea
              id="grw-off"
              rows={3}
              value={currentServiceOrProduct}
              onChange={(e) => setCurrentServiceOrProduct(e.target.value)}
              placeholder="Describe what you offer, who it helps, and what is included..."
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="grw-chal" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Recent Feedback or Bottleneck
            </label>
            <textarea
              id="grw-chal"
              rows={2}
              value={recentFeedbackOrChallenge}
              onChange={(e) => setRecentFeedbackOrChallenge(e.target.value)}
              placeholder="e.g. Clients ask for extra edits or are unsure what files they receive."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>
          {growthError && <p className="text-xs text-rose-500">{growthError}</p>}
          <button
            type="submit"
            disabled={growthLoading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
          >
            {growthLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{growthLoading ? 'Diagnosing...' : 'Run Growth Diagnosis'}</span>
          </button>
        </form>

        {latestGrowth && (
          <div className="mt-5 space-y-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-4 text-xs">
            <p className="font-semibold text-slate-900 dark:text-cyan-200">Diagnosis Summary</p>
            <p className="text-slate-700 dark:text-slate-200">{latestGrowth.diagnosisSummary}</p>
            {latestGrowth.unclearOfferings.length > 0 && (
              <div>
                <p className="font-semibold text-amber-700 dark:text-amber-300">Clarify Offering:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-slate-300">
                  {latestGrowth.unclearOfferings.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              </div>
            )}
            {latestGrowth.portfolioGaps.length > 0 && (
              <div>
                <p className="font-semibold text-violet-700 dark:text-violet-300">Portfolio Gaps:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-slate-300">
                  {latestGrowth.portfolioGaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="rounded-lg bg-emerald-500/10 px-3 py-1.5 font-medium text-emerald-800 dark:text-emerald-200">
              Next Milestone: {latestGrowth.nextRecommendedMilestone}
            </p>
          </div>
        )}
      </Glass3DCard>

      {/* AI Business Idea Validator */}
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-6">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            AI Business Idea Validator
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Critically stress-test any service or product idea with zero fabricated market statistics.
        </p>

        <form onSubmit={handleValidateIdea} className="mt-4 space-y-3">
          <div>
            <label htmlFor="idea-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Idea Title
            </label>
            <input
              id="idea-title"
              type="text"
              value={ideaTitle}
              onChange={(e) => setIdeaTitle(e.target.value)}
              placeholder="e.g. Monthly WhatsApp Update Pack for Local Tuitions"
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="idea-pitch" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              What Problem It Solves &amp; How It Works
            </label>
            <textarea
              id="idea-pitch"
              rows={3}
              value={ideaPitch}
              onChange={(e) => setIdeaPitch(e.target.value)}
              placeholder="Explain what customers get, how you deliver it, and why they might care..."
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="idea-aud" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Audience Hint
            </label>
            <input
              id="idea-aud"
              type="text"
              value={targetAudienceHint}
              onChange={(e) => setTargetAudienceHint(e.target.value)}
              placeholder="e.g. Independent school tutors in Tier 2 towns"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>
          {ideaError && <p className="text-xs text-rose-500">{ideaError}</p>}
          <button
            type="submit"
            disabled={ideaLoading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
          >
            {ideaLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{ideaLoading ? 'Validating Idea...' : 'Stress-Test Idea'}</span>
          </button>
        </form>

        {latestIdea && (
          <div className="mt-5 space-y-2.5 rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-4 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">{latestIdea.ideaTitle}</p>
            <p className="text-slate-700 dark:text-slate-200">{latestIdea.problemAnalysis}</p>
            <p className="text-slate-600 dark:text-slate-300">
              <strong>Audience:</strong> {latestIdea.targetAudience}
            </p>
            <div>
              <p className="font-semibold text-amber-700 dark:text-amber-300">Real Difficulties:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-slate-300">
                {latestIdea.potentialDifficulties.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-emerald-700 dark:text-emerald-300">Low-Cost Validation Tests:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-slate-300">
                {latestIdea.lowCostValidationExperiments.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{latestIdea.cautionNote}</p>
          </div>
        )}
      </Glass3DCard>
    </div>
  );
}
