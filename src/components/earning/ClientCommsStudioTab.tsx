import React, { useState } from 'react';
import { Check, Copy, Loader2, MessageSquareText, Sparkles } from 'lucide-react';
import { CLIENT_COMM_SCENARIOS, CLIENT_COMM_TONES } from '../../data/earningHubData.ts';
import { SKILLS } from '../../data/skills.ts';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { requestClientCommunication } from '../../services/aiClient.ts';
import type { ClientCommScenario, ClientCommTone } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function ClientCommsStudioTab() {
  const { state, updateEarningHub } = usePratibhaStore();
  const drafts = state.earningHub?.commDrafts ?? [];
  const activeSkill = state.user?.selectedSkillId
    ? SKILLS[state.user.selectedSkillId].title
    : 'Creative & Digital Services';

  const [scenario, setScenario] = useState<ClientCommScenario>(CLIENT_COMM_SCENARIOS[0]);
  const [tone, setTone] = useState<ClientCommTone>('Professional');
  const [projectContext, setProjectContext] = useState('');
  const [subjectLine, setSubjectLine] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [checklist, setChecklist] = useState<string[]>([]);
  const [safetyReminder, setSafetyReminder] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await requestClientCommunication({
        scenario,
        tone,
        projectContext,
        skillTitle: activeSkill,
      });
      setSubjectLine(res.subjectLine);
      setMessageBody(res.messageBody);
      setChecklist(res.keyChecklist);
      setSafetyReminder(res.safetyReminder);

      updateEarningHub((prev) => ({
        ...prev,
        commDrafts: [
          {
            id: `comm-${Date.now()}`,
            ...res,
            generatedAt: new Date().toISOString(),
          },
          ...prev.commDrafts.slice(0, 9),
        ],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate message draft.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    const text = subjectLine ? `Subject: ${subjectLine}\n\n${messageBody}` : messageBody;
    if (!text.trim()) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-5">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-5 w-5 text-cyan-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Client Communication Studio
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Draft respectful, clear, non-spammy messages tailored to your exact project stage.
        </p>

        <form onSubmit={handleGenerate} className="mt-4 space-y-4">
          <div>
            <label htmlFor="comm-scenario" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Communication Scenario
            </label>
            <select
              id="comm-scenario"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as ClientCommScenario)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            >
              {CLIENT_COMM_SCENARIOS.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">Tone</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {CLIENT_COMM_TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    tone === t
                      ? 'bg-[#7C3AED] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="comm-context" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Situation &amp; Details
            </label>
            <textarea
              id="comm-context"
              rows={4}
              value={projectContext}
              onChange={(e) => setProjectContext(e.target.value)}
              placeholder="e.g. Local bookstore asked for a weekend book fair poster. Need to clarify event timing, venue address, and whether QR code goes on the bottom."
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          {error && <p className="text-xs text-rose-500">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{loading ? 'Drafting Message...' : 'Generate Honest Draft'}</span>
          </button>
        </form>
      </Glass3DCard>

      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Editable Message Draft
          </h3>
          {messageBody && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Draft'}</span>
            </button>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="comm-subj" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Subject / Header
            </label>
            <input
              id="comm-subj"
              type="text"
              value={subjectLine}
              onChange={(e) => setSubjectLine(e.target.value)}
              placeholder="Generated subject line appears here..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="comm-body" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Message Body (Review and personalize before sending)
            </label>
            <textarea
              id="comm-body"
              rows={9}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Generate a draft on the left, then personalize every placeholder with real details before sending."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          {checklist.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-white/10 dark:bg-[#050816]">
              <p className="font-semibold text-slate-800 dark:text-cyan-300">Before you hit send:</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                {checklist.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {safetyReminder && (
            <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              {safetyReminder}
            </p>
          )}
        </div>

        {drafts.length > 0 && (
          <div className="mt-6 border-t border-slate-200 pt-4 dark:border-white/10">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Recent Saved Drafts</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {drafts.slice(0, 4).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setSubjectLine(d.subjectLine);
                    setMessageBody(d.messageBody);
                    setChecklist(d.keyChecklist);
                    setSafetyReminder(d.safetyReminder);
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700 hover:border-cyan-400 dark:border-white/10 dark:text-slate-300"
                >
                  {d.scenario} ({d.tone})
                </button>
              ))}
            </div>
          </div>
        )}
      </Glass3DCard>
    </div>
  );
}
