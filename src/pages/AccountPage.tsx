import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudOff,
  Copy,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { RecoveryCodeRevealCard } from '../components/account/RecoveryCodeRevealCard.tsx';
import { AppShell } from '../components/layout/AppShell.tsx';
import { ModalPortal } from '../components/ui/ModalPortal.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { useSubscription } from '../hooks/useSubscription.tsx';
import {
  fetchAccountRecoveryStatus,
  regenerateRecoveryCodeClient,
} from '../services/authClient.ts';
import type { AccountRecoveryStatus } from '../types/pratibha.ts';

type AuthTab = 'login' | 'register' | 'reset';

export default function AccountPage() {
  const {
    user,
    authLoading,
    syncStatus,
    lastSyncedAt,
    syncError,
    register,
    login,
    logout,
    resetPassword,
    changePassword,
    syncNow,
  } = useAuth();
  const { state, updateDisplayName } = usePratibhaStore();
  const { subscription } = useSubscription();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('login');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Forms
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(state.user?.displayName ?? '');
  const [role, setRole] = useState<'student' | 'educator'>('student');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Issued Recovery Code Modal/Banner (shown once after register or regenerate)
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState<string | null>(null);
  const [issuedAccountId, setIssuedAccountId] = useState<string | null>(null);
  const [issuedIsReplacement, setIssuedIsReplacement] = useState(false);

  // Account Recovery Section state
  const [recoveryStatus, setRecoveryStatus] = useState<AccountRecoveryStatus | null>(null);
  const [copiedAccountId, setCopiedAccountId] = useState(false);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [regenPassword, setRegenPassword] = useState('');
  const [regenBusy, setRegenBusy] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);

  // Profile / Change Password when signed in
  const [profileName, setProfileName] = useState(user?.displayName ?? state.user?.displayName ?? '');
  const [currentPw, setCurrentPw] = useState('');
  const [nextPw, setNextPw] = useState('');

  React.useEffect(() => {
    if (!user) {
      setRecoveryStatus(null);
      return;
    }
    let active = true;
    setProfileName(user.displayName || state.user?.displayName || '');
    fetchAccountRecoveryStatus()
      .then((status) => {
        if (active) setRecoveryStatus(status);
      })
      .catch(() => {
        // leave fallback using user.accountId
      });
    return () => {
      active = false;
    };
  }, [user, state.user?.displayName]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const signedInUser = await login({ email, password });
      setPassword('');
      if (signedInUser.role === 'owner') {
        navigate('/owner', { replace: true });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await register({ email, password, displayName, role });
      setIssuedAccountId(res.user.accountId);
      setIssuedRecoveryCode(res.recoveryCode);
      setIssuedIsReplacement(false);
      setPassword('');
      setProfileName(displayName || email.split('@')[0]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register account right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await resetPassword({
        email,
        recoveryCode: recoveryCodeInput,
        newPassword: newPasswordInput,
      });
      setInfoMsg('Password reset complete. You can now log in with your new password.');
      setRecoveryCodeInput('');
      setNewPasswordInput('');
      setTab('login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    updateDisplayName(profileName);
    setInfoMsg('Display name updated and queued for cloud sync.');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await changePassword({ currentPassword: currentPw, newPassword: nextPw });
      setCurrentPw('');
      setNextPw('');
      setInfoMsg('Password changed successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAccountId = async () => {
    const idToCopy = recoveryStatus?.accountId || user?.accountId || '';
    if (!idToCopy) return;
    try {
      await navigator.clipboard.writeText(idToCopy);
      setCopiedAccountId(true);
      window.setTimeout(() => setCopiedAccountId(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleRegenerateRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegenError(null);
    setRegenBusy(true);
    try {
      const res = await regenerateRecoveryCodeClient({ currentPassword: regenPassword });
      setRecoveryStatus(res.status);
      setIssuedAccountId(res.status.accountId || user?.accountId || '');
      setIssuedRecoveryCode(res.recoveryCode);
      setIssuedIsReplacement(true);
      setRegenPassword('');
      setShowRegenModal(false);
      setInfoMsg('New recovery code created. Your previous recovery code has been revoked.');
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : 'Unable to generate a new recovery code.');
    } finally {
      setRegenBusy(false);
    }
  };

  const displayedAccountId = recoveryStatus?.accountId || user?.accountId || '';
  const hasVerifiedPro =
    subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  return (
    <AppShell
      title="Account & Cloud Sync"
      subtitle="Create a PRATIBHA account to save Skill DNA, missions, Prooffolio, and Pro studio work across devices."
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {issuedRecoveryCode && (
          <RecoveryCodeRevealCard
            accountId={issuedAccountId || displayedAccountId}
            recoveryCode={issuedRecoveryCode}
            isReplacement={issuedIsReplacement}
            onAcknowledge={() => {
              setIssuedRecoveryCode(null);
              setIssuedIsReplacement(false);
            }}
          />
        )}

        {authLoading ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-[#0B1024] dark:text-slate-300">
            Checking account session...
          </section>
        ) : !user ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] sm:p-8">
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg(null);
                }}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
                  tab === 'login'
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-slate-300 text-slate-700 dark:border-white/15 dark:text-slate-300'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Log In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg(null);
                }}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
                  tab === 'register'
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-slate-300 text-slate-700 dark:border-white/15 dark:text-slate-300'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('reset');
                  setErrorMsg(null);
                }}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
                  tab === 'reset'
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-slate-300 text-slate-700 dark:border-white/15 dark:text-slate-300'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Reset Password</span>
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3.5 text-xs text-cyan-800 dark:text-cyan-200"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
                <span>{infoMsg}</span>
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={(e) => void handleLogin(e)} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="acc-login-email" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Email address
                  </label>
                  <input
                    id="acc-login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="acc-login-pw" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-semibold text-violet-600 hover:underline dark:text-cyan-300"
                    >
                      Forgot Password?
                    </Link>
                  </div>
                  <input
                    id="acc-login-pw"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Log In &amp; Sync Workspace</span>
                  </button>
                  <Link
                    to="/forgot-password"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-cyan-200 dark:hover:bg-white/5"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Recover Account</span>
                  </Link>
                </div>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={(e) => void handleRegister(e)} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="acc-reg-name" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                      Display Name
                    </label>
                    <input
                      id="acc-reg-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={60}
                      placeholder="e.g. Ananya"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="acc-reg-role" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                      Account Role
                    </label>
                    <select
                      id="acc-reg-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value === 'educator' ? 'educator' : 'student')}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                    >
                      <option value="student">Student / Learner</option>
                      <option value="educator">Teacher / School Coordinator</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="acc-reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Email address
                  </label>
                  <input
                    id="acc-reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="acc-reg-pw" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Password (min 8 characters, with at least 1 letter and 1 number)
                  </label>
                  <input
                    id="acc-reg-pw"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your current local missions, Skill DNA, and Prooffolio drafts will sync into your
                  new account automatically.
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Create Account &amp; Get Recovery Code</span>
                </button>
              </form>
            )}

            {tab === 'reset' && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 text-xs leading-relaxed text-cyan-900 dark:text-cyan-100">
                  <p className="font-semibold">Use Your PRATIBHA Account ID &amp; Private Recovery Code</p>
                  <p className="mt-1">
                    Password resets now use our dedicated 2-step verification page with your unique{' '}
                    <code className="font-mono-num">PRA-XXXX-XXXX</code> Account ID and single-use recovery code.
                  </p>
                </div>
                <Link
                  to="/forgot-password"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Open Secure Password Recovery Page</span>
                </Link>

                <details className="pt-2 text-xs text-slate-500 dark:text-slate-400">
                  <summary className="cursor-pointer font-medium hover:text-cyan-300">
                    Legacy reset using email &amp; older recovery code
                  </summary>
                  <form onSubmit={(e) => void handleResetPassword(e)} className="mt-4 space-y-4">
                    <div>
                      <label htmlFor="acc-reset-email" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                        Email address
                      </label>
                      <input
                        id="acc-reset-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-reset-code" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                        Account Recovery Code
                      </label>
                      <input
                        id="acc-reset-code"
                        type="text"
                        required
                        value={recoveryCodeInput}
                        onChange={(e) => setRecoveryCodeInput(e.target.value)}
                        placeholder="PRTB-XXXX-XXXX-XXXX-XXXX"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-reset-pw" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                        New Password
                      </label>
                      <input
                        id="acc-reset-pw"
                        type="password"
                        required
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 px-6 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 dark:text-white dark:hover:bg-white/5 disabled:opacity-60"
                    >
                      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>Reset Password</span>
                    </button>
                  </form>
                </details>
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Signed In Overview & Sync */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                    {user.role === 'owner'
                      ? 'Verified Owner Account (Role: owner)'
                      : user.role === 'educator'
                        ? 'Teacher / School Coordinator'
                        : 'Student Account'}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                    {user.displayName || user.email}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                  {displayedAccountId && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Account ID:
                      </span>
                      <code
                        data-testid="profile-account-id"
                        className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono-num text-xs font-bold tracking-wider text-cyan-700 dark:text-cyan-200"
                      >
                        {displayedAccountId}
                      </code>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {user.role === 'owner' && (
                    <Link
                      to="/owner"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                    >
                      <span>Open Owner Console</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void syncNow()}
                    disabled={syncStatus === 'syncing'}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-200"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                    />
                    <span>{syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Log Out</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {syncStatus === 'sync-error' ? (
                      <CloudOff className="h-4 w-4 text-rose-400" />
                    ) : (
                      <Cloud className="h-4 w-4 text-cyan-400" />
                    )}
                    <span>Cloud Persistence Status</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {syncStatus === 'synced'
                      ? 'Synced with Server Database'
                      : syncStatus === 'syncing'
                        ? 'Saving Changes...'
                        : syncStatus === 'sync-error'
                          ? 'Sync Error — Saved Locally Only'
                          : 'Local Only'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {lastSyncedAt
                      ? `Last synced: ${new Date(lastSyncedAt).toLocaleString()}`
                      : 'Changes sync automatically whenever you edit missions or projects.'}
                  </p>
                  {syncError && <p className="mt-1 text-xs text-rose-400">{syncError}</p>}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Account Membership
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {hasVerifiedPro ? 'PRATIBHA PRO (Active)' : 'FREE PLAN'}
                  </p>
                  <Link
                    to="/subscription"
                    className="mt-2 inline-block text-xs font-semibold text-violet-600 hover:underline dark:text-cyan-300"
                  >
                    Manage Subscription &amp; Billing
                  </Link>
                </div>
              </div>
            </section>

            {/* Account Recovery Section */}
            <section
              aria-labelledby="account-recovery-heading"
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-cyan-400/25 dark:bg-[#0B1024]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED]/25 to-[#0891B2]/25 text-cyan-400">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h2
                      id="account-recovery-heading"
                      className="font-display text-lg font-bold text-slate-900 dark:text-white"
                    >
                      Account Recovery
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Permanent Account ID and single-use private recovery code settings.
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    recoveryStatus?.recoveryStatus === 'used'
                      ? 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
                      : recoveryStatus?.recoveryStatus === 'revoked'
                        ? 'border border-rose-400/40 bg-rose-500/15 text-rose-200'
                        : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {recoveryStatus?.recoveryStatus === 'used'
                      ? 'Used — Generate New Code'
                      : recoveryStatus?.recoveryStatus === 'revoked'
                        ? 'Revoked — Generate New Code'
                        : 'Recovery Code Active'}
                  </span>
                </span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    PRATIBHA Account ID (Permanent)
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <code
                      data-testid="recovery-section-account-id"
                      className="font-mono-num text-base font-bold tracking-wider text-slate-900 dark:text-cyan-200"
                    >
                      {displayedAccountId || 'Pending'}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyAccountId()}
                      disabled={!displayedAccountId}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 disabled:opacity-50"
                    >
                      {copiedAccountId ? (
                        <Check className="h-3.5 w-3.5 text-cyan-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedAccountId ? 'Copied' : 'Copy Account ID'}</span>
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    This ID is unique to your account and never changes. It cannot be used alone to
                    reset your password.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Private Recovery Code Status
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {recoveryStatus?.recoveryStatus === 'used'
                      ? 'Previously used — please generate a replacement'
                      : recoveryStatus?.recoveryStatus === 'revoked'
                        ? 'Revoked — please generate a replacement'
                        : 'Protected (hashed & hidden for security)'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Code version #{recoveryStatus?.recoveryVersion ?? 1}
                    {recoveryStatus?.recoveryGeneratedAt
                      ? ` · Issued ${new Date(recoveryStatus.recoveryGeneratedAt).toLocaleDateString()}`
                      : ''}
                    {recoveryStatus?.recoveryUsedAt
                      ? ` · Used ${new Date(recoveryStatus.recoveryUsedAt).toLocaleDateString()}`
                      : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRegenPassword('');
                      setRegenError(null);
                      setShowRegenModal(true);
                    }}
                    className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Generate New Recovery Code</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 dark:text-amber-300" />
                <div>
                  <p className="font-semibold">Security Instructions</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px]">
                    <li>Your existing recovery code is stored only as a secure hash and can never be displayed again.</li>
                    <li>Generating a replacement code requires your current password and permanently revokes the previous code.</li>
                    <li>Each recovery code is single-use. Store it offline in a private place and never share it with anyone.</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Profile & Password Management */}
            <div className="grid gap-6 md:grid-cols-2">
              <form
                onSubmit={handleSaveProfile}
                className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]"
              >
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Profile Settings
                </h3>
                <div className="mt-4 space-y-3">
                  <label htmlFor="acc-prof-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Display Name
                  </label>
                  <input
                    id="acc-prof-name"
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    maxLength={60}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    Save Name
                  </button>
                </div>
              </form>

              <form
                onSubmit={(e) => void handleChangePassword(e)}
                className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]"
              >
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Change Password
                </h3>
                <div className="mt-4 space-y-3">
                  <input
                    type="password"
                    required
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="Current password"
                    aria-label="Current password"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                  <input
                    type="password"
                    required
                    value={nextPw}
                    onChange={(e) => setNextPw(e.target.value)}
                    placeholder="New password (min 8 chars + number)"
                    aria-label="New password"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>

            {(errorMsg || infoMsg) && (
              <div
                role="status"
                className={`rounded-xl border p-3.5 text-xs ${
                  errorMsg
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                }`}
              >
                {errorMsg || infoMsg}
              </div>
            )}
          </>
        )}
      </div>

      {/* Password-Confirmed Recovery Code Regeneration Modal */}
      {showRegenModal && (
        <ModalPortal
          ariaLabelledBy="regen-recovery-title"
          backdropClassName="bg-black/80 backdrop-blur-sm"
          onClose={() => {
            if (!regenBusy) setShowRegenModal(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-cyan-400/35 bg-[#080C1F] text-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h2 id="regen-recovery-title" className="font-display text-lg font-bold text-white">
                  Generate New Recovery Code
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Confirm your identity to replace your private recovery code.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close recovery code dialog"
                onClick={() => setShowRegenModal(false)}
                disabled={regenBusy}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleRegenerateRecoveryCode(e)} className="space-y-4 p-5">
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
                Your previous recovery code will be permanently revoked as soon as the new code is
                generated. Save the new code immediately — it will only be shown once.
              </div>

              <div>
                <label
                  htmlFor="regen-current-password"
                  className="block text-xs font-medium text-slate-200"
                >
                  Confirm Current Password
                </label>
                <input
                  id="regen-current-password"
                  type="password"
                  required
                  value={regenPassword}
                  onChange={(e) => setRegenPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/15 bg-[#050816] px-3.5 text-sm text-white"
                />
              </div>

              {regenError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{regenError}</span>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowRegenModal(false)}
                  disabled={regenBusy}
                  className="min-h-[40px] rounded-lg border border-white/15 px-4 text-xs font-semibold text-slate-200 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={regenBusy}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                >
                  {regenBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Confirm &amp; Generate</span>
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </AppShell>
  );
}
