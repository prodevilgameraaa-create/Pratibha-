import React, { useState } from 'react';
import { BookCheck, CheckCircle2, Lock, RotateCcw, ShieldAlert } from 'lucide-react';
import { reviewOwnerCaseStudy } from '../../services/ownerClient.ts';
import type { OwnerDashboardData } from '../../types/pratibha.ts';

export function OwnerCaseStudyTab({
  ownerToken,
  dashboard,
  onDashboardChange,
  onError,
  onNotice,
}: {
  ownerToken: string;
  dashboard: OwnerDashboardData;
  onDashboardChange: (next: OwnerDashboardData) => void;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const handleReview = async (
    caseStudyId: string,
    decision: 'approve_public' | 'keep_private' | 'needs_revision',
  ) => {
    setBusy(true);
    try {
      const next = await reviewOwnerCaseStudy({
        ownerToken,
        caseStudyId,
        decision,
        note: noteMap[caseStudyId]?.trim() || undefined,
      });
      onDashboardChange(next);
      onNotice(`Case study decision saved (${decision.replace('_', ' ')}).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to review case study.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
          <BookCheck className="h-4 w-4 text-cyan-300" />
          <span>Honest Prooffolio Case Studies — Approval Queue</span>
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          All case studies stay strictly private by default. Public display requires both explicit creator consent and AI-verified evidence alignment.
        </p>
      </section>

      {dashboard.caseStudies.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
          No Prooffolio case studies submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {dashboard.caseStudies.map((cs) => {
            const canApprovePublic = cs.creatorPublicPermission && cs.aiSupportedByProject;
            return (
              <article
                key={cs.id}
                className="rounded-xl border border-white/10 bg-[#080C1F] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      {cs.projectTitle}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Creator: <strong className="text-slate-200">{cs.creatorLabel}</strong> · Mission:{' '}
                      {cs.missionTitle} ({cs.missionId})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                        cs.creatorPublicPermission
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {!cs.creatorPublicPermission && <Lock className="h-3 w-3" />}
                      {cs.creatorPublicPermission ? 'Creator Opted-In Public' : 'Private Only'}
                    </span>

                    <span
                      className={`rounded px-2 py-0.5 font-semibold uppercase ${
                        cs.ownerStatus === 'approved_public'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : cs.ownerStatus === 'needs_revision'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {cs.ownerStatus.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {/* AI Verification Summary */}
                <div className="mt-3 rounded-lg border border-white/10 bg-[#050816] p-3 text-xs">
                  <p className="font-semibold text-cyan-300">
                    AI Evidence Alignment: {cs.aiCompletenessStatus.toUpperCase()} ·{' '}
                    {cs.aiSupportedByProject ? 'Supported by project details' : 'Needs verification'}
                  </p>
                  <p className="mt-1 text-slate-300">{cs.aiFeedbackSummary}</p>
                </div>

                <div className="mt-4 grid gap-3 text-xs md:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-400">What they wanted to build</p>
                    <p className="mt-0.5 text-slate-200">{cs.wantedToBuild}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-400">What they actually created</p>
                    <p className="mt-0.5 text-slate-200">{cs.actuallyCreated}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-400">Problems faced &amp; How solved</p>
                    <p className="mt-0.5 text-slate-200">
                      {cs.problemsFaced} &rarr; {cs.howSolved}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-400">Supporting evidence</p>
                    <p className="mt-0.5 text-slate-200">{cs.supportingEvidence}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                  <input
                    type="text"
                    value={noteMap[cs.id] ?? ''}
                    onChange={(e) =>
                      setNoteMap((prev) => ({ ...prev, [cs.id]: e.target.value }))
                    }
                    placeholder="Optional owner review note for creator..."
                    className="min-h-[34px] min-w-[220px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white"
                  />

                  <button
                    type="button"
                    disabled={busy || !canApprovePublic}
                    title={
                      canApprovePublic
                        ? 'Approve for public display'
                        : 'Requires both creator opt-in permission and supported evidence'
                    }
                    onClick={() => void handleReview(cs.id, 'approve_public')}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-[#050816] hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Approve Public Display</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(cs.id, 'keep_private')}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Keep Private</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(cs.id, 'needs_revision')}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-400/40 px-3 py-1.5 text-xs text-amber-200 hover:bg-amber-500/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Request Revision</span>
                  </button>
                </div>

                {!cs.creatorPublicPermission && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      Public approval disabled because the creator kept this case study private.
                    </span>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
