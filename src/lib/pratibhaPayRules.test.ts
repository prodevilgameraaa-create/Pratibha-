import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGooglePayTransactionLookupPayload,
  buildGooglePayWebPaymentRequestPayload,
  canActivateProForPaymentStatus,
  computePayDashboardSummary,
  evaluateAvailablePaymentMethods,
  evaluateTwoStepUtrVerification,
  formatMerchantTransactionId,
  formatPratibhaOrderId,
  getMerchantDisplayStatus,
  isOrderExpired,
  isValidPaymentTransition,
  mapGooglePayTransactionStatus,
  maskMerchantIdentifier,
  normalizeSubmittedUtr,
  validateMerchantAccountInput,
  validateWebhookEventMatch,
} from './pratibhaPayRules.ts';

test('maskMerchantIdentifier masks merchant IDs and UPI IDs safely', () => {
  const upi = maskMerchantIdentifier('pratibhaowner@okaxis');
  assert.ok(upi.endsWith('@okaxis'));
  assert.ok(!upi.includes('pratibhaowner'));
  assert.ok(upi.includes('•'));

  const mid = maskMerchantIdentifier('acc_RZP1234567890');
  assert.ok(mid.startsWith('acc'));
  assert.ok(mid.endsWith('7890'));
  assert.ok(!mid.includes('123456'));
});

test('validateMerchantAccountInput rejects forbidden sensitive credential fields', () => {
  const withPassword = validateMerchantAccountInput({
    displayName: 'Google Pay Account',
    provider: 'google_pay_provider',
    mode: 'test',
    password: 'super-secret-password',
  });
  assert.equal(withPassword.ok, false);
  if (!withPassword.ok) {
    assert.equal(withPassword.code, 'FORBIDDEN_CREDENTIAL_FIELD');
  }

  const withOtp = validateMerchantAccountInput({
    displayName: 'Bank Account',
    provider: 'bank_api',
    mode: 'live',
    otp: '123456',
  });
  assert.equal(withOtp.ok, false);

  const valid = validateMerchantAccountInput({
    displayName: 'Razorpay Primary Merchant',
    provider: 'razorpay',
    mode: 'test',
    merchantIdentifier: 'mid_PRATIBHA_TEST_9988',
    merchantUpiId: 'pratibha.pay@okhdfcbank',
    envKeyRef: 'RAZORPAY_KEY_ID',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.provider, 'razorpay');
    assert.ok(!valid.value.maskedAccountId.includes('PRATIBHA_TEST'));
  }
});

test('canActivateProForPaymentStatus strictly requires live verified SUCCESS', () => {
  assert.equal(
    canActivateProForPaymentStatus({
      status: 'SUCCESS',
      mode: 'live',
      signatureValid: true,
      amountMatched: true,
      currencyMatched: true,
    }),
    true,
  );
  assert.equal(
    canActivateProForPaymentStatus({
      status: 'SUCCESS',
      mode: 'test',
      signatureValid: true,
      amountMatched: true,
      currencyMatched: true,
    }),
    false,
  );
  assert.equal(
    canActivateProForPaymentStatus({
      status: 'PENDING',
      mode: 'live',
      signatureValid: true,
      amountMatched: true,
      currencyMatched: true,
    }),
    false,
  );
  assert.equal(
    canActivateProForPaymentStatus({
      status: 'UNDER_REVIEW',
      mode: 'live',
      signatureValid: true,
      amountMatched: true,
      currencyMatched: true,
    }),
    false,
  );
  assert.equal(
    canActivateProForPaymentStatus({
      status: 'SUCCESS',
      mode: 'live',
      signatureValid: false,
      amountMatched: true,
      currencyMatched: true,
    }),
    false,
  );
});

test('validateWebhookEventMatch rejects invalid signatures, duplicates, unknown orders, and mismatches', () => {
  const base = {
    orderExists: true,
    currentOrderStatus: 'PENDING' as const,
    orderExpiresAt: '2026-12-30T12:00:00.000Z',
    expectedAmountPaise: 29900,
    receivedAmountPaise: 29900,
    expectedCurrency: 'INR',
    receivedCurrency: 'INR',
    incomingStatus: 'SUCCESS' as const,
    signatureValid: true,
    isDuplicateEvent: false,
    nowMs: Date.parse('2026-12-26T10:00:00.000Z'),
  };

  assert.equal(validateWebhookEventMatch({ ...base, signatureValid: false }).code, 'INVALID_SIGNATURE');
  assert.equal(validateWebhookEventMatch({ ...base, isDuplicateEvent: true }).code, 'DUPLICATE_EVENT');
  assert.equal(validateWebhookEventMatch({ ...base, orderExists: false }).code, 'ORDER_NOT_FOUND');

  const wrongAmount = validateWebhookEventMatch({ ...base, receivedAmountPaise: 10000 });
  assert.equal(wrongAmount.accepted, false);
  assert.equal(wrongAmount.code, 'AMOUNT_MISMATCH');
  assert.equal(wrongAmount.finalStatus, 'UNDER_REVIEW');
  assert.equal(wrongAmount.shouldActivatePro, false);

  const wrongCurrency = validateWebhookEventMatch({ ...base, receivedCurrency: 'USD' });
  assert.equal(wrongCurrency.code, 'CURRENCY_MISMATCH');
  assert.equal(wrongCurrency.shouldActivatePro, false);

  const expired = validateWebhookEventMatch({
    ...base,
    orderExpiresAt: '2026-12-26T09:00:00.000Z',
  });
  assert.equal(expired.code, 'EXPIRED_ORDER_PAYMENT');
  assert.equal(expired.finalStatus, 'UNDER_REVIEW');
  assert.equal(expired.shouldActivatePro, false);

  const validSuccess = validateWebhookEventMatch(base);
  assert.equal(validSuccess.accepted, true);
  assert.equal(validSuccess.finalStatus, 'SUCCESS');
  assert.equal(validSuccess.shouldActivatePro, true);

  const refund = validateWebhookEventMatch({
    ...base,
    currentOrderStatus: 'SUCCESS',
    incomingStatus: 'REFUNDED',
  });
  assert.equal(refund.accepted, true);
  assert.equal(refund.finalStatus, 'REFUNDED');
  assert.equal(refund.shouldRevokePro, true);
});

test('isValidPaymentTransition enforces strict state machine', () => {
  assert.equal(isValidPaymentTransition('PENDING', 'SUCCESS'), true);
  assert.equal(isValidPaymentTransition('SUCCESS', 'REFUNDED'), true);
  assert.equal(isValidPaymentTransition('FAILED', 'SUCCESS'), false);
  assert.equal(isValidPaymentTransition('REFUNDED', 'SUCCESS'), false);
  assert.equal(isValidPaymentTransition('SUCCESS', 'SUCCESS'), false);
});

test('evaluateAvailablePaymentMethods hides unconfigured automatic methods', () => {
  const unconfigured = evaluateAvailablePaymentMethods({
    razorpayConfigured: false,
    internationalCardsEnabled: false,
    manualUpiConfigured: true,
    region: 'india',
  });
  assert.equal(unconfigured.length, 1);
  assert.equal(unconfigured[0].id, 'manual_upi');
  assert.equal(unconfigured[0].verificationType, 'manual');

  const liveIndia = evaluateAvailablePaymentMethods({
    razorpayConfigured: true,
    internationalCardsEnabled: false,
    manualUpiConfigured: true,
    region: 'india',
  });
  assert.ok(liveIndia.some((m) => m.id === 'upi'));
  assert.ok(liveIndia.some((m) => m.id === 'gpay_upi'));
  assert.ok(liveIndia.some((m) => m.id === 'card_debit'));
  assert.ok(liveIndia.some((m) => m.id === 'card_credit'));
  assert.ok(liveIndia.some((m) => m.id === 'netbanking'));

  const intlUnconfigured = evaluateAvailablePaymentMethods({
    razorpayConfigured: true,
    internationalCardsEnabled: false,
    manualUpiConfigured: true,
    region: 'international',
  });
  assert.equal(intlUnconfigured.length, 0);
});

test('formatPratibhaOrderId and isOrderExpired work cleanly', () => {
  const id = formatPratibhaOrderId(new Date('2026-12-25T20:00:00.000Z'), 'a1b2c3d4');
  // 20:00 UTC is 01:30 IST on 2026-12-26
  assert.equal(id, 'PRT-20261226-A1B2C3');
  const mtx = formatMerchantTransactionId(id, 'ff1122');
  assert.match(mtx, /^MTX-[A-Z0-9]+-FF1122$/);
  assert.equal(isOrderExpired('2026-12-26T00:00:00.000Z', Date.parse('2026-12-26T00:01:00.000Z')), true);
  assert.equal(isOrderExpired('2026-12-26T02:00:00.000Z', Date.parse('2026-12-26T00:01:00.000Z')), false);
});

test('validateWebhookEventMatch enforces customer identity, merchant recipient, and transaction uniqueness', () => {
  const base = {
    orderExists: true,
    currentOrderStatus: 'PENDING' as const,
    orderExpiresAt: '2026-12-30T12:00:00.000Z',
    expectedAmountPaise: 29900,
    receivedAmountPaise: 29900,
    expectedCurrency: 'INR',
    receivedCurrency: 'INR',
    incomingStatus: 'SUCCESS' as const,
    signatureValid: true,
    isDuplicateEvent: false,
    expectedCustomerId: 'USER-501',
    receivedCustomerId: 'USER-501',
    expectedMerchantRecipient: 'pratibha@okaxis',
    receivedMerchantRecipient: 'pratibha@okaxis',
    nowMs: Date.parse('2026-12-26T10:00:00.000Z'),
  };

  const wrongCust = validateWebhookEventMatch({ ...base, receivedCustomerId: 'USER-502' });
  assert.equal(wrongCust.code, 'CUSTOMER_IDENTITY_MISMATCH');
  assert.equal(wrongCust.finalStatus, 'UNDER_REVIEW');
  assert.equal(wrongCust.shouldActivatePro, false);

  const wrongMerchant = validateWebhookEventMatch({
    ...base,
    receivedMerchantRecipient: 'other@okicici',
  });
  assert.equal(wrongMerchant.code, 'MERCHANT_RECIPIENT_MISMATCH');
  assert.equal(wrongMerchant.finalStatus, 'UNDER_REVIEW');
  assert.equal(wrongMerchant.shouldActivatePro, false);

  const reusedTx = validateWebhookEventMatch({
    ...base,
    isDuplicateTransactionReference: true,
  });
  assert.equal(reusedTx.code, 'DUPLICATE_TRANSACTION_REFERENCE');
  assert.equal(reusedTx.finalStatus, 'UNDER_REVIEW');
  assert.equal(reusedTx.shouldActivatePro, false);
});

test('Google Pay India Omnichannel and Web Payment Request helpers match official schema', () => {
  assert.equal(mapGooglePayTransactionStatus('SUCCESS'), 'SUCCESS');
  assert.equal(mapGooglePayTransactionStatus('FAILURE'), 'FAILED');
  assert.equal(mapGooglePayTransactionStatus('DECLINED'), 'FAILED');
  assert.equal(mapGooglePayTransactionStatus('IN_PROGRESS'), 'PROCESSING');
  assert.equal(mapGooglePayTransactionStatus('PAYMENT_NOT_INITIATED'), 'PENDING');
  assert.equal(mapGooglePayTransactionStatus('UNKNOWN_STATUS'), 'UNDER_REVIEW');

  const lookup = buildGooglePayTransactionLookupPayload({
    googleMerchantId: 'ABCDE12345',
    merchantTransactionId: 'MTX-123',
  });
  assert.deepEqual(lookup, {
    merchantInfo: { googleMerchantId: 'ABCDE12345' },
    transactionIdentifier: { merchantTransactionId: 'MTX-123' },
  });

  const webReq = buildGooglePayWebPaymentRequestPayload({
    payeeVpa: 'merchant@okaxis',
    payeeName: 'PRATIBHA',
    mcc: '8299',
    merchantTransactionId: 'MTX-123',
    referenceUrl: 'https://pratibha.example/pro',
    amountInr: 299,
    transactionNote: 'PRATIBHA Monthly PRO',
  });
  assert.equal(webReq.supportedMethods, 'https://tez.google.com/pay');
  assert.equal(webReq.amount.currency, 'INR');
  assert.equal(webReq.amount.value, '299.00');
  assert.equal(webReq.data.pa, 'merchant@okaxis');

  const directOnly = evaluateAvailablePaymentMethods({
    directGpayMerchantConfigured: true,
    razorpayConfigured: false,
    internationalCardsEnabled: false,
    manualUpiConfigured: true,
    region: 'india',
  });
  assert.equal(directOnly[0].id, 'gpay_upi');
  assert.equal(directOnly[0].provider, 'google_pay_provider');
});

test('computePayDashboardSummary aggregates verified metrics accurately', () => {
  const nowMs = Date.parse('2026-12-26T10:00:00.000Z');
  const summary = computePayDashboardSummary(
    [
      {
        status: 'SUCCESS',
        mode: 'test',
        billingCycle: 'monthly',
        paymentMethod: 'upi',
        receivedAmountPaise: 29900,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:00:00.000Z',
      },
      {
        status: 'SUCCESS',
        mode: 'test',
        billingCycle: 'annual',
        paymentMethod: 'card_credit',
        receivedAmountPaise: 249900,
        expectedAmountPaise: 249900,
        createdAt: '2026-12-20T09:00:00.000Z',
      },
      {
        status: 'PENDING',
        mode: 'test',
        billingCycle: 'monthly',
        paymentMethod: 'upi',
        receivedAmountPaise: 0,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:30:00.000Z',
      },
      {
        status: 'FAILED',
        mode: 'test',
        billingCycle: 'monthly',
        paymentMethod: 'card_debit',
        receivedAmountPaise: 0,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:15:00.000Z',
      },
      {
        status: 'REFUNDED',
        mode: 'test',
        billingCycle: 'monthly',
        paymentMethod: 'upi',
        receivedAmountPaise: 29900,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-25T09:00:00.000Z',
      },
      {
        status: 'UNDER_REVIEW',
        mode: 'test',
        billingCycle: 'monthly',
        paymentMethod: 'upi',
        receivedAmountPaise: 10000,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:45:00.000Z',
      },
    ],
    nowMs,
  );

  assert.equal(summary.totalVerifiedCount, 2);
  assert.equal(summary.totalVerifiedRevenueInr, 2798);
  assert.equal(summary.todayPaymentsCount, 1);
  assert.equal(summary.todayRevenueInr, 299);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.failedCount, 1);
  assert.equal(summary.refundedCount, 1);
  assert.equal(summary.underReviewCount, 1);
  assert.equal(summary.monthlySubscriptionsCount, 1);
  assert.equal(summary.annualSubscriptionsCount, 1);
  assert.equal(summary.methodBreakdown[0].method, 'card_credit');
  assert.equal(summary.totalIncomingCount, 6);
  assert.equal(summary.rejectedCount, 0);
});

test('getMerchantDisplayStatus and normalizeSubmittedUtr behave accurately', () => {
  assert.equal(getMerchantDisplayStatus('NOT_CONNECTED'), 'Configuration Required');
  assert.equal(getMerchantDisplayStatus('DISCONNECTED'), 'Disconnected');
  assert.equal(getMerchantDisplayStatus('CONNECTING'), 'Pending Approval');
  assert.equal(getMerchantDisplayStatus('ACTION_REQUIRED', 'PENDING_PROVIDER_AUDIT'), 'Pending Approval');
  assert.equal(getMerchantDisplayStatus('CONNECTED', 'VERIFIED'), 'Connected');
  assert.equal(getMerchantDisplayStatus('VERIFIED', 'VERIFIED'), 'Connected');

  const ok = normalizeSubmittedUtr(' 4123 4567 8901 ');
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.utr, '412345678901');
  assert.equal(normalizeSubmittedUtr('').ok, false);
  assert.equal(normalizeSubmittedUtr('12').ok, false);
  assert.equal(normalizeSubmittedUtr('bad<script>').ok, false);
});

test('evaluateTwoStepUtrVerification enforces all 9 required scenarios', () => {
  const base = {
    orderExists: true,
    currentOrderStatus: 'VERIFICATION_PENDING' as const,
    expectedAmountPaise: 29900,
    expectedCurrency: 'INR',
    expectedMerchantAccount: 'pratibha@okaxis',
    expectedOrderRef: 'MTX-TEST-0001',
    submittedUtr: '412345678901',
    isDuplicateUtr: false,
    apiAvailable: true,
  };

  // 1. ₹299 received and UTR matches -> activate PRO
  const s1 = evaluateTwoStepUtrVerification({
    ...base,
    providerRecord: {
      found: true,
      amountPaise: 29900,
      currency: 'INR',
      status: 'SUCCESS',
      actualUtr: '412345678901',
      merchantAccount: 'pratibha@okaxis',
      merchantTransactionId: 'MTX-TEST-0001',
    },
  });
  assert.equal(s1.finalStatus, 'VERIFIED');
  assert.equal(s1.check1AmountPassed, true);
  assert.equal(s1.check2UtrPassed, true);
  assert.equal(s1.shouldActivatePro, true);

  // 2. ₹299 not received -> do not activate
  const s2 = evaluateTwoStepUtrVerification({
    ...base,
    providerRecord: {
      found: false,
      amountPaise: 0,
      currency: 'INR',
      status: 'UNKNOWN',
      actualUtr: null,
      merchantAccount: null,
      merchantTransactionId: null,
    },
  });
  assert.equal(s2.finalStatus, 'REJECTED');
  assert.equal(s2.code, 'TRANSACTION_NOT_RECEIVED');
  assert.equal(s2.shouldActivatePro, false);

  // 3. Wrong UTR -> do not activate
  const s3 = evaluateTwoStepUtrVerification({
    ...base,
    providerRecord: {
      found: true,
      amountPaise: 29900,
      currency: 'INR',
      status: 'SUCCESS',
      actualUtr: '999999999999',
      merchantAccount: 'pratibha@okaxis',
      merchantTransactionId: 'MTX-TEST-0001',
    },
  });
  assert.equal(s3.finalStatus, 'REJECTED');
  assert.equal(s3.code, 'UTR_MISMATCH');
  assert.equal(s3.check1AmountPassed, true);
  assert.equal(s3.check2UtrPassed, false);
  assert.equal(s3.shouldActivatePro, false);

  // 4. Correct UTR but wrong amount -> do not activate
  const s4 = evaluateTwoStepUtrVerification({
    ...base,
    providerRecord: {
      found: true,
      amountPaise: 20000,
      currency: 'INR',
      status: 'SUCCESS',
      actualUtr: '412345678901',
      merchantAccount: 'pratibha@okaxis',
      merchantTransactionId: 'MTX-TEST-0001',
    },
  });
  assert.equal(s4.finalStatus, 'REJECTED');
  assert.equal(s4.code, 'AMOUNT_MISMATCH');
  assert.equal(s4.check1AmountPassed, false);
  assert.equal(s4.check2UtrPassed, true);
  assert.equal(s4.shouldActivatePro, false);

  // 5. Same UTR submitted twice -> reject duplicate
  const s5 = evaluateTwoStepUtrVerification({
    ...base,
    isDuplicateUtr: true,
    providerRecord: null,
  });
  assert.equal(s5.finalStatus, 'REJECTED');
  assert.equal(s5.code, 'DUPLICATE_UTR');
  assert.equal(s5.shouldActivatePro, false);

  // 6. Payment pending -> do not activate
  const s6 = evaluateTwoStepUtrVerification({
    ...base,
    providerRecord: {
      found: true,
      amountPaise: 29900,
      currency: 'INR',
      status: 'PENDING',
      actualUtr: '412345678901',
      merchantAccount: 'pratibha@okaxis',
      merchantTransactionId: 'MTX-TEST-0001',
    },
  });
  assert.equal(s6.finalStatus, 'PAYMENT_PENDING');
  assert.equal(s6.shouldActivatePro, false);

  // 7. Payment failed -> do not activate
  const s7 = evaluateTwoStepUtrVerification({
    ...base,
    providerRecord: {
      found: true,
      amountPaise: 29900,
      currency: 'INR',
      status: 'FAILED',
      actualUtr: '412345678901',
      merchantAccount: 'pratibha@okaxis',
      merchantTransactionId: 'MTX-TEST-0001',
    },
  });
  assert.equal(s7.finalStatus, 'FAILED');
  assert.equal(s7.shouldActivatePro, false);

  // 8. Payment reversed -> revoke or suspend access
  const s8 = evaluateTwoStepUtrVerification({
    ...base,
    providerRecord: {
      found: true,
      amountPaise: 29900,
      currency: 'INR',
      status: 'REVERSED',
      actualUtr: '412345678901',
      merchantAccount: 'pratibha@okaxis',
      merchantTransactionId: 'MTX-TEST-0001',
    },
  });
  assert.equal(s8.finalStatus, 'REFUNDED');
  assert.equal(s8.code, 'PAYMENT_REVERSED');
  assert.equal(s8.shouldActivatePro, false);
  assert.equal(s8.shouldRevokePro, true);

  // 9. Verification API unavailable -> UNDER_REVIEW
  const s9 = evaluateTwoStepUtrVerification({
    ...base,
    apiAvailable: false,
    providerRecord: null,
  });
  assert.equal(s9.finalStatus, 'UNDER_REVIEW');
  assert.equal(s9.code, 'VERIFICATION_API_UNAVAILABLE');
  assert.equal(s9.shouldActivatePro, false);
  assert.equal(s9.customerMessage, 'Payment submitted — verification pending.');
});

test('computePayDashboardSummary groups new statuses correctly', () => {
  const nowMs = Date.parse('2026-12-26T10:00:00.000Z');
  const summary = computePayDashboardSummary(
    [
      {
        status: 'VERIFIED',
        mode: 'live',
        billingCycle: 'monthly',
        paymentMethod: 'gpay_upi',
        receivedAmountPaise: 29900,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:00:00.000Z',
      },
      {
        status: 'VERIFICATION_PENDING',
        mode: 'live',
        billingCycle: 'monthly',
        paymentMethod: 'gpay_upi',
        receivedAmountPaise: 0,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:10:00.000Z',
      },
      {
        status: 'REJECTED',
        mode: 'live',
        billingCycle: 'monthly',
        paymentMethod: 'gpay_upi',
        receivedAmountPaise: 0,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:20:00.000Z',
      },
      {
        status: 'UNDER_REVIEW',
        mode: 'live',
        billingCycle: 'monthly',
        paymentMethod: 'gpay_upi',
        receivedAmountPaise: 0,
        expectedAmountPaise: 29900,
        createdAt: '2026-12-26T09:30:00.000Z',
      },
    ],
    nowMs,
  );
  assert.equal(summary.totalIncomingCount, 4);
  assert.equal(summary.totalVerifiedCount, 1);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.rejectedCount, 1);
  assert.equal(summary.underReviewCount, 1);
});
