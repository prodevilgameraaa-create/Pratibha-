import React, { useState } from 'react';
import { Briefcase, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { SERVICE_TEMPLATES } from '../../data/earningHubData.ts';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { requestServiceBuilder } from '../../services/aiClient.ts';
import type { ServicePackageDraft } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function ServiceBuilderTab() {
  const { state, updateEarningHub } = usePratibhaStore();
  const savedServices = state.earningHub?.services ?? [];

  const [selectedType, setSelectedType] = useState(SERVICE_TEMPLATES[0].serviceType);
  const template =
    SERVICE_TEMPLATES.find((t) => t.serviceType === selectedType) ?? SERVICE_TEMPLATES[0];

  const [userSkillSummary, setUserSkillSummary] = useState(
    'Completed beginner PRATIBHA practice posters and copy samples on mobile/laptop.',
  );
  const [targetAudienceHint, setTargetAudienceHint] = useState(template.targetAudience);

  const [title, setTitle] = useState(`${template.serviceType} Starter Package`);
  const [problemSolved, setProblemSolved] = useState(template.problemSolved);
  const [targetAudience, setTargetAudience] = useState(template.targetAudience);
  const [deliverable, setDeliverable] = useState(template.deliverable);
  const [includedText, setIncludedText] = useState(template.includedItems.join('\n'));
  const [excludedText, setExcludedText] = useState(template.excludedItems.join('\n'));
  const [deliveryTimeline, setDeliveryTimeline] = useState(template.deliveryTimeline);
  const [pricingFactors, setPricingFactors] = useState(template.pricingFactors);
  const [requiredToolsText, setRequiredToolsText] = useState(template.requiredTools.join(', '));
  const [portfolioAngle, setPortfolioAngle] = useState(
    'Link 2 relevant Preview-Ready Prooffolio deliverables demonstrating clarity.',
  );

  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const applyTemplate = (serviceType: string) => {
    setSelectedType(serviceType);
    const tpl = SERVICE_TEMPLATES.find((t) => t.serviceType === serviceType) ?? SERVICE_TEMPLATES[0];
    setTitle(`${tpl.serviceType} Starter Package`);
    setProblemSolved(tpl.problemSolved);
    setTargetAudience(tpl.targetAudience);
    setTargetAudienceHint(tpl.targetAudience);
    setDeliverable(tpl.deliverable);
    setIncludedText(tpl.includedItems.join('\n'));
    setExcludedText(tpl.excludedItems.join('\n'));
    setDeliveryTimeline(tpl.deliveryTimeline);
    setPricingFactors(tpl.pricingFactors);
    setRequiredToolsText(tpl.requiredTools.join(', '));
  };

  const handleAiPackage = async () => {
    setError(null);
    setAiLoading(true);
    try {
      const res = await requestServiceBuilder({
        serviceType: selectedType,
        userSkillSummary,
        targetAudienceHint,
      });
      setTitle(res.title);
      setProblemSolved(res.problemSolved);
      setTargetAudience(res.targetAudience);
      setDeliverable(res.deliverable);
      setIncludedText(res.includedItems.join('\n'));
      setExcludedText(res.excludedItems.join('\n'));
      setDeliveryTimeline(res.deliveryTimeline);
      setPricingFactors(res.pricingFactors);
      setRequiredToolsText(res.requiredTools.join(', '));
      setPortfolioAngle(res.portfolioAngle);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI service package.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    const pkg: ServicePackageDraft = {
      id: `srv-${Date.now()}`,
      serviceType: selectedType,
      title: title.trim() || `${selectedType} Package`,
      problemSolved: problemSolved.trim(),
      targetAudience: targetAudience.trim(),
      deliverable: deliverable.trim(),
      includedItems: includedText.split('\n').map((s) => s.trim()).filter(Boolean),
      excludedItems: excludedText.split('\n').map((s) => s.trim()).filter(Boolean),
      deliveryTimeline: deliveryTimeline.trim(),
      pricingFactors: pricingFactors.trim(),
      requiredTools: requiredToolsText.split(',').map((s) => s.trim()).filter(Boolean),
      portfolioAngle: portfolioAngle.trim(),
      createdAt: new Date().toISOString(),
    };
    updateEarningHub((prev) => ({
      ...prev,
      services: [pkg, ...prev.services],
    }));
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const removeService = (id: string) => {
    updateEarningHub((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Service Business Builder
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Turn your skills into clear, structured service offerings with explicit inclusions and exclusions.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {SERVICE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.serviceType}
              type="button"
              onClick={() => applyTemplate(tpl.serviceType)}
              className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedType === tpl.serviceType
                  ? 'bg-[#7C3AED] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-cyan-400/50 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300'
              }`}
            >
              {tpl.serviceType}
            </button>
          ))}
        </div>
      </Glass3DCard>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* AI Service Builder Helper */}
        <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              AI Service Packager
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Let Gemini structure your service title, boundaries, and portfolio proof angle honestly.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="srv-skill" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Your current skill summary
              </label>
              <textarea
                id="srv-skill"
                rows={3}
                value={userSkillSummary}
                onChange={(e) => setUserSkillSummary(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="srv-aud-hint" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Who do you want to serve?
              </label>
              <input
                id="srv-aud-hint"
                type="text"
                value={targetAudienceHint}
                onChange={(e) => setTargetAudienceHint(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            {error && <p className="text-xs text-rose-500">{error}</p>}

            <button
              type="button"
              onClick={handleAiPackage}
              disabled={aiLoading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{aiLoading ? 'Packaging Service...' : 'Draft with AI Service Builder'}</span>
            </button>
          </div>

          {/* Saved Services */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-white/10">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Briefcase className="h-3.5 w-3.5" />
              Saved Service Packages ({savedServices.length})
            </h4>
            {savedServices.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Save your structured service canvas to reuse it in Proposals and Growth Reviews.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {savedServices.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-[#050816]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white">{srv.title}</p>
                      <p className="mt-0.5 truncate text-slate-500 dark:text-slate-400">
                        {srv.serviceType} · {srv.deliveryTimeline}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeService(srv.id)}
                      aria-label={`Delete ${srv.title}`}
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Glass3DCard>

        {/* 9-Part Structured Canvas Form */}
        <form
          onSubmit={handleSaveService}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface lg:col-span-7"
        >
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Structured Service Scope Canvas
          </h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="srv-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Service Package Title
              </label>
              <input
                id="srv-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="srv-time" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Estimated Delivery Time
              </label>
              <input
                id="srv-time"
                type="text"
                value={deliveryTimeline}
                onChange={(e) => setDeliveryTimeline(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="srv-prob" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              What Problem It Solves
            </label>
            <textarea
              id="srv-prob"
              rows={2}
              value={problemSolved}
              onChange={(e) => setProblemSolved(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="srv-aud" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Who Needs It (Target Audience)
              </label>
              <input
                id="srv-aud"
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="srv-del" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Exact Final Deliverable
              </label>
              <input
                id="srv-del"
                type="text"
                value={deliverable}
                onChange={(e) => setDeliverable(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="srv-inc" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                What Is Included (one per line)
              </label>
              <textarea
                id="srv-inc"
                rows={3}
                value={includedText}
                onChange={(e) => setIncludedText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="srv-exc" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                What Is Excluded (one per line)
              </label>
              <textarea
                id="srv-exc"
                rows={3}
                value={excludedText}
                onChange={(e) => setExcludedText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="srv-price" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Pricing Considerations
              </label>
              <input
                id="srv-price"
                type="text"
                value={pricingFactors}
                onChange={(e) => setPricingFactors(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="srv-tools" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Required Tools (comma-separated)
              </label>
              <input
                id="srv-tools"
                type="text"
                value={requiredToolsText}
                onChange={(e) => setRequiredToolsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="srv-port" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Portfolio Sample Strategy
            </label>
            <input
              id="srv-port"
              type="text"
              value={portfolioAngle}
              onChange={(e) => setPortfolioAngle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2 text-sm font-semibold text-white hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Save Service Package</span>
            </button>
            {savedNotice && (
              <span className="text-xs font-semibold text-emerald-500">
                Service saved to your Earning Hub workspace.
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
