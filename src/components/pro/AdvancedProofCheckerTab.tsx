import React, { useState } from 'react';
import { FileCheck2, Image as ImageIcon, Loader2, Sparkles } from 'lucide-react';
import { NeuralCoreIndicator } from '../ui/NeuralCoreIndicator.tsx';
import { requestAdvancedProofCheck } from '../../services/aiClient.ts';
import type { AdvancedProofFeedback } from '../../types/pratibha.ts';
import { optimizeSubmissionImage } from '../../utils/imageOptimizer.ts';

export function AdvancedProofCheckerTab() {
  const [projectTitle, setProjectTitle] = useState('');
  const [projectBrief, setProjectBrief] = useState('');
  const [submissionType, setSubmissionType] = useState<'text' | 'image'>('text');
  const [textContent, setTextContent] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageName, setImageName] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastCheckMs, setLastCheckMs] = useState<number | null>(null);
  const [result, setResult] = useState<AdvancedProofFeedback | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    setErrorMsg(null);
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const optimized = await optimizeSubmissionImage(file);
      setImageDataUrl(optimized.dataUrl);
      setImageName(file.name);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Please upload a valid PNG, JPG, or WebP image.',
      );
    } finally {
      inputEl.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);

    if (submissionType === 'image' && !imageDataUrl) {
      setErrorMsg('Please upload a design or screenshot image first.');
      return;
    }
    if (submissionType === 'text' && textContent.trim().length < 20) {
      setErrorMsg('Please enter at least 20 characters of real work for Advanced Proof Checker analysis.');
      return;
    }

    const startedAt = performance.now();
    setLoading(true);
    try {
      const feedback = await requestAdvancedProofCheck({
        projectTitle,
        projectBrief,
        submissionType,
        textContent,
        imageDataUrl: submissionType === 'image' ? imageDataUrl : undefined,
      });
      setLastCheckMs(Math.round(performance.now() - startedAt));
      setResult(feedback);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to complete Advanced Proof Check right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Advanced Proof Checker
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pro 6-axis critique across Quality, Accuracy, Design, Creativity, Completeness, and specific Improvements Needed.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <NeuralCoreIndicator
              label={loading ? 'Running 6-Axis Critique...' : '6-Axis Engine Ready'}
              active={loading}
            />
            <FileCheck2 className="h-5 w-5 text-cyan-400" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="apc-title"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Project Title
              </label>
              <input
                id="apc-title"
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="e.g., Local Library Reading Club Poster"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="apc-brief"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Goal / Acceptance Brief
              </label>
              <input
                id="apc-brief"
                type="text"
                value={projectBrief}
                onChange={(e) => setProjectBrief(e.target.value)}
                placeholder="e.g., Clear timings, readable contrast, friendly call-to-action"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubmissionType('text')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold ${
                submissionType === 'text'
                  ? 'bg-[#7C3AED] text-white'
                  : 'border border-slate-300 text-slate-600 dark:border-white/15 dark:text-slate-300'
              }`}
            >
              Written / Code Deliverable
            </button>
            <button
              type="button"
              onClick={() => setSubmissionType('image')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
                submissionType === 'image'
                  ? 'bg-[#7C3AED] text-white'
                  : 'border border-slate-300 text-slate-600 dark:border-white/15 dark:text-slate-300'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Design / Screenshot Image</span>
            </button>
          </div>

          {submissionType === 'image' && (
            <div className="space-y-3 rounded-xl border border-dashed border-slate-300 p-4 dark:border-white/20">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="block w-full text-xs text-slate-600 dark:text-slate-300"
              />
              {imageDataUrl && (
                <img
                  src={imageDataUrl}
                  alt={imageName || 'Uploaded design deliverable'}
                  className="max-h-48 rounded-lg border border-white/10 object-contain"
                />
              )}
              {imageName && (
                <p className="text-xs text-cyan-600 dark:text-cyan-300">
                  Attached: {imageName}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="apc-work"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {submissionType === 'image'
                ? 'Optional context note about your design'
                : 'Your deliverable text, copy, or code'}
            </label>
            <textarea
              id="apc-work"
              rows={5}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder={
                submissionType === 'image'
                  ? 'Explain your target audience or layout choices...'
                  : 'Paste your article, HTML/CSS snippet, or project deliverable here...'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-rose-500 dark:text-rose-300">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{loading ? 'Running 6-Axis Critique...' : 'Run Advanced Proof Check'}</span>
          </button>
        </form>
      </section>

      {result && (
        <section className="space-y-4 rounded-2xl border border-violet-500/35 bg-[#080C1F] p-6 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h3 className="font-display text-lg font-bold">
              Advanced 6-Axis Feedback
              {lastCheckMs !== null ? (
                <span className="ml-2 text-xs font-normal text-slate-400">
                  · {(lastCheckMs / 1000).toFixed(1)}s
                </span>
              ) : null}
            </h3>
            <span className="text-sm font-semibold text-cyan-300">Verdict: {result.verdict}</span>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{result.overallSummary}</p>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'Quality', body: result.qualityReview },
              { label: 'Accuracy', body: result.accuracyReview },
              { label: 'Design', body: result.designReview },
              { label: 'Creativity', body: result.creativityReview },
              { label: 'Completeness', body: result.completenessReview },
            ].map((axis) => (
              <div key={axis.label} className="rounded-xl border border-white/10 bg-[#050816] p-4">
                <p className="text-xs font-semibold text-cyan-300">{axis.label}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{axis.body}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
              <p className="text-xs font-semibold text-amber-300">Improvements Needed</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {result.improvementsNeeded.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
              <p className="text-xs font-semibold text-emerald-300">Recommended Next Steps</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {result.nextSteps.map((step) => (
                  <li key={step}>· {step}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
