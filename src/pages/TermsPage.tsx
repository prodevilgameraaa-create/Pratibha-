import React from 'react';
import { Mail } from 'lucide-react';
import { BusinessContactPageLayout } from '../components/legal/BusinessContactPageLayout.tsx';
import {
  buildBusinessMailtoHref,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';

export default function TermsPage() {
  return (
    <BusinessContactPageLayout
      eyebrow="Legal Terms"
      title="Terms and Conditions"
      subtitle="Clear ground rules for using PRATIBHA learning paths, AI feedback tools, published websites, and optional PRATIBHA PRO plans."
      lastUpdated="December 2026"
    >
      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0B1024] p-6 text-sm leading-relaxed text-slate-300">
        <h2 className="font-display text-lg font-semibold text-white">1. Purpose of PRATIBHA</h2>
        <p>
          PRATIBHA is an educational skill-building platform designed to help learners practice
          real-world skills through structured missions, projects, and AI-assisted feedback. We do
          not guarantee employment, client contracts, or any specific income outcome.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">2. Accounts &amp; Acceptable Use</h2>
        <p>
          You are responsible for keeping your login password and private recovery code safe. You
          agree not to abuse AI endpoints, submit harmful or unlawful content, impersonate others,
          or attempt unauthorized access to platform systems or other learners&apos; accounts.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">3. Learner Work &amp; AI Feedback</h2>
        <p>
          You retain ownership of the original projects and portfolio items you create. AI reviews
          and suggestions are provided as learning aids and should always be checked with your own
          judgment—and with a parent, guardian, or educator where appropriate—before commercial use.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">4. Optional Paid Features</h2>
        <p>
          Core beginner skill paths remain accessible on the Free Plan. Optional PRATIBHA PRO
          access activates strictly after backend payment verification. Under-18 learners should
          obtain permission from a parent or legal guardian before initiating any payment.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">5. Platform Availability</h2>
        <p>
          Some optional integrations (such as live video rooms or automated transactional emails)
          depend on external server credentials and third-party providers. Features are clearly
          labeled when configuration or provider approval is pending.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">6. Contact Details</h2>
        <p>
          For questions regarding these Terms and Conditions, please contact{' '}
          <strong className="text-white">{OFFICIAL_BUSINESS_NAME}</strong> at{' '}
          <a
            href={buildBusinessMailtoHref('PRATIBHA Terms & Conditions Enquiry')}
            className="inline-flex items-center gap-1 font-mono-num font-semibold text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-200"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>{OFFICIAL_BUSINESS_EMAIL}</span>
          </a>
          .
        </p>
      </section>
    </BusinessContactPageLayout>
  );
}
