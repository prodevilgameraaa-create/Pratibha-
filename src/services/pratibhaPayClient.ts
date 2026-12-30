import {
  getInMemoryAuthToken,
  getInMemorySessionToken,
  setInMemorySessionToken,
} from './aiClient.ts';
import type { BillingCycle } from '../lib/pricingAndCouponRules.ts';
import type {
  AvailablePaymentMethodInfo,
  MerchantConnectionStatus,
  MerchantProvider,
  PayDashboardSummary,
  PratibhaPaymentMethod,
  PratibhaPayMode,
  PratibhaPayStatus,
} from '../lib/pratibhaPayRules.ts';

export interface ClientMerchantAccount {
  id: string;
  displayName: string;
  provider: MerchantProvider;
  mode: PratibhaPayMode;
  maskedAccountId: string;
  merchantUpiId: string | null;
  envKeyRef: string | null;
  connectionStatus: MerchantConnectionStatus;
  displayStatus?:
    | 'Connected'
    | 'Disconnected'
    | 'Pending Approval'
    | 'Configuration Required';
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

export interface ClientPayOrder {
  id: string;
  merchantTransactionId: string;
  subscriberId: string;
  userId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  payerDisplayName?: string | null;
  billingCycle: BillingCycle;
  originalAmountInr: number;
  couponCode: string | null;
  discountPercent: number;
  discountAmountInr: number;
  finalAmountInr: number;
  finalAmountPaise: number;
  receivedAmountInr?: number;
  receivedAmountPaise?: number;
  currency: string;
  paymentMethod: PratibhaPaymentMethod;
  merchantAccountId: string | null;
  merchantDisplayName: string | null;
  mode: PratibhaPayMode;
  status: PratibhaPayStatus;
  transactionReference: string | null;
  submittedUtr?: string | null;
  actualVerifiedUtr?: string | null;
  check1Passed?: boolean | null;
  check2Passed?: boolean | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  verificationResult: string | null;
  expiresAt: string | null;
  verifiedAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClientPayTransaction {
  id: string;
  orderId: string;
  providerEventId: string | null;
  transactionReference: string | null;
  submittedUtr?: string | null;
  actualVerifiedUtr?: string | null;
  check1Passed?: boolean | null;
  check2Passed?: boolean | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  source?: string;
  merchantAccountId: string | null;
  merchantDisplayName: string | null;
  merchantRecipient: string | null;
  subscriberId: string;
  userId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  payerDisplayName?: string | null;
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

export interface ClientPaymentActivityLog {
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

export interface ClientVerificationSettings {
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

export interface ClientActiveProCustomer {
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

export interface ClientGooglePayQrMeta {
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

export interface ClientPayPublicConfig {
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
  gpayQr?: ClientGooglePayQrMeta;
  availableMethodsIndia: AvailablePaymentMethodInfo[];
  availableMethodsInternational: AvailablePaymentMethodInfo[];
  missingCredentials: string[];
}

export interface ClientOwnerPayDashboard {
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
  verificationSettings: ClientVerificationSettings;
  gpayQr?: ClientGooglePayQrMeta;
  summary: PayDashboardSummary;
  accounts: ClientMerchantAccount[];
  transactions: ClientPayTransaction[];
  recentOrders: ClientPayOrder[];
  activityLogs: ClientPaymentActivityLog[];
  activeProCustomers: ClientActiveProCustomer[];
  lastSuccessfulNotificationAt: string | null;
  lastSuccessfulReconciliationAt: string | null;
}

export type ClientSimulationScenario =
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

async function requestPay<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    ownerToken?: string | null;
  },
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options?.ownerToken) {
    headers.Authorization = `Bearer ${options.ownerToken}`;
  } else {
    const subToken = getInMemorySessionToken();
    if (subToken) headers.Authorization = `Bearer ${subToken}`;
  }
  const authToken = getInMemoryAuthToken();
  if (authToken) headers['x-pratibha-auth'] = authToken;

  const res = await fetch(path, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await res.json().catch(() => null)) as
    | (T & { ok?: boolean; error?: string; sessionToken?: string })
    | null;

  if (!res.ok || !json || json.ok === false) {
    throw new Error(json?.error || `PRATIBHA PAY request failed (${res.status}).`);
  }
  if (!options?.ownerToken && typeof json.sessionToken === 'string' && json.sessionToken) {
    setInMemorySessionToken(json.sessionToken);
  }
  return json;
}

export async function fetchPratibhaPayConfig(): Promise<ClientPayPublicConfig> {
  const res = await requestPay<{ config: ClientPayPublicConfig }>('/api/pay/config');
  return res.config;
}

export async function createPratibhaPayOrderClient(payload: {
  billingCycle: BillingCycle;
  couponCode?: string;
  paymentMethod?: PratibhaPaymentMethod;
}): Promise<ClientPayOrder> {
  const res = await requestPay<{ order: ClientPayOrder }>('/api/pay/orders', {
    method: 'POST',
    body: payload,
  });
  return res.order;
}

export async function fetchPratibhaPayOrderClient(orderId: string): Promise<ClientPayOrder> {
  const res = await requestPay<{ order: ClientPayOrder }>(
    `/api/pay/orders/${encodeURIComponent(orderId)}`,
  );
  return res.order;
}

export async function initiateDirectGpayOrderClient(orderId: string): Promise<{
  orderId: string;
  merchantTransactionId: string;
  paymentRequestPayload: {
    supportedMethods: string;
    data: { pa: string; pn: string; tr: string; url: string; mc: string; tn: string };
    amount: { currency: 'INR'; value: string };
  };
  omnichannelVerificationReady: boolean;
  docsUrl: string;
}> {
  return requestPay(`/api/pay/orders/${encodeURIComponent(orderId)}/initiate-gpay`, {
    method: 'POST',
  });
}

export async function fetchOwnerPayDashboard(
  ownerToken: string,
  filters?: {
    search?: string;
    status?: string;
    mode?: string;
    range?: string;
    method?: string;
    plan?: string;
    from?: string;
    to?: string;
  },
): Promise<ClientOwnerPayDashboard> {
  const params = new URLSearchParams();
  if (filters?.search) params.set('search', filters.search);
  if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status);
  if (filters?.mode && filters.mode !== 'all') params.set('mode', filters.mode);
  if (filters?.range && filters.range !== 'all') params.set('range', filters.range);
  if (filters?.method && filters.method !== 'all') params.set('method', filters.method);
  if (filters?.plan && filters.plan !== 'all') params.set('plan', filters.plan);
  if (filters?.from) params.set('from', filters.from);
  if (filters?.to) params.set('to', filters.to);
  const qs = params.toString();
  const res = await requestPay<{ dashboard: ClientOwnerPayDashboard }>(
    `/api/owner/pay/dashboard${qs ? `?${qs}` : ''}`,
    { ownerToken },
  );
  return res.dashboard;
}

export async function createOwnerMerchantAccount(
  ownerToken: string,
  payload: {
    displayName: string;
    provider: MerchantProvider;
    mode: PratibhaPayMode;
    merchantIdentifier: string;
    merchantUpiId?: string;
    envKeyRef?: string;
  },
): Promise<{ account: ClientMerchantAccount; accounts: ClientMerchantAccount[] }> {
  return requestPay('/api/owner/pay/accounts', {
    method: 'POST',
    ownerToken,
    body: payload,
  });
}

export async function updateOwnerMerchantAccount(
  ownerToken: string,
  id: string,
  patch: { displayName?: string; enabled?: boolean; merchantUpiId?: string },
): Promise<{ account: ClientMerchantAccount; accounts: ClientMerchantAccount[] }> {
  return requestPay(`/api/owner/pay/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    ownerToken,
    body: patch,
  });
}

export async function setDefaultOwnerMerchantAccount(
  ownerToken: string,
  id: string,
): Promise<{ account: ClientMerchantAccount; accounts: ClientMerchantAccount[] }> {
  return requestPay(`/api/owner/pay/accounts/${encodeURIComponent(id)}/default`, {
    method: 'POST',
    ownerToken,
  });
}

export async function verifyOwnerMerchantAccount(
  ownerToken: string,
  id: string,
): Promise<{ account: ClientMerchantAccount; accounts: ClientMerchantAccount[] }> {
  return requestPay(`/api/owner/pay/accounts/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
    ownerToken,
  });
}

export async function testOwnerMerchantConnection(
  ownerToken: string,
  id: string,
): Promise<{
  status: MerchantConnectionStatus;
  verificationStatus: string;
  message: string;
  missingCredentials: string[];
  account: ClientMerchantAccount;
  accounts: ClientMerchantAccount[];
}> {
  return requestPay(`/api/owner/pay/accounts/${encodeURIComponent(id)}/test-connection`, {
    method: 'POST',
    ownerToken,
  });
}

export async function connectOwnerGooglePayMerchant(
  ownerToken: string,
  payload: {
    merchantName: string;
    merchantUpiId: string;
    merchantId?: string;
    mcc?: string;
    mode: PratibhaPayMode;
    setAsDefault?: boolean;
  },
): Promise<{
  connectionStatus: MerchantConnectionStatus;
  verificationStatus: string;
  message: string;
  missingCredentials: string[];
  account: ClientMerchantAccount;
  accounts: ClientMerchantAccount[];
}> {
  return requestPay('/api/owner/pay/google-pay/connect', {
    method: 'POST',
    ownerToken,
    body: payload,
  });
}

export async function verifyOwnerOrderViaGooglePay(
  ownerToken: string,
  orderId: string,
): Promise<{
  orderId: string;
  merchantTransactionId: string;
  endpoint: string;
  rawStatus: string;
  mappedStatus: PratibhaPayStatus;
  note: string;
}> {
  return requestPay(`/api/owner/pay/orders/${encodeURIComponent(orderId)}/verify-gpay`, {
    method: 'POST',
    ownerToken,
  });
}

export async function disconnectOwnerMerchantAccount(
  ownerToken: string,
  id: string,
): Promise<{ account: ClientMerchantAccount; accounts: ClientMerchantAccount[] }> {
  return requestPay(`/api/owner/pay/accounts/${encodeURIComponent(id)}/disconnect`, {
    method: 'POST',
    ownerToken,
  });
}

export async function deleteOwnerMerchantAccount(
  ownerToken: string,
  id: string,
): Promise<{ accounts: ClientMerchantAccount[] }> {
  return requestPay(`/api/owner/pay/accounts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    ownerToken,
  });
}

export async function reconcileOwnerPayOrders(
  ownerToken: string,
): Promise<{ expiredCount: number; reconciledAt: string; dashboard: ClientOwnerPayDashboard }> {
  return requestPay('/api/owner/pay/reconcile', {
    method: 'POST',
    ownerToken,
  });
}

export async function refundOwnerPayTransaction(
  ownerToken: string,
  txId: string,
): Promise<{ dashboard: ClientOwnerPayDashboard }> {
  return requestPay(`/api/owner/pay/transactions/${encodeURIComponent(txId)}/refund`, {
    method: 'POST',
    ownerToken,
  });
}

export async function submitPratibhaPayOrderUtrClient(
  orderId: string,
  utr: string,
  payerDisplayName?: string,
): Promise<{
  ok: boolean;
  order: ClientPayOrder;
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
}> {
  return requestPay(`/api/pay/orders/${encodeURIComponent(orderId)}/submit-utr`, {
    method: 'POST',
    body: {
      utr,
      payerDisplayName: payerDisplayName?.trim() || undefined,
    },
  });
}

export async function uploadOwnerGpayQr(
  ownerToken: string,
  payload: { dataUrl: string; fileName: string; upiId?: string },
): Promise<{ ok: true; qr: ClientGooglePayQrMeta }> {
  return requestPay('/api/owner/pay/gpay-qr', {
    method: 'POST',
    ownerToken,
    body: payload,
  });
}

export async function resetOwnerGpayQr(
  ownerToken: string,
): Promise<{ ok: true; qr: ClientGooglePayQrMeta }> {
  return requestPay('/api/owner/pay/gpay-qr', {
    method: 'DELETE',
    ownerToken,
  });
}

export async function authorizeOwnerGooglePay(ownerToken: string): Promise<{
  ok: true;
  connected: boolean;
  statusLabel: string;
  mode: 'automatic_api' | 'pending_manual_verification';
  message: string;
  missingEnvVars: string[];
  docsUrl: string;
  verificationSettings: ClientVerificationSettings;
}> {
  return requestPay('/api/owner/pay/google-pay/authorize', {
    method: 'POST',
    ownerToken,
  });
}

export async function reconnectOwnerMerchantAccount(
  ownerToken: string,
  id: string,
): Promise<{
  status: MerchantConnectionStatus;
  verificationStatus: string;
  message: string;
  missingCredentials: string[];
  account: ClientMerchantAccount;
  accounts: ClientMerchantAccount[];
}> {
  return requestPay(`/api/owner/pay/accounts/${encodeURIComponent(id)}/reconnect`, {
    method: 'POST',
    ownerToken,
  });
}

export async function reviewOwnerPayTransaction(
  ownerToken: string,
  txId: string,
  payload: {
    decision: 'approve' | 'reject' | 'reverse';
    bankRecordChecked: boolean;
    actualVerifiedUtr?: string;
    receivedAmountInr?: number;
    reviewNote?: string;
  },
): Promise<{
  ok: boolean;
  proActivated: boolean;
  proRevoked: boolean;
  dashboard: ClientOwnerPayDashboard;
}> {
  return requestPay(`/api/owner/pay/transactions/${encodeURIComponent(txId)}/review`, {
    method: 'POST',
    ownerToken,
    body: payload,
  });
}

export async function simulateOwnerTestPayment(
  ownerToken: string,
  payload: {
    scenario: ClientSimulationScenario;
    billingCycle: BillingCycle;
    couponCode?: string;
    paymentMethod?: PratibhaPaymentMethod;
    merchantAccountId?: string;
  },
): Promise<{
  ok: boolean;
  code: string;
  scenario: ClientSimulationScenario;
  order: ClientPayOrder;
  result: { verificationResult: string; finalStatus: PratibhaPayStatus | null; proActivated: boolean };
  dashboard: ClientOwnerPayDashboard;
}> {
  return requestPay('/api/owner/pay/test/simulate', {
    method: 'POST',
    ownerToken,
    body: payload,
  });
}
