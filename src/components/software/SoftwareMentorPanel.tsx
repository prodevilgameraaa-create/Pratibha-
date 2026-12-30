import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  SOFTWARE_MENTOR_MODES,
  type SoftwareMentorMode,
} from '../../lib/softwareMasterclassRules.ts';
import { askSoftwareMentor } from '../../services/softwareMasterclassClient.ts';

interface MentorTurn {
  id: string;
  mode: SoftwareMentorMode;
  modeLabel: string;
  prompt: string;
  reply: string;
}

const QUICK_STARTERS: Array<{ label: string; mode: SoftwareMentorMode; text: string }> = [
  {
    label: 'Explain frontend vs backend',
    mode: 'explain',
    text: 'Explain the difference between frontend UI, backend server routes, and a database using a simple shop example.',
  },
  {
    label: 'Draft an inventory SRD',
    mode: 'plan_software',
    text: 'Help me plan a small-business inventory and billing app with Admin and Staff roles.',
  },
  {
    label: 'Build Mode prompt for booking app',
    mode: 'generate_prompt',
    text: 'Generate a Google AI Studio Build Mode prompt for an appointment booking system with conflict prevention.',
  },
  {
    label: 'Supabase schema for LMS',
    mode: 'design_database',
    text: 'Design a simple Supabase PostgreSQL schema for a Student LMS with courses, lessons, quizzes, and progress.',
  },
];

export function SoftwareMentorPanel({ stageContext }: { stageContext?: string }) {
  const [mode, setMode] = useState<SoftwareMentorMode>('plan_software');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<MentorTurn[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeModeMeta =
    SOFTWARE_MENTOR_MODES.find((m) => m.id === mode) ?? SOFTWARE_MENTOR_MODES[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError('Enter at least 5 characters describing your question, error, or idea.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await askSoftwareMentor({
        mode,
        message: trimmed,
        stageContext,
      });
      setHistory((prev) => [
        {
          id: `turn_${Date.now()}`,
          mode: res.mode,
          modeLabel: activeModeMeta.label,
          prompt: trimmed,
          reply: res.reply,
        },
        ...prev,
      ]);
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI Software Development Mentor right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      setError('Copy failed — please select and copy the text manually.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-[#080C1F] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-cyan-300">
              Live server-side mentor · Powered by Gemini
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              AI Software Development Mentor
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">
              Ask for plain-language explanations, Google AI Studio prompts, database schemas,
              API setup guidance, error diagnosis, or QA testing checklists.
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-white/30 hover:text-white whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Thread</span>
            </button>
          )}
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-100">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>
            This mentor cannot see your screen, open Google AI Studio directly, or modify/deploy
            external projects. Paste error messages, code snippets, or draft requirements directly
            (never paste passwords or private API keys).
          </span>
        </div>

        {/* Mode Selector */}
        <div className="mt-5">
          <p className="mb-2 text-xs font-medium text-slate-400">Select how the mentor should help</p>
          <div className="flex flex-wrap gap-1.5">
            {SOFTWARE_MENTOR_MODES.map((m) => {
              const active = m.id === mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#7C3AED] text-white'
                      : 'border border-white/10 bg-[#050816] text-slate-300 hover:border-cyan-400/40 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Starters */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Try asking:</span>
          {QUICK_STARTERS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setMode(s.mode);
                setMessage(s.text);
              }}
              className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-200 whitespace-nowrap"
            >
              {s.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-3">
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={activeModeMeta.placeholder}
            className="w-full rounded-xl border border-white/15 bg-[#050816] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
          />

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              {stageContext ? `Context attached: ${stageContext}` : 'General software engineering mode'}
            </span>
            <button
              type="submit"
              disabled={loading || message.trim().length < 5}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>{loading ? 'Thinking...' : 'Ask Mentor'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Responses */}
      {history.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#080C1F]/60 px-6 py-10 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-cyan-300" />
          <p className="mt-2 text-sm font-medium text-white">No mentor conversations yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Pick a mode above and paste an idea, error message, or code snippet to get tailored guidance.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((turn) => (
            <article
              key={turn.id}
              className="rounded-2xl border border-white/10 bg-[#080C1F] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-medium text-cyan-300">{turn.modeLabel}</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(turn.id, turn.reply)}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1 text-xs text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
                >
                  {copiedId === turn.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === turn.id ? 'Copied' : 'Copy Reply'}</span>
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                <strong className="text-slate-200">You asked:</strong> {turn.prompt}
              </p>
              <div className="border-t border-white/10 pt-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-100">
                {turn.reply}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
