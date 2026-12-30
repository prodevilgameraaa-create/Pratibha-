import React, { useState } from 'react';
import { CheckSquare, FileText, Save, Square, Trash2 } from 'lucide-react';
import type { DigitalProductDraft } from '../../hooks/useBusinessLearning.ts';

const DIGITAL_TYPES = [
  'E-books & mini-guides',
  'Study planners',
  'Printable worksheets',
  'Canva templates',
  'Presentation templates',
  'Notion templates',
  'Digital journals',
  'Educational resources',
  'Website templates',
];

const QA_CHECKLIST = [
  'All text, layouts, and diagrams are my original work',
  'Fonts/icons/images used allow commercial or educational distribution',
  'Proofread headings, spelling, margins, and mobile readability',
  'Added a short "How to Use" instructions page',
  'Included an honest licensing note (no copying textbook pages)',
];

export function DigitalProductWorkspace({
  drafts,
  onSaveDraft,
  onDeleteDraft,
}: {
  drafts: DigitalProductDraft[];
  onSaveDraft: (draft: Omit<DigitalProductDraft, 'id' | 'updatedAt'> & { id?: string }) => void;
  onDeleteDraft: (id: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [productType, setProductType] = useState(DIGITAL_TYPES[1]);
  const [title, setTitle] = useState('');
  const [audience, setAudience] = useState('');
  const [problemSolved, setProblemSolved] = useState('');
  const [outline, setOutline] = useState('');
  const [priceInr, setPriceInr] = useState(149);
  const [licenseNote, setLicenseNote] = useState(
    'Personal & educational use only. Please do not resell or redistribute unchanged source files.',
  );
  const [checklistDone, setChecklistDone] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const estimatedNet = Math.max(0, Math.round(priceInr * 0.9));

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      setNotice('Please give your digital product draft a clear title.');
      return;
    }
    onSaveDraft({
      id: editingId,
      productType,
      title: title.trim(),
      audience: audience.trim() || 'Students and beginners',
      problemSolved: problemSolved.trim(),
      outline: outline.trim(),
      priceInr: Math.max(0, priceInr),
      licenseNote: licenseNote.trim(),
      checklistDone,
    });
    setNotice('Digital product draft saved to your local workspace.');
    setEditingId(undefined);
    setTitle('');
    setAudience('');
    setProblemSolved('');
    setOutline('');
    setChecklistDone([]);
  }

  function loadDraft(d: DigitalProductDraft) {
    setEditingId(d.id);
    setProductType(d.productType);
    setTitle(d.title);
    setAudience(d.audience);
    setProblemSolved(d.problemSolved);
    setOutline(d.outline);
    setPriceInr(d.priceInr);
    setLicenseNote(d.licenseNote);
    setChecklistDone(d.checklistDone);
    setNotice(`Editing "${d.title}"`);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5 lg:col-span-2"
      >
        <div>
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <FileText className="h-5 w-5 text-violet-400" />
            Digital Product Creator Workspace
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Plan an original digital product from concept to quality check and licensing note. Hypothetical pricing preview assumes a sample 10% platform fee.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Product Type</span>
            <select
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
            >
              {DIGITAL_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Product Title *</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Weekly Exam Revision Planner"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Target Audience</span>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g., Class 9–12 students preparing for finals"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Sample Price (₹)</span>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={priceInr}
                onChange={(e) => setPriceInr(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm font-mono-num text-white outline-none focus:border-violet-400"
              />
              <span className="text-xs text-slate-400">≈ ₹{estimatedNet} net (after 10% sample fee)</span>
            </div>
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">Problem Solved</span>
          <input
            type="text"
            value={problemSolved}
            onChange={(e) => setProblemSolved(e.target.value)}
            placeholder="What specific headache or task does this resource make simpler?"
            className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">Sections / Outline</span>
          <textarea
            rows={4}
            value={outline}
            onChange={(e) => setOutline(e.target.value)}
            placeholder="1. Cover & how-to-use guide&#10;2. Weekly priority grid&#10;3. Revision tracker table..."
            className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">Licensing Note</span>
          <input
            type="text"
            value={licenseNote}
            onChange={(e) => setLicenseNote(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-violet-400"
          />
        </label>

        <div className="space-y-2 rounded-xl border border-white/10 bg-[#050816]/75 p-4">
          <p className="text-xs font-semibold text-white">5-Point Quality &amp; Copyright Checklist</p>
          {QA_CHECKLIST.map((item) => {
            const checked = checklistDone.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() =>
                  setChecklistDone((prev) =>
                    prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
                  )
                }
                className="flex w-full items-start gap-2.5 text-left text-xs text-slate-300 hover:text-white"
              >
                {checked ? (
                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                )}
                <span>{item}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
          >
            <Save className="h-4 w-4" /> {editingId ? 'Update Draft' : 'Save Draft'}
          </button>
          {notice && <span className="text-xs text-cyan-300">{notice}</span>}
        </div>
      </form>

      <div className="space-y-3 rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5">
        <h4 className="font-display text-sm font-bold text-white">Saved Drafts ({drafts.length})</h4>
        {drafts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/15 p-4 text-xs text-slate-400">
            No digital product drafts yet. Save your first study planner, template, or guide brief on the left.
          </p>
        ) : (
          drafts.map((d) => (
            <div key={d.id} className="space-y-2 rounded-xl border border-white/10 bg-[#050816]/80 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => loadDraft(d)}
                  className="min-w-0 text-left"
                >
                  <p className="truncate text-sm font-bold text-white hover:text-cyan-300">{d.title}</p>
                  <p className="text-[11px] text-slate-400">{d.productType} · ₹{d.priceInr}</p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteDraft(d.id)}
                  aria-label={`Delete ${d.title}`}
                  className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[11px] text-emerald-300">
                QA Checklist: {d.checklistDone.length}/5 complete
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
