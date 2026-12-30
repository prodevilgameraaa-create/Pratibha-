import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Box,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Copy,
  Download,
  Loader2,
  Lock,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { MasterclassProjectsPanel } from '../components/masterclass/MasterclassProjectsPanel.tsx';
import { MasterclassPromptLibrary } from '../components/masterclass/MasterclassPromptLibrary.tsx';
import { WorkflowStageDrawer } from '../components/masterclass/WorkflowStageDrawer.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { formatChecklistAsMarkdown } from '../lib/masterclassExpansionRules.ts';
import {
  fetchMasterclassContent,
  fetchMasterclassOverview,
  postMasterclassProgress,
  submitMasterclassQuiz,
  type MasterclassFullContentDTO,
  type MasterclassOverviewDTO,
  type MasterclassStoredProgress,
} from '../services/masterclassClient.ts';

const MasterclassJourney3D = lazy(() => import('../components/three/MasterclassJourney3D.tsx'));

type MasterclassTab = 'map3d' | 'setup' | 'days' | 'prompts' | 'projects' | 'checklists';

export default function MasterclassPage() {
  const { state } = usePratibhaStore();
  const [tab, setTab] = useState<MasterclassTab>('map3d');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<MasterclassOverviewDTO | null>(null);
  const [content, setContent] = useState<MasterclassFullContentDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Selection states
  const [selectedStageId, setSelectedStageId] = useState<string | null>('wf-01');
  const [selectedDayNum, setSelectedDayNum] = useState<number>(1);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizBusy, setQuizBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ovRes = await fetchMasterclassOverview();
      setOverview(ovRes.overview);
      if (ovRes.overview.accessGranted) {
        const cRes = await fetchMasterclassContent();
        setContent(cRes);
        setSelectedDayNum(cRes.progress.currentDay || 1);
      } else {
        setContent(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the masterclass.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const progress: MasterclassStoredProgress | null = content?.progress ?? null;

  const updateProgress = async (payload: Record<string, unknown>) => {
    if (!content) return;
    try {
      const res = await postMasterclassProgress(payload);
      setContent((prev) => (prev ? { ...prev, progress: res.progress } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save progress.');
    }
  };

  const handleGradeQuiz = async (dayNumber: number) => {
    setQuizBusy(true);
    setError(null);
    try {
      const res = await submitMasterclassQuiz(dayNumber, quizAnswers);
      setContent((prev) => (prev ? { ...prev, progress: res.progress } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grade quiz.');
    } finally {
      setQuizBusy(false);
    }
  };

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    });
  };

  const handleDownloadChecklist = (title: string, description: string, filename: string, items: string[]) => {
    const md = formatChecklistAsMarkdown(title, description, items);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const activeStage = useMemo(() => {
    if (!content || !selectedStageId) return null;
    return content.workflowStages.find((s) => s.id === selectedStageId) ?? null;
  }, [content, selectedStageId]);

  const activeDay = useMemo(() => {
    if (!content) return null;
    return content.days.find((d) => d.dayNumber === selectedDayNum) ?? content.days[0] ?? null;
  }, [content, selectedDayNum]);

  const completionPct = useMemo(() => {
    if (!progress) return 0;
    const total = 15 + 17 + 18;
    const done =
      progress.completedDays.length +
      progress.completedSetupSteps.length +
      progress.completedWorkflowStages.length;
    return Math.min(100, Math.round((done / total) * 100));
  }, [progress]);

  if (loading) {
    return (
      <AppShell
        title="15-Day AI Website Building Masterclass"
        subtitle="Loading your interactive 3D beginner-to-website-delivery training program..."
      >
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#080C1F] py-20 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
          <span>Loading Masterclass...</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="15-Day AI Website Building Masterclass"
      subtitle="Zero-to-Live 3D training program: Open Google AI Studio → Plan with ChatGPT → Build → Publish on GitHub & Render → Present & Handover."
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Executive Overview & Honesty Banner */}
        {overview && (
          <section className="rounded-2xl border border-violet-500/35 bg-[#080C1F] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <Box className="h-4 w-4" />
                  <span>Interactive 3D Beginner-to-Delivery Course</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] ${
                      overview.accessGranted
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-violet-500/20 text-violet-200'
                    }`}
                  >
                    {overview.accessGranted
                      ? `${overview.accessRole.toUpperCase()} Unlocked`
                      : 'PRATIBHA PRO Required'}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{overview.summary}</p>
                <p className="mt-2 text-[11px] text-amber-200">{overview.honestyDisclaimer}</p>
              </div>

              {content && progress && (
                <div className="w-full min-w-[210px] rounded-xl border border-white/10 bg-[#050816] p-4 sm:w-auto">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Masterclass Progress</span>
                    <span className="font-mono-num font-bold text-cyan-300">{completionPct}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE]"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                  <p className="mt-2 font-mono-num text-[11px] text-slate-400">
                    {progress.completedWorkflowStages.length}/18 stages ·{' '}
                    {progress.completedSetupSteps.length}/17 setup ·{' '}
                    {progress.completedDays.length}/15 days
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">15-Day Lessons</p>
                <p className="font-mono-num text-xl font-bold text-white">{overview.durationDays}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">Setup-to-Handover Steps</p>
                <p className="font-mono-num text-xl font-bold text-cyan-300">
                  {overview.totalSetupSteps}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">Editable Prompts</p>
                <p className="font-mono-num text-xl font-bold text-violet-300">
                  {overview.totalPrompts}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">Graded AI Projects</p>
                <p className="font-mono-num text-xl font-bold text-amber-300">
                  {overview.totalProjects}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* FREE USER PREVIEW + BACKEND PRO LOCK */}
        {overview && !overview.accessGranted && (
          <div className="space-y-6">
            <Suspense
              fallback={
                <div className="flex h-[460px] items-center justify-center rounded-2xl border border-white/10 bg-[#050816] text-sm text-slate-300">
                  Loading 3D Workflow Journey...
                </div>
              }
            >
              <MasterclassJourney3D
                stages={overview.workflowPreview}
                selectedStageId={selectedStageId}
                completedStageIds={[]}
                onSelectStage={(id) => setSelectedStageId(id)}
                reducedMotion={state.preferences.reducedMotion}
              />
            </Suspense>

            <section className="rounded-2xl border border-violet-500/40 bg-[#080C1F] p-6 text-center sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold text-white">
                Unlock the Full 15-Day Masterclass with PRATIBHA PRO
              </h2>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-300">
                Explore the 3D 18-stage pipeline above. Upgrading to PRATIBHA PRO (₹
                {overview.monthlyPriceInr}/month) unlocks all 15 detailed daily lessons, 17
                setup-to-handover steps, 14 editable prompts, AI Prompt Generator, 3 AI-evaluated
                practical projects, downloadable checklists, and quizzes. Access is verified on the
                server.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to="/pro"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Upgrade to PRATIBHA PRO</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/skill-library"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm text-slate-200 hover:border-cyan-400/50"
                >
                  Browse Free Skill Paths
                </Link>
              </div>
            </section>
          </div>
        )}

        {/* FULL PRO / OWNER WORKSPACE */}
        {overview && content && progress && (
          <>
            {/* Navigation Tabs */}
            <div
              role="tablist"
              aria-label="Masterclass Sections"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              {(
                [
                  { id: 'map3d', label: '3D Workflow Map (18)', icon: Box },
                  { id: 'setup', label: 'Setup to Handover (17)', icon: Wrench },
                  { id: 'days', label: '15-Day Course', icon: BookOpen },
                  { id: 'prompts', label: 'Prompt Library (14)', icon: Sparkles },
                  { id: 'projects', label: '3 Practical Projects', icon: Award },
                  { id: 'checklists', label: 'Checklists & Fixes', icon: ClipboardCheck },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#7C3AED] text-white'
                        : 'border border-white/12 bg-[#080C1F] text-slate-300 hover:border-cyan-400/40 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Interactive 3D Workflow */}
            {tab === 'map3d' && (
              <div className="space-y-5">
                <Suspense
                  fallback={
                    <div className="flex h-[460px] items-center justify-center rounded-2xl border border-white/10 bg-[#050816] text-sm text-slate-300">
                      Loading 3D Workflow Journey...
                    </div>
                  }
                >
                  <MasterclassJourney3D
                    stages={overview.workflowPreview}
                    selectedStageId={selectedStageId}
                    completedStageIds={progress.completedWorkflowStages}
                    onSelectStage={(id) => setSelectedStageId(id)}
                    reducedMotion={state.preferences.reducedMotion}
                  />
                </Suspense>

                {activeStage && (
                  <WorkflowStageDrawer
                    stage={activeStage}
                    isCompleted={progress.completedWorkflowStages.includes(activeStage.id)}
                    onToggleComplete={(stageId) =>
                      void updateProgress({ action: 'toggle_workflow_stage', stageId })
                    }
                    onJumpToDay={(dayNum) => {
                      setSelectedDayNum(dayNum);
                      setTab('days');
                    }}
                    onClose={() => setSelectedStageId(null)}
                  />
                )}
              </div>
            )}

            {/* TAB 2: 17-Step Beginner Setup-to-Handover Module */}
            {tab === 'setup' && (
              <div className="space-y-5">
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-100">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong>Safety &amp; Realism Notice:</strong> Never share passwords or API keys
                    with PRATIBHA or ChatGPT. For learners under 18, real customer communication,
                    contracts, and payments MUST involve a parent or guardian.
                  </span>
                </div>

                {content.setupSteps.map((step, idx) => {
                  const prevPart = idx > 0 ? content.setupSteps[idx - 1].part : '';
                  const showHeader = step.part !== prevPart;
                  const done = progress.completedSetupSteps.includes(step.stepNumber);
                  const ck = `setup-${step.stepNumber}`;
                  return (
                    <React.Fragment key={step.stepNumber}>
                      {showHeader && (
                        <h2 className="pt-2 font-display text-lg font-bold text-cyan-300">
                          {step.part}
                        </h2>
                      )}
                      <article
                        className={`rounded-2xl border p-5 ${
                          done
                            ? 'border-emerald-400/35 bg-emerald-500/[0.05]'
                            : 'border-white/12 bg-[#080C1F]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-mono-num text-[11px] text-slate-400">
                              STEP {step.stepNumber} · {step.toolName} · Integrated in Day{' '}
                              {step.mappedDay}
                            </p>
                            <h3 className="mt-1 font-display text-lg font-bold text-white">
                              {step.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-300">{step.summary}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void updateProgress({
                                action: 'toggle_setup_step',
                                stepNumber: step.stepNumber,
                              })
                            }
                            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                              done
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'border border-white/15 text-slate-200 hover:border-cyan-400/50'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                            <span>{done ? 'Done' : 'Mark Done'}</span>
                          </button>
                        </div>

                        <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                          {step.checklist.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ol>

                        {step.exampleBlock && (
                          <div className="mt-3 rounded-xl border border-violet-500/30 bg-[#050816] p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-violet-300">
                                {step.exampleBlock.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(ck, step.exampleBlock!.content)}
                                className="inline-flex min-h-[28px] items-center gap-1 rounded bg-violet-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-violet-500/40"
                              >
                                {copiedKey === ck ? (
                                  <Check className="h-3 w-3" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>{copiedKey === ck ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <p className="mt-2 font-mono text-xs leading-relaxed text-slate-200">
                              {step.exampleBlock.content}
                            </p>
                          </div>
                        )}

                        <div className="mt-3 grid gap-3 md:grid-cols-2 text-xs">
                          <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3 text-amber-100">
                            <strong className="text-amber-300">Important: </strong>
                            {step.importantNotes.join(' ')}
                          </div>
                          <div className="rounded-lg border border-white/10 bg-[#050816] p-3 text-slate-300">
                            <strong className="text-cyan-300">If something goes wrong: </strong>
                            {step.ifSomethingGoesWrong}
                          </div>
                        </div>
                      </article>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* TAB 3: Existing 15-Day Course Preserved Intact */}
            {tab === 'days' && activeDay && (
              <div className="grid gap-6 lg:grid-cols-12">
                <aside className="rounded-2xl border border-white/12 bg-[#080C1F] p-4 lg:col-span-4">
                  <h2 className="px-2 font-display text-sm font-bold text-white">
                    15-Day Course Schedule
                  </h2>
                  <ol className="mt-3 max-h-[620px] space-y-1 overflow-y-auto pr-1">
                    {content.days.map((day) => {
                      const done = progress.completedDays.includes(day.dayNumber);
                      const active = day.dayNumber === activeDay.dayNumber;
                      return (
                        <li key={day.dayNumber}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDayNum(day.dayNumber);
                              setQuizAnswers({});
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs ${
                              active
                                ? 'bg-[#7C3AED] text-white'
                                : 'text-slate-300 hover:bg-white/5'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4 shrink-0 text-slate-500" />
                            )}
                            <span className="font-mono-num text-[11px]">
                              D{String(day.dayNumber).padStart(2, '0')}
                            </span>
                            <span className="truncate font-medium">{day.title}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </aside>

                <div className="space-y-5 lg:col-span-8">
                  <section className="rounded-2xl border border-white/12 bg-[#080C1F] p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                      <div>
                        <p className="font-mono-num text-xs text-cyan-300">
                          Day {activeDay.dayNumber} of 15 · {activeDay.phase} · ~
                          {activeDay.estimatedMinutes} min
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-bold text-white">
                          {activeDay.title}
                        </h2>
                        <p className="mt-1 text-xs text-slate-400">{activeDay.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void updateProgress({
                            action: 'toggle_day_complete',
                            dayNumber: activeDay.dayNumber,
                          })
                        }
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold ${
                          progress.completedDays.includes(activeDay.dayNumber)
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {progress.completedDays.includes(activeDay.dayNumber)
                            ? 'Day Completed'
                            : 'Mark Day Complete'}
                        </span>
                      </button>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-200">{activeDay.summary}</p>

                    {activeDay.diagramSteps && (
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {activeDay.diagramSteps.map((ds) => (
                          <div
                            key={ds.stage}
                            className="rounded-xl border border-white/10 bg-[#050816] p-3 text-xs"
                          >
                            <p className="font-bold text-cyan-300">
                              {ds.stage} · {ds.role}
                            </p>
                            <p className="mt-1 text-slate-300">{ds.detail}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Day Steps */}
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-white">Step-by-Step Instructions</h3>
                      {activeDay.steps.map((st) => {
                        const completedForDay =
                          progress.completedStepsByDay[String(activeDay.dayNumber)] ?? [];
                        const done = completedForDay.includes(st.id);
                        return (
                          <div
                            key={st.id}
                            className={`rounded-xl border p-4 text-xs ${
                              done
                                ? 'border-emerald-400/35 bg-emerald-500/[0.06]'
                                : 'border-white/10 bg-[#050816]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-semibold text-white">
                                  {st.stepNumber}. {st.actionTitle}{' '}
                                  <span className="font-normal text-cyan-300">
                                    ({st.toolName})
                                  </span>
                                </p>
                                <p className="mt-1 text-slate-300">{st.exactClicks}</p>
                                <p className="mt-1.5 text-emerald-200">
                                  <strong>Expected:</strong> {st.expectedResult}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  void updateProgress({
                                    action: 'toggle_day_step',
                                    dayNumber: activeDay.dayNumber,
                                    stepId: st.id,
                                  })
                                }
                                className="shrink-0 rounded border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-400/50"
                              >
                                {done ? 'Done' : 'Check'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {activeDay.examplePromptBlock && (
                      <div className="rounded-xl border border-violet-500/35 bg-[#050816] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-violet-300">
                            {activeDay.examplePromptBlock.label}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                `day-${activeDay.dayNumber}-prompt`,
                                activeDay.examplePromptBlock!.promptText,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded bg-violet-500/25 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            <Copy className="h-3 w-3" />
                            <span>
                              {copiedKey === `day-${activeDay.dayNumber}-prompt`
                                ? 'Copied'
                                : 'Copy'}
                            </span>
                          </button>
                        </div>
                        <p className="mt-2 font-mono text-xs leading-relaxed text-slate-200">
                          {activeDay.examplePromptBlock.promptText}
                        </p>
                      </div>
                    )}

                    {/* Security Warnings */}
                    {activeDay.securityWarnings.length > 0 && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3.5 text-xs text-amber-100">
                        <p className="font-semibold text-amber-300">Important Notes &amp; Safety</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                          {activeDay.securityWarnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Practical Task */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-400/30 bg-cyan-500/[0.06] p-4 text-xs">
                      <div className="max-w-xl">
                        <p className="font-bold text-cyan-200">
                          Practical Task: {activeDay.practicalTask.title}
                        </p>
                        <p className="mt-1 text-slate-200">
                          {activeDay.practicalTask.instructions}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void updateProgress({
                            action: 'toggle_day_task',
                            dayNumber: activeDay.dayNumber,
                          })
                        }
                        className={`rounded-lg px-3 py-1.5 font-semibold ${
                          progress.completedTaskDays.includes(activeDay.dayNumber)
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-cyan-500/20 text-cyan-100'
                        }`}
                      >
                        {progress.completedTaskDays.includes(activeDay.dayNumber)
                          ? 'Task Completed'
                          : 'Mark Task Done'}
                      </button>
                    </div>

                    {/* Server-Graded Day Quiz */}
                    <div className="rounded-xl border border-white/10 bg-[#050816] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">Day {activeDay.dayNumber} Quiz</h3>
                        {progress.quizResultsByDay[String(activeDay.dayNumber)] && (
                          <span className="rounded bg-cyan-500/20 px-2.5 py-0.5 font-mono-num text-xs font-semibold text-cyan-200">
                            Saved Score:{' '}
                            {progress.quizResultsByDay[String(activeDay.dayNumber)].score}/
                            {progress.quizResultsByDay[String(activeDay.dayNumber)].total}
                          </span>
                        )}
                      </div>
                      {activeDay.quiz.map((q, qi) => (
                        <div key={q.id} className="space-y-1.5">
                          <p className="text-xs font-semibold text-white">
                            {qi + 1}. {q.question}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {q.options.map((opt, oi) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }))
                                }
                                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-left text-xs ${
                                  quizAnswers[q.id] === oi
                                    ? 'border-violet-400 bg-violet-500/25 text-white'
                                    : 'border-white/10 bg-[#080C1F] text-slate-300 hover:border-white/25'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        disabled={quizBusy}
                        onClick={() => void handleGradeQuiz(activeDay.dayNumber)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                      >
                        {quizBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Grade &amp; Save Quiz</span>
                      </button>

                      {progress.quizResultsByDay[String(activeDay.dayNumber)] && (
                        <div className="space-y-1 border-t border-white/10 pt-2 text-[11px] text-cyan-200">
                          {progress.quizResultsByDay[String(activeDay.dayNumber)].feedback.map(
                            (fb) => (
                              <p key={fb.questionId}>
                                {fb.correct ? '✓ ' : '✗ '}
                                {fb.explanation}
                              </p>
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* TAB 4: 14 Editable Prompts + Live Prompt Generator */}
            {tab === 'prompts' && <MasterclassPromptLibrary prompts={content.prompts} />}

            {/* TAB 5: 3 Practical Projects + AI Evaluator */}
            {tab === 'projects' && (
              <MasterclassProjectsPanel
                projects={content.projects}
                progress={progress}
                onProgressUpdated={(next) =>
                  setContent((prev) => (prev ? { ...prev, progress: next } : prev))
                }
              />
            )}

            {/* TAB 6: Downloadable Checklists & Troubleshooting */}
            {tab === 'checklists' && (
              <div className="space-y-6">
                <section className="grid gap-4 lg:grid-cols-2">
                  {content.checklists.map((chk) => (
                    <article
                      key={chk.id}
                      className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#080C1F] p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-base font-bold text-white">
                              {chk.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-400">{chk.description}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadChecklist(
                                chk.title,
                                chk.description,
                                chk.filename,
                                chk.items,
                              )
                            }
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </button>
                        </div>

                        <ul className="mt-3 space-y-2 text-xs text-slate-200">
                          {chk.items.map((item, idx) => {
                            const key = `${chk.id}-${idx}`;
                            const checked = Boolean(progress.testingChecklist[key]);
                            return (
                              <li key={key}>
                                <label className="flex cursor-pointer items-start gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      void updateProgress({
                                        action: 'toggle_checklist_item',
                                        key,
                                      })
                                    }
                                    className="mt-0.5 h-4 w-4 rounded border-white/25 bg-[#050816] accent-[#22D3EE] [color-scheme:dark]"
                                  />
                                  <span className={checked ? 'text-slate-400 line-through' : ''}>
                                    {item}
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </article>
                  ))}
                </section>

                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                    <AlertTriangle className="h-5 w-5 text-amber-300" />
                    <span>Common Errors &amp; Troubleshooting Guide</span>
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {content.troubleshooting.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-white/12 bg-[#080C1F] p-5 text-xs"
                      >
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          {item.area}
                        </span>
                        <h3 className="mt-2 text-sm font-bold text-white">{item.problem}</h3>
                        <p className="mt-1 text-slate-400">
                          <strong className="text-slate-200">Likely cause:</strong>{' '}
                          {item.likelyCause}
                        </p>
                        <ol className="mt-2 list-decimal space-y-1 pl-4 text-slate-300">
                          {item.stepByStepFix.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ol>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
