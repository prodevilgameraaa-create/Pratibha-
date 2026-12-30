export const PRATIBHA_PAY_STATUSES = [
  'CREATED',
  'PAYMENT_PENDING',
  'VERIFICATION_PENDING',
  'VERIFIED',
  'REJECTED',
  'PENDING',
  'PROCESSING',
  'SUCCESS',
  'FAILED',
  'CANCELLED',
  'REFUNDED',
  'EXPIRED',
  'UNDER_REVIEW',
] as const;

export type PratibhaPayStatus = (typeof PRATIBHA_PAY_STATUSES)[number];

export const MERCHANT_CONNECTION_STATUSES = [
  'NOT_CONNECTED',
  'CONNECTING',
  'CONNECTED',
  'VERIFIED',
  'ACTION_REQUIRED',
  'DISCONNECTED',
  'CONNECTION_ERROR',
] as const;

export type MerchantConnectionStatus = (typeof MERCHANT_CONNECTION_STATUSES)[number];

export type MerchantDisplayStatus =
  | 'Connected'
  | 'Disconnected'
  | 'Pending Approval'
  | 'Configuration Required';

export function getMerchantDisplayStatus(
  status: MerchantConnectionStatus | undefined | null,
  verificationStatus?: string | null,
): MerchantDisplayStatus {
  if (!status || status === 'NOT_CONNECTED') return 'Configuration Required';
  if (status === 'DISCONNECTED') return 'Disconnected';
  if (status === 'CONNECTED' || status === 'VERIFIED') {
    if (verificationStatus === 'PENDING_PROVIDER_AUDIT' || verificationStatus === 'INITIATION_ONLY') {
      return 'Pending Approval';
    }
    return 'Connected';
  }
  if (status === 'CONNECTING') return 'Pending Approval';
  if (
    verificationStatus === 'PENDING_PROVIDER_AUDIT' ||
    verificationStatus === 'INITIATION_ONLY'
  ) {
    return 'Pending Approval';
  }
  return 'Configuration Required';
}

export const MERCHANT_PROVIDERS = [
  'razorpay',
  'google_pay_provider',
  'bank_api',
  'manual_upi',
] as const;

export type MerchantProvider = (typeof MERCHANT_PROVIDERS)[number];

export const PRATIBHA_PAY_MODES = ['test', 'live'] as const;
export type PratibhaPayMode = (typeof PRATIBHA_PAY_MODES)[number];

export const PRATIBHA_PAYMENT_METHODS = [
  'upi',
  'gpay_upi',
  'card_debit',
  'card_credit',
  'netbanking',
  'international_card',
  'manual_upi',
] as const;

export type PratibhaPaymentMethod = (typeof PRATIBHA_PAYMENT_METHODS)[number];

export const DIRECT_GPAY_UNSUPPORTED_NOTICE =
  'Personal Google Pay login does not grant access to private transaction history. To accept direct Google Pay UPI payments with automatic verification, complete official Google Pay India merchant onboarding and configure your Google Merchant ID, MCC, verified Merchant UPI ID, and authorised Omnichannel/PSP credentials on the server.';

export const GOOGLE_PAY_WEB_DOCS_URL = 'https://developers.google.com/pay/india/api/web/intro';
export const GOOGLE_PAY_TX_DETAILS_DOCS_URL =
  'https://developers.google.com/pay/india/api/otherapis/omnichannel/get-transaction-details';
export const GOOGLE_PAY_OMNICHANNEL_ENDPOINT =
  'https://nbupayments.googleapis.com/v1/merchantTransactions:get';
export const GOOGLE_PAY_PAYMENT_METHOD_URI = 'https://tez.google.com/pay';

export const CUSTOMER_STATUS_MESSAGES: Record<PratibhaPayStatus, string> = {
  CREATED: 'Order created. Complete your UPI payment and submit the UTR/RRN reference number.',
  PAYMENT_PENDING: 'Payment is pending confirmation from the bank or payment provider.',
  VERIFICATION_PENDING: 'Payment submitted — verification pending.',
  VERIFIED: 'Payment verified. Your PRO subscription is active.',
  REJECTED: 'Payment could not be verified and was rejected.',
  PENDING: 'Payment is awaiting verification.',
  PROCESSING: 'Payment is being processed and verified with the payment provider.',
  SUCCESS: 'Payment verified. Your PRO subscription is active.',
  FAILED: 'Payment could not be verified.',
  CANCELLED: 'Payment was cancelled before completion.',
  REFUNDED: 'Payment has been refunded or reversed and PRO access has been updated.',
  EXPIRED: 'This payment order expired before verified payment arrived. Create a new order to retry.',
  UNDER_REVIEW:
    'Payment submitted — verification pending. Manual review against merchant bank/PSP records is required.',
};

export const ORDER_EXPIRY_MINUTES = 30;

export const ALLOWED_PAYMENT_TRANSITIONS: Record<PratibhaPayStatus, readonly PratibhaPayStatus[]> = {
  CREATED: [
    'PAYMENT_PENDING',
    'VERIFICATION_PENDING',
    'PENDING',
    'VERIFIED',
    'SUCCESS',
    'FAILED',
    'CANCELLED',
    'EXPIRED',
    'UNDER_REVIEW',
    'REJECTED',
  ],
  PAYMENT_PENDING: [
    'VERIFICATION_PENDING',
    'VERIFIED',
    'SUCCESS',
    'FAILED',
    'CANCELLED',
    'EXPIRED',
    'UNDER_REVIEW',
    'REJECTED',
  ],
  VERIFICATION_PENDING: [
    'PAYMENT_PENDING',
    'VERIFIED',
    'SUCCESS',
    'REJECTED',
    'FAILED',
    'UNDER_REVIEW',
    'CANCELLED',
    'REFUNDED',
  ],
  PENDING: [
    'PAYMENT_PENDING',
    'VERIFICATION_PENDING',
    'PROCESSING',
    'VERIFIED',
    'SUCCESS',
    'FAILED',
    'CANCELLED',
    'EXPIRED',
    'UNDER_REVIEW',
    'REJECTED',
  ],
  PROCESSING: ['VERIFIED', 'SUCCESS', 'FAILED', 'CANCELLED', 'EXPIRED', 'UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['VERIFIED', 'SUCCESS', 'REJECTED', 'FAILED', 'CANCELLED', 'REFUNDED'],
  VERIFIED: ['REFUNDED', 'REJECTED'],
  SUCCESS: ['REFUNDED', 'REJECTED'],
  FAILED: [],
  CANCELLED: [],
  REFUNDED: [],
  EXPIRED: [],
  REJECTED: ['UNDER_REVIEW'],
};

const FORBIDDEN_CREDENTIAL_KEY_PATTERN =
  /(password|passcode|pin|otp|cvv|cvc|cardnumber|card_number|bankpassword|secretkey|api_secret|privatekey)/i;

const DANGEROUS_UPI_PATTERN = /[<>"'`]/;

export interface AvailablePaymentMethodInfo {
  id: PratibhaPaymentMethod;
  label: string;
  region: 'india' | 'international' | 'all';
  verificationType: 'automatic' | 'manual';
  provider: MerchantProvider;
  description: string;
}

export interface MerchantAccountValidationInput {
  displayName?: unknown;
  provider?: unknown;
  mode?: unknown;
  merchantIdentifier?: unknown;
  merchantUpiId?: unknown;
  envKeyRef?: unknown;
  capabilities?: unknown;
  [key: string]: unknown;
}

export interface ValidatedMerchantAccountInput {
  displayName: string;
  provider: MerchantProvider;
  mode: PratibhaPayMode;
  maskedAccountId: string;
  merchantUpiId: string | null;
  envKeyRef: string | null;
  capabilities: PratibhaPaymentMethod[];
}

export function maskMerchantIdentifier(raw: string): string {
  const clean = raw.trim();
  if (!clean) return 'Not provided';
  if (clean.includes('@')) {
    const [local, domain] = clean.split('@');
    const safeLocal =
      local.length <= 2
        ? `${local[0] ?? '*'}*`
        : `${local.slice(0, 2)}${'•'.repeat(Math.min(Math.max(local.length - 4, 2), 6))}${local.slice(-2)}`;
    return `${safeLocal}@${domain}`;
  }
  if (clean.length <= 4) {
    return `${'•'.repeat(Math.max(clean.length - 1, 1))}${clean.slice(-1)}`;
  }
  const visibleEnd = clean.slice(-4);
  const visibleStart = clean.length >= 10 ? clean.slice(0, 3) : '';
  const maskLen = Math.min(Math.max(clean.length - visibleStart.length - visibleEnd.length, 4), 8);
  return `${visibleStart}${'•'.repeat(maskLen)}${visibleEnd}`;
}

export function canActivateProForPaymentStatus(params: {
  status: PratibhaPayStatus;
  mode: PratibhaPayMode;
  signatureValid: boolean;
  amountMatched: boolean;
  currencyMatched: boolean;
}): boolean {
  if (params.mode !== 'live') return false;
  return (
    (params.status === 'SUCCESS' || params.status === 'VERIFIED') &&
    params.signatureValid &&
    params.amountMatched &&
    params.currencyMatched
  );
}

export function isValidPaymentTransition(
  current: PratibhaPayStatus,
  next: PratibhaPayStatus,
): boolean {
  if (current === next) return false;
  return ALLOWED_PAYMENT_TRANSITIONS[current]?.includes(next) ?? false;
}

export function isOrderExpired(expiresAtIso: string | null | undefined, nowMs = Date.now()): boolean {
  if (!expiresAtIso) return false;
  const exp = Date.parse(expiresAtIso);
  if (!Number.isFinite(exp)) return false;
  return exp <= nowMs;
}

export function formatPratibhaOrderId(date: Date, randomHex: string): string {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const suffix = randomHex.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6).padEnd(6, '0');
  return `PRT-${yyyy}${mm}${dd}-${suffix}`;
}

export function formatMerchantTransactionId(orderId: string, randomHex: string): string {
  const cleanOrder = orderId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-8);
  const suffix = randomHex.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6).padEnd(6, '0');
  return `MTX-${cleanOrder}-${suffix}`;
}

export type GooglePayOmnichannelStatus =
  | 'SUCCESS'
  | 'FAILURE'
  | 'IN_PROGRESS'
  | 'PAYMENT_NOT_INITIATED'
  | 'DECLINED'
  | string;

export function mapGooglePayTransactionStatus(rawStatus: GooglePayOmnichannelStatus): PratibhaPayStatus {
  const norm = String(rawStatus || '').trim().toUpperCase();
  switch (norm) {
    case 'SUCCESS':
      return 'SUCCESS';
    case 'FAILURE':
    case 'DECLINED':
      return 'FAILED';
    case 'IN_PROGRESS':
      return 'PROCESSING';
    case 'PAYMENT_NOT_INITIATED':
      return 'PENDING';
    default:
      return 'UNDER_REVIEW';
  }
}

export function buildGooglePayTransactionLookupPayload(params: {
  googleMerchantId: string;
  merchantTransactionId: string;
}): {
  merchantInfo: { googleMerchantId: string };
  transactionIdentifier: { merchantTransactionId: string };
} {
  return {
    merchantInfo: {
      googleMerchantId: params.googleMerchantId.trim(),
    },
    transactionIdentifier: {
      merchantTransactionId: params.merchantTransactionId.trim(),
    },
  };
}

export function buildGooglePayWebPaymentRequestPayload(params: {
  payeeVpa: string;
  payeeName: string;
  mcc: string;
  merchantTransactionId: string;
  referenceUrl: string;
  amountInr: number;
  transactionNote: string;
}): {
  supportedMethods: string;
  data: {
    pa: string;
    pn: string;
    tr: string;
    url: string;
    mc: string;
    tn: string;
  };
  amount: {
    currency: 'INR';
    value: string;
  };
} {
  return {
    supportedMethods: GOOGLE_PAY_PAYMENT_METHOD_URI,
    data: {
      pa: params.payeeVpa.trim(),
      pn: params.payeeName.trim().slice(0, 60),
      tr: params.merchantTransactionId.trim(),
      url: params.referenceUrl.trim(),
      mc: params.mcc.trim(),
      tn: params.transactionNote.trim().slice(0, 80),
    },
    amount: {
      currency: 'INR',
      value: (Math.round(params.amountInr * 100) / 100).toFixed(2),
    },
  };
}

export function validateMerchantAccountInput(
  raw: MerchantAccountValidationInput,
):
  | { ok: true; value: ValidatedMerchantAccountInput }
  | { ok: false; code: string; error: string } {
  for (const key of Object.keys(raw ?? {})) {
    if (FORBIDDEN_CREDENTIAL_KEY_PATTERN.test(key)) {
      return {
        ok: false,
        code: 'FORBIDDEN_CREDENTIAL_FIELD',
        error:
          'Never submit passwords, UPI PINs, OTPs, CVVs, card numbers, or raw API secrets in Merchant Settings. Configure secrets only via server environment variables.',
      };
    }
  }

  const displayName = typeof raw.displayName === 'string' ? raw.displayName.trim() : '';
  if (displayName.length < 2 || displayName.length > 80) {
    return {
      ok: false,
      code: 'INVALID_DISPLAY_NAME',
      error: 'Merchant account display name must be between 2 and 80 characters.',
    };
  }

  const provider = raw.provider as MerchantProvider;
  if (!MERCHANT_PROVIDERS.includes(provider)) {
    return {
      ok: false,
      code: 'INVALID_PROVIDER',
      error: 'Select a supported merchant provider configuration.',
    };
  }

  const mode = raw.mode === 'live' ? 'live' : raw.mode === 'test' ? 'test' : null;
  if (!mode) {
    return {
      ok: false,
      code: 'INVALID_MODE',
      error: 'Payment mode must be either test or live.',
    };
  }

  const merchantIdentifier =
    typeof raw.merchantIdentifier === 'string' ? raw.merchantIdentifier.trim() : '';
  if (merchantIdentifier.length > 120) {
    return {
      ok: false,
      code: 'INVALID_MERCHANT_ID',
      error: 'Merchant identifier is too long.',
    };
  }

  const rawUpi = typeof raw.merchantUpiId === 'string' ? raw.merchantUpiId.trim() : '';
  if (rawUpi) {
    if (DANGEROUS_UPI_PATTERN.test(rawUpi) || !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(rawUpi)) {
      return {
        ok: false,
        code: 'INVALID_UPI_ID',
        error: 'Enter a valid merchant UPI ID (e.g. merchant@okaxis).',
      };
    }
  }

  const rawEnvRef = typeof raw.envKeyRef === 'string' ? raw.envKeyRef.trim().toUpperCase() : '';
  if (rawEnvRef && !/^[A-Z0-9_]{3,64}$/.test(rawEnvRef)) {
    return {
      ok: false,
      code: 'INVALID_ENV_REF',
      error: 'Environment variable reference may only contain uppercase letters, numbers, and underscores.',
    };
  }

  const rawCaps = Array.isArray(raw.capabilities) ? raw.capabilities : [];
  const capabilities = rawCaps.filter((c): c is PratibhaPaymentMethod =>
    typeof c === 'string' && (PRATIBHA_PAYMENT_METHODS as readonly string[]).includes(c),
  );

  const defaultCaps: PratibhaPaymentMethod[] =
    provider === 'manual_upi'
      ? ['manual_upi']
      : provider === 'google_pay_provider'
        ? ['gpay_upi', 'upi']
        : provider === 'bank_api'
          ? ['upi']
          : ['upi', 'gpay_upi', 'card_debit', 'card_credit', 'netbanking'];

  return {
    ok: true,
    value: {
      displayName,
      provider,
      mode,
      maskedAccountId: merchantIdentifier ? maskMerchantIdentifier(merchantIdentifier) : 'Not configured',
      merchantUpiId: rawUpi || null,
      envKeyRef: rawEnvRef || null,
      capabilities: capabilities.length > 0 ? Array.from(new Set(capabilities)) : defaultCaps,
    },
  };
}

export interface WebhookMatchInput {
  orderExists: boolean;
  currentOrderStatus: PratibhaPayStatus | null;
  orderExpiresAt: string | null;
  expectedAmountPaise: number;
  receivedAmountPaise: number;
  expectedCurrency: string;
  receivedCurrency: string;
  incomingStatus: PratibhaPayStatus;
  signatureValid: boolean;
  isDuplicateEvent: boolean;
  isDuplicateTransactionReference?: boolean;
  expectedCustomerId?: string | null;
  receivedCustomerId?: string | null;
  expectedMerchantRecipient?: string | null;
  receivedMerchantRecipient?: string | null;
  nowMs?: number;
}

export interface WebhookMatchResult {
  accepted: boolean;
  finalStatus: PratibhaPayStatus | null;
  code: string;
  verificationResult: string;
  shouldActivatePro: boolean;
  shouldRevokePro: boolean;
}

export function validateWebhookEventMatch(input: WebhookMatchInput): WebhookMatchResult {
  if (!input.signatureValid) {
    return {
      accepted: false,
      finalStatus: null,
      code: 'INVALID_SIGNATURE',
      verificationResult: 'Rejected: webhook HMAC signature verification failed.',
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (input.isDuplicateEvent) {
    return {
      accepted: false,
      finalStatus: null,
      code: 'DUPLICATE_EVENT',
      verificationResult: 'Ignored: duplicate webhook event (replay protection).',
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (!input.orderExists || !input.currentOrderStatus) {
    return {
      accepted: false,
      finalStatus: null,
      code: 'ORDER_NOT_FOUND',
      verificationResult: 'Rejected: payment does not match any PRATIBHA payment order.',
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (input.isDuplicateTransactionReference) {
    return {
      accepted: false,
      finalStatus: 'UNDER_REVIEW',
      code: 'DUPLICATE_TRANSACTION_REFERENCE',
      verificationResult:
        'Flagged UNDER_REVIEW: this transaction reference has already been used on another order.',
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (
    input.expectedCustomerId &&
    input.receivedCustomerId &&
    input.expectedCustomerId.trim() !== input.receivedCustomerId.trim()
  ) {
    return {
      accepted: false,
      finalStatus: 'UNDER_REVIEW',
      code: 'CUSTOMER_IDENTITY_MISMATCH',
      verificationResult:
        'Flagged UNDER_REVIEW: payment customer identifier does not match the order owner.',
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (
    input.expectedMerchantRecipient &&
    input.receivedMerchantRecipient &&
    input.expectedMerchantRecipient.trim().toLowerCase() !==
      input.receivedMerchantRecipient.trim().toLowerCase()
  ) {
    return {
      accepted: false,
      finalStatus: 'UNDER_REVIEW',
      code: 'MERCHANT_RECIPIENT_MISMATCH',
      verificationResult:
        'Flagged UNDER_REVIEW: payment was sent to a different merchant recipient than configured.',
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (
    input.receivedCurrency.trim().toUpperCase() !== input.expectedCurrency.trim().toUpperCase()
  ) {
    return {
      accepted: false,
      finalStatus: 'UNDER_REVIEW',
      code: 'CURRENCY_MISMATCH',
      verificationResult: `Flagged UNDER_REVIEW: expected ${input.expectedCurrency}, received ${input.receivedCurrency}.`,
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (input.receivedAmountPaise !== input.expectedAmountPaise) {
    return {
      accepted: false,
      finalStatus: 'UNDER_REVIEW',
      code: 'AMOUNT_MISMATCH',
      verificationResult: `Flagged UNDER_REVIEW: expected ${input.expectedAmountPaise} paise, received ${input.receivedAmountPaise} paise.`,
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (
    input.incomingStatus === 'SUCCESS' &&
    input.currentOrderStatus === 'PENDING' &&
    isOrderExpired(input.orderExpiresAt, input.nowMs)
  ) {
    return {
      accepted: true,
      finalStatus: 'UNDER_REVIEW',
      code: 'EXPIRED_ORDER_PAYMENT',
      verificationResult: 'Flagged UNDER_REVIEW: payment arrived after order expiry window.',
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  if (!isValidPaymentTransition(input.currentOrderStatus, input.incomingStatus)) {
    return {
      accepted: false,
      finalStatus: input.currentOrderStatus,
      code: 'INVALID_STATUS_TRANSITION',
      verificationResult: `Rejected: cannot transition from ${input.currentOrderStatus} to ${input.incomingStatus}.`,
      shouldActivatePro: false,
      shouldRevokePro: false,
    };
  }

  return {
    accepted: true,
    finalStatus: input.incomingStatus,
    code: 'VERIFIED',
    verificationResult:
      input.incomingStatus === 'SUCCESS'
        ? 'Verified: signature, order match, exact amount, and currency confirmed.'
        : input.incomingStatus === 'REFUNDED'
          ? 'Verified refund event processed.'
          : `Verified status update: ${input.incomingStatus}.`,
    shouldActivatePro: input.incomingStatus === 'SUCCESS',
    shouldRevokePro: input.incomingStatus === 'REFUNDED',
  };
}

export function evaluateAvailablePaymentMethods(params: {
  directGpayMerchantConfigured?: boolean;
  razorpayConfigured: boolean;
  internationalCardsEnabled: boolean;
  manualUpiConfigured: boolean;
  region: 'india' | 'international';
}): AvailablePaymentMethodInfo[] {
  const methods: AvailablePaymentMethodInfo[] = [];

  if (params.directGpayMerchantConfigured && params.region === 'india') {
    methods.push({
      id: 'gpay_upi',
      label: 'Google Pay UPI (Direct Merchant Integration)',
      region: 'india',
      verificationType: 'automatic',
      provider: 'google_pay_provider',
      description:
        'Uses Google Pay India Payment Request API and Omnichannel transaction-details verification.',
    });
  }

  if (params.razorpayConfigured) {
    if (params.region === 'india') {
      methods.push(
        {
          id: 'upi',
          label: 'Other UPI Apps (PhonePe / Paytm / BHIM)',
          region: 'india',
          verificationType: 'automatic',
          provider: 'razorpay',
          description: 'Optional Razorpay gateway UPI verification.',
        },
        ...(params.directGpayMerchantConfigured
          ? []
          : [
              {
                id: 'gpay_upi' as const,
                label: 'Google Pay (via Optional Razorpay Gateway)',
                region: 'india' as const,
                verificationType: 'automatic' as const,
                provider: 'razorpay' as const,
                description: 'Supported via optional Razorpay merchant gateway.',
              },
            ]),
        {
          id: 'card_debit',
          label: 'Debit Card',
          region: 'india',
          verificationType: 'automatic',
          provider: 'razorpay',
          description: 'Provider-hosted checkout. PRATIBHA never sees or stores raw card details.',
        },
        {
          id: 'card_credit',
          label: 'Credit Card',
          region: 'india',
          verificationType: 'automatic',
          provider: 'razorpay',
          description: 'Provider-hosted checkout with server-side signature verification.',
        },
        {
          id: 'netbanking',
          label: 'Net Banking',
          region: 'india',
          verificationType: 'automatic',
          provider: 'razorpay',
          description: 'Verified Indian bank redirect via Razorpay.',
        },
      );
    } else if (params.internationalCardsEnabled) {
      methods.push({
        id: 'international_card',
        label: 'International Card (Visa / Mastercard)',
        region: 'international',
        verificationType: 'automatic',
        provider: 'razorpay',
        description: 'Available when international payments are approved on your merchant account.',
      });
    }
  }

  if (params.manualUpiConfigured && params.region === 'india') {
    methods.push({
      id: 'manual_upi',
      label: 'Manual UPI Verification (QR / UTR)',
      region: 'india',
      verificationType: 'manual',
      provider: 'manual_upi',
      description: 'Not automatic — pay via UPI app and submit your 12-digit UTR for manual owner verification.',
    });
  }

  return methods;
}

export interface TransactionMetricRow {
  status: PratibhaPayStatus;
  mode: PratibhaPayMode;
  billingCycle: string;
  paymentMethod: string;
  receivedAmountPaise: number;
  expectedAmountPaise: number;
  createdAt: string;
}

export interface PayDashboardSummary {
  totalIncomingCount: number;
  totalVerifiedCount: number;
  totalVerifiedRevenueInr: number;
  todayPaymentsCount: number;
  todayRevenueInr: number;
  pendingCount: number;
  successfulCount: number;
  failedCount: number;
  rejectedCount: number;
  refundedCount: number;
  underReviewCount: number;
  monthlySubscriptionsCount: number;
  annualSubscriptionsCount: number;
  methodBreakdown: Array<{ method: string; count: number; amountInr: number }>;
}

function getIstDayKey(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return '';
  const ist = new Date(ms + 5.5 * 60 * 60 * 1000);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function computePayDashboardSummary(
  rows: TransactionMetricRow[],
  nowMs = Date.now(),
): PayDashboardSummary {
  const todayKey = getIstDayKey(nowMs);
  let totalVerifiedCount = 0;
  let totalVerifiedPaise = 0;
  let todayPaymentsCount = 0;
  let todayPaise = 0;
  let pendingCount = 0;
  let successfulCount = 0;
  let failedCount = 0;
  let rejectedCount = 0;
  let refundedCount = 0;
  let underReviewCount = 0;
  let monthlySubscriptionsCount = 0;
  let annualSubscriptionsCount = 0;
  const methodMap = new Map<string, { count: number; paise: number }>();

  for (const row of rows) {
    const isToday = getIstDayKey(row.createdAt) === todayKey;
    if (
      row.status === 'PENDING' ||
      row.status === 'PROCESSING' ||
      row.status === 'CREATED' ||
      row.status === 'PAYMENT_PENDING' ||
      row.status === 'VERIFICATION_PENDING'
    ) {
      pendingCount += 1;
    } else if (row.status === 'SUCCESS' || row.status === 'VERIFIED') {
      successfulCount += 1;
      totalVerifiedCount += 1;
      totalVerifiedPaise += row.receivedAmountPaise;
      if (isToday) {
        todayPaymentsCount += 1;
        todayPaise += row.receivedAmountPaise;
      }
      if (row.billingCycle === 'annual') {
        annualSubscriptionsCount += 1;
      } else {
        monthlySubscriptionsCount += 1;
      }
      const key = row.paymentMethod || 'unknown';
      const entry = methodMap.get(key) ?? { count: 0, paise: 0 };
      entry.count += 1;
      entry.paise += row.receivedAmountPaise;
      methodMap.set(key, entry);
    } else if (row.status === 'REJECTED') {
      rejectedCount += 1;
      failedCount += 1;
    } else if (row.status === 'FAILED' || row.status === 'CANCELLED' || row.status === 'EXPIRED') {
      failedCount += 1;
    } else if (row.status === 'REFUNDED') {
      refundedCount += 1;
    } else if (row.status === 'UNDER_REVIEW') {
      underReviewCount += 1;
    }
  }

  return {
    totalIncomingCount: rows.length,
    totalVerifiedCount,
    totalVerifiedRevenueInr: Math.round(totalVerifiedPaise) / 100,
    todayPaymentsCount,
    todayRevenueInr: Math.round(todayPaise) / 100,
    pendingCount,
    successfulCount,
    failedCount,
    rejectedCount,
    refundedCount,
    underReviewCount,
    monthlySubscriptionsCount,
    annualSubscriptionsCount,
    methodBreakdown: Array.from(methodMap.entries())
      .map(([method, stats]) => ({
        method,
        count: stats.count,
        amountInr: Math.round(stats.paise) / 100,
      }))
      .sort((a, b) => b.amountInr - a.amountInr),
  };
}

export function normalizeSubmittedUtr(raw: unknown): { ok: true; utr: string } | { ok: false; code: string; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_UTR', error: 'Enter a valid UPI transaction reference number (UTR/RRN).' };
  }
  const cleaned = raw.replace(/\s+/g, '').trim().toUpperCase();
  if (!cleaned) {
    return { ok: false, code: 'EMPTY_UTR', error: 'Please enter your UPI transaction reference number (UTR/RRN).' };
  }
  if (!/^[A-Z0-9-]{6,32}$/.test(cleaned)) {
    return {
      ok: false,
      code: 'INVALID_UTR_FORMAT',
      error: 'UTR/RRN must be 6 to 32 letters or digits (standard UPI UTR is 12 digits).',
    };
  }
  return { ok: true, utr: cleaned };
}

export type ProviderTransactionStatus =
  | 'SUCCESS'
  | 'PENDING'
  | 'FAILED'
  | 'REVERSED'
  | 'REFUNDED'
  | 'UNKNOWN';

export interface ProviderTransactionRecord {
  found: boolean;
  amountPaise: number;
  currency: string;
  status: ProviderTransactionStatus;
  actualUtr: string | null;
  merchantAccount: string | null;
  merchantTransactionId: string | null;
  rawStatus?: string;
}

export interface TwoStepVerificationInput {
  orderExists: boolean;
  currentOrderStatus: PratibhaPayStatus | null;
  expectedAmountPaise: number;
  expectedCurrency: string;
  expectedMerchantAccount: string | null;
  expectedOrderRef: string | null;
  submittedUtr: string;
  isDuplicateUtr: boolean;
  apiAvailable: boolean;
  providerRecord: ProviderTransactionRecord | null;
}

export interface TwoStepVerificationResult {
  finalStatus: PratibhaPayStatus;
  code: string;
  check1AmountPassed: boolean;
  check2UtrPassed: boolean;
  shouldActivatePro: boolean;
  shouldRevokePro: boolean;
  receivedAmountPaise: number;
  actualVerifiedUtr: string | null;
  verificationResult: string;
  customerMessage: string;
}

/**
 * Strict Two-Step Automatic Verification Engine:
 * CHECK 1 — Amount, SUCCESS status, currency, and receiving merchant account match.
 * CHECK 2 — Exact UTR/RRN match, not reused, correct merchant account, correct order.
 * PRO activates ONLY when BOTH checks pass.
 */
export function evaluateTwoStepUtrVerification(
  input: TwoStepVerificationInput,
): TwoStepVerificationResult {
  const cleanSubmittedUtr = input.submittedUtr.replace(/\s+/g, '').trim().toUpperCase();

  if (!input.orderExists || !input.currentOrderStatus) {
    return {
      finalStatus: 'REJECTED',
      code: 'ORDER_NOT_FOUND',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise: 0,
      actualVerifiedUtr: null,
      verificationResult: 'Rejected: no matching pending payment order was found.',
      customerMessage: 'We could not find a matching payment order for this UTR.',
    };
  }

  if (input.isDuplicateUtr) {
    return {
      finalStatus: 'REJECTED',
      code: 'DUPLICATE_UTR',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise: 0,
      actualVerifiedUtr: null,
      verificationResult: `Rejected: UTR ${cleanSubmittedUtr} has already been submitted or used for another order.`,
      customerMessage: 'This UTR/RRN has already been used for another payment order and cannot be reused.',
    };
  }

  if (!input.apiAvailable) {
    return {
      finalStatus: 'UNDER_REVIEW',
      code: 'VERIFICATION_API_UNAVAILABLE',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise: 0,
      actualVerifiedUtr: null,
      verificationResult:
        'Flagged UNDER_REVIEW: authorised Google Pay Omnichannel / bank / PSP verification API is unavailable or not configured. Manual owner verification against bank records is required.',
      customerMessage: 'Payment submitted — verification pending.',
    };
  }

  const rec = input.providerRecord;
  if (!rec || !rec.found) {
    return {
      finalStatus: 'REJECTED',
      code: 'TRANSACTION_NOT_RECEIVED',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise: 0,
      actualVerifiedUtr: null,
      verificationResult:
        'Check 1 FAILED: incoming merchant transaction was not found at the authorised bank/PSP source.',
      customerMessage: 'Payment submitted — verification pending. No matching incoming payment was found yet.',
    };
  }

  const receivedAmountPaise = Number.isFinite(rec.amountPaise) ? Math.round(rec.amountPaise) : 0;
  const actualUtrClean = rec.actualUtr ? rec.actualUtr.replace(/\s+/g, '').trim().toUpperCase() : null;

  // Handle reversed or refunded payments immediately (revoke/suspend if active)
  if (rec.status === 'REVERSED' || rec.status === 'REFUNDED') {
    return {
      finalStatus: 'REFUNDED',
      code: 'PAYMENT_REVERSED',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: true,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult: `Payment ${rec.status}: verified bank/PSP record shows funds were reversed/refunded. PRO access suspended/revoked.`,
      customerMessage: 'Payment was reversed or refunded. PRO access is not active.',
    };
  }

  if (rec.status === 'PENDING') {
    return {
      finalStatus: 'PAYMENT_PENDING',
      code: 'PAYMENT_STILL_PENDING',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult: 'Check 1 FAILED: bank/PSP reports transaction status is still PENDING.',
      customerMessage: 'Payment submitted — verification pending. Bank confirmation is still in progress.',
    };
  }

  if (rec.status === 'FAILED') {
    return {
      finalStatus: 'FAILED',
      code: 'PAYMENT_FAILED',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult: 'Check 1 FAILED: bank/PSP reports transaction status FAILED/DECLINED.',
      customerMessage: 'Payment failed according to bank/PSP records. PRO was not activated.',
    };
  }

  if (rec.status !== 'SUCCESS') {
    return {
      finalStatus: 'UNDER_REVIEW',
      code: 'UNKNOWN_PROVIDER_STATUS',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult: `Flagged UNDER_REVIEW: unrecognized bank/PSP transaction status (${rec.rawStatus || rec.status}).`,
      customerMessage: 'Payment submitted — verification pending.',
    };
  }

  // CHECK 1 — Amount, currency & merchant account verification
  const currencyMatches =
    String(rec.currency || '').trim().toUpperCase() ===
    String(input.expectedCurrency || 'INR').trim().toUpperCase();
  const amountMatches = receivedAmountPaise === input.expectedAmountPaise;
  const merchantMatches =
    !input.expectedMerchantAccount ||
    !rec.merchantAccount ||
    input.expectedMerchantAccount.trim().toLowerCase() ===
      rec.merchantAccount.trim().toLowerCase();

  const check1AmountPassed = rec.status === 'SUCCESS' && amountMatches && currencyMatches && merchantMatches;

  // CHECK 2 — Exact UTR match, uniqueness, merchant account, and order association
  const utrMatches = Boolean(actualUtrClean && actualUtrClean === cleanSubmittedUtr);
  const orderMatches =
    !input.expectedOrderRef ||
    !rec.merchantTransactionId ||
    input.expectedOrderRef.trim().toUpperCase() === rec.merchantTransactionId.trim().toUpperCase();
  const check2UtrPassed = utrMatches && !input.isDuplicateUtr && merchantMatches && orderMatches;

  if (!merchantMatches) {
    return {
      finalStatus: 'REJECTED',
      code: 'MERCHANT_ACCOUNT_MISMATCH',
      check1AmountPassed: false,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult:
        'Check 1 & Check 2 FAILED: payment was not received by the configured merchant account.',
      customerMessage: 'Payment could not be verified for this merchant account.',
    };
  }

  if (!check1AmountPassed) {
    return {
      finalStatus: 'REJECTED',
      code: currencyMatches ? 'AMOUNT_MISMATCH' : 'CURRENCY_MISMATCH',
      check1AmountPassed: false,
      check2UtrPassed,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult: currencyMatches
        ? `Check 1 FAILED: expected ${input.expectedAmountPaise} paise (₹${(input.expectedAmountPaise / 100).toFixed(2)}), received ${receivedAmountPaise} paise (₹${(receivedAmountPaise / 100).toFixed(2)}).`
        : `Check 1 FAILED: expected currency ${input.expectedCurrency}, received ${rec.currency}.`,
      customerMessage: 'Received amount or currency did not match the order total. PRO was not activated.',
    };
  }

  if (!utrMatches) {
    return {
      finalStatus: 'REJECTED',
      code: 'UTR_MISMATCH',
      check1AmountPassed: true,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult: `Check 2 FAILED: submitted UTR (${cleanSubmittedUtr}) did not match verified UTR/RRN (${actualUtrClean || 'NONE'}).`,
      customerMessage: 'Submitted UTR does not match the actual bank/PSP transaction reference.',
    };
  }

  if (!orderMatches) {
    return {
      finalStatus: 'REJECTED',
      code: 'ORDER_ASSOCIATION_MISMATCH',
      check1AmountPassed: true,
      check2UtrPassed: false,
      shouldActivatePro: false,
      shouldRevokePro: false,
      receivedAmountPaise,
      actualVerifiedUtr: actualUtrClean,
      verificationResult:
        'Check 2 FAILED: bank/PSP transaction is associated with a different order reference.',
      customerMessage: 'This transaction is associated with a different order.',
    };
  }

  return {
    finalStatus: 'VERIFIED',
    code: 'VERIFIED',
    check1AmountPassed: true,
    check2UtrPassed: true,
    shouldActivatePro: true,
    shouldRevokePro: false,
    receivedAmountPaise,
    actualVerifiedUtr: actualUtrClean,
    verificationResult: `VERIFIED: Check 1 (₹${(receivedAmountPaise / 100).toFixed(2)} ${rec.currency} SUCCESS on configured merchant) and Check 2 (exact UTR ${actualUtrClean} match, unique & order-matched) both passed.`,
    customerMessage: 'Payment verified. Your PRO subscription is active.',
  };
}
