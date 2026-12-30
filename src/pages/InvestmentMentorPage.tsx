import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bot,
  Crown,
  Loader2,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { INVESTMENT_ACADEMY_DISCLAIMER } from '../data/investmentAcademyData.ts';
import { useInvestmentMentorHistory } from '../hooks/useBusinessLearning.ts';
import { useSubscription } from '../hooks/useSubscription.tsx';
import { requestInvestmentMentorChat } from '../services/businessInvestmentClient.ts';

const STARTER_PROMPTS = [
  'What is the difference between saving and investing?',
  'How does inflation quietly reduce buying power?',
  'Explain what P/E ratio means using a fictional lemonade company.',
  'Why does a ₹10 mutual fund NAV NOT mean it is cheaper than ₹500?',
  'What are common red flags of investment scams on social media?',
];

export default function InvestmentMentorPage() {
  const { subscription } = useSubscription();
  const hasPro = subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  const { messages, syncStatus, appendMessage, clearHistory } = useInvestmentMentorHistory();
  const [question, setQuestion] = useState('');
  const [advancedMode, setAdvancedMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function askQuestion(textToSend: string) {
    const trimmed = textToSend.trim();
    if (trimmed.length < 4 || loading) return;
    setError(null);
    setQuestion('');
    appendMessage({ role: 'user', text: trimmed, advancedMode });
    setLoading(true);
    try {
      const historyPayload = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
      const reply = await requestInvestmentMentorChat({
        question: trimmed,
        history: historyPayload,
        advancedMode,
      });
      appendMessage({
        role: 'assistant',
        text: reply.answer,
        advancedMode,
        meta: {
          keyTakeaways: reply.keyTakeaways,
          riskReminder: reply.riskReminder,
          followUpSuggestions: reply.followUpSuggestions,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach PRATIBHA Investment Mentor.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell
      title="PRATIBHA Investment Mentor"
      subtitle="A separate, education-only financial literacy tutor. Never recommends real stocks, funds, or crypto."
    >
      <div className="space-y-5">
        {/* Verbatim Disclaimer Banner */}
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-gradient-to-r from-emerald-950/70 to-[#080C1F] p-4">
          <div className="flex max-w-3xl items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
            <p className="text-xs leading-relaxed text-emerald-100">
              {INVESTMENT_ACADEMY_DISCLAIMER}
            </p>
          </div>
          <Link
            to="/investment-academy"
            className="shrink-0 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
          >
            Back to Academy
          </Link>
        </div>

        {/* Mode & Safety Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#080C1F]/90 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <Bot className="h-4 w-4" /> Separate Chat History Active
            </span>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/15">
              <input
                type="checkbox"
                checked={advancedMode}
                onChange={(e) => setAdvancedMode(e.target.checked)}
                className="h-3.5 w-3.5 rounded border border-amber-400/50 bg-[#050816] accent-amber-400 [color-scheme:dark]"
              />
              <Crown className="h-3.5 w-3.5" /> Pro Deep Financial Literacy Mode
            </label>
            {advancedMode && !hasPro && (
              <Link to="/pro" className="text-xs font-semibold text-amber-300 underline">
                Upgrade to PRO
              </Link>
            )}
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="flex items-center gap-1.5 rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-rose-500/15 hover:text-rose-200"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Mentor Chat
            </button>
          )}
        </div>

        {syncStatus === 'error' && (
          <div
            role="status"
            className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100"
          >
            Mentor history could not sync to the server right now. Messages remain saved on this device.
          </div>
        )}

        {/* Chat Area */}
        <div className="rounded-2xl border border-white/12 bg-[#080C1F]/90 p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="space-y-4 py-6 text-center">
              <Bot className="mx-auto h-10 w-10 text-emerald-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Ask Any Financial Literacy Question
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Do NOT share OTPs, UPI PINs, bank numbers, passwords, or Aadhaar/PAN details.
                </p>
              </div>
              <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2 pt-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => askQuestion(prompt)}
                    disabled={loading || (advancedMode && !hasPro)}
                    className="rounded-xl border border-white/12 bg-[#050816]/85 px-3 py-2 text-xs text-slate-200 transition hover:border-emerald-400/50 hover:text-white disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-3xl space-y-2.5 rounded-2xl border px-4 py-3 text-sm ${
                      m.role === 'user'
                        ? 'border-cyan-400/35 bg-cyan-500/15 text-white'
                        : 'border-emerald-400/25 bg-[#050816]/90 text-slate-200'
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                    {m.meta && m.meta.keyTakeaways.length > 0 && (
                      <div className="border-t border-white/10 pt-2">
                        <p className="text-[11px] font-bold uppercase text-emerald-300">Key Takeaways</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                          {m.meta.keyTakeaways.map((k) => <li key={k}>{k}</li>)}
                        </ul>
                      </div>
                    )}
                    {m.meta?.riskReminder && (
                      <p className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-100">
                        {m.meta.riskReminder}
                      </p>
                    )}
                    {m.meta && m.meta.followUpSuggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.meta.followUpSuggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => askQuestion(s)}
                            disabled={loading || (advancedMode && !hasPro)}
                            className="rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] text-emerald-200 hover:border-emerald-400/50"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2 text-xs text-emerald-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  PRATIBHA Investment Mentor is preparing an educational explanation...
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(question);
            }}
            className="mt-4 flex gap-2 border-t border-white/10 pt-4"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about compounding, diversification, mutual funds, P/E ratio, or scams..."
              className="flex-1 rounded-xl border border-white/12 bg-[#050816] px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 4 || (advancedMode && !hasPro)}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">Ask Mentor</span>
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
