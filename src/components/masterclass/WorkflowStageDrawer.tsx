import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Wrench,
  X,
} from 'lucide-react';
import type { MasterclassWorkflowStage } from '../../../server/data/masterclassWorkflowExpansion.ts';

export function WorkflowStageDrawer({
  stage,
  isCompleted,
  onToggleComplete,
  onJumpToDay,
  onClose,
}: {
  stage: MasterclassWorkflowStage;
  isCompleted: boolean;
  onToggleComplete: (stageId: string) => void;
  onJumpToDay: (dayNumber: number) => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!stage.exampleMessage) return;
    void navigator.clipboard.writeText(stage.exampleMessage).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <section
      className="rounded-2xl border border-cyan-400/40 bg-[#080C1F] p-5 sm:p-6"
      aria-label={`Stage ${stage.order}: ${stage.label}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono-num font-bold text-cyan-200">
              STAGE {String(stage.order).padStart(2, '0')} / 18
            </span>
            <span className="rounded bg-violet-500/20 px-2 py-0.5 font-semibold text-violet-200">
              {stage.phaseLabel}
            </span>
            <span className="text-slate-400">
              Tool: <strong className="text-slate-200">{stage.toolName}</strong> · Day{' '}
              {stage.mappedDay}
            </span>
          </div>
          <h3 className="mt-2 font-display text-xl font-bold text-white">{stage.label}</h3>
          <p className="mt-1 text-sm text-slate-300">{stage.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleComplete(stage.id)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{isCompleted ? 'Stage Completed' : 'Mark Stage Done'}</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpToDay(stage.mappedDay)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            <span>Open Day {stage.mappedDay}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stage detail"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Clearly labelled illustrative diagram */}
      <div className="mt-4 rounded-xl border border-white/10 bg-[#050816] p-4">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-cyan-300">
          <Info className="h-3.5 w-3.5" />
          <span>{stage.diagramLabel}</span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {stage.diagramSteps.map((step, idx) => (
            <React.Fragment key={step}>
              <span className="rounded-lg border border-white/12 bg-[#080C1F] px-3 py-1.5 text-xs font-medium text-slate-200">
                {step}
              </span>
              {idx < stage.diagramSteps.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Step-by-step instructions */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
          <h4 className="text-sm font-semibold text-white">Exact Step-by-Step Instructions</h4>
          <ol className="mt-2.5 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-300">
            {stage.instructions.map((ins) => (
              <li key={ins}>{ins}</li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-4">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-amber-200">
              <AlertTriangle className="h-4 w-4" />
              <span>Common Mistakes</span>
            </h4>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-300">
              {stage.commonMistakes.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <Wrench className="h-3.5 w-3.5" />
              <span>If Something Goes Wrong</span>
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {stage.troubleshootingTip}
            </p>
          </div>
        </div>
      </div>

      {/* Example prompt/message if provided */}
      {stage.exampleMessage && (
        <div className="mt-4 rounded-xl border border-violet-500/35 bg-violet-500/[0.06] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-violet-200">
              Example Message to Copy
            </h4>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/20 px-3 py-1 text-xs font-semibold text-white hover:bg-violet-500/30"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Example'}</span>
            </button>
          </div>
          <p className="mt-2 rounded-lg bg-[#050816] p-3 font-mono text-xs leading-relaxed text-slate-200">
            {stage.exampleMessage}
          </p>
        </div>
      )}

      {/* Practical task */}
      <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/[0.06] p-4 text-xs text-emerald-100">
        <strong className="text-emerald-300">Practical Task: </strong>
        {stage.practicalTask}
      </div>
    </section>
  );
}
