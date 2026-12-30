import React, { useState } from 'react';
import { Bot, CheckCircle2, Compass, ShieldAlert, Sparkles } from 'lucide-react';
import {
  earningRoadmapClient,
  type EarningMentorResult,
  type EarningRoadmapCatalogItem,
} from '../../services/earningRoadmapClient';

interface Props {
  catalog: EarningRoadmapCatalogItem[];
  selectedSkillId: string;
  onSelectSkill: (skillId: string) => void;
  hasProAccess: boolean;
}

export const AiEarningMentorPanel: React.FC<Props> = ({
  catalog,
  selectedSkillId,
  onSelectSkill,
  hasProAccess,
}) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [advice, setAdvice] = useState<EarningMentorResult | null>(null);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await earningRoadmapClient.askEarningMentor({
        skillId: selectedSkillId,
        question,
      });
      setAdvice(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Earning Mentor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleAsk}
        className="rounded-2xl border border-violet-400/25 bg-slate-950/80 p-5 space-y-4"
      >
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <Bot className="h-5 w-5 text-violet-300" />
            AI Personal Earning Mentor
          </h3>
          <p className="mt-1 text-xs text-slate-300">
            Reads your real PRATIBHA progress—completed lessons, missions, Prooffolio items, active Earning Roadmap stage, and practice simulations—to recommend one clear next practical action.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-xs text-slate-300">
            Focus Skill
            <select
              value={selectedSkillId}
              onChange={(e) => onSelectSkill(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              {catalog.map((item) => (
                <option key={item.skillId} value={item.skillId}>
                  {item.skillTitle}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-300">
            Optional Question
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Am I ready to send my first sample outreach?"
              className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            {hasProAccess
              ? 'PRO active: includes advanced positioning & pricing deep-dive tip.'
              : 'Free Mentor active · PRO adds positioning & retainer deep-dive coaching.'}
          </span>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loading ? 'Analyzing Your Progress...' : 'Get My Next Practical Action'}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}
      </form>

      {advice && (
        <div className="space-y-4 rounded-2xl border border-violet-400/30 bg-slate-900/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Compass className="h-4 w-4" />
              Recommended Stage {advice.suggestedStageNumber} Action
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-cyan-400/20 bg-slate-950/60 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                What to Do
              </div>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-white">
                {advice.whatToDo}
              </p>
            </div>
            <div className="rounded-xl border border-violet-400/20 bg-slate-950/60 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                Why It Matters
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                {advice.whyItMatters}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              How to Do It
            </div>
            <ol className="space-y-1.5 text-sm text-slate-200">
              {advice.howToDoIt.map((step, i) => (
                <li key={step} className="flex gap-2">
                  <span className="font-semibold text-emerald-300">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/20 p-4 text-xs text-emerald-100">
            <strong className="inline-flex items-center gap-1 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> What Success Looks Like:
            </strong>{' '}
            {advice.whatSuccessLooksLike}
          </div>

          {advice.proDeepDiveTip && (
            <div className="rounded-xl border border-violet-400/35 bg-violet-950/30 p-3.5 text-xs text-violet-100">
              <strong className="text-violet-300">PRO Deep-Dive Tip:</strong>{' '}
              {advice.proDeepDiveTip}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-xs text-slate-300">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>{advice.safetyReminder}</span>
          </div>
        </div>
      )}
    </div>
  );
};
