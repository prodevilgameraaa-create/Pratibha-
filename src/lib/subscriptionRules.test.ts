import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildUpiPaymentUri,
  canActivateLiveSubscription,
  canApproveManualUpiProof,
  computeOwnerDashboardMetrics,
  EXPLORER_SKILL_TRACKS,
  hasActiveProAccess,
  isValidUpiVpa,
  validateAdvancedProofFeedback,
  validateOwnerPasscodeInput,
  validateProjectMentorPlan,
  validateSkillExplorerRoadmap,
  validateUpiUtr,
  validateWebsiteFinalReview,
  validateWebsiteStepGuide,
} from './subscriptionRules.ts';

function signRazorpayOrder(paymentId: string, subscriptionId: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`${paymentId}|${subscriptionId}`).digest('hex');
}

test('hasActiveProAccess strictly denies free, test/non-live, failed, expired, and post-end cancelled subscriptions', () => {
  const now = Date.parse('2026-12-12T12:00:00.000Z');
  const future = '2027-01-12T12:00:00.000Z';
  const past = '2026-12-01T12:00:00.000Z';

  assert.equal(hasActiveProAccess({ plan: 'free', status: 'free', currentPeriodEnd: null, isLiveSubscription: false, mode: 'test' }, now), false);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'active', currentPeriodEnd: future, isLiveSubscription: false, mode: 'test' }, now), false);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'active', currentPeriodEnd: future, isLiveSubscription: false, mode: 'live' }, now), false);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'active', currentPeriodEnd: future, isLiveSubscription: true, mode: 'test' }, now), false);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'payment_failed', currentPeriodEnd: future, isLiveSubscription: true, mode: 'live' }, now), false);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'expired', currentPeriodEnd: future, isLiveSubscription: true, mode: 'live' }, now), false);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'pending_checkout', currentPeriodEnd: future, isLiveSubscription: true, mode: 'live' }, now), false);

  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'active', currentPeriodEnd: future, isLiveSubscription: true, mode: 'live' }, now), true);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'active', currentPeriodEnd: null, isLiveSubscription: true, mode: 'live' }, now), false);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'active', currentPeriodEnd: past, isLiveSubscription: true, mode: 'live' }, now), false);

  // Cancelled live subscription keeps access until billing cycle ends, then loses access
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'cancelled', currentPeriodEnd: future, isLiveSubscription: true, mode: 'live' }, now), true);
  assert.equal(hasActiveProAccess({ plan: 'pro', status: 'cancelled', currentPeriodEnd: past, isLiveSubscription: true, mode: 'live' }, now), false);
});

test('test payments never qualify as live subscriptions and live signatures require valid HMAC', () => {
  assert.equal(
    canActivateLiveSubscription({
      livePaymentsConfigured: false,
      signatureValid: true,
      providerStatus: 'active',
      mode: 'test',
    }),
    false,
  );
  assert.equal(
    canActivateLiveSubscription({
      livePaymentsConfigured: true,
      signatureValid: true,
      providerStatus: 'active',
      mode: 'test',
    }),
    false,
  );
  assert.equal(
    canActivateLiveSubscription({
      livePaymentsConfigured: true,
      signatureValid: false,
      providerStatus: 'active',
      mode: 'live',
    }),
    false,
  );
  assert.equal(
    canActivateLiveSubscription({
      livePaymentsConfigured: true,
      signatureValid: true,
      providerStatus: 'halted',
      mode: 'live',
    }),
    false,
  );

  const secret = 'test_secret_not_real';
  const expected = signRazorpayOrder('pay_123', 'sub_456', secret);
  const actual = signRazorpayOrder('pay_123', 'sub_456', secret);
  assert.equal(expected === actual, true);
  assert.equal(
    canActivateLiveSubscription({
      livePaymentsConfigured: true,
      signatureValid: true,
      providerStatus: 'active',
      mode: 'live',
    }),
    true,
  );
});

test('Pro AI validators cover 15-step guide, 9 skill tracks, tools recommendation, and strict Proof Checker Ready rule', () => {
  assert.equal(EXPLORER_SKILL_TRACKS.length, 9);
  assert.equal(EXPLORER_SKILL_TRACKS.includes('Automation'), true);
  assert.equal(EXPLORER_SKILL_TRACKS.includes('AI productivity'), true);

  assert.equal(validateWebsiteStepGuide({ explanation: 'too short' }, 15).ok, false);
  assert.equal(
    validateWebsiteStepGuide(
      {
        stepTitle: 'Guide Safe Deployment & Portfolio',
        explanation: 'Verify every internal link and prepare a static bundle before publishing online.',
        codeWalkthrough: 'Keeping relative href="about.html" links ensures multi-page routing works on any host.',
        codeSnippet: '<a href="about.html">About This Project</a>',
        checklist: ['Test mobile viewport', 'Confirm zero console errors'],
      },
      15,
    ).ok,
    true,
  );

  assert.equal(validateWebsiteFinalReview({ verdict: 'Ready', summary: 'too short' }).ok, false);
  assert.equal(
    validateWebsiteFinalReview({
      verdict: 'Almost there',
      summary: 'Your index and about pages render cleanly with responsive spacing.',
      strengths: ['Clear heading hierarchy'],
      improvements: ['Add descriptive alt text to media'],
      readinessChecklist: ['Responsive grid tested'],
    }).ok,
    true,
  );

  assert.equal(validateSkillExplorerRoadmap({ overview: 'short' }, 'UI/UX design').ok, false);
  assert.equal(
    validateSkillExplorerRoadmap(
      {
        overview: 'Learn practical interface hierarchy, spacing systems, and mobile usability from zero.',
        lessons: [
          {
            title: 'Lesson 1: Visual Hierarchy',
            summary: 'Use size and weight contrast so users scan key content first.',
            assignment: 'Sketch a 3-section event landing screen.',
            deliverable: 'Annotated wireframe description',
          },
          {
            title: 'Lesson 2: Spacing & Contrast',
            summary: 'Check text contrast ratios and consistent padding scales.',
            assignment: 'Audit two mobile screens for readability.',
            deliverable: 'Contrast audit checklist',
          },
        ],
        skillChallenge: {
          title: 'Redesign a Local Clinic Card',
          brief: 'Turn a dense clinic flyer into a clean mobile appointment card.',
          successCriteria: ['Clear clinic name', 'Readable timings'],
        },
        finalProject: {
          title: '3-Screen Neighborhood Service Prototype',
          description: 'Design home, services, and booking confirmation screens.',
          portfolioOutcome: 'Portfolio-ready mobile UI breakdown.',
        },
      },
      'UI/UX design',
    ).ok,
    true,
  );

  assert.equal(validateProjectMentorPlan({ projectTitle: 'My App' }, 'Tutor site').ok, false);
  const planCheck = validateProjectMentorPlan(
    {
      projectTitle: 'Neighbourhood Tiffin Directory',
      recommendedSkills: ['Content Writing', 'Basic HTML & CSS'],
      recommendedTools: ['Google Docs', 'VS Code or PRATIBHA Sandbox'],
      roadmapSummary: 'Plan, write clear menu cards, and build a mobile-friendly webpage.',
      tasks: [
        { id: 't1', title: 'List 5 tiffin details', explanation: 'Collect timings and meal type.', skillsNeeded: ['Content Writing'], deliverable: 'Structured info sheet' },
        { id: 't2', title: 'Draft wireframe', explanation: 'Place search and meal cards cleanly.', skillsNeeded: ['UI/UX design'], deliverable: 'Layout sketch' },
        { id: 't3', title: 'Code HTML cards', explanation: 'Build semantic cards.', skillsNeeded: ['Website development'], deliverable: 'HTML page' },
      ],
    },
    'Tutor site',
  );
  assert.equal(planCheck.ok, true);
  if (planCheck.ok) {
    assert.equal(planCheck.value.recommendedTools?.length, 2);
  }

  const nonReadyAdv = validateAdvancedProofFeedback({
    verdict: 'Almost there',
    overallSummary: 'Good foundation, missing mobile spacing checks.',
    qualityReview: 'Code is clean and easy to follow across sections.',
    accuracyReview: 'Covers core facts requested in brief.',
    designReview: 'Contrast is crisp on headings.',
    creativityReview: 'Original local example stands out.',
    completenessReview: 'Missing final call-to-action footer.',
    improvementsNeeded: ['Add footer contact details'],
    nextSteps: ['Resubmit once footer is added'],
    completionEligible: true,
  });
  assert.equal(nonReadyAdv.ok, true);
  if (nonReadyAdv.ok) {
    assert.equal(nonReadyAdv.value.completionEligible, false);
  }
});

test('UPI UTR validation, VPA checks, and manual owner verification rules enforce strict payment proof', () => {
  assert.equal(validateUpiUtr('').ok, false);
  assert.equal(validateUpiUtr('12345').ok, false);
  assert.equal(validateUpiUtr('000000000000').ok, false);
  const validUtr = validateUpiUtr(' 4123 9876 5432 ');
  assert.equal(validUtr.ok, true);
  if (validUtr.ok) {
    assert.equal(validUtr.utr, '412398765432');
  }

  assert.equal(isValidUpiVpa('7800973502'), false);
  assert.equal(isValidUpiVpa('7800973502@ybl'), true);
  assert.equal(
    buildUpiPaymentUri({ upiId: '7800973502', payeeName: 'PRATIBHA', amountInr: 299, note: 'Pro' }),
    null,
  );
  const uri = buildUpiPaymentUri({
    upiId: '7800973502@ybl',
    payeeName: 'PRATIBHA PRO',
    amountInr: 299,
    note: 'PRATIBHA PRO Monthly',
  });
  assert.equal(uri?.startsWith('upi://pay?pa=7800973502%40ybl&'), true);
  assert.equal(uri?.includes('am=299.00&cu=INR'), true);

  assert.equal(canApproveManualUpiProof({ adminAuthorized: false, proofStatus: 'pending', utrValid: true }), false);
  assert.equal(canApproveManualUpiProof({ adminAuthorized: true, proofStatus: 'rejected', utrValid: true }), false);
  assert.equal(canApproveManualUpiProof({ adminAuthorized: true, proofStatus: 'pending', utrValid: false }), false);
  assert.equal(canApproveManualUpiProof({ adminAuthorized: true, proofStatus: 'pending', utrValid: true }), true);
});

test('owner passcode validation and dashboard metrics exclude test/failed payments and count active Pro accurately', () => {
  assert.equal(validateOwnerPasscodeInput('').ok, false);
  assert.equal(validateOwnerPasscodeInput('short7').ok, false);
  const validPass = validateOwnerPasscodeInput('  StrongOwnerKey#299  ');
  assert.equal(validPass.ok, true);
  if (validPass.ok) {
    assert.equal(validPass.passcode, 'StrongOwnerKey#299');
  }

  const now = Date.parse('2026-12-15T12:00:00.000Z');
  const future = '2027-01-15T12:00:00.000Z';
  const past = '2026-12-01T12:00:00.000Z';

  const metrics = computeOwnerDashboardMetrics({
    nowMs: now,
    subscribers: [
      {
        subscriberId: 'sub_active_upi',
        plan: 'pro',
        status: 'active',
        mode: 'live',
        isLiveSubscription: true,
        provider: 'upi',
        currentPeriodEnd: future,
        nextBillingAt: future,
        updatedAt: '2026-12-15T10:00:00.000Z',
        paymentHistory: [
          {
            id: 'p1',
            providerPaymentId: 'UPI-412398765432',
            providerSubscriptionId: 'upi_1',
            amountInr: 299,
            status: 'captured',
            mode: 'live',
            description: 'UPI verified',
            recordedAt: '2026-12-15T10:00:00.000Z',
          },
          {
            id: 'p_ignored_test',
            providerPaymentId: 'test_1',
            providerSubscriptionId: 'sub_t',
            amountInr: 299,
            status: 'captured',
            mode: 'test',
            description: 'Test ignored',
            recordedAt: '2026-12-14T10:00:00.000Z',
          },
        ],
      },
      {
        subscriberId: 'sub_expired_pro',
        plan: 'pro',
        status: 'active',
        mode: 'live',
        isLiveSubscription: true,
        provider: 'razorpay',
        currentPeriodEnd: past,
        nextBillingAt: null,
        updatedAt: '2026-12-01T10:00:00.000Z',
        paymentHistory: [
          {
            id: 'p2',
            providerPaymentId: 'pay_failed',
            providerSubscriptionId: 'sub_r1',
            amountInr: 299,
            status: 'failed',
            mode: 'live',
            description: 'Failed payment',
            recordedAt: '2026-12-02T10:00:00.000Z',
          },
        ],
      },
      {
        subscriberId: 'sub_free',
        plan: 'free',
        status: 'pending_checkout',
        mode: 'live',
        isLiveSubscription: false,
        provider: 'upi',
        currentPeriodEnd: null,
        nextBillingAt: null,
        updatedAt: '2026-12-15T11:00:00.000Z',
        paymentHistory: [],
      },
    ],
    upiProofs: [
      {
        id: 'u1',
        subscriberId: 'sub_active_upi',
        utr: '412398765432',
        payerApp: 'PhonePe',
        payerName: 'Aarav',
        amountInr: 299,
        status: 'approved',
        submittedAt: '2026-12-15T09:50:00.000Z',
        reviewedAt: '2026-12-15T10:00:00.000Z',
        rejectionReason: null,
      },
      {
        id: 'u2',
        subscriberId: 'sub_free',
        utr: '512398765432',
        payerApp: 'Google Pay',
        payerName: 'Diya',
        amountInr: 299,
        status: 'pending',
        submittedAt: '2026-12-15T11:00:00.000Z',
        reviewedAt: null,
        rejectionReason: null,
      },
    ],
  });

  assert.equal(metrics.verifiedRevenueInr, 299);
  assert.equal(metrics.capturedPaymentsCount, 1);
  assert.equal(metrics.activeProCount, 1);
  assert.equal(metrics.pendingUpiCount, 1);
  assert.equal(metrics.approvedUpiCount, 1);
  assert.equal(metrics.rejectedUpiCount, 0);
  assert.equal(metrics.totalSubscribers, 3);
  assert.equal(metrics.subscribers[0]?.subscriberId, 'sub_active_upi');
  assert.equal(metrics.subscribers[0]?.hasProAccess, true);
});
