import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Copy,
  ExternalLink,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import type { SoftwareProjectSpec } from '../../lib/softwareMasterclassRules.ts';

const PROJECT_IMAGES: Record<SoftwareProjectSpec['imageKey'], string> = {
  business: '/src/assets/images/project_business_suite_1797759040633.jpg',
  support: '/src/assets/images/project_ai_support_1797759039582.jpg',
  booking: '/src/assets/images/project_booking_lms_1797759042877.jpg',
  lms: '/src/assets/images/project_booking_lms_1797759042877.jpg',
  custom: '/src/assets/images/software_masterclass_hero_1797759041247.jpg',
};

export function SoftwareProjectsPanel({
  projects,
  completedChecks,
  onToggleCheck,
  onAskMentor,
}: {
  projects: SoftwareProjectSpec[];
  completedChecks: Record<string, string[]>;
  onToggleCheck: (projectId: string, checkKey: string) => void;
  onAskMentor: (contextLabel: string) => void;
}) {
  const [activeId, setActiveId] = useState<SoftwareProjectSpec['id']>(projects[0]?.id ?? 'project-a');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const active = projects.find((p) => p.id === activeId) ?? projects[0];
  if (!active) return null;

  const doneForActive = completedChecks[active.id] ?? [];

  const handleCopyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Clipboard blocked in some headless sandboxes
    }
  };

  return (
    <div className="space-y-6">
      {/* Project Selection Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {projects.map((p) => {
          const isSelected = p.id === active.id;
          const checkedCount = (completedChecks[p.id] ?? []).length;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveId(p.id)}
              className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-colors ${
                isSelected
                  ? 'border-cyan-400/70 bg-[#0D1330]'
                  : 'border-white/10 bg-[#080C1F] hover:border-white/25'
              }`}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#050816]">
                <img
                  src={PROJECT_IMAGES[p.imageKey]}
                  alt={`${p.title} visual preview`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050816] via-[#050816]/35 to-transparent" />
                <span className="absolute bottom-2.5 left-3 font-mono-num text-[11px] font-semibold text-cyan-200">
                  {p.code}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-white leading-snug">
                    {p.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 line-clamp-2">{p.subtitle}</p>
                </div>
                <p className="mt-3 font-mono-num text-[11px] text-slate-400">
                  {p.estimatedHours} · {checkedCount}/{p.testingChecklist.length} verified
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Project Blueprint */}
      <article className="rounded-2xl border border-white/10 bg-[#080C1F] p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-cyan-300">
              {active.code} · {active.difficulty} · {active.estimatedHours}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">{active.title}</h2>
            <p className="mt-1.5 text-sm text-slate-300">{active.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => onAskMentor(`${active.code}: ${active.title}`)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <Code2 className="h-4 w-4" />
            <span>Ask Mentor About This Project</span>
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Layers className="h-4 w-4 text-cyan-300" />
                <span>Required Modules &amp; Features</span>
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-sm text-slate-300">
                {active.coreFeatures.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">Recommended Architecture</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                {active.architectureSummary}
              </p>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-200">
                <ExternalLink className="h-4 w-4" />
                <span>External Accounts &amp; Setup Required</span>
              </h3>
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-300">
                {active.externalSetup.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Step-by-Step Build Instructions</h3>
              <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
                {active.buildSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-100">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{active.handoverNote}</span>
            </div>
          </div>
        </div>

        {/* Copyable Starter Prompt */}
        <div className="rounded-xl border border-white/10 bg-[#050816] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-cyan-300">
              Copyable Google AI Studio Build Mode Starter Prompt
            </p>
            <button
              type="button"
              onClick={() => void handleCopyPrompt(active.id, active.starterPrompt)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
            >
              {copiedId === active.id ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedId === active.id ? 'Copied' : 'Copy Prompt'}</span>
            </button>
          </div>
          <p className="font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
            {active.starterPrompt}
          </p>
        </div>

        {/* Interactive Testing Checklist */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Verification Checklist</h3>
            <span className="font-mono-num text-xs text-slate-400">
              {doneForActive.length} / {active.testingChecklist.length} checked
            </span>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {active.testingChecklist.map((item) => {
              const checked = doneForActive.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => onToggleCheck(active.id, item)}
                  className={`flex min-h-[44px] items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    checked
                      ? 'border-emerald-400/35 bg-emerald-500/[0.08] text-emerald-100'
                      : 'border-white/10 bg-[#050816] text-slate-300 hover:border-white/25'
                  }`}
                >
                  {checked ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>
        </div>
      </article>
    </div>
  );
}
