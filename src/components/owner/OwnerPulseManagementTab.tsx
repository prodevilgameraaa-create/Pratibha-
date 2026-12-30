import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Mail,
  Megaphone,
  MousePointerClick,
  Play,
  RefreshCw,
  Send,
  Smartphone,
  Users,
  XCircle,
} from 'lucide-react';
import {
  fetchOwnerPulseOverview,
  sendOwnerPulseAnnouncement,
  triggerOwnerPulseScheduler,
} from '../../services/pulseClient.ts';
import type {
  PulseAudience,
  PulseCategory,
  PulseOwnerOverviewData,
} from '../../types/pratibha.ts';

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Never';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OwnerPulseManagementTab({
  ownerToken,
  onError,
  onNotice,
}: {
  ownerToken: string | null;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}) {
  const [overview, setOverview] = useState<PulseOwnerOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningCheck, setRunningCheck] = useState(false);
  const [sending, setSending] = useState(false);

  // Announcement form state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<PulseCategory>('announcement');
  const [audience, setAudience] = useState<PulseAudience>('all');
  const [targetUrl, setTargetUrl] = useState('/dashboard');
  const [sendPush, setSendPush] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOwnerPulseOverview(ownerToken);
      setOverview(res.overview);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load PRATIBHA PULSE analytics.');
    } finally {
      setLoading(false);
    }
  }, [ownerToken, onError]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleRunScheduler = async () => {
    setRunningCheck(true);
    onError(null);
    onNotice(null);
    try {
      const res = await triggerOwnerPulseScheduler(ownerToken);
      setOverview(res.overview);
      onNotice(
        `Pulse check completed: ${res.summary.inactivitySent} return reminder(s) sent, ${res.summary.inactivitySkipped} skipped (deduped/frequency/quiet hours), ${res.summary.renewalSent} renewal(s) checked.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to run scheduled reminder check.');
    } finally {
      setRunningCheck(false);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    onError(null);
    onNotice(null);
    try {
      const res = await sendOwnerPulseAnnouncement(ownerToken, {
        title,
        body,
        category,
        audience,
        targetUrl: targetUrl.trim() || undefined,
        sendPush,
        sendEmail,
      });
      setOverview(res.overview);
      setTitle('');
      setBody('');
      onNotice(
        `Announcement "${res.campaign.title}" processed: ${res.campaign.totalSent} delivered out of ${res.campaign.totalTargeted} eligible recipient(s) (respecting preferences & quiet hours).`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to send announcement.');
    } finally {
      setSending(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#080C1F] p-8 text-center text-sm text-slate-400">
        Loading PRATIBHA PULSE metrics...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
        Unable to load PRATIBHA PULSE overview. Try refreshing.
      </div>
    );
  }

  const { metrics, byChannel, channels, campaigns, recentLogs } = overview;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Notifications Sent</span>
            <Bell className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {metrics.totalSent}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {metrics.totalDelivered} channel deliveries · {metrics.totalSkipped} skipped
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Delivery Success / Failed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {metrics.totalDelivered}{' '}
            <span className="text-base font-semibold text-rose-300">/ {metrics.totalFailed}</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            In-App {byChannel.in_app.sent} · Push {byChannel.push.sent} · Email {byChannel.email.sent}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Click-Through Rate</span>
            <MousePointerClick className="h-4 w-4 text-violet-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {metrics.clickThroughRatePercent}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {metrics.totalClicked} clicks tracked from notifications
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Opt-In Rates</span>
            <Users className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {metrics.remindersOptInRatePercent}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Reminders · Push {metrics.pushOptInRatePercent}% · Email {metrics.emailOptInRatePercent}%
          </p>
        </div>
      </section>

      {/* Channel Readiness & Inactive User Breakdown */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Channel &amp; Scheduler Status
              </h3>
              <p className="text-xs text-slate-400">
                Honest live status from server environment &amp; background job.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunScheduler}
                disabled={runningCheck}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{runningCheck ? 'Running…' : 'Run Check Now'}</span>
              </button>
              <button
                type="button"
                onClick={loadOverview}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#0B1024] p-3">
              <span className="inline-flex items-center gap-2 font-medium text-white">
                <Bell className="h-4 w-4 text-cyan-300" />
                In-App Notification Centre
              </span>
              <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                Active
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B1024] p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-medium text-white">
                  <Smartphone className="h-4 w-4 text-violet-300" />
                  Browser Web Push (VAPID)
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    channels.push.configured
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {channels.push.configured ? 'Configured' : 'Not Live'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {channels.push.note} ({metrics.activePushDevices} active device subscription(s))
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B1024] p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-medium text-white">
                  <Mail className="h-4 w-4 text-emerald-300" />
                  Email Provider (SMTP)
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    channels.email.configured
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {channels.email.configured ? 'Configured' : 'Not Live'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{channels.email.note}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B1024] p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-medium text-white">
                  <Activity className="h-4 w-4 text-cyan-300" />
                  Inactivity Scheduler
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    channels.scheduler.running
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-500/20 text-slate-300'
                  }`}
                >
                  {channels.scheduler.running
                    ? `Every ${channels.scheduler.intervalMinutes}m`
                    : 'Paused'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Last run: {formatDateTime(channels.scheduler.lastRunAt)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
          <h3 className="font-display text-base font-bold text-white">
            User Activity &amp; Retention Segments
          </h3>
          <p className="text-xs text-slate-400">
            Based on {metrics.totalUsersTracked} tracked session(s) / account(s) with real database timestamps.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4">
              <p className="text-[11px] font-medium text-emerald-200">Active (&lt; 2 days)</p>
              <p className="mt-1 font-display text-2xl font-bold text-white font-mono-num">
                {metrics.activeWithin2Days}
              </p>
            </div>
            <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/10 p-4">
              <p className="text-[11px] font-medium text-cyan-200">Inactive 2–4 days</p>
              <p className="mt-1 font-display text-2xl font-bold text-white font-mono-num">
                {metrics.inactive2To4Days}
              </p>
            </div>
            <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-4">
              <p className="text-[11px] font-medium text-amber-200">Inactive 5–6 days</p>
              <p className="mt-1 font-display text-2xl font-bold text-white font-mono-num">
                {metrics.inactive5To6Days}
              </p>
            </div>
            <div className="rounded-xl border border-violet-400/20 bg-violet-500/10 p-4">
              <p className="text-[11px] font-medium text-violet-200">Inactive 7+ days</p>
              <p className="mt-1 font-display text-2xl font-bold text-white font-mono-num">
                {metrics.inactive7PlusDays}
              </p>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-400">
            Inactivity reminders stop immediately when a user returns, are capped at 1/day, and respect each user&apos;s quiet hours.
          </p>
        </div>
      </section>

      {/* Owner Announcement Composer */}
      <section className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-violet-300" />
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Create Owner Announcement
            </h3>
            <p className="text-xs text-slate-400">
              Respects user promotional/learning opt-outs, email unsubscribes, and local quiet hours.
            </p>
          </div>
        </div>

        <form onSubmit={handleSendAnnouncement} className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label htmlFor="pulse-cmp-title" className="block text-xs font-medium text-slate-300">
                Announcement Title *
              </label>
              <input
                id="pulse-cmp-title"
                type="text"
                required
                minLength={3}
                maxLength={90}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekend Poster Design Challenge"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label htmlFor="pulse-cmp-body" className="block text-xs font-medium text-slate-300">
                Message *
              </label>
              <textarea
                id="pulse-cmp-body"
                required
                minLength={8}
                maxLength={500}
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Keep messages calm, helpful, and genuinely valuable."
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pulse-cmp-cat" className="block text-xs font-medium text-slate-300">
                  Category
                </label>
                <select
                  id="pulse-cmp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PulseCategory)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
                >
                  <option value="announcement">Announcement (promo opt-in)</option>
                  <option value="challenge">Challenge (learning opt-in)</option>
                  <option value="learning">Learning Update (learning opt-in)</option>
                </select>
              </div>

              <div>
                <label htmlFor="pulse-cmp-aud" className="block text-xs font-medium text-slate-300">
                  Audience Segment
                </label>
                <select
                  id="pulse-cmp-aud"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as PulseAudience)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
                >
                  <option value="all">All Tracked Users</option>
                  <option value="pro">Active PRO Users</option>
                  <option value="free">Free Plan Users</option>
                  <option value="inactive_2d">Inactive 2+ Days</option>
                  <option value="inactive_5d">Inactive 5+ Days</option>
                  <option value="inactive_7d">Inactive 7+ Days</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="pulse-cmp-url" className="block text-xs font-medium text-slate-300">
                In-App Target Path (optional)
              </label>
              <input
                id="pulse-cmp-url"
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="/missions"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={sendPush}
                  onChange={(e) => setSendPush(e.target.checked)}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                <span>Also try Web Push (if configured &amp; opted in)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                <span>Also try Email (if configured &amp; opted in)</span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={sending}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sending ? 'Sending…' : 'Send Announcement'}</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Campaigns & Recent Delivery Logs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
          <h3 className="font-display text-base font-bold text-white">Campaigns</h3>
          {campaigns.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No owner announcements sent yet.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {campaigns.map((cmp) => (
                <div
                  key={cmp.id}
                  className="rounded-xl border border-white/10 bg-[#0B1024] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{cmp.title}</span>
                    <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-200">
                      {cmp.audience}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{cmp.body}</p>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    Sent: <strong className="text-emerald-300">{cmp.totalSent}</strong> / {cmp.totalTargeted} targeted
                    {cmp.totalFailed > 0 ? ` · Failed: ${cmp.totalFailed}` : ''} · {formatDateTime(cmp.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
          <h3 className="font-display text-base font-bold text-white">Recent Delivery History</h3>
          {recentLogs.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No delivery logs recorded yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-[11px]">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Channel</th>
                    <th className="py-2 pr-2 font-medium">Recipient</th>
                    <th className="py-2 pr-2 font-medium">Status</th>
                    <th className="py-2 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  {recentLogs.slice(0, 20).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-2 uppercase">{log.channel}</td>
                      <td className="py-2 pr-2 font-mono text-slate-400">{log.recipientMasked}</td>
                      <td className="py-2 pr-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            log.status === 'sent'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : log.status === 'failed'
                                ? 'bg-rose-500/15 text-rose-300'
                                : 'bg-slate-500/20 text-slate-300'
                          }`}
                        >
                          {log.status === 'failed' && <XCircle className="h-3 w-3" />}
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2 text-slate-400">{formatDateTime(log.sentAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
