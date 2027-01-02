import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  Eye,
  FileWarning,
  Flag,
  FolderPlus,
  History,
  RefreshCw,
  ShieldAlert,
  ShieldBan,
  Star,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { FILE_SCAN_LABELS } from '../../lib/directMarketplaceRules.ts';
import {
  REPORT_REASON_LABELS,
  REVIEW_STATUS_LABELS,
  formatMarketplacePrice,
} from '../../lib/marketplaceRules.ts';
import {
  fetchOwnerMarketplaceOverview,
  inspectOwnerReportedConversation,
  moderateOwnerMarketplaceListing,
  reviewOwnerMarketplaceReport,
  updateOwnerFileQuarantine,
  updateOwnerMarketplaceCreator,
  upsertOwnerMarketplaceCategory,
  warnOwnerMarketplaceUser,
} from '../../services/marketplaceClient.ts';
import type {
  MarketplaceConversationDetail,
  MarketplaceReportStatus,
  OwnerMarketplaceOverview,
} from '../../types/marketplace.ts';

type SubTab =
  | 'listings'
  | 'reports'
  | 'files'
  | 'conversations'
  | 'creators'
  | 'categories'
  | 'audit';

export function OwnerMarketplaceTab({ ownerToken }: { ownerToken: string }) {
  const [subTab, setSubTab] = useState<SubTab>('listings');
  const [overview, setOverview] = useState<OwnerMarketplaceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [warnDraftByUserId, setWarnDraftByUserId] = useState<Record<string, string>>({});

  // Reported conversation read-only inspection modal (audit-logged)
  const [inspected, setInspected] = useState<MarketplaceConversationDetail | null>(null);

  // Category creation
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState('11');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOwnerMarketplaceOverview(ownerToken);
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load marketplace overview.');
    } finally {
      setLoading(false);
    }
  }, [ownerToken]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!inspected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspected]);

  const handleModerate = async (
    listingId: string,
    action: 'approve' | 'reject' | 'suspend' | 'restore' | 'feature' | 'unfeature' | 'remove',
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await moderateOwnerMarketplaceListing({
        ownerToken,
        listingId,
        action,
        note: noteById[listingId] || '',
      });
      setNotice(`Listing action "${action}" applied.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewReport = async (reportId: string, status: MarketplaceReportStatus) => {
    setBusy(true);
    setError(null);
    try {
      await reviewOwnerMarketplaceReport({
        ownerToken,
        reportId,
        status,
        resolutionNote: noteById[reportId] || '',
      });
      setNotice(`Report marked ${status}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report.');
    } finally {
      setBusy(false);
    }
  };

  const handleInspectConversation = async (conversationId: string) => {
    setBusy(true);
    setError(null);
    try {
      const detail = await inspectOwnerReportedConversation({ ownerToken, conversationId });
      setInspected(detail);
      setNotice('Inspection access recorded in the moderation audit log.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect conversation.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleQuarantine = async (fileId: string, quarantined: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await updateOwnerFileQuarantine({
        ownerToken,
        fileId,
        quarantined,
        note: noteById[fileId] || '',
      });
      setNotice(quarantined ? 'File moved to quarantine.' : 'File released from quarantine.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update quarantine status.');
    } finally {
      setBusy(false);
    }
  };

  const handleWarnUser = async (userId: string) => {
    const reason = (warnDraftByUserId[userId] || '').trim();
    if (reason.length < 5) {
      setError('Enter a warning reason of at least 5 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await warnOwnerMarketplaceUser({ ownerToken, userId, reason });
      setWarnDraftByUserId((prev) => ({ ...prev, [userId]: '' }));
      setNotice('Account warning issued and logged.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue warning.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatorUpdate = async (
    creatorUserId: string,
    patch: {
      isVerified?: boolean;
      sellerStatus?: 'active' | 'suspended';
      guardianVerified?: boolean;
    },
  ) => {
    setBusy(true);
    setError(null);
    try {
      await updateOwnerMarketplaceCreator({ ownerToken, creatorUserId, ...patch });
      setNotice('Creator status updated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update creator.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await upsertOwnerMarketplaceCategory({
        ownerToken,
        name: catName,
        description: catDesc,
        displayOrder: Number(catOrder),
      });
      setCatName('');
      setCatDesc('');
      setNotice('Category added.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
            <Store className="h-5 w-5 text-cyan-300" />
            <span>PRATIBHA Shop Moderation</span>
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Moderate listings, multi-target reports, suspicious files, reported conversations,
            warnings, and audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:bg-white/10"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Real Marketplace Metrics (Zero Fabricated GMV / Payment Processing) */}
      {overview && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
            <p className="text-[11px] text-slate-400">Pending Review</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-amber-300">
              {overview.analytics.pendingReviewCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
            <p className="text-[11px] text-slate-400">Approved Listings</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-white">
              {overview.analytics.approvedCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
            <p className="text-[11px] text-slate-400">Open Reports</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-rose-300">
              {overview.analytics.openReportsCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
            <p className="text-[11px] text-slate-400">Quarantined Files</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-rose-200">
              {overview.analytics.quarantinedFilesCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
            <p className="text-[11px] text-slate-400">Active Chats</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-white">
              {overview.analytics.activeConversationsCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
            <p className="text-[11px] text-slate-400">Deliveries (Acc/All)</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-cyan-300">
              {overview.analytics.acceptedDeliveriesCount} / {overview.analytics.totalDeliveriesCount}
            </p>
          </div>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ['listings', `Listings (${overview?.analytics.totalListings ?? 0})`],
            ['reports', `Reports (${overview?.analytics.openReportsCount ?? 0})`],
            ['files', `Suspicious Files (${overview?.suspiciousFiles.length ?? 0})`],
            ['conversations', `Reported Chats (${overview?.reportedConversations.length ?? 0})`],
            ['creators', `Creators (${overview?.creators.length ?? 0})`],
            ['categories', `Categories (${overview?.categories.length ?? 0})`],
            ['audit', `Audit Logs (${overview?.auditLogs.length ?? 0})`],
          ] as Array<[SubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`min-h-[36px] shrink-0 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap ${
              subTab === id
                ? 'bg-violet-600 text-white'
                : 'bg-[#080C1F] text-slate-300 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 p-3 text-xs text-cyan-100">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading || !overview ? (
        <div className="h-44 animate-pulse rounded-xl border border-white/10 bg-[#080C1F]" />
      ) : (
        <>
          {subTab === 'listings' && (
            <div className="space-y-3">
              {overview.listings.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
                  No marketplace listings submitted yet.
                </div>
              ) : (
                overview.listings.map((l) => (
                  <div
                    key={l.id}
                    className="space-y-3 rounded-xl border border-white/10 bg-[#080C1F] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-cyan-300">
                          {REVIEW_STATUS_LABELS[l.reviewStatus]} · {l.categoryName} ·{' '}
                          <span className="font-mono-num">
                            {formatMarketplacePrice(l.priceInr)}
                          </span>
                          {l.isFeatured ? ' · Featured' : ''}
                        </p>
                        <h3 className="mt-1 font-display text-base font-semibold text-white">
                          {l.title}
                        </h3>
                        <p className="text-xs text-slate-400">
                          Creator: {l.creator.displayName} ({l.sellerEmail})
                        </p>
                      </div>
                      <span className="font-mono-num text-[11px] text-slate-500">
                        {l.viewsCount} views
                      </span>
                    </div>

                    <p className="line-clamp-2 text-xs text-slate-300">{l.description}</p>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={noteById[l.id] || ''}
                        onChange={(e) =>
                          setNoteById((prev) => ({ ...prev, [l.id]: e.target.value }))
                        }
                        placeholder="Optional moderation note..."
                        className="min-h-[34px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleModerate(l.id, 'approve')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-600/80 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleModerate(l.id, 'reject')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-amber-600/80 px-3 text-xs font-semibold text-white hover:bg-amber-500"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleModerate(l.id, l.isFeatured ? 'unfeature' : 'feature')
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:bg-white/10"
                      >
                        <Star className="h-3.5 w-3.5" />
                        {l.isFeatured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleModerate(l.id, 'suspend')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-400/40 px-3 text-xs text-rose-200 hover:bg-rose-500/15"
                      >
                        <ShieldBan className="h-3.5 w-3.5" /> Suspend
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleModerate(l.id, 'remove')}
                        aria-label="Remove listing"
                        className="inline-flex min-h-[34px] items-center rounded-lg px-2 text-rose-300 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'reports' && (
            <div className="space-y-3">
              {overview.reports.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
                  No moderation reports submitted.
                </div>
              ) : (
                overview.reports.map((r) => (
                  <div
                    key={r.id}
                    className="space-y-2.5 rounded-xl border border-white/10 bg-[#080C1F] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                        <Flag className="h-4 w-4 text-rose-400" />
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-cyan-200">
                          {r.targetType}
                        </span>
                        <span>
                          {r.listingTitle ||
                            r.fileName ||
                            r.reportedUserName ||
                            (r.conversationId ? `Conversation ${r.conversationId.slice(0, 8)}` : 'Report')}
                        </span>
                      </p>
                      <span className="text-xs text-cyan-300">
                        {REPORT_REASON_LABELS[r.reason] || r.reason} · {r.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Reporter: {r.reporterName || 'System / Auto-scanner'} ·{' '}
                      {new Date(r.createdAt).toLocaleString('en-IN')}
                    </p>
                    {r.details && <p className="text-xs text-slate-300">{r.details}</p>}
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={noteById[r.id] || ''}
                        onChange={(e) =>
                          setNoteById((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                        placeholder="Resolution note..."
                        className="min-h-[34px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
                      />
                      {r.conversationId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleInspectConversation(r.conversationId!)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-cyan-400/40 px-3 text-xs text-cyan-200 hover:bg-cyan-500/10"
                        >
                          <Eye className="h-3.5 w-3.5" /> Inspect Chat
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReviewReport(r.id, 'resolved')}
                        className="min-h-[34px] rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReviewReport(r.id, 'dismissed')}
                        className="min-h-[34px] rounded-lg border border-white/15 px-3 text-xs text-slate-200"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'files' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                Active scanner status: <strong>{overview.policy.scannerLabel}</strong>. Executable
                headers, EICAR test signatures, and mismatched file signatures are automatically
                quarantined locally.
              </div>
              {overview.suspiciousFiles.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
                  No suspicious or quarantined files recorded.
                </div>
              ) : (
                overview.suspiciousFiles.map((f) => (
                  <div
                    key={f.id}
                    className="space-y-2 rounded-xl border border-white/10 bg-[#080C1F] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 font-semibold text-white">
                        <FileWarning className="h-4 w-4 text-rose-400" />
                        <span>{f.originalName}</span>
                        <span className="text-slate-400">({f.purpose})</span>
                      </p>
                      <span className={f.isQuarantined ? 'text-rose-300' : 'text-amber-300'}>
                        {f.isQuarantined ? 'Quarantined' : FILE_SCAN_LABELS[f.scanStatus]}
                      </span>
                    </div>
                    <p className="text-slate-400">
                      Uploader: {f.uploaderName}
                      {f.listingTitle ? ` · Listing: ${f.listingTitle}` : ''} · Engine:{' '}
                      {f.scanEngine}
                    </p>
                    <p className="text-slate-300">{f.scanDetail}</p>
                    <p className="font-mono-num text-[10px] text-slate-500 break-all">
                      SHA-256: {f.sha256}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="text"
                        value={noteById[f.id] || ''}
                        onChange={(e) =>
                          setNoteById((prev) => ({ ...prev, [f.id]: e.target.value }))
                        }
                        placeholder="Optional quarantine note..."
                        className="min-h-[34px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleQuarantine(f.id, !f.isQuarantined)}
                        className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${
                          f.isQuarantined
                            ? 'border border-amber-400/45 text-amber-200 hover:bg-amber-500/10'
                            : 'bg-rose-600 text-white hover:bg-rose-500'
                        }`}
                      >
                        {f.isQuarantined ? 'Release from Quarantine' : 'Quarantine File'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'conversations' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-xs text-cyan-100">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                <span>
                  Privacy rule: Moderators can ONLY inspect conversations that have been explicitly
                  reported. Every inspection is recorded in the immutable audit log.
                </span>
              </div>
              {overview.reportedConversations.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
                  No reported conversations awaiting inspection.
                </div>
              ) : (
                overview.reportedConversations.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080C1F] p-4 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{c.listingTitle}</p>
                      <p className="text-slate-400">
                        Buyer: {c.buyerDisplayName} · Seller: {c.sellerDisplayName} (@{c.sellerHandle}) ·{' '}
                        <span className="text-rose-300">{c.reportCount} report(s)</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleInspectConversation(c.id)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-cyan-400/45 px-3 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/10"
                    >
                      <Eye className="h-3.5 w-3.5" /> Inspect Reported Thread
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'creators' && (
            <div className="space-y-3">
              {overview.creators.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
                  No creator profiles registered yet.
                </div>
              ) : (
                overview.creators.map((c) => (
                  <div
                    key={c.userId}
                    className="space-y-3 rounded-xl border border-white/10 bg-[#080C1F] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-1.5 font-semibold text-white">
                          <span>{c.displayName}</span>
                          {c.isVerified && <BadgeCheck className="h-4 w-4 text-cyan-400" />}
                          {c.warningCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                              <AlertTriangle className="h-3 w-3" /> {c.warningCount} warning(s)
                            </span>
                          )}
                        </p>
                        <p className="text-slate-400">
                          @{c.handle} · {c.email} · {c.ageGroup}
                          {c.ageGroup === 'under_18_with_guardian'
                            ? ` · Guardian verified: ${c.guardianVerified ? 'Yes' : 'No'}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleCreatorUpdate(c.userId, { isVerified: !c.isVerified })
                          }
                          className="min-h-[32px] rounded-lg border border-cyan-400/40 px-3 text-cyan-200 hover:bg-cyan-500/10"
                        >
                          {c.isVerified ? 'Unverify' : 'Verify'}
                        </button>
                        {c.ageGroup === 'under_18_with_guardian' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleCreatorUpdate(c.userId, {
                                guardianVerified: !c.guardianVerified,
                              })
                            }
                            className="min-h-[32px] rounded-lg border border-amber-400/40 px-3 text-amber-200 hover:bg-amber-500/10"
                          >
                            {c.guardianVerified ? 'Revoke Guardian' : 'Verify Guardian'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleCreatorUpdate(c.userId, {
                              sellerStatus: c.sellerStatus === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className="min-h-[32px] rounded-lg border border-rose-400/40 px-3 text-rose-200 hover:bg-rose-500/10"
                        >
                          {c.sellerStatus === 'active' ? 'Suspend' : 'Restore'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-white/5 pt-2.5">
                      <input
                        type="text"
                        value={warnDraftByUserId[c.userId] || ''}
                        onChange={(e) =>
                          setWarnDraftByUserId((prev) => ({ ...prev, [c.userId]: e.target.value }))
                        }
                        placeholder="Issue formal warning reason..."
                        className="min-h-[32px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWarnUser(c.userId)}
                        className="min-h-[32px] rounded-lg border border-amber-400/40 px-3 text-amber-200 hover:bg-amber-500/10"
                      >
                        Issue Warning
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'categories' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => void handleCreateCategory(e)}
                className="grid gap-3 rounded-xl border border-white/10 bg-[#080C1F] p-4 sm:grid-cols-12"
              >
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="New category name"
                  className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white sm:col-span-3"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white sm:col-span-5"
                />
                <input
                  type="number"
                  value={catOrder}
                  onChange={(e) => setCatOrder(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white sm:col-span-2"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white sm:col-span-2"
                >
                  <FolderPlus className="h-3.5 w-3.5" /> Add
                </button>
              </form>

              <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#080C1F]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Order</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Published</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-200">
                    {overview.categories.map((cat) => (
                      <tr key={cat.id}>
                        <td className="px-4 py-3 font-mono-num">{cat.displayOrder}</td>
                        <td className="px-4 py-3 font-medium text-white">{cat.name}</td>
                        <td className="px-4 py-3 font-mono-num">{cat.publishedCount}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setBusy(true);
                              setError(null);
                              void upsertOwnerMarketplaceCategory({
                                ownerToken,
                                id: cat.id,
                                name: cat.name,
                                description: cat.description,
                                displayOrder: cat.displayOrder,
                                isActive: !cat.isActive,
                              })
                                .then(() => {
                                  setNotice(`Category "${cat.name}" ${cat.isActive ? 'hidden' : 'activated'}.`);
                                  return load();
                                })
                                .catch((err) => {
                                  setError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to update category status.',
                                  );
                                })
                                .finally(() => setBusy(false));
                            }}
                            className="text-cyan-300 hover:underline"
                          >
                            {cat.isActive ? 'Active (Hide)' : 'Hidden (Activate)'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'audit' && (
            <div className="space-y-2.5">
              {overview.auditLogs.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
                  No moderation audit entries recorded yet.
                </div>
              ) : (
                overview.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-white/10 bg-[#080C1F] p-3.5 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="flex items-center gap-1.5 font-semibold text-white">
                        <History className="h-3.5 w-3.5 text-cyan-300" />
                        <span>{log.action}</span>
                        <span className="text-slate-400">({log.targetType})</span>
                      </p>
                      <p className="text-slate-300">{log.summary}</p>
                      <p className="text-[11px] text-slate-500">Actor: {log.actorEmail}</p>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Read-only Reported Conversation Inspection Modal */}
      {inspected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-cyan-400/35 bg-[#0b1024] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <div>
                <p className="text-[11px] font-semibold text-amber-300">
                  Read-Only Reported Conversation Inspection (Audit Logged)
                </p>
                <h3 className="font-display text-lg font-bold text-white">
                  {inspected.conversation.listingTitle}
                </h3>
                <p className="text-xs text-slate-400">
                  Buyer: {inspected.conversation.buyerDisplayName} · Seller:{' '}
                  {inspected.conversation.sellerDisplayName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Close inspection modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              {inspected.messages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/10 bg-[#050816] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold text-cyan-200">
                      {m.senderDisplayName} ({m.senderRole})
                    </span>
                    <span>{new Date(m.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-slate-200">{m.body}</p>
                  {m.contactWarning && (
                    <p className="text-[11px] text-amber-300">Warning: {m.contactWarning}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
