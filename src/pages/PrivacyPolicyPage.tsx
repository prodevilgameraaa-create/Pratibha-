import React from 'react';
import { Mail } from 'lucide-react';
import { BusinessContactPageLayout } from '../components/legal/BusinessContactPageLayout.tsx';
import {
  buildBusinessMailtoHref,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';

export default function PrivacyPolicyPage() {
  return (
    <BusinessContactPageLayout
      eyebrow="Legal & Data Protection"
      title="Privacy Policy"
      subtitle="An honest overview of what information PRATIBHA stores locally, what syncs when you create an account, and how AI feedback processes submitted deliverables."
      lastUpdated="December 2026"
    >
      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0B1024] p-6 text-sm leading-relaxed text-slate-300">
        <h2 className="font-display text-lg font-semibold text-white">1. Local-First Learning Data</h2>
        <p>
          When you use PRATIBHA without signing in, your Skill DNA preferences, mission drafts,
          submissions, Prooffolio entries, and learning progress are saved directly in your browser
          using local storage and IndexedDB. You can export or delete your local workspace anytime
          from Settings &amp; Privacy.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">2. Accounts &amp; Synced Workspace</h2>
        <p>
          If you register or sign in, PRATIBHA stores your account email, display name, securely
          hashed password, account recovery hash, and synced workspace progress on the backend
          database. Session tokens are stored in secure HTTP-only cookies. Passwords are never
          stored in plain text.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">3. AI Evaluation Processing</h2>
        <p>
          When you request an AI Skill DNA recommendation, mentorship response, or AI Proof Checker
          review, only the relevant prompt or deliverable you submit (text or uploaded image) is
          sent through PRATIBHA&apos;s server to the configured Gemini AI service. Please do not
          upload phone numbers, home addresses, financial credentials, or government IDs inside
          practice submissions.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">4. Billing &amp; Verification Records</h2>
        <p>
          If you choose to purchase PRATIBHA PRO, order references, selected plan details, and
          submitted transaction reference numbers (UTR/RRN) are stored solely for verifying payment
          status and managing access. PRATIBHA never asks for your Google password, UPI PIN, or bank
          OTP.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">5. Young Learners &amp; Guardians</h2>
        <p>
          Learners under 18 should involve a parent or legal guardian before creating paid
          subscriptions, contacting external clients, or sharing public portfolio projects.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">6. Privacy Contact Details</h2>
        <p>
          For privacy questions, correction requests, or account data deletion enquiries, contact{' '}
          <strong className="text-white">{OFFICIAL_BUSINESS_NAME}</strong> at{' '}
          <a
            href={buildBusinessMailtoHref('PRATIBHA Privacy Enquiry')}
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
