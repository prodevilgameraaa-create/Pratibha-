import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Link2,
  Link2Off,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { formatInr } from '../../lib/pricingAndCouponRules.ts';
import {
  getMerchantDisplayStatus,
  type MerchantDisplayStatus,
  type PratibhaPayMode,
  type PratibhaPayStatus,
} from '../../lib/pratibhaPayRules.ts';
import {
  authorizeOwnerGooglePay,
  connectOwnerGooglePayMerchant,
  deleteOwnerMerchantAccount,
  disconnectOwnerMerchantAccount,
  fetchOwnerPayDashboard,
  reconnectOwnerMerchantAccount,
  resetOwnerGpayQr,
  reviewOwnerPayTransaction,
  setDefaultOwnerMerchantAccount,
  testOwnerMerchantConnection,
  uploadOwnerGpayQr,
  type ClientMerchantAccount,
  type ClientOwnerPayDashboard,
  type ClientPayTransaction,
} from '../../services/pratibhaPayClient.ts';
import { ModalPortal } from '../ui/ModalPortal.tsx';

interface OwnerPratibhaPayTabProps {
  ownerToken: string;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

type PanelFilter = 'ALL' | 'VERIFIED' | 'PENDING' | 'REJECTED';

const MAX_QR_BYTES = 2 * 1024 * 1024;
const ALLOWED_QR_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const GPAY_BUSINESS_CONSOLE_URL = 'https://pay.google.com/business/console';

function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

function getStatusGroup(status: PratibhaPayStatus): 'VERIFIED' | 'PENDING' | 'REJECTED' {
  if (status === 'VERIFIED' || status === 'SUCCESS') return 'VERIFIED';
  if (
    status === 'REJECTED' ||
    status === 'FAILED' ||
    status === 'CANCELLED' ||
    status === 'EXPIRED' ||
    status === 'REFUNDED'
  ) {
    return 'REJECTED';
  }
  return 'PENDING';
}

function getStatusLabel(status: PratibhaPayStatus): string {
  if (status === 'VERIFIED' || status === 'SUCCESS') return 'Verified';
  if (status === 'REFUNDED') return 'Reversed / Refunded';
  if (status === 'REJECTED') return 'Rejected';
  if (status === 'FAILED') return 'Failed';
  if (status === 'CANCELLED') return 'Cancelled';
  if (status === 'EXPIRED') return 'Expired';
  if (status === 'UNDER_REVIEW' || status === 'VERIFICATION_PENDING') {
    return 'Pending Manual Verification';
  }
  return 'Pending';
}

function statusBadgeClass(status: PratibhaPayStatus): string {
  const group = getStatusGroup(status);
  if (group === 'VERIFIED') {
    return 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200';
  }
  if (group === 'REJECTED') {
    return 'border-rose-400/35 bg-rose-500/15 text-rose-200';
  }
  return 'border-amber-400/35 bg-amber-500/15 text-amber-200';
}

function merchantStatusBadgeClass(status: MerchantDisplayStatus): string {
  if (status === 'Connected') {
    return 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200';
  }
  if (status === 'Pending Approval') {
    return 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200';
  }
  if (status === 'Disconnected') {
    return 'border-white/15 bg-slate-500/15 text-slate-300';
  }
  return 'border-amber-400/35 bg-amber-500/15 text-amber-200';
}

export function OwnerPratibhaPayTab({
  ownerToken,
  onError,
  onNotice,
}: OwnerPratibhaPayTabProps) {
  const [data, setData] = useState<ClientOwnerPayDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Official Google Pay authorization check message
  const [authMessage, setAuthMessage] = useState<{
    connected: boolean;
    statusLabel: string;
    message: string;
    missingEnvVars: string[];
    docsUrl: string;
  } | null>(null);

  // Expandable sections inside the starting Google Pay hub
  const [showMerchantForm, setShowMerchantForm] = useState(false);
  const [showEnvSetup, setShowEnvSetup] = useState(false);

  // Inline Google Pay Business Merchant connection form
  const [gpayMerchantName, setGpayMerchantName] = useState('PRATIBHA');
  const [gpayUpiId, setGpayUpiId] = useState('');
  const [gpayMerchantId, setGpayMerchantId] = useState('');
  const [gpayMcc, setGpayMcc] = useState('');
  const [gpayMode, setGpayMode] = useState<PratibhaPayMode>('test');
  const [gpaySetDefault, setGpaySetDefault] = useState(true);

  // QR upload & copy feedback
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Payment panel filters
  const [filter, setFilter] = useState<PanelFilter>('ALL');
  const [search, setSearch] = useState('');

  // Review modal state
  const [selectedTx, setSelectedTx] = useState<ClientPayTransaction | null>(null);
  const [bankRecordChecked, setBankRecordChecked] = useState(false);
  const [actualVerifiedUtr, setActualVerifiedUtr] = useState('');
  const [receivedAmountInr, setReceivedAmountInr] = useState('');
  const [reviewNote, setReviewNote] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOwnerPayDashboard(ownerToken);
      setData(res);
      setGpayUpiId((prev) => prev || res.gpayQr?.upiId || '');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load payment gateway data.');
    } finally {
      setLoading(false);
    }
  }, [ownerToken, onError]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleConnectGooglePay = async () => {
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      const res = await authorizeOwnerGooglePay(ownerToken);
      setAuthMessage({
        connected: res.connected,
        statusLabel: res.statusLabel,
        message: res.message,
        missingEnvVars: res.missingEnvVars,
        docsUrl: res.docsUrl,
      });
      if (!res.connected) {
        setShowMerchantForm(true);
      }
      await loadDashboard();
      if (res.connected) {
        onNotice('Official Google Pay verification API is connected.');
      } else {
        onNotice(
          'Automatic Google Pay API is not configured yet — you can save your Google Pay Business details below or stay in Pending Manual Verification mode using your QR.',
        );
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to check Google Pay connection status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGooglePayMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      const res = await connectOwnerGooglePayMerchant(ownerToken, {
        merchantName: gpayMerchantName.trim(),
        merchantUpiId: gpayUpiId.trim(),
        merchantId: gpayMerchantId.trim() || undefined,
        mcc: gpayMcc.trim() || undefined,
        mode: gpayMode,
        setAsDefault: gpaySetDefault,
      });
      setShowMerchantForm(false);
      setGpayMerchantId('');
      setGpayMcc('');
      await loadDashboard();
      onNotice(
        `Google Pay merchant "${res.account.displayName}" saved — status: ${res.connectionStatus}. ${res.message}`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save Google Pay merchant account.');
    } finally {
      setBusy(false);
    }
  };

  const handleMerchantAction = async (
    action: 'test' | 'reconnect' | 'disconnect' | 'default' | 'delete',
    acc: ClientMerchantAccount,
  ) => {
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      if (action === 'test') {
        const res = await testOwnerMerchantConnection(ownerToken, acc.id);
        onNotice(`Google Pay connection check (${acc.displayName}): ${res.status} — ${res.message}`);
      } else if (action === 'reconnect') {
        const res = await reconnectOwnerMerchantAccount(ownerToken, acc.id);
        onNotice(`Reconnect (${acc.displayName}): ${res.status} — ${res.message}`);
      } else if (action === 'disconnect') {
        await disconnectOwnerMerchantAccount(ownerToken, acc.id);
        onNotice(`Disconnected "${acc.displayName}". Customer checkout keeps using your uploaded QR.`);
      } else if (action === 'default') {
        await setDefaultOwnerMerchantAccount(ownerToken, acc.id);
        onNotice(`"${acc.displayName}" set as your default Google Pay receiving account.`);
      } else if (action === 'delete') {
        await deleteOwnerMerchantAccount(ownerToken, acc.id);
        onNotice(`Removed "${acc.displayName}".`);
      }
      await loadDashboard();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Google Pay account action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleQrFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    onError(null);
    onNotice(null);

    if (!ALLOWED_QR_TYPES.has(file.type)) {
      onError('Only PNG, JPEG, or WebP images are allowed. SVG and HTML files are blocked.');
      return;
    }
    if (file.size > MAX_QR_BYTES) {
      onError('QR image must be 2 MB or smaller.');
      return;
    }

    setQrBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not read the selected image file.'));
        };
        reader.onerror = () => reject(new Error('Could not read the selected image file.'));
        reader.readAsDataURL(file);
      });

      const res = await uploadOwnerGpayQr(ownerToken, {
        dataUrl,
        fileName: file.name,
        upiId: gpayUpiId.trim() || undefined,
      });
      setData((prev) => (prev ? { ...prev, gpayQr: res.qr } : prev));
      onNotice('Google Pay QR image saved without modifying it. Customer checkout now uses this exact QR.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to upload Google Pay QR image.');
    } finally {
      setQrBusy(false);
    }
  };

  const handleResetQr = async () => {
    setQrBusy(true);
    onError(null);
    onNotice(null);
    try {
      const res = await resetOwnerGpayQr(ownerToken);
      setData((prev) => (prev ? { ...prev, gpayQr: res.qr } : prev));
      onNotice('Restored default Google Pay QR image.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to reset Google Pay QR image.');
    } finally {
      setQrBusy(false);
    }
  };

  const handleCopyUpi = async (upiId: string) => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      onError('Could not copy UPI ID to clipboard.');
    }
  };

  const openReviewModal = (tx: ClientPayTransaction) => {
    setSelectedTx(tx);
    setBankRecordChecked(false);
    setActualVerifiedUtr(tx.actualVerifiedUtr || tx.submittedUtr || tx.transactionReference || '');
    setReceivedAmountInr(
      String(tx.receivedAmountPaise > 0 ? tx.receivedAmountInr : tx.expectedAmountInr),
    );
    setReviewNote(tx.reviewNote || '');
  };

  const handleReviewDecision = async (decision: 'approve' | 'reject' | 'reverse') => {
    if (!selectedTx) return;
    if (decision === 'approve' && !bankRecordChecked) {
      onError('Confirm that you checked the actual bank or payment-provider record before approving.');
      return;
    }
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      const parsedAmount = Number(receivedAmountInr);
      const res = await reviewOwnerPayTransaction(ownerToken, selectedTx.id, {
        decision,
        bankRecordChecked,
        actualVerifiedUtr: actualVerifiedUtr.trim() || undefined,
        receivedAmountInr: Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : undefined,
        reviewNote: reviewNote.trim() || undefined,
      });
      setData(res.dashboard);
      setSelectedTx(null);
      if (decision === 'approve') {
        onNotice(
          `Order ${selectedTx.orderId} verified${res.proActivated ? ' and PRATIBHA PRO activated.' : ' (Test Mode: live PRO not activated).'}`,
        );
      } else if (decision === 'reverse') {
        onNotice(
          `Order ${selectedTx.orderId} reversed/refunded${res.proRevoked ? ' and PRO access removed.' : '.'}`,
        );
      } else {
        onNotice(`Order ${selectedTx.orderId} marked as rejected.`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save verification decision.');
    } finally {
      setBusy(false);
    }
  };

  const gpayAccounts = (data?.accounts ?? []).filter((a) => a.provider === 'google_pay_provider');
  const activeGpayAccount =
    gpayAccounts.find((a) => a.isDefault && a.connectionStatus !== 'DISCONNECTED') ??
    gpayAccounts.find((a) => a.isDefault) ??
    gpayAccounts[0] ??
    null;

  const autoConnected = Boolean(data?.verificationSettings?.automaticVerificationOperational);
  const qrMeta = data?.gpayQr;
  const activeUpiId = activeGpayAccount?.merchantUpiId || qrMeta?.upiId || null;
  const missingEnvVars = data?.verificationSettings?.missingEnvVars ?? data?.missingCredentials ?? [];

  const allTransactions = data?.transactions ?? [];
  const verifiedCount = allTransactions.filter((t) => getStatusGroup(t.status) === 'VERIFIED').length;
  const pendingCount = allTransactions.filter((t) => getStatusGroup(t.status) === 'PENDING').length;
  const rejectedCount = allTransactions.filter((t) => getStatusGroup(t.status) === 'REJECTED').length;

  const query = search.trim().toLowerCase();
  const visibleTransactions = allTransactions.filter((t) => {
    if (filter !== 'ALL' && getStatusGroup(t.status) !== filter) return false;
    if (!query) return true;
    return [
      t.orderId,
      t.customerName ?? '',
      t.customerEmail ?? '',
      t.payerDisplayName ?? '',
      t.submittedUtr ?? '',
      t.actualVerifiedUtr ?? '',
      t.transactionReference ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  return (
    <div className="space-y-6">
      {/* ==================== COMPLETE GOOGLE PAY HUB (TOP OF PAYMENT GATEWAY) ==================== */}
      <section className="rounded-2xl border border-cyan-400/40 bg-[#080C1F] p-6">
        {/* Header + Primary Connect Controls */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div className="min-w-[260px] flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/35">
                <Wallet className="h-5 w-5" />
              </div>
              <h2 className="font-display text-xl font-bold tracking-wide text-white">
                GOOGLE PAY CONNECTION
              </h2>
              <span
                data-testid="gpay-connection-status-badge"
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${
                  autoConnected
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                    : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                }`}
              >
                {autoConnected ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Connected — Auto-Verification Active</span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5" />
                    <span>Not Connected — Pending Manual Verification</span>
                  </>
                )}
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-300">
              Complete Google Pay hub inside Payment Gateway: manage your receiving QR, link your
              Google Pay for Business merchant account, check real API verification status, and jump
              directly to the official Google Pay for Business Console.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busy || loading}
              onClick={() => void handleConnectGooglePay()}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-xs font-bold text-[#050816] transition-colors hover:bg-cyan-300 disabled:opacity-60"
            >
              <Link2 className="h-4 w-4" />
              <span>{busy ? 'Checking...' : 'Connect Google Pay'}</span>
            </button>

            <a
              href={GPAY_BUSINESS_CONSOLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#050816] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-cyan-400/50 hover:text-cyan-200"
            >
              <span>Open Google Pay for Business</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Honest authorization status feedback */}
        {authMessage && (
          <div
            role="status"
            data-testid="gpay-auth-status-panel"
            className={`mt-4 rounded-xl border p-4 text-xs ${
              authMessage.connected
                ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
                : 'border-amber-400/40 bg-amber-500/10 text-amber-100'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                {authMessage.connected ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                )}
                <div>
                  <p className="font-semibold text-white">{authMessage.statusLabel}</p>
                  <p className="mt-1 leading-relaxed opacity-90">{authMessage.message}</p>
                </div>
              </div>
              <a
                href={authMessage.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/10"
              >
                <span>Official Docs</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}

        {/* Main 2-Column Google Pay Workspace */}
        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left: Untouched Google Pay QR + UPI ID + Actions */}
          <div className="space-y-3 lg:col-span-5">
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-white/15 bg-white p-4">
              {qrMeta?.hasQr && qrMeta.qrUrl ? (
                <img
                  src={qrMeta.qrUrl}
                  alt="Google Pay payment QR code"
                  data-testid="owner-gpay-qr-preview"
                  className="max-h-72 w-auto max-w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 py-8 text-center text-slate-500">
                  <QrCode className="h-10 w-10 text-slate-400" />
                  <p className="text-xs font-medium">No Google Pay QR uploaded yet</p>
                </div>
              )}
            </div>

            {activeUpiId && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#050816] px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    Receiving UPI ID
                  </p>
                  <p className="truncate font-mono-num font-semibold text-cyan-200">{activeUpiId}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUpi(activeUpiId)}
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white"
                >
                  {copiedUpi ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleQrFileSelected(e)}
              className="hidden"
              aria-label="Upload Google Pay QR image"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={qrBusy || loading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {qrBusy ? 'Saving...' : qrMeta?.hasQr ? 'Replace QR' : 'Upload QR'}
                </span>
              </button>

              {qrMeta?.hasQr && qrMeta.qrUrl && (
                <a
                  href={qrMeta.qrUrl}
                  download={qrMeta.fileName || 'google-pay-qr.png'}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs font-medium text-slate-200 hover:border-white/30 hover:text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
              )}

              {qrMeta?.source === 'owner_upload' && (
                <button
                  type="button"
                  disabled={qrBusy || loading}
                  onClick={() => void handleResetQr()}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs font-medium text-slate-200 hover:border-white/30 hover:text-white disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Complete Google Pay Setup Status, Merchant Account & API Controls */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            {/* Live Status Checklist */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#050816] p-3.5 text-xs">
                <p className="text-[11px] text-slate-400">1. Checkout QR Code</p>
                <p className="mt-1 flex items-center gap-1.5 font-semibold text-white">
                  {qrMeta?.hasQr ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span>
                        Active ({qrMeta.source === 'owner_upload' ? 'Uploaded' : 'Default'} ·{' '}
                        {Math.max(1, Math.round(qrMeta.byteSize / 1024))} KB)
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                      <span>Not Uploaded</span>
                    </>
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#050816] p-3.5 text-xs">
                <p className="text-[11px] text-slate-400">2. Payment Verification Mode</p>
                <p className="mt-1 flex items-center gap-1.5 font-semibold text-white">
                  {autoConnected ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Automatic API Verification</span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-3.5 w-3.5 text-amber-400" />
                      <span>Pending Manual Verification</span>
                    </>
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#050816] p-3.5 text-xs sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-400">
                      3. Google Pay for Business Merchant Account
                    </p>
                    <p className="mt-1 font-semibold text-white">
                      {activeGpayAccount
                        ? `${activeGpayAccount.displayName} (${activeGpayAccount.merchantUpiId || activeGpayAccount.maskedAccountId})`
                        : 'No business merchant account linked yet'}
                    </p>
                  </div>
                  {activeGpayAccount ? (
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${merchantStatusBadgeClass(
                        activeGpayAccount.displayStatus ??
                          getMerchantDisplayStatus(
                            activeGpayAccount.connectionStatus,
                            activeGpayAccount.verificationStatus,
                          ),
                      )}`}
                    >
                      {activeGpayAccount.displayStatus ??
                        getMerchantDisplayStatus(
                          activeGpayAccount.connectionStatus,
                          activeGpayAccount.verificationStatus,
                        )}
                    </span>
                  ) : (
                    <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                      Not Linked
                    </span>
                  )}
                </div>

                {/* Action buttons right inside the GPay hub */}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowMerchantForm((v) => !v)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>
                      {showMerchantForm
                        ? 'Close Merchant Setup'
                        : activeGpayAccount
                          ? 'Add / Update Merchant Details'
                          : 'Link Merchant Account'}
                    </span>
                  </button>

                  {activeGpayAccount && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleMerchantAction('test', activeGpayAccount)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-60"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Test Connection</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleMerchantAction('reconnect', activeGpayAccount)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-60"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Reconnect</span>
                      </button>
                      {activeGpayAccount.connectionStatus !== 'DISCONNECTED' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleMerchantAction('disconnect', activeGpayAccount)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-60"
                        >
                          <Link2Off className="h-3.5 w-3.5" />
                          <span>Disconnect</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Expandable Inline Google Pay Merchant Setup Form */}
            {showMerchantForm && (
              <form
                onSubmit={(e) => void handleSaveGooglePayMerchant(e)}
                className="grid gap-3 rounded-xl border border-cyan-400/35 bg-[#050816] p-4 sm:grid-cols-2"
              >
                <div className="sm:col-span-2">
                  <p className="text-xs font-bold text-white">
                    Google Pay for Business Account Details
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Never enter your Google password, OTP, or UPI PIN. Merchant IDs are stored
                    masked; API secrets belong strictly in server environment variables.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="gpay-merchant-name"
                    className="block text-[11px] font-medium text-slate-300"
                  >
                    Business / Merchant Name *
                  </label>
                  <input
                    id="gpay-merchant-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={gpayMerchantName}
                    onChange={(e) => setGpayMerchantName(e.target.value)}
                    placeholder="e.g. PRATIBHA"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0B1024] px-3 text-xs text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gpay-merchant-upi"
                    className="block text-[11px] font-medium text-slate-300"
                  >
                    Google Pay UPI ID *
                  </label>
                  <input
                    id="gpay-merchant-upi"
                    type="text"
                    required
                    value={gpayUpiId}
                    onChange={(e) => setGpayUpiId(e.target.value)}
                    placeholder="e.g. name@okhdfcbank"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0B1024] px-3 font-mono-num text-xs text-white placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gpay-merchant-id"
                    className="block text-[11px] font-medium text-slate-300"
                  >
                    Google Merchant ID (optional, stored masked)
                  </label>
                  <input
                    id="gpay-merchant-id"
                    type="text"
                    value={gpayMerchantId}
                    onChange={(e) => setGpayMerchantId(e.target.value)}
                    placeholder="From Google Pay for Business"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0B1024] px-3 font-mono-num text-xs text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="gpay-merchant-mcc"
                      className="block text-[11px] font-medium text-slate-300"
                    >
                      MCC (4 digits)
                    </label>
                    <input
                      id="gpay-merchant-mcc"
                      type="text"
                      maxLength={4}
                      value={gpayMcc}
                      onChange={(e) => setGpayMcc(e.target.value.replace(/\D/g, ''))}
                      placeholder="8299"
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0B1024] px-3 font-mono-num text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="gpay-merchant-mode"
                      className="block text-[11px] font-medium text-slate-300"
                    >
                      Mode
                    </label>
                    <select
                      id="gpay-merchant-mode"
                      value={gpayMode}
                      onChange={(e) => setGpayMode(e.target.value as PratibhaPayMode)}
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0B1024] px-2.5 text-xs text-white"
                    >
                      <option value="test">TEST</option>
                      <option value="live">LIVE</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={gpaySetDefault}
                      onChange={(e) => setGpaySetDefault(e.target.checked)}
                    />
                    <span>Use as default Google Pay receiving account</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowMerchantForm(false)}
                      className="min-h-[36px] rounded-lg border border-white/15 px-3 text-xs text-slate-300 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-cyan-400 px-4 text-xs font-bold text-[#050816] hover:bg-cyan-300 disabled:opacity-60"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{busy ? 'Saving...' : 'Save & Test Connection'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Additional Saved Google Pay Merchant Accounts */}
            {gpayAccounts.length > 1 && (
              <div className="rounded-xl border border-white/10 bg-[#050816] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  All Linked Google Pay Accounts ({gpayAccounts.length})
                </p>
                <div className="mt-2.5 space-y-2">
                  {gpayAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0B1024] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-white">{acc.displayName}</span>
                        {acc.isDefault && (
                          <span className="ml-2 inline-flex items-center gap-0.5 text-[10px] text-cyan-300">
                            <Star className="h-2.5 w-2.5" /> Default
                          </span>
                        )}
                        <p className="truncate font-mono-num text-[11px] text-slate-400">
                          {acc.merchantUpiId || acc.maskedAccountId} · {acc.mode.toUpperCase()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!acc.isDefault && acc.connectionStatus !== 'DISCONNECTED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleMerchantAction('default', acc)}
                            className="rounded border border-white/15 px-2 py-1 text-[10px] text-slate-200 hover:border-cyan-400/50"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Remove ${acc.displayName}`}
                          disabled={busy}
                          onClick={() => void handleMerchantAction('delete', acc)}
                          className="rounded border border-rose-500/30 p-1 text-rose-300 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Server API Setup & Official Links */}
            <div className="rounded-xl border border-white/10 bg-[#050816]">
              <button
                type="button"
                aria-expanded={showEnvSetup}
                onClick={() => setShowEnvSetup((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-slate-200 hover:text-white"
              >
                <span>
                  Automatic Verification Setup &amp; Official Google Pay Links (
                  {autoConnected ? 'Ready' : `${missingEnvVars.length} missing`})
                </span>
                {showEnvSetup ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>
              {showEnvSetup && (
                <div className="space-y-3 border-t border-white/10 p-4 text-xs">
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={GPAY_BUSINESS_CONSOLE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                    >
                      <span>Google Pay for Business</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href="https://developers.google.com/pay/india/api/web/intro"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:border-white/30"
                    >
                      <span>GPay India Web API</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href="https://developers.google.com/pay/india/api/otherapis/omnichannel/get-transaction-details"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:border-white/30"
                    >
                      <span>Transaction Verification API</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  {missingEnvVars.length > 0 ? (
                    <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 p-3">
                      <p className="text-[11px] font-medium text-amber-100">
                        Set these private server environment variables in your hosting settings to
                        turn on automatic payment verification:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {missingEnvVars.map((envKey) => (
                          <span
                            key={envKey}
                            className="rounded border border-amber-400/30 bg-[#050816] px-2 py-0.5 font-mono-num text-[10px] text-amber-200"
                          >
                            {envKey}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-emerald-200">
                      All required server verification variables are set.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Honest Security Notice */}
            <p className="rounded-lg border border-white/10 bg-[#050816] px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-400">
              Google blocks embedding Google Pay inside third-party websites, and personal Google Pay
              accounts cannot share private transaction history. Use{' '}
              <strong className="text-slate-200">Open Google Pay for Business</strong> above to
              manage your real Google Pay account, and never enter Google passwords or OTPs here.
            </p>
          </div>
        </div>
      </section>

      {/* ==================== OWNER PAYMENT PANEL ==================== */}
      <section className="space-y-5 rounded-xl border border-white/10 bg-[#080C1F] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-white">Payments</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Review submitted UTR/RRN references against your actual bank or payment-provider
              records before activating PRATIBHA PRO.
            </p>
          </div>
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void loadDashboard()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#050816] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* 3 Summary Cards: Verified / Pending / Rejected */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-400/25 bg-[#050816] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-200">Verified Payments</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p
              data-testid="owner-verified-count"
              className="mt-2 font-display text-2xl font-bold text-white font-mono-num"
            >
              {verifiedCount}
            </p>
          </div>

          <div className="rounded-xl border border-amber-400/25 bg-[#050816] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-amber-200">Pending Payments</span>
              <Clock className="h-4 w-4 text-amber-400" />
            </div>
            <p
              data-testid="owner-pending-count"
              className="mt-2 font-display text-2xl font-bold text-white font-mono-num"
            >
              {pendingCount}
            </p>
          </div>

          <div className="rounded-xl border border-rose-400/25 bg-[#050816] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-rose-200">Rejected Payments</span>
              <XCircle className="h-4 w-4 text-rose-400" />
            </div>
            <p
              data-testid="owner-rejected-count"
              className="mt-2 font-display text-2xl font-bold text-white font-mono-num"
            >
              {rejectedCount}
            </p>
          </div>
        </div>

        {/* Filter Buttons & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Filter payments by status" className="flex flex-wrap gap-2">
            {(
              [
                { id: 'ALL', label: `All (${allTransactions.length})` },
                { id: 'VERIFIED', label: `Verified (${verifiedCount})` },
                { id: 'PENDING', label: `Pending (${pendingCount})` },
                { id: 'REJECTED', label: `Rejected (${rejectedCount})` },
              ] as Array<{ id: PanelFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-white/15 bg-[#050816] text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order ID, name, or UTR"
              aria-label="Search payments"
              className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#050816] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Payments Table */}
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#050816]">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Customer Name</th>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Transaction Reference</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Verification Date</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {loading && !data ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading payments...
                  </td>
                </tr>
              ) : visibleTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No {filter === 'ALL' ? '' : filter.toLowerCase() + ' '}payments found.
                  </td>
                </tr>
              ) : (
                visibleTransactions.map((tx) => {
                  const ref = tx.actualVerifiedUtr || tx.submittedUtr || tx.transactionReference || '—';
                  const verifiedDate = tx.reviewedAt || (getStatusGroup(tx.status) === 'VERIFIED' ? tx.updatedAt : null);
                  return (
                    <tr key={tx.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">
                          {tx.customerName || tx.customerEmail || 'Guest Learner'}
                        </p>
                        {tx.customerName && tx.customerEmail && (
                          <p className="mt-0.5 text-[11px] text-slate-400">{tx.customerEmail}</p>
                        )}
                        {tx.payerDisplayName && (
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            GPay name: {tx.payerDisplayName}{' '}
                            <span className="text-amber-300/80">(unverified)</span>
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[11px] text-cyan-200">
                        {tx.orderId}
                      </td>
                      <td className="px-4 py-3 font-mono-num font-semibold text-white">
                        {formatInr(tx.expectedAmountInr, { alwaysShowPaise: true })}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[11px] text-slate-200">{ref}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(tx.status)}`}
                        >
                          {getStatusLabel(tx.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[11px] text-slate-400">
                        {formatIstDateTime(verifiedDate)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openReviewModal(tx)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Review</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================== REVIEW MODAL ==================== */}
      {selectedTx && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-tx-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#080C1F] p-6 text-white shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h4 id="review-tx-title" className="font-display text-lg font-bold text-white">
                    Review Payment
                  </h4>
                  <p className="mt-0.5 font-mono-num text-xs text-cyan-300">{selectedTx.orderId}</p>
                </div>
                <button
                  type="button"
                  aria-label="Close review modal"
                  onClick={() => setSelectedTx(null)}
                  className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Customer Name</dt>
                  <dd className="mt-1 font-semibold text-white">
                    {selectedTx.customerName || selectedTx.customerEmail || 'Guest Learner'}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Expected Amount</dt>
                  <dd className="mt-1 font-mono-num font-bold text-cyan-300">
                    {formatInr(selectedTx.expectedAmountInr, { alwaysShowPaise: true })}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Submitted UTR / RRN</dt>
                  <dd className="mt-1 font-mono-num text-white">
                    {selectedTx.submittedUtr || selectedTx.transactionReference || '—'}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Google Pay Display Name (Supporting Only)</dt>
                  <dd className="mt-1 text-slate-200">
                    {selectedTx.payerDisplayName || 'Not provided'}
                  </dd>
                </div>
              </dl>

              <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
                Never rely on the customer&apos;s Google Pay display name or UTR alone. Check your
                real bank statement or Google Pay Business record before approving.
              </p>

              <div className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="review-verified-utr"
                      className="block text-[11px] font-medium text-slate-300"
                    >
                      Verified Bank UTR / RRN
                    </label>
                    <input
                      id="review-verified-utr"
                      type="text"
                      value={actualVerifiedUtr}
                      onChange={(e) => setActualVerifiedUtr(e.target.value)}
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 font-mono-num text-xs text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="review-received-amount"
                      className="block text-[11px] font-medium text-slate-300"
                    >
                      Actual Received Amount (₹)
                    </label>
                    <input
                      id="review-received-amount"
                      type="number"
                      step="0.01"
                      min="0"
                      value={receivedAmountInr}
                      onChange={(e) => setReceivedAmountInr(e.target.value)}
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 font-mono-num text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="review-note-input"
                    className="block text-[11px] font-medium text-slate-300"
                  >
                    Note (optional)
                  </label>
                  <input
                    id="review-note-input"
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="e.g. Matched in HDFC bank statement"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white placeholder:text-slate-500"
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/15 bg-[#050816] p-3 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={bankRecordChecked}
                    onChange={(e) => setBankRecordChecked(e.target.checked)}
                    className="mt-0.5 shrink-0"
                  />
                  <span>
                    I checked the actual bank or payment-provider record and confirmed this exact
                    amount and transaction reference.
                  </span>
                </label>
              </div>

              <div className="mt-5 flex flex-wrap justify-end gap-2">
                {getStatusGroup(selectedTx.status) === 'VERIFIED' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReviewDecision('reverse')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reverse / Refund</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReviewDecision('reject')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReviewDecision('approve')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-[#050816] hover:bg-emerald-400 disabled:opacity-60"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Approve &amp; Activate PRO</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
