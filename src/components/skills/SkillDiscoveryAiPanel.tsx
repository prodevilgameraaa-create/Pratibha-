import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Layers,
  Loader2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { SkillDiscoveryRecommendation } from '../../lib/skillLibraryRules.ts';
import { requestSkillDiscoveryAI } from '../../services/skillLibraryClient.ts';

export function SkillDiscoveryAiPanel({
  onSelectSkill,
}: {
  onSelectSkill: (skillId: string) => void;
}) {
  const [existingSkills, setExistingSkills] = useState('');
  const [interests, setInterests] = useState('');
  const [previousProjects, setPreviousProjects] = useState('');
  const [learningLevel, setLearningLevel] = useState('Beginner');
  const [availableTime, setAvailableTime] = useState('3–5 hours/week');
  const [preferredBusinessModel, setPreferredBusinessModel] = useState('Open to all models');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    summary: string;
    recommendations: SkillDiscoveryRecommendation[];
    learningTip: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (interests.trim().length < 3) {
      setError('Tell us what subjects, problems, or creative work interest you (at least 3 characters).');
      return;
    }

    setBusy(true);
    try {
      const res = await requestSkillDiscoveryAI({
        existingSkills: existingSkills.trim(),
        interests: interests.trim(),
        previousProjects: previousProjects.trim(),
        learningLevel,
        availableTime,
        preferredBusinessModel,
      });
      setResult(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to run Skill Discovery AI right now. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-6" aria-label="Skill Discovery AI">
      <div className="rounded-2xl border border-violet-500/35 bg-[#080C1F] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
              <Sparkles className="h-4 w-4 text-cyan-300" />
              <span>AI Skill Matcher</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">
              Skill Discovery AI
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              Share your interests, time, and background to receive 3–5 diverse skill paths directly
              from the PRATIBHA library—covering digital business, design, AI, writing,
              entrepreneurship, marketing, and finance education.
            </p>
          </div>
          <span className="rounded-md border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
            Free · Live AI
          </span>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label
              htmlFor="discovery-interests"
              className="block text-xs font-medium text-slate-200"
            >
              What interests you? *
            </label>
            <input
              id="discovery-interests"
              type="text"
              required
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              placeholder="e.g. designing posters, building useful web tools, explaining science, organising a small school event"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
            />
          </div>

          <div>
            <label
              htmlFor="discovery-existing"
              className="block text-xs font-medium text-slate-200"
            >
              Skills you already have (optional)
            </label>
            <input
              id="discovery-existing"
              type="text"
              value={existingSkills}
              onChange={(e) => setExistingSkills(e.target.value)}
              placeholder="e.g. basic Canva, neat handwriting, Google Sheets"
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
            />
          </div>

          <div>
            <label
              htmlFor="discovery-projects"
              className="block text-xs font-medium text-slate-200"
            >
              Previous projects or school work (optional)
            </label>
            <input
              id="discovery-projects"
              type="text"
              value={previousProjects}
              onChange={(e) => setPreviousProjects(e.target.value)}
              placeholder="e.g. made a festival poster or wrote a blog draft"
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
            />
          </div>

          <div>
            <label
              htmlFor="discovery-level"
              className="block text-xs font-medium text-slate-200"
            >
              Current learning level
            </label>
            <select
              id="discovery-level"
              value={learningLevel}
              onChange={(e) => setLearningLevel(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
            >
              <option value="Beginner">Complete Beginner</option>
              <option value="Beginner–Intermediate">Some Practice (Beginner–Intermediate)</option>
              <option value="Intermediate">Ready for Deeper Projects (Intermediate)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="discovery-time"
              className="block text-xs font-medium text-slate-200"
            >
              Time available per week
            </label>
            <select
              id="discovery-time"
              value={availableTime}
              onChange={(e) => setAvailableTime(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
            >
              <option value="1–2 hours/week">1–2 hours/week</option>
              <option value="3–5 hours/week">3–5 hours/week</option>
              <option value="6–10 hours/week">6–10 hours/week</option>
              <option value="10+ hours/week">10+ hours/week</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="discovery-model"
              className="block text-xs font-medium text-slate-200"
            >
              Preferred direction / model type
            </label>
            <select
              id="discovery-model"
              value={preferredBusinessModel}
              onChange={(e) => setPreferredBusinessModel(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
            >
              <option value="Open to all models">Open to all models (diverse suggestions)</option>
              <option value="Learning a skill or creative service">Learning a skill or creative service</option>
              <option value="Digital products & templates">Digital products &amp; templates</option>
              <option value="Technology, websites & AI workflows">Technology, websites &amp; AI workflows</option>
              <option value="School-friendly small business & crafts">School-friendly small business &amp; crafts</option>
              <option value="Financial literacy & business knowledge">Financial literacy &amp; business knowledge</option>
            </select>
          </div>

          {error && (
            <div
              role="alert"
              className="md:col-span-2 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-400">
              AI recommendations never invent guaranteed income and are matched strictly to real
              library paths.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Matching Skill Paths...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Recommend Skill Paths</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/[0.06] p-4">
            <p className="text-sm font-medium text-white">{result.summary}</p>
            <p className="mt-1.5 text-xs text-cyan-200">
              <strong>Focus Tip:</strong> {result.learningTip}
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {result.recommendations.map((rec) => (
              <article
                key={rec.skillId}
                className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#080C1F] p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-md border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 font-semibold text-violet-200">
                      {rec.categoryLabel || 'PRATIBHA Library'}
                    </span>
                    <span className="font-mono-num text-slate-400">
                      {rec.difficulty} · {rec.estimatedDuration}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-lg font-bold text-white">
                    {rec.skillTitle}
                  </h3>
                  {rec.modelTypeLabel && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-cyan-300">
                      <Layers className="h-3.5 w-3.5" />
                      <span>{rec.modelTypeLabel}</span>
                    </p>
                  )}

                  <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
                    <p>
                      <strong className="text-white">Why it fits you: </strong>
                      {rec.whyRelevant}
                    </p>
                    <p>
                      <strong className="text-white">What you will learn: </strong>
                      {rec.whatYouWillLearn}
                    </p>
                    <p>
                      <strong className="text-white">What you will build: </strong>
                      {rec.whatYouWillBuild}
                    </p>
                  </div>

                  {rec.toolsRequired.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                      <Wrench className="h-3.5 w-3.5 text-slate-400" />
                      {rec.toolsRequired.map((tool) => (
                        <span
                          key={tool}
                          className="rounded border border-white/10 bg-[#050816] px-2 py-0.5"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}

                  {rec.possibleApplications.length > 0 && (
                    <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-400">
                      {rec.possibleApplications.map((app) => (
                        <li key={app}>{app}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    {rec.estimatedDuration}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectSkill(rec.skillId)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    <span>Open Roadmap</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
