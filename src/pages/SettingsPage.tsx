import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, Download, Mail, Play, Shield, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { NotificationPreferencesSection } from '../components/pulse/NotificationPreferencesSection.tsx';
import { ModalPortal } from '../components/ui/ModalPortal.tsx';
import { SKILL_LIST } from '../data/skills.ts';
import { useIntroPlayer } from '../hooks/useIntroPlayer.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { useSubscription } from '../hooks/useSubscription.tsx';
import {
  buildBusinessMailtoHref,
  BUSINESS_POLICY_LINKS,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';
import { PRO_MONTHLY_PRICE_INR } from '../lib/subscriptionRules.ts';
import type { SkillId } from '../types/pratibha.ts';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { openIntro } = useIntroPlayer();
  const {
    state,
    updateDisplayName,
    selectSkill,
    updatePreferences,
    exportUserDataJson,
    resetAllLocalData,
  } = usePratibhaStore();
  const { subscription } = useSubscription();

  const [nameInput, setNameInput] = useState(state.user?.displayName ?? '');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateDisplayName(nameInput);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2500);
  };

  const handleExport = () => {
    const json = exportUserDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pratibha-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = async () => {
    await resetAllLocalData();
    setNameInput('');
    setConfirmDeleteOpen(false);
  };

  return (
    <AppShell
      title="Settings & Privacy"
      subtitle="Manage your local profile, visual preferences, data export, and privacy controls."
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Profile & Active Skill */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Profile &amp; Skill Path
          </h2>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="settings-name"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Display Name (optional)
              </label>
              <input
                id="settings-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={60}
                placeholder="Your first name or nickname"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="settings-skill"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Active Skill Path
              </label>
              <select
                id="settings-skill"
                value={state.user?.selectedSkillId ?? 'canva-poster-design'}
                onChange={(e) => selectSkill(e.target.value as SkillId)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              >
                {SKILL_LIST.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.title}
                  </option>
                ))}
              </select>
              <Link
                to="/skill-library"
                className="mt-2 inline-block text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-300"
              >
                Explore all 90 skill paths in the Active Skill Path Library →
              </Link>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-xs text-cyan-600 dark:text-cyan-300">
              {savedFeedback ? 'Profile saved locally.' : ''}
            </span>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-[#7C3AED] px-5 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
            >
              Save Profile
            </button>
          </div>
        </form>

        {/* Visual & Accessibility Preferences */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Display &amp; Motion Preferences
          </h2>

          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">Theme</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between dark constellation mode and high-clarity light mode.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#050816]">
                <button
                  type="button"
                  onClick={() => updatePreferences({ theme: 'dark' })}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    state.preferences.theme === 'dark'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => updatePreferences({ theme: 'light' })}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    state.preferences.theme === 'light'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Light
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Reduced Motion
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Disables 3D prism animations and transitions across the workspace.
                </p>
              </div>
              <input
                type="checkbox"
                checked={state.preferences.reducedMotion}
                onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
                className="h-5 w-5 accent-[#7C3AED]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Prefer 2D Skill Constellation
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Always show the lightweight 2D SVG map instead of the WebGL 3D orbit scene.
                </p>
              </div>
              <input
                type="checkbox"
                checked={state.preferences.prefer2DConstellation}
                onChange={(e) => updatePreferences({ prefer2DConstellation: e.target.checked })}
                className="h-5 w-5 accent-[#7C3AED]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  PRATIBHA Cinematic Intro
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Replay the 3D letter reveal and Earth emergence sequence on the home page.
                </p>
              </div>
              <button
                type="button"
                onClick={openIntro}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-cyan-300 dark:hover:bg-white/5"
              >
                <Play className="h-3.5 w-3.5" />
                <span>WATCH INTRO 🌍</span>
              </button>
            </div>
          </div>
        </section>

        {/* PRATIBHA PULSE — Notification Preferences */}
        <NotificationPreferencesSection />

        {/* Privacy & AI Processing Explanation */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Privacy &amp; How AI Processes Submissions
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              <strong>Local-First &amp; Account Cloud Sync:</strong> When browsing without an
              account, your Skill DNA profile, mission drafts, submissions, Prooffolio items, and
              earnings logs stay locally on your device (localStorage + IndexedDB). If you sign in
              under <Link to="/account" className="text-violet-600 underline dark:text-cyan-300">Account &amp; Sync</Link>,
              structured progress syncs securely with PRATIBHA&apos;s server database.
            </p>
            <p>
              <strong>AI Proof Checker Processing:</strong> When you click Submit or Get AI Skill
              Recommendation, only your onboarding preferences or that specific mission deliverable
              (text or uploaded image) is sent through PRATIBHA&apos;s backend to Google Gemini for
              evaluation. Avoid putting personal phone numbers, addresses, or private identity
              documents inside practice posters or essays.
            </p>
            <p>
              <strong>Privacy Questions:</strong> Contact {OFFICIAL_BUSINESS_NAME} at{' '}
              <a
                href={buildBusinessMailtoHref('PRATIBHA Privacy Enquiry')}
                className="font-mono-num font-semibold text-cyan-600 underline dark:text-cyan-300"
              >
                {OFFICIAL_BUSINESS_EMAIL}
              </a>
              .
            </p>
          </div>
        </section>

        {/* Customer Support & Official Policies */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-cyan-400" />
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Customer Support &amp; Policies
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Official Business Contact:{' '}
                <strong className="text-slate-900 dark:text-white">{OFFICIAL_BUSINESS_NAME}</strong>{' '}
                ·{' '}
                <a
                  href={buildBusinessMailtoHref('PRATIBHA Customer Support Enquiry')}
                  className="font-mono-num font-semibold text-cyan-600 underline dark:text-cyan-300"
                >
                  {OFFICIAL_BUSINESS_EMAIL}
                </a>
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {BUSINESS_POLICY_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Subscription Shortcut */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-violet-400" />
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  PRATIBHA PRO Subscription
                </h2>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Current Plan:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {subscription.hasProAccess &&
                  subscription.isLiveSubscription &&
                  subscription.mode === 'live'
                    ? `PRATIBHA PRO (₹${PRO_MONTHLY_PRICE_INR}/month)`
                    : 'FREE PLAN'}
                </strong>
              </p>
            </div>
            <Link
              to="/subscription"
              className="inline-flex min-h-[42px] items-center rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
            >
              Manage Subscription
            </Link>
          </div>
        </section>

        {/* Export & Delete Data */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Data Management
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
            >
              <Download className="h-4 w-4" />
              <span>Export Local Data (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-rose-500/40 px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete Local Account Data</span>
            </button>
          </div>
        </section>
      </div>

      {/* Confirmation Dialog */}
      {confirmDeleteOpen && (
        <ModalPortal
          ariaLabel="Confirm deleting local data"
          onClose={() => setConfirmDeleteOpen(false)}
          backdropClassName="bg-black/75 backdrop-blur-sm"
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0B1024] p-6 text-white shadow-2xl">
            <h3 className="font-display text-lg font-bold">Delete All Local Data?</h3>
            <p className="mt-2 text-sm text-slate-300">
              This clears your Skill DNA profile, mission drafts, submissions, Prooffolio items,
              and earnings logs stored in this browser. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[40px] rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-200 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[40px] rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </AppShell>
  );
}
