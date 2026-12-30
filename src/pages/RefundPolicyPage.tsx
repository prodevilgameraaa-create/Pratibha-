import React from 'react';
import { Mail } from 'lucide-react';
import { BusinessContactPageLayout } from '../components/legal/BusinessContactPageLayout.tsx';
import {
  buildBusinessMailtoHref,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';

export default function RefundPolicyPage() {
  return (
    <BusinessContactPageLayout
      eyebrow="Billing & Policies"
      title="Refund and Cancellation Policy"
      subtitle="Transparent information about cancelling PRATIBHA PRO, keeping your learning progress safe, and requesting assistance with payment disputes or duplicate transfers."
      lastUpdated="December 2026"
    >
      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0B1024] p-6 text-sm leading-relaxed text-slate-300">
        <h2 className="font-display text-lg font-semibold text-white">1. Free Plan Preservation</h2>
        <p>
          The Free Plan remains permanently available. If you cancel or choose not to renew
          PRATIBHA PRO, your account, mission progress, Skill Constellation, and Prooffolio remain
          saved and accessible under Free Plan limits.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">2. Subscription Cancellation</h2>
        <p>
          You may cancel future PRATIBHA PRO renewals at any time from your Subscription &amp;
          Billing page. Cancelling stops future renewals while keeping access active through the
          end of your currently verified paid period.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">3. Pending, Failed, or Duplicate Payments</h2>
        <p>
          PRATIBHA PRO activates only after genuine payment verification. If a payment was deducted
          but remains unverified, failed to match an order, or was accidentally transferred twice,
          please email us with your Order ID, payment date, and transaction reference number
          (UTR/RRN) so our team can review the transaction record.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">4. Refund Review Process</h2>
        <p>
          Refund eligibility is reviewed case-by-case against verified payment records (for example,
          duplicate charges or unactivated verified payments). Never send your UPI PIN, OTP, bank
          password, or account recovery code in a refund request.
        </p>

        <h2 className="pt-2 font-display text-lg font-semibold text-white">5. Refund &amp; Cancellation Contact Details</h2>
        <p>
          To ask about a cancellation, billing issue, or refund request, contact{' '}
          <strong className="text-white">{OFFICIAL_BUSINESS_NAME}</strong> at{' '}
          <a
            href={buildBusinessMailtoHref('PRATIBHA Refund & Cancellation Enquiry')}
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
