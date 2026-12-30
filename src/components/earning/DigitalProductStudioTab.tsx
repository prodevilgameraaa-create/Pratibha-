import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Circle, Loader2, Lock, Package, Sparkles } from 'lucide-react';
import { DIGITAL_PRODUCT_STEPS_10, DIGITAL_PRODUCT_TYPES } from '../../data/earningHubData.ts';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { requestDigitalProductMentor } from '../../services/aiClient.ts';
import type { DigitalProductPlan } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function DigitalProductStudioTab({ hasVerifiedPro }: { hasVerifiedPro: boolean }) {
  const { state, updateEarningHub } = usePratibhaStore();
  const plans = state.earningHub?.digitalProducts ?? [];
  const activePlan = plans[0] ?? null;

  const [productType, setProductType] = useState<string>(
    activePlan?.productType || DIGITAL_PRODUCT_TYPES[0],
  );
  const [title, setTitle] = useState(activePlan?.title || '');
  const [targetBuyer, setTargetBuyer] = useState(activePlan?.targetBuyer || '');
  const [problemSolved, setProblemSolved] = useState(activePlan?.problemSolved || '');
  const [completedSteps, setCompletedSteps] = useState<string[]>(
    activePlan?.completedStepIds ?? [],
  );
  const [draftOutline, setDraftOutline] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  const toggleStep = (stepId: string) => {
    setCompletedSteps((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId],
    );
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: DigitalProductPlan = {
      id: activePlan?.id ?? `dp-${Date.now()}`,
      productType,
      title: title.trim() || `${productType} Draft`,
      targetBuyer: targetBuyer.trim() || 'Students and beginners',
      problemSolved: problemSolved.trim(),
      completedStepIds: completedSteps,
      aiFeedback: activePlan?.aiFeedback,
      updatedAt: new Date().toISOString(),
    };
    updateEarningHub((prev) => ({
      ...prev,
      digitalProducts: [updated, ...prev.digitalProducts.filter((p) => p.id !== updated.id)],
    }));
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2500);
  };

  const handleRunMentor = async () => {
    if (!hasVerifiedPro) return;
    setError(null);
    setLoading(true);
    try {
      const feedback = await requestDigitalProductMentor({
        productType,
        title: title.trim() || `${productType} Concept`,
        targetBuyer: targetBuyer.trim() || 'Students and beginners',
        problemSolved: problemSolved.trim() || 'Organizing notes and study workflow',
        draftOutline: draftOutline.trim() || problemSolved.trim(),
      });
      const updated: DigitalProductPlan = {
        id: activePlan?.id ?? `dp-${Date.now()}`,
        productType,
        title: title.trim() || `${productType} Concept`,
        targetBuyer: targetBuyer.trim() || 'Students and beginners',
        problemSolved: problemSolved.trim(),
        completedStepIds: completedSteps,
        aiFeedback: feedback,
        updatedAt: new Date().toISOString(),
      };
      updateEarningHub((prev) => ({
        ...prev,
        digitalProducts: [updated, ...prev.digitalProducts.filter((p) => p.id !== updated.id)],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Digital Product Mentor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Glass3DCard accent="amber" interactiveTilt={false} className="p-4">
        <div className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p>
            <strong>Originality &amp; Policy Rule:</strong> Only build digital products created from scratch
            using original text, layouts, and commercially safe assets. Never resell copied templates or
            promise passive income.
          </p>
        </div>
      </Glass3DCard>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 9 Product Types + Plan Form */}
        <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Digital Product Studio
            </h2>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {DIGITAL_PRODUCT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setProductType(type)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  productType === type
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400/50 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <form onSubmit={handleSavePlan} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="dp-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Product Title ({productType})
              </label>
              <input
                id="dp-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Exam Week Revision & Pomodoro Planner"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="dp-buyer" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Buyer
              </label>
              <input
                id="dp-buyer"
                type="text"
                value={targetBuyer}
                onChange={(e) => setTargetBuyer(e.target.value)}
                placeholder="e.g. Class 11–12 and college students studying on tablets/phones"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="dp-prob" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Problem Solved
              </label>
              <textarea
                id="dp-prob"
                rows={2}
                value={problemSolved}
                onChange={(e) => setProblemSolved(e.target.value)}
                placeholder="e.g. Students waste hours figuring out which chapters still need revision before tests."
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
              >
                Save Product Plan ({completedSteps.length}/10 steps done)
              </button>
              {savedFlag && (
                <span className="text-xs font-semibold text-emerald-500">Product plan saved.</span>
              )}
            </div>
          </form>

          {/* Pro AI Digital Product Mentor */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-white/10">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-violet-500 dark:text-cyan-300" />
                AI Digital Product Mentor
              </h3>
              <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                PRATIBHA PRO
              </span>
            </div>

            {!hasVerifiedPro ? (
              <div className="mt-3 rounded-xl border border-violet-500/25 bg-violet-500/10 p-4 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Lock className="h-3.5 w-3.5 text-violet-500" />
                  Unlock AI Originality &amp; Publishing Critique with PRATIBHA PRO (₹299/mo)
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  The 10-step creation guide on the right remains completely free. Upgrade only if you want personalized AI product reviews.
                </p>
                <Link
                  to="/pro"
                  className="mt-3 inline-flex rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  View Pro Plan
                </Link>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <textarea
                  rows={3}
                  value={draftOutline}
                  onChange={(e) => setDraftOutline(e.target.value)}
                  placeholder="Paste your outline, sections, fonts/assets planned, and ask for originality + quality critique..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
                {error && <p className="text-xs text-rose-500">{error}</p>}
                <button
                  type="button"
                  onClick={handleRunMentor}
                  disabled={loading}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  <span>{loading ? 'Reviewing Originality...' : 'Run AI Product Review'}</span>
                </button>
              </div>
            )}

            {activePlan?.aiFeedback && (
              <div className="mt-4 space-y-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.07] p-4 text-xs">
                <p className="font-semibold text-slate-900 dark:text-cyan-200">
                  Originality &amp; Quality Assessment:
                </p>
                <p className="text-slate-700 dark:text-slate-200">
                  {activePlan.aiFeedback.originalityAssessment}
                </p>
                <ul className="list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                  {activePlan.aiFeedback.improvementChecklist.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
                <p className="font-medium text-violet-700 dark:text-violet-300">
                  Next step: {activePlan.aiFeedback.nextStep}
                </p>
              </div>
            )}
          </div>
        </Glass3DCard>

        {/* 10-Step Creation Guide Checklist */}
        <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-6">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            10-Step Digital Product Creation Checklist (Free Guide)
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Check off each milestone as you build cleanly and verify mobile readability.
          </p>

          <div className="mt-4 space-y-2.5">
            {DIGITAL_PRODUCT_STEPS_10.map((step) => {
              const done = completedSteps.includes(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                    done
                      ? 'border-emerald-500/35 bg-emerald-500/[0.07] dark:bg-emerald-500/10'
                      : 'border-slate-200 bg-slate-50/70 hover:border-cyan-400/40 dark:border-white/10 dark:bg-[#050816]'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-400" />
                    )}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{step.title}</p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{step.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </Glass3DCard>
      </div>
    </div>
  );
}
