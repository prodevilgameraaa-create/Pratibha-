import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Crown,
  Lock,
  LogIn,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { ClassroomAccessPreview } from '../../services/liveClassroomClient.ts';

interface ClassroomLockGateProps {
  preview: ClassroomAccessPreview | null;
  errorMessage?: string | null;
  denialCode?:
    | 'UNAUTHENTICATED'
    | 'PRO_SUBSCRIPTION_REQUIRED'
    | 'PARTICIPANT_REMOVED'
    | 'PARTICIPANT_DENIED'
    | 'SESSION_DRAFT'
    | 'SESSION_ENDED'
    | 'NOT_FOUND';
}

export function ClassroomLockGate({
  preview,
  errorMessage,
  denialCode,
}: ClassroomLockGateProps) {
  const effectiveCode =
    denialCode ||
    (preview && !preview.access.allowed ? preview.access.code : 'PRO_SUBSCRIPTION_REQUIRED');

  const isProLock = effectiveCode === 'PRO_SUBSCRIPTION_REQUIRED';
  const isUnauth = effectiveCode === 'UNAUTHENTICATED';
  const isRemoved = effectiveCode === 'PARTICIPANT_REMOVED' || effectiveCode === 'PARTICIPANT_DENIED';
  const isEnded = effectiveCode === 'SESSION_ENDED';

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/4 top-0 h-[420px] w-[420px] rounded-full bg-violet-600/15 blur-[130px]" />
        <div className="absolute bottom-0 right-1/4 h-[380px] w-[380px] rounded-full bg-cyan-500/10 blur-[130px]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-4 py-12 sm:px-6">
        <div className="mb-6">
          <Link
            to="/earning-hub?tab=live"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 transition-colors hover:text-cyan-300"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to PRATIBHA LIVE</span>
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#080C1F]/95 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                isRemoved
                  ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                  : isProLock
                    ? 'bg-violet-500/20 text-violet-300 ring-1 ring-violet-400/30'
                    : 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30'
              }`}
            >
              {isRemoved ? (
                <ShieldAlert className="h-6 w-6" />
              ) : isProLock ? (
                <Crown className="h-6 w-6" />
              ) : (
                <Lock className="h-6 w-6" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
                PRATIBHA LIVE · Interactive Classroom
              </p>
              <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
                {isRemoved
                  ? 'Access Restricted for This Session'
                  : isEnded
                    ? 'Live Session Has Ended'
                    : isUnauth
                      ? 'Sign In Required to Enter Classroom'
                      : effectiveCode === 'NOT_FOUND'
                        ? 'Classroom Session Not Found'
                        : 'PRATIBHA PRO Exclusive Classroom'}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            {errorMessage ||
              (preview && !preview.access.allowed
                ? preview.access.error
                : 'This interactive virtual classroom requires an active, verified PRATIBHA PRO subscription.')}
          </p>

          {preview?.session && (
            <div className="mt-6 rounded-xl border border-white/10 bg-[#050816]/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-semibold text-violet-300">{preview.session.category}</span>
                <span className="inline-flex items-center gap-1.5 font-mono-num">
                  <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                  {preview.session.scheduledAtLabel}
                </span>
              </div>
              <h2 className="mt-2 font-display text-lg font-bold text-white">
                {preview.session.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {preview.session.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-cyan-400" />
                  Duration: {preview.session.durationMinutes} min
                </span>
                <span>Host: {preview.session.hostName}</span>
                <span>Status: {preview.session.status.toUpperCase()}</span>
              </div>
              {preview.session.rulesText && (
                <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                  <strong className="text-slate-200">Classroom Guidelines:</strong>{' '}
                  {preview.session.rulesText}
                </p>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {(isProLock || isUnauth) && (
              <Link
                to="/pro"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition-opacity hover:opacity-95"
              >
                <Sparkles className="h-4 w-4" />
                <span>Upgrade to PRO (₹299/month)</span>
              </Link>
            )}
            {isUnauth && (
              <Link
                to="/account"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In to Your Account</span>
              </Link>
            )}
            {isProLock && (
              <Link
                to="/account"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-white/5"
              >
                <span>Switch Account</span>
              </Link>
            )}
            <Link
              to="/earning-hub?tab=live"
              className="inline-flex min-h-[42px] items-center justify-center whitespace-nowrap rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5"
            >
              View Live Schedule
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
