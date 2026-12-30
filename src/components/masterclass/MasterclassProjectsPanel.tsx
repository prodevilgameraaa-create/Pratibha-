import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { MasterclassPracticalProject } from '../../../server/data/masterclassWorkflowExpansion.ts';
import {
  evaluateMasterclassProject,
  type MasterclassStoredProgress,
} from '../../services/masterclassClient.ts';

export function MasterclassProjectsPanel({
  projects,
  progress,
  onProgressUpdated,
}: {
  projects: MasterclassPracticalProject[];
  progress: MasterclassStoredProgress;
  onProgressUpdated: (p: MasterclassStoredProgress) => void;
}) {
  const [activeId, setActiveId] = useState(projects[0]?.id ?? 'project-1-dash');
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>(() => {
    const init: Record<string, Record<string, string>> = {};
    for (const proj of projects) {
      init[proj.id] = { ...(progress.projectSubmissions[proj.id]?.fields ?? {}) };
    }
    return init;
  });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeProject = projects.find((p) => p.id === activeId) ?? projects[0];
  if (!activeProject) return null;

  const savedSub = progress.projectSubmissions[activeProject.id];
  const currentFields = drafts[activeProject.id] ?? {};

  const handleFieldChange = (key: string, val: string) => {
    setDrafts((prev) => ({
      ...prev,
      [activeProject.id]: { ...(prev[activeProject.id] ?? {}), [key]: val },
    }));
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusyId(activeProject.id);
    try {
      const res = await evaluateMasterclassProject(activeProject.id, currentFields);
      onProgressUpdated(res.progress);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to run AI evaluation right now. Please check all fields.',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Project Selector Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        {projects.map((proj) => {
          const ev = progress.projectSubmissions[proj.id]?.evaluation;
          const active = proj.id === activeProject.id;
          return (
            <button
              key={proj.id}
              type="button"
              onClick={() => {
                setActiveId(proj.id);
                setError(null);
              }}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                active
                  ? 'border-cyan-400 bg-cyan-500/12'
                  : 'border-white/12 bg-[#080C1F] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono-num font-semibold text-cyan-300">
                  PROJECT {proj.number}
                </span>
                {ev && (
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      ev.verdict === 'Ready'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {ev.verdict} ({ev.score}/100)
                  </span>
                )}
              </div>
              <p className="mt-1.5 font-display text-base font-bold text-white">{proj.title}</p>
              <p className="mt-1 text-xs text-slate-400">{proj.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Active Project Workspace */}
      <section className="rounded-2xl border border-white/12 bg-[#080C1F] p-5 sm:p-6 space-y-5">
        <div className="border-b border-white/10 pb-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
            <Award className="h-4 w-4 text-cyan-300" />
            <span>AI-Evaluated Practical Project</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">{activeProject.title}</h2>
          <p className="mt-1 text-sm text-slate-300">{activeProject.goal}</p>
        </div>

        {/* Project 3 Fictional Customer Brief */}
        {activeProject.customerBrief && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/[0.06] p-4 text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-amber-200">
                Fictional Customer Brief: {activeProject.customerBrief.businessName}
              </h3>
              <span className="rounded border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-100">
                {activeProject.customerBrief.city}
              </span>
            </div>
            <p className="text-slate-200">{activeProject.customerBrief.businessType}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <p className="font-semibold text-white">Goals &amp; Pages</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                  {activeProject.customerBrief.goals.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
                <p className="mt-2 text-cyan-200">
                  <strong>Pages:</strong> {activeProject.customerBrief.requiredPages.join(', ')}
                </p>
              </div>
              <div>
                <p className="font-semibold text-white">Must-Have Features &amp; Limits</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                  {activeProject.customerBrief.mustHaveFeatures.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-200">
                  {activeProject.customerBrief.limitationsToNote.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
            <h3 className="font-semibold text-cyan-300">Required Deliverables</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              {activeProject.deliverables.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
            <h3 className="font-semibold text-violet-300">AI Evaluator Grading Criteria</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              {activeProject.evaluationCriteria.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Guardian notice for Project 3 */}
        {activeProject.id === 'project-3-customer-sim' && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <strong>Under-18 Safety Reminder:</strong> In real client work, customer communication,
              contracts, supplier arrangements, and payments MUST involve a parent or guardian.
            </span>
          </div>
        )}

        <form onSubmit={(e) => void handleEvaluate(e)} className="space-y-4">
          {activeProject.fields.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-medium text-slate-200">
                {field.label} <span className="text-slate-400">(min {field.minChars} chars)</span>
              </label>
              {field.multiline ? (
                <textarea
                  rows={4}
                  required
                  value={currentFields[field.key] ?? ''}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#050816] p-3 font-mono text-xs leading-relaxed text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
                />
              ) : (
                <input
                  type="text"
                  required
                  value={currentFields[field.key] ?? ''}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
                />
              )}
            </div>
          ))}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400">
              The AI Evaluator inspects your actual written work—it never awards completion for
              empty clicks.
            </p>
            <button
              type="submit"
              disabled={busyId === activeProject.id}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {busyId === activeProject.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>
                {busyId === activeProject.id
                  ? 'Evaluating Submitted Work...'
                  : 'Submit for AI Evaluation'}
              </span>
            </button>
          </div>
        </form>

        {/* Evaluation Verdict Card */}
        {savedSub?.evaluation && (
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              savedSub.evaluation.verdict === 'Ready'
                ? 'border-emerald-400/45 bg-emerald-500/10'
                : 'border-amber-400/45 bg-amber-500/10'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {savedSub.evaluation.verdict === 'Ready' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-amber-300" />
                )}
                <h3 className="font-display text-lg font-bold text-white">
                  Verdict: {savedSub.evaluation.verdict}
                </h3>
              </div>
              <span className="font-mono-num text-sm font-bold text-cyan-200">
                Score: {savedSub.evaluation.score} / 100
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{savedSub.evaluation.summary}</p>
            <div className="grid gap-3 md:grid-cols-2 text-xs">
              <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
                <p className="font-semibold text-emerald-300">Verified Strengths</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  {savedSub.evaluation.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
                <p className="font-semibold text-amber-300">Missing or Needs Work</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  {savedSub.evaluation.missingOrWeak.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-xs text-cyan-200">
              <strong>Next Action:</strong> {savedSub.evaluation.nextAction}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
