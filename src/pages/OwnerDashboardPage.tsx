import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BookCheck,
  BookOpen,
  Check,
  Clock,
  Copy,
  CreditCard,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Radio,
  RefreshCw,
  Search,
  SearchCheck,
  Settings2,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Smartphone,
  Store,
  Tag,
  Users,
  XCircle,
} from 'lucide-react';
import { OwnerAnalyticsTab } from '../components/owner/OwnerAnalyticsTab.tsx';
import { OwnerCaseStudyTab } from '../components/owner/OwnerCaseStudyTab.tsx';
import { OwnerCouponManagementTab } from '../components/owner/OwnerCouponManagementTab.tsx';
import { OwnerIntegrationsPanel } from '../components/owner/OwnerIntegrationsPanel.tsx';
import { OwnerPlatformOpsTab } from '../components/owner/OwnerPlatformOpsTab.tsx';
import { OwnerLiveControlTab } from '../components/owner/OwnerLiveControlTab.tsx';
import { OwnerOverviewTab } from '../components/owner/OwnerOverviewTab.tsx';
import { OwnerPratibhaPayTab } from '../components/owner/OwnerPratibhaPayTab.tsx';
import { OwnerPulseManagementTab } from '../components/owner/OwnerPulseManagementTab.tsx';
import { OwnerQuestionModerationTab } from '../components/owner/OwnerQuestionModerationTab.tsx';
import { OwnerSeoTab } from '../components/owner/OwnerSeoTab.tsx';
import { OwnerSkillManagementTab } from '../components/owner/OwnerSkillManagementTab.tsx';
import { OwnerMarketplaceTab } from '../components/owner/OwnerMarketplaceTab.tsx';
import { OwnerVisitorAnalyticsTab } from '../components/owner/OwnerVisitorAnalyticsTab.tsx';
import { formatInr } from '../lib/pricingAndCouponRules.ts';
import {
  computeRemainingBreakdown,
  formatExactUtcOrIstTimestamp,
  formatSubscriptionPlanLabel,
  getEffectiveServerNowMs,
  getNormalizedSubscriptionBadgeStatus,
} from '../lib/subscriptionCountdown.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import { validateOwnerPasscodeInput } from '../lib/subscriptionRules.ts';
import {
  fetchOwnerAuthState,
  fetchOwnerDashboard,
  loginOwnerPasscode,
  logoutOwnerSession,
  reviewOwnerUpiProof,
  revokeOwnerSubscriberAccess,
  setupOwnerPasscode,
  verifyOwnerSession,
} from '../services/ownerClient.ts';
import type { OwnerAuthState, OwnerDashboardData } from '../types/pratibha.ts';

type ProofFilter = 'all' | 'pending' | 'approved' | 'rejected';
type OwnerTabId = 'overview' | 'ops' | 'skills' | 'marketplace' | 'live' | 'moderation' | 'cases' | 'analytics' | 'visitors' | 'pratibha_pay' | 'billing' | 'coupons' | 'pulse' | 'seo' | 'integrations';

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return '—';
  return new Date(parsed).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function OwnerDashboardPage() {
  const { user: appUser, logout: logoutAccount, refreshUser } = useAuth();

  // Auth token stays strictly in React memory (never persisted in localStorage/sessionStorage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [authState, setAuthState] = useState<OwnerAuthState | null>(null);
  const [dashboard, setDashboard] = useState<OwnerDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState<OwnerTabId>('overview');

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [setupRecoveryCode, setSetupRecoveryCode] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [explicitlyLocked, setExplicitlyLocked] = useState(false);

  // Login / Setup Form State
  const [displayNameInput, setDisplayNameInput] = useState('PRATIBHA Owner');
  const [ownerEmailInput, setOwnerEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');

  // Billing Filters & Actions
  const [proofFilter, setProofFilter] = useState<ProofFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [rejectingProofId, setRejectingProofId] = useState<string | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [revokingSubscriberId, setRevokingSubscriberId] = useState<string | null>(null);
  const ownerClockAnchorRef = React.useRef<{ serverMs: number; perfMs: number } | null>(null);
  const [ownerServerNowMs, setOwnerServerNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!dashboard?.serverTime) return;
    const parsed = Date.parse(dashboard.serverTime);
    if (!Number.isFinite(parsed)) return;
    const perfNow = typeof performance !== 'undefined' ? performance.now() : 0;
    ownerClockAnchorRef.current = { serverMs: parsed, perfMs: perfNow };
    setOwnerServerNowMs(parsed);
  }, [dashboard?.serverTime]);

  useEffect(() => {
    if (activeTab !== 'billing' || !dashboard?.subscribers.length) return;
    const tick = () => {
      const anchor = ownerClockAnchorRef.current;
      if (anchor) {
        const perfNow = typeof performance !== 'undefined' ? performance.now() : anchor.perfMs;
        setOwnerServerNowMs(
          getEffectiveServerNowMs({
            serverTimeMs: anchor.serverMs,
            anchorPerfMs: anchor.perfMs,
            currentPerfMs: perfNow,
          }),
        );
      } else {
        setOwnerServerNowMs(Date.now());
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeTab, dashboard?.subscribers.length]);

  const loadAuthState = useCallback(async () => {
    setCheckingAuth(true);
    setError(null);
    try {
      const state = await fetchOwnerAuthState();
      setAuthState(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check owner access.');
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    void loadAuthState();
  }, [loadAuthState, appUser?.id, appUser?.role]);

  const loadDashboardWithToken = useCallback(async (token: string) => {
    setBusy(true);
    setError(null);
    try {
      const data = await fetchOwnerDashboard(token);
      setDashboard(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load owner dashboard.';
      setError(msg);
      if (
        msg.toLowerCase().includes('authentication') ||
        msg.toLowerCase().includes('expired') ||
        msg.toLowerCase().includes('denied') ||
        msg.toLowerCase().includes('required')
      ) {
        setOwnerToken(null);
        setDashboard(null);
      }
    } finally {
      setBusy(false);
    }
  }, []);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const clean = passcodeInput.trim();
    const strength = validateOwnerPasscodeInput(clean);
    if (!strength.ok) {
      setError((strength as { ok: false; error: string }).error);
      return;
    }
    if (clean !== confirmPasscodeInput.trim()) {
      setError('Passwords do not match. Please re-enter the exact same password.');
      return;
    }
    setExplicitlyLocked(false);

    setBusy(true);
    try {
      const res = await setupOwnerPasscode(
        clean,
        undefined,
        displayNameInput.trim() || 'PRATIBHA Owner',
      );
      setOwnerToken(res.ownerToken);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setSetupRecoveryCode(res.recoveryCode ?? null);
      setAuthState({
        requiresSetup: false,
        envManaged: res.envManaged,
        ownerEmailConfigured: true,
        ownerInitialized: true,
        accessDeniedForCurrentUser: false,
        authenticatedOwner: {
          email: res.ownerEmail,
          displayName: res.user?.displayName || displayNameInput.trim() || 'PRATIBHA Owner',
          role: 'owner',
        },
      });
      await loadDashboardWithToken(res.ownerToken);
      await refreshUser();
      setNotice(
        `Owner identity verified: ${res.ownerEmail} (Role: ${res.verifiedRole ?? 'owner'}). Save your recovery code below.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize owner account.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const email = ownerEmailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Enter your owner account email address.');
      return;
    }
    if (!passcodeInput) {
      setError('Enter your private owner password.');
      return;
    }

    setExplicitlyLocked(false);
    setBusy(true);
    try {
      const res = await loginOwnerPasscode(passcodeInput, email);
      setOwnerToken(res.ownerToken);
      setPasscodeInput('');
      await loadDashboardWithToken(res.ownerToken);
      await refreshUser();
      setNotice(
        `Owner verification confirmed for ${res.ownerEmail} (Role: ${res.verifiedRole ?? 'owner'}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect owner credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAuthenticatedOwner = useCallback(async () => {
    setExplicitlyLocked(false);
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await verifyOwnerSession();
      setOwnerToken(res.ownerToken);
      await loadDashboardWithToken(res.ownerToken);
      setNotice(
        `Owner identity confirmed via server-side role verification: ${res.ownerEmail} (Role: ${res.verifiedRole}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm owner verification.');
    } finally {
      setBusy(false);
    }
  }, [loadDashboardWithToken]);

  // Auto-unlock Owner Console immediately when authenticated as the exclusive verified owner
  useEffect(() => {
    if (
      !checkingAuth &&
      authState?.authenticatedOwner &&
      !ownerToken &&
      !explicitlyLocked &&
      !error &&
      !busy
    ) {
      void handleConfirmAuthenticatedOwner();
    }
  }, [
    checkingAuth,
    authState?.authenticatedOwner,
    ownerToken,
    explicitlyLocked,
    error,
    busy,
    handleConfirmAuthenticatedOwner,
  ]);

  const handleLockConsole = async (fullLogout = false) => {
    const token = ownerToken;
    setExplicitlyLocked(true);
    setOwnerToken(null);
    setDashboard(null);
    setSetupRecoveryCode(null);
    setPasscodeInput('');
    setConfirmPasscodeInput('');
    setRejectingProofId(null);
    setRejectionReasonInput('');
    setRevokingSubscriberId(null);
    setNotice(null);
    setError(null);
    if (fullLogout) {
      setAuthState((prev) => (prev ? { ...prev, authenticatedOwner: null } : prev));
    }
    if (token) {
      await logoutOwnerSession(token, { fullLogout }).catch(() => {});
    }
    if (fullLogout) {
      await logoutAccount().catch(() => {});
    }
    await loadAuthState();
  };

  const handleReviewProof = async (
    proofId: string,
    decision: 'approve' | 'reject',
    rejectionReason?: string,
  ) => {
    if (!ownerToken) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await reviewOwnerUpiProof({
        ownerToken,
        proofId,
        decision,
        rejectionReason,
      });
      setDashboard(res.dashboard);
      setRejectingProofId(null);
      setRejectionReasonInput('');
      setNotice(
        decision === 'approve'
          ? `Approved UTR ${res.proof.utr} — PRATIBHA PRO is now active for that subscriber.`
          : `Rejected UTR ${res.proof.utr}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review UPI submission.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeSubscriber = async (subscriberId: string) => {
    if (!ownerToken) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await revokeOwnerSubscriberAccess({ ownerToken, subscriberId });
      setDashboard(updated);
      setRevokingSubscriberId(null);
      setNotice(`Revoked Pro access for ${subscriberId}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke subscriber access.');
    } finally {
      setBusy(false);
    }
  };

  const filteredProofs = useMemo(() => {
    if (!dashboard) return [];
    const q = searchQuery.trim().toLowerCase();
    return dashboard.upiProofs.filter((proof) => {
      if (proofFilter !== 'all' && proof.status !== proofFilter) return false;
      if (!q) return true;
      return (
        proof.utr.toLowerCase().includes(q) ||
        proof.payerName.toLowerCase().includes(q) ||
        proof.payerApp.toLowerCase().includes(q) ||
        proof.subscriberId.toLowerCase().includes(q)
      );
    });
  }, [dashboard, proofFilter, searchQuery]);

  // Explicit Access Denied page for signed-in non-owner users
  if (authState?.accessDeniedForCurrentUser) {
    return (
      <div className="min-h-screen bg-[#050816] text-[#F8FAFC]">
        <header className="border-b border-white/10 bg-[#050816]/95">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300">
                <ShieldBan className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-sm font-bold tracking-wide text-white">PRATIBHA</p>
                <p className="text-[11px] text-slate-400">Restricted Area</p>
              </div>
            </div>

            <Link
              to="/"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to PRATIBHA</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-20 sm:px-6">
          <section className="rounded-2xl border border-rose-500/35 bg-[#080C1F] p-7 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300">
              <ShieldBan className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-white">Access Denied</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {appUser?.email ? (
                <>
                  Signed in as <span className="font-semibold text-white">{appUser.email}</span> (Role:{' '}
                  <span className="font-semibold text-slate-200">{appUser.role}</span>). This console is
                  exclusively reserved for the verified PRATIBHA owner account.
                </>
              ) : (
                'This console is exclusively reserved for the verified PRATIBHA platform owner account. Student, educator, and subscriber accounts cannot access owner operations or moderation controls.'
              )}
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                to="/dashboard"
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#7C3AED] px-5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
              >
                Go to Your Dashboard
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logoutAccount();
                  void loadAuthState();
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out Account</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // Locked / Auth Gate Screen (shows ZERO metrics, subscribers, sessions, or payment data)
  if (!ownerToken || !dashboard) {
    return (
      <div className="min-h-screen bg-[#050816] text-[#F8FAFC]">
        <header className="border-b border-white/10 bg-[#050816]/95">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C3AED]/20 text-cyan-300">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-sm font-bold tracking-wide text-white">PRATIBHA</p>
                <p className="text-[11px] text-slate-400">Private Owner Console</p>
              </div>
            </div>

            <Link
              to="/"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to PRATIBHA</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
          <section className="rounded-2xl border border-violet-500/35 bg-[#080C1F] p-6 shadow-[0_0_50px_-20px_rgba(124,58,237,0.45)] sm:p-7">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <ShieldCheck className="h-4 w-4" />
              <span>Owner-Only Access</span>
            </div>

            {checkingAuth ? (
              <div className="py-8 text-center text-sm text-slate-300">
                Checking server-side owner verification...
              </div>
            ) : authState?.requiresSetup ? (
              <>
                <h1 className="mt-3 font-display text-2xl font-bold text-white">
                  First-Time Owner Setup
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Initialize the exclusive PRATIBHA owner account on the server and set your private
                  password. Public signup can never create or claim this identity.
                </p>

                <div className="mt-4 rounded-xl border border-cyan-400/30 bg-[#050816] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Configured Owner Email</span>
                    <span className="font-mono-num font-semibold text-cyan-300">
                      {authState?.ownerEmailConfigured
                        ? 'Configured on server (OWNER_EMAIL)'
                        : 'Not configured via OWNER_EMAIL'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-slate-400">Assigned Server Role</span>
                    <span className="rounded bg-[#7C3AED]/25 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-violet-200">
                      owner
                    </span>
                  </div>
                </div>

                <form onSubmit={(e) => void handleSetupSubmit(e)} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="owner-setup-name"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Owner Display Name
                    </label>
                    <input
                      id="owner-setup-name"
                      type="text"
                      maxLength={60}
                      value={displayNameInput}
                      onChange={(e) => setDisplayNameInput(e.target.value)}
                      placeholder="PRATIBHA Owner"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="owner-setup-passcode"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Create Private Password *
                    </label>
                    <input
                      id="owner-setup-passcode"
                      type="password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="owner-setup-confirm"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Confirm Private Password *
                    </label>
                    <input
                      id="owner-setup-confirm"
                      type="password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={confirmPasscodeInput}
                      onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                      placeholder="Re-enter your private password"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>{busy ? 'Initializing Owner Account...' : 'Initialize Owner Account'}</span>
                  </button>
                </form>
              </>
            ) : authState?.authenticatedOwner ? (
              <>
                <h1 className="mt-3 font-display text-2xl font-bold text-white">
                  Owner Identity Verified
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Your signed-in account matches the verified platform owner identity and server role.
                  Confirm to issue a temporary 2-hour Owner Console session.
                </p>

                <div className="mt-4 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-emerald-200">
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span>Authenticated Account Verified</span>
                  </div>
                  <p className="mt-2 font-mono-num text-white">
                    {authState.authenticatedOwner.email}
                  </p>
                  <p className="mt-1 text-slate-300">
                    Name: {authState.authenticatedOwner.displayName} · Role:{' '}
                    <span className="font-mono-num font-semibold text-cyan-300">
                      {authState.authenticatedOwner.role}
                    </span>
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmAuthenticatedOwner()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{busy ? 'Confirming...' : 'Confirm & Enter Owner Console'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await logoutAccount();
                      void loadAuthState();
                    }}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:border-white/30 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out Account</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <h1 className="mt-3 font-display text-2xl font-bold text-white">
                  Sign In to Owner Console
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {authState?.envManaged
                    ? 'Authenticate with your verified platform owner identity and server secret to manage PRATIBHA LIVE, AI moderation, and billing.'
                    : 'Authenticate with your verified platform owner account email and private password to confirm owner role access.'}
                </p>

                <form onSubmit={(e) => void handleLoginSubmit(e)} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="owner-login-email"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Owner Account Email *
                    </label>
                    <input
                      id="owner-login-email"
                      type="email"
                      required
                      value={ownerEmailInput}
                      onChange={(e) => setOwnerEmailInput(e.target.value)}
                      placeholder="owner@yourdomain.com"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="owner-login-passcode"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Private Owner Password *
                      </label>
                      <Link
                        to="/forgot-password"
                        className="text-xs font-semibold text-cyan-300 hover:underline"
                      >
                        Forgot Password?
                      </Link>
                    </div>
                    <input
                      id="owner-login-passcode"
                      type="password"
                      required
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="Enter your private password"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4" />
                    <span>{busy ? 'Verifying Identity...' : 'Verify & Unlock Owner Console'}</span>
                  </button>
                </form>
              </>
            )}
          </section>
        </main>
      </div>
    );
  }

  const tabs: Array<{
    id: OwnerTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'ops', label: 'Platform Ops', icon: Users },
    { id: 'skills', label: 'Skill Library', icon: BookOpen },
    { id: 'marketplace', label: 'Shop Marketplace', icon: Store },
    {
      id: 'live',
      label: 'Live Control',
      icon: Radio,
      badge: dashboard.overview.activeLiveNowCount || undefined,
    },
    {
      id: 'moderation',
      label: 'Q&A Review',
      icon: MessageSquare,
      badge: dashboard.overview.questionsNeedsReview || undefined,
    },
    {
      id: 'cases',
      label: 'Case Studies',
      icon: BookCheck,
      badge: dashboard.caseStudies.filter((c) => c.ownerStatus === 'private' && c.creatorPublicPermission).length || undefined,
    },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'visitors', label: 'Visitor Analytics', icon: Activity },
    {
      id: 'pratibha_pay',
      label: 'Payment Gateway',
      icon: CreditCard,
    },
    {
      id: 'billing',
      label: 'UPI & Billing',
      icon: IndianRupee,
      badge: dashboard.pendingUpiCount || undefined,
    },
    {
      id: 'coupons',
      label: 'Coupon Management',
      icon: Tag,
    },
    {
      id: 'pulse',
      label: 'Pulse',
      icon: Bell,
    },
    {
      id: 'seo',
      label: 'SEO',
      icon: SearchCheck,
    },
    {
      id: 'integrations',
      label: 'Integrations',
      icon: Settings2,
    },
  ];

  // Unlocked Owner Dashboard
  return (
    <div className="min-h-screen bg-[#050816] text-[#F8FAFC]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#050816]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/35">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-base font-bold text-white sm:text-lg">
                  PRATIBHA Owner Dashboard
                </h1>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-200">
                  Verified Owner · Role: owner
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono-num">
                {dashboard.ownerEmail || 'Verified owner'} · Session expires {formatDateTime(dashboard.sessionExpiresAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadDashboardWithToken(ownerToken)}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>

            <Link
              to="/earning-hub?tab=live"
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Public Live</span>
            </Link>

            <button
              type="button"
              onClick={() => void handleLockConsole(false)}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Lock Console</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLockConsole(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-200 ring-1 ring-rose-500/40 hover:bg-rose-500/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>

        {/* Single-line SaaS Navigation Tabs */}
        <nav
          aria-label="Owner console sections"
          className="mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6 lg:flex-wrap lg:overflow-visible"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-white/10 bg-[#080C1F] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="rounded bg-cyan-400/20 px-1.5 py-0.5 font-mono-num text-[10px] text-cyan-200">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {setupRecoveryCode && (
          <section className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-xs text-emerald-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-emerald-200">
                  Owner Account Initialized &amp; Recovery Code Generated
                </p>
                <p className="mt-1 text-emerald-100/90">
                  Save this one-time recovery code safely in case you ever need to reset your private owner password on{' '}
                  <span className="font-mono-num font-semibold">/account</span>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <code className="rounded-lg border border-emerald-400/35 bg-[#050816] px-3 py-1.5 font-mono-num text-sm font-bold text-cyan-200">
                  {setupRecoveryCode}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(setupRecoveryCode).then(() => {
                      setCopiedRecovery(true);
                      window.setTimeout(() => setCopiedRecovery(false), 2000);
                    });
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-emerald-400/40 px-3 py-1 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/20"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copiedRecovery ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSetupRecoveryCode(null)}
                  className="underline text-emerald-200 hover:text-white"
                >
                  Saved, hide
                </button>
              </div>
            </div>
          </section>
        )}

        {(error || notice) && (
          <div
            role={error ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              error
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                : 'border-cyan-400/40 bg-cyan-500/10 text-cyan-100'
            }`}
          >
            <span>{error || notice}</span>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setNotice(null);
              }}
              className="underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OwnerOverviewTab dashboard={dashboard} onJumpToTab={setActiveTab} />
        )}

        {activeTab === 'ops' && (
          <OwnerPlatformOpsTab ownerToken={ownerToken} />
        )}

        {activeTab === 'skills' && (
          <OwnerSkillManagementTab ownerToken={ownerToken} />
        )}

        {activeTab === 'live' && (
          <OwnerLiveControlTab
            ownerToken={ownerToken}
            dashboard={dashboard}
            onDashboardChange={setDashboard}
            onError={setError}
            onNotice={setNotice}
          />
        )}

        {activeTab === 'moderation' && (
          <OwnerQuestionModerationTab
            ownerToken={ownerToken}
            dashboard={dashboard}
            onDashboardChange={setDashboard}
            onError={setError}
            onNotice={setNotice}
          />
        )}

        {activeTab === 'cases' && (
          <OwnerCaseStudyTab
            ownerToken={ownerToken}
            dashboard={dashboard}
            onDashboardChange={setDashboard}
            onError={setError}
            onNotice={setNotice}
          />
        )}

        {activeTab === 'analytics' && (
          <OwnerAnalyticsTab
            ownerToken={ownerToken}
            dashboard={dashboard}
            onError={setError}
            onNotice={setNotice}
          />
        )}

        {activeTab === 'visitors' && (
          <OwnerVisitorAnalyticsTab
            ownerToken={ownerToken}
            onError={setError}
          />
        )}

        {activeTab === 'pratibha_pay' && (
          <OwnerPratibhaPayTab
            ownerToken={ownerToken}
            onError={setError}
            onNotice={setNotice}
          />
        )}

        {activeTab === 'coupons' && (
          <OwnerCouponManagementTab
            ownerToken={ownerToken}
            onError={setError}
            onNotice={setNotice}
          />
        )}

        {activeTab === 'pulse' && (
          <OwnerPulseManagementTab
            ownerToken={ownerToken}
            onError={setError}
            onNotice={setNotice}
          />
        )}

        {activeTab === 'seo' && (
          <OwnerSeoTab ownerToken={ownerToken} />
        )}

        {activeTab === 'marketplace' && (
          <OwnerMarketplaceTab ownerToken={ownerToken} />
        )}

        {activeTab === 'integrations' && (
          <OwnerIntegrationsPanel
            getAuthHeaders={() => {
              const headers: Record<string, string> = {};
              if (ownerToken) headers.Authorization = `Bearer ${ownerToken}`;
              return headers;
            }}
          />
        )}

        {activeTab === 'billing' && (
          <div className="space-y-6">
            {/* Executive Billing KPI Cards */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Verified Revenue</span>
                  <IndianRupee className="h-4 w-4 text-cyan-300" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
                  ₹{dashboard.verifiedRevenueInr}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {dashboard.capturedPaymentsCount} verified payment
                  {dashboard.capturedPaymentsCount === 1 ? '' : 's'}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Active Pro Members</span>
                  <Users className="h-4 w-4 text-violet-400" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
                  {dashboard.activeProCount}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Out of {dashboard.totalSubscribers} recorded session
                  {dashboard.totalSubscribers === 1 ? '' : 's'}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Pending UPI Approvals</span>
                  <Clock className="h-4 w-4 text-amber-300" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-amber-300 font-mono-num">
                  {dashboard.pendingUpiCount}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {dashboard.approvedUpiCount} approved · {dashboard.rejectedUpiCount} rejected
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Payout Destination</span>
                  <Smartphone className="h-4 w-4 text-cyan-300" />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-cyan-300 font-mono-num">
                  {dashboard.payoutPhone}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {dashboard.upiId ? `UPI ID: ${dashboard.upiId}` : 'Direct mobile transfer'} ·{' '}
                  {dashboard.envManaged ? 'Env Secret Auth' : 'Claimed Passcode Auth'}
                </p>
              </div>
            </section>

            {/* UPI Payment Proof Verification Queue */}
            <section className="rounded-xl border border-white/10 bg-[#080C1F] p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    UPI UTR Verification Queue
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Match UTR receipts received on <strong className="text-white">{dashboard.payoutPhone}</strong> before unlocking PRATIBHA PRO.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setProofFilter(tab)}
                      className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium capitalize transition-colors ${
                        proofFilter === tab
                          ? 'bg-[#7C3AED] text-white'
                          : 'border border-white/15 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="owner-utr-search" className="sr-only">
                  Search UTR or payer name
                </label>
                <div className="relative max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="owner-utr-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search UTR, payer name, or subscriber..."
                    className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              {filteredProofs.length === 0 ? (
                <p className="mt-5 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                  No UPI submissions match the current filter.
                </p>
              ) : (
                <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full min-w-[740px] text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">UTR Reference</th>
                        <th className="px-4 py-3 font-medium">Payer &amp; App</th>
                        <th className="px-4 py-3 font-medium">Subscriber</th>
                        <th className="px-4 py-3 font-medium">Amount</th>
                        <th className="px-4 py-3 font-medium">Submitted</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {filteredProofs.map((proof) => (
                        <React.Fragment key={proof.id}>
                          <tr className="text-slate-200">
                            <td className="px-4 py-3 font-mono-num font-semibold text-cyan-300">
                              {proof.utr}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-white">{proof.payerName}</div>
                              <div className="text-[11px] text-slate-400">{proof.payerApp}</div>
                            </td>
                            <td className="px-4 py-3 font-mono-num text-[11px] text-slate-400">
                              {proof.subscriberId}
                            </td>
                            <td className="px-4 py-3 font-mono-num">
                              <div className="font-semibold text-white">
                                {formatInr(proof.amountInr, { alwaysShowPaise: true })}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {(proof.billingCycle ?? 'monthly').toUpperCase()}
                                {proof.couponCode ? ` · ${proof.couponCode} (-${proof.discountPercent ?? 0}%)` : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono-num text-[11px] text-slate-400">
                              {formatDateTime(proof.submittedAt)}
                            </td>
                            <td className="px-4 py-3 capitalize">
                              <span
                                className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  proof.status === 'approved'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : proof.status === 'rejected'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {proof.status}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {proof.status === 'pending' ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleReviewProof(proof.id, 'approve')}
                                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-cyan-400 px-2.5 py-1 text-[11px] font-semibold text-[#050816] hover:bg-cyan-300 disabled:opacity-60"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setRejectingProofId(
                                        rejectingProofId === proof.id ? null : proof.id,
                                      );
                                      setRejectionReasonInput('');
                                    }}
                                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-rose-400/40 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/10 disabled:opacity-60"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    <span>Reject</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  {proof.reviewedAt ? formatDateTime(proof.reviewedAt) : 'Reviewed'}
                                </span>
                              )}
                            </td>
                          </tr>

                          {rejectingProofId === proof.id && (
                            <tr className="bg-[#050816]">
                              <td colSpan={7} className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <label htmlFor={`reject-reason-${proof.id}`} className="sr-only">
                                    Rejection reason
                                  </label>
                                  <input
                                    id={`reject-reason-${proof.id}`}
                                    type="text"
                                    value={rejectionReasonInput}
                                    onChange={(e) => setRejectionReasonInput(e.target.value)}
                                    maxLength={160}
                                    placeholder="Optional reason (e.g., UTR not matched in merchant bank credits)"
                                    className="min-h-[36px] min-w-[260px] flex-1 rounded-lg border border-white/15 bg-[#080C1F] px-3 py-1.5 text-xs text-white"
                                  />
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleReviewProof(
                                        proof.id,
                                        'reject',
                                        rejectionReasonInput.trim() || undefined,
                                      )
                                    }
                                    className="min-h-[36px] rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                                  >
                                    Confirm Reject
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRejectingProofId(null)}
                                    className="min-h-[36px] rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Subscribers & Access Control Table */}
            <section className="rounded-xl border border-white/10 bg-[#080C1F] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Subscribers &amp; Billing Records
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Customer account ID, plan duration, activation &amp; expiry dates, status (ACTIVE / EXPIRED / PENDING), and live remaining time synced to server clock.
                  </p>
                </div>
                {dashboard.serverTime && (
                  <span className="font-mono-num text-[11px] text-cyan-300">
                    Server Clock: {formatExactUtcOrIstTimestamp(new Date(ownerServerNowMs).toISOString())}
                  </span>
                )}
              </div>

              {dashboard.subscribers.length === 0 ? (
                <p className="mt-5 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                  No subscriber sessions recorded yet.
                </p>
              ) : (
                <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full min-w-[980px] text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">Customer &amp; Account ID</th>
                        <th className="px-4 py-3 font-medium">Plan</th>
                        <th className="px-4 py-3 font-medium">Activation Date</th>
                        <th className="px-4 py-3 font-medium">Expiry Date</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Remaining Time</th>
                        <th className="px-4 py-3 font-medium">Paid Total</th>
                        <th className="px-4 py-3 font-medium">Owner Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {dashboard.subscribers.map((sub) => {
                        const badgeStatus = getNormalizedSubscriptionBadgeStatus(
                          {
                            plan: sub.plan,
                            status: sub.status,
                            hasProAccess: sub.hasProAccess,
                            isLiveSubscription: sub.plan === 'pro' && sub.mode === 'live',
                            mode: sub.mode,
                            currentPeriodEnd: sub.currentPeriodEnd,
                            pendingUpiProof: sub.hasPendingPayment ? { status: 'pending' } : null,
                          },
                          ownerServerNowMs,
                        );
                        const isLiveActive = badgeStatus === 'ACTIVE';
                        const countdown = isLiveActive
                          ? computeRemainingBreakdown(sub.currentPeriodEnd, ownerServerNowMs)
                          : null;
                        const planText = formatSubscriptionPlanLabel(
                          sub.billingCycle ?? null,
                          isLiveActive,
                        );

                        return (
                          <tr key={sub.subscriberId} className="text-slate-200">
                            <td className="px-4 py-3">
                              <div className="font-medium text-white">
                                {sub.customerName || 'Guest Learner'}
                              </div>
                              <div className="font-mono-num text-[11px] text-cyan-300">
                                {sub.accountId || sub.subscriberId}
                              </div>
                              {sub.customerEmail && (
                                <div className="text-[10px] text-slate-400">
                                  {sub.customerEmail}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  isLiveActive
                                    ? 'bg-cyan-400/20 text-cyan-300'
                                    : 'bg-white/10 text-slate-300'
                                }`}
                              >
                                {planText}
                              </span>
                              <div className="mt-0.5 text-[10px] uppercase text-slate-500">
                                {sub.provider}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono-num text-[11px] text-slate-300">
                              {formatExactUtcOrIstTimestamp(sub.currentPeriodStart)}
                            </td>
                            <td className="px-4 py-3 font-mono-num text-[11px] text-slate-300">
                              {formatExactUtcOrIstTimestamp(sub.currentPeriodEnd)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                                  badgeStatus === 'ACTIVE'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : badgeStatus === 'EXPIRED'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : badgeStatus === 'PENDING'
                                        ? 'bg-amber-500/15 text-amber-300'
                                        : 'bg-white/10 text-slate-300'
                                }`}
                              >
                                {badgeStatus}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono-num text-[11px]">
                              {isLiveActive && countdown ? (
                                <span className="font-semibold text-cyan-300">
                                  {countdown.compact}
                                </span>
                              ) : badgeStatus === 'EXPIRED' ? (
                                <span className="text-rose-300">0d 00h 00m 00s</span>
                              ) : badgeStatus === 'PENDING' ? (
                                <span className="text-amber-300">Awaiting verification</span>
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono-num font-semibold text-white">
                              ₹{sub.totalCapturedInr} ({sub.verifiedPaymentsCount})
                            </td>
                            <td className="px-4 py-3">
                              {isLiveActive ? (
                                revokingSubscriberId === sub.subscriberId ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleRevokeSubscriber(sub.subscriberId)}
                                      className="min-h-[30px] rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                                    >
                                      Confirm Revoke
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRevokingSubscriberId(null)}
                                      className="min-h-[30px] rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-slate-300"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setRevokingSubscriberId(sub.subscriberId)}
                                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-rose-400/40 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/10"
                                  >
                                    <ShieldAlert className="h-3.5 w-3.5" />
                                    <span>Revoke Pro</span>
                                  </button>
                                )
                              ) : (
                                <span className="text-[11px] text-slate-500">Locked</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
