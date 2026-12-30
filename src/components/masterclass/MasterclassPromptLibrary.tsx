import React, { useMemo, useState } from 'react';
import { Check, Copy, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import type { MasterclassPromptItem } from '../../../server/data/masterclassWorkflowExpansion.ts';
import { generateMasterclassPrompt } from '../../services/masterclassClient.ts';

type PromptCategory = 'All' | MasterclassPromptItem['category'];

const CATEGORIES: PromptCategory[] = [
  'All',
  'Build & Design',
  'Features & Backend',
  'Quality & Launch',
  'Client Delivery',
];

export function MasterclassPromptLibrary({ prompts }: { prompts: MasterclassPromptItem[] }) {
  const [activeCategory, setActiveCategory] = useState<PromptCategory>('All');
  const [editedText, setEditedText] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live AI Prompt Generator State
  const [websiteName, setWebsiteName] = useState('DASH');
  const [purpose, setPurpose] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [features, setFeatures] = useState('');
  const [design, setDesign] = useState('');
  const [specialRequirements, setSpecialRequirements] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genResult, setGenResult] = useState<{
    prompt: string;
    backendNotes: string[];
    nextSteps: string[];
  } | null>(null);

  const filtered = useMemo(
    () =>
      activeCategory === 'All'
        ? prompts
        : prompts.filter((p) => p.category === activeCategory),
    [prompts, activeCategory],
  );

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);
    if (websiteName.trim().length < 2 || purpose.trim().length < 8) {
      setGenError('Enter a website name and clear purpose (at least 8 characters).');
      return;
    }
    setGenBusy(true);
    try {
      const res = await generateMasterclassPrompt({
        websiteName: websiteName.trim(),
        purpose: purpose.trim(),
        targetAudience: targetAudience.trim(),
        features: features.trim(),
        design: design.trim(),
        specialRequirements: specialRequirements.trim(),
      });
      setGenResult(res.data);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate prompt right now.');
    } finally {
      setGenBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live AI Prompt Generator */}
      <section className="rounded-2xl border border-violet-500/35 bg-[#080C1F] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
              <Sparkles className="h-4 w-4 text-cyan-300" />
              <span>Day 3 / Step 2 Interactive Tool</span>
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              AI Website Prompt Generator
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Describe your website idea clearly and generate a complete structured prompt ready to
              paste into Google AI Studio Build Mode. Never enter passwords or API keys.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="mt-4 grid gap-3 md:grid-cols-2">
          <input
            required
            value={websiteName}
            onChange={(e) => setWebsiteName(e.target.value)}
            placeholder="Website name (e.g. DASH)"
            className="min-h-[40px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
          />
          <input
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            placeholder="Target audience (e.g. students, local customers)"
            className="min-h-[40px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
          />
          <input
            required
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="Website purpose (what problem does it solve?)"
            className="min-h-[40px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white md:col-span-2 [color-scheme:dark]"
          />
          <input
            value={features}
            onChange={(e) => setFeatures(e.target.value)}
            placeholder="Required features & pages (Home, Dashboard, Contact form...)"
            className="min-h-[40px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
          />
          <input
            value={design}
            onChange={(e) => setDesign(e.target.value)}
            placeholder="Preferred design, colours & animation mood"
            className="min-h-[40px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
          />
          <input
            value={specialRequirements}
            onChange={(e) => setSpecialRequirements(e.target.value)}
            placeholder="Special requirements (mobile responsiveness, accessibility, reduced motion...)"
            className="min-h-[40px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white md:col-span-2 [color-scheme:dark]"
          />
          {genError && (
            <p className="text-xs text-rose-300 md:col-span-2">{genError}</p>
          )}
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={genBusy}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {genBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>{genBusy ? 'Generating Prompt...' : 'Generate Google AI Studio Prompt'}</span>
            </button>
          </div>
        </form>

        {genResult && (
          <div className="mt-4 space-y-3 rounded-xl border border-cyan-400/35 bg-[#050816] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-cyan-300">Generated Build Mode Prompt</p>
              <button
                type="button"
                onClick={() => handleCopy('gen-out', genResult.prompt)}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                {copiedId === 'gen-out' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'gen-out' ? 'Copied' : 'Copy Prompt'}</span>
              </button>
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 font-mono text-xs leading-relaxed text-slate-200">
              {genResult.prompt}
            </pre>
            {genResult.backendNotes.length > 0 && (
              <div className="text-xs text-amber-200">
                <strong>Backend notes:</strong> {genResult.backendNotes.join(' · ')}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 14 Editable Prompt Templates */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Editable Prompt Library ({prompts.length} Real Examples)
            </h2>
            <p className="text-xs text-slate-400">
              Edit bracket placeholders right inside any card and click Copy.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-medium ${
                  activeCategory === cat
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-white/12 bg-[#080C1F] text-slate-300 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((item) => {
            const value = editedText[item.id] ?? item.editableTemplate;
            const isCopied = copiedId === item.id;
            return (
              <article
                key={item.id}
                className="flex flex-col rounded-2xl border border-white/12 bg-[#080C1F] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono-num text-[11px] font-semibold text-cyan-300">
                      Prompt #{item.number} · {item.category}
                    </span>
                    <h3 className="mt-0.5 font-display text-base font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">{item.whenToUse}</p>
                  </div>
                </div>

                <textarea
                  value={value}
                  onChange={(e) =>
                    setEditedText((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  rows={7}
                  aria-label={`Editable prompt for ${item.title}`}
                  className="mt-3 w-full flex-1 rounded-xl border border-white/12 bg-[#050816] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
                />

                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditedText((prev) => {
                        const next = { ...prev };
                        delete next[item.id];
                        return next;
                      })
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-3 py-1 text-xs text-slate-300 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, value)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-1 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{isCopied ? 'Copied!' : 'Copy Prompt'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
