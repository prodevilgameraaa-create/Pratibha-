import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BookmarkCheck, Crown, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import { requestBusinessIdeaExplorer } from '../../services/businessInvestmentClient.ts';
import type { BusinessIdeaExplorerResult } from '../../lib/businessAndInvestmentRules.ts';
import type { SavedIdeaReport } from '../../hooks/useBusinessLearning.ts';

export function BusinessIdeaExplorerPanel({
  hasPro,
  savedIdeas,
  onSaveIdea,
}: {
  hasPro: boolean;
  savedIdeas: SavedIdeaReport[];
  onSaveIdea: (report: BusinessIdeaExplorerResult, preferredModel: string, advanced: boolean) => void;
}) {
  const [form, setForm] = useState({
    interests: '',
    skills: '',
    experienceLevel: 'Complete Beginner',
    availableTime: '3-5 hours/week',
    startingBudget: '₹0 - ₹500',
    preferredModel: 'Digital Products',
    learningGoals: '',
  });
  const [advancedMode, setAdvancedMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<BusinessIdeaExplorerResult | null>(
    savedIdeas[0]?.report ?? null,
  );

  async function handleExplore(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.interests.trim().length < 3 || form.skills.trim().length < 2) {
      setError('Please enter your interests and current skills so the AI Explorer can tailor a safe project.');
      return;
    }
    setLoading(true);
    try {
      const report = await requestBusinessIdeaExplorer(form, advancedMode);
      setActiveReport(report);
      onSaveIdea(report, form.preferredModel, advancedMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate idea report right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <Sparkles className="h-5 w-5 text-cyan-400" />
              Business Idea Explorer AI
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Generates honest, beginner-friendly project roadmaps with estimated costs, risks, and first practical steps. Zero guaranteed-income claims.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/15">
            <input
              type="checkbox"
              checked={advancedMode}
              onChange={(e) => setAdvancedMode(e.target.checked)}
              className="h-3.5 w-3.5 rounded border border-violet-400/50 bg-[#050816] accent-violet-400 [color-scheme:dark]"
            />
            <Crown className="h-3.5 w-3.5 text-amber-300" />
            Pro Deep-Dive Report
          </label>
        </div>

        <form onSubmit={handleExplore} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Interests *</span>
            <input
              type="text"
              value={form.interests}
              onChange={(e) => setForm((p) => ({ ...p, interests: e.target.value }))}
              placeholder="e.g., drawing, study notes, gaming, eco crafts"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Current Skills *</span>
            <input
              type="text"
              value={form.skills}
              onChange={(e) => setForm((p) => ({ ...p, skills: e.target.value }))}
              placeholder="e.g., Canva basics, writing, organizing slides"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Experience Level</span>
            <select
              value={form.experienceLevel}
              onChange={(e) => setForm((p) => ({ ...p, experienceLevel: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            >
              <option>Complete Beginner</option>
              <option>Tried a Few Practice Projects</option>
              <option>Comfortable with Basic Digital Tools</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Preferred Business Model</span>
            <select
              value={form.preferredModel}
              onChange={(e) => setForm((p) => ({ ...p, preferredModel: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            >
              <option>Digital Products</option>
              <option>Service Business</option>
              <option>Student Micro-Business</option>
              <option>Affiliate Marketing</option>
              <option>Reselling</option>
              <option>Dropshipping (Learning Simulation)</option>
              <option>Flexible — Surprise Me</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Available Time</span>
            <select
              value={form.availableTime}
              onChange={(e) => setForm((p) => ({ ...p, availableTime: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            >
              <option>2-3 hours/week</option>
              <option>3-5 hours/week</option>
              <option>5-8 hours/week</option>
              <option>8-12 hours/week</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Starting Budget (Educational Estimate)</span>
            <select
              value={form.startingBudget}
              onChange={(e) => setForm((p) => ({ ...p, startingBudget: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            >
              <option>₹0 - ₹500</option>
              <option>₹500 - ₹1,500</option>
              <option>₹1,500 - ₹3,000</option>
              <option>₹0 (Pure practice/digital only)</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-slate-300">Learning Goals</span>
            <input
              type="text"
              value={form.learningGoals}
              onChange={(e) => setForm((p) => ({ ...p, learningGoals: e.target.value }))}
              placeholder="e.g., build my first portfolio sample and learn honest pricing"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </label>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button
              type="submit"
              disabled={loading || (advancedMode && !hasPro)}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {advancedMode ? 'Generate Pro Exploration Report' : 'Explore Beginner Business Idea'}
            </button>
            {advancedMode && !hasPro && (
              <Link
                to="/pro"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <Crown className="h-3.5 w-3.5" /> Upgrade to PRATIBHA PRO for Deep-Dive
              </Link>
            )}
          </div>
        </form>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {activeReport && (
        <div className="space-y-4 rounded-2xl border border-cyan-400/25 bg-[#080C1F]/95 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">Structured Idea Report</p>
              <h4 className="mt-0.5 font-display text-xl font-bold text-white">{activeReport.businessIdea}</h4>
            </div>
            <span className="flex items-center gap-1 text-xs text-emerald-300">
              <BookmarkCheck className="h-4 w-4" /> Saved locally
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-4">
              <p className="text-xs font-semibold text-cyan-300">Problem It Solves</p>
              <p className="mt-1 text-sm text-slate-200">{activeReport.problemItSolves}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-4">
              <p className="text-xs font-semibold text-cyan-300">Target Audience</p>
              <p className="mt-1 text-sm text-slate-200">{activeReport.targetAudience}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-4">
              <p className="text-xs font-semibold text-violet-300">Estimated Starting Costs (Hypothetical)</p>
              <p className="mt-1 text-sm text-slate-200">{activeReport.estimatedStartingCosts}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-4">
              <p className="text-xs font-semibold text-emerald-300">First Practical Project</p>
              <p className="mt-1 text-sm text-slate-200">{activeReport.firstPracticalProject}</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#050816]/75 p-4">
              <p className="text-xs font-semibold text-white">Skills &amp; Tools Required</p>
              <p className="mt-2 text-[11px] uppercase text-slate-400">Skills</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                {activeReport.skillsRequired.map((s) => <li key={s}>{s}</li>)}
              </ul>
              <p className="mt-3 text-[11px] uppercase text-slate-400">Tools</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                {activeReport.toolsRequired.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </div>
            <div className="rounded-xl border border-rose-400/20 bg-rose-500/5 p-4">
              <p className="text-xs font-semibold text-rose-200">Possible Risks &amp; Challenges</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-rose-100/90">
                {activeReport.possibleRisks.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#050816]/75 p-4">
              <p className="text-xs font-semibold text-cyan-300">Beginner Learning Roadmap</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs text-slate-200">
                {activeReport.beginnerRoadmap.map((st) => <li key={st}>{st}</li>)}
              </ol>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816]/75 p-4">
              <p className="text-xs font-semibold text-emerald-300">Idea Evaluation Checklist</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-200">
                {activeReport.evaluationChecklist.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>{activeReport.safetyAndEligibilityNote}</span>
          </div>
        </div>
      )}

      {savedIdeas.length > 1 && (
        <div className="rounded-2xl border border-white/10 bg-[#080C1F]/80 p-4">
          <p className="text-xs font-semibold text-slate-300">Previously Explored Ideas ({savedIdeas.length})</p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {savedIdeas.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveReport(item.report)}
                className="rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2.5 text-left hover:border-cyan-400/40"
              >
                <p className="truncate text-xs font-bold text-white">{item.report.businessIdea}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {item.preferredModel} {item.advanced ? '· Pro Report' : '· Free Report'}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
