import React, { useEffect, useState } from 'react';
import { Bell, Clock, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { usePulse } from '../../hooks/usePulse.tsx';
import { COMMON_TIMEZONES } from '../../lib/pulseRules.ts';
import type { PulseFrequency, PulsePreferences } from '../../types/pratibha.ts';

export function NotificationPreferencesSection() {
  const {
    preferences,
    channels,
    pushState,
    updatePreferences,
    enableBrowserPush,
    disableBrowserPush,
  } = usePulse();

  const [draft, setDraft] = useState<PulsePreferences | null>(preferences);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preferences) setDraft(preferences);
  }, [preferences]);

  if (!draft) {
    return (
      <section
        id="notifications"
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]"
      >
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-cyan-400" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Notifications — PRATIBHA PULSE
          </h2>
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Loading notification preferences...
        </p>
      </section>
    );
  }

  const applySave = async (patch: Partial<PulsePreferences>) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    const res = await updatePreferences(patch);
    setSaving(false);
    if (res.ok) {
      setNotice('Notification preferences saved.');
      window.setTimeout(() => setNotice(null), 2600);
    } else {
      setError(res.error || 'Could not save preferences.');
    }
  };

  const handleTogglePush = async () => {
    setPushBusy(true);
    setError(null);
    setNotice(null);
    const res = draft.pushEnabled ? await disableBrowserPush() : await enableBrowserPush();
    setPushBusy(false);
    if (res.ok) setNotice(res.message);
    else setError(res.message);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    await applySave({
      remindersEnabled: draft.remindersEnabled,
      reminderFrequency: draft.reminderFrequency,
      quietHoursEnabled: draft.quietHoursEnabled,
      quietStart: draft.quietStart,
      quietEnd: draft.quietEnd,
      timezone: draft.timezone,
    });
  };

  const timeZoneOptions = COMMON_TIMEZONES.includes(draft.timezone)
    ? COMMON_TIMEZONES
    : [draft.timezone, ...COMMON_TIMEZONES];

  return (
    <section
      id="notifications"
      className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-cyan-400" />
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Notifications — PRATIBHA PULSE
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Control return reminders, channels, quiet hours, and categories. Inactivity timers reset automatically when you learn.
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-200">
          {notice}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Channel Readiness & Controls */}
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-[#080C1F]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <Bell className="h-3.5 w-3.5 text-cyan-400" />
              In-App
            </span>
            <input
              type="checkbox"
              aria-label="Enable in-app notifications"
              checked={draft.inAppEnabled}
              onChange={(e) => {
                setDraft({ ...draft, inAppEnabled: e.target.checked });
                applySave({ inAppEnabled: e.target.checked });
              }}
              className="h-4 w-4 accent-[#7C3AED]"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Active inside the notification bell.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-[#080C1F]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <Smartphone className="h-3.5 w-3.5 text-violet-400" />
              Browser Push
            </span>
            <button
              type="button"
              onClick={handleTogglePush}
              disabled={pushBusy}
              className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                draft.pushEnabled
                  ? 'bg-rose-500/15 text-rose-400 hover:bg-rose-500/25'
                  : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
              } disabled:opacity-60`}
            >
              {pushBusy ? 'Working…' : draft.pushEnabled ? 'Disable' : 'Enable'}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {!channels?.push.configured
              ? 'Not live yet (VAPID keys not configured on server).'
              : pushState === 'denied'
                ? 'Permission denied — using in-app instead.'
                : pushState === 'unsupported'
                  ? 'Unsupported on this browser.'
                  : draft.pushEnabled
                    ? 'Enabled on this browser.'
                    : 'Permission required before enabling.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-[#080C1F]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <Mail className="h-3.5 w-3.5 text-emerald-400" />
              Email
            </span>
            <input
              type="checkbox"
              aria-label="Enable email notifications"
              checked={draft.emailEnabled && !draft.unsubscribedEmail}
              onChange={(e) => {
                setDraft({
                  ...draft,
                  emailEnabled: e.target.checked,
                  unsubscribedEmail: e.target.checked ? false : draft.unsubscribedEmail,
                });
                applySave({
                  emailEnabled: e.target.checked,
                  unsubscribedEmail: e.target.checked ? false : draft.unsubscribedEmail,
                });
              }}
              className="h-4 w-4 accent-[#7C3AED]"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {channels?.email.configured
              ? draft.unsubscribedEmail
                ? 'Unsubscribed from optional emails.'
                : 'Configured via SMTP provider.'
              : 'Not live yet (SMTP provider not configured on server).'}
          </p>
        </div>
      </div>

      {/* Category Toggles */}
      <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-white/10">
        {[
          {
            key: 'remindersEnabled' as const,
            title: 'Smart Return Reminders (2 / 5 / 7 days inactive)',
            desc: 'Max one calm reminder per day. Stops immediately when you return.',
          },
          {
            key: 'learningEnabled' as const,
            title: 'Learning & Project Updates',
            desc: 'Saved mission drafts, projects in progress, and learning challenges.',
          },
          {
            key: 'achievementEnabled' as const,
            title: 'Achievement & Milestone Alerts',
            desc: 'Notifications when you unlock real milestones inside PRATIBHA.',
          },
          {
            key: 'promotionalEnabled' as const,
            title: 'Announcements & Optional Updates',
            desc: 'Disable this to opt out of all promotional messages and broadcasts.',
          },
        ].map((item) => (
          <label
            key={item.key}
            className="flex cursor-pointer items-center justify-between gap-4 border-b border-slate-200 pb-3 last:border-b-0 dark:border-white/10"
          >
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{item.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
            </div>
            <input
              type="checkbox"
              checked={draft[item.key]}
              onChange={(e) => {
                setDraft({ ...draft, [item.key]: e.target.checked });
                applySave({ [item.key]: e.target.checked });
              }}
              className="h-5 w-5 shrink-0 accent-[#7C3AED]"
            />
          </label>
        ))}

        <div className="flex items-start gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-[11px] text-slate-600 dark:text-slate-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
          <span>
            Verified subscription events (activation, failed payment, cancellation, and expiry) always appear in-app for billing transparency.
          </span>
        </div>
      </div>

      {/* Frequency & Quiet Hours */}
      <form
        onSubmit={handleSaveSchedule}
        className="mt-5 space-y-4 border-t border-slate-200 pt-4 dark:border-white/10"
      >
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-cyan-300">
          <Clock className="h-3.5 w-3.5" />
          <span>Reminder Frequency &amp; Quiet Hours</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pulse-frequency"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Reminder Frequency
            </label>
            <select
              id="pulse-frequency"
              value={draft.reminderFrequency}
              onChange={(e) =>
                setDraft({ ...draft, reminderFrequency: e.target.value as PulseFrequency })
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            >
              <option value="smart">Smart (2, 5 &amp; 7-day check-ins)</option>
              <option value="daily">Daily max (1/day while inactive)</option>
              <option value="weekly">Weekly (gentle once-a-week)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pulse-timezone"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Local Time Zone
            </label>
            <select
              id="pulse-timezone"
              value={draft.timezone}
              onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            >
              {timeZoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              Enable Quiet Hours
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pause push and email notifications during these hours in your local time zone.
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.quietHoursEnabled}
            onChange={(e) => setDraft({ ...draft, quietHoursEnabled: e.target.checked })}
            className="h-5 w-5 shrink-0 accent-[#7C3AED]"
          />
        </label>

        {draft.quietHoursEnabled && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pulse-quiet-start"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Quiet Hours Start
              </label>
              <input
                id="pulse-quiet-start"
                type="time"
                value={draft.quietStart}
                onChange={(e) => setDraft({ ...draft, quietStart: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="pulse-quiet-end"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Quiet Hours End
              </label>
              <input
                id="pulse-quiet-end"
                type="time"
                value={draft.quietEnd}
                onChange={(e) => setDraft({ ...draft, quietEnd: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Notification Schedule'}
          </button>
        </div>
      </form>
    </section>
  );
}
