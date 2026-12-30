import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  GraduationCap,
  HelpCircle,
  Mail,
  ReceiptText,
  ShieldCheck,
} from 'lucide-react';
import { BusinessContactPageLayout } from '../components/legal/BusinessContactPageLayout.tsx';
import {
  buildBusinessMailtoHref,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';

const SUPPORT_TOPICS = [
  {
    title: 'General & Customer Support',
    description:
      'Questions about getting started with Skill DNA, 14-day missions, Skill Constellation, or Prooffolio.',
    subject: 'PRATIBHA Customer Support Enquiry',
    icon: HelpCircle,
    accent: 'text-cyan-300',
  },
  {
    title: 'Billing, Subscription & Refunds',
    description:
      'Enquiries regarding PRATIBHA PRO plans, payment verification status, renewals, or refund requests.',
    subject: 'PRATIBHA Billing & Refund Enquiry',
    icon: ReceiptText,
    accent: 'text-violet-300',
  },
  {
    title: 'Privacy & Data Requests',
    description:
      'Questions about local storage, synced account records, AI submission processing, or data deletion.',
    subject: 'PRATIBHA Privacy & Data Enquiry',
    icon: ShieldCheck,
    accent: 'text-emerald-300',
  },
  {
    title: 'School Pilots & Educator Enquiries',
    description:
      'Discuss running a structured 4-week PRATIBHA skill-building pilot for students and classrooms.',
    subject: 'PRATIBHA School Pilot Enquiry',
    icon: GraduationCap,
    accent: 'text-amber-300',
  },
] as const;

export default function ContactPage() {
  return (
    <BusinessContactPageLayout
      eyebrow="Contact & Customer Support"
      title="Contact PRATIBHA Team"
      subtitle="Reach our official support and business contact address for learner assistance, educator enquiries, billing questions, or privacy requests."
    >
      {/* Primary Official Contact Card */}
      <section className="rounded-2xl border border-cyan-500/25 bg-[#0B1024]/95 p-6 shadow-[0_18px_50px_-24px_rgba(34,211,238,0.28)] sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Official Business Contact
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-white">
              {OFFICIAL_BUSINESS_NAME}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Official Business Email:{' '}
              <a
                href={OFFICIAL_BUSINESS_MAILTO}
                className="font-mono-num font-semibold text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 transition-colors hover:text-cyan-200"
              >
                {OFFICIAL_BUSINESS_EMAIL}
              </a>
            </p>
            <p className="mt-3 max-w-xl text-xs leading-relaxed text-slate-400">
              Clicking any email link below opens your default email application addressed to{' '}
              {OFFICIAL_BUSINESS_NAME}. Please never include your password, recovery code, OTP, or
              sensitive identity documents in an email.
            </p>
          </div>

          <a
            href={buildBusinessMailtoHref('PRATIBHA Enquiry')}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap"
          >
            <Mail className="h-4 w-4" />
            <span>Email {OFFICIAL_BUSINESS_NAME}</span>
          </a>
        </div>
      </section>

      {/* Support & Enquiry Categories */}
      <section aria-labelledby="support-topics-heading">
        <h2
          id="support-topics-heading"
          className="font-display text-xl font-bold text-white"
        >
          Customer Support &amp; Enquiry Channels
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Choose the topic that matches your message to pre-fill a helpful email subject line.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {SUPPORT_TOPICS.map((topic) => {
            const Icon = topic.icon;
            return (
              <div
                key={topic.title}
                className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#080C1F]/90 p-5"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <Icon className={`h-5 w-5 shrink-0 ${topic.accent}`} />
                    <h3 className="font-display text-base font-semibold text-white">
                      {topic.title}
                    </h3>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                    {topic.description}
                  </p>
                </div>

                <a
                  href={buildBusinessMailtoHref(topic.subject)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
                >
                  <span>{OFFICIAL_BUSINESS_EMAIL}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Self-service & Policies */}
      <section className="rounded-2xl border border-white/10 bg-[#0B1024] p-6">
        <h2 className="font-display text-lg font-semibold text-white">
          Helpful Self-Service &amp; Policies
        </h2>
        <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
          <Link
            to="/forgot-password"
            className="rounded-xl border border-white/10 bg-[#050816] p-4 transition-colors hover:border-cyan-400/40"
          >
            <p className="font-semibold text-white">Password Recovery</p>
            <p className="mt-1 text-slate-400">
              Reset access with your Account ID and private recovery code.
            </p>
          </Link>
          <Link
            to="/privacy"
            className="rounded-xl border border-white/10 bg-[#050816] p-4 transition-colors hover:border-cyan-400/40"
          >
            <p className="font-semibold text-white">Privacy Policy</p>
            <p className="mt-1 text-slate-400">
              Learn how local storage, synced accounts, and AI reviews work.
            </p>
          </Link>
          <Link
            to="/refund"
            className="rounded-xl border border-white/10 bg-[#050816] p-4 transition-colors hover:border-cyan-400/40"
          >
            <p className="font-semibold text-white">Refund &amp; Cancellation</p>
            <p className="mt-1 text-slate-400">
              Review cancellation details and billing support guidance.
            </p>
          </Link>
        </div>
      </section>
    </BusinessContactPageLayout>
  );
}
