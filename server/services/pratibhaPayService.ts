import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  addBillingCycleDurationIso,
  normalizeBillingCycle,
  type BillingCycle,
} from '../../src/lib/pricingAndCouponRules.ts';
import {
  buildGooglePayTransactionLookupPayload,
  buildGooglePayWebPaymentRequestPayload,
  canActivateProForPaymentStatus,
  computePayDashboardSummary,
  DIRECT_GPAY_UNSUPPORTED_NOTICE,
  evaluateAvailablePaymentMethods,
  evaluateTwoStepUtrVerification,
  formatMerchantTransactionId,
  formatPratibhaOrderId,
  getMerchantDisplayStatus,
  GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
  GOOGLE_PAY_TX_DETAILS_DOCS_URL,
  GOOGLE_PAY_WEB_DOCS_URL,
  isOrderExpired,
  mapGooglePayTransactionStatus,
  MERCHANT_PROVIDERS,
  normalizeSubmittedUtr,
  ORDER_EXPIRY_MINUTES,
  PRATIBHA_PAY_STATUSES,
  PRATIBHA_PAYMENT_METHODS,
  validateMerchantAccountInput,
  validateWebhookEventMatch,
  type AvailablePaymentMethodInfo,
  type MerchantConnectionStatus,
  type MerchantDisplayStatus,
  type MerchantProvider,
  type PayDashboardSummary,
  type PratibhaPaymentMethod,
  type PratibhaPayMode,
  type PratibhaPayStatus,
  type ProviderTransactionRecord,
  type ProviderTransactionStatus,
} from '../../src/lib/pratibhaPayRules.ts';
import { computeServerPricingQuote, recordCouponRedemption } from './couponService.ts';
import { getDb } from './db.ts';
import { recordOwnerAuditLog } from './ownerDashboardService.ts';
import { emitSubscriptionEventNotification } from './pulseService.ts';
import {
  getRazorpayConfig,
  isLiveRazorpayConfigured,
  timingSafeHexEquals,
  verifyRazorpayWebhookSignature,
} from './razorpayService.ts';
import { getSessionSigningSecret } from './runtimeConfig.ts';
import {
  addPaymentHistoryEntry,
  createDefaultSubscriber,
  loadSubscriberById,
  saveSubscriberRecord,
  withDerivedFields,
} from './subscriptionStore.ts';
import {
  getConfiguredOwnerEmail,
  getMerchantPaymentPhone,
  getMerchantUpiId,
} from './upiService.ts';

export interface MerchantAccountDto {
  id: string;
  displayName: string;
  provider: MerchantProvider;
  mode: PratibhaPayMode;
  maskedAccountId: string;
  merchantUpiId: string | null;
  envKeyRef: string | null;
  connectionStatus: MerchantConnectionStatus;
  displayStatus: MerchantDisplayStatus;
  verificationStatus: string;
  isDefault: boolean;
  enabled: boolean;
  capabilities: PratibhaPaymentMethod[];
  connectedAt: string | null;
  lastVerifiedAt: string | null;
  lastWebhookAt: string | null;
  lastReconciledAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PratibhaPayOrderDto {
  id: string;
  merchantTransactionId: string;
  subscriberId: string;
  userId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  payerDisplayName: string | null;
  billingCycle: BillingCycle;
  originalAmountInr: number;
  couponCode: string | null;
  discountPercent: number;
  discountAmountInr: number;
  finalAmountInr: number;
  finalAmountPaise: number;
  receivedAmountInr: number;
  receivedAmountPaise: number;
  currency: string;
  paymentMethod: PratibhaPaymentMethod;
  merchantAccountId: string | null;
  merchantDisplayName: string | null;
  mode: PratibhaPayMode;
  status: PratibhaPayStatus;
  transactionReference: string | null;
  submittedUtr: string | null;
  actualVerifiedUtr: string | null;
  check1Passed: boolean | null;
  check2Passed: boolean | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  verificationResult: string | null;
  expiresAt: string | null;
  verifiedAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PratibhaPayTransactionDto {
  id: string;
  orderId: string;
  providerEventId: string | null;
  transactionReference: string | null;
  submittedUtr: string | null;
  actualVerifiedUtr: string | null;
  check1Passed: boolean | null;
  check2Passed: boolean | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  source: string;
  merchantAccountId: string | null;
  merchantDisplayName: string | null;
  merchantRecipient: string | null;
  subscriberId: string;
  userId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  payerDisplayName: string | null;
  billingCycle: BillingCycle;
  expectedAmountInr: number;
  expectedAmountPaise: number;
  receivedAmountInr: number;
  receivedAmountPaise: number;
  currency: string;
  paymentMethod: string;
  mode: PratibhaPayMode;
  status: PratibhaPayStatus;
  verificationResult: string;
  signatureValid: boolean;
  couponCode: string | null;
  reconciledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentActivityLogDto {
  id: string;
  orderId: string | null;
  transactionId: string | null;
  eventType: string;
  actor: string;
  previousStatus: string | null;
  newStatus: string | null;
  details: string;
  createdAt: string;
}

export interface VerificationSettingsDto {
  automaticVerificationOperational: boolean;
  googlePayMerchantConfigured: boolean;
  googlePayOmnichannelApiConfigured: boolean;
  bankVerificationApiConfigured: boolean;
  pspVerificationApiConfigured: boolean;
  webhookSecretConfigured: boolean;
  replayProtectionEnabled: boolean;
  duplicateUtrGuardEnabled: boolean;
  activeVerificationSource: 'google_pay_omnichannel' | 'bank_api' | 'psp_api' | 'manual_review_only';
  missingEnvVars: string[];
  honestStatusMessage: string;
}

export interface ActiveProCustomerDto {
  subscriberId: string;
  userId: string | null;
  email: string | null;
  displayName: string | null;
  billingCycle: BillingCycle;
  provider: string;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  updatedAt: string;
}

export interface GooglePayQrMeta {
  hasQr: boolean;
  source: 'owner_upload' | 'default_attached' | 'none';
  mimeType: string | null;
  fileName: string | null;
  byteSize: number;
  upiId: string | null;
  qrUrl: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface PratibhaPayPublicConfig {
  mode: PratibhaPayMode;
  liveModeReady: boolean;
  currency: string;
  directGpayMerchantConfigured: boolean;
  directGpayVerificationReady: boolean;
  googlePayDocsUrl: string;
  googlePayTxDetailsDocsUrl: string;
  googlePayOmnichannelEndpoint: string;
  razorpayConfigured: boolean;
  manualUpiConfigured: boolean;
  manualUpiPhone: string;
  manualUpiId: string | null;
  payeeName: string;
  googlePayDirectSupported: false;
  googlePayNotice: string;
  defaultMerchantDisplayName: string | null;
  gpayQr: GooglePayQrMeta;
  availableMethodsIndia: AvailablePaymentMethodInfo[];
  availableMethodsInternational: AvailablePaymentMethodInfo[];
  missingCredentials: string[];
}

export interface OwnerPayDashboardData {
  mode: PratibhaPayMode;
  liveModeReady: boolean;
  directGpayMerchantConfigured: boolean;
  directGpayVerificationReady: boolean;
  googlePayDocsUrl: string;
  googlePayTxDetailsDocsUrl: string;
  googlePayOmnichannelEndpoint: string;
  merchantOnboardingRequirements: string[];
  googlePayDirectSupported: false;
  googlePayNotice: string;
  webhookEndpointPath: string;
  missingCredentials: string[];
  verificationSettings: VerificationSettingsDto;
  gpayQr: GooglePayQrMeta;
  summary: PayDashboardSummary;
  accounts: MerchantAccountDto[];
  transactions: PratibhaPayTransactionDto[];
  recentOrders: PratibhaPayOrderDto[];
  activityLogs: PaymentActivityLogDto[];
  activeProCustomers: ActiveProCustomerDto[];
  lastSuccessfulNotificationAt: string | null;
  lastSuccessfulReconciliationAt: string | null;
}

interface MerchantAccountRow {
  id: string;
  display_name: string;
  provider: MerchantProvider;
  mode: PratibhaPayMode;
  masked_account_id: string;
  merchant_upi_id: string | null;
  env_key_ref: string | null;
  connection_status: MerchantConnectionStatus;
  verification_status: string;
  is_default: number;
  enabled: number;
  capabilities_json: string;
  connected_at: string | null;
  last_verified_at: string | null;
  last_webhook_at: string | null;
  last_reconciled_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

function getTestWebhookSecret(): string {
  return crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update('pratibha-pay-test-webhook-secret')
    .digest('hex');
}

export function computeTestWebhookSignature(rawBody: string): string {
  return crypto.createHmac('sha256', getTestWebhookSecret()).update(rawBody, 'utf8').digest('hex');
}

export const MERCHANT_ONBOARDING_REQUIREMENTS: string[] = [
  'Complete official Google Pay for Business India merchant onboarding and obtain a verified Google Merchant ID (GOOGLE_PAY_MERCHANT_ID).',
  'Verify your merchant business category code (MCC -> GOOGLE_PAY_MCC) and merchant UPI VPA (GOOGLE_PAY_MERCHANT_UPI_ID) mapped to your business bank account.',
  'Request approved access to Google Pay India Omnichannel Get Transaction Details API (POST https://nbupayments.googleapis.com/v1/merchantTransactions:get) and store the server-side bearer token in GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN.',
  'Pair transaction status checks with PSP / bank settlement confirmation before activating live subscriptions (personal Google Pay login does not grant access to private transaction history).',
  'Razorpay is completely optional — only set RAZORPAY_* env vars if you want card/netbanking or Razorpay-hosted UPI as an additional gateway.',
];

export interface DirectGooglePayConfig {
  merchantId: string;
  merchantName: string;
  merchantUpiId: string;
  mcc: string;
  accessToken: string;
  webhookSecret: string;
}

export function getDirectGooglePayConfig(): DirectGooglePayConfig {
  return {
    merchantId: (process.env.GOOGLE_PAY_MERCHANT_ID || '').trim(),
    merchantName: (process.env.GOOGLE_PAY_MERCHANT_NAME || 'PRATIBHA').trim(),
    merchantUpiId: (process.env.GOOGLE_PAY_MERCHANT_UPI_ID || getMerchantUpiId() || '').trim(),
    mcc: (process.env.GOOGLE_PAY_MCC || '').trim(),
    accessToken: (process.env.GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN || '').trim(),
    webhookSecret: (process.env.GOOGLE_PAY_WEBHOOK_SECRET || '').trim(),
  };
}

export function isDirectGooglePayMerchantConfigured(): boolean {
  const cfg = getDirectGooglePayConfig();
  return Boolean(cfg.merchantId && cfg.merchantUpiId && cfg.mcc);
}

export function isDirectGooglePayVerificationReady(): boolean {
  const cfg = getDirectGooglePayConfig();
  return Boolean(isDirectGooglePayMerchantConfigured() && cfg.accessToken);
}

export function verifyGooglePayWebhookSignature(params: {
  rawBody: string;
  signature: string;
}): boolean {
  const secret = getDirectGooglePayConfig().webhookSecret;
  if (!secret || !params.signature?.trim()) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(params.rawBody, 'utf8')
    .digest('hex');
  return timingSafeHexEquals(expected, params.signature.trim());
}

export function getActivePaymentMode(): PratibhaPayMode {
  const envMode = (process.env.PAYMENT_MODE || 'test').trim().toLowerCase();
  if (
    envMode === 'live' &&
    (isDirectGooglePayVerificationReady() || isLiveRazorpayConfigured())
  ) {
    return 'live';
  }
  return 'test';
}

export function getMissingLiveCredentials(): string[] {
  const missing: string[] = [];
  const gpay = getDirectGooglePayConfig();
  if (!gpay.merchantId) missing.push('GOOGLE_PAY_MERCHANT_ID');
  if (!gpay.merchantUpiId) missing.push('GOOGLE_PAY_MERCHANT_UPI_ID');
  if (!gpay.mcc) missing.push('GOOGLE_PAY_MCC');
  if (!gpay.accessToken) missing.push('GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN');
  if (!gpay.webhookSecret) missing.push('GOOGLE_PAY_WEBHOOK_SECRET');
  return missing;
}

function mapMerchantRow(row: MerchantAccountRow): MerchantAccountDto {
  let capabilities: PratibhaPaymentMethod[] = [];
  try {
    const parsed = JSON.parse(row.capabilities_json);
    if (Array.isArray(parsed)) {
      capabilities = parsed.filter((c): c is PratibhaPaymentMethod =>
        typeof c === 'string' && (PRATIBHA_PAYMENT_METHODS as readonly string[]).includes(c),
      );
    }
  } catch {
    capabilities = [];
  }
  return {
    id: row.id,
    displayName: row.display_name,
    provider: row.provider,
    mode: row.mode,
    maskedAccountId: row.masked_account_id,
    merchantUpiId: row.merchant_upi_id,
    envKeyRef: row.env_key_ref,
    connectionStatus: row.connection_status,
    displayStatus: getMerchantDisplayStatus(row.connection_status, row.verification_status),
    verificationStatus: row.verification_status,
    isDefault: row.is_default === 1,
    enabled: row.enabled === 1,
    capabilities,
    connectedAt: row.connected_at,
    lastVerifiedAt: row.last_verified_at,
    lastWebhookAt: row.last_webhook_at,
    lastReconciledAt: row.last_reconciled_at,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function recordPaymentActivityLog(params: {
  orderId?: string | null;
  transactionId?: string | null;
  eventType: string;
  actor: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  details: string;
  metadata?: Record<string, unknown> | null;
}): void {
  try {
    const db = getDb();
    const id = `pal_${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO payment_activity_logs (
        id, order_id, transaction_id, event_type, actor,
        previous_status, new_status, details, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      params.orderId ?? null,
      params.transactionId ?? null,
      params.eventType,
      params.actor,
      params.previousStatus ?? null,
      params.newStatus ?? null,
      params.details.slice(0, 500),
      params.metadata ? JSON.stringify(params.metadata) : null,
      now,
    );
  } catch {
    // Non-fatal logging guard so audit insertion never corrupts rolled-back state
  }
}

export function listPaymentActivityLogs(limit = 100): PaymentActivityLogDto[] {
  const db = getDb();
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 300);
  const rows = db
    .prepare('SELECT * FROM payment_activity_logs ORDER BY created_at DESC LIMIT ?')
    .all(safeLimit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    orderId: typeof r.order_id === 'string' ? r.order_id : null,
    transactionId: typeof r.transaction_id === 'string' ? r.transaction_id : null,
    eventType: String(r.event_type || 'EVENT'),
    actor: String(r.actor || 'system'),
    previousStatus: typeof r.previous_status === 'string' ? r.previous_status : null,
    newStatus: typeof r.new_status === 'string' ? r.new_status : null,
    details: String(r.details || ''),
    createdAt: String(r.created_at),
  }));
}

function isAllowedExternalHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getVerificationSettings(): VerificationSettingsDto {
  const gpay = getDirectGooglePayConfig();
  const gpayMerchantConfigured = isDirectGooglePayMerchantConfigured();
  const gpayOmniConfigured = isDirectGooglePayVerificationReady();
  const bankUrl = (process.env.BANK_VERIFICATION_API_URL || '').trim();
  const bankKey = (process.env.BANK_VERIFICATION_API_KEY || '').trim();
  const pspUrl = (process.env.PSP_VERIFICATION_API_URL || '').trim();
  const pspKey = (process.env.PSP_VERIFICATION_API_KEY || '').trim();

  const bankApiConfigured = Boolean(bankUrl && bankKey && isAllowedExternalHttpsUrl(bankUrl));
  const pspApiConfigured = Boolean(pspUrl && pspKey && isAllowedExternalHttpsUrl(pspUrl));
  const webhookSecretConfigured = Boolean(gpay.webhookSecret || getRazorpayConfig().webhookSecret);

  const missingEnvVars = getMissingLiveCredentials();
  if (!bankApiConfigured && !pspApiConfigured && !gpayOmniConfigured) {
    if (!bankUrl) missingEnvVars.push('BANK_VERIFICATION_API_URL');
    if (!bankKey) missingEnvVars.push('BANK_VERIFICATION_API_KEY');
  }

  let activeVerificationSource: VerificationSettingsDto['activeVerificationSource'] =
    'manual_review_only';
  if (gpayOmniConfigured) activeVerificationSource = 'google_pay_omnichannel';
  else if (bankApiConfigured) activeVerificationSource = 'bank_api';
  else if (pspApiConfigured) activeVerificationSource = 'psp_api';

  const apiConfigured = gpayOmniConfigured || bankApiConfigured || pspApiConfigured;

  return {
    automaticVerificationOperational: false, // Only true once real merchant transactions are verified live
    googlePayMerchantConfigured: gpayMerchantConfigured,
    googlePayOmnichannelApiConfigured: gpayOmniConfigured,
    bankVerificationApiConfigured: bankApiConfigured,
    pspVerificationApiConfigured: pspApiConfigured,
    webhookSecretConfigured,
    replayProtectionEnabled: true,
    duplicateUtrGuardEnabled: true,
    activeVerificationSource,
    missingEnvVars: Array.from(new Set(missingEnvVars)),
    honestStatusMessage: apiConfigured
      ? 'Verification API credentials detected on server. Automatic verification must be validated with a real merchant transaction before being marked operational.'
      : 'Configuration Required: No authorised Google Pay Omnichannel, bank, or PSP transaction verification API is connected. Submitted UTRs are held safely in UNDER_REVIEW for manual owner verification against actual bank/PSP records.',
  };
}

function evaluateProviderConnectionHonesty(params: {
  provider: MerchantProvider;
  mode: PratibhaPayMode;
  merchantUpiId: string | null;
  envKeyRef: string | null;
}): {
  connectionStatus: MerchantConnectionStatus;
  verificationStatus: string;
  lastError: string | null;
  verifiedAt: string | null;
} {
  const now = new Date().toISOString();
  const rzpConfigured = isLiveRazorpayConfigured();
  const hasWebhookSecret = Boolean(getRazorpayConfig().webhookSecret);

  if (params.provider === 'manual_upi') {
    const hasUpi = Boolean(params.merchantUpiId || getMerchantUpiId());
    return hasUpi
      ? {
          connectionStatus: 'CONNECTED',
          verificationStatus: 'MANUAL_VERIFICATION',
          lastError: null,
          verifiedAt: now,
        }
      : {
          connectionStatus: 'ACTION_REQUIRED',
          verificationStatus: 'UNVERIFIED',
          lastError: 'Add a valid Merchant UPI ID or set MERCHANT_UPI_ID on the server.',
          verifiedAt: null,
        };
  }

  if (params.provider === 'google_pay_provider') {
    const directReady = isDirectGooglePayVerificationReady();
    const directInitOnly = isDirectGooglePayMerchantConfigured();
    if (directReady) {
      return {
        connectionStatus: params.mode === 'live' ? 'VERIFIED' : 'CONNECTED',
        verificationStatus:
          params.mode === 'live' ? 'OMNICHANNEL_API_READY' : 'TEST_MODE_ONLY',
        lastError: null,
        verifiedAt: now,
      };
    }
    if (directInitOnly) {
      return {
        connectionStatus: 'ACTION_REQUIRED',
        verificationStatus: 'INITIATION_ONLY',
        lastError: 'Missing GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN',
        verifiedAt: null,
      };
    }
    return {
      connectionStatus: 'ACTION_REQUIRED',
      verificationStatus: params.mode === 'test' ? 'TEST_MODE_ONLY' : 'UNVERIFIED',
      lastError: `Missing: ${getMissingLiveCredentials().join(', ')}`,
      verifiedAt: null,
    };
  }

  if (params.provider === 'razorpay') {
    if (params.mode === 'live') {
      if (rzpConfigured && hasWebhookSecret) {
        return {
          connectionStatus: 'VERIFIED',
          verificationStatus: 'WEBHOOK_READY',
          lastError: null,
          verifiedAt: now,
        };
      }
      return {
        connectionStatus: 'ACTION_REQUIRED',
        verificationStatus: 'UNVERIFIED',
        lastError:
          'Missing live Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET).',
        verifiedAt: null,
      };
    }
    return {
      connectionStatus: 'CONNECTED',
      verificationStatus: 'TEST_MODE_ONLY',
      lastError: null,
      verifiedAt: now,
    };
  }

  // bank_api
  const refValue = params.envKeyRef ? process.env[params.envKeyRef]?.trim() : '';
  if (params.mode === 'live' && !refValue) {
    return {
      connectionStatus: 'ACTION_REQUIRED',
      verificationStatus: 'UNVERIFIED',
      lastError:
        'Connect an approved bank merchant API credential via server environment variables to enable automatic bank verification.',
      verifiedAt: null,
    };
  }
  return {
    connectionStatus: params.mode === 'test' ? 'CONNECTED' : 'ACTION_REQUIRED',
    verificationStatus: params.mode === 'test' ? 'TEST_MODE_ONLY' : 'PENDING_PROVIDER_AUDIT',
    lastError:
      params.mode === 'live'
        ? 'Direct bank API webhooks require official bank onboarding and callback verification.'
        : null,
    verifiedAt: params.mode === 'test' ? now : null,
  };
}

export function listMerchantAccounts(): MerchantAccountDto[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM merchant_accounts ORDER BY is_default DESC, created_at DESC')
    .all() as unknown as MerchantAccountRow[];
  return rows.map(mapMerchantRow);
}

const DEFAULT_GPAY_QR_FILE = path.resolve(
  process.cwd(),
  'public/assets/aistudio/Screenshot_2026-12-30_115152_6fccbb98.png',
);
const DEFAULT_GPAY_QR_UPI_ID = 'divyanisingh1985@okhdfcbank';
const MAX_QR_BYTES = 2 * 1024 * 1024; // 2 MB

function detectSafeImageMime(buffer: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG magic bytes: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP magic bytes: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function sanitizeOptionalDisplayName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 80);
  return cleaned || null;
}

export function getGooglePayQrBinary(): {
  buffer: Buffer;
  mimeType: string;
  source: 'owner_upload' | 'default_attached';
  fileName: string;
  updatedAt: string | null;
} | null {
  const db = getDb();
  const row = db
    .prepare('SELECT mime_type, image_base64, file_name, updated_at FROM payment_qr_settings WHERE id = ? LIMIT 1')
    .get('gpay_primary') as
    | { mime_type: string; image_base64: string; file_name: string | null; updated_at: string }
    | undefined;
  if (row?.image_base64) {
    const buf = Buffer.from(row.image_base64, 'base64');
    const verifiedMime = detectSafeImageMime(buf);
    if (verifiedMime) {
      return {
        buffer: buf,
        mimeType: verifiedMime,
        source: 'owner_upload',
        fileName: row.file_name || 'google-pay-qr',
        updatedAt: row.updated_at,
      };
    }
  }
  try {
    if (fs.existsSync(DEFAULT_GPAY_QR_FILE)) {
      const buf = fs.readFileSync(DEFAULT_GPAY_QR_FILE);
      const verifiedMime = detectSafeImageMime(buf);
      if (verifiedMime) {
        return {
          buffer: buf,
          mimeType: verifiedMime,
          source: 'default_attached',
          fileName: 'google-pay-qr.png',
          updatedAt: fs.statSync(DEFAULT_GPAY_QR_FILE).mtime.toISOString(),
        };
      }
    }
  } catch {
    // Fall through safely
  }
  return null;
}

export function getGooglePayQrMeta(): GooglePayQrMeta {
  const db = getDb();
  const row = db
    .prepare('SELECT mime_type, file_name, byte_size, upi_id, updated_by, updated_at FROM payment_qr_settings WHERE id = ? LIMIT 1')
    .get('gpay_primary') as
    | {
        mime_type: string;
        file_name: string | null;
        byte_size: number;
        upi_id: string | null;
        updated_by: string | null;
        updated_at: string;
      }
    | undefined;

  if (row) {
    const version = encodeURIComponent(row.updated_at);
    return {
      hasQr: true,
      source: 'owner_upload',
      mimeType: row.mime_type,
      fileName: row.file_name,
      byteSize: Number(row.byte_size || 0),
      upiId: row.upi_id || getMerchantUpiId() || DEFAULT_GPAY_QR_UPI_ID,
      qrUrl: `/api/pay/gpay-qr?v=${version}`,
      updatedBy: row.updated_by,
      updatedAt: row.updated_at,
    };
  }

  try {
    if (fs.existsSync(DEFAULT_GPAY_QR_FILE)) {
      const st = fs.statSync(DEFAULT_GPAY_QR_FILE);
      const iso = st.mtime.toISOString();
      return {
        hasQr: true,
        source: 'default_attached',
        mimeType: 'image/png',
        fileName: 'google-pay-qr.png',
        byteSize: st.size,
        upiId: getMerchantUpiId() || DEFAULT_GPAY_QR_UPI_ID,
        qrUrl: `/api/pay/gpay-qr?v=${encodeURIComponent(iso)}`,
        updatedBy: null,
        updatedAt: iso,
      };
    }
  } catch {
    // ignore
  }

  return {
    hasQr: false,
    source: 'none',
    mimeType: null,
    fileName: null,
    byteSize: 0,
    upiId: getMerchantUpiId(),
    qrUrl: null,
    updatedBy: null,
    updatedAt: null,
  };
}

export function saveGooglePayQrUpload(params: {
  dataUrl?: unknown;
  fileName?: unknown;
  upiId?: unknown;
  actorEmail: string;
}):
  | { ok: true; qr: GooglePayQrMeta }
  | { ok: false; code: string; error: string; status: number } {
  if (typeof params.dataUrl !== 'string' || !params.dataUrl.trim()) {
    return { ok: false, code: 'QR_IMAGE_REQUIRED', error: 'Select a PNG, JPEG, or WebP Google Pay QR image.', status: 400 };
  }
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    params.dataUrl.trim(),
  );
  if (!match) {
    return {
      ok: false,
      code: 'UNSUPPORTED_QR_FORMAT',
      error: 'Only PNG, JPEG, or WebP QR images are allowed. SVG and HTML files are blocked for security.',
      status: 400,
    };
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) {
    return { ok: false, code: 'EMPTY_QR_IMAGE', error: 'Uploaded QR image is empty.', status: 400 };
  }
  if (buffer.length > MAX_QR_BYTES) {
    return { ok: false, code: 'QR_TOO_LARGE', error: 'QR image must be 2 MB or smaller.', status: 413 };
  }
  const realMime = detectSafeImageMime(buffer);
  if (!realMime) {
    return {
      ok: false,
      code: 'INVALID_IMAGE_SIGNATURE',
      error: 'File contents do not match a valid PNG, JPEG, or WebP image.',
      status: 400,
    };
  }
  const safeName =
    typeof params.fileName === 'string' && params.fileName.trim()
      ? params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80)
      : `google-pay-qr.${realMime === 'image/png' ? 'png' : realMime === 'image/webp' ? 'webp' : 'jpg'}`;
  const rawUpi = typeof params.upiId === 'string' ? params.upiId.trim() : '';
  const safeUpi =
    rawUpi && /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(rawUpi) ? rawUpi : null;

  const now = new Date().toISOString();
  const db = getDb();
  // Store exact untouched bytes (no re-encoding or modification of QR data)
  db.prepare(`
    INSERT INTO payment_qr_settings (id, mime_type, image_base64, file_name, byte_size, upi_id, updated_by, updated_at)
    VALUES ('gpay_primary', ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      mime_type = excluded.mime_type,
      image_base64 = excluded.image_base64,
      file_name = excluded.file_name,
      byte_size = excluded.byte_size,
      upi_id = COALESCE(excluded.upi_id, payment_qr_settings.upi_id),
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at
  `).run(realMime, buffer.toString('base64'), safeName, buffer.length, safeUpi, params.actorEmail, now);

  recordOwnerAuditLog({
    actorEmail: params.actorEmail,
    actionType: 'GPAY_QR_UPDATED',
    targetType: 'payment_qr_settings',
    targetId: 'gpay_primary',
    detailsSummary: `Uploaded untouched Google Pay QR image (${safeName}, ${realMime}, ${buffer.length} bytes).`,
  });
  recordPaymentActivityLog({
    eventType: 'GPAY_QR_UPDATED',
    actor: params.actorEmail,
    details: `Google Pay QR image saved (${safeName}, ${buffer.length} bytes, exact binary preserved).`,
  });

  return { ok: true, qr: getGooglePayQrMeta() };
}

export function resetGooglePayQrToDefault(actorEmail: string): { ok: true; qr: GooglePayQrMeta } {
  const db = getDb();
  db.prepare('DELETE FROM payment_qr_settings WHERE id = ?').run('gpay_primary');
  recordOwnerAuditLog({
    actorEmail,
    actionType: 'GPAY_QR_RESET',
    targetType: 'payment_qr_settings',
    targetId: 'gpay_primary',
    detailsSummary: 'Removed custom uploaded QR image and restored default QR.',
  });
  return { ok: true, qr: getGooglePayQrMeta() };
}

export function checkOfficialGooglePayAuthorization(actorEmail: string): {
  ok: true;
  connected: boolean;
  statusLabel: string;
  mode: 'automatic_api' | 'pending_manual_verification';
  message: string;
  missingEnvVars: string[];
  docsUrl: string;
  verificationSettings: VerificationSettingsDto;
} {
  const vs = getVerificationSettings();
  const connected = vs.automaticVerificationOperational;
  const statusLabel = connected
    ? 'Connected — Official Verification API Configured'
    : 'Not Connected — Pending Manual Verification Mode';
  const message = connected
    ? 'Authorised server-side Google Pay Omnichannel / bank / PSP verification credentials are configured. Incoming transactions are verified automatically.'
    : 'Personal Google Pay accounts cannot expose private transaction history. To enable automatic verification, complete official Google Pay India merchant onboarding and set the required authorised bank/PSP API environment variables on the server. Until then, customers can pay using your uploaded Google Pay QR and every submitted UTR is held as Pending Manual Verification.';

  recordOwnerAuditLog({
    actorEmail,
    actionType: 'GPAY_AUTH_CHECKED',
    targetType: 'payment_settings',
    targetId: 'google_pay',
    detailsSummary: `Official Google Pay authorization status checked: ${statusLabel}.`,
  });
  recordPaymentActivityLog({
    eventType: 'GPAY_AUTH_CHECKED',
    actor: actorEmail,
    details: statusLabel,
  });

  return {
    ok: true,
    connected,
    statusLabel,
    mode: connected ? 'automatic_api' : 'pending_manual_verification',
    message,
    missingEnvVars: vs.missingEnvVars,
    docsUrl: GOOGLE_PAY_WEB_DOCS_URL,
    verificationSettings: vs,
  };
}

export function getPratibhaPayPublicConfig(): PratibhaPayPublicConfig {
  const mode = getActivePaymentMode();
  const directMerchant = isDirectGooglePayMerchantConfigured();
  const directReady = isDirectGooglePayVerificationReady();
  const rzpConfigured = isLiveRazorpayConfigured();
  const intlEnabled = (process.env.INTERNATIONAL_CARDS_ENABLED || '').trim().toLowerCase() === 'true';
  const accounts = listMerchantAccounts().filter(
    (a) => a.enabled && a.connectionStatus !== 'DISCONNECTED',
  );
  const defaultAccount = accounts.find((a) => a.isDefault) ?? accounts[0] ?? null;
  const gpayCfg = getDirectGooglePayConfig();
  const gpayQr = getGooglePayQrMeta();
  const manualUpiId =
    defaultAccount?.merchantUpiId || gpayCfg.merchantUpiId || getMerchantUpiId() || gpayQr.upiId;
  const manualUpiConfigured = Boolean(manualUpiId || gpayQr.hasQr || getMerchantPaymentPhone());

  return {
    mode,
    liveModeReady: directReady || (rzpConfigured && Boolean(getRazorpayConfig().webhookSecret)),
    currency: 'INR',
    directGpayMerchantConfigured: directMerchant,
    directGpayVerificationReady: directReady,
    googlePayDocsUrl: GOOGLE_PAY_WEB_DOCS_URL,
    googlePayTxDetailsDocsUrl: GOOGLE_PAY_TX_DETAILS_DOCS_URL,
    googlePayOmnichannelEndpoint: GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
    razorpayConfigured: rzpConfigured,
    manualUpiConfigured,
    manualUpiPhone: getMerchantPaymentPhone(),
    manualUpiId,
    payeeName: defaultAccount?.displayName || gpayCfg.merchantName || 'PRATIBHA',
    googlePayDirectSupported: false,
    googlePayNotice: DIRECT_GPAY_UNSUPPORTED_NOTICE,
    defaultMerchantDisplayName: defaultAccount?.displayName ?? null,
    gpayQr,
    availableMethodsIndia: evaluateAvailablePaymentMethods({
      directGpayMerchantConfigured: directMerchant,
      razorpayConfigured: rzpConfigured,
      internationalCardsEnabled: intlEnabled,
      manualUpiConfigured,
      region: 'india',
    }),
    availableMethodsInternational: evaluateAvailablePaymentMethods({
      directGpayMerchantConfigured: directMerchant,
      razorpayConfigured: rzpConfigured,
      internationalCardsEnabled: intlEnabled,
      manualUpiConfigured,
      region: 'international',
    }),
    missingCredentials: getMissingLiveCredentials(),
  };
}

export function createMerchantAccount(
  rawInput: unknown,
  actorEmail?: string,
):
  | { ok: true; account: MerchantAccountDto; accounts: MerchantAccountDto[] }
  | { ok: false; code: string; error: string; status: number } {
  const validated = validateMerchantAccountInput(
    rawInput && typeof rawInput === 'object' ? (rawInput as Record<string, unknown>) : {},
  );
  if (!validated.ok) {
    const fail = validated as { ok: false; code: string; error: string };
    return { ...fail, status: 400 };
  }

  const v = validated.value;
  const honesty = evaluateProviderConnectionHonesty({
    provider: v.provider,
    mode: v.mode,
    merchantUpiId: v.merchantUpiId,
    envKeyRef: v.envKeyRef,
  });

  const db = getDb();
  const id = `macc_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const existingCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM merchant_accounts').get() as { cnt?: number }
  )?.cnt ?? 0;
  const isDefault = existingCount === 0 ? 1 : 0;

  db.prepare(`
    INSERT INTO merchant_accounts (
      id, display_name, provider, mode, masked_account_id, merchant_upi_id, env_key_ref,
      connection_status, verification_status, is_default, enabled, capabilities_json,
      connected_at, last_verified_at, last_webhook_at, last_reconciled_at, last_error,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL, NULL, ?, ?, ?)
  `).run(
    id,
    v.displayName,
    v.provider,
    v.mode,
    v.maskedAccountId,
    v.merchantUpiId,
    v.envKeyRef,
    honesty.connectionStatus,
    honesty.verificationStatus,
    isDefault,
    JSON.stringify(v.capabilities),
    honesty.connectionStatus === 'CONNECTED' || honesty.connectionStatus === 'VERIFIED' ? now : null,
    honesty.verifiedAt,
    honesty.lastError,
    now,
    now,
  );

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_MERCHANT_ADDED',
    targetType: 'merchant_account',
    targetId: id,
    detailsSummary: `Added ${v.provider} merchant config "${v.displayName}" (${v.mode.toUpperCase()}) with status ${honesty.connectionStatus}.`,
  });

  const row = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as unknown as MerchantAccountRow;
  return { ok: true, account: mapMerchantRow(row), accounts: listMerchantAccounts() };
}

export function updateMerchantAccount(
  id: string,
  patch: { displayName?: unknown; enabled?: unknown; merchantUpiId?: unknown },
  actorEmail?: string,
):
  | { ok: true; account: MerchantAccountDto; accounts: MerchantAccountDto[] }
  | { ok: false; code: string; error: string; status: number } {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as MerchantAccountRow | undefined;
  if (!existing) {
    return { ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Merchant account not found.', status: 404 };
  }

  const nextName =
    typeof patch.displayName === 'string' && patch.displayName.trim().length >= 2
      ? patch.displayName.trim().slice(0, 80)
      : existing.display_name;
  const nextEnabled = typeof patch.enabled === 'boolean' ? (patch.enabled ? 1 : 0) : existing.enabled;
  const nextUpi =
    typeof patch.merchantUpiId === 'string'
      ? patch.merchantUpiId.trim() || null
      : existing.merchant_upi_id;

  if (nextUpi && !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(nextUpi)) {
    return { ok: false, code: 'INVALID_UPI_ID', error: 'Invalid merchant UPI ID format.', status: 400 };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE merchant_accounts
    SET display_name = ?, enabled = ?, merchant_upi_id = ?, updated_at = ?
    WHERE id = ?
  `).run(nextName, nextEnabled, nextUpi, now, id);

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_MERCHANT_UPDATED',
    targetType: 'merchant_account',
    targetId: id,
    detailsSummary: `Updated merchant "${nextName}" (enabled: ${nextEnabled === 1}).`,
  });

  const row = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as unknown as MerchantAccountRow;
  return { ok: true, account: mapMerchantRow(row), accounts: listMerchantAccounts() };
}

export function setDefaultMerchantAccount(
  id: string,
  actorEmail?: string,
):
  | { ok: true; account: MerchantAccountDto; accounts: MerchantAccountDto[] }
  | { ok: false; code: string; error: string; status: number } {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as MerchantAccountRow | undefined;
  if (!existing) {
    return { ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Merchant account not found.', status: 404 };
  }
  if (existing.connection_status === 'DISCONNECTED') {
    return {
      ok: false,
      code: 'ACCOUNT_DISCONNECTED',
      error: 'Reconnect this merchant account before making it the default.',
      status: 400,
    };
  }

  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE merchant_accounts SET is_default = 0, updated_at = ?').run(now);
    db.prepare('UPDATE merchant_accounts SET is_default = 1, enabled = 1, updated_at = ? WHERE id = ?').run(
      now,
      id,
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_MERCHANT_SET_DEFAULT',
    targetType: 'merchant_account',
    targetId: id,
    detailsSummary: `Switched default PRATIBHA PAY merchant account to "${existing.display_name}".`,
  });

  const row = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as unknown as MerchantAccountRow;
  return { ok: true, account: mapMerchantRow(row), accounts: listMerchantAccounts() };
}

export function verifyMerchantAccountConnection(
  id: string,
  actorEmail?: string,
):
  | { ok: true; account: MerchantAccountDto; accounts: MerchantAccountDto[] }
  | { ok: false; code: string; error: string; status: number } {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as MerchantAccountRow | undefined;
  if (!existing) {
    return { ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Merchant account not found.', status: 404 };
  }

  const honesty = evaluateProviderConnectionHonesty({
    provider: existing.provider,
    mode: existing.mode,
    merchantUpiId: existing.merchant_upi_id,
    envKeyRef: existing.env_key_ref,
  });
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE merchant_accounts
    SET connection_status = ?, verification_status = ?, last_verified_at = ?, last_error = ?,
        connected_at = COALESCE(connected_at, ?), updated_at = ?
    WHERE id = ?
  `).run(
    honesty.connectionStatus,
    honesty.verificationStatus,
    honesty.verifiedAt,
    honesty.lastError,
    honesty.connectionStatus === 'CONNECTED' || honesty.connectionStatus === 'VERIFIED' ? now : null,
    now,
    id,
  );

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_MERCHANT_VERIFIED',
    targetType: 'merchant_account',
    targetId: id,
    detailsSummary: `Checked connection for "${existing.display_name}": ${honesty.connectionStatus} (${honesty.verificationStatus}).`,
  });

  const row = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as unknown as MerchantAccountRow;
  return { ok: true, account: mapMerchantRow(row), accounts: listMerchantAccounts() };
}

export function disconnectMerchantAccount(
  id: string,
  actorEmail?: string,
):
  | { ok: true; account: MerchantAccountDto; accounts: MerchantAccountDto[] }
  | { ok: false; code: string; error: string; status: number } {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as MerchantAccountRow | undefined;
  if (!existing) {
    return { ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Merchant account not found.', status: 404 };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE merchant_accounts
    SET connection_status = 'DISCONNECTED', verification_status = 'UNVERIFIED',
        enabled = 0, is_default = 0, last_error = 'Disconnected by owner.', updated_at = ?
    WHERE id = ?
  `).run(now, id);

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_MERCHANT_DISCONNECTED',
    targetType: 'merchant_account',
    targetId: id,
    detailsSummary: `Disconnected merchant account "${existing.display_name}".`,
  });

  recordPaymentActivityLog({
    eventType: 'MERCHANT_DISCONNECTED',
    actor: actorEmail || getConfiguredOwnerEmail(),
    previousStatus: existing.connection_status,
    newStatus: 'DISCONNECTED',
    details: `Disconnected merchant account "${existing.display_name}".`,
  });

  const row = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as unknown as MerchantAccountRow;
  return { ok: true, account: mapMerchantRow(row), accounts: listMerchantAccounts() };
}

export async function reconnectMerchantAccount(
  id: string,
  actorEmail?: string,
): Promise<
  | {
      ok: true;
      status: MerchantConnectionStatus;
      verificationStatus: string;
      message: string;
      missingCredentials: string[];
      account: MerchantAccountDto;
      accounts: MerchantAccountDto[];
    }
  | { ok: false; code: string; error: string; status: number }
> {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as MerchantAccountRow | undefined;
  if (!existing) {
    return { ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Merchant account not found.', status: 404 };
  }
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE merchant_accounts
    SET enabled = 1, connection_status = 'CONNECTING', last_error = NULL, updated_at = ?
    WHERE id = ?
  `).run(now, id);

  const probe = await testMerchantAccountConnection(id, actorEmail);
  if (probe.ok) {
    recordPaymentActivityLog({
      eventType: 'MERCHANT_RECONNECTED',
      actor: actorEmail || getConfiguredOwnerEmail(),
      previousStatus: existing.connection_status,
      newStatus: probe.status,
      details: `Reconnected "${existing.display_name}" -> ${probe.status} (${probe.verificationStatus}).`,
    });
  }
  return probe;
}

export function deleteMerchantAccount(
  id: string,
  actorEmail?: string,
):
  | { ok: true; accounts: MerchantAccountDto[] }
  | { ok: false; code: string; error: string; status: number } {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as MerchantAccountRow | undefined;
  if (!existing) {
    return { ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Merchant account not found.', status: 404 };
  }
  db.prepare('DELETE FROM merchant_accounts WHERE id = ?').run(id);
  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_MERCHANT_DELETED',
    targetType: 'merchant_account',
    targetId: id,
    detailsSummary: `Removed merchant config "${existing.display_name}".`,
  });
  return { ok: true, accounts: listMerchantAccounts() };
}

function mapOrderRow(row: Record<string, unknown>, merchantNameMap: Map<string, string>): PratibhaPayOrderDto {
  const mid = typeof row.merchant_account_id === 'string' ? row.merchant_account_id : null;
  const origPaise = Number(row.original_amount_paise ?? 0);
  const discPaise = Number(row.discount_amount_paise ?? 0);
  const finalPaise = Number(row.final_amount_paise ?? 0);
  const recPaise = Number(row.received_amount_paise ?? 0);
  const orderId = String(row.id);
  const mtxId =
    typeof row.provider_order_id === 'string' && row.provider_order_id.startsWith('MTX-')
      ? row.provider_order_id
      : orderId;
  return {
    id: orderId,
    merchantTransactionId: mtxId,
    subscriberId: String(row.subscriber_id),
    userId: typeof row.user_id === 'string' ? row.user_id : null,
    customerEmail: typeof row.customer_email === 'string' ? row.customer_email : null,
    customerName: typeof row.customer_name === 'string' ? row.customer_name : null,
    payerDisplayName: typeof row.payer_display_name === 'string' ? row.payer_display_name : null,
    billingCycle: normalizeBillingCycle(row.billing_cycle),
    originalAmountInr: Math.round(origPaise) / 100,
    couponCode: typeof row.coupon_code === 'string' ? row.coupon_code : null,
    discountPercent: Number(row.discount_percent ?? 0),
    discountAmountInr: Math.round(discPaise) / 100,
    finalAmountInr: Math.round(finalPaise) / 100,
    finalAmountPaise: finalPaise,
    receivedAmountInr: Math.round(recPaise) / 100,
    receivedAmountPaise: recPaise,
    currency: String(row.currency || 'INR'),
    paymentMethod: (typeof row.payment_method === 'string'
      ? row.payment_method
      : 'manual_upi') as PratibhaPaymentMethod,
    merchantAccountId: mid,
    merchantDisplayName: mid ? merchantNameMap.get(mid) ?? null : null,
    mode: row.mode === 'live' ? 'live' : 'test',
    status: (typeof row.verification_status === 'string' &&
    (PRATIBHA_PAY_STATUSES as readonly string[]).includes(row.verification_status)
      ? row.verification_status
      : 'PENDING') as PratibhaPayStatus,
    transactionReference:
      typeof row.transaction_reference === 'string' ? row.transaction_reference : null,
    submittedUtr: typeof row.submitted_utr === 'string' ? row.submitted_utr : null,
    actualVerifiedUtr:
      typeof row.actual_verified_utr === 'string' ? row.actual_verified_utr : null,
    check1Passed:
      row.verification_check1_passed === 1
        ? true
        : row.verification_check1_passed === 0
          ? false
          : null,
    check2Passed:
      row.verification_check2_passed === 1
        ? true
        : row.verification_check2_passed === 0
          ? false
          : null,
    reviewedBy: typeof row.reviewed_by === 'string' ? row.reviewed_by : null,
    reviewedAt: typeof row.reviewed_at === 'string' ? row.reviewed_at : null,
    reviewNote: typeof row.review_note === 'string' ? row.review_note : null,
    verificationResult:
      typeof row.verification_result === 'string' ? row.verification_result : null,
    expiresAt: typeof row.expires_at === 'string' ? row.expires_at : null,
    verifiedAt: typeof row.verified_at === 'string' ? row.verified_at : null,
    refundedAt: typeof row.refunded_at === 'string' ? row.refunded_at : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function createPratibhaPayOrder(params: {
  subscriberId: string;
  userId?: string | null;
  customerEmail?: string | null;
  customerName?: string | null;
  billingCycle: unknown;
  couponCode?: unknown;
  paymentMethod?: unknown;
  merchantAccountId?: unknown;
  forceMode?: PratibhaPayMode;
}):
  | { ok: true; order: PratibhaPayOrderDto }
  | { ok: false; code: string; error: string; status: number } {
  const quoteRes = computeServerPricingQuote({
    billingCycle: params.billingCycle,
    couponCode: params.couponCode,
    subscriberId: params.subscriberId,
    userId: params.userId ?? null,
  });
  if (!quoteRes.ok) {
    return quoteRes as { ok: false; code: string; error: string; status: number };
  }
  const q = quoteRes.quote;

  const rawMethod =
    typeof params.paymentMethod === 'string' ? params.paymentMethod.trim() : 'manual_upi';
  const paymentMethod = (PRATIBHA_PAYMENT_METHODS as readonly string[]).includes(rawMethod)
    ? (rawMethod as PratibhaPaymentMethod)
    : 'manual_upi';

  const mode = params.forceMode === 'test' ? 'test' : getActivePaymentMode();
  const db = getDb();

  let merchantAccountId: string | null = null;
  let merchantName: string | null = null;
  if (typeof params.merchantAccountId === 'string' && params.merchantAccountId.trim()) {
    const acc = db
      .prepare('SELECT id, display_name FROM merchant_accounts WHERE id = ? AND enabled = 1 LIMIT 1')
      .get(params.merchantAccountId.trim()) as { id: string; display_name: string } | undefined;
    if (acc) {
      merchantAccountId = acc.id;
      merchantName = acc.display_name;
    }
  } else {
    const def = db
      .prepare(
        "SELECT id, display_name FROM merchant_accounts WHERE enabled = 1 AND connection_status != 'DISCONNECTED' ORDER BY is_default DESC, created_at DESC LIMIT 1",
      )
      .get() as { id: string; display_name: string } | undefined;
    if (def) {
      merchantAccountId = def.id;
      merchantName = def.display_name;
    }
  }

  const nowDate = new Date();
  const nowIso = nowDate.toISOString();
  const expiresIso = new Date(nowDate.getTime() + ORDER_EXPIRY_MINUTES * 60 * 1000).toISOString();
  const orderId = formatPratibhaOrderId(nowDate, crypto.randomBytes(4).toString('hex'));
  const merchantTransactionId = formatMerchantTransactionId(
    orderId,
    crypto.randomBytes(3).toString('hex'),
  );

  db.prepare(`
    INSERT INTO payment_orders (
      id, provider_order_id, provider_payment_id, subscriber_id, user_id,
      billing_cycle, original_amount_paise, coupon_id, coupon_code,
      discount_percent, discount_amount_paise, final_amount_paise, currency,
      status, failure_reason, created_at, updated_at,
      merchant_account_id, payment_method, mode, transaction_reference,
      verification_status, verification_result, expires_at, verified_at, refunded_at,
      customer_email, customer_name
    ) VALUES (
      ?, ?, NULL, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, 'INR',
      'created', NULL, ?, ?,
      ?, ?, ?, NULL,
      'PENDING', 'Payment is awaiting verification.', ?, NULL, NULL,
      ?, ?
    )
  `).run(
    orderId,
    merchantTransactionId,
    params.subscriberId,
    params.userId ?? null,
    q.billingCycle,
    q.originalAmountPaise,
    q.couponId,
    q.couponCode,
    q.discountPercent,
    q.discountAmountPaise,
    q.finalAmountPaise,
    nowIso,
    nowIso,
    merchantAccountId,
    paymentMethod,
    mode,
    expiresIso,
    params.customerEmail?.trim().slice(0, 120) || null,
    params.customerName?.trim().slice(0, 80) || null,
  );

  const nameMap = new Map<string, string>();
  if (merchantAccountId && merchantName) nameMap.set(merchantAccountId, merchantName);

  const row = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? LIMIT 1')
    .get(orderId) as Record<string, unknown>;
  return { ok: true, order: mapOrderRow(row, nameMap) };
}

export function getPratibhaPayOrderForSubscriber(
  orderId: string,
  subscriberId: string,
): PratibhaPayOrderDto | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? AND subscriber_id = ? LIMIT 1')
    .get(orderId, subscriberId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const accounts = listMerchantAccounts();
  const nameMap = new Map(accounts.map((a) => [a.id, a.displayName]));
  return mapOrderRow(row, nameMap);
}

export interface IncomingPaymentEventParams {
  provider: string;
  rawBody: string;
  signatureHeader: string;
  mode: PratibhaPayMode;
  eventId: string;
  eventName: string;
  orderId: string;
  transactionReference: string;
  amountPaise: number;
  currency: string;
  incomingStatus: PratibhaPayStatus;
  paymentMethod?: string;
  customerId?: string | null;
  merchantRecipient?: string | null;
}

export function processIncomingPaymentEvent(params: IncomingPaymentEventParams): {
  ok: boolean;
  code: string;
  status: number;
  verificationResult: string;
  finalStatus: PratibhaPayStatus | null;
  proActivated: boolean;
  transactionId: string | null;
} {
  const cleanProvider = MERCHANT_PROVIDERS.includes(params.provider as MerchantProvider)
    ? params.provider
    : 'google_pay_provider';

  // Verify HMAC signature strictly using timing-safe comparison
  let signatureValid = false;
  if (params.mode === 'test') {
    const expected = computeTestWebhookSignature(params.rawBody);
    signatureValid = Boolean(params.signatureHeader) && timingSafeHexEquals(expected, params.signatureHeader.trim());
  } else if (cleanProvider === 'google_pay_provider') {
    signatureValid = verifyGooglePayWebhookSignature({
      rawBody: params.rawBody,
      signature: params.signatureHeader,
    });
  } else if (cleanProvider === 'razorpay') {
    signatureValid = verifyRazorpayWebhookSignature({
      rawBody: params.rawBody,
      signature: params.signatureHeader,
    });
  } else {
    signatureValid = false;
  }

  const db = getDb();
  const now = new Date().toISOString();
  const payloadHash = crypto.createHash('sha256').update(params.rawBody, 'utf8').digest('hex');

  const existingEvent = db
    .prepare('SELECT event_id FROM payment_webhook_events WHERE event_id = ? LIMIT 1')
    .get(params.eventId) as { event_id?: string } | undefined;

  const orderRow = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? OR provider_order_id = ? LIMIT 1')
    .get(params.orderId, params.orderId) as Record<string, unknown> | undefined;

  const currentOrderStatus = orderRow
    ? ((typeof orderRow.verification_status === 'string' &&
      (PRATIBHA_PAY_STATUSES as readonly string[]).includes(orderRow.verification_status)
        ? orderRow.verification_status
        : 'PENDING') as PratibhaPayStatus)
    : null;

  const orderIdResolved = orderRow ? String(orderRow.id) : params.orderId;
  const cleanTxRef = (params.transactionReference || '').trim();
  const duplicateRefRow =
    cleanTxRef && orderRow
      ? (db
          .prepare(
            "SELECT order_id FROM pratibha_pay_transactions WHERE transaction_reference = ? AND order_id != ? AND status IN ('SUCCESS', 'PENDING', 'PROCESSING') LIMIT 1",
          )
          .get(cleanTxRef, orderIdResolved) as { order_id?: string } | undefined)
      : undefined;
  const isDuplicateTransactionReference = Boolean(duplicateRefRow);

  const orderMerchantId =
    orderRow && typeof orderRow.merchant_account_id === 'string'
      ? orderRow.merchant_account_id
      : null;
  const merchantRow = orderMerchantId
    ? (db
        .prepare('SELECT merchant_upi_id FROM merchant_accounts WHERE id = ? LIMIT 1')
        .get(orderMerchantId) as { merchant_upi_id: string | null } | undefined)
    : undefined;
  const expectedMerchantRecipient =
    merchantRow?.merchant_upi_id || getDirectGooglePayConfig().merchantUpiId || getMerchantUpiId();

  const orderUserId =
    orderRow && typeof orderRow.user_id === 'string' && orderRow.user_id
      ? orderRow.user_id
      : null;
  const orderSubId = orderRow ? String(orderRow.subscriber_id) : null;
  const rawIncomingCustomer =
    typeof params.customerId === 'string' && params.customerId.trim()
      ? params.customerId.trim()
      : null;
  const expectedCustomerId =
    rawIncomingCustomer && (rawIncomingCustomer === orderUserId || rawIncomingCustomer === orderSubId)
      ? rawIncomingCustomer
      : orderUserId || orderSubId;

  const match = validateWebhookEventMatch({
    orderExists: Boolean(orderRow),
    currentOrderStatus,
    orderExpiresAt: orderRow && typeof orderRow.expires_at === 'string' ? orderRow.expires_at : null,
    expectedAmountPaise: orderRow ? Number(orderRow.final_amount_paise ?? 0) : 0,
    receivedAmountPaise: Number(params.amountPaise || 0),
    expectedCurrency: orderRow ? String(orderRow.currency || 'INR') : 'INR',
    receivedCurrency: String(params.currency || 'INR'),
    incomingStatus: params.incomingStatus,
    signatureValid,
    isDuplicateEvent: Boolean(existingEvent),
    isDuplicateTransactionReference,
    expectedCustomerId,
    receivedCustomerId: rawIncomingCustomer,
    expectedMerchantRecipient: expectedMerchantRecipient || null,
    receivedMerchantRecipient:
      typeof params.merchantRecipient === 'string' && params.merchantRecipient.trim()
        ? params.merchantRecipient.trim()
        : null,
  });

  // Always audit invalid / unmatched / mismatch events in pratibha_pay_transactions without mutating subscriptions
  const txId = `ptx_${crypto.randomBytes(8).toString('hex')}`;
  const orderBillingCycle = orderRow ? normalizeBillingCycle(orderRow.billing_cycle) : 'monthly';
  const orderMode: PratibhaPayMode = orderRow && orderRow.mode === 'live' ? 'live' : params.mode;

  const willActivatePro =
    Boolean(orderRow) &&
    match.accepted &&
    !isDuplicateTransactionReference &&
    match.shouldActivatePro &&
    canActivateProForPaymentStatus({
      status: match.finalStatus ?? 'FAILED',
      mode: orderMode,
      signatureValid,
      amountMatched: Number(params.amountPaise) === Number(orderRow?.final_amount_paise ?? -1),
      currencyMatched:
        String(params.currency || 'INR').toUpperCase() ===
        String(orderRow?.currency || 'INR').toUpperCase(),
    });

  let proActivated = false;

  db.exec('BEGIN IMMEDIATE');
  try {
    if (signatureValid && !existingEvent) {
      db.prepare(`
        INSERT INTO payment_webhook_events (event_id, event_name, provider, payload_hash, received_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(params.eventId, params.eventName, cleanProvider, payloadHash, now);
    }

    // Record transaction entry if not duplicate event
    if (!existingEvent) {
      db.prepare(`
        INSERT INTO pratibha_pay_transactions (
          id, order_id, provider_event_id, transaction_reference, merchant_account_id,
          subscriber_id, user_id, customer_email, customer_name, billing_cycle,
          expected_amount_paise, received_amount_paise, currency, payment_method,
          mode, status, verification_result, signature_valid, coupon_code,
          reconciled_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
      `).run(
        txId,
        params.orderId || 'UNKNOWN',
        signatureValid ? params.eventId : null,
        params.transactionReference || null,
        orderMerchantId,
        orderRow ? String(orderRow.subscriber_id) : 'unmatched',
        orderRow && typeof orderRow.user_id === 'string' ? orderRow.user_id : null,
        orderRow && typeof orderRow.customer_email === 'string' ? orderRow.customer_email : null,
        orderRow && typeof orderRow.customer_name === 'string' ? orderRow.customer_name : null,
        orderBillingCycle,
        orderRow ? Number(orderRow.final_amount_paise ?? 0) : 0,
        Number(params.amountPaise || 0),
        String(params.currency || 'INR').toUpperCase(),
        params.paymentMethod ||
          (orderRow && typeof orderRow.payment_method === 'string'
            ? orderRow.payment_method
            : 'upi'),
        orderMode,
        match.finalStatus ?? (signatureValid ? 'FAILED' : 'UNDER_REVIEW'),
        match.verificationResult,
        signatureValid ? 1 : 0,
        orderRow && typeof orderRow.coupon_code === 'string' ? orderRow.coupon_code : null,
        now,
        now,
      );
    }

    if (orderRow && match.finalStatus && (match.accepted || match.finalStatus === 'UNDER_REVIEW')) {
      db.prepare(`
        UPDATE payment_orders
        SET verification_status = ?,
            status = ?,
            verification_result = ?,
            transaction_reference = COALESCE(?, transaction_reference),
            provider_payment_id = COALESCE(?, provider_payment_id),
            verified_at = CASE WHEN ? = 'SUCCESS' THEN ? ELSE verified_at END,
            refunded_at = CASE WHEN ? = 'REFUNDED' THEN ? ELSE refunded_at END,
            updated_at = ?
        WHERE id = ?
      `).run(
        match.finalStatus,
        match.finalStatus.toLowerCase(),
        match.verificationResult,
        params.transactionReference || null,
        params.transactionReference || null,
        match.finalStatus,
        now,
        match.finalStatus,
        now,
        now,
        String(orderRow.id),
      );
    }

    if (signatureValid && orderMerchantId) {
      db.prepare(`
        UPDATE merchant_accounts
        SET last_webhook_at = ?, updated_at = ?
        WHERE id = ?
      `).run(now, now, orderMerchantId);
    }

    // Activate or extend PRO strictly in the existing subscriptions table for verified LIVE SUCCESS only
    if (willActivatePro && orderRow) {
      const subscriberId = String(orderRow.subscriber_id);
      const currentSub = withDerivedFields(
        loadSubscriberById(subscriberId) ?? createDefaultSubscriber(subscriberId),
      );
      const nextPeriodEnd = addBillingCycleDurationIso(orderBillingCycle, currentSub.currentPeriodEnd);
      const finalInr = Number(orderRow.final_amount_paise ?? 0) / 100;
      const origInr = Number(orderRow.original_amount_paise ?? 0) / 100;
      const discInr = Number(orderRow.discount_amount_paise ?? 0) / 100;
      const discPct = Number(orderRow.discount_percent ?? 0);
      const couponCode =
        typeof orderRow.coupon_code === 'string' && orderRow.coupon_code ? orderRow.coupon_code : null;
      const payRef = params.transactionReference || String(orderRow.id);

      const withHist = addPaymentHistoryEntry(currentSub, {
        providerPaymentId: payRef,
        providerSubscriptionId: String(orderRow.id),
        amountInr: finalInr,
        status: 'captured',
        mode: 'live',
        description: `PRATIBHA PAY verified ${orderBillingCycle === 'annual' ? 'Annual (365d)' : 'Monthly (30d)'}${couponCode ? ` · ${couponCode}` : ''}`,
        recordedAt: now,
        billingCycle: orderBillingCycle,
        originalAmountInr: origInr,
        couponCode,
        discountPercent: discPct,
        discountAmountInr: discInr,
      });

      if (couponCode) {
        recordCouponRedemption({
          couponCode,
          subscriberId,
          userId: typeof orderRow.user_id === 'string' ? orderRow.user_id : null,
          billingCycle: orderBillingCycle,
          originalAmountInr: origInr,
          discountPercent: discPct,
          discountAmountInr: discInr,
          finalAmountInr: finalInr,
          paymentReference: payRef,
          paymentProvider: cleanProvider === 'manual_upi' ? 'upi' : 'razorpay',
          redeemedAt: now,
        });
      }

      saveSubscriberRecord(
        withDerivedFields({
          ...withHist,
          plan: 'pro',
          status: 'active',
          mode: 'live',
          isLiveSubscription: true,
          billingCycle: orderBillingCycle,
          lastCouponCode: couponCode ?? withHist.lastCouponCode ?? null,
          provider: cleanProvider === 'manual_upi' ? 'upi' : 'razorpay',
          providerSubscriptionId: String(orderRow.id),
          nextBillingAt: nextPeriodEnd,
          currentPeriodStart: currentSub.hasProAccess && currentSub.currentPeriodStart ? currentSub.currentPeriodStart : now,
          currentPeriodEnd: nextPeriodEnd,
          cancelAtCycleEnd: false,
          lastError: null,
          updatedAt: now,
        }),
      );
      proActivated = true;
    }

    // Revoke live PRO on verified refund
    if (match.shouldRevokePro && orderRow && orderMode === 'live') {
      const subscriberId = String(orderRow.subscriber_id);
      const currentSub = loadSubscriberById(subscriberId);
      if (currentSub) {
        saveSubscriberRecord(
          withDerivedFields({
            ...currentSub,
            plan: 'free',
            status: 'expired',
            isLiveSubscription: false,
            nextBillingAt: null,
            currentPeriodEnd: new Date(Date.now() - 1000).toISOString(),
            cancelAtCycleEnd: false,
            lastError: 'Subscription refunded — PRATIBHA PRO access revoked.',
            updatedAt: now,
          }),
        );
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  if (proActivated && orderRow) {
    emitSubscriptionEventNotification({
      subscriberId: String(orderRow.subscriber_id),
      userId: typeof orderRow.user_id === 'string' ? orderRow.user_id : null,
      event: 'activated',
      billingCycle: orderBillingCycle,
      amountInr: Number(orderRow.final_amount_paise ?? 0) / 100,
      referenceId: String(orderRow.id),
    }).catch(() => undefined);
  }

  const httpStatus =
    match.code === 'INVALID_SIGNATURE'
      ? 401
      : match.code === 'ORDER_NOT_FOUND'
        ? 404
        : match.code === 'DUPLICATE_EVENT'
          ? 200
          : match.code === 'AMOUNT_MISMATCH' ||
              match.code === 'CURRENCY_MISMATCH' ||
              match.code === 'DUPLICATE_TRANSACTION_REFERENCE' ||
              match.code === 'CUSTOMER_IDENTITY_MISMATCH' ||
              match.code === 'MERCHANT_RECIPIENT_MISMATCH'
            ? 409
            : match.accepted
              ? 200
              : 400;

  return {
    ok: match.accepted,
    code: match.code,
    status: httpStatus,
    verificationResult: match.verificationResult,
    finalStatus: match.finalStatus,
    proActivated,
    transactionId: existingEvent ? null : txId,
  };
}

export function initiateDirectGooglePayOrder(params: {
  orderId: string;
  subscriberId: string;
  originUrl: string;
}):
  | {
      ok: true;
      orderId: string;
      merchantTransactionId: string;
      paymentRequestPayload: ReturnType<typeof buildGooglePayWebPaymentRequestPayload>;
      omnichannelVerificationReady: boolean;
      docsUrl: string;
    }
  | {
      ok: false;
      code: string;
      status: number;
      error: string;
      missingCredentials: string[];
      docsUrl: string;
    } {
  const order = getPratibhaPayOrderForSubscriber(params.orderId, params.subscriberId);
  if (!order) {
    return {
      ok: false,
      code: 'ORDER_NOT_FOUND',
      status: 404,
      error: 'Order not found for this customer session.',
      missingCredentials: [],
      docsUrl: GOOGLE_PAY_WEB_DOCS_URL,
    };
  }
  const cfg = getDirectGooglePayConfig();
  if (!isDirectGooglePayMerchantConfigured()) {
    const missing: string[] = [];
    if (!cfg.merchantId) missing.push('GOOGLE_PAY_MERCHANT_ID');
    if (!cfg.merchantUpiId) missing.push('GOOGLE_PAY_MERCHANT_UPI_ID');
    if (!cfg.mcc) missing.push('GOOGLE_PAY_MCC');
    return {
      ok: false,
      code: 'DIRECT_GPAY_NOT_CONFIGURED',
      status: 400,
      error:
        'Direct Google Pay merchant initiation is not configured yet. Configure official merchant env vars before launching Google Pay UPI.',
      missingCredentials: missing,
      docsUrl: GOOGLE_PAY_WEB_DOCS_URL,
    };
  }
  const cleanOrigin = params.originUrl.replace(/\/+$/, '');
  const paymentRequestPayload = buildGooglePayWebPaymentRequestPayload({
    payeeVpa: cfg.merchantUpiId,
    payeeName: cfg.merchantName || 'PRATIBHA',
    mcc: cfg.mcc,
    merchantTransactionId: order.merchantTransactionId,
    referenceUrl: `${cleanOrigin}/pro?order=${encodeURIComponent(order.id)}`,
    amountInr: order.finalAmountInr,
    transactionNote: `PRATIBHA PRO ${order.billingCycle === 'annual' ? 'Annual' : 'Monthly'} ${order.id}`,
  });
  return {
    ok: true,
    orderId: order.id,
    merchantTransactionId: order.merchantTransactionId,
    paymentRequestPayload,
    omnichannelVerificationReady: isDirectGooglePayVerificationReady(),
    docsUrl: GOOGLE_PAY_WEB_DOCS_URL,
  };
}

export async function fetchGooglePayTransactionDetailsFromGoogle(
  orderId: string,
  actorEmail?: string,
): Promise<
  | {
      ok: true;
      orderId: string;
      merchantTransactionId: string;
      endpoint: string;
      rawStatus: string;
      mappedStatus: PratibhaPayStatus;
      note: string;
      payloadSent: ReturnType<typeof buildGooglePayTransactionLookupPayload>;
      responseBody: unknown;
    }
  | {
      ok: false;
      code: string;
      status: number;
      error: string;
      endpoint: string;
      missingCredentials: string[];
      requirements: string[];
      docsUrl: string;
    }
> {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? OR provider_order_id = ? LIMIT 1')
    .get(orderId, orderId) as Record<string, unknown> | undefined;
  if (!row) {
    return {
      ok: false,
      code: 'ORDER_NOT_FOUND',
      status: 404,
      error: 'Payment order not found.',
      endpoint: GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
      missingCredentials: [],
      requirements: MERCHANT_ONBOARDING_REQUIREMENTS,
      docsUrl: GOOGLE_PAY_TX_DETAILS_DOCS_URL,
    };
  }

  const cfg = getDirectGooglePayConfig();
  const missing: string[] = [];
  if (!cfg.merchantId) missing.push('GOOGLE_PAY_MERCHANT_ID');
  if (!cfg.accessToken) missing.push('GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN');

  if (missing.length > 0) {
    recordOwnerAuditLog({
      actorEmail: actorEmail || getConfiguredOwnerEmail(),
      actionType: 'PAY_GPAY_LOOKUP_BLOCKED',
      targetType: 'payment_order',
      targetId: String(row.id),
      detailsSummary: `Blocked direct Google Pay Omnichannel lookup: missing ${missing.join(', ')}.`,
    });
    return {
      ok: false,
      code: 'ACTION_REQUIRED',
      status: 400,
      error:
        'Cannot query Google Pay Omnichannel Get Transaction Details API because official merchant credentials are not configured.',
      endpoint: GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
      missingCredentials: missing,
      requirements: MERCHANT_ONBOARDING_REQUIREMENTS,
      docsUrl: GOOGLE_PAY_TX_DETAILS_DOCS_URL,
    };
  }

  const mtxId =
    typeof row.provider_order_id === 'string' && row.provider_order_id
      ? row.provider_order_id
      : String(row.id);
  const payload = buildGooglePayTransactionLookupPayload({
    googleMerchantId: cfg.merchantId,
    merchantTransactionId: mtxId,
  });

  try {
    const resp = await fetch(GOOGLE_PAY_OMNICHANNEL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.accessToken}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
    if (!resp.ok) {
      return {
        ok: false,
        code: 'GOOGLE_PAY_API_ERROR',
        status: resp.status === 401 || resp.status === 403 ? resp.status : 502,
        error: `Google Pay API returned HTTP ${resp.status}. Verify Google Merchant ID, OAuth bearer scope, and onboarding approval.`,
        endpoint: GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
        missingCredentials: [],
        requirements: MERCHANT_ONBOARDING_REQUIREMENTS,
        docsUrl: GOOGLE_PAY_TX_DETAILS_DOCS_URL,
      };
    }
    const rawStatus = String(body?.transactionStatus || body?.status || 'UNKNOWN');
    const mappedStatus = mapGooglePayTransactionStatus(rawStatus);
    recordOwnerAuditLog({
      actorEmail: actorEmail || getConfiguredOwnerEmail(),
      actionType: 'PAY_GPAY_LOOKUP_EXECUTED',
      targetType: 'payment_order',
      targetId: String(row.id),
      detailsSummary: `Queried Google Pay Omnichannel API for ${mtxId}: ${rawStatus} -> ${mappedStatus}.`,
    });
    return {
      ok: true,
      orderId: String(row.id),
      merchantTransactionId: mtxId,
      endpoint: GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
      rawStatus,
      mappedStatus,
      note: 'Google Pay recommends cross-verifying final settlement with your PSP/bank before fulfilling live subscriptions.',
      payloadSent: payload,
      responseBody: body,
    };
  } catch (err) {
    return {
      ok: false,
      code: 'GOOGLE_PAY_NETWORK_ERROR',
      status: 502,
      error:
        err instanceof Error
          ? `Unable to reach Google Pay API: ${err.message}`
          : 'Unable to reach Google Pay API.',
      endpoint: GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
      missingCredentials: [],
      requirements: MERCHANT_ONBOARDING_REQUIREMENTS,
      docsUrl: GOOGLE_PAY_TX_DETAILS_DOCS_URL,
    };
  }
}

export async function testMerchantAccountConnection(
  id: string,
  actorEmail?: string,
): Promise<
  | {
      ok: true;
      status: MerchantConnectionStatus;
      verificationStatus: string;
      message: string;
      missingCredentials: string[];
      account: MerchantAccountDto;
      accounts: MerchantAccountDto[];
    }
  | { ok: false; code: string; error: string; status: number }
> {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as MerchantAccountRow | undefined;
  if (!existing) {
    return { ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Merchant account not found.', status: 404 };
  }

  const now = new Date().toISOString();
  const missingCredentials: string[] = [];
  let nextStatus: MerchantConnectionStatus = 'ACTION_REQUIRED';
  let nextVerification = 'UNVERIFIED';
  let message = '';
  let lastError: string | null = null;

  if (existing.provider === 'google_pay_provider') {
    const cfg = getDirectGooglePayConfig();
    if (!cfg.merchantId) missingCredentials.push('GOOGLE_PAY_MERCHANT_ID');
    if (!cfg.merchantUpiId) missingCredentials.push('GOOGLE_PAY_MERCHANT_UPI_ID');
    if (!cfg.mcc) missingCredentials.push('GOOGLE_PAY_MCC');
    if (!cfg.accessToken) missingCredentials.push('GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN');

    if (missingCredentials.length > 0) {
      nextStatus = 'ACTION_REQUIRED';
      nextVerification =
        cfg.merchantId && cfg.merchantUpiId && cfg.mcc ? 'INITIATION_ONLY' : 'UNVERIFIED';
      message = `Connection test incomplete. Missing server configuration: ${missingCredentials.join(', ')}.`;
      lastError = message;
    } else {
      try {
        const probePayload = buildGooglePayTransactionLookupPayload({
          googleMerchantId: cfg.merchantId,
          merchantTransactionId: `MTX-PROBE-${Date.now()}`,
        });
        const resp = await fetch(GOOGLE_PAY_OMNICHANNEL_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.accessToken}`,
          },
          body: JSON.stringify(probePayload),
        });
        if (resp.status === 401 || resp.status === 403) {
          nextStatus = 'CONNECTION_ERROR';
          nextVerification = 'AUTH_REJECTED';
          message = `Google Pay Omnichannel API rejected credentials (HTTP ${resp.status}). Check token scope and merchant onboarding.`;
          lastError = message;
        } else if (resp.ok || resp.status === 404) {
          nextStatus = 'VERIFIED';
          nextVerification = 'OMNICHANNEL_API_READY';
          message = `Google Pay Omnichannel endpoint reachable (HTTP ${resp.status}). Note: verify bank/PSP settlement for live orders.`;
          lastError = null;
        } else {
          nextStatus = 'CONNECTION_ERROR';
          nextVerification = 'PROVIDER_ERROR';
          message = `Google Pay Omnichannel API returned HTTP ${resp.status}.`;
          lastError = message;
        }
      } catch (err) {
        nextStatus = 'CONNECTION_ERROR';
        nextVerification = 'NETWORK_ERROR';
        message =
          err instanceof Error
            ? `Google Pay API probe failed: ${err.message}`
            : 'Google Pay API probe failed.';
        lastError = message;
      }
    }
  } else if (existing.provider === 'razorpay') {
    if (!process.env.RAZORPAY_KEY_ID?.trim()) missingCredentials.push('RAZORPAY_KEY_ID');
    if (!process.env.RAZORPAY_KEY_SECRET?.trim()) missingCredentials.push('RAZORPAY_KEY_SECRET');
    if (!process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
      missingCredentials.push('RAZORPAY_WEBHOOK_SECRET');
    }
    if (missingCredentials.length === 0) {
      nextStatus = 'VERIFIED';
      nextVerification = 'WEBHOOK_READY';
      message = 'Optional Razorpay server credentials and webhook secret are configured.';
    } else if (existing.mode === 'test') {
      nextStatus = 'CONNECTED';
      nextVerification = 'TEST_MODE_ONLY';
      message = `TEST MODE only. Missing optional live keys: ${missingCredentials.join(', ')}.`;
      lastError = message;
    } else {
      nextStatus = 'ACTION_REQUIRED';
      nextVerification = 'UNVERIFIED';
      message = `Missing optional Razorpay credentials: ${missingCredentials.join(', ')}.`;
      lastError = message;
    }
  } else if (existing.provider === 'manual_upi') {
    const upi = existing.merchant_upi_id || getMerchantUpiId();
    if (upi) {
      nextStatus = 'CONNECTED';
      nextVerification = 'MANUAL_VERIFICATION';
      message = `Manual UPI destination configured (${upi}). Payments require manual UTR verification.`;
    } else {
      missingCredentials.push('MERCHANT_UPI_ID');
      nextStatus = 'ACTION_REQUIRED';
      nextVerification = 'UNVERIFIED';
      message = 'Add a valid Merchant UPI ID or set MERCHANT_UPI_ID on the server.';
      lastError = message;
    }
  } else {
    const refVal = existing.env_key_ref ? process.env[existing.env_key_ref]?.trim() : '';
    if (!refVal) {
      if (existing.env_key_ref) missingCredentials.push(existing.env_key_ref);
      nextStatus = existing.mode === 'test' ? 'CONNECTED' : 'ACTION_REQUIRED';
      nextVerification = existing.mode === 'test' ? 'TEST_MODE_ONLY' : 'UNVERIFIED';
      message =
        existing.mode === 'test'
          ? 'Bank API record is in TEST MODE only — no live bank credentials configured.'
          : 'Missing approved bank API server credential.';
      lastError = existing.mode === 'test' ? null : message;
    } else {
      nextStatus = 'ACTION_REQUIRED';
      nextVerification = 'PENDING_PROVIDER_AUDIT';
      message = 'Server env reference found, awaiting official bank callback verification.';
      lastError = message;
    }
  }

  db.prepare(`
    UPDATE merchant_accounts
    SET connection_status = ?, verification_status = ?,
        last_verified_at = CASE WHEN ? IN ('CONNECTED', 'VERIFIED') THEN ? ELSE last_verified_at END,
        last_error = ?, updated_at = ?
    WHERE id = ?
  `).run(nextStatus, nextVerification, nextStatus, now, lastError, now, id);

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_MERCHANT_TEST_CONNECTION',
    targetType: 'merchant_account',
    targetId: id,
    detailsSummary: `Tested connection for "${existing.display_name}": ${nextStatus} (${nextVerification}).`,
  });

  const updated = db
    .prepare('SELECT * FROM merchant_accounts WHERE id = ? LIMIT 1')
    .get(id) as unknown as MerchantAccountRow;
  return {
    ok: true,
    status: nextStatus,
    verificationStatus: nextVerification,
    message,
    missingCredentials,
    account: mapMerchantRow(updated),
    accounts: listMerchantAccounts(),
  };
}

export async function connectGooglePayMerchant(
  rawInput: {
    merchantName?: unknown;
    merchantUpiId?: unknown;
    merchantId?: unknown;
    mcc?: unknown;
    mode?: unknown;
    setAsDefault?: unknown;
  },
  actorEmail?: string,
): Promise<
  | {
      ok: true;
      created: boolean;
      connectionStatus: MerchantConnectionStatus;
      verificationStatus: string;
      message: string;
      missingCredentials: string[];
      account: MerchantAccountDto;
      accounts: MerchantAccountDto[];
    }
  | { ok: false; code: string; error: string; status: number }
> {
  const merchantName =
    typeof rawInput.merchantName === 'string' && rawInput.merchantName.trim().length >= 2
      ? rawInput.merchantName.trim().slice(0, 80)
      : '';
  if (!merchantName) {
    return {
      ok: false,
      code: 'INVALID_MERCHANT_NAME',
      error: 'Enter a merchant name (2–80 characters).',
      status: 400,
    };
  }

  const merchantUpiId =
    typeof rawInput.merchantUpiId === 'string' ? rawInput.merchantUpiId.trim() : '';
  if (!merchantUpiId || !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(merchantUpiId)) {
    return {
      ok: false,
      code: 'INVALID_UPI_ID',
      error: 'Enter a valid merchant UPI ID (e.g. merchant@okaxis).',
      status: 400,
    };
  }

  const rawMcc = typeof rawInput.mcc === 'string' ? rawInput.mcc.trim() : '';
  if (rawMcc && !/^\d{4}$/.test(rawMcc)) {
    return {
      ok: false,
      code: 'INVALID_MCC',
      error: 'Merchant Category Code (MCC) must be 4 digits (e.g. 8299).',
      status: 400,
    };
  }

  const rawMerchantId =
    typeof rawInput.merchantId === 'string' && rawInput.merchantId.trim()
      ? rawInput.merchantId.trim()
      : getDirectGooglePayConfig().merchantId;
  const mode: PratibhaPayMode = rawInput.mode === 'live' ? 'live' : 'test';
  const setAsDefault = rawInput.setAsDefault !== false;

  const createdRes = createMerchantAccount(
    {
      displayName: merchantName,
      provider: 'google_pay_provider',
      mode,
      merchantIdentifier: rawMerchantId,
      merchantUpiId,
      envKeyRef: 'GOOGLE_PAY_MERCHANT_ID',
      capabilities: ['gpay_upi', 'upi'],
    },
    actorEmail,
  );
  if (!createdRes.ok) {
    return createdRes;
  }

  const accountId = createdRes.account.id;
  if (setAsDefault) {
    setDefaultMerchantAccount(accountId, actorEmail);
  }

  const probe = await testMerchantAccountConnection(accountId, actorEmail);
  if (!probe.ok) {
    return probe;
  }

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_GPAY_MERCHANT_CONNECT',
    targetType: 'merchant_account',
    targetId: accountId,
    detailsSummary: `Connected Google Pay merchant "${merchantName}" (${merchantUpiId}) -> ${probe.status} (${probe.verificationStatus}).`,
  });

  return {
    ok: true,
    created: true,
    connectionStatus: probe.status,
    verificationStatus: probe.verificationStatus,
    message: probe.message,
    missingCredentials: probe.missingCredentials,
    account: probe.account,
    accounts: probe.accounts,
  };
}

export type TestSimulationScenario =
  | 'success'
  | 'failed'
  | 'cancelled'
  | 'wrong_amount'
  | 'wrong_customer'
  | 'duplicate_ref'
  | 'duplicate'
  | 'invalid_signature'
  | 'refund'
  | 'expired';

export function simulateTestPaymentEvent(params: {
  scenario: TestSimulationScenario;
  billingCycle?: unknown;
  couponCode?: unknown;
  paymentMethod?: unknown;
  merchantAccountId?: unknown;
  actorEmail?: string;
}): {
  ok: boolean;
  code: string;
  scenario: TestSimulationScenario;
  order: PratibhaPayOrderDto;
  result: ReturnType<typeof processIncomingPaymentEvent>;
  dashboard: OwnerPayDashboardData;
} {
  const db = getDb();
  const orderRes = createPratibhaPayOrder({
    subscriberId: `sub_test_${crypto.randomBytes(6).toString('hex')}`,
    customerEmail: 'test-learner@pratibha.local',
    customerName: 'TEST MODE Simulator',
    billingCycle: params.billingCycle ?? 'monthly',
    couponCode: params.couponCode,
    paymentMethod: params.paymentMethod ?? 'upi',
    merchantAccountId: params.merchantAccountId,
    forceMode: 'test',
  });
  if (!orderRes.ok) {
    throw new Error((orderRes as { ok: false; error: string }).error);
  }
  const order = orderRes.order;
  const eventId = `evt_test_${crypto.randomBytes(6).toString('hex')}`;
  const txRef = `TEST-UTR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  if (params.scenario === 'expired') {
    const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    db.prepare('UPDATE payment_orders SET expires_at = ? WHERE id = ?').run(pastIso, order.id);
  }

  let incomingStatus: PratibhaPayStatus = 'SUCCESS';
  let amountPaise = order.finalAmountPaise;
  if (params.scenario === 'failed') incomingStatus = 'FAILED';
  if (params.scenario === 'cancelled') incomingStatus = 'CANCELLED';
  if (params.scenario === 'wrong_amount') amountPaise = Math.max(100, order.finalAmountPaise - 5000);

  const buildPayload = (eId: string, status: PratibhaPayStatus, amt: number) =>
    JSON.stringify({
      eventId: eId,
      orderId: order.id,
      transactionReference: txRef,
      amountPaise: amt,
      currency: 'INR',
      status,
      mode: 'test',
    });

  let result: ReturnType<typeof processIncomingPaymentEvent>;

  if (params.scenario === 'duplicate_ref') {
    // Customer A completes a ₹299 payment with txRef, then Customer B's order tries reusing the exact same txRef
    const raw1 = buildPayload(eventId, 'SUCCESS', order.finalAmountPaise);
    processIncomingPaymentEvent({
      provider: 'google_pay_provider',
      rawBody: raw1,
      signatureHeader: computeTestWebhookSignature(raw1),
      mode: 'test',
      eventId,
      eventName: 'payment.success',
      orderId: order.id,
      transactionReference: txRef,
      amountPaise: order.finalAmountPaise,
      currency: 'INR',
      incomingStatus: 'SUCCESS',
      paymentMethod: order.paymentMethod,
      customerId: order.subscriberId,
    });
    const secondOrder = createPratibhaPayOrder({
      subscriberId: `sub_test_b_${crypto.randomBytes(5).toString('hex')}`,
      customerEmail: 'customer-b@pratibha.local',
      customerName: 'TEST Customer B',
      billingCycle: params.billingCycle ?? 'monthly',
      couponCode: params.couponCode,
      paymentMethod: params.paymentMethod ?? 'gpay_upi',
      merchantAccountId: params.merchantAccountId,
      forceMode: 'test',
    });
    if (!secondOrder.ok) {
      throw new Error((secondOrder as { ok: false; error: string }).error);
    }
    const evt2 = `evt_test_dupref_${crypto.randomBytes(5).toString('hex')}`;
    const raw2 = JSON.stringify({
      eventId: evt2,
      orderId: secondOrder.order.id,
      transactionReference: txRef,
      amountPaise: secondOrder.order.finalAmountPaise,
      currency: 'INR',
      status: 'SUCCESS',
      mode: 'test',
    });
    result = processIncomingPaymentEvent({
      provider: 'google_pay_provider',
      rawBody: raw2,
      signatureHeader: computeTestWebhookSignature(raw2),
      mode: 'test',
      eventId: evt2,
      eventName: 'payment.success',
      orderId: secondOrder.order.id,
      transactionReference: txRef,
      amountPaise: secondOrder.order.finalAmountPaise,
      currency: 'INR',
      incomingStatus: 'SUCCESS',
      paymentMethod: secondOrder.order.paymentMethod,
      customerId: secondOrder.order.subscriberId,
    });
  } else if (params.scenario === 'wrong_customer') {
    const raw = buildPayload(eventId, 'SUCCESS', order.finalAmountPaise);
    result = processIncomingPaymentEvent({
      provider: 'google_pay_provider',
      rawBody: raw,
      signatureHeader: computeTestWebhookSignature(raw),
      mode: 'test',
      eventId,
      eventName: 'payment.success',
      orderId: order.id,
      transactionReference: txRef,
      amountPaise: order.finalAmountPaise,
      currency: 'INR',
      incomingStatus: 'SUCCESS',
      paymentMethod: order.paymentMethod,
      customerId: 'sub_other_customer_mismatch',
    });
  } else if (params.scenario === 'duplicate') {
    const raw1 = buildPayload(eventId, 'SUCCESS', order.finalAmountPaise);
    const sig1 = computeTestWebhookSignature(raw1);
    processIncomingPaymentEvent({
      provider: 'razorpay',
      rawBody: raw1,
      signatureHeader: sig1,
      mode: 'test',
      eventId,
      eventName: 'payment.success',
      orderId: order.id,
      transactionReference: txRef,
      amountPaise: order.finalAmountPaise,
      currency: 'INR',
      incomingStatus: 'SUCCESS',
      paymentMethod: order.paymentMethod,
    });
    // Replay the exact same eventId
    result = processIncomingPaymentEvent({
      provider: 'razorpay',
      rawBody: raw1,
      signatureHeader: sig1,
      mode: 'test',
      eventId,
      eventName: 'payment.success',
      orderId: order.id,
      transactionReference: txRef,
      amountPaise: order.finalAmountPaise,
      currency: 'INR',
      incomingStatus: 'SUCCESS',
      paymentMethod: order.paymentMethod,
    });
  } else if (params.scenario === 'refund') {
    const raw1 = buildPayload(eventId, 'SUCCESS', order.finalAmountPaise);
    processIncomingPaymentEvent({
      provider: 'razorpay',
      rawBody: raw1,
      signatureHeader: computeTestWebhookSignature(raw1),
      mode: 'test',
      eventId,
      eventName: 'payment.success',
      orderId: order.id,
      transactionReference: txRef,
      amountPaise: order.finalAmountPaise,
      currency: 'INR',
      incomingStatus: 'SUCCESS',
      paymentMethod: order.paymentMethod,
    });
    const refEventId = `evt_test_ref_${crypto.randomBytes(5).toString('hex')}`;
    const rawRef = buildPayload(refEventId, 'REFUNDED', order.finalAmountPaise);
    result = processIncomingPaymentEvent({
      provider: 'razorpay',
      rawBody: rawRef,
      signatureHeader: computeTestWebhookSignature(rawRef),
      mode: 'test',
      eventId: refEventId,
      eventName: 'payment.refunded',
      orderId: order.id,
      transactionReference: `${txRef}-REF`,
      amountPaise: order.finalAmountPaise,
      currency: 'INR',
      incomingStatus: 'REFUNDED',
      paymentMethod: order.paymentMethod,
    });
  } else {
    const raw = buildPayload(eventId, incomingStatus, amountPaise);
    const sig =
      params.scenario === 'invalid_signature' ? 'deadbeef0000invalid' : computeTestWebhookSignature(raw);
    result = processIncomingPaymentEvent({
      provider: 'razorpay',
      rawBody: raw,
      signatureHeader: sig,
      mode: 'test',
      eventId,
      eventName: `payment.${incomingStatus.toLowerCase()}`,
      orderId: order.id,
      transactionReference: txRef,
      amountPaise,
      currency: 'INR',
      incomingStatus,
      paymentMethod: order.paymentMethod,
    });
  }

  recordOwnerAuditLog({
    actorEmail: params.actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_TEST_SIMULATION',
    targetType: 'payment_order',
    targetId: order.id,
    detailsSummary: `TEST MODE simulation "${params.scenario}" → ${result.code} (live PRO activated: ${result.proActivated}).`,
  });

  const updatedRow = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? LIMIT 1')
    .get(order.id) as Record<string, unknown>;
  const nameMap = new Map(listMerchantAccounts().map((a) => [a.id, a.displayName]));

  return {
    ok: true,
    code: result.code,
    scenario: params.scenario,
    order: mapOrderRow(updatedRow, nameMap),
    result,
    dashboard: getOwnerPayDashboardSnapshot({}),
  };
}

export function reconcilePratibhaPayOrders(actorEmail?: string): {
  expiredCount: number;
  reconciledAt: string;
  dashboard: OwnerPayDashboardData;
} {
  const db = getDb();
  const now = new Date().toISOString();
  const openOrders = db
    .prepare(
      "SELECT id, expires_at FROM payment_orders WHERE verification_status IN ('PENDING', 'PROCESSING')",
    )
    .all() as Array<{ id: string; expires_at: string | null }>;

  let expiredCount = 0;
  for (const row of openOrders) {
    if (isOrderExpired(row.expires_at)) {
      db.prepare(`
        UPDATE payment_orders
        SET verification_status = 'EXPIRED', status = 'expired',
            verification_result = 'Order expired without verified incoming payment.',
            updated_at = ?
        WHERE id = ?
      `).run(now, row.id);
      expiredCount += 1;
    }
  }

  db.prepare(`
    UPDATE merchant_accounts
    SET last_reconciled_at = ?, updated_at = ?
    WHERE connection_status != 'DISCONNECTED'
  `).run(now, now);

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_RECONCILED',
    targetType: 'payment_orders',
    targetId: 'batch',
    detailsSummary: `Reconciled ${openOrders.length} open orders; marked ${expiredCount} expired.`,
  });

  return {
    expiredCount,
    reconciledAt: now,
    dashboard: getOwnerPayDashboardSnapshot({}),
  };
}

export function markTransactionRefundedAsOwner(
  transactionId: string,
  actorEmail?: string,
):
  | { ok: true; dashboard: OwnerPayDashboardData }
  | { ok: false; code: string; error: string; status: number } {
  const db = getDb();
  const tx = db
    .prepare('SELECT * FROM pratibha_pay_transactions WHERE id = ? LIMIT 1')
    .get(transactionId) as Record<string, unknown> | undefined;
  if (!tx) {
    return { ok: false, code: 'TX_NOT_FOUND', error: 'Transaction not found.', status: 404 };
  }
  if (tx.status !== 'SUCCESS') {
    return {
      ok: false,
      code: 'CANNOT_REFUND',
      error: `Only SUCCESS transactions can be refunded (current status: ${String(tx.status)}).`,
      status: 400,
    };
  }

  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE pratibha_pay_transactions
      SET status = 'REFUNDED', verification_result = 'Marked REFUNDED by owner.', updated_at = ?
      WHERE id = ?
    `).run(now, transactionId);
    db.prepare(`
      UPDATE payment_orders
      SET verification_status = 'REFUNDED', status = 'refunded', refunded_at = ?,
          verification_result = 'Marked REFUNDED by owner.', updated_at = ?
      WHERE id = ?
    `).run(now, now, String(tx.order_id));

    if (tx.mode === 'live' && typeof tx.subscriber_id === 'string') {
      const sub = loadSubscriberById(tx.subscriber_id);
      if (sub) {
        saveSubscriberRecord(
          withDerivedFields({
            ...sub,
            plan: 'free',
            status: 'expired',
            isLiveSubscription: false,
            nextBillingAt: null,
            currentPeriodEnd: new Date(Date.now() - 1000).toISOString(),
            lastError: 'Refund processed by owner — Pro access revoked.',
            updatedAt: now,
          }),
        );
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  recordOwnerAuditLog({
    actorEmail: actorEmail || getConfiguredOwnerEmail(),
    actionType: 'PAY_TRANSACTION_REFUNDED',
    targetType: 'payment_transaction',
    targetId: transactionId,
    detailsSummary: `Refunded transaction ${transactionId} (order ${String(tx.order_id)}).`,
  });

  return { ok: true, dashboard: getOwnerPayDashboardSnapshot({}) };
}

export async function fetchAuthorizedBankOrPspTransaction(params: {
  orderId: string;
  merchantTransactionId: string;
  submittedUtr: string;
  merchantAccountUpiId: string | null;
}): Promise<{ apiAvailable: boolean; source: string; record: ProviderTransactionRecord | null; reason?: string }> {
  const gpay = getDirectGooglePayConfig();
  if (isDirectGooglePayVerificationReady()) {
    try {
      const payload = buildGooglePayTransactionLookupPayload({
        googleMerchantId: gpay.merchantId,
        merchantTransactionId: params.merchantTransactionId,
      });
      const resp = await fetch(GOOGLE_PAY_OMNICHANNEL_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gpay.accessToken}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      if (resp.status === 404) {
        return {
          apiAvailable: true,
          source: 'google_pay_omnichannel',
          record: {
            found: false,
            amountPaise: 0,
            currency: 'INR',
            status: 'UNKNOWN',
            actualUtr: null,
            merchantAccount: null,
            merchantTransactionId: null,
            rawStatus: 'NOT_FOUND',
          },
        };
      }
      if (!resp.ok) {
        return {
          apiAvailable: false,
          source: 'google_pay_omnichannel',
          record: null,
          reason: `Google Pay Omnichannel API returned HTTP ${resp.status}.`,
        };
      }
      const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
      const rawStatus = String(body?.transactionStatus || body?.status || '').toUpperCase();
      let status: ProviderTransactionStatus = 'UNKNOWN';
      if (rawStatus === 'SUCCESS') status = 'SUCCESS';
      else if (rawStatus === 'IN_PROGRESS' || rawStatus === 'PENDING') status = 'PENDING';
      else if (rawStatus === 'FAILURE' || rawStatus === 'DECLINED' || rawStatus === 'FAILED') status = 'FAILED';
      else if (rawStatus === 'REVERSED' || rawStatus === 'CHARGEBACK') status = 'REVERSED';
      else if (rawStatus === 'REFUNDED') status = 'REFUNDED';

      const amtNode = body?.amount as Record<string, unknown> | undefined;
      const amtInr = Number(amtNode?.value ?? body?.amountInr ?? 0);
      const amountPaise = Number.isFinite(Number(body?.amountPaise))
        ? Number(body?.amountPaise)
        : Math.round(amtInr * 100);
      const actualUtr = String(
        body?.utr || body?.rrn || body?.bankReferenceId || body?.upiTransactionId || '',
      ).trim() || null;

      return {
        apiAvailable: true,
        source: 'google_pay_omnichannel',
        record: {
          found: true,
          amountPaise,
          currency: String(amtNode?.currencyCode || body?.currency || 'INR'),
          status,
          actualUtr,
          merchantAccount: String(body?.merchantVpa || gpay.merchantUpiId || '').trim() || null,
          merchantTransactionId: String(body?.merchantTransactionId || params.merchantTransactionId).trim() || null,
          rawStatus,
        },
      };
    } catch (err) {
      return {
        apiAvailable: false,
        source: 'google_pay_omnichannel',
        record: null,
        reason: err instanceof Error ? err.message : 'Google Pay API unreachable.',
      };
    }
  }

  // Optional authorised bank or PSP verification API (HTTPS only, SSRF-guarded)
  const bankUrl = (process.env.BANK_VERIFICATION_API_URL || '').trim();
  const bankKey = (process.env.BANK_VERIFICATION_API_KEY || '').trim();
  const pspUrl = (process.env.PSP_VERIFICATION_API_URL || '').trim();
  const pspKey = (process.env.PSP_VERIFICATION_API_KEY || '').trim();

  const endpoint =
    bankUrl && bankKey && isAllowedExternalHttpsUrl(bankUrl)
      ? { url: bankUrl, key: bankKey, source: 'bank_api' }
      : pspUrl && pspKey && isAllowedExternalHttpsUrl(pspUrl)
        ? { url: pspUrl, key: pspKey, source: 'psp_api' }
        : null;

  if (!endpoint) {
    return {
      apiAvailable: false,
      source: 'manual_review_only',
      record: null,
      reason:
        'No authorised Google Pay Omnichannel, bank, or PSP transaction verification API credentials are configured on the server.',
    };
  }

  try {
    const resp = await fetch(endpoint.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${endpoint.key}`,
      },
      body: JSON.stringify({
        orderId: params.orderId,
        merchantTransactionId: params.merchantTransactionId,
        utr: params.submittedUtr,
        merchantAccount: params.merchantAccountUpiId,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (resp.status === 404) {
      return {
        apiAvailable: true,
        source: endpoint.source,
        record: {
          found: false,
          amountPaise: 0,
          currency: 'INR',
          status: 'UNKNOWN',
          actualUtr: null,
          merchantAccount: null,
          merchantTransactionId: null,
          rawStatus: 'NOT_FOUND',
        },
      };
    }
    if (!resp.ok) {
      return {
        apiAvailable: false,
        source: endpoint.source,
        record: null,
        reason: `Authorised verification API returned HTTP ${resp.status}.`,
      };
    }
    const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || body.found === false) {
      return {
        apiAvailable: true,
        source: endpoint.source,
        record: {
          found: false,
          amountPaise: 0,
          currency: 'INR',
          status: 'UNKNOWN',
          actualUtr: null,
          merchantAccount: null,
          merchantTransactionId: null,
          rawStatus: 'NOT_FOUND',
        },
      };
    }
    const rawStatus = String(body.status || '').toUpperCase();
    let status: ProviderTransactionStatus = 'UNKNOWN';
    if (rawStatus === 'SUCCESS' || rawStatus === 'CAPTURED' || rawStatus === 'COMPLETED') status = 'SUCCESS';
    else if (rawStatus === 'PENDING' || rawStatus === 'IN_PROGRESS' || rawStatus === 'PROCESSING') status = 'PENDING';
    else if (rawStatus === 'FAILED' || rawStatus === 'FAILURE' || rawStatus === 'DECLINED') status = 'FAILED';
    else if (rawStatus === 'REVERSED' || rawStatus === 'CHARGEBACK') status = 'REVERSED';
    else if (rawStatus === 'REFUNDED') status = 'REFUNDED';

    const amountPaise = Number.isFinite(Number(body.amountPaise))
      ? Number(body.amountPaise)
      : Math.round(Number(body.amountInr ?? 0) * 100);

    return {
      apiAvailable: true,
      source: endpoint.source,
      record: {
        found: true,
        amountPaise,
        currency: String(body.currency || 'INR'),
        status,
        actualUtr: String(body.actualUtr || body.utr || body.rrn || '').trim() || null,
        merchantAccount: String(body.merchantAccount || body.merchantUpiId || '').trim() || null,
        merchantTransactionId:
          String(body.merchantTransactionId || body.orderRef || '').trim() || null,
        rawStatus,
      },
    };
  } catch (err) {
    return {
      apiAvailable: false,
      source: endpoint.source,
      record: null,
      reason: err instanceof Error ? err.message : 'Authorised verification API unreachable.',
    };
  }
}

export async function submitOrderUtrForTwoStepVerification(params: {
  orderId: string;
  subscriberId: string;
  utr: unknown;
  payerDisplayName?: unknown;
  forceMode?: PratibhaPayMode;
  /** Internal test hook only — never exposed via HTTP routes */
  providerLookupOverride?: (ctx: {
    orderId: string;
    merchantTransactionId: string;
    submittedUtr: string;
    merchantAccountUpiId: string | null;
  }) => Promise<{ apiAvailable: boolean; source: string; record: ProviderTransactionRecord | null; reason?: string }>;
}): Promise<
  | {
      ok: true;
      order: PratibhaPayOrderDto;
      transactionId: string;
      status: PratibhaPayStatus;
      code: string;
      check1AmountPassed: boolean;
      check2UtrPassed: boolean;
      proActivated: boolean;
      proRevoked: boolean;
      customerMessage: string;
      verificationResult: string;
      source: string;
    }
  | { ok: false; code: string; error: string; status: number }
> {
  const utrCheck = normalizeSubmittedUtr(params.utr);
  if (!utrCheck.ok) {
    const fail = utrCheck as { ok: false; code: string; error: string };
    return { ok: false, code: fail.code, error: fail.error, status: 400 };
  }
  const cleanUtr = utrCheck.utr;
  const db = getDb();

  const orderRow = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? AND subscriber_id = ? LIMIT 1')
    .get(params.orderId, params.subscriberId) as Record<string, unknown> | undefined;

  if (!orderRow) {
    return {
      ok: false,
      code: 'ORDER_NOT_FOUND',
      error: 'Payment order not found for this customer session.',
      status: 404,
    };
  }

  const orderId = String(orderRow.id);
  const currentStatus = (typeof orderRow.verification_status === 'string' &&
  (PRATIBHA_PAY_STATUSES as readonly string[]).includes(orderRow.verification_status)
    ? orderRow.verification_status
    : 'PENDING') as PratibhaPayStatus;

  if (currentStatus === 'VERIFIED' || currentStatus === 'SUCCESS') {
    return {
      ok: false,
      code: 'ORDER_ALREADY_VERIFIED',
      error: 'This payment order is already verified.',
      status: 409,
    };
  }

  const mtxId =
    typeof orderRow.provider_order_id === 'string' && orderRow.provider_order_id
      ? orderRow.provider_order_id
      : orderId;
  const orderMerchantId =
    typeof orderRow.merchant_account_id === 'string' ? orderRow.merchant_account_id : null;
  const merchantRow = orderMerchantId
    ? (db
        .prepare('SELECT merchant_upi_id FROM merchant_accounts WHERE id = ? LIMIT 1')
        .get(orderMerchantId) as { merchant_upi_id: string | null } | undefined)
    : undefined;
  const expectedMerchantAccount =
    merchantRow?.merchant_upi_id || getDirectGooglePayConfig().merchantUpiId || getMerchantUpiId() || null;

  // Duplicate UTR check across orders & transactions (excluding this exact order)
  const dupOrder = db
    .prepare(
      `SELECT id FROM payment_orders
       WHERE id != ?
         AND (UPPER(submitted_utr) = ? OR UPPER(actual_verified_utr) = ? OR UPPER(transaction_reference) = ?)
         AND verification_status IN ('VERIFIED', 'SUCCESS', 'VERIFICATION_PENDING', 'UNDER_REVIEW', 'PAYMENT_PENDING', 'PENDING', 'PROCESSING')
       LIMIT 1`,
    )
    .get(orderId, cleanUtr, cleanUtr, cleanUtr) as { id?: string } | undefined;
  const dupTx = db
    .prepare(
      `SELECT id FROM pratibha_pay_transactions
       WHERE order_id != ?
         AND (UPPER(submitted_utr) = ? OR UPPER(actual_verified_utr) = ? OR UPPER(transaction_reference) = ?)
         AND status IN ('VERIFIED', 'SUCCESS', 'VERIFICATION_PENDING', 'UNDER_REVIEW', 'PAYMENT_PENDING', 'PENDING', 'PROCESSING')
       LIMIT 1`,
    )
    .get(orderId, cleanUtr, cleanUtr, cleanUtr) as { id?: string } | undefined;

  const isDuplicateUtr = Boolean(dupOrder || dupTx);
  const safePayerDisplayName = sanitizeOptionalDisplayName(params.payerDisplayName);
  const now = new Date().toISOString();

  // Immediately persist VERIFICATION_PENDING without activating PRO
  if (!isDuplicateUtr) {
    db.prepare(`
      UPDATE payment_orders
      SET submitted_utr = ?,
          transaction_reference = ?,
          payer_display_name = COALESCE(?, payer_display_name),
          verification_status = 'VERIFICATION_PENDING',
          status = 'verification_pending',
          verification_result = 'Pending Manual Verification — awaiting bank/provider check.',
          updated_at = ?
      WHERE id = ?
    `).run(cleanUtr, cleanUtr, safePayerDisplayName, now, orderId);

    recordPaymentActivityLog({
      orderId,
      eventType: 'UTR_SUBMITTED',
      actor: String(orderRow.customer_email || params.subscriberId),
      previousStatus: currentStatus,
      newStatus: 'VERIFICATION_PENDING',
      details: `Customer submitted UTR ${cleanUtr} for order ${orderId}. PRO remains locked pending two-step verification.`,
    });
  }

  // Step 2: Query real authorised bank/PSP/Google Pay verification API (never fakes success)
  const lookup = params.providerLookupOverride
    ? await params.providerLookupOverride({
        orderId,
        merchantTransactionId: mtxId,
        submittedUtr: cleanUtr,
        merchantAccountUpiId: expectedMerchantAccount,
      })
    : await fetchAuthorizedBankOrPspTransaction({
        orderId,
        merchantTransactionId: mtxId,
        submittedUtr: cleanUtr,
        merchantAccountUpiId: expectedMerchantAccount,
      });

  const verification = evaluateTwoStepUtrVerification({
    orderExists: true,
    currentOrderStatus: isDuplicateUtr ? currentStatus : 'VERIFICATION_PENDING',
    expectedAmountPaise: Number(orderRow.final_amount_paise ?? 0),
    expectedCurrency: String(orderRow.currency || 'INR'),
    expectedMerchantAccount,
    expectedOrderRef: mtxId,
    submittedUtr: cleanUtr,
    isDuplicateUtr,
    apiAvailable: lookup.apiAvailable,
    providerRecord: lookup.record,
  });

  const txId = `ptx_${crypto.randomBytes(8).toString('hex')}`;
  const orderMode: PratibhaPayMode =
    params.forceMode === 'live'
      ? 'live'
      : params.forceMode === 'test'
        ? 'test'
        : orderRow.mode === 'live'
          ? 'live'
          : 'test';
  const orderBillingCycle = normalizeBillingCycle(orderRow.billing_cycle);
  const doneAt = new Date().toISOString();
  let proActivated = false;
  let proRevoked = false;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO pratibha_pay_transactions (
        id, order_id, provider_event_id, transaction_reference, merchant_account_id,
        subscriber_id, user_id, customer_email, customer_name, billing_cycle,
        expected_amount_paise, received_amount_paise, currency, payment_method,
        mode, status, verification_result, signature_valid, coupon_code,
        reconciled_at, created_at, updated_at,
        submitted_utr, actual_verified_utr, verification_check1_passed,
        verification_check2_passed, reviewed_by, reviewed_at, review_note, source, payer_display_name
      ) VALUES (
        ?, ?, NULL, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        NULL, ?, ?,
        ?, ?, ?, ?, NULL, NULL, NULL, ?, ?
      )
    `).run(
      txId,
      orderId,
      verification.actualVerifiedUtr || cleanUtr,
      orderMerchantId,
      String(orderRow.subscriber_id),
      typeof orderRow.user_id === 'string' ? orderRow.user_id : null,
      typeof orderRow.customer_email === 'string' ? orderRow.customer_email : null,
      typeof orderRow.customer_name === 'string' ? orderRow.customer_name : null,
      orderBillingCycle,
      Number(orderRow.final_amount_paise ?? 0),
      verification.receivedAmountPaise,
      String(orderRow.currency || 'INR'),
      typeof orderRow.payment_method === 'string' ? orderRow.payment_method : 'gpay_upi',
      orderMode,
      verification.finalStatus,
      verification.verificationResult,
      lookup.apiAvailable ? 1 : 0,
      typeof orderRow.coupon_code === 'string' ? orderRow.coupon_code : null,
      doneAt,
      doneAt,
      cleanUtr,
      verification.actualVerifiedUtr,
      verification.check1AmountPassed ? 1 : 0,
      verification.check2UtrPassed ? 1 : 0,
      lookup.source,
      safePayerDisplayName,
    );

    db.prepare(`
      UPDATE payment_orders
      SET verification_status = ?,
          status = ?,
          verification_result = ?,
          submitted_utr = COALESCE(submitted_utr, ?),
          payer_display_name = COALESCE(?, payer_display_name),
          actual_verified_utr = ?,
          received_amount_paise = ?,
          verification_check1_passed = ?,
          verification_check2_passed = ?,
          transaction_reference = COALESCE(?, transaction_reference),
          provider_payment_id = COALESCE(?, provider_payment_id),
          verified_at = CASE WHEN ? = 'VERIFIED' THEN ? ELSE verified_at END,
          reversed_at = CASE WHEN ? = 'REFUNDED' THEN ? ELSE reversed_at END,
          updated_at = ?
      WHERE id = ?
    `).run(
      verification.finalStatus,
      verification.finalStatus.toLowerCase(),
      verification.verificationResult,
      cleanUtr,
      safePayerDisplayName,
      verification.actualVerifiedUtr,
      verification.receivedAmountPaise,
      verification.check1AmountPassed ? 1 : 0,
      verification.check2UtrPassed ? 1 : 0,
      verification.actualVerifiedUtr || cleanUtr,
      verification.actualVerifiedUtr || null,
      verification.finalStatus,
      doneAt,
      verification.finalStatus,
      doneAt,
      doneAt,
      orderId,
    );

    if (
      verification.shouldActivatePro &&
      verification.check1AmountPassed &&
      verification.check2UtrPassed &&
      orderMode === 'live'
    ) {
      const subscriberId = String(orderRow.subscriber_id);
      const currentSub = withDerivedFields(
        loadSubscriberById(subscriberId) ?? createDefaultSubscriber(subscriberId),
      );
      const nextPeriodEnd = addBillingCycleDurationIso(orderBillingCycle, currentSub.currentPeriodEnd);
      const finalInr = Number(orderRow.final_amount_paise ?? 0) / 100;
      const origInr = Number(orderRow.original_amount_paise ?? 0) / 100;
      const discInr = Number(orderRow.discount_amount_paise ?? 0) / 100;
      const discPct = Number(orderRow.discount_percent ?? 0);
      const couponCode =
        typeof orderRow.coupon_code === 'string' && orderRow.coupon_code ? orderRow.coupon_code : null;
      const payRef = verification.actualVerifiedUtr || cleanUtr;

      const withHist = addPaymentHistoryEntry(currentSub, {
        providerPaymentId: payRef,
        providerSubscriptionId: orderId,
        amountInr: finalInr,
        status: 'captured',
        mode: 'live',
        description: `PRATIBHA Payment Gateway two-step verified ${orderBillingCycle === 'annual' ? 'Annual (365d)' : 'Monthly (30d)'} · UTR ${payRef}`,
        recordedAt: doneAt,
        billingCycle: orderBillingCycle,
        originalAmountInr: origInr,
        couponCode,
        discountPercent: discPct,
        discountAmountInr: discInr,
      });

      if (couponCode) {
        recordCouponRedemption({
          couponCode,
          subscriberId,
          userId: typeof orderRow.user_id === 'string' ? orderRow.user_id : null,
          billingCycle: orderBillingCycle,
          originalAmountInr: origInr,
          discountPercent: discPct,
          discountAmountInr: discInr,
          finalAmountInr: finalInr,
          paymentReference: payRef,
          paymentProvider: 'upi',
          redeemedAt: doneAt,
        });
      }

      saveSubscriberRecord(
        withDerivedFields({
          ...withHist,
          plan: 'pro',
          status: 'active',
          mode: 'live',
          isLiveSubscription: true,
          billingCycle: orderBillingCycle,
          lastCouponCode: couponCode ?? withHist.lastCouponCode ?? null,
          provider: 'upi',
          providerSubscriptionId: orderId,
          nextBillingAt: nextPeriodEnd,
          currentPeriodStart:
            currentSub.hasProAccess && currentSub.currentPeriodStart
              ? currentSub.currentPeriodStart
              : doneAt,
          currentPeriodEnd: nextPeriodEnd,
          cancelAtCycleEnd: false,
          lastError: null,
          updatedAt: doneAt,
        }),
      );
      proActivated = true;
    }

    if (verification.shouldRevokePro && orderMode === 'live') {
      const subscriberId = String(orderRow.subscriber_id);
      const currentSub = loadSubscriberById(subscriberId);
      if (currentSub) {
        saveSubscriberRecord(
          withDerivedFields({
            ...currentSub,
            plan: 'free',
            status: 'expired',
            isLiveSubscription: false,
            nextBillingAt: null,
            currentPeriodEnd: new Date(Date.now() - 1000).toISOString(),
            cancelAtCycleEnd: false,
            lastError: 'Payment reversed or refunded — PRATIBHA PRO access suspended.',
            updatedAt: doneAt,
          }),
        );
        proRevoked = true;
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  recordPaymentActivityLog({
    orderId,
    transactionId: txId,
    eventType: `TWO_STEP_${verification.code}`,
    actor: lookup.source,
    previousStatus: isDuplicateUtr ? currentStatus : 'VERIFICATION_PENDING',
    newStatus: verification.finalStatus,
    details: `${verification.verificationResult}${proActivated ? ' PRO activated.' : ''}${proRevoked ? ' PRO revoked/suspended.' : ''}`,
    metadata: {
      submittedUtr: cleanUtr,
      actualVerifiedUtr: verification.actualVerifiedUtr,
      check1AmountPassed: verification.check1AmountPassed,
      check2UtrPassed: verification.check2UtrPassed,
      receivedAmountPaise: verification.receivedAmountPaise,
      proActivated,
      proRevoked,
    },
  });

  if (proActivated) {
    emitSubscriptionEventNotification({
      subscriberId: String(orderRow.subscriber_id),
      userId: typeof orderRow.user_id === 'string' ? orderRow.user_id : null,
      event: 'activated',
      billingCycle: orderBillingCycle,
      amountInr: Number(orderRow.final_amount_paise ?? 0) / 100,
      referenceId: orderId,
    }).catch(() => undefined);
  }

  const updatedRow = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? LIMIT 1')
    .get(orderId) as Record<string, unknown>;
  const nameMap = new Map(listMerchantAccounts().map((a) => [a.id, a.displayName]));

  return {
    ok: true,
    order: mapOrderRow(updatedRow, nameMap),
    transactionId: txId,
    status: verification.finalStatus,
    code: verification.code,
    check1AmountPassed: verification.check1AmountPassed,
    check2UtrPassed: verification.check2UtrPassed,
    proActivated,
    proRevoked,
    customerMessage: verification.customerMessage,
    verificationResult: verification.verificationResult,
    source: lookup.source,
  };
}

export function manualReviewPaymentTransactionAsOwner(params: {
  transactionId: string;
  decision: 'approve' | 'reject' | 'reverse';
  bankRecordChecked: boolean;
  actualVerifiedUtr?: string;
  receivedAmountInr?: number;
  reviewNote?: string;
  actorEmail: string;
}):
  | { ok: true; proActivated: boolean; proRevoked: boolean; dashboard: OwnerPayDashboardData }
  | { ok: false; code: string; error: string; status: number } {
  const db = getDb();
  const tx = db
    .prepare('SELECT * FROM pratibha_pay_transactions WHERE id = ? LIMIT 1')
    .get(params.transactionId) as Record<string, unknown> | undefined;
  if (!tx) {
    return { ok: false, code: 'TX_NOT_FOUND', error: 'Transaction record not found.', status: 404 };
  }

  const orderId = String(tx.order_id);
  const orderRow = db
    .prepare('SELECT * FROM payment_orders WHERE id = ? LIMIT 1')
    .get(orderId) as Record<string, unknown> | undefined;
  const previousStatus = String(tx.status || 'UNDER_REVIEW');
  const note = (params.reviewNote || '').trim().slice(0, 300);
  const now = new Date().toISOString();

  if (params.decision === 'approve') {
    if (!params.bankRecordChecked) {
      return {
        ok: false,
        code: 'BANK_RECORD_CHECK_REQUIRED',
        error: 'Confirm that you checked the actual merchant bank/PSP transaction record before approving.',
        status: 400,
      };
    }
    if (previousStatus === 'VERIFIED' || previousStatus === 'SUCCESS') {
      return { ok: false, code: 'ALREADY_VERIFIED', error: 'Transaction is already verified.', status: 409 };
    }
    const utrRes = normalizeSubmittedUtr(params.actualVerifiedUtr || tx.actual_verified_utr || tx.submitted_utr || tx.transaction_reference);
    if (!utrRes.ok) {
      return { ok: false, code: 'VALID_UTR_REQUIRED', error: 'Enter the verified UTR/RRN from the merchant bank/PSP record.', status: 400 };
    }
    const verifiedUtr = utrRes.utr;
    const expectedPaise = Number(tx.expected_amount_paise ?? 0);
    const recPaise =
      typeof params.receivedAmountInr === 'number' && Number.isFinite(params.receivedAmountInr)
        ? Math.round(params.receivedAmountInr * 100)
        : Number(tx.received_amount_paise ?? 0);
    if (recPaise !== expectedPaise) {
      return {
        ok: false,
        code: 'AMOUNT_MISMATCH',
        error: `Verified bank amount (₹${(recPaise / 100).toFixed(2)}) must exactly match expected order amount (₹${(expectedPaise / 100).toFixed(2)}).`,
        status: 400,
      };
    }
    const dupTx = db
      .prepare(
        `SELECT id FROM pratibha_pay_transactions
         WHERE order_id != ?
           AND (UPPER(actual_verified_utr) = ? OR UPPER(transaction_reference) = ?)
           AND status IN ('VERIFIED', 'SUCCESS')
         LIMIT 1`,
      )
      .get(orderId, verifiedUtr, verifiedUtr) as { id?: string } | undefined;
    if (dupTx) {
      return {
        ok: false,
        code: 'DUPLICATE_UTR',
        error: `UTR ${verifiedUtr} has already been verified for another order.`,
        status: 409,
      };
    }

    let proActivated = false;
    const resultText = `Manually VERIFIED by ${params.actorEmail} after checking actual merchant bank/PSP record (UTR ${verifiedUtr}, ₹${(recPaise / 100).toFixed(2)}).${note ? ` Note: ${note}` : ''}`;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`
        UPDATE pratibha_pay_transactions
        SET status = 'VERIFIED',
            actual_verified_utr = ?,
            transaction_reference = ?,
            received_amount_paise = ?,
            verification_check1_passed = 1,
            verification_check2_passed = 1,
            verification_result = ?,
            reviewed_by = ?,
            reviewed_at = ?,
            review_note = ?,
            updated_at = ?
        WHERE id = ?
      `).run(verifiedUtr, verifiedUtr, recPaise, resultText, params.actorEmail, now, note || null, now, params.transactionId);

      if (orderRow) {
        db.prepare(`
          UPDATE payment_orders
          SET verification_status = 'VERIFIED',
              status = 'verified',
              actual_verified_utr = ?,
              transaction_reference = ?,
              received_amount_paise = ?,
              verification_check1_passed = 1,
              verification_check2_passed = 1,
              verification_result = ?,
              reviewed_by = ?,
              reviewed_at = ?,
              review_note = ?,
              verified_at = ?,
              updated_at = ?
          WHERE id = ?
        `).run(verifiedUtr, verifiedUtr, recPaise, resultText, params.actorEmail, now, note || null, now, now, orderId);
      }

      if (tx.mode === 'live' && typeof tx.subscriber_id === 'string' && tx.subscriber_id !== 'unmatched') {
        const sub = withDerivedFields(loadSubscriberById(tx.subscriber_id) ?? createDefaultSubscriber(tx.subscriber_id));
        const billingCycle = normalizeBillingCycle(tx.billing_cycle);
        const nextPeriodEnd = addBillingCycleDurationIso(billingCycle, sub.currentPeriodEnd);
        const finalInr = recPaise / 100;
        const withHist = addPaymentHistoryEntry(sub, {
          providerPaymentId: verifiedUtr,
          providerSubscriptionId: orderId,
          amountInr: finalInr,
          status: 'captured',
          mode: 'live',
          description: `Owner bank-verified ${billingCycle === 'annual' ? 'Annual' : 'Monthly'} PRO · UTR ${verifiedUtr}`,
          recordedAt: now,
          billingCycle,
          originalAmountInr: orderRow ? Number(orderRow.original_amount_paise ?? recPaise) / 100 : finalInr,
          couponCode: typeof tx.coupon_code === 'string' ? tx.coupon_code : null,
          discountPercent: orderRow ? Number(orderRow.discount_percent ?? 0) : 0,
          discountAmountInr: orderRow ? Number(orderRow.discount_amount_paise ?? 0) / 100 : 0,
        });
        saveSubscriberRecord(
          withDerivedFields({
            ...withHist,
            plan: 'pro',
            status: 'active',
            mode: 'live',
            isLiveSubscription: true,
            billingCycle,
            provider: 'upi',
            providerSubscriptionId: orderId,
            nextBillingAt: nextPeriodEnd,
            currentPeriodStart: sub.hasProAccess && sub.currentPeriodStart ? sub.currentPeriodStart : now,
            currentPeriodEnd: nextPeriodEnd,
            cancelAtCycleEnd: false,
            lastError: null,
            updatedAt: now,
          }),
        );
        proActivated = true;
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    recordPaymentActivityLog({
      orderId,
      transactionId: params.transactionId,
      eventType: 'OWNER_MANUAL_APPROVE',
      actor: params.actorEmail,
      previousStatus,
      newStatus: 'VERIFIED',
      details: resultText,
    });
    recordOwnerAuditLog({
      actorEmail: params.actorEmail,
      actionType: 'PAY_MANUAL_APPROVE',
      targetType: 'payment_transaction',
      targetId: params.transactionId,
      detailsSummary: resultText,
    });
    return { ok: true, proActivated, proRevoked: false, dashboard: getOwnerPayDashboardSnapshot({}) };
  }

  const nextStatus: PratibhaPayStatus = params.decision === 'reverse' ? 'REFUNDED' : 'REJECTED';
  const resultText =
    params.decision === 'reverse'
      ? `Marked REVERSED/REFUNDED by ${params.actorEmail}. Access suspended/revoked if active.${note ? ` Note: ${note}` : ''}`
      : `Manually REJECTED by ${params.actorEmail}.${note ? ` Reason: ${note}` : ''}`;

  let proRevoked = false;
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE pratibha_pay_transactions
      SET status = ?, verification_result = ?, reviewed_by = ?, reviewed_at = ?, review_note = ?, updated_at = ?
      WHERE id = ?
    `).run(nextStatus, resultText, params.actorEmail, now, note || null, now, params.transactionId);

    if (orderRow) {
      db.prepare(`
        UPDATE payment_orders
        SET verification_status = ?, status = ?, verification_result = ?,
            reviewed_by = ?, reviewed_at = ?, review_note = ?,
            refunded_at = CASE WHEN ? = 'REFUNDED' THEN ? ELSE refunded_at END,
            reversed_at = CASE WHEN ? = 'REFUNDED' THEN ? ELSE reversed_at END,
            updated_at = ?
        WHERE id = ?
      `).run(
        nextStatus,
        nextStatus.toLowerCase(),
        resultText,
        params.actorEmail,
        now,
        note || null,
        nextStatus,
        now,
        nextStatus,
        now,
        now,
        orderId,
      );
    }

    if (
      params.decision === 'reverse' &&
      tx.mode === 'live' &&
      typeof tx.subscriber_id === 'string' &&
      tx.subscriber_id !== 'unmatched'
    ) {
      const sub = loadSubscriberById(tx.subscriber_id);
      if (sub) {
        saveSubscriberRecord(
          withDerivedFields({
            ...sub,
            plan: 'free',
            status: 'expired',
            isLiveSubscription: false,
            nextBillingAt: null,
            currentPeriodEnd: new Date(Date.now() - 1000).toISOString(),
            cancelAtCycleEnd: false,
            lastError: 'Payment reversed/refunded by owner — PRO access suspended.',
            updatedAt: now,
          }),
        );
        proRevoked = true;
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  recordPaymentActivityLog({
    orderId,
    transactionId: params.transactionId,
    eventType: params.decision === 'reverse' ? 'OWNER_MANUAL_REVERSED' : 'OWNER_MANUAL_REJECT',
    actor: params.actorEmail,
    previousStatus,
    newStatus: nextStatus,
    details: resultText,
  });
  recordOwnerAuditLog({
    actorEmail: params.actorEmail,
    actionType: params.decision === 'reverse' ? 'PAY_MANUAL_REVERSED' : 'PAY_MANUAL_REJECT',
    targetType: 'payment_transaction',
    targetId: params.transactionId,
    detailsSummary: resultText,
  });

  return { ok: true, proActivated: false, proRevoked, dashboard: getOwnerPayDashboardSnapshot({}) };
}

export function getOwnerPayDashboardSnapshot(filters: {
  search?: string;
  status?: string;
  mode?: string;
  range?: string;
  method?: string;
  plan?: string;
  from?: string;
  to?: string;
}): OwnerPayDashboardData {
  const db = getDb();
  const accounts = listMerchantAccounts();
  const nameMap = new Map(accounts.map((a) => [a.id, a.displayName]));
  const recipientMap = new Map(accounts.map((a) => [a.id, a.merchantUpiId]));
  const fallbackUpi = getDirectGooglePayConfig().merchantUpiId || getMerchantUpiId();

  const allTxRows = db
    .prepare('SELECT * FROM pratibha_pay_transactions ORDER BY created_at DESC LIMIT 500')
    .all() as Array<Record<string, unknown>>;

  const mappedTx: PratibhaPayTransactionDto[] = allTxRows.map((r) => {
    const mid = typeof r.merchant_account_id === 'string' ? r.merchant_account_id : null;
    const expPaise = Number(r.expected_amount_paise ?? 0);
    const recPaise = Number(r.received_amount_paise ?? 0);
    return {
      id: String(r.id),
      orderId: String(r.order_id),
      providerEventId: typeof r.provider_event_id === 'string' ? r.provider_event_id : null,
      transactionReference:
        typeof r.transaction_reference === 'string' ? r.transaction_reference : null,
      submittedUtr: typeof r.submitted_utr === 'string' ? r.submitted_utr : null,
      actualVerifiedUtr:
        typeof r.actual_verified_utr === 'string' ? r.actual_verified_utr : null,
      check1Passed:
        r.verification_check1_passed === 1
          ? true
          : r.verification_check1_passed === 0
            ? false
            : null,
      check2Passed:
        r.verification_check2_passed === 1
          ? true
          : r.verification_check2_passed === 0
            ? false
            : null,
      reviewedBy: typeof r.reviewed_by === 'string' ? r.reviewed_by : null,
      reviewedAt: typeof r.reviewed_at === 'string' ? r.reviewed_at : null,
      reviewNote: typeof r.review_note === 'string' ? r.review_note : null,
      source: typeof r.source === 'string' ? r.source : 'webhook',
      merchantAccountId: mid,
      merchantDisplayName: mid ? nameMap.get(mid) ?? null : null,
      merchantRecipient: (mid ? recipientMap.get(mid) : null) || fallbackUpi || null,
      subscriberId: String(r.subscriber_id),
      userId: typeof r.user_id === 'string' ? r.user_id : null,
      customerEmail: typeof r.customer_email === 'string' ? r.customer_email : null,
      customerName: typeof r.customer_name === 'string' ? r.customer_name : null,
      payerDisplayName: typeof r.payer_display_name === 'string' ? r.payer_display_name : null,
      billingCycle: normalizeBillingCycle(r.billing_cycle),
      expectedAmountInr: Math.round(expPaise) / 100,
      expectedAmountPaise: expPaise,
      receivedAmountInr: Math.round(recPaise) / 100,
      receivedAmountPaise: recPaise,
      currency: String(r.currency || 'INR'),
      paymentMethod: String(r.payment_method || 'unknown'),
      mode: r.mode === 'live' ? 'live' : 'test',
      status: (typeof r.status === 'string' &&
      (PRATIBHA_PAY_STATUSES as readonly string[]).includes(r.status)
        ? r.status
        : 'PENDING') as PratibhaPayStatus,
      verificationResult: String(r.verification_result || ''),
      signatureValid: Number(r.signature_valid ?? 0) === 1,
      couponCode: typeof r.coupon_code === 'string' ? r.coupon_code : null,
      reconciledAt: typeof r.reconciled_at === 'string' ? r.reconciled_at : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });

  const q = (filters.search || '').trim().toLowerCase();
  const statusFilter = (filters.status || '').trim().toUpperCase();
  const modeFilter = (filters.mode || '').trim().toLowerCase();
  const methodFilter = (filters.method || '').trim().toLowerCase();
  const planFilter = (filters.plan || '').trim().toLowerCase();
  const rangeFilter = (filters.range || 'all').trim().toLowerCase();

  const nowMs = Date.now();
  let fromMs = filters.from ? Date.parse(`${filters.from}T00:00:00+05:30`) : NaN;
  const toMs = filters.to ? Date.parse(`${filters.to}T23:59:59.999+05:30`) : NaN;

  if (rangeFilter === 'today') {
    const istNow = new Date(nowMs + 5.5 * 60 * 60 * 1000);
    const yyyy = istNow.getUTCFullYear();
    const mm = String(istNow.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(istNow.getUTCDate()).padStart(2, '0');
    fromMs = Date.parse(`${yyyy}-${mm}-${dd}T00:00:00+05:30`);
  } else if (rangeFilter === '7d') {
    fromMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  } else if (rangeFilter === '30d') {
    fromMs = nowMs - 30 * 24 * 60 * 60 * 1000;
  }

  const filteredTx = mappedTx.filter((t) => {
    if (statusFilter && statusFilter !== 'ALL') {
      if (statusFilter === 'PENDING_GROUP') {
        if (
          t.status !== 'PENDING' &&
          t.status !== 'PROCESSING' &&
          t.status !== 'CREATED' &&
          t.status !== 'PAYMENT_PENDING' &&
          t.status !== 'VERIFICATION_PENDING'
        ) {
          return false;
        }
      } else if (statusFilter === 'VERIFIED_GROUP') {
        if (t.status !== 'VERIFIED' && t.status !== 'SUCCESS') return false;
      } else if (statusFilter === 'REJECTED_GROUP') {
        if (
          t.status !== 'REJECTED' &&
          t.status !== 'FAILED' &&
          t.status !== 'CANCELLED' &&
          t.status !== 'EXPIRED'
        ) {
          return false;
        }
      } else if (t.status !== statusFilter) {
        return false;
      }
    }
    if ((modeFilter === 'test' || modeFilter === 'live') && t.mode !== modeFilter) return false;
    if (methodFilter && methodFilter !== 'all' && t.paymentMethod.toLowerCase() !== methodFilter) {
      return false;
    }
    if ((planFilter === 'monthly' || planFilter === 'annual') && t.billingCycle !== planFilter) {
      return false;
    }
    const ms = Date.parse(t.createdAt);
    if (Number.isFinite(fromMs) && ms < fromMs) return false;
    if (Number.isFinite(toMs) && ms > toMs) return false;
    if (q) {
      const hay = [
        t.orderId,
        t.transactionReference ?? '',
        t.submittedUtr ?? '',
        t.actualVerifiedUtr ?? '',
        t.customerEmail ?? '',
        t.customerName ?? '',
        t.subscriberId,
        t.merchantDisplayName ?? '',
        t.merchantRecipient ?? '',
        t.couponCode ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const summary = computePayDashboardSummary(
    mappedTx.map((t) => ({
      status: t.status,
      mode: t.mode,
      billingCycle: t.billingCycle,
      paymentMethod: t.paymentMethod,
      receivedAmountPaise: t.receivedAmountPaise,
      expectedAmountPaise: t.expectedAmountPaise,
      createdAt: t.createdAt,
    })),
  );

  const orderRows = db
    .prepare('SELECT * FROM payment_orders ORDER BY created_at DESC LIMIT 50')
    .all() as Array<Record<string, unknown>>;

  const activeProRows = db
    .prepare(`
      SELECT
        s.subscriber_id,
        s.user_id,
        s.billing_cycle,
        s.provider,
        s.current_period_start,
        s.current_period_end,
        s.updated_at,
        u.email AS user_email,
        u.display_name AS user_display_name
      FROM subscriptions s
      LEFT JOIN users u ON u.id = s.user_id
      WHERE s.is_live_subscription = 1 AND s.status = 'active'
      ORDER BY s.updated_at DESC
      LIMIT 100
    `)
    .all() as Array<Record<string, unknown>>;

  const activeProCustomers: ActiveProCustomerDto[] = activeProRows.map((r) => ({
    subscriberId: String(r.subscriber_id),
    userId: typeof r.user_id === 'string' ? r.user_id : null,
    email: typeof r.user_email === 'string' ? r.user_email : null,
    displayName: typeof r.user_display_name === 'string' ? r.user_display_name : null,
    billingCycle: normalizeBillingCycle(r.billing_cycle),
    provider: String(r.provider || 'upi'),
    currentPeriodStart:
      typeof r.current_period_start === 'string' ? r.current_period_start : null,
    currentPeriodEnd: typeof r.current_period_end === 'string' ? r.current_period_end : null,
    updatedAt: String(r.updated_at),
  }));

  const lastNotification =
    mappedTx.find((t) => t.status === 'SUCCESS' || t.status === 'VERIFIED')?.createdAt ?? null;
  const lastReconciled =
    accounts
      .map((a) => a.lastReconciledAt)
      .filter((v): v is string => Boolean(v))
      .sort()
      .reverse()[0] ?? null;

  const directMerchant = isDirectGooglePayMerchantConfigured();
  const directReady = isDirectGooglePayVerificationReady();
  const rzpReady = isLiveRazorpayConfigured() && Boolean(getRazorpayConfig().webhookSecret);

  return {
    mode: getActivePaymentMode(),
    liveModeReady: directReady || rzpReady,
    directGpayMerchantConfigured: directMerchant,
    directGpayVerificationReady: directReady,
    googlePayDocsUrl: GOOGLE_PAY_WEB_DOCS_URL,
    googlePayTxDetailsDocsUrl: GOOGLE_PAY_TX_DETAILS_DOCS_URL,
    googlePayOmnichannelEndpoint: GOOGLE_PAY_OMNICHANNEL_ENDPOINT,
    merchantOnboardingRequirements: MERCHANT_ONBOARDING_REQUIREMENTS,
    googlePayDirectSupported: false,
    googlePayNotice: DIRECT_GPAY_UNSUPPORTED_NOTICE,
    webhookEndpointPath: '/api/pay/webhook/google_pay_provider',
    missingCredentials: getMissingLiveCredentials(),
    verificationSettings: getVerificationSettings(),
    gpayQr: getGooglePayQrMeta(),
    summary,
    accounts,
    transactions: filteredTx.slice(0, 200),
    recentOrders: orderRows.map((r) => mapOrderRow(r, nameMap)),
    activityLogs: listPaymentActivityLogs(100),
    activeProCustomers,
    lastSuccessfulNotificationAt: lastNotification,
    lastSuccessfulReconciliationAt: lastReconciled,
  };
}
