import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Flame,
  IndianRupee,
  Mail,
  MessageSquare,
  Radio,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  BUSINESS_POLICY_LINKS,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../../lib/businessContact.ts';
import type { OwnerDashboardData } from '../../types/pratibha.ts';

function formatTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OwnerOverviewTab({
  dashboard,
  onJumpToTab,
}: {
  dashboard: OwnerDashboardData;
  onJumpToTab: (tab: 'overview' | 'live' | 'moderation' | 'cases' | 'analytics' | 'billing') => void;
}) {
  const ov = dashboard.overview;

  return (
    <div className="space-y-6">
      {/* Executive KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {ov.totalRegisteredUsers}
          </p>
          <p className="mt-1 text-xs text-slate-400 font-mono-num">
            {ov.activeUsers7d} active (7d) · {ov.freeUsersCount} Free · {ov.proSubscribersCount} PRO
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>PRATIBHA LIVE Sessions</span>
            <Radio className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {ov.totalLiveSessions}
          </p>
          <p className="mt-1 text-xs text-slate-400 font-mono-num">
            {ov.activeLiveNowCount} live now · {ov.upcomingLiveSessions} scheduled
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Q&amp;A Moderation</span>
            <MessageSquare className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {ov.questionsReceived}
          </p>
          <p className="mt-1 text-xs text-slate-400 font-mono-num">
            {ov.questionsApprovedByAi} AI approved · {ov.questionsNeedsReview} review ·{' '}
            {ov.questionsRejectedOrFlagged} flagged
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Verified Revenue</span>
            <IndianRupee className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            ₹{dashboard.verifiedRevenueInr}
          </p>
          <p className="mt-1 text-xs text-slate-400 font-mono-num">
            {dashboard.pendingUpiCount} UPI pending · {dashboard.activeProCount} PRO active
          </p>
        </div>
      </section>

      {/* Quick Action Bar when items need owner attention */}
      {(ov.questionsNeedsReview > 0 || dashboard.pendingUpiCount > 0 || ov.activeLiveNowCount > 0) && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/30 bg-[#080C1F] px-5 py-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-200">
            <ShieldCheck className="h-4 w-4 text-cyan-300" />
            <span>
              Action items:{' '}
              <strong className="font-mono-num text-white">{ov.questionsNeedsReview}</strong> Q&amp;A
              items waiting review ·{' '}
              <strong className="font-mono-num text-white">{dashboard.pendingUpiCount}</strong> UPI
              receipts pending ·{' '}
              <strong className="font-mono-num text-white">{ov.activeLiveNowCount}</strong> active
              live rooms
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {ov.questionsNeedsReview > 0 && (
              <button
                type="button"
                onClick={() => onJumpToTab('moderation')}
                className="min-h-[32px] whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-1 text-xs font-semibold text-white hover:bg-[#6D28D9]"
              >
                Open Q&amp;A Queue
              </button>
            )}
            {dashboard.pendingUpiCount > 0 && (
              <button
                type="button"
                onClick={() => onJumpToTab('billing')}
                className="min-h-[32px] whitespace-nowrap rounded-lg border border-cyan-400/40 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/10"
              >
                Verify UPI Receipts
              </button>
            )}
          </div>
        </section>
      )}

      {/* Popular Skills & Missions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Flame className="h-4 w-4 text-cyan-300" />
              <span>Most Popular Skills</span>
            </h2>
            <span className="text-[11px] text-slate-400">Real DB submissions</span>
          </div>
          {ov.popularSkills.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No mission submissions recorded in the database yet.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2 font-medium">Skill ID</th>
                    <th className="py-2 text-right font-medium">Submissions</th>
                    <th className="py-2 text-right font-medium">Learners</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {ov.popularSkills.map((sk) => (
                    <tr key={sk.skillId}>
                      <td className="py-2.5 font-medium capitalize text-white">{sk.skillId}</td>
                      <td className="py-2.5 text-right font-mono-num text-cyan-300">
                        {sk.submissionsCount}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-slate-300">
                        {sk.learnersCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <CheckCircle2 className="h-4 w-4 text-violet-400" />
              <span>Top Missions &amp; Ready Proofs</span>
            </h2>
            <span className="text-[11px] text-slate-400">Real DB submissions</span>
          </div>
          {ov.popularMissions.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No mission submissions recorded yet.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2 font-medium">Mission ID</th>
                    <th className="py-2 text-right font-medium">Attempts</th>
                    <th className="py-2 text-right font-medium">Ready Verdicts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {ov.popularMissions.map((m) => (
                    <tr key={m.missionId}>
                      <td className="py-2.5 font-mono-num text-white">{m.missionId}</td>
                      <td className="py-2.5 text-right font-mono-num text-slate-300">
                        {m.submissionsCount}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-emerald-300">
                        {m.readyCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* User Feedback, Reports & Recent Platform Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <AlertCircle className="h-4 w-4 text-amber-300" />
              <span>User Feedback &amp; Reported Problems</span>
            </h2>
            <span className="text-[11px] text-slate-400 font-mono-num">
              {ov.feedbackAndReports.length} recent
            </span>
          </div>
          {ov.feedbackAndReports.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No workshop feedback or question reports logged yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {ov.feedbackAndReports.map((item) => (
                <li key={item.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{item.authorLabel}</span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                      {item.source.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{item.summary}</p>
                  <p className="mt-1 font-mono-num text-[10px] text-slate-500">
                    {formatTime(item.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Activity className="h-4 w-4 text-cyan-300" />
              <span>Recent Platform &amp; Owner Audit Activity</span>
            </h2>
          </div>
          {ov.recentActivity.length === 0 && dashboard.auditLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No recent activity logged.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {dashboard.auditLogs.slice(0, 6).map((log) => (
                <li key={log.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-semibold text-cyan-300">
                      {log.actionType}
                    </span>
                    <span className="font-mono-num text-[10px] text-slate-500">
                      {formatTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-300">{log.detailsSummary}</p>
                </li>
              ))}
              {ov.recentActivity.slice(0, 4).map((act) => (
                <li key={act.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-violet-300">{act.type}</span>
                    <span className="font-mono-num text-[10px] text-slate-500">
                      {formatTime(act.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-300">{act.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Official Business Information */}
      <section className="rounded-xl border border-cyan-500/25 bg-[#080C1F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Mail className="h-4 w-4 text-cyan-300" />
              <span>Official Business Information</span>
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              Official Business Name:{' '}
              <strong className="text-white">{OFFICIAL_BUSINESS_NAME}</strong>
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Official Business Email:{' '}
              <a
                href={OFFICIAL_BUSINESS_MAILTO}
                className="font-mono-num font-semibold text-cyan-300 underline decoration-cyan-400/35 underline-offset-4 hover:text-cyan-200"
              >
                {OFFICIAL_BUSINESS_EMAIL}
              </a>
            </p>
            <p className="mt-2 text-[11px] text-slate-400">
              Displayed across Contact Us, Customer Support, website footer, Privacy Policy, Terms
              &amp; Conditions, and Refund &amp; Cancellation Policy. Automated SMTP sending only
              runs when SMTP credentials are configured and verified on the server.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {BUSINESS_POLICY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-lg border border-white/15 bg-[#050816] px-3 py-1.5 font-medium text-slate-200 transition-colors hover:border-cyan-400/40 hover:text-cyan-200"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
