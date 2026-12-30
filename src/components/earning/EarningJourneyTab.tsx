import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Compass, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import {
  EARNING_JOURNEY_STEPS,
  FREE_VS_PRO_EARNING_MATRIX,
  SCAM_AND_SAFETY_GUIDELINES,
} from '../../data/earningHubData.ts';
import { SKILLS } from '../../data/skills.ts';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { isSubmissionApproved } from '../../lib/missionRules.ts';
import { requestEarningRoadmap } from '../../services/aiClient.ts';
import type { EarningPreferenceMode } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function EarningJourneyTab({ hasVerifiedPro }: { hasVerifiedPro: boolean }) {
  const { state, updateEarningHub } = usePratibhaStore();
  const hub = state.earningHub;
  const activeSkillTitle = state.user?.selectedSkillId
    ? SKILLS[state.user.selectedSkillId].title
    : '';

  const [skills, setSkills] = useState(
    hub?.roadmap?.skills || activeSkillTitle || 'Poster Design and Writing',
  );
  const [enjoyCreating, setEnjoyCreating] = useState(
    hub?.roadmap?.enjoyCreating || 'Visual posters, clear landing pages, and helpful guides',
  );
  const [experienceLevel, setExperienceLevel] = useState(
    hub?.roadmap?.experienceLevel ||
      state.user?.onboardingAnswers?.experienceLevel ||
      'Beginner',
  );
  const [goalToBuild, setGoalToBuild] = useState(
    hub?.roadmap?.goalToBuild ||
      state.user?.onboardingAnswers?.learningGoal ||
      'Build 3 strong sample projects and prepare a clean service package',
  );
  const [weeklyHours, setWeeklyHours] = useState<number>(
    hub?.roadmap?.weeklyHours ||
      Math.max(3, Math.round((state.user?.onboardingAnswers?.hoursPerDay || 1) * 6)),
  );
  const [preferenceMode, setPreferenceMode] = useState<EarningPreferenceMode>(
    hub?.roadmap?.preferenceMode || 'freelancing',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stepCompletion = useMemo(() => {
    const approvedCount = state.submissions.filter(isSubmissionApproved).length;
    const readyPortfolio = state.portfolioProjects.some((p) => p.visibility === 'preview-ready');
    const lessonsCount = hub?.completedAcademyLessons.length ?? 0;
    const hasServiceOrProduct =
      (hub?.services.length ?? 0) > 0 || (hub?.digitalProducts.length ?? 0) > 0;
    const hasProposalOrComm =
      (hub?.proposals.length ?? 0) > 0 || (hub?.commDrafts.length ?? 0) > 0;
    const hasProjects = (hub?.clientProjects.length ?? 0) > 0;
    const hasEarnings = state.earnings.length > 0;
    const hasGrowthReview =
      (hub?.growthReviews.length ?? 0) > 0 || (hub?.ideaValidations.length ?? 0) > 0;

    return new Set<number>([
      ...(state.user?.selectedSkillId ? [1] : []),
      ...(approvedCount >= 1 ? [2] : []),
      ...(approvedCount >= 3 || Object.keys(state.proWorkspace?.explorerRoadmaps ?? {}).length > 0
        ? [3]
        : []),
      ...(state.portfolioProjects.length >= 1 ? [4] : []),
      ...(readyPortfolio ? [5] : []),
      ...(lessonsCount >= 3 ? [6] : []),
      ...(hasServiceOrProduct ? [7] : []),
      ...(state.portfolioProjects.length >= 1 && lessonsCount >= 1 ? [8] : []),
      ...(hasProposalOrComm ? [9] : []),
      ...(hasProjects ? [10] : []),
      ...(hasEarnings ? [11] : []),
      ...(hasGrowthReview ? [12] : []),
    ]);
  }, [hub, state]);

  const handleGenerateRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const roadmap = await requestEarningRoadmap({
        skills,
        enjoyCreating,
        experienceLevel,
        goalToBuild,
        weeklyHours,
        preferenceMode,
      });
      updateEarningHub((prev) => ({
        ...prev,
        roadmap,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate roadmap right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 12-Step Journey Map */}
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
              End-to-End Skill to Income Journey
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
              LEARN → PRACTICE → BUILD → SHOWCASE → DISCOVER → WORK → EARN → GROW
            </h2>
          </div>
          <span className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono-num text-xs font-semibold text-cyan-700 dark:text-cyan-200">
            {stepCompletion.size} / 12 steps active
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EARNING_JOURNEY_STEPS.map((step) => {
            const done = stepCompletion.has(step.stepNumber);
            return (
              <Link
                key={step.stepNumber}
                to={step.route}
                className={`group flex flex-col justify-between rounded-xl border p-3.5 transition-all hover:-translate-y-0.5 ${
                  done
                    ? 'border-emerald-500/35 bg-emerald-500/[0.06] dark:bg-emerald-500/10'
                    : 'border-slate-200 bg-slate-50/70 hover:border-cyan-400/50 dark:border-white/10 dark:bg-[#070B1E]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="font-mono-num text-violet-600 dark:text-cyan-300">
                      STEP {step.stepNumber} · {step.stage}
                    </span>
                    {done && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                  </div>
                  <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {step.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {step.summary}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </Glass3DCard>

      {/* AI Earning Roadmap Generator */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-violet-500 dark:text-cyan-300" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI Earning Roadmap Generator
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Get a realistic week-by-week learning + project roadmap tailored to your actual goals.
          </p>

          <form onSubmit={handleGenerateRoadmap} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="rm-skills" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Skills you have or are learning
              </label>
              <input
                id="rm-skills"
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="rm-enjoy" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                What you enjoy creating
              </label>
              <input
                id="rm-enjoy"
                type="text"
                value={enjoyCreating}
                onChange={(e) => setEnjoyCreating(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rm-exp" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Experience level
                </label>
                <select
                  id="rm-exp"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                >
                  <option value="complete-beginner">Complete Beginner</option>
                  <option value="tried-a-little">Tried a Little</option>
                  <option value="some-practice">Some Practice</option>
                </select>
              </div>
              <div>
                <label htmlFor="rm-hours" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Hours per week
                </label>
                <input
                  id="rm-hours"
                  type="number"
                  min={1}
                  max={60}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value) || 4)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rm-mode" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Preferred path
              </label>
              <select
                id="rm-mode"
                value={preferenceMode}
                onChange={(e) => setPreferenceMode(e.target.value as EarningPreferenceMode)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              >
                <option value="freelancing">Freelancing</option>
                <option value="services">Structured Local/Digital Services</option>
                <option value="digital-products">Digital Products</option>
                <option value="business-building">Building a Micro-Business</option>
              </select>
            </div>

            <div>
              <label htmlFor="rm-goal" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                What you want to build first
              </label>
              <textarea
                id="rm-goal"
                rows={2}
                value={goalToBuild}
                onChange={(e) => setGoalToBuild(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            {error && <p className="text-xs text-rose-500">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{loading ? 'Building Your Roadmap...' : 'Generate Practical Roadmap'}</span>
            </button>
          </form>
        </Glass3DCard>

        <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6 lg:col-span-7">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Your Personalized Action Roadmap
          </h3>

          {!hub?.roadmap ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
              <Sparkles className="mx-auto h-7 w-7 text-cyan-400" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                Fill your profile on the left and generate a step-by-step roadmap
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Powered by real Gemini guidance. Includes weekly tasks, deliverables, and honest readiness preparation.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {hub.roadmap.summary}
              </p>

              <div className="space-y-3">
                {hub.roadmap.weeks.map((week, idx) => (
                  <div
                    key={`${week.week}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-[#050816]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-violet-600 dark:text-cyan-300">
                        {week.week}
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-white">
                        {week.focusTitle}
                      </span>
                    </div>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                      {week.learningActivities.map((act, i) => (
                        <li key={i}>{act}</li>
                      ))}
                    </ul>
                    <p className="mt-2.5 rounded-lg bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-900 dark:text-cyan-200">
                      <strong>Deliverable:</strong> {week.deliverable}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-violet-500/25 bg-violet-500/10 p-3.5 text-xs text-slate-800 dark:text-slate-200">
                <strong>Next Opportunity Step:</strong> {hub.roadmap.nextOpportunityPrep}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {hub.roadmap.disclaimer}
              </p>
            </div>
          )}
        </Glass3DCard>
      </div>

      {/* Youth Safety & Scam Awareness */}
      <Glass3DCard accent="amber" interactiveTilt={false} className="p-6">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-amber-500" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Scam Prevention, Ethics &amp; Young Creator Safety
          </h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SCAM_AND_SAFETY_GUIDELINES.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5 text-xs dark:bg-amber-500/10"
            >
              <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                {item.title}
              </p>
              <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </Glass3DCard>

      {/* Free vs Pro Comparison */}
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Transparent Plan Access (Free vs PRATIBHA PRO ₹299/mo)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              All core lessons, calculators, trackers, and safety guides stay permanently Free.
            </p>
          </div>
          {!hasVerifiedPro && (
            <Link
              to="/pro"
              className="rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
            >
              Explore PRATIBHA PRO
            </Link>
          )}
        </div>

        <div className="mt-4 w-full max-w-full overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Module / Feature</th>
                <th className="py-2.5 pr-4 font-semibold">Free Plan</th>
                <th className="py-2.5 font-semibold">PRATIBHA PRO (₹299/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {FREE_VS_PRO_EARNING_MATRIX.map((row) => (
                <tr key={row.feature}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{row.feature}</td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{row.free}</td>
                  <td className="py-2.5 font-medium text-violet-700 dark:text-cyan-300">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Glass3DCard>
    </div>
  );
}
