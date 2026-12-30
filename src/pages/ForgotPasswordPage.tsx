import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { CosmicBackground } from '../components/ui/CosmicBackground.tsx';
import {
  buildBusinessMailtoHref,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';
import {
  formatAccountIdInput,
  formatRecoveryCodeInput,
  validateAccountIdFormat,
  validatePasswordPair,
  validateRecoveryCodeFormat,
} from '../lib/authAndSyncRules.ts';
import {
  completeRecoveryChallengeClient,
  verifyRecoveryChallengeClient,
} from '../services/authClient.ts';

type RecoveryStep = 'verify' | 'reset' | 'success';

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export default function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<RecoveryStep>('verify');
  const [accountId, setAccountId] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [showCode, setShowCode] = useState(false);

  const [recoveryToken, setRecoveryToken] = useState('');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [redirectCountdown, setRedirectCountdown] = useState(6);

  // Track short-lived verification session expiry
  useEffect(() => {
    if (step !== 'reset' || !expiresAt) return;
    const tick = () => {
      const left = Date.parse(expiresAt) - Date.now();
      setRemainingMs(left);
      if (left <= 0) {
        setRecoveryToken('');
        setExpiresAt(null);
        setStep('verify');
        setErrorMsg(
          'Your verification session expired. Please re-enter your Account ID and recovery code to continue.',
        );
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [step, expiresAt]);

  // Auto-redirect to login screen after successful reset
  useEffect(() => {
    if (step !== 'success') return;
    const timer = window.setInterval(() => {
      setRedirectCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          navigate('/account', { replace: true });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, navigate]);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const idCheck = validateAccountIdFormat(accountId);
    if (!idCheck.ok) {
      setErrorMsg((idCheck as { ok: false; error: string }).error);
      return;
    }
    const recCheck = validateRecoveryCodeFormat(recoveryCode);
    if (!recCheck.ok) {
      setErrorMsg((recCheck as { ok: false; error: string }).error);
      return;
    }

    setBusy(true);
    try {
      const res = await verifyRecoveryChallengeClient({
        accountId: idCheck.accountId,
        recoveryCode: recCheck.code,
      });
      setRecoveryToken(res.recoveryToken);
      setExpiresAt(res.expiresAt);
      setRecoveryCode('');
      setStep('reset');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Account ID or recovery code could not be verified. Check your details and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const pairCheck = validatePasswordPair(newPassword, confirmPassword);
    if (!pairCheck.ok) {
      setErrorMsg((pairCheck as { ok: false; error: string }).error);
      return;
    }

    setBusy(true);
    try {
      await completeRecoveryChallengeClient({
        recoveryToken,
        newPassword,
        confirmPassword,
      });
      setRecoveryToken('');
      setExpiresAt(null);
      setNewPassword('');
      setConfirmPassword('');
      setStep('success');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to save your new password. Please restart recovery verification.',
      );
    } finally {
      setBusy(false);
    }
  };

  const hasMinLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#050816] text-[#F8FAFC]">
      <CosmicBackground variant="workspace" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-4 py-10 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link
            to="/account"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#080C1F]/90 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/40 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Login</span>
          </Link>
          <Link
            to="/"
            className="font-display text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-200 to-violet-300 bg-clip-text text-transparent"
          >
            PRATIBHA
          </Link>
        </div>

        <section className="rounded-2xl border border-white/12 bg-[#0B1024]/95 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          {/* Header */}
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED]/30 to-[#0891B2]/30 text-cyan-300 ring-1 ring-white/10">
              {step === 'success' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-300" />
              ) : step === 'reset' ? (
                <Lock className="h-5 w-5 text-cyan-300" />
              ) : (
                <KeyRound className="h-5 w-5 text-violet-300" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                Secure Account Recovery
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-white">
                {step === 'success'
                  ? 'Password Reset Complete'
                  : step === 'reset'
                    ? 'Create a New Password'
                    : 'Forgot Your Password?'}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {step === 'success'
                  ? 'Your password has been updated securely and all previous login sessions have been signed out.'
                  : step === 'reset'
                    ? 'Your identity is verified. Choose a strong new password and enter it twice to confirm.'
                    : 'Recover access to your PRATIBHA account using both your unique Account ID and your private single-use recovery code.'}
              </p>
            </div>
          </div>

          {/* 3-phase step indicator */}
          <ol className="mt-6 grid grid-cols-3 gap-2 text-[11px] font-medium">
            {[
              { key: 'verify', label: '1. Verify ID & Code' },
              { key: 'reset', label: '2. New Password' },
              { key: 'success', label: '3. Sign In' },
            ].map((item, idx) => {
              const stepOrder = step === 'verify' ? 0 : step === 'reset' ? 1 : 2;
              const active = idx === stepOrder;
              const done = idx < stepOrder;
              return (
                <li
                  key={item.key}
                  className={`rounded-lg border px-2.5 py-2 text-center transition-colors ${
                    active
                      ? 'border-cyan-400/50 bg-cyan-500/12 text-cyan-100'
                      : done
                        ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                        : 'border-white/10 bg-[#050816] text-slate-400'
                  }`}
                >
                  {item.label}
                </li>
              );
            })}
          </ol>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 1 & Step 2: Account ID + Recovery Code */}
          {step === 'verify' && (
            <form onSubmit={(e) => void handleVerifySubmit(e)} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="rec-account-id"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Step 1 — PRATIBHA Account ID
                </label>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Find this in Account &amp; Sync on a signed-in device or in your saved recovery backup.
                </p>
                <input
                  id="rec-account-id"
                  type="text"
                  required
                  autoComplete="username"
                  value={accountId}
                  onChange={(e) => setAccountId(formatAccountIdInput(e.target.value))}
                  placeholder="PRA-XXXX-XXXX"
                  className="mt-2 min-h-[46px] w-full rounded-xl border border-white/15 bg-[#050816] px-4 font-mono-num text-sm tracking-wider text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rec-private-code"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Step 2 — Private Recovery Code
                </label>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Enter the single-use code shown when you created your account or generated a replacement.
                </p>
                <div className="relative mt-2">
                  <input
                    id="rec-private-code"
                    type={showCode ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(formatRecoveryCodeInput(e.target.value))}
                    placeholder="PRTB-XXXX-XXXX-XXXX-XXXX"
                    className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#050816] py-2 pr-11 pl-4 font-mono-num text-sm tracking-wide text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCode((v) => !v)}
                    aria-label={showCode ? 'Hide recovery code' : 'Show recovery code'}
                    className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
                  >
                    {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-300">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                <span>
                  Your Account ID alone cannot reset your password. Both credentials are verified
                  securely on the server, and repeated incorrect attempts are temporarily rate-limited.
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-sm font-bold text-white shadow-lg hover:opacity-95 disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{busy ? 'Verifying Credentials...' : 'Verify Account & Continue'}</span>
              </button>
            </form>
          )}

          {/* Step 3–5: New Password Entry (twice) */}
          {step === 'reset' && (
            <form onSubmit={(e) => void handleResetSubmit(e)} className="mt-6 space-y-5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100">
                <span className="flex items-center gap-2 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  <span>Credentials verified</span>
                </span>
                <span className="font-mono-num text-[11px] text-emerald-200">
                  Expires in {formatCountdown(remainingMs)}
                </span>
              </div>

              <div>
                <label
                  htmlFor="rec-new-password"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Step 3 — Enter New Password
                </label>
                <div className="relative mt-2">
                  <input
                    id="rec-new-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters with letters & numbers"
                    className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#050816] py-2 pr-11 pl-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="rec-confirm-password"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Step 4 — Confirm New Password
                </label>
                <input
                  id="rec-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="mt-2 min-h-[46px] w-full rounded-xl border border-white/15 bg-[#050816] px-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                />
              </div>

              <ul className="grid gap-1.5 rounded-xl border border-white/10 bg-[#050816] p-3.5 text-[11px] sm:grid-cols-2">
                {[
                  { ok: hasMinLen, label: 'At least 8 characters' },
                  { ok: hasLetter, label: 'Includes a letter (A–Z)' },
                  { ok: hasNumber, label: 'Includes a number (0–9)' },
                  { ok: passwordsMatch, label: 'Both passwords match' },
                ].map((item) => (
                  <li
                    key={item.label}
                    className={`flex items-center gap-1.5 ${
                      item.ok ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className={`h-3.5 w-3.5 ${item.ok ? 'text-emerald-300' : 'text-slate-600'}`} />
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="submit"
                  disabled={busy || !hasMinLen || !hasLetter || !hasNumber || !passwordsMatch}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-sm font-bold text-white shadow-lg hover:opacity-95 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{busy ? 'Saving New Password...' : 'Save New Password'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Step 6: Success & Redirect */}
          {step === 'success' && (
            <div className="mt-6 space-y-5">
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-100">
                <p className="font-semibold text-emerald-200">What happened automatically:</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-emerald-100/90">
                  <li>Your new password was securely hashed and saved.</li>
                  <li>Your used recovery code has been permanently retired so it cannot be reused.</li>
                  <li>All previous login sessions on other devices have been signed out.</li>
                </ul>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">
                After signing in, visit <strong className="text-white">Account &amp; Sync → Account Recovery</strong>{' '}
                to generate a fresh private recovery code for future protection.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/account', { replace: true })}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#7C3AED] px-5 text-sm font-semibold text-white hover:bg-[#6D28D9]"
                >
                  Go to Login ({redirectCountdown}s)
                </button>
                <Link
                  to="/owner"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-200 hover:bg-white/5"
                >
                  Owner Login
                </Link>
              </div>
            </div>
          )}

          <p className="mt-6 flex flex-wrap items-center justify-center gap-1.5 border-t border-white/10 pt-4 text-center text-[11px] text-slate-400">
            <Mail className="h-3.5 w-3.5 text-cyan-300" />
            <span>Need help? Contact {OFFICIAL_BUSINESS_NAME}:</span>
            <a
              href={buildBusinessMailtoHref('PRATIBHA Account Recovery Support')}
              className="font-mono-num font-semibold text-cyan-300 underline decoration-cyan-400/35 underline-offset-4 hover:text-cyan-200"
            >
              {OFFICIAL_BUSINESS_EMAIL}
            </a>
          </p>
        </section>
      </div>
    </div>
  );
}
