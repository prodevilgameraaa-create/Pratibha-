import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bell,
  Ban,
  Check,
  CheckCircle2,
  Download,
  FileWarning,
  Flag,
  Lock,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { ShopShell } from '../../components/shop/ShopShell.tsx';
import { useAuth } from '../../hooks/useAuth.tsx';
import {
  DELIVERY_STATUS_LABELS,
  DIRECT_PAYMENT_POLICY_NOTICE,
  FILE_SCAN_LABELS,
  MAX_DELIVERY_FILES_PER_SUBMISSION,
  MAX_DELIVERY_FILE_BYTES,
  MAX_PAYMENT_EVIDENCE_BYTES,
  isFinalDeliveryCommand,
} from '../../lib/directMarketplaceRules.ts';
import { REPORT_REASON_LABELS, formatMarketplacePrice } from '../../lib/marketplaceRules.ts';
import {
  acknowledgeDirectPaymentPolicyClient,
  downloadProtectedDeliveryFile,
  fetchConversationDetail,
  fetchShopConversations,
  fetchShopNotifications,
  markAllShopNotificationsRead,
  respondToDeliveryClient,
  sendConversationMessageClient,
  submitFinalDeliveryClient,
  submitMarketplaceModerationReport,
  toggleBlockUserClient,
  updateConversationAgreedPriceClient,
  uploadPaymentEvidenceClient,
} from '../../services/marketplaceClient.ts';
import type {
  DeliveryFileRecord,
  MarketplaceConversationDetail,
  MarketplaceConversationSummary,
  MarketplaceDeliveryRecord,
  MarketplaceNotificationRecord,
  MarketplacePaymentEvidenceRecord,
  MarketplaceReportReason,
  MarketplaceReportTargetType,
} from '../../types/marketplace.ts';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function scanBadgeClasses(file: DeliveryFileRecord): string {
  if (file.isQuarantined || file.scanStatus === 'quarantined' || file.scanStatus === 'blocked_type') {
    return 'border-rose-500/45 bg-rose-500/15 text-rose-200';
  }
  if (file.scanStatus === 'clean') {
    return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200';
  }
  return 'border-amber-400/45 bg-amber-500/15 text-amber-100';
}

function scanBadgeLabel(file: DeliveryFileRecord): string {
  if (file.isQuarantined) return 'Quarantined (Blocked)';
  return FILE_SCAN_LABELS[file.scanStatus] ?? 'SCAN UNAVAILABLE';
}

export default function ShopMessagesPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [paneTab, setPaneTab] = useState<'chats' | 'notifications'>('chats');
  const [conversations, setConversations] = useState<MarketplaceConversationSummary[]>([]);
  const [notifications, setNotifications] = useState<MarketplaceNotificationRecord[]>([]);
  const [detail, setDetail] = useState<MarketplaceConversationDetail | null>(null);
  const [unreadTotal, setUnreadTotal] = useState(0);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Composer state
  const [messageText, setMessageText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [priceDraft, setPriceDraft] = useState('');
  const [editingPrice, setEditingPrice] = useState(false);

  // /final Delivery Gateway state (seller only)
  const [showFinalGateway, setShowFinalGateway] = useState(false);
  const [deliveryDesc, setDeliveryDesc] = useState('');
  const [deliveryFiles, setDeliveryFiles] = useState<File[]>([]);
  const [submittingDelivery, setSubmittingDelivery] = useState(false);

  // Buyer Revision request state
  const [revisionDeliveryId, setRevisionDeliveryId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState('');

  // Optional UNVERIFIED payment evidence upload modal
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [evidenceNote, setEvidenceNote] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submittingEvidence, setSubmittingEvidence] = useState(false);

  // Report modal (message / conversation / user / file)
  const [reportTarget, setReportTarget] = useState<{
    targetType: MarketplaceReportTargetType;
    label: string;
    messageId?: string;
    reportedUserId?: string;
    fileId?: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<MarketplaceReportReason>('safety_concern');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const loadInbox = useCallback(async () => {
    if (!user) {
      setLoadingList(false);
      return;
    }
    try {
      const [convs, notifs] = await Promise.all([
        fetchShopConversations(),
        fetchShopNotifications(),
      ]);
      setConversations(convs);
      setNotifications(notifs);
      setUnreadTotal(convs.reduce((sum, c) => sum + c.unreadCount, 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  const loadConversation = useCallback(
    async (id: string) => {
      if (!user) return;
      setLoadingDetail(true);
      setError(null);
      setNotice(null);
      setRevisionDeliveryId(null);
      setRevisionNote('');
      setEditingPrice(false);
      try {
        const res = await fetchConversationDetail(id);
        setDetail(res);
        setPriceDraft(String(res.conversation.agreedPriceInr));
        setConversations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)),
        );
      } catch (err) {
        setDetail(null);
        setError(err instanceof Error ? err.message : 'Unable to open this conversation.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [user],
  );

  useEffect(() => {
    setUnreadTotal(conversations.reduce((sum, c) => sum + c.unreadCount, 0));
  }, [conversations]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    if (!conversationId || !user) {
      setDetail(null);
      return;
    }
    void loadConversation(conversationId);
  }, [conversationId, user, loadConversation]);

  useEffect(() => {
    if (!showFinalGateway && !showEvidenceModal && !reportTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowFinalGateway(false);
        setShowEvidenceModal(false);
        setReportTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showFinalGateway, showEvidenceModal, reportTarget]);

  useEffect(() => {
    if (detail?.messages.length) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [detail?.messages.length]);

  const activeConv = detail?.conversation ?? null;
  const deliveriesById = new Map<string, MarketplaceDeliveryRecord>(
    (detail?.deliveries ?? []).map((d) => [d.id, d]),
  );
  const evidenceById = new Map<string, MarketplacePaymentEvidenceRecord>(
    (detail?.paymentEvidence ?? []).map((e) => [e.id, e]),
  );

  const myAcknowledged = activeConv
    ? activeConv.viewerRole === 'buyer'
      ? Boolean(activeConv.buyerAcknowledgedAt)
      : Boolean(activeConv.sellerAcknowledgedAt)
    : false;
  const otherParticipantId = activeConv
    ? activeConv.viewerRole === 'buyer'
      ? activeConv.sellerUserId
      : activeConv.buyerUserId
    : null;
  const otherParticipantName = activeConv
    ? activeConv.viewerRole === 'buyer'
      ? activeConv.sellerDisplayName
      : activeConv.buyerDisplayName
    : '';
  const unreadNotifsCount = notifications.filter((n) => !n.isRead).length;

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    const trimmed = messageText.trim();
    if (!trimmed) return;

    if (isFinalDeliveryCommand(trimmed)) {
      if (activeConv.viewerRole === 'seller') {
        setMessageText('');
        setShowFinalGateway(true);
        return;
      }
      setError('Only the seller can use /final to open the final work delivery gateway.');
      return;
    }

    setSendingMessage(true);
    setError(null);
    setNotice(null);
    try {
      const res = await sendConversationMessageClient(activeConv.id, trimmed);
      if (res.triggerFinalGateway) {
        setMessageText('');
        setShowFinalGateway(true);
      } else {
        setMessageText('');
        await Promise.all([loadConversation(activeConv.id), loadInbox()]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleAcknowledgePolicy = async () => {
    if (!activeConv) return;
    setBusy(true);
    setError(null);
    try {
      await acknowledgeDirectPaymentPolicyClient(activeConv.id);
      setNotice('Direct payment policy acknowledged.');
      await loadConversation(activeConv.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save acknowledgement.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAgreedPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    const numeric = Number(priceDraft);
    if (!Number.isFinite(numeric) || numeric < 0) {
      setError('Please enter a valid price in INR.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateConversationAgreedPriceClient(activeConv.id, Math.round(numeric));
      setEditingPrice(false);
      setNotice('Discussed price updated for both participants.');
      await Promise.all([loadConversation(activeConv.id), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update discussed price.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickDeliveryFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;
    const next = [...deliveryFiles];
    for (const file of picked) {
      if (next.length >= MAX_DELIVERY_FILES_PER_SUBMISSION) {
        setError(`Maximum ${MAX_DELIVERY_FILES_PER_SUBMISSION} files per delivery submission.`);
        break;
      }
      if (file.size > MAX_DELIVERY_FILE_BYTES) {
        setError(`${file.name} exceeds the 15 MB per-file limit.`);
        continue;
      }
      next.push(file);
    }
    setDeliveryFiles(next);
    e.target.value = '';
  };

  const handleSubmitDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    if (deliveryDesc.trim().length < 10) {
      setError('Please provide a clear delivery description (at least 10 characters).');
      return;
    }
    if (deliveryFiles.length === 0) {
      setError('Attach at least one completed file before submitting your delivery.');
      return;
    }
    setSubmittingDelivery(true);
    setError(null);
    setNotice(null);
    try {
      const res = await submitFinalDeliveryClient({
        conversationId: activeConv.id,
        description: deliveryDesc.trim(),
        files: deliveryFiles,
      });
      setShowFinalGateway(false);
      setDeliveryDesc('');
      setDeliveryFiles([]);
      setNotice(
        res.quarantinedFilesCount > 0
          ? `Delivery submitted, but ${res.quarantinedFilesCount} file(s) were automatically quarantined for safety review.`
          : 'Final delivery submitted and buyer notified.',
      );
      await Promise.all([loadConversation(activeConv.id), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit delivery.');
    } finally {
      setSubmittingDelivery(false);
    }
  };

  const handleDeliveryDecision = async (
    deliveryId: string,
    decision: 'accept' | 'request_revision',
  ) => {
    if (decision === 'request_revision' && revisionNote.trim().length < 5) {
      setError('Please explain what changes are needed (at least 5 characters).');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await respondToDeliveryClient({
        deliveryId,
        decision,
        note: decision === 'request_revision' ? revisionNote.trim() : '',
      });
      setRevisionDeliveryId(null);
      setRevisionNote('');
      setNotice(
        decision === 'accept'
          ? 'Delivery accepted! Seller has been notified.'
          : 'Revision requested. Seller has been notified to submit an updated delivery.',
      );
      if (activeConv) await Promise.all([loadConversation(activeConv.id), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit response.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadFile = async (file: DeliveryFileRecord) => {
    setError(null);
    try {
      await downloadProtectedDeliveryFile(file.id, file.originalName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download file.');
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    if (!evidenceFile && evidenceNote.trim().length < 5) {
      setError('Add a note or attach an optional image/PDF file.');
      return;
    }
    if (evidenceFile && evidenceFile.size > MAX_PAYMENT_EVIDENCE_BYTES) {
      setError('Payment evidence file must be 5 MB or smaller.');
      return;
    }
    setSubmittingEvidence(true);
    setError(null);
    setNotice(null);
    try {
      await uploadPaymentEvidenceClient({
        conversationId: activeConv.id,
        note: evidenceNote.trim(),
        file: evidenceFile,
      });
      setShowEvidenceModal(false);
      setEvidenceNote('');
      setEvidenceFile(null);
      setNotice('Uploaded as UNVERIFIED reference only. Always confirm payment with your provider.');
      await Promise.all([loadConversation(activeConv.id), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share payment evidence.');
    } finally {
      setSubmittingEvidence(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!activeConv || !otherParticipantId) return;
    setBusy(true);
    setError(null);
    try {
      const blocked = await toggleBlockUserClient(otherParticipantId);
      setNotice(blocked ? 'User blocked. New messages are paused.' : 'User unblocked.');
      await Promise.all([loadConversation(activeConv.id), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update block status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !reportTarget) return;
    setSubmittingReport(true);
    setError(null);
    try {
      await submitMarketplaceModerationReport({
        targetType: reportTarget.targetType,
        listingId: activeConv.listingId,
        conversationId: activeConv.id,
        messageId: reportTarget.messageId ?? null,
        reportedUserId: reportTarget.reportedUserId ?? otherParticipantId ?? null,
        fileId: reportTarget.fileId ?? null,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      setReportTarget(null);
      setReportDetails('');
      setNotice('Report submitted to PRATIBHA moderators for review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllShopNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore silent failure
    }
  };

  return (
    <ShopShell unreadCountOverride={unreadTotal}>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-cyan-300">PRATIBHA Shop · Private Messaging</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Messages &amp; Deliveries
            </h1>
          </div>
          <Link
            to="/shop/categories"
            className="inline-flex min-h-[38px] items-center rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white"
          >
            Browse Listings
          </Link>
        </div>

        {!user ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b1024] p-10 text-center">
            <MessageSquare className="mx-auto h-10 w-10 text-cyan-300" />
            <h2 className="mt-3 font-display text-xl font-bold text-white">
              Sign in to access your private messages
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Conversations, final work deliveries, and notifications are strictly private to the
              participating buyer and seller.
            </p>
            <Link
              to="/account"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 text-sm font-semibold text-white hover:brightness-110"
            >
              Sign In / Create Account
            </Link>
          </div>
        ) : (
          <div className="grid min-h-[620px] overflow-hidden rounded-2xl border border-white/10 bg-[#0b1024] lg:grid-cols-12">
            {/* Left Sidebar: Inbox / Notifications */}
            <aside
              className={`border-b border-white/10 bg-[#080d1f] lg:col-span-4 lg:border-r lg:border-b-0 ${
                conversationId ? 'hidden lg:flex lg:flex-col' : 'flex flex-col'
              }`}
            >
              <div className="flex border-b border-white/10 p-2">
                <button
                  type="button"
                  onClick={() => setPaneTab('chats')}
                  className={`flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    paneTab === 'chats'
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Chats ({conversations.length})</span>
                  {unreadTotal > 0 && (
                    <span className="ml-1 rounded bg-cyan-400 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#050816]">
                      {unreadTotal}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setPaneTab('notifications')}
                  className={`flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    paneTab === 'notifications'
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>Alerts</span>
                  {unreadNotifsCount > 0 && (
                    <span className="ml-1 rounded bg-amber-400 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#050816]">
                      {unreadNotifsCount}
                    </span>
                  )}
                </button>
              </div>

              {paneTab === 'chats' ? (
                <div className="flex-1 divide-y divide-white/5 overflow-y-auto">
                  {loadingList ? (
                    <div className="p-4 space-y-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="h-16 animate-pulse rounded-xl bg-white/5" />
                      ))}
                    </div>
                  ) : conversations.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-sm font-semibold text-white">No conversations yet</p>
                      <p className="mt-1.5 text-xs text-slate-400">
                        Open any listing and click Contact Seller to start discussing scope and
                        delivery privately.
                      </p>
                    </div>
                  ) : (
                    conversations.map((conv) => {
                      const active = conv.id === conversationId;
                      const peerName =
                        conv.viewerRole === 'buyer'
                          ? conv.sellerDisplayName
                          : conv.buyerDisplayName;
                      return (
                        <button
                          key={conv.id}
                          type="button"
                          onClick={() => navigate(`/shop/messages/${conv.id}`)}
                          className={`flex w-full items-start gap-3 p-4 text-left transition-colors ${
                            active ? 'bg-violet-600/15' : 'hover:bg-white/5'
                          }`}
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600/40 to-cyan-500/30 font-display text-xs font-bold text-white">
                            {peerName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="flex items-center gap-1 truncate text-sm font-semibold text-white">
                                <span className="truncate">{peerName}</span>
                                {conv.viewerRole === 'buyer' && conv.sellerIsVerified && (
                                  <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                                )}
                              </p>
                              {conv.unreadCount > 0 && (
                                <span className="rounded bg-cyan-400 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#050816]">
                                  {conv.unreadCount}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-cyan-300">{conv.listingTitle}</p>
                            <p className="mt-1 truncate text-xs text-slate-400">
                              {conv.lastMessagePreview || 'Conversation started'}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span className="font-mono-num">
                                {formatMarketplacePrice(conv.agreedPriceInr)}
                              </span>
                              {conv.latestDeliveryStatus && (
                                <span className="text-amber-300">
                                  {conv.latestDeliveryStatus.replace(/_/g, ' ')}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="flex flex-1 flex-col overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5 text-xs">
                    <span className="text-slate-400">Recent updates</span>
                    {unreadNotifsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="text-cyan-300 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="flex-1 divide-y divide-white/5 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.conversationId) {
                              navigate(`/shop/messages/${n.conversationId}`);
                              setPaneTab('chats');
                            }
                          }}
                          className={`block w-full p-4 text-left transition-colors hover:bg-white/5 ${
                            !n.isRead ? 'bg-cyan-500/5' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-white">{n.title}</p>
                          <p className="mt-0.5 text-xs text-slate-400">{n.body}</p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            {new Date(n.createdAt).toLocaleString('en-IN')}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </aside>

            {/* Right Pane: Active Chat Thread */}
            <section
              className={`flex flex-col lg:col-span-8 ${
                !conversationId ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {!conversationId ? (
                <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                  <Lock className="h-9 w-9 text-cyan-300/70" />
                  <h2 className="mt-3 font-display text-lg font-semibold text-white">
                    Select a conversation
                  </h2>
                  <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
                    All messages and delivered files are restricted to the participating buyer and
                    seller. Moderators may inspect a thread only if reported.
                  </p>
                </div>
              ) : loadingDetail ? (
                <div className="flex flex-1 items-center justify-center p-10 text-sm text-slate-400">
                  Loading conversation...
                </div>
              ) : !activeConv || !detail ? (
                <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                  <p className="text-sm font-semibold text-rose-200">
                    {error || 'Conversation could not be loaded.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/shop/messages')}
                    className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 px-4 text-xs text-slate-200"
                  >
                    <ArrowLeft className="h-4 w-4" /> Back to Inbox
                  </button>
                </div>
              ) : (
                <>
                  {/* Conversation Header */}
                  <div className="border-b border-white/10 bg-[#080d1f]/80 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => navigate('/shop/messages')}
                          aria-label="Back to inbox"
                          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:text-white lg:hidden"
                        >
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="truncate font-display text-base font-bold text-white">
                              {otherParticipantName}
                            </h2>
                            {activeConv.viewerRole === 'buyer' && activeConv.sellerIsVerified && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-cyan-300">
                                <BadgeCheck className="h-3.5 w-3.5" /> Verified
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400">
                              ({activeConv.viewerRole === 'buyer' ? 'Seller' : 'Buyer'})
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <Link
                              to={`/shop/product/${activeConv.listingSlug}`}
                              className="truncate text-cyan-300 hover:underline"
                            >
                              {activeConv.listingTitle}
                            </Link>
                            <span className="text-slate-600">·</span>
                            {editingPrice ? (
                              <form
                                onSubmit={(e) => void handleSaveAgreedPrice(e)}
                                className="inline-flex items-center gap-1.5"
                              >
                                <input
                                  type="number"
                                  min={0}
                                  max={500000}
                                  value={priceDraft}
                                  onChange={(e) => setPriceDraft(e.target.value)}
                                  className="w-24 rounded border border-cyan-400/50 bg-[#050816] px-2 py-0.5 font-mono-num text-xs text-white"
                                />
                                <button
                                  type="submit"
                                  disabled={busy}
                                  className="rounded bg-cyan-600 px-2 py-0.5 text-[11px] font-semibold text-white"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPrice(false)}
                                  className="text-[11px] text-slate-400 hover:text-white"
                                >
                                  Cancel
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setEditingPrice(true)}
                                className="font-mono-num text-slate-300 hover:text-cyan-200"
                              >
                                Discussed: {formatMarketplacePrice(activeConv.agreedPriceInr)} (edit)
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleBlock()}
                          className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs ${
                            activeConv.isBlockedByMe
                              ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
                              : 'border-white/15 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          <span>{activeConv.isBlockedByMe ? 'Unblock' : 'Block'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              targetType: 'conversation',
                              label: `Conversation: ${activeConv.listingTitle}`,
                            })
                          }
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-400/35 px-2.5 text-xs text-rose-200 hover:bg-rose-500/15"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span>Report</span>
                        </button>
                      </div>
                    </div>

                    {/* Minor Safety Banner */}
                    {activeConv.contactSharingRestricted && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <span>
                          Young creator safety protection is active. Sharing personal phone numbers,
                          email addresses, UPI IDs, or external chat links is automatically blocked
                          inside this thread.
                        </span>
                      </div>
                    )}

                    {/* Direct Payment Policy Notice + Mutual Acknowledgement */}
                    <div className="mt-3 rounded-xl border border-cyan-400/25 bg-[#050816] p-3 text-[11px] leading-relaxed text-slate-300">
                      <div className="flex items-start gap-2">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                        <div className="flex-1 space-y-2">
                          <p>{DIRECT_PAYMENT_POLICY_NOTICE}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-slate-400">
                              Buyer:{' '}
                              <strong className={activeConv.buyerAcknowledgedAt ? 'text-emerald-300' : 'text-amber-200'}>
                                {activeConv.buyerAcknowledgedAt ? 'Acknowledged' : 'Pending'}
                              </strong>
                              {' · '}
                              Seller:{' '}
                              <strong className={activeConv.sellerAcknowledgedAt ? 'text-emerald-300' : 'text-amber-200'}>
                                {activeConv.sellerAcknowledgedAt ? 'Acknowledged' : 'Pending'}
                              </strong>
                            </span>
                            {!myAcknowledged && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleAcknowledgePolicy()}
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-cyan-600 px-3 text-[11px] font-semibold text-white hover:bg-cyan-500"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Acknowledge Policy</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status Banners */}
                  {(notice || error) && (
                    <div className="px-4 pt-3 space-y-2">
                      {notice && (
                        <div
                          role="status"
                          className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 p-2.5 text-xs text-cyan-100"
                        >
                          {notice}
                        </div>
                      )}
                      {error && (
                        <div
                          role="alert"
                          className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-200"
                        >
                          {error}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Message Thread */}
                  <div className="flex-1 space-y-4 overflow-y-auto p-4 max-h-[460px]">
                    {detail.messages.map((msg) => {
                      const isMine = msg.senderUserId === user.id;
                      if (msg.senderRole === 'system') {
                        return (
                          <div key={msg.id} className="text-center">
                            <span className="inline-block rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-slate-300">
                              {msg.body}
                            </span>
                          </div>
                        );
                      }

                      const delivery = msg.deliveryId ? deliveriesById.get(msg.deliveryId) : undefined;
                      const evidence = msg.evidenceId ? evidenceById.get(msg.evidenceId) : undefined;

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[90%] rounded-2xl border p-3.5 text-sm sm:max-w-[78%] ${
                              isMine
                                ? 'border-violet-400/35 bg-violet-600/20 text-white'
                                : 'border-white/10 bg-[#080d1f] text-slate-100'
                            }`}
                          >
                            <div className="mb-1 flex items-center justify-between gap-3 text-[11px] text-slate-400">
                              <span className="font-semibold text-slate-200">
                                {msg.senderDisplayName}
                              </span>
                              <div className="flex items-center gap-2">
                                <span>
                                  {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                                {!isMine && (
                                  <button
                                    type="button"
                                    aria-label="Report message"
                                    onClick={() =>
                                      setReportTarget({
                                        targetType: 'message',
                                        label: `Message from ${msg.senderDisplayName}`,
                                        messageId: msg.id,
                                        reportedUserId: msg.senderUserId ?? undefined,
                                      })
                                    }
                                    className="text-slate-500 hover:text-rose-300"
                                  >
                                    <Flag className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {msg.body}
                            </p>

                            {msg.contactWarning && (
                              <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 p-2 text-[11px] text-amber-100">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                                <span>{msg.contactWarning}</span>
                              </div>
                            )}

                            {/* Delivery Card */}
                            {delivery && (
                              <div className="mt-3 rounded-xl border border-cyan-400/30 bg-[#050816] p-3 text-xs space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-cyan-200">
                                    Final Delivery v{delivery.versionNumber}
                                  </span>
                                  <span
                                    className={`font-medium ${
                                      delivery.status === 'accepted'
                                        ? 'text-emerald-300'
                                        : delivery.status === 'revision_requested'
                                          ? 'text-amber-300'
                                          : 'text-cyan-300'
                                    }`}
                                  >
                                    {DELIVERY_STATUS_LABELS[delivery.status] ?? delivery.status}
                                  </span>
                                </div>
                                <p className="whitespace-pre-wrap text-slate-300">
                                  {delivery.description}
                                </p>

                                <div className="space-y-2">
                                  {delivery.files.map((file) => (
                                    <div
                                      key={file.id}
                                      className="rounded-lg border border-white/10 bg-[#0b1024] p-2.5 space-y-1.5"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="min-w-0 truncate font-medium text-white">
                                          {file.originalName} ({formatBytes(file.sizeBytes)})
                                        </span>
                                        <span
                                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${scanBadgeClasses(file)}`}
                                        >
                                          <FileWarning className="h-3 w-3" />
                                          {scanBadgeLabel(file)}
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-slate-400">{file.scanDetail}</p>
                                      <div className="flex flex-wrap items-center gap-2">
                                        {file.downloadAllowed ? (
                                          <button
                                            type="button"
                                            onClick={() => void handleDownloadFile(file)}
                                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-cyan-600/80 px-2.5 text-[11px] font-semibold text-white hover:bg-cyan-500"
                                          >
                                            <Download className="h-3.5 w-3.5" /> Download
                                          </button>
                                        ) : (
                                          <span className="text-[11px] text-rose-300">
                                            Download blocked for safety
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setReportTarget({
                                              targetType: 'file',
                                              label: `File: ${file.originalName}`,
                                              fileId: file.id,
                                              reportedUserId: file.uploaderUserId,
                                            })
                                          }
                                          className="text-[11px] text-slate-400 hover:text-rose-300"
                                        >
                                          Report file
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>

                                {delivery.buyerResponseNote && (
                                  <div className="rounded-lg border border-amber-400/25 bg-amber-500/5 p-2 text-[11px] text-amber-100">
                                    Buyer feedback: {delivery.buyerResponseNote}
                                  </div>
                                )}

                                {/* Buyer Accept / Request Revision controls */}
                                {activeConv.viewerRole === 'buyer' &&
                                  delivery.status === 'submitted' && (
                                    <div className="border-t border-white/10 pt-2.5 space-y-2">
                                      <div className="flex flex-wrap gap-2">
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            void handleDeliveryDecision(delivery.id, 'accept')
                                          }
                                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
                                        >
                                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept Delivery
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setRevisionDeliveryId(
                                              revisionDeliveryId === delivery.id
                                                ? null
                                                : delivery.id,
                                            )
                                          }
                                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-400/45 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/10"
                                        >
                                          <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                                        </button>
                                      </div>

                                      {revisionDeliveryId === delivery.id && (
                                        <div className="space-y-2">
                                          <textarea
                                            rows={2}
                                            value={revisionNote}
                                            onChange={(e) => setRevisionNote(e.target.value)}
                                            placeholder="Describe what needs to be revised..."
                                            className="w-full rounded-lg border border-white/15 bg-[#0b1024] px-2.5 py-2 text-xs text-white"
                                          />
                                          <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                              void handleDeliveryDecision(
                                                delivery.id,
                                                'request_revision',
                                              )
                                            }
                                            className="min-h-[32px] rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-500"
                                          >
                                            Send Revision Request
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )}
                              </div>
                            )}

                            {/* Optional UNVERIFIED Payment Evidence Card */}
                            {evidence && (
                              <div className="mt-3 rounded-xl border border-amber-400/40 bg-[#050816] p-3 text-xs space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-amber-200">
                                    Payment Reference Upload
                                  </span>
                                  <span className="rounded border border-amber-400/60 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-100">
                                    UNVERIFIED
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-400">
                                  Screenshots are not proof of payment. Always confirm directly with
                                  your bank or payment provider.
                                </p>
                                {evidence.file && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b1024] p-2">
                                    <span className="truncate text-slate-200">
                                      {evidence.file.originalName} ({scanBadgeLabel(evidence.file)})
                                    </span>
                                    {evidence.file.downloadAllowed && (
                                      <button
                                        type="button"
                                        onClick={() => void handleDownloadFile(evidence.file!)}
                                        className="text-[11px] text-cyan-300 hover:underline"
                                      >
                                        Download
                                      </button>
                                    )}
                                  </div>
                                )}
                                {evidence.advisoryFlags.length > 0 && (
                                  <ul className="space-y-1 rounded-lg border border-rose-400/35 bg-rose-500/10 p-2 text-[11px] text-rose-100">
                                    {evidence.advisoryFlags.map((flag, i) => (
                                      <li key={i}>• Advisory: {flag}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={threadEndRef} />
                  </div>

                  {/* Action Toolbar & Composer */}
                  <div className="border-t border-white/10 bg-[#080d1f] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {activeConv.viewerRole === 'seller' && (
                        <button
                          type="button"
                          onClick={() => setShowFinalGateway(true)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3 text-xs font-semibold text-white hover:brightness-110"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Deliver Final Work (/final)</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowEvidenceModal(true)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:border-amber-400/45 hover:text-amber-100"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        <span>Share UNVERIFIED Payment Evidence</span>
                      </button>
                      {activeConv.viewerRole === 'seller' && (
                        <span className="text-[11px] text-slate-500">
                          Tip: type <code className="text-cyan-300">/final</code> to open delivery
                        </span>
                      )}
                    </div>

                    {activeConv.isBlockedByMe || activeConv.isBlockedByOther ? (
                      <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100">
                        {activeConv.isBlockedByMe
                          ? 'You blocked this participant. Unblock to continue messaging.'
                          : 'Messaging is currently paused because the other participant blocked this thread.'}
                      </div>
                    ) : (
                      <form onSubmit={(e) => void handleSendMessage(e)} className="flex gap-2">
                        <input
                          type="text"
                          value={messageText}
                          onChange={(e) => setMessageText(e.target.value)}
                          placeholder={
                            activeConv.viewerRole === 'seller'
                              ? 'Write a message or type /final to deliver work...'
                              : 'Write a message to discuss work, terms, or timeline...'
                          }
                          maxLength={2000}
                          className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#050816] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={sendingMessage || !messageText.trim()}
                          aria-label="Send message"
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                        >
                          <Send className="h-4 w-4" />
                          <span className="hidden sm:inline">Send</span>
                        </button>
                      </form>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Seller /final Delivery Gateway Modal */}
      {showFinalGateway && activeConv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-cyan-400/35 bg-[#0b1024] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-cyan-300">/final Delivery Gateway</p>
                <h2 className="font-display text-xl font-bold text-white">Submit Final Work</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowFinalGateway(false)}
                aria-label="Close delivery gateway"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-[11px] text-amber-100">
              Scanner status: <strong>{detail?.policy.scannerLabel || 'SCAN UNAVAILABLE'}</strong>.
              Executables, scripts, double extensions, and disguised binary headers are
              automatically blocked or quarantined. Max {MAX_DELIVERY_FILES_PER_SUBMISSION} files,
              15 MB each.
            </div>

            <form onSubmit={(e) => void handleSubmitDelivery(e)} className="mt-4 space-y-4">
              <label className="block text-xs text-slate-300">
                Delivery Description *
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  maxLength={2000}
                  value={deliveryDesc}
                  onChange={(e) => setDeliveryDesc(e.target.value)}
                  placeholder="Describe the completed work, included files, and instructions for the buyer..."
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#050816] px-3 py-2.5 text-sm text-white"
                />
              </label>

              <div>
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-cyan-400/45 bg-[#050816] px-4 text-xs font-medium text-cyan-200 hover:bg-cyan-500/10">
                  <Upload className="h-4 w-4" />
                  <span>Attach Completed Files (PDF, PPTX, DOCX, PNG, ZIP...)</span>
                  <input
                    type="file"
                    multiple
                    onChange={handlePickDeliveryFiles}
                    className="hidden"
                  />
                </label>

                {deliveryFiles.length > 0 && (
                  <ul className="mt-3 space-y-1.5 text-xs">
                    {deliveryFiles.map((file, idx) => (
                      <li
                        key={`${file.name}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-[#050816] px-3 py-2 text-slate-200"
                      >
                        <span className="truncate">
                          {file.name} ({formatBytes(file.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDeliveryFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="ml-2 text-rose-300 hover:text-rose-200"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFinalGateway(false)}
                  className="min-h-[40px] rounded-xl border border-white/15 px-4 text-xs text-slate-200 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingDelivery}
                  className="min-h-[40px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                >
                  {submittingDelivery ? 'Checking & Submitting...' : 'Submit Final Delivery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Optional UNVERIFIED Payment Evidence Modal */}
      {showEvidenceModal && activeConv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#0b1024] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Share Payment Reference (UNVERIFIED)
              </h2>
              <button
                type="button"
                onClick={() => setShowEvidenceModal(false)}
                aria-label="Close payment evidence dialog"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
              All uploaded references are permanently labelled <strong>UNVERIFIED</strong>. Do not
              rely on screenshots as proof of payment—always confirm directly with your bank or
              payment provider.
            </p>
            <form onSubmit={(e) => void handleUploadEvidence(e)} className="mt-4 space-y-3">
              <textarea
                rows={3}
                maxLength={600}
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
                placeholder="Optional note or reference context..."
                className="w-full rounded-xl border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
              />
              <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#050816] px-3.5 text-xs text-slate-200 hover:border-amber-400/45">
                <Paperclip className="h-4 w-4" />
                <span>{evidenceFile ? evidenceFile.name : 'Attach PNG / JPEG / WebP / PDF (max 5 MB)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEvidenceModal(false)}
                  className="min-h-[38px] rounded-xl border border-white/15 px-4 text-xs text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEvidence}
                  className="min-h-[38px] rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-60"
                >
                  {submittingEvidence ? 'Uploading...' : 'Share as UNVERIFIED'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Target Moderation Report Modal */}
      {reportTarget && activeConv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-[#0b1024] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Report to Moderators</h2>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close report dialog"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">{reportTarget.label}</p>
            <form onSubmit={(e) => void handleSubmitReport(e)} className="mt-4 space-y-3">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as MarketplaceReportReason)}
                className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white"
              >
                {Object.entries(REPORT_REASON_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <textarea
                rows={3}
                maxLength={1000}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Share details so moderators can review accurately..."
                className="w-full rounded-xl border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
              />
              <p className="text-[11px] text-slate-400">
                Submitting a report allows authorized PRATIBHA moderators to inspect this reported
                conversation under our safety policy.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="min-h-[38px] rounded-xl border border-white/15 px-4 text-xs text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="min-h-[38px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ShopShell>
  );
}
