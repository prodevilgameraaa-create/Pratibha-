import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FolderCheck,
  Info,
  Loader2,
  Lock,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { ModalPortal } from '../components/ui/ModalPortal.tsx';
import { Glass3DCard } from '../components/ui/Glass3DCard.tsx';
import { MagneticButton } from '../components/ui/MagneticButton.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { useSubscription } from '../hooks/useSubscription.tsx';
import { sanitizePublicPortfolioShowcase } from '../lib/earningRules.ts';
import { requestPortfolioAssistant } from '../services/aiClient.ts';
import { getAsset } from '../services/indexedDb.ts';
import type { PortfolioAssistantResponse, PortfolioProject } from '../types/pratibha.ts';

function ProjectAssetPreview({ project }: { project: PortfolioProject }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (project.submissionType === 'image' && project.assetId) {
      getAsset(project.assetId).then((asset) => {
        if (!cancelled) setImageUrl(asset?.dataUrl ?? null);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [project.assetId, project.submissionType]);

  if (project.submissionType === 'image') {
    if (imageUrl) {
      return (
        <div className="h-44 w-full overflow-hidden rounded-xl border border-slate-200 bg-[#050816] dark:border-white/10">
          <img
            src={imageUrl}
            alt={project.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain"
          />
        </div>
      );
    }
    return (
      <div className="flex h-44 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-xs text-slate-500 dark:border-white/10 dark:bg-[#050816] dark:text-slate-400">
        Image preview stored locally
      </div>
    );
  }

  return (
    <div className="h-44 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300">
      {project.textContent || project.projectDescription}
    </div>
  );
}

export default function ProoffolioPage() {
  const {
    state,
    toggleProjectVisibility,
    updatePortfolioDescription,
    removePortfolioProject,
  } = usePratibhaStore();
  const { subscription } = useSubscription();
  const hasVerifiedPro =
    subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  const [previewMode, setPreviewMode] = useState<'owner' | 'portfolio-preview'>('owner');
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);
  const [editingDescId, setEditingDescId] = useState<string | null>(null);
  const [editingDescText, setEditingDescText] = useState('');
  const [copiedShowcase, setCopiedShowcase] = useState(false);

  // Pro Portfolio Assistant state
  const [targetRoleHint, setTargetRoleHint] = useState('Canva Designer & Content Writer');
  const [assistantResult, setAssistantResult] = useState<PortfolioAssistantResponse | null>(null);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  const visibleProjects =
    previewMode === 'portfolio-preview'
      ? state.portfolioProjects.filter((p) => p.visibility === 'preview-ready')
      : state.portfolioProjects;

  const safeShowcase = useMemo(
    () => sanitizePublicPortfolioShowcase(state.portfolioProjects),
    [state.portfolioProjects],
  );

  const formatShowcaseMarkdown = () => {
    const lines = [
      `# Verified PRATIBHA Prooffolio Showcase`,
      `Creator: ${state.user?.displayName || 'PRATIBHA Creator'}`,
      `Note: Includes only completed projects explicitly marked Preview-Ready. Personal contact info is excluded.`,
      '',
    ];
    for (const item of safeShowcase) {
      lines.push(`## ${item.title} (${item.skillTitle})`);
      lines.push(item.description);
      lines.push(`Verified summary: ${item.aiSummary}`);
      lines.push('');
    }
    return lines.join('\n');
  };

  const handleCopyShowcase = async () => {
    if (safeShowcase.length === 0) return;
    await navigator.clipboard.writeText(formatShowcaseMarkdown());
    setCopiedShowcase(true);
    window.setTimeout(() => setCopiedShowcase(false), 2000);
  };

  const handleDownloadShowcase = () => {
    if (safeShowcase.length === 0) return;
    const blob = new Blob([formatShowcaseMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pratibha-prooffolio-showcase.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunPortfolioAssistant = async () => {
    if (!hasVerifiedPro || state.portfolioProjects.length === 0) return;
    setAssistantError(null);
    setAssistantLoading(true);
    try {
      const res = await requestPortfolioAssistant({
        targetRoleHint,
        projects: state.portfolioProjects.slice(0, 6).map((p) => ({
          id: p.id,
          title: p.title,
          skillTitle: p.skillTitle,
          projectDescription: p.projectDescription,
        })),
      });
      setAssistantResult(res);
    } catch (err) {
      setAssistantError(err instanceof Error ? err.message : 'Unable to run Portfolio Assistant.');
    } finally {
      setAssistantLoading(false);
    }
  };

  return (
    <AppShell
      title="Prooffolio"
      subtitle="Verified work automatically organized from missions that earned a Ready verdict."
    >
      {/* Privacy & Local Storage Notice */}
      <Glass3DCard accent="cyan" interactiveTilt={false} className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-cyan-900 dark:text-cyan-100">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
            <div>
              <p className="font-semibold">Privacy-Protected Prooffolio Controls</p>
              <p className="mt-1 opacity-90">
                Each project stays Private until you mark it Preview-Ready. Any exported showcase
                excludes phone numbers, email addresses, and unpublished drafts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/earning-hub?tab=opportunities"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 px-3 py-1.5 font-semibold hover:bg-cyan-500/15"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Match Opportunities</span>
            </Link>
            <Link
              to="/earning-hub?tab=proposals"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 font-semibold text-white hover:brightness-110"
            >
              <span>Use in Proposal Builder</span>
            </Link>
          </div>
        </div>
      </Glass3DCard>

      {/* Mode Switcher + Safe Showcase Export */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#0B1024]">
          <button
            type="button"
            onClick={() => setPreviewMode('owner')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              previewMode === 'owner'
                ? 'bg-[#7C3AED] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Manage Projects ({state.portfolioProjects.length})
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('portfolio-preview')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              previewMode === 'portfolio-preview'
                ? 'bg-[#7C3AED] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Client Preview ({safeShowcase.length})
          </button>
        </div>

        {safeShowcase.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyShowcase}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
            >
              {copiedShowcase ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedShowcase ? 'Copied Showcase' : 'Copy Safe Showcase'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadShowcase}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-800 hover:bg-cyan-500/20 dark:text-cyan-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Showcase .md</span>
            </button>
          </div>
        )}
      </div>

      {visibleProjects.length === 0 ? (
        <Glass3DCard
          accent="violet"
          className="p-10 text-center"
          data-testid="prooffolio-empty-state"
        >
          <FolderCheck className="mx-auto h-8 w-8 text-cyan-400" />
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
            {previewMode === 'portfolio-preview'
              ? 'No Preview-Ready Projects Selected'
              : 'Your Prooffolio Is Ready for First Proof'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {previewMode === 'portfolio-preview'
              ? 'Switch back to Manage Projects and mark one or more verified deliverables as Preview-Ready.'
              : 'Complete any mission and pass the AI Proof Checker with a Ready verdict to automatically add your work here.'}
          </p>
          <div className="mt-6">
            <MagneticButton
              to="/missions"
              className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white"
            >
              <span>Go to Missions</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
          </div>
        </Glass3DCard>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            {visibleProjects.map((project) => (
              <Glass3DCard
                key={project.id}
                data-testid={`portfolio-card-${project.missionId}`}
                accent={project.visibility === 'preview-ready' ? 'cyan' : 'violet'}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <ProjectAssetPreview project={project} />

                  <div className="mt-4 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {project.skillTitle} · {new Date(project.completionDate).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                      {project.visibility === 'preview-ready' ? (
                        <>
                          <Eye className="h-3.5 w-3.5 text-cyan-400" />
                          Preview-Ready
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5 text-slate-400" />
                          Private
                        </>
                      )}
                    </span>
                  </div>

                  <h2 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {project.title}
                  </h2>

                  {editingDescId === project.id ? (
                    <div className="mt-2 space-y-2">
                      <textarea
                        rows={3}
                        value={editingDescText}
                        onChange={(e) => setEditingDescText(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updatePortfolioDescription(project.id, editingDescText);
                            setEditingDescId(null);
                          }}
                          className="rounded-lg bg-[#7C3AED] px-3 py-1 text-xs font-semibold text-white"
                        >
                          Save Summary
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDescId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-xs text-slate-600 dark:border-white/15 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                      {project.projectDescription}
                    </p>
                  )}

                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300">
                    <span className="font-semibold text-slate-800 dark:text-white">
                      AI Proof Summary:{' '}
                    </span>
                    {project.aiFeedbackSummary}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setSelectedProject(project)}
                    className="min-h-[38px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                  >
                    Open Preview
                  </button>

                  {previewMode === 'owner' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDescId(project.id);
                          setEditingDescText(project.projectDescription);
                        }}
                        aria-label={`Edit description for ${project.title}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleProjectVisibility(project.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                      >
                        {project.visibility === 'preview-ready' ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Unpublish to Private</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Mark Preview-Ready</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => removePortfolioProject(project.id)}
                        aria-label={`Remove ${project.title} from Prooffolio`}
                        className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </Glass3DCard>
            ))}
          </div>

          {/* Pro AI Portfolio Showcase Assistant */}
          <Glass3DCard accent="violet" interactiveTilt={false} className="mt-6 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-cyan-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Advanced Portfolio Showcase Assistant
                </h2>
              </div>
              <span className="rounded-md bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                PRATIBHA PRO
              </span>
            </div>

            {!hasVerifiedPro ? (
              <div className="mt-3 rounded-xl border border-violet-500/25 bg-violet-500/10 p-4 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Lock className="h-3.5 w-3.5 text-violet-500" />
                  Polish client-ready role descriptions with PRATIBHA PRO (₹299/mo)
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Your local Prooffolio management, visibility controls, and safe Markdown showcase export remain permanently free.
                </p>
                <Link
                  to="/pro"
                  className="mt-3 inline-flex rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white"
                >
                  Upgrade to PRATIBHA PRO
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-[220px] flex-1">
                    <label htmlFor="pf-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Target Role / Service Focus
                    </label>
                    <input
                      id="pf-role"
                      type="text"
                      value={targetRoleHint}
                      onChange={(e) => setTargetRoleHint(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleRunPortfolioAssistant}
                    disabled={assistantLoading}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                  >
                    {assistantLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    <span>{assistantLoading ? 'Polishing...' : 'Generate Client-Ready Copy'}</span>
                  </button>
                </div>
                {assistantError && <p className="text-xs text-rose-500">{assistantError}</p>}

                {assistantResult && (
                  <div className="mt-4 space-y-3 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-4 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-cyan-200">
                      Role Positioning: {assistantResult.rolePositioning}
                    </p>
                    <div className="space-y-2">
                      {assistantResult.polishedDescriptions.map((item) => (
                        <div
                          key={item.projectId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white/80 p-3 dark:border-white/10 dark:bg-[#050816]"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-900 dark:text-white">{item.title}</p>
                            <p className="mt-0.5 text-slate-700 dark:text-slate-300">{item.clientReadySummary}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => updatePortfolioDescription(item.projectId, item.clientReadySummary)}
                            className="shrink-0 rounded-lg border border-cyan-500/40 px-2.5 py-1 font-semibold text-cyan-700 hover:bg-cyan-500/15 dark:text-cyan-300"
                          >
                            Apply
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </Glass3DCard>
        </>
      )}

      {/* Full Preview Modal */}
      {selectedProject && (
        <ModalPortal
          ariaLabel={`Preview ${selectedProject.title}`}
          onClose={() => setSelectedProject(null)}
        >
          <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0B1024] text-white glass-3d-dark sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 p-5 sm:p-6">
              <div>
                <p className="text-xs text-cyan-300">{selectedProject.skillTitle}</p>
                <h3 className="mt-0.5 font-display text-xl font-bold">{selectedProject.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6">
            <div>
              <ProjectAssetPreview project={selectedProject} />
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-200">
              {selectedProject.projectDescription}
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-[#050816] p-4 text-xs text-slate-300">
              <p className="font-semibold text-white">Verified AI Feedback Summary</p>
              <p className="mt-1">{selectedProject.aiFeedbackSummary}</p>
            </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </AppShell>
  );
}
