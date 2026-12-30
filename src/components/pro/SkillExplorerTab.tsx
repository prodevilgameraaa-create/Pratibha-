import React, { Suspense, lazy, useState } from 'react';
import { BookOpen, CheckCircle2, Circle, Compass, Loader2, Sparkles, Target } from 'lucide-react';
import { SKILL_EXPLORER_CURRICULUM } from '../../data/skillExplorerCurriculum.ts';
import { NeuralCoreIndicator } from '../ui/NeuralCoreIndicator.tsx';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { EXPLORER_SKILL_TRACKS } from '../../lib/subscriptionRules.ts';
import {
  AiApiError,
  requestSkillExplorerFeedback,
  requestSkillExplorerRoadmap,
} from '../../services/aiClient.ts';
import type { ExplorerSkillTrack } from '../../types/pratibha.ts';
import { SkillEarningRoadmapPanel } from '../earning-roadmap/SkillEarningRoadmapPanel.tsx';

const SkillExplorerGalaxy = lazy(() => import('../three/SkillExplorerGalaxy.tsx'));

export function SkillExplorerTab() {
  const { state, saveExplorerRoadmap, saveExplorerFeedback, toggleExplorerLesson } =
    usePratibhaStore();
  const [selectedTrack, setSelectedTrack] = useState<ExplorerSkillTrack>('Website development');
  const [learnerGoal, setLearnerGoal] = useState('');
  const [challengeWork, setChallengeWork] = useState('');
  const [loadingRoadmap, setLoadingRoadmap] = useState(false);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showEarningRoadmap, setShowEarningRoadmap] = useState(false);

  const curriculum = SKILL_EXPLORER_CURRICULUM[selectedTrack];
  const completedLessons = state.proWorkspace?.explorerLessonProgress?.[selectedTrack] ?? [];
  const roadmap = state.proWorkspace?.explorerRoadmaps[selectedTrack];
  const challengeFeedback = state.proWorkspace?.explorerChallengeFeedback[selectedTrack];

  const handleGenerateRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoadingRoadmap(true);
    try {
      const next = await requestSkillExplorerRoadmap({
        skillTrack: selectedTrack,
        learnerGoal,
      });
      saveExplorerRoadmap(selectedTrack, next);
    } catch (err) {
      setErrorMsg(
        err instanceof AiApiError
          ? err.message
          : 'Unable to generate roadmap right now. Please try again.',
      );
    } finally {
      setLoadingRoadmap(false);
    }
  };

  const handleCheckChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoadingFeedback(true);
    try {
      const feedback = await requestSkillExplorerFeedback({
        skillTrack: selectedTrack,
        learnerGoal,
        challengeSubmission: challengeWork,
      });
      saveExplorerFeedback(selectedTrack, feedback);
    } catch (err) {
      setErrorMsg(
        err instanceof AiApiError
          ? err.message
          : 'Unable to evaluate skill challenge right now.',
      );
    } finally {
      setLoadingFeedback(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              AI Skill Explorer Galaxy (9 Practical Tracks)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select any orbital track for structured Foundation-to-Capstone lessons, AI custom
              roadmaps, and hands-on practice challenge feedback.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <NeuralCoreIndicator
              label={loadingRoadmap ? 'Generating Track...' : 'Galaxy Ready'}
              active={loadingRoadmap}
            />
            <Compass className="h-5 w-5 text-cyan-400" />
          </div>
        </div>

        {/* 3D Interactive Skill Galaxy */}
        <div className="mt-5 h-56 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#050816]">
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                Loading 3D Skill Galaxy...
              </div>
            }
          >
            <SkillExplorerGalaxy
              tracks={EXPLORER_SKILL_TRACKS}
              selectedTrack={selectedTrack}
              savedTracks={state.proWorkspace?.explorerRoadmaps ?? {}}
              onSelectTrack={setSelectedTrack}
              reducedMotion={state.preferences.reducedMotion}
            />
          </Suspense>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {EXPLORER_SKILL_TRACKS.map((track) => {
            const active = selectedTrack === track;
            const trackDone = (state.proWorkspace?.explorerLessonProgress?.[track] ?? []).length;
            const hasSaved = Boolean(state.proWorkspace?.explorerRoadmaps[track]);
            return (
              <button
                key={track}
                type="button"
                onClick={() => setSelectedTrack(track)}
                className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'border-violet-500 bg-violet-600/15 text-violet-700 dark:border-cyan-400/60 dark:bg-violet-600/25 dark:text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300 dark:hover:border-white/25'
                }`}
              >
                <span className="truncate pr-2">{track}</span>
                <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-slate-400">
                  {trackDone > 0 && <span className="font-mono-num text-cyan-400">{trackDone}/3</span>}
                  {hasSaved && <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleGenerateRoadmap} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="se-goal"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Personalize AI roadmap for your schedule or interest (optional)
            </label>
            <input
              id="se-goal"
              type="text"
              value={learnerGoal}
              onChange={(e) => setLearnerGoal(e.target.value)}
              placeholder={`e.g., I have 45 min daily and want practical ${selectedTrack} skills`}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={loadingRoadmap}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60 whitespace-nowrap"
          >
            {loadingRoadmap ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{roadmap ? 'Refresh AI Roadmap' : 'Personalize with AI'}</span>
          </button>
        </form>

        {errorMsg && (
          <p role="alert" className="mt-3 text-xs text-rose-500 dark:text-rose-300">
            {errorMsg}
          </p>
        )}
      </section>

      {/* Structured Pre-Built Core Curriculum for Selected Track */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{curriculum.track} · Core Curriculum</span>
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              {curriculum.tagline}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {curriculum.beginnerFit} · Suggested tools: {curriculum.tools.join(', ')}
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-cyan-600 dark:text-cyan-300">
            {completedLessons.length} / {curriculum.lessons.length} lessons completed
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {curriculum.lessons.map((lesson) => {
            const done = completedLessons.includes(lesson.id);
            return (
              <article
                key={lesson.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  done
                    ? 'border-emerald-500/40 bg-emerald-500/5 dark:bg-emerald-500/10'
                    : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#050816]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="text-violet-600 dark:text-cyan-300">{lesson.difficulty}</span>
                    <span className="font-mono-num text-slate-400">{lesson.durationLabel}</span>
                  </div>
                  <h4 className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {lesson.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {lesson.explanation}
                  </p>
                  <div className="mt-3 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    <p>
                      <strong className="text-slate-900 dark:text-white">Exercise: </strong>
                      {lesson.assignment}
                    </p>
                    <p>
                      <strong className="text-slate-900 dark:text-white">Deliverable: </strong>
                      {lesson.deliverable}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleExplorerLesson(selectedTrack, lesson.id)}
                  className={`mt-4 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    done
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5'
                  }`}
                >
                  {done ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Completed</span>
                    </>
                  ) : (
                    <>
                      <Circle className="h-3.5 w-3.5" />
                      <span>Mark Lesson Done</span>
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Practice Challenge Submission & Final Project */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] lg:col-span-7">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
            <Target className="h-4 w-4" />
            <span>{roadmap ? roadmap.skillChallenge.title : 'Practice Challenge'}</span>
          </div>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
            {roadmap ? roadmap.skillChallenge.brief : curriculum.practiceChallenge}
          </p>
          {roadmap && roadmap.skillChallenge.successCriteria.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
              {roadmap.skillChallenge.successCriteria.map((c) => (
                <li key={c}>· {c}</li>
              ))}
            </ul>
          )}

          <form onSubmit={handleCheckChallenge} className="mt-5 space-y-3">
            <label
              htmlFor="se-challenge"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Submit your practice challenge work for AI review
            </label>
            <textarea
              id="se-challenge"
              rows={4}
              value={challengeWork}
              onChange={(e) => setChallengeWork(e.target.value)}
              placeholder="Paste your draft, copy, layout choices, or step-by-step deliverable..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
            <button
              type="submit"
              disabled={loadingFeedback}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {loadingFeedback ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Get AI Challenge Feedback</span>
            </button>
          </form>

          {challengeFeedback && (
            <div className="mt-5 rounded-xl border border-violet-500/35 bg-[#050816] p-4 text-xs text-slate-200">
              <p className="font-semibold text-cyan-300">Verdict: {challengeFeedback.verdict}</p>
              <p className="mt-1.5 leading-relaxed text-slate-300">{challengeFeedback.summary}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-emerald-300">Strengths</p>
                  <ul className="mt-1 space-y-1 text-slate-300">
                    {challengeFeedback.strengths.map((s) => (
                      <li key={s}>· {s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-amber-300">Improvements</p>
                  <ul className="mt-1 space-y-1 text-slate-300">
                    {challengeFeedback.improvements.map((i) => (
                      <li key={i}>· {i}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="mt-3 text-cyan-200">
                <strong>Next Action: </strong>
                {challengeFeedback.nextAction}
              </p>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-violet-500/35 bg-[#080C1F] p-6 text-white lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Final Capstone Brief
          </p>
          <h3 className="mt-2 font-display text-xl font-bold text-white">
            {roadmap ? roadmap.finalProject.title : `${curriculum.track} Capstone`}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {roadmap ? roadmap.finalProject.description : curriculum.finalProjectBrief}
          </p>

          {roadmap && (
            <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-[#050816] p-4 text-xs text-slate-300">
              <p className="font-semibold text-white">AI Personalized Lessons</p>
              <ul className="space-y-1">
                {roadmap.lessons.map((l, idx) => (
                  <li key={l.title}>
                    {idx + 1}. {l.title} — {l.deliverable}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-4 text-[11px] text-slate-400">
            Build verifiable portfolio pieces—PRATIBHA does not promise income or placement.
          </p>
        </section>
      </div>

      {/* Connected Earning Roadmap for Any AI Skill Creator Track */}
      <section className="rounded-2xl border border-cyan-400/25 bg-[#080C1F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <Compass className="h-3.5 w-3.5" />
              EARNING ROADMAP — TURN YOUR SKILL INTO AN OPPORTUNITY
            </p>
            <h3 className="mt-1 text-base font-bold text-white">
              Custom 8-Stage Earning Roadmap for {selectedTrack}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowEarningRoadmap((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
          >
            <Compass className="h-4 w-4" />
            <span>{showEarningRoadmap ? 'Hide Earning Roadmap' : 'Generate & Open Earning Roadmap'}</span>
          </button>
        </div>
        {showEarningRoadmap && (
          <div className="mt-5">
            <SkillEarningRoadmapPanel
              skillId={`custom-${selectedTrack.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              skillTitle={selectedTrack}
              compact
            />
          </div>
        )}
      </section>
    </div>
  );
}
