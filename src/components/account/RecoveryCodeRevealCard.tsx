import React, { useState } from 'react';
import { Check, Copy, Download, KeyRound, ShieldAlert } from 'lucide-react';

interface RecoveryCodeRevealCardProps {
  accountId: string;
  recoveryCode: string;
  isReplacement?: boolean;
  onAcknowledge: () => void;
}

export function RecoveryCodeRevealCard({
  accountId,
  recoveryCode,
  isReplacement = false,
  onAcknowledge,
}: RecoveryCodeRevealCardProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const handleCopy = async (value: string, kind: 'code' | 'id') => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2000);
      } else {
        setCopiedId(true);
        window.setTimeout(() => setCopiedId(false), 2000);
      }
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownloadBackup = () => {
    const content = [
      'PRATIBHA — PRIVATE ACCOUNT RECOVERY BACKUP',
      '==========================================',
      '',
      `PRATIBHA Account ID: ${accountId}`,
      `Private Recovery Code: ${recoveryCode}`,
      `Issued At: ${new Date().toISOString()}`,
      '',
      'IMPORTANT SECURITY RULES:',
      '- Keep this file private. Never share your recovery code with anyone.',
      '- Your Account ID alone cannot reset your password.',
      '- This recovery code works ONCE. After resetting your password, generate a new code from Account & Sync.',
      '- Generating a replacement recovery code permanently invalidates this one.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pratibha-recovery-${accountId}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDownloaded(true);
  };

  return (
    <section
      role="status"
      data-testid="recovery-code-reveal"
      className="rounded-2xl border border-cyan-400/50 bg-[#080C1F] p-5 text-white shadow-[0_0_40px_rgba(34,211,238,0.12)] sm:p-6"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
          <KeyRound className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            {isReplacement
              ? 'New One-Time Private Recovery Code Generated'
              : 'Save Your Account ID & Private Recovery Code'}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
            {isReplacement
              ? 'Your previous recovery code has been permanently revoked. Save this new recovery code now — it will never be shown again.'
              : 'This is the only time your private recovery code will be displayed. Save both your Account ID and recovery code in a secure private place.'}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/12 bg-[#050816] p-3.5">
              <p className="text-[11px] font-medium text-slate-400">PRATIBHA Account ID</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <code
                  data-testid="revealed-account-id"
                  className="font-mono-num text-sm font-bold tracking-wider text-white sm:text-base"
                >
                  {accountId}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(accountId, 'id')}
                  aria-label="Copy Account ID"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-white/5"
                >
                  {copiedId ? (
                    <Check className="h-3.5 w-3.5 text-cyan-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-cyan-400/40 bg-[#050816] p-3.5">
              <p className="text-[11px] font-medium text-cyan-300">Private Recovery Code (Shown Once)</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <code
                  data-testid="revealed-recovery-code"
                  className="break-all font-mono-num text-sm font-bold tracking-wide text-cyan-200"
                >
                  {recoveryCode}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(recoveryCode, 'code')}
                  aria-label="Copy Recovery Code"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-2.5 text-[11px] font-medium text-cyan-100 hover:bg-cyan-500/20"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-cyan-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Keep your recovery code private. Only a secure cryptographic hash is stored on our
              server, so even PRATIBHA support cannot recover or show it again. It is single-use.
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-white/10"
            >
              {downloaded ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{downloaded ? 'Backup Saved' : 'Download Private Backup (.txt)'}</span>
            </button>
            <button
              type="button"
              onClick={onAcknowledge}
              className="inline-flex min-h-[38px] items-center rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
            >
              I Have Saved It Safely — Hide Code
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
