import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Loader2,
  Palette,
  PenTool,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { NeuralCoreIndicator } from './ui/NeuralCoreIndicator.tsx';
import {
  requestDesignAssistance,
  requestMissionAssistance,
  requestWritingAssistance,
} from '../services/aiClient.ts';
import type {
  DesignAssistantResponse,
  Mission,
  MissionAssistantResponse,
  WritingAssistantResponse,
} from '../types/pratibha.ts';

interface MissionAiAssistantsProps {
  mission: Mission;
  textContent: string;
  imageDataUrl: string | null;
}

const QUICK_MISSION_PROMPTS = [
  'Explain this mission in simple steps',
  'Give me a hint to get started',
  'What mistake should I avoid on this mission?',
];

export function MissionAiAssistants({
  mission,
  textContent,
  imageDataUrl,
}: MissionAiAssistantsProps) {
  const [question, setQuestion] = useState('');
  const [missionLoading, setMissionLoading] = useState(false);
  const [missionError, setMissionError] = useState<string | null>(null);
  const [missionReply, setMissionReply] = useState<MissionAssistantResponse | null>(null);

  const [writingLoading, setWritingLoading] = useState(false);
  const [writingError, setWritingError] = useState<string | null>(null);
  const [writingReply, setWritingReply] = useState<WritingAssistantResponse | null>(null);

  const [designLoading, setDesignLoading] = useState(false);
  const [designError, setDesignError] = useState<string | null>(null);
  const [designReply, setDesignReply] = useState<DesignAssistantResponse | null>(null);

  useEffect(() => {
    setQuestion('');
    setMissionError(null);
    setMissionReply(null);
    setWritingError(null);
    setWritingReply(null);
    setDesignError(null);
    setDesignReply(null);
  }, [mission.id]);

  const askMissionAssistant = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (trimmed.length < 3) {
      setMissionError('Please type a question of at least 3 characters.');
      return;
    }
    if (missionLoading) return;
    setMissionError(null);
    setMissionLoading(true);
    try {
      const result = await requestMissionAssistance({
        missionId: mission.id,
        question: trimmed,
        draftExcerpt: textContent.trim() ? textContent.trim().slice(0, 1500) : undefined,
      });
      setMissionReply(result);
    } catch (err) {
      setMissionError(
        err instanceof Error
          ? err.message
          : 'Could not reach AI Mission Assistant. Please try again.',
      );
    } finally {
      setMissionLoading(false);
    }
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askMissionAssistant(question);
  };

  const handleAnalyzeWriting = async () => {
    if (writingLoading) return;
    setWritingError(null);
    if (textContent.trim().length < 15) {
      setWritingError('Write at least 15 characters in your draft above before running the AI Writing Assistant.');
      return;
    }
    setWritingLoading(true);
    try {
      const result = await requestWritingAssistance({
        missionId: mission.id,
        draftText: textContent.trim(),
      });
      setWritingReply(result);
    } catch (err) {
      setWritingError(
        err instanceof Error
          ? err.message
          : 'AI Writing Assistant could not analyze your draft. Your text is safe—please retry.',
      );
    } finally {
      setWritingLoading(false);
    }
  };

  const handleAnalyzeDesign = async () => {
    if (designLoading) return;
    setDesignError(null);
    if (!imageDataUrl) {
      setDesignError('Upload your Canva poster image above first so the AI Design Assistant can inspect it.');
      return;
    }
    setDesignLoading(true);
    try {
      const result = await requestDesignAssistance({
        missionId: mission.id,
        imageDataUrl,
        designNotes: textContent.trim() || undefined,
      });
      setDesignReply(result);
    } catch (err) {
      setDesignError(
        err instanceof Error
          ? err.message
          : 'AI Design Assistant could not inspect the poster image right now. Please retry.',
      );
    } finally {
      setDesignLoading(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="mission-ai-assistants">
      {/* AI Mission Assistant (all missions) */}
      <section className="rounded-2xl border border-cyan-500/30 bg-slate-50/90 p-6 dark:border-cyan-400/30 dark:bg-[#081028] glass-3d-surface">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <Bot className="h-5 w-5 text-cyan-500 dark:text-cyan-300" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                AI Mission Assistant
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                AI-generated coaching grounded in Day {mission.day} criteria — separate from fixed instructions.
              </p>
            </div>
          </div>
          <NeuralCoreIndicator
            label={missionLoading ? 'Thinking...' : 'AI Coach'}
            active={missionLoading}
          />
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {QUICK_MISSION_PROMPTS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={missionLoading}
              onClick={() => {
                setQuestion(preset);
                void askMissionAssistant(preset);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/60 hover:text-slate-900 disabled:opacity-50 dark:border-white/15 dark:bg-[#0B1024] dark:text-slate-200 dark:hover:text-white"
            >
              {preset}
            </button>
          ))}
        </div>

        <form onSubmit={handleAskSubmit} className="mt-3.5 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="mission-assistant-input" className="sr-only">
            Ask a question about this mission
          </label>
          <input
            id="mission-assistant-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about hard instructions, hints, or how to improve..."
            disabled={missionLoading}
            className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none disabled:opacity-60 dark:border-white/15 dark:bg-[#050816] dark:text-white"
          />
          <button
            type="submit"
            disabled={missionLoading}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-60"
          >
            {missionLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Asking AI...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ask Mission AI</span>
              </>
            )}
          </button>
        </form>

        {missionError && (
          <div
            role="alert"
            className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>{missionError}</span>
            </div>
            <button
              type="button"
              onClick={() => void askMissionAssistant(question || QUICK_MISSION_PROMPTS[0])}
              className="inline-flex shrink-0 items-center gap-1 font-semibold underline"
            >
              <RotateCcw className="h-3 w-3" />
              Retry
            </button>
          </div>
        )}

        {missionReply && (
          <div
            className="mt-4 space-y-3 rounded-xl border border-cyan-500/20 bg-white p-4 text-sm dark:bg-[#050816]"
            data-testid="mission-assistant-output"
          >
            <p className="leading-relaxed text-slate-800 dark:text-slate-100">
              {missionReply.answer}
            </p>
            {missionReply.hints.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                  Helpful Hints
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {missionReply.hints.map((hint, idx) => (
                    <li key={idx}>· {hint}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-[#0B1024]">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Sample Angle (adapt in your own words)
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {missionReply.exampleIdea}
              </p>
            </div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              <span className="font-semibold">Next step:</span> {missionReply.nextStep}
            </p>
          </div>
        )}
      </section>

      {/* AI Writing Assistant (Content Writing missions only) */}
      {mission.skillId === 'content-writing' && (
        <section className="rounded-2xl border border-violet-500/25 bg-slate-50/90 p-6 dark:border-violet-400/25 dark:bg-[#081028]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <PenTool className="h-5 w-5 text-violet-500 dark:text-violet-300" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  AI Writing Assistant
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Suggests headlines, grammar fixes, clarity edits, and wording options—never alters your draft automatically.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleAnalyzeWriting()}
              disabled={writingLoading}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {writingLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Reviewing Draft...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Review My Writing</span>
                </>
              )}
            </button>
          </div>

          {writingError && (
            <div
              role="alert"
              className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{writingError}</span>
              </div>
              {textContent.trim().length >= 15 && (
                <button
                  type="button"
                  onClick={() => void handleAnalyzeWriting()}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          {writingReply && (
            <div
              className="mt-4 space-y-4 rounded-xl border border-violet-500/20 bg-white p-4 text-xs dark:bg-[#050816]"
              data-testid="writing-assistant-output"
            >
              <div>
                <p className="font-semibold text-violet-700 dark:text-violet-300">
                  Readability Overview
                </p>
                <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                  {writingReply.overallReadability}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-cyan-700 dark:text-cyan-300">
                    Headline Ideas
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                    {writingReply.headlineSuggestions.map((h, idx) => (
                      <li key={idx}>· {h}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-amber-700 dark:text-amber-300">
                    Grammar &amp; Mechanics
                  </p>
                  {writingReply.grammarIssues.length === 0 ? (
                    <p className="mt-1.5 text-slate-500">No major grammar issues spotted.</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                      {writingReply.grammarIssues.map((g, idx) => (
                        <li key={idx}>· {g}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {writingReply.unclearSentences.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">
                    Sentences to Clarify
                  </p>
                  <div className="mt-2 space-y-2.5">
                    {writingReply.unclearSentences.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#0B1024]"
                      >
                        <p className="italic text-slate-600 dark:text-slate-400">
                          &ldquo;{item.original}&rdquo;
                        </p>
                        <p className="mt-1 text-amber-700 dark:text-amber-300">
                          Why unclear: {item.issue}
                        </p>
                        <p className="mt-1 text-cyan-800 dark:text-cyan-200">
                          Suggested option: {item.suggestion}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {writingReply.alternativeWording.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">
                    Alternative Wording Options
                  </p>
                  <ul className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-300">
                    {writingReply.alternativeWording.map((w, idx) => (
                      <li key={idx}>· {w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* AI Design Assistant (Canva Poster Design missions only) */}
      {mission.skillId === 'canva-poster-design' && (
        <section className="rounded-2xl border border-violet-500/25 bg-slate-50/90 p-6 dark:border-violet-400/25 dark:bg-[#081028]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <Palette className="h-5 w-5 text-violet-500 dark:text-violet-300" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  AI Design Assistant
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Reviews your uploaded poster for readability, visual hierarchy, colour contrast, and layout balance.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleAnalyzeDesign()}
              disabled={designLoading}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {designLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Inspecting Poster...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Critique My Poster</span>
                </>
              )}
            </button>
          </div>

          {!imageDataUrl && !designError && (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              Upload your PNG, JPG, or WebP poster above to run a real visual design critique.
            </p>
          )}

          {designError && (
            <div
              role="alert"
              className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{designError}</span>
              </div>
              {imageDataUrl && (
                <button
                  type="button"
                  onClick={() => void handleAnalyzeDesign()}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          {designReply && (
            <div
              className="mt-4 space-y-4 rounded-xl border border-violet-500/20 bg-white p-4 text-xs dark:bg-[#050816]"
              data-testid="design-assistant-output"
            >
              <div>
                <p className="font-semibold text-violet-700 dark:text-violet-300">
                  Visual Impression (from uploaded image)
                </p>
                <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                  {designReply.overallImpression}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-cyan-700 dark:text-cyan-300">
                    Readability Check
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                    {designReply.readabilityIssues.map((item, idx) => (
                      <li key={idx}>· {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-violet-700 dark:text-violet-300">
                    Visual Hierarchy
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                    {designReply.hierarchyFeedback.map((item, idx) => (
                      <li key={idx}>· {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-amber-700 dark:text-amber-300">
                    Colour Contrast
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                    {designReply.contrastFeedback.map((item, idx) => (
                      <li key={idx}>· {item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">
                    Layout Suggestions
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                    {designReply.layoutSuggestions.map((item, idx) => (
                      <li key={idx}>· {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
