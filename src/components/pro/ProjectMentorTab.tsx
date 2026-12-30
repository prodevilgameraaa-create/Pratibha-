import React, { useState } from 'react';
import { CheckCircle2, Circle, Layers, Loader2, Sparkles } from 'lucide-react';
import { NeuralCoreIndicator } from '../ui/NeuralCoreIndicator.tsx';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import {
  AiApiError,
  requestProjectMentorPlan,
  requestProjectMentorReview,
} from '../../services/aiClient.ts';

export function ProjectMentorTab() {
  const { state, addProjectPlan, toggleProjectTask, saveProjectTaskReview } = usePratibhaStore();
  const plans = state.proWorkspace?.projectPlans ?? [];
  const taskReviews = state.proWorkspace?.projectTaskReviews ?? {};

  const [ideaInput, setIdeaInput] = useState('');
  const [activePlanIdx, setActivePlanIdx] = useState(0);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [taskSubmission, setTaskSubmission] = useState('');
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [loadingReview, setLoadingReview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activePlan = plans[activePlanIdx] ?? plans[0] ?? null;
  const activeTask =
    activePlan?.tasks.find((t) => t.id === selectedTaskId) ?? activePlan?.tasks[0] ?? null;
  const activeReview =
    activePlan && activeTask ? taskReviews[`${activePlan.generatedAt}::${activeTask.id}`] : undefined;

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoadingPlan(true);
    try {
      const plan = await requestProjectMentorPlan({ projectIdea: ideaInput });
      addProjectPlan(plan);
      setActivePlanIdx(0);
      setSelectedTaskId(plan.tasks[0]?.id ?? '');
      setIdeaInput('');
    } catch (err) {
      setErrorMsg(
        err instanceof AiApiError
          ? err.message
          : 'Unable to build your project roadmap right now.',
      );
    } finally {
      setLoadingPlan(false);
    }
  };

  const handleReviewTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !activeTask) return;
    setErrorMsg(null);
    setLoadingReview(true);
    try {
      const review = await requestProjectMentorReview({
        projectIdea: activePlan.ideaSummary,
        taskId: activeTask.id,
        taskTitle: activeTask.title,
        taskDeliverable: activeTask.deliverable,
        workSubmission: taskSubmission,
      });
      saveProjectTaskReview(activePlan.generatedAt, activeTask.id, review);
    } catch (err) {
      setErrorMsg(
        err instanceof AiApiError
          ? err.message
          : 'Unable to review task submission right now.',
      );
    } finally {
      setLoadingReview(false);
    }
  };

  const completedTasks = activePlan ? activePlan.tasks.filter((t) => t.completed).length : 0;

  return (
    <div className="space-y-6">
      {/* Describe Idea */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Personal AI Project Mentor
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Describe any project you want to build. Your AI mentor recommends the needed skills, breaks it into tasks, and reviews each submission.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <NeuralCoreIndicator
              label={loadingPlan || loadingReview ? 'Analyzing...' : 'Mentor Active'}
              active={loadingPlan || loadingReview}
            />
            <Layers className="h-5 w-5 text-violet-400" />
          </div>
        </div>

        <form onSubmit={handleCreatePlan} className="mt-5 space-y-3">
          <label
            htmlFor="pm-idea"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Describe your project idea
          </label>
          <textarea
            id="pm-idea"
            rows={3}
            value={ideaInput}
            onChange={(e) => setIdeaInput(e.target.value)}
            placeholder="e.g., A neighbourhood study notes & science fair showcase website for Class 10 students"
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
          />
          {errorMsg && (
            <p role="alert" className="text-xs text-rose-500 dark:text-rose-300">
              {errorMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={loadingPlan}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
          >
            {loadingPlan ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>Generate Skill &amp; Task Roadmap</span>
          </button>
        </form>
      </section>

      {activePlan && (
        <div className="space-y-6">
          {plans.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {plans.map((plan, idx) => (
                <button
                  key={plan.generatedAt}
                  type="button"
                  onClick={() => {
                    setActivePlanIdx(idx);
                    setSelectedTaskId(plan.tasks[0]?.id ?? '');
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    idx === activePlanIdx
                      ? 'border-cyan-400 bg-cyan-400/15 text-cyan-300'
                      : 'border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300'
                  }`}
                >
                  {plan.projectTitle}
                </button>
              ))}
            </div>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activePlan.projectTitle}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {activePlan.roadmapSummary}
                </p>
              </div>
              <span className="font-mono-num text-sm font-semibold text-cyan-600 dark:text-cyan-300">
                {completedTasks} / {activePlan.tasks.length} tasks done
              </span>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Skills:
                </span>
                {activePlan.recommendedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-700 dark:text-violet-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              {activePlan.recommendedTools && activePlan.recommendedTools.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tools:
                  </span>
                  {activePlan.recommendedTools.map((tool) => (
                    <span
                      key={tool}
                      className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-800 dark:text-cyan-200"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-5">
                {activePlan.tasks.map((task) => {
                  const selected = activeTask?.id === task.id;
                  return (
                    <div
                      key={task.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        selected
                          ? 'border-violet-500 bg-violet-600/10 dark:border-cyan-400/60 dark:bg-violet-600/20'
                          : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#050816]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleProjectTask(activePlan.generatedAt, task.id)}
                          aria-label={`Toggle completion for ${task.title}`}
                          className="mt-0.5 text-slate-400 hover:text-cyan-400"
                        >
                          {task.completed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="flex-1 text-left"
                        >
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {task.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Deliverable: {task.deliverable}
                          </p>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeTask && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-white/10 dark:bg-[#050816] lg:col-span-7">
                  <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                    Selected Task Guidance
                  </p>
                  <h4 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                    {activeTask.title}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {activeTask.explanation}
                  </p>
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    <strong className="text-slate-700 dark:text-slate-200">Deliverable: </strong>
                    {activeTask.deliverable}
                  </p>

                  <form onSubmit={handleReviewTask} className="mt-5 space-y-3">
                    <label
                      htmlFor="pm-work"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Submit your task work for honest AI mentor review
                    </label>
                    <textarea
                      id="pm-work"
                      rows={4}
                      value={taskSubmission}
                      onChange={(e) => setTaskSubmission(e.target.value)}
                      placeholder="Paste your draft, wireframe outline, copy, or notes for this task..."
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 dark:border-white/15 dark:bg-[#0B1024] dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={loadingReview}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                    >
                      {loadingReview ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>Review Task Work</span>
                    </button>
                  </form>

                  {activeReview && (
                    <div className="mt-5 rounded-xl border border-violet-500/35 bg-[#080C1F] p-4 text-xs text-slate-200">
                      <p className="font-semibold text-cyan-300">
                        Mentor Verdict: {activeReview.verdict}
                      </p>
                      <p className="mt-1.5 text-slate-300">{activeReview.summary}</p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div>
                          <p className="font-semibold text-emerald-300">Strengths</p>
                          <ul className="mt-1 space-y-1 text-slate-300">
                            {activeReview.strengths.map((s) => (
                              <li key={s}>· {s}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-amber-300">Improvements</p>
                          <ul className="mt-1 space-y-1 text-slate-300">
                            {activeReview.improvements.map((i) => (
                              <li key={i}>· {i}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <p className="mt-3 text-cyan-200">
                        <strong>Next Step: </strong>
                        {activeReview.nextStep}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
