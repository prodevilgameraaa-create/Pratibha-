import React, { useState } from 'react';
import { Check, Copy, Download, FileText, Loader2, Sparkles } from 'lucide-react';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { requestProposalBuilder } from '../../services/aiClient.ts';
import type { ProposalDocument } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function ProposalBuilderTab() {
  const { state, updateEarningHub } = usePratibhaStore();
  const savedProposals = state.earningHub?.proposals ?? [];
  const portfolioProjects = state.portfolioProjects;

  const [projectTitle, setProjectTitle] = useState('');
  const [clientType, setClientType] = useState('Local Coaching Centre / Bakery');
  const [requirementsSummary, setRequirementsSummary] = useState('');
  const [deliverablesText, setDeliverablesText] = useState(
    'Primary clean design/copy asset\nMobile-ready export\n2 rounds of scope-aligned revisions',
  );
  const [timelineText, setTimelineText] = useState('5 working days');
  const [quotedPriceInr, setQuotedPriceInr] = useState<number>(1500);
  const [selectedPortfolioIds, setSelectedPortfolioIds] = useState<string[]>(() =>
    portfolioProjects.slice(0, 2).map((p) => p.id),
  );

  const [activeProposal, setActiveProposal] = useState<ProposalDocument | null>(
    savedProposals[0] ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const togglePortfolioItem = (id: string) => {
    setSelectedPortfolioIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleBuildProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const deliverablesList = deliverablesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const selectedPortfolioSummaries = portfolioProjects
        .filter((p) => selectedPortfolioIds.includes(p.id))
        .map((p) => `${p.title} (${p.skillTitle}): ${p.projectDescription}`);

      const sections = await requestProposalBuilder({
        projectTitle,
        clientType,
        requirementsSummary,
        deliverablesList,
        timelineText,
        quotedPriceInr,
        selectedPortfolioSummaries,
      });

      const doc: ProposalDocument = {
        id: `prop-${Date.now()}`,
        projectTitle: projectTitle.trim(),
        clientType: clientType.trim(),
        requirementsSummary: requirementsSummary.trim(),
        deliverablesList,
        timelineText: timelineText.trim(),
        quotedPriceInr: Math.max(0, Math.round(quotedPriceInr)),
        selectedPortfolioIds,
        sections,
        createdAt: new Date().toISOString(),
      };
      setActiveProposal(doc);
      updateEarningHub((prev) => ({
        ...prev,
        proposals: [doc, ...prev.proposals.slice(0, 9)],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate proposal.');
    } finally {
      setLoading(false);
    }
  };

  const formatProposalMarkdown = (doc: ProposalDocument): string => {
    const s = doc.sections;
    return [
      `# Project Proposal: ${doc.projectTitle}`,
      `Prepared for: ${doc.clientType}`,
      '',
      '## 1. Project Overview',
      s.overview,
      '',
      '## 2. Understanding of Requirements',
      s.understandingRequirements,
      '',
      '## 3. Proposed Solution',
      s.proposedSolution,
      '',
      '## 4. Deliverables',
      ...s.deliverables.map((d) => `- ${d}`),
      '',
      '## 5. Timeline & Milestones',
      ...s.timelineMilestones.map((m) => `- ${m}`),
      '',
      '## 6. Pricing Summary',
      s.pricingBreakdown,
      '',
      '## 7. Relevant Verified Portfolio Proof',
      ...s.portfolioProof.map((p) => `- ${p}`),
      '',
      '## 8. Next Steps',
      s.nextSteps,
    ].join('\n');
  };

  const handleCopy = async () => {
    if (!activeProposal) return;
    await navigator.clipboard.writeText(formatProposalMarkdown(activeProposal));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadMd = () => {
    if (!activeProposal) return;
    const blob = new Blob([formatProposalMarkdown(activeProposal)], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProposal.projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-proposal.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-5">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-cyan-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Proposal Builder
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Turn your scope, pricing, and real Prooffolio samples into an 8-section client proposal.
        </p>

        <form onSubmit={handleBuildProposal} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="prop-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Project Title
            </label>
            <input
              id="prop-title"
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g. Weekend Science Camp Poster & Registration Copy"
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prop-client" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Client Type
              </label>
              <input
                id="prop-client"
                type="text"
                value={clientType}
                onChange={(e) => setClientType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="prop-price" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Estimated Price (₹)
              </label>
              <input
                id="prop-price"
                type="number"
                min={0}
                value={quotedPriceInr}
                onChange={(e) => setQuotedPriceInr(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prop-req" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Client Requirements Summary
            </label>
            <textarea
              id="prop-req"
              rows={3}
              value={requirementsSummary}
              onChange={(e) => setRequirementsSummary(e.target.value)}
              placeholder="Summarize what the client wants to communicate, audience, and constraints..."
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="prop-del" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Deliverables (one per line)
            </label>
            <textarea
              id="prop-del"
              rows={3}
              value={deliverablesText}
              onChange={(e) => setDeliverablesText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="prop-time" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Timeline
            </label>
            <input
              id="prop-time"
              type="text"
              value={timelineText}
              onChange={(e) => setTimelineText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <p className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Attach Real Verified Prooffolio Samples ({portfolioProjects.length} available)
            </p>
            {portfolioProjects.length === 0 ? (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Complete missions to attach verified projects here automatically.
              </p>
            ) : (
              <div className="mt-1.5 max-h-32 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-white/10">
                {portfolioProjects.map((proj) => (
                  <label key={proj.id} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={selectedPortfolioIds.includes(proj.id)}
                      onChange={() => togglePortfolioItem(proj.id)}
                      className="rounded border-slate-300"
                    />
                    <span className="truncate">{proj.title}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs text-rose-500">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{loading ? 'Structuring Proposal...' : 'Build Proposal'}</span>
          </button>
        </form>
      </Glass3DCard>

      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-white/10">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Structured Proposal Preview
          </h3>
          {activeProposal && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadMd}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1 text-xs font-semibold text-white hover:brightness-110"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export .md</span>
              </button>
            </div>
          )}
        </div>

        {!activeProposal ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
            <FileText className="mx-auto h-7 w-7 text-cyan-400" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
              No proposal drafted yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Enter your project brief and timeline to create an honest, well-structured proposal.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            <div>
              <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activeProposal.projectTitle}
              </h4>
              <p className="text-slate-500 dark:text-slate-400">For: {activeProposal.clientType}</p>
            </div>

            <div>
              <p className="font-semibold text-violet-700 dark:text-cyan-300">1. Overview</p>
              <p className="mt-1">{activeProposal.sections.overview}</p>
            </div>

            <div>
              <p className="font-semibold text-violet-700 dark:text-cyan-300">2. Understanding Requirements</p>
              <p className="mt-1">{activeProposal.sections.understandingRequirements}</p>
            </div>

            <div>
              <p className="font-semibold text-violet-700 dark:text-cyan-300">3. Proposed Solution</p>
              <p className="mt-1">{activeProposal.sections.proposedSolution}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#050816]">
                <p className="font-semibold text-slate-900 dark:text-white">4. Deliverables</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {activeProposal.sections.deliverables.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#050816]">
                <p className="font-semibold text-slate-900 dark:text-white">5. Timeline Milestones</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {activeProposal.sections.timelineMilestones.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <p className="font-semibold text-violet-700 dark:text-cyan-300">6. Pricing Summary</p>
              <p className="mt-1">{activeProposal.sections.pricingBreakdown}</p>
            </div>

            <div>
              <p className="font-semibold text-violet-700 dark:text-cyan-300">7. Relevant Portfolio Proof</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {activeProposal.sections.portfolioProof.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3">
              <p className="font-semibold text-cyan-900 dark:text-cyan-200">8. Next Steps</p>
              <p className="mt-1">{activeProposal.sections.nextSteps}</p>
            </div>
          </div>
        )}
      </Glass3DCard>
    </div>
  );
}
