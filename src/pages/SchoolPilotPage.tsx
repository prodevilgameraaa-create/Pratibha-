import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Eye,
  GraduationCap,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import {
  buildBusinessMailtoHref,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';
import { submitTestingFeedbackClient } from '../services/authClient.ts';
import type { TestingFeedbackPayload } from '../types/pratibha.ts';

const QA_STORAGE_KEY = 'pratibha_internal_qa_v1';

const QA_AREAS = [
  'Homepage & 3D Earth responsiveness on desktop and mobile',
  'Skill DNA onboarding collects goals & returns real Gemini skill match',
  'AI Proof Checker evaluates text, image, & optional supporting files',
  'AI Mission, Writing, and Design Assistants respond to current mission',
  'Account registration saves Recovery Code & enables Password Reset',
  'Cloud sync persists missions, Prooffolio & earnings across sign-in',
  'Free Plan vs PRATIBHA PRO access gate remains strictly paid-only',
  'AI Software Builder Masterclass roadmap, 5 guided projects & backend PRO gate',
  'Skill Explorer displays all 9 tracks with Foundation/Applied/Capstone',
  'Personal AI Project Mentor shows recommended skills, tools, & tasks',
  'Settings theme switch, Reduced Motion & 2D Constellation toggle',
  'No fabricated metrics, broken buttons, or exposed secrets in browser',
];

const GUIDED_TOUR_STEPS = [
  {
    step: '1. Skill DNA Assessment',
    summary:
      'Students share interests, daily schedule, device access (phone or laptop), and learning goal to receive an honest starting skill match.',
  },
  {
    step: '2. 14-Day Practical Missions',
    summary:
      'Short 20–45 minute guided exercises focus on real outputs like event posters, study explainers, and neighbourhood campaigns.',
  },
  {
    step: '3. Honest AI Proof Checker',
    summary:
      'Submissions are evaluated against clear acceptance criteria—never auto-passed—giving specific strengths, problems flagged, and next steps.',
  },
  {
    step: '4. Prooffolio & Skill Constellation',
    summary:
      'Approved work builds a verifiable sample portfolio students can export cleanly without sharing private contact details.',
  },
  {
    step: '5. Optional PRATIBHA PRO Studio',
    summary:
      'Families or schools can optionally upgrade to ₹299/month for the AI Software Builder Masterclass, 50 PRO skill paths, and Project Mentor.',
  },
];

const SAMPLE_STUDENT_PORTFOLIO = [
  {
    title: 'Sample: School Science Fair Invitation Poster',
    skill: 'Canva Poster Design · Day 6 Example',
    summary:
      'Designed clear headline contrast, event timing hierarchy, and school auditorium directions readable on mobile screens.',
  },
  {
    title: 'Sample: Class 9 Algebra Revision Micro-Guide',
    skill: 'Content Writing · Day 4 Example',
    summary:
      'Organized 3 common quadratic mistakes with step-by-step plain-language checks tested for readability.',
  },
];

const EMPTY_FEEDBACK: TestingFeedbackPayload = {
  testerName: '',
  testerRole: 'Student',
  workedWell: '',
  feltConfusing: '',
  bugsEncountered: '',
  aiFeedbackHelpful: 'Helpful — gave clear, honest corrections',
  studentsWouldUse: 'Yes — easy to follow on phone or laptop',
  schoolsWouldAdopt: 'Needs principal review & pilot guidelines',
};

export default function SchoolPilotPage() {
  const [demoActive, setDemoActive] = useState(true);
  const [qaChecked, setQaChecked] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(QA_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [form, setForm] = useState<TestingFeedbackPayload>(EMPTY_FEEDBACK);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    feedbackId: string;
    createdAt: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(QA_STORAGE_KEY, JSON.stringify(qaChecked));
    } catch {
      // ignore storage errors
    }
  }, [qaChecked]);

  const toggleQa = (item: string) => {
    setQaChecked((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await submitTestingFeedbackClient(form);
      setSubmittedRecord(res);
      setForm(EMPTY_FEEDBACK);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save testing feedback right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="School Demo & Internal Testing"
      subtitle="Educator demonstration showcase (clearly labeled example data) and private internal pilot QA feedback."
    >
      <div className="space-y-8">
        {/* School Demonstration Mode Header */}
        <section className="rounded-2xl border border-cyan-500/35 bg-[#080C1F] p-6 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <GraduationCap className="mt-0.5 h-7 w-7 shrink-0 text-cyan-300" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  DEMONSTRATION MODE — Example Data
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  PRATIBHA School Presentation Walkthrough
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  This read-only walkthrough shows educators how students progress on PRATIBHA
                  without touching real learner accounts or bypassing paid Pro billing rules.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDemoActive((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-cyan-400/45 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
            >
              <Eye className="h-4 w-4" />
              <span>{demoActive ? 'Hide Example Showcase' : 'Show Example Showcase'}</span>
            </button>
          </div>

          {demoActive && (
            <div className="mt-6 space-y-6 border-t border-white/10 pt-6">
              {/* 5-Step Guided Tour */}
              <div>
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                  <BookOpen className="h-4 w-4 text-cyan-300" />
                  <span>5-Step Guided Product Tour for Schools</span>
                </h3>
                <div className="mt-3 grid gap-3 md:grid-cols-5">
                  {GUIDED_TOUR_STEPS.map((item) => (
                    <div
                      key={item.step}
                      className="rounded-xl border border-white/10 bg-[#050816] p-3.5 text-xs"
                    >
                      <p className="font-semibold text-cyan-300">{item.step}</p>
                      <p className="mt-1.5 leading-relaxed text-slate-300">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Example Student Outcomes + Safety Checklist */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-3 rounded-xl border border-white/10 bg-[#050816] p-5 lg:col-span-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                    Example Prooffolio Items (Illustrative Only)
                  </p>
                  {SAMPLE_STUDENT_PORTFOLIO.map((sample) => (
                    <div
                      key={sample.title}
                      className="rounded-lg border border-white/10 bg-[#0B1024] p-3.5 text-xs"
                    >
                      <p className="font-semibold text-white">{sample.title}</p>
                      <p className="mt-0.5 text-[11px] text-cyan-300">{sample.skill}</p>
                      <p className="mt-1 text-slate-300">{sample.summary}</p>
                    </div>
                  ))}
                  <p className="text-[11px] text-slate-400">
                    Note: Examples above illustrate expected student output quality. PRATIBHA does
                    not fabricate student testimonials, institutional endorsements, or outcome stats.
                  </p>
                </div>

                <div className="space-y-3 rounded-xl border border-white/10 bg-[#050816] p-5 lg:col-span-6">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Student Privacy, Safety &amp; School Pilot Proposal</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    <li>· Free beginner skill paths remain accessible with zero mandatory fees.</li>
                    <li>
                      · Safe HTML/CSS/JS preview runs inside a sandboxed iframe (
                      <code className="font-mono-num text-cyan-300">allow-scripts</code> only).
                    </li>
                    <li>· Gemini API keys and payment verification remain strictly server-side.</li>
                    <li>· Clear guidance reminds learners not to upload phone numbers or IDs.</li>
                  </ul>
                  <div className="rounded-lg border border-cyan-500/25 bg-[#0B1024] p-3.5 text-xs text-slate-200">
                    <p className="font-semibold text-white">Suggested 4-Week School Pilot Model</p>
                    <p className="mt-1 text-slate-300">
                      Week 1: Skill DNA onboarding · Weeks 2–3: 14-day Free Missions &amp; AI Proof
                      Checker · Week 4: Student Prooffolio showcase with teacher &amp; parent feedback.
                    </p>
                    <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-slate-300">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                      <span>School pilot enquiries — {OFFICIAL_BUSINESS_NAME}:</span>
                      <a
                        href={buildBusinessMailtoHref('PRATIBHA School Pilot Enquiry')}
                        className="font-mono-num font-semibold text-cyan-300 underline decoration-cyan-400/35 underline-offset-4 hover:text-cyan-200"
                      >
                        {OFFICIAL_BUSINESS_EMAIL}
                      </a>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Private Internal Testing System */}
        <section className="grid gap-6 lg:grid-cols-12">
          {/* Interactive 12-Item QA Checklist */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-cyan-400" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Internal QA Checklist
                </h3>
              </div>
              <span className="font-mono-num text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                {qaChecked.length} / {QA_AREAS.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Saved locally in this browser for your internal testing walkthrough.
            </p>

            <ul className="mt-4 space-y-2">
              {QA_AREAS.map((item) => {
                const checked = qaChecked.includes(item);
                return (
                  <li key={item}>
                    <button
                      type="button"
                      onClick={() => toggleQa(item)}
                      className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-xs transition-colors ${
                        checked
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                      }`}
                    >
                      {checked ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span>{item}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* 6-Question Tester Feedback Form */}
          <form
            onSubmit={(e) => void handleFeedbackSubmit(e)}
            className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] lg:col-span-7"
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Submit Internal Testing Feedback
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Captures honest student, teacher, parent, and QA observations into the SQLite testing
              table.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="qa-name" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Tester Name *
                </label>
                <input
                  id="qa-name"
                  type="text"
                  required
                  value={form.testerName}
                  onChange={(e) => setForm((p) => ({ ...p, testerName: e.target.value }))}
                  placeholder="e.g. Riya (Teacher Pilot)"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="qa-role" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Tester Role *
                </label>
                <select
                  id="qa-role"
                  value={form.testerRole}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      testerRole: e.target.value as TestingFeedbackPayload['testerRole'],
                    }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                >
                  <option value="Student">Student</option>
                  <option value="Teacher / School Coordinator">Teacher / School Coordinator</option>
                  <option value="Parent">Parent</option>
                  <option value="Internal QA">Internal QA</option>
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="qa-worked" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  1. What worked well?
                </label>
                <textarea
                  id="qa-worked"
                  rows={2}
                  value={form.workedWell}
                  onChange={(e) => setForm((p) => ({ ...p, workedWell: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="qa-confusing" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  2. What felt confusing?
                </label>
                <textarea
                  id="qa-confusing"
                  rows={2}
                  value={form.feltConfusing}
                  onChange={(e) => setForm((p) => ({ ...p, feltConfusing: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="qa-bugs" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  3. Any bugs encountered?
                </label>
                <textarea
                  id="qa-bugs"
                  rows={2}
                  value={form.bugsEncountered}
                  onChange={(e) => setForm((p) => ({ ...p, bugsEncountered: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="qa-ai" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    4. Was AI feedback helpful?
                  </label>
                  <input
                    id="qa-ai"
                    type="text"
                    required
                    value={form.aiFeedbackHelpful}
                    onChange={(e) => setForm((p) => ({ ...p, aiFeedbackHelpful: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="qa-students" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    5. Would students use it?
                  </label>
                  <input
                    id="qa-students"
                    type="text"
                    required
                    value={form.studentsWouldUse}
                    onChange={(e) => setForm((p) => ({ ...p, studentsWouldUse: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="qa-schools" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    6. Would schools adopt it?
                  </label>
                  <input
                    id="qa-schools"
                    type="text"
                    required
                    value={form.schoolsWouldAdopt}
                    onChange={(e) => setForm((p) => ({ ...p, schoolsWouldAdopt: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                  />
                </div>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                <span>{submitError}</span>
              </div>
            )}

            {submittedRecord && (
              <div
                role="status"
                className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Feedback recorded ({submittedRecord.feedbackId}) at{' '}
                  {new Date(submittedRecord.createdAt).toLocaleTimeString()}.
                </span>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{submitting ? 'Submitting...' : 'Submit Testing Feedback'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
