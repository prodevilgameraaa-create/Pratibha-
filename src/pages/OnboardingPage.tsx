import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { SKILLS } from '../data/skills.ts';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { requestSkillRecommendation } from '../services/aiClient.ts';
import { pratibhaStorage } from '../services/storage.ts';
import type {
  DeviceType,
  ExperienceLevel,
  OnboardingAnswers,
  SkillId,
  SkillRecommendation,
  WorkPreference,
} from '../types/pratibha.ts';

const INTEREST_OPTIONS = [
  'Posters & social graphics',
  'Writing & storytelling',
  'Small businesses & local shops',
  'Education & study guides',
  'Food, craft & lifestyle brands',
  'Community events & clubs',
];

const ABILITY_OPTIONS = [
  'Never tried freelancing yet',
  'Designed school/college slides or flyers',
  'Written captions, notes, or essays',
  'Comfortable using smartphone apps',
  'Basic Canva or photo editing',
  'Good at explaining topics clearly',
];

const LEARNING_GOAL_PRESETS = [
  'Build my first portfolio project in 14 days',
  'Create clean posters for school clubs & local shops',
  'Improve practical writing & communication skills',
  'Learn freelance basics for safe weekend projects',
];

const DEFAULT_ANSWERS: OnboardingAnswers = {
  displayName: '',
  interests: [],
  existingAbilities: [],
  learningGoal: '',
  hoursPerDay: 1,
  device: 'phone',
  preferredWorkType: 'visual-design',
  experienceLevel: 'complete-beginner',
};

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { state, completeOnboarding } = usePratibhaStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [answers, setAnswers] = useState<OnboardingAnswers>(() => {
    const savedDraft = pratibhaStorage.loadOnboardingDraft();
    const existing = state.user?.onboardingAnswers;
    return {
      ...DEFAULT_ANSWERS,
      ...existing,
      ...savedDraft,
    };
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<SkillRecommendation | null>(
    () => state.user?.recommendation ?? null,
  );
  const [chosenSkillId, setChosenSkillId] = useState<SkillId | null>(
    () => state.user?.selectedSkillId ?? state.user?.recommendation?.recommendedSkillId ?? null,
  );

  // Autosave onboarding answers on every edit
  useEffect(() => {
    pratibhaStorage.saveOnboardingDraft(answers);
  }, [answers]);

  const toggleArrayItem = (field: 'interests' | 'existingAbilities', value: string) => {
    setAnswers((prev) => {
      const list = prev[field];
      const next = list.includes(value) ? list.filter((i) => i !== value) : [...list, value];
      return { ...prev, [field]: next };
    });
  };

  const handleAnalyzeWithGemini = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rec = await requestSkillRecommendation(answers);
      setRecommendation(rec);
      setChosenSkillId(rec.recommendedSkillId);
      setStep(4);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not reach Gemini Skill Advisor right now. Please retry.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSkill = () => {
    const finalSkill: SkillId =
      chosenSkillId ?? recommendation?.recommendedSkillId ?? 'canva-poster-design';
    completeOnboarding({
      answers,
      selectedSkillId: finalSkill,
      recommendation,
    });
    navigate('/dashboard');
  };

  const alternativeSkillId: SkillId =
    (chosenSkillId ?? recommendation?.recommendedSkillId) === 'canva-poster-design'
      ? 'content-writing'
      : 'canva-poster-design';

  return (
    <AppShell
      title="Skill DNA Onboarding"
      subtitle="Answer a few honest questions so PRATIBHA can match you to the strongest Phase 1 skill path."
    >
      <div className="mx-auto max-w-3xl">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Step {step} of 4</span>
            <span>
              {step === 1
                ? 'Background'
                : step === 2
                  ? 'Interests & Abilities'
                  : step === 3
                    ? 'Time, Device & Style'
                    : 'Skill Match'}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE] transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {/* Step 1: Name & Experience */}
        {step === 1 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] sm:p-8">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Who is starting this journey?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Your name is optional and stays stored locally on your device. Knowing your current
              starting point helps keep Day 1 recommendations realistic.
            </p>

            <div className="mt-6 space-y-6">
              <div>
                <label
                  htmlFor="displayName"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Display name (optional)
                </label>
                <input
                  id="displayName"
                  type="text"
                  value={answers.displayName}
                  onChange={(e) => setAnswers((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="e.g. Aarav or Priya"
                  maxLength={60}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#7C3AED] focus:outline-none dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="learningGoal"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Main learning goal (optional)
                </label>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Tell Skill DNA what you hope to build or learn first.
                </p>
                <input
                  id="learningGoal"
                  type="text"
                  value={answers.learningGoal ?? ''}
                  onChange={(e) => setAnswers((p) => ({ ...p, learningGoal: e.target.value }))}
                  placeholder="e.g. Build a real sample project for my portfolio"
                  maxLength={160}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#7C3AED] focus:outline-none dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {LEARNING_GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, learningGoal: preset }))}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                        answers.learningGoal === preset
                          ? 'border-[#7C3AED] bg-violet-600/10 text-violet-800 dark:border-cyan-400 dark:text-cyan-200'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-slate-400'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Current experience level
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Why we ask: ensures feedback tone and starting explanations fit your comfort level.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: 'complete-beginner',
                        label: 'Complete beginner',
                        desc: 'Never built a deliverable before',
                      },
                      {
                        id: 'tried-a-little',
                        label: 'Tried a little',
                        desc: 'Made notes or posters casually',
                      },
                      {
                        id: 'some-practice',
                        label: 'Some practice',
                        desc: 'Want structured proof & critique',
                      },
                    ] as Array<{ id: ExperienceLevel; label: string; desc: string }>
                  ).map((opt) => {
                    const selected = answers.experienceLevel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswers((p) => ({ ...p, experienceLevel: opt.id }))}
                        className={`rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? 'border-[#7C3AED] bg-violet-600/10 text-slate-900 dark:border-cyan-400 dark:bg-violet-600/20 dark:text-white'
                            : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/25'
                        }`}
                      >
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* Step 2: Interests & Existing Abilities */}
        {step === 2 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] sm:p-8">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Interests &amp; Existing Abilities
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Why we ask: matching your natural curiosity keeps a 14-day mission streak sustainable
              without forced motivation.
            </p>

            <div className="mt-6 space-y-6">
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  What kind of work sparks your interest? (Select all that apply)
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {INTEREST_OPTIONS.map((item) => {
                    const active = answers.interests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleArrayItem('interests', item)}
                        className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-left text-sm transition-colors ${
                          active
                            ? 'border-[#7C3AED] bg-violet-600/10 font-medium text-violet-900 dark:border-cyan-400 dark:bg-violet-600/20 dark:text-white'
                            : 'border-slate-200 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:text-slate-300 dark:hover:border-white/25'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Which abilities or habits do you already have?
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {ABILITY_OPTIONS.map((item) => {
                    const active = answers.existingAbilities.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleArrayItem('existingAbilities', item)}
                        className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-left text-sm transition-colors ${
                          active
                            ? 'border-[#7C3AED] bg-violet-600/10 font-medium text-violet-900 dark:border-cyan-400 dark:bg-violet-600/20 dark:text-white'
                            : 'border-slate-200 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:text-slate-300 dark:hover:border-white/25'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* Step 3: Time, Device & Work Type */}
        {step === 3 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] sm:p-8">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Schedule, Device &amp; Work Preference
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Why we ask: both Phase 1 skills work on a smartphone or laptop, but your available
              daily time and creative preference help choose the smoothest first path.
            </p>

            <div className="mt-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Available time per day
                </label>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { value: 0.5, label: '30 mins' },
                    { value: 1, label: '1 hour' },
                    { value: 2, label: '2 hours' },
                    { value: 3, label: '3+ hours' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, hoursPerDay: opt.value }))}
                      className={`min-h-[44px] rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                        answers.hoursPerDay === opt.value
                          ? 'border-[#7C3AED] bg-violet-600/10 text-violet-900 dark:border-cyan-400 dark:bg-violet-600/20 dark:text-white'
                          : 'border-slate-200 text-slate-700 dark:border-white/10 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Primary device
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      { id: 'phone', label: 'Smartphone', desc: 'I create mainly on a mobile phone' },
                      { id: 'laptop', label: 'Laptop / Desktop', desc: 'I have regular keyboard & larger screen access' },
                    ] as Array<{ id: DeviceType; label: string; desc: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, device: opt.id }))}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        answers.device === opt.id
                          ? 'border-[#7C3AED] bg-violet-600/10 dark:border-cyan-400 dark:bg-violet-600/20'
                          : 'border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{opt.label}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Preferred creative work
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      { id: 'visual-design', label: 'Visual Design', desc: 'Layouts, posters, colours' },
                      { id: 'writing-storytelling', label: 'Writing & Ideas', desc: 'Hooks, articles, clarity' },
                      { id: 'both', label: 'Open to Either', desc: 'Let AI recommend best fit' },
                    ] as Array<{ id: WorkPreference; label: string; desc: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, preferredWorkType: opt.id }))}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        answers.preferredWorkType === opt.id
                          ? 'border-[#7C3AED] bg-violet-600/10 dark:border-cyan-400 dark:bg-violet-600/20'
                          : 'border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{opt.label}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                <div className="flex-1">
                  <p className="font-medium">Recommendation request failed</p>
                  <p className="mt-1 text-xs opacity-90">{errorMsg}</p>
                </div>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={handleAnalyzeWithGemini}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Analyzing Skill DNA...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Get AI Skill Recommendation</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        {/* Step 4: Recommendation & Reconsider Option */}
        {step === 4 && recommendation && chosenSkillId && (
          <section
            className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] sm:p-8"
            data-testid="skill-recommendation-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <p className="text-xs font-medium text-cyan-600 dark:text-cyan-300">
                  Phase 1 Recommended Skill Path
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {SKILLS[chosenSkillId].title}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                14-Day Mission Path · {SKILLS[chosenSkillId].toolsNeeded}
              </span>
            </div>

            {chosenSkillId === recommendation.recommendedSkillId ? (
              <div className="mt-5 space-y-5 text-sm text-slate-700 dark:text-slate-300">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Why this fits your Skill DNA
                  </h3>
                  <p className="mt-1.5 leading-relaxed">{recommendation.explanation}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Why it is a practical starting point
                  </h3>
                  <p className="mt-1.5 leading-relaxed">{recommendation.whyReasonable}</p>
                </div>
                <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-4">
                  <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                    Your First Suggested Action
                  </p>
                  <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                    {recommendation.firstAction}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p>
                  You chose to switch to <strong>{SKILLS[chosenSkillId].title}</strong> instead of
                  the AI pick ({SKILLS[recommendation.recommendedSkillId].title}).
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {SKILLS[chosenSkillId].description}
                </p>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Edit Answers</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChosenSkillId(alternativeSkillId)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Reconsider: Try {SKILLS[alternativeSkillId].shortTitle}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirmSkill}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Enter Command Centre</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
