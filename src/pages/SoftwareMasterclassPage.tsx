import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Copy,
  Layers,
  Loader2,
  Lock,
  Save,
  ShieldAlert,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { SoftwareMentorPanel } from '../components/software/SoftwareMentorPanel.tsx';
import { SoftwareProjectsPanel } from '../components/software/SoftwareProjectsPanel.tsx';
import { SubscriptionExpiredNotice } from '../components/pro/SubscriptionCountdownCard.tsx';
import { useSubscription } from '../hooks/useSubscription.tsx';
import {
  computeSoftwareCourseCompletion,
  type GoogleAiStudioWorkflowStep,
  type PublicSoftwareOverview,
  type SoftwareMasterclassProgress,
  type SoftwareProjectSpec,
  type SoftwareRoadmapStageClient,
  type SoftwareStageId,
} from '../lib/softwareMasterclassRules.ts';
import {
  fetchSoftwareCourse,
  fetchSoftwareOverview,
  postSoftwareProgress,
} from '../services/softwareMasterclassClient.ts';

type CourseSectionTab = 'roadmap' | 'projects' | 'workflow' | 'mentor';

export default function SoftwareMasterclassPage() {
  const { subscription } = useSubscription();
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [overview, setOverview] = useState<PublicSoftwareOverview | null>(null);
  const [stages, setStages] = useState<SoftwareRoadmapStageClient[]>([]);
  const [projects, setProjects] = useState<SoftwareProjectSpec[]>([]);
  const [workflow, setWorkflow] = useState<GoogleAiStudioWorkflowStep[]>([]);
  const [progress, setProgress] = useState<SoftwareMasterclassProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<CourseSectionTab>('roadmap');
  const [activeStageId, setActiveStageId] = useState<SoftwareStageId>('idea');
  const [mentorContext, setMentorContext] = useState<string | undefined>(undefined);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [draftNotes, setDraftNotes] = useState<string>('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const loadCourseData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ov = await fetchSoftwareOverview();
      setOverview(ov.overview);
      setHasAccess(ov.hasAccess);

      if (ov.hasAccess) {
        const course = await fetchSoftwareCourse();
        setStages(course.stages);
        setProjects(course.projects);
        setWorkflow(course.workflow);
        setProgress(course.progress);
      } else {
        setStages([]);
        setProjects([]);
        setWorkflow([]);
        setProgress(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load the AI Software Builder Masterclass.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourseData();
  }, [loadCourseData, subscription.status, subscription.hasProAccess]);

  const activeStage = useMemo(
    () => stages.find((s) => s.id === activeStageId) ?? stages[0] ?? null,
    [stages, activeStageId],
  );

  useEffect(() => {
    if (!activeStage || !progress) return;
    setDraftNotes(progress.assignmentNotes[activeStage.id] ?? '');
    setQuizAnswers({});
  }, [activeStage?.id, progress?.updatedAt]);

  const stats = useMemo(() => {
    if (!progress) return null;
    return computeSoftwareCourseCompletion(
      progress,
      stages.length,
      overview?.moduleCount ?? 22,
      workflow.length,
    );
  }, [progress, stages.length, overview?.moduleCount, workflow.length]);

  const runProgressUpdate = async (
    key: string,
    payload: Record<string, unknown>,
    successMsg?: string,
  ) => {
    setBusyAction(key);
    setError(null);
    setNotice(null);
    try {
      const res = await postSoftwareProgress(payload);
      setProgress(res.progress);
      if (successMsg) setNotice(successMsg);
      return res;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save progress.');
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyPrompt = async (id: string, prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      setError('Copy failed — please select and copy the text manually.');
    }
  };

  if (loading) {
    return (
      <AppShell
        title="AI Software Builder Masterclass"
        subtitle="Checking your subscription access with the server..."
      >
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#080C1F] py-20 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
          <span>Loading AI Software Builder Masterclass...</span>
        </div>
      </AppShell>
    );
  }

  // Strictly metadata-only locked view for Free / unauthenticated learners
  if (!hasAccess && overview) {
    return (
      <AppShell
        title={overview.title}
        subtitle={overview.subtitle}
      >
        <div className="space-y-8">
          <section className="overflow-hidden rounded-2xl border border-violet-500/35 bg-[#050816] text-white">
            <div className="grid items-stretch lg:grid-cols-12">
              <div className="flex min-w-0 flex-col justify-between p-5 sm:p-8 lg:col-span-7">
                <div className="min-w-0">
                  {subscription.status === 'expired' && (
                    <div className="mb-5">
                      <SubscriptionExpiredNotice
                        billingCycle={subscription.billingCycle}
                        currentPeriodStart={subscription.currentPeriodStart}
                        currentPeriodEnd={subscription.currentPeriodEnd}
                        compact
                      />
                    </div>
                  )}
                  <p className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-violet-300">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>PRATIBHA PRO Exclusive · {overview.duration}</span>
                  </p>
                  <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl [text-wrap:balance] break-words">
                    {overview.title}
                  </h2>
                  <p className="mt-1.5 text-sm font-medium text-cyan-300 break-words">{overview.subtitle}</p>
                  <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
                    {overview.description}
                  </p>

                  <div className="mt-6">
                    <p className="text-xs font-semibold text-white">What you will master</p>
                    <ul className="mt-2.5 space-y-2 text-sm text-slate-300">
                      {overview.learningOutcomes.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-8 space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to="/pro"
                      className="inline-flex min-h-[46px] max-w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 sm:whitespace-nowrap"
                    >
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>Upgrade to PRATIBHA PRO</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </Link>
                    <Link
                      to="/masterclass"
                      className="inline-flex min-h-[46px] max-w-full items-center justify-center rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-cyan-400/40 sm:whitespace-nowrap"
                    >
                      Open 15-Day Web Masterclass
                    </Link>
                  </div>
                  <p className="text-xs text-amber-200">
                    Full lessons, copyable prompts, guided Projects A–E, assignments, and the AI
                    Software Development Mentor are locked on the backend for active verified PRO
                    subscribers and the verified owner.
                  </p>
                </div>
              </div>

              <div className="relative min-h-[260px] bg-[#070B1E] lg:col-span-5">
                <img
                  src={overview.previewImageUrl}
                  alt="AI Software Builder Masterclass 3D architecture preview"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050816]/85 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#050816]/70 lg:via-transparent lg:to-transparent" />
              </div>
            </div>
          </section>

          {/* Locked Curriculum Preview (Titles only — zero protected content fetched) */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-white/10 bg-[#080C1F] p-5 sm:p-6">
              <h3 className="font-display text-lg font-bold text-white">
                10-Stage Engineering Roadmap (Preview)
              </h3>
              <ol className="mt-4 space-y-2.5 text-sm">
                {overview.roadmapPreview.map((stage) => (
                  <li
                    key={stage.id}
                    className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="shrink-0 font-mono-num text-xs text-cyan-300">
                        {String(stage.order).padStart(2, '0')}
                      </span>
                      <span className="truncate text-slate-200">{stage.title}</span>
                    </div>
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-white/10 bg-[#080C1F] p-5 sm:p-6">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  5 Guided Real Software Projects
                </h3>
                <div className="mt-4 space-y-3">
                  {overview.projectPreviews.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-start justify-between gap-3 border-b border-white/[0.06] pb-3 last:border-b-0 last:pb-0"
                    >
                      <div>
                        <p className="text-xs font-medium text-cyan-300">{p.code}</p>
                        <p className="text-sm font-semibold text-white">{p.title}</p>
                        <p className="text-xs text-slate-400">{p.subtitle}</p>
                      </div>
                      <Lock className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                {overview.externalDisclaimer}
              </p>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  // Full Unlocked PRO / Owner Academy Experience
  return (
    <AppShell
      title={overview?.title ?? 'AI Software Builder Masterclass'}
      subtitle={overview?.subtitle ?? 'From Idea to Working Software — Powered by Google AI Studio'}
    >
      <div className="space-y-6">
        {/* Hero Progress Header */}
        {overview && stats && (
          <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#050816]">
            <div className="grid items-stretch lg:grid-cols-12">
              <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-8">
                <div>
                  <p className="text-xs font-medium text-cyan-300">
                    PRO Unlocked · {overview.duration}
                  </p>
                  <h2 className="mt-1.5 font-display text-2xl font-bold text-white sm:text-3xl [text-wrap:balance]">
                    {overview.title}
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
                    {overview.description}
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-white/10 bg-[#080C1F] px-3.5 py-3">
                    <p className="text-[11px] text-slate-400">Overall</p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-cyan-300">
                      {stats.overallPercent}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#080C1F] px-3.5 py-3">
                    <p className="text-[11px] text-slate-400">Stages</p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-white">
                      {stats.stagesDone}/{stages.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#080C1F] px-3.5 py-3">
                    <p className="text-[11px] text-slate-400">Modules</p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-violet-300">
                      {stats.modulesDone}/{overview.moduleCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#080C1F] px-3.5 py-3">
                    <p className="text-[11px] text-slate-400">Workflow</p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-emerald-300">
                      {stats.workflowDone}/{workflow.length}
                    </p>
                  </div>
                </div>
              </div>

              <div className="relative hidden min-h-[220px] bg-[#070B1E] lg:col-span-4 lg:block">
                <img
                  src={overview.previewImageUrl}
                  alt="AI Software Builder Masterclass 3D architecture"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#050816] via-[#050816]/30 to-transparent" />
              </div>
            </div>
          </section>
        )}

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Course sections"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#080C1F] p-2"
        >
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'roadmap', label: 'Interactive Roadmap', Icon: BookOpen },
                { id: 'projects', label: 'Real Projects (A–E)', Icon: Layers },
                { id: 'workflow', label: '15-Step Studio Workflow', Icon: Workflow },
                { id: 'mentor', label: 'AI Software Mentor', Icon: Code2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <Link
            to="/masterclass"
            className="px-3 text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
          >
            Website Masterclass →
          </Link>
        </div>

        {(error || notice) && (
          <div
            role={error ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              error
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-100'
                : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
            }`}
          >
            <span>{error || notice}</span>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setNotice(null);
              }}
              className="underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: Interactive 10-Stage Roadmap */}
        {activeTab === 'roadmap' && progress && activeStage && (
          <div className="space-y-6">
            {/* Clickable Pipeline */}
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#080C1F] p-4">
              <div className="flex min-w-max items-center gap-2">
                {stages.map((st, idx) => {
                  const selected = st.id === activeStage.id;
                  const done = progress.completedStages.includes(st.id);
                  return (
                    <React.Fragment key={st.id}>
                      <button
                        type="button"
                        onClick={() => setActiveStageId(st.id)}
                        className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                          selected
                            ? 'border-cyan-400 bg-gradient-to-r from-[#7C3AED]/80 to-[#0891B2]/80 text-white'
                            : done
                              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:border-emerald-300'
                              : 'border-white/10 bg-[#050816] text-slate-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                        ) : (
                          <span className="font-mono-num text-[11px] opacity-75">
                            {String(st.order).padStart(2, '0')}
                          </span>
                        )}
                        <span>{st.shortLabel}</span>
                      </button>
                      {idx < stages.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Active Stage Detail */}
            <article className="rounded-2xl border border-white/10 bg-[#080C1F] p-5 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div className="max-w-2xl">
                  <p className="font-mono-num text-xs font-medium text-cyan-300">
                    Stage {String(activeStage.order).padStart(2, '0')} of {stages.length} ·{' '}
                    {activeStage.shortLabel}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-white">
                    {activeStage.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {activeStage.summary}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction === 'stage'}
                    onClick={() =>
                      void runProgressUpdate(
                        'stage',
                        { action: 'toggle_stage', stageId: activeStage.id },
                        progress.completedStages.includes(activeStage.id)
                          ? 'Stage marked in progress.'
                          : `Stage ${activeStage.order} marked complete!`,
                      )
                    }
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                      progress.completedStages.includes(activeStage.id)
                        ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                        : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                    }`}
                  >
                    {progress.completedStages.includes(activeStage.id) ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                    <span>
                      {progress.completedStages.includes(activeStage.id)
                        ? 'Stage Completed'
                        : 'Mark Stage Complete'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMentorContext(`Stage ${activeStage.order}: ${activeStage.title}`);
                      setActiveTab('mentor');
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-cyan-200 hover:border-cyan-400/50 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Ask Mentor</span>
                  </button>
                </div>
              </div>

              {/* Modules Covered */}
              <div>
                <h3 className="text-sm font-semibold text-white">Learning Modules in This Stage</h3>
                <div className="mt-3 grid gap-2.5 md:grid-cols-2">
                  {activeStage.modules.map((mod) => {
                    const checked = progress.completedModules.includes(mod.moduleNumber);
                    return (
                      <button
                        key={mod.moduleNumber}
                        type="button"
                        onClick={() =>
                          void runProgressUpdate('module', {
                            action: 'toggle_module',
                            moduleNumber: mod.moduleNumber,
                          })
                        }
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          checked
                            ? 'border-emerald-400/35 bg-emerald-500/[0.07]'
                            : 'border-white/10 bg-[#050816] hover:border-white/25'
                        }`}
                      >
                        {checked ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        )}
                        <div>
                          <p className="font-mono-num text-[11px] text-cyan-300">
                            Module {mod.moduleNumber}
                          </p>
                          <p className="text-sm font-semibold text-white">{mod.title}</p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {mod.keyTakeaway}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Full Lesson & Example */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <h3 className="text-sm font-semibold text-white">Full Lesson</h3>
                  {activeStage.fullLesson.map((para, idx) => (
                    <p key={idx} className="text-sm leading-relaxed text-slate-300">
                      {para}
                    </p>
                  ))}
                  <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
                    <p className="text-xs font-semibold text-cyan-300">Practical Takeaway</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-200">
                      {activeStage.practicalExplanation}
                    </p>
                  </div>
                </div>
                <div className="space-y-4 lg:col-span-5">
                  <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-4">
                    <p className="text-xs font-semibold text-violet-200">
                      {activeStage.exampleTitle}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-200">
                      {activeStage.exampleBody}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
                    <p className="text-xs font-semibold text-white">Completion Requirements</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      {activeStage.completionRequirements.map((req) => (
                        <li key={req}>· {req}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Copyable Prompts */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Copyable Prompts</h3>
                <div className="grid gap-3 lg:grid-cols-2">
                  {activeStage.prompts.map((pr) => (
                    <div
                      key={pr.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#050816] p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-cyan-300">
                            {pr.tool} · {pr.label}
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleCopyPrompt(pr.id, pr.prompt)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
                          >
                            {copiedId === pr.id ? (
                              <Check className="h-3 w-3 text-emerald-300" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedId === pr.id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <p className="mt-2 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
                          {pr.prompt}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Assignment Notes */}
              <div className="rounded-xl border border-white/10 bg-[#050816] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Assignment: {activeStage.assignment.title}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Deliverable: {activeStage.assignment.deliverable}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction === 'assignment'}
                    onClick={() =>
                      void runProgressUpdate(
                        'assignment',
                        {
                          action: 'save_assignment',
                          stageId: activeStage.id,
                          notes: draftNotes,
                        },
                        'Assignment notes saved to your account.',
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-[#050816] hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Notes</span>
                  </button>
                </div>
                <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-300">
                  {activeStage.assignment.instructions.map((ins) => (
                    <li key={ins}>{ins}</li>
                  ))}
                </ol>
                <textarea
                  rows={4}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Write your problem brief, SRD, schema, test log, or handover notes here (saved to your account)..."
                  className="w-full rounded-xl border border-white/15 bg-[#080C1F] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none [color-scheme:dark]"
                />
              </div>

              {/* Knowledge Quiz (server-graded) */}
              {activeStage.quiz.length > 0 && (() => {
                const savedResult = progress.quizResults[activeStage.id];
                return (
                  <div className="rounded-xl border border-white/10 bg-[#050816] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">Knowledge Check Quiz</h3>
                      {savedResult && (
                        <span
                          className={`font-mono-num text-xs font-semibold ${
                            savedResult.passed ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          Last score: {savedResult.score}/{savedResult.total} (
                          {savedResult.passed ? 'Passed' : 'Review & retry'})
                        </span>
                      )}
                    </div>

                    <div className="space-y-4">
                      {activeStage.quiz.map((q, qi) => {
                        const feedback = savedResult?.explanations.find((e) => e.id === q.id);
                        return (
                          <div key={q.id} className="space-y-2">
                            <p className="text-sm font-medium text-white">
                              {qi + 1}. {q.question}
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {q.options.map((opt, oi) => {
                                const picked = quizAnswers[q.id] === oi;
                                const isRevealedCorrect = feedback && feedback.correctIndex === oi;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }))
                                    }
                                    className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                                      picked
                                        ? 'border-violet-400 bg-violet-500/20 text-white'
                                        : isRevealedCorrect
                                          ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-100'
                                          : 'border-white/10 bg-[#080C1F] text-slate-300 hover:border-white/25'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {feedback && (
                              <p
                                className={`text-xs ${
                                  feedback.correct ? 'text-emerald-300' : 'text-amber-200'
                                }`}
                              >
                                {feedback.correct ? 'Correct — ' : 'Note — '}
                                {feedback.explanation}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={busyAction === 'quiz' || Object.keys(quizAnswers).length < activeStage.quiz.length}
                      onClick={() =>
                        void runProgressUpdate(
                          'quiz',
                          {
                            action: 'submit_quiz',
                            stageId: activeStage.id,
                            answers: quizAnswers,
                          },
                          'Quiz graded on the server and saved.',
                        )
                      }
                      className="inline-flex min-h-[40px] items-center rounded-lg bg-[#7C3AED] px-5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                    >
                      Submit &amp; Grade Quiz
                    </button>
                  </div>
                );
              })()}
            </article>
          </div>
        )}

        {/* TAB 2: Real Software Projects A–E */}
        {activeTab === 'projects' && progress && (
          <SoftwareProjectsPanel
            projects={projects}
            completedChecks={progress.completedProjectChecks}
            onToggleCheck={(projectId, checkKey) =>
              void runProgressUpdate('project-check', {
                action: 'toggle_project_check',
                projectId,
                checkKey,
              })
            }
            onAskMentor={(ctx) => {
              setMentorContext(ctx);
              setActiveTab('mentor');
            }}
          />
        )}

        {/* TAB 3: Complete 15-Step Google AI Studio Workflow */}
        {activeTab === 'workflow' && progress && (
          <div className="space-y-5">
            {overview && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-100">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>{overview.externalDisclaimer}</span>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {workflow.map((step) => {
                const done = progress.completedWorkflowSteps.includes(step.stepNumber);
                return (
                  <button
                    key={step.stepNumber}
                    type="button"
                    onClick={() =>
                      void runProgressUpdate('workflow', {
                        action: 'toggle_workflow_step',
                        stepNumber: step.stepNumber,
                      })
                    }
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      done
                        ? 'border-emerald-400/35 bg-emerald-500/[0.07]'
                        : 'border-white/10 bg-[#080C1F] hover:border-white/25'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-xs font-semibold text-cyan-300">
                          Step {String(step.stepNumber).padStart(2, '0')}
                        </span>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-500" />
                        )}
                      </div>
                      <h3 className="font-display text-sm font-bold text-white">{step.title}</h3>
                      <p className="text-xs leading-relaxed text-slate-300">{step.action}</p>
                    </div>
                    <div className="space-y-1.5 border-t border-white/[0.07] pt-2.5 text-[11px]">
                      <p className="text-slate-400">
                        <strong className="text-slate-200">Check:</strong> {step.whatToCheck}
                      </p>
                      {step.externalNote && (
                        <p className="flex items-start gap-1 text-amber-200/90">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{step.externalNote}</span>
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: Interactive AI Software Development Mentor */}
        {activeTab === 'mentor' && <SoftwareMentorPanel stageContext={mentorContext} />}
      </div>
    </AppShell>
  );
}
