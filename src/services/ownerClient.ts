import { getInMemoryAuthToken, setInMemoryAuthToken } from './aiClient.ts';
import type {
  AuthUser,
  CouponRedemptionRecord,
  CouponWithStats,
  OwnerAuthState,
  OwnerDashboardData,
  UpiPaymentProof,
  VisitorAnalyticsSnapshot,
  WorkshopCategory,
} from '../types/pratibha.ts';

export class OwnerApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'OWNER_ERROR', status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function requestOwner<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    ownerToken?: string | null;
    body?: unknown;
  },
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.ownerToken) {
    headers.Authorization = `Bearer ${options.ownerToken}`;
  }
  const authToken = getInMemoryAuthToken();
  if (authToken) {
    headers['x-pratibha-auth'] = authToken;
  }

  const res = await fetch(path, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const json = (await res.json().catch(() => null)) as
    | (T & { ok: true })
    | { ok: false; code?: string; error?: string }
    | null;

  if (!res.ok || !json || !json.ok) {
    const err = json && !json.ok ? json : null;
    throw new OwnerApiError(
      err?.error || `Owner request failed (${res.status}).`,
      err?.code || 'OWNER_ERROR',
      res.status,
    );
  }

  return json;
}

export async function fetchOwnerAuthState(): Promise<OwnerAuthState> {
  const res = await requestOwner<OwnerAuthState>('/api/owner/auth-state', {
    method: 'GET',
  });
  return {
    requiresSetup: Boolean(res.requiresSetup),
    envManaged: Boolean(res.envManaged),
    ownerEmailConfigured: Boolean(res.ownerEmailConfigured),
    ownerInitialized: Boolean(res.ownerInitialized),
    livekitConfigured: Boolean(res.livekitConfigured),
    accessDeniedForCurrentUser: Boolean(res.accessDeniedForCurrentUser),
    authenticatedOwner: res.authenticatedOwner ?? null,
  };
}

export async function setupOwnerPasscode(
  password: string,
  ownerEmail?: string,
  displayName?: string,
): Promise<{
  ownerToken: string;
  authToken?: string;
  user?: AuthUser;
  recoveryCode?: string;
  expiresAt: string;
  ownerEmail: string;
  verifiedRole?: 'owner';
  envManaged: boolean;
}> {
  const res = await requestOwner<{
    ownerToken: string;
    authToken?: string;
    user?: AuthUser;
    recoveryCode?: string;
    expiresAt: string;
    ownerEmail: string;
    verifiedRole?: 'owner';
    envManaged: boolean;
  }>('/api/owner/setup', {
    method: 'POST',
    body: { password, ownerEmail, displayName },
  });
  if (typeof res.authToken === 'string' && res.authToken) {
    setInMemoryAuthToken(res.authToken);
  }
  return res;
}

export async function loginOwnerPasscode(
  password: string,
  ownerEmail?: string,
): Promise<{
  ownerToken: string;
  authToken?: string | null;
  user?: AuthUser | null;
  expiresAt: string;
  ownerEmail: string;
  verifiedRole?: 'owner';
  envManaged: boolean;
}> {
  const res = await requestOwner<{
    ownerToken: string;
    authToken?: string | null;
    user?: AuthUser | null;
    expiresAt: string;
    ownerEmail: string;
    verifiedRole?: 'owner';
    envManaged: boolean;
  }>('/api/owner/login', {
    method: 'POST',
    body: { password, ownerEmail },
  });
  if (typeof res.authToken === 'string' && res.authToken) {
    setInMemoryAuthToken(res.authToken);
  }
  return res;
}

export async function verifyOwnerSession(): Promise<{
  ownerToken: string;
  expiresAt: string;
  ownerEmail: string;
  verifiedRole: 'owner';
  envManaged: boolean;
}> {
  return requestOwner<{
    ownerToken: string;
    expiresAt: string;
    ownerEmail: string;
    verifiedRole: 'owner';
    envManaged: boolean;
  }>('/api/owner/verify-session', {
    method: 'POST',
    body: {},
  });
}

export async function logoutOwnerSession(
  ownerToken: string,
  options?: { fullLogout?: boolean },
): Promise<void> {
  try {
    await requestOwner<Record<string, unknown>>('/api/owner/logout', {
      method: 'POST',
      ownerToken,
      body: { fullLogout: Boolean(options?.fullLogout) },
    });
  } finally {
    if (options?.fullLogout) {
      setInMemoryAuthToken(null);
    }
  }
}

export async function fetchOwnerDashboard(ownerToken: string): Promise<OwnerDashboardData> {
  const res = await requestOwner<{ dashboard: OwnerDashboardData }>('/api/owner/dashboard', {
    method: 'GET',
    ownerToken,
  });
  return res.dashboard;
}

export async function createOwnerLiveSession(params: {
  ownerToken: string;
  title: string;
  description: string;
  topic: string;
  category: WorkshopCategory;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  rulesText: string;
  status: 'draft' | 'scheduled';
}): Promise<{ sessionId: string; dashboard: OwnerDashboardData }> {
  return requestOwner<{ sessionId: string; dashboard: OwnerDashboardData }>(
    '/api/owner/live-sessions',
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: {
        title: params.title,
        description: params.description,
        topic: params.topic,
        category: params.category,
        scheduledDate: params.scheduledDate,
        scheduledTime: params.scheduledTime,
        durationMinutes: params.durationMinutes,
        rulesText: params.rulesText,
        status: params.status,
      },
    },
  );
}

export async function controlOwnerLiveSession(params: {
  ownerToken: string;
  sessionId: string;
  action: 'publish' | 'go_live' | 'pause' | 'resume' | 'end';
}): Promise<OwnerDashboardData> {
  const res = await requestOwner<{ dashboard: OwnerDashboardData }>(
    `/api/owner/live-sessions/${encodeURIComponent(params.sessionId)}`,
    {
      method: 'PATCH',
      ownerToken: params.ownerToken,
      body: { action: params.action },
    },
  );
  return res.dashboard;
}

export async function requestOwnerLiveKitToken(params: {
  ownerToken: string;
  sessionId: string;
}): Promise<{ token: string; url: string; roomName: string }> {
  return requestOwner<{ token: string; url: string; roomName: string }>(
    `/api/owner/live-sessions/${encodeURIComponent(params.sessionId)}/live-token`,
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: {},
    },
  );
}

export async function postOwnerAnnouncement(params: {
  ownerToken: string;
  sessionId: string;
  message: string;
  pinned?: boolean;
}): Promise<OwnerDashboardData> {
  const res = await requestOwner<{ dashboard: OwnerDashboardData }>(
    `/api/owner/live-sessions/${encodeURIComponent(params.sessionId)}/announcements`,
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: { message: params.message, pinned: params.pinned ?? true },
    },
  );
  return res.dashboard;
}

export async function moderateOwnerParticipant(params: {
  ownerToken: string;
  sessionId: string;
  participantId: string;
  action: 'mute_15m' | 'mute_60m' | 'unmute' | 'remove';
  reason?: string;
}): Promise<OwnerDashboardData> {
  const res = await requestOwner<{ dashboard: OwnerDashboardData }>(
    `/api/owner/live-sessions/${encodeURIComponent(params.sessionId)}/participants/${encodeURIComponent(params.participantId)}/moderate`,
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: { action: params.action, reason: params.reason },
    },
  );
  return res.dashboard;
}

export async function moderateOwnerQuestion(params: {
  ownerToken: string;
  questionId: string;
  action: 'approve' | 'reject' | 'needs_review' | 'remove' | 'pin' | 'unpin' | 'answer';
  note?: string;
  hostAnswerText?: string;
}): Promise<OwnerDashboardData> {
  const res = await requestOwner<{ dashboard: OwnerDashboardData }>(
    `/api/owner/questions/${encodeURIComponent(params.questionId)}/moderate`,
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: {
        action: params.action,
        note: params.note,
        hostAnswerText: params.hostAnswerText,
      },
    },
  );
  return res.dashboard;
}

export async function reviewOwnerCaseStudy(params: {
  ownerToken: string;
  caseStudyId: string;
  decision: 'approve_public' | 'keep_private' | 'needs_revision';
  note?: string;
}): Promise<OwnerDashboardData> {
  const res = await requestOwner<{ dashboard: OwnerDashboardData }>(
    `/api/owner/case-studies/${encodeURIComponent(params.caseStudyId)}/review`,
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: { decision: params.decision, note: params.note },
    },
  );
  return res.dashboard;
}

export async function downloadOwnerAnalyticsCsv(params: {
  ownerToken: string;
  startDate?: string;
  endDate?: string;
}): Promise<void> {
  const query = new URLSearchParams();
  if (params.startDate) query.set('startDate', params.startDate);
  if (params.endDate) query.set('endDate', params.endDate);
  const qs = query.toString() ? `?${query.toString()}` : '';
  const res = await fetch(`/api/owner/analytics/export${qs}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${params.ownerToken}` },
    credentials: 'include',
  });
  if (!res.ok) {
    throw new OwnerApiError('Unable to export analytics CSV report.', 'EXPORT_ERROR', res.status);
  }
  const csvBlob = await res.blob();
  const url = URL.createObjectURL(csvBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pratibha-owner-analytics.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function reviewOwnerUpiProof(params: {
  ownerToken: string;
  proofId: string;
  decision: 'approve' | 'reject';
  rejectionReason?: string;
}): Promise<{ proof: UpiPaymentProof; dashboard: OwnerDashboardData }> {
  return requestOwner<{ proof: UpiPaymentProof; dashboard: OwnerDashboardData }>(
    '/api/owner/review',
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: {
        proofId: params.proofId,
        decision: params.decision,
        rejectionReason: params.rejectionReason,
      },
    },
  );
}

export async function revokeOwnerSubscriberAccess(params: {
  ownerToken: string;
  subscriberId: string;
}): Promise<OwnerDashboardData> {
  const res = await requestOwner<{ dashboard: OwnerDashboardData }>(
    `/api/owner/subscribers/${encodeURIComponent(params.subscriberId)}/revoke`,
    {
      method: 'POST',
      ownerToken: params.ownerToken,
      body: {},
    },
  );
  return res.dashboard;
}

export interface OwnerCouponInputPayload {
  code: string;
  discountPercent: number;
  description: string;
  enabled: boolean;
  eligiblePlans: Array<'monthly' | 'annual'>;
  startsAt: string | null;
  endsAt: string | null;
  maxTotalUses: number | null;
  perUserLimit: number | null;
}

export interface OwnerCouponsSnapshot {
  coupons: CouponWithStats[];
  redemptions: CouponRedemptionRecord[];
}

export async function fetchOwnerCoupons(ownerToken: string): Promise<OwnerCouponsSnapshot> {
  const res = await requestOwner<OwnerCouponsSnapshot>('/api/owner/coupons', {
    method: 'GET',
    ownerToken,
  });
  return { coupons: res.coupons, redemptions: res.redemptions };
}

export async function createOwnerCoupon(
  ownerToken: string,
  payload: OwnerCouponInputPayload,
): Promise<OwnerCouponsSnapshot & { coupon: CouponWithStats }> {
  return requestOwner<OwnerCouponsSnapshot & { coupon: CouponWithStats }>('/api/owner/coupons', {
    method: 'POST',
    ownerToken,
    body: payload,
  });
}

export async function updateOwnerCoupon(
  ownerToken: string,
  couponId: string,
  payload: Partial<OwnerCouponInputPayload>,
): Promise<OwnerCouponsSnapshot & { coupon: CouponWithStats }> {
  return requestOwner<OwnerCouponsSnapshot & { coupon: CouponWithStats }>(
    `/api/owner/coupons/${encodeURIComponent(couponId)}`,
    {
      method: 'PATCH',
      ownerToken,
      body: payload,
    },
  );
}

export async function toggleOwnerCoupon(
  ownerToken: string,
  couponId: string,
  enabled: boolean,
): Promise<OwnerCouponsSnapshot & { coupon: CouponWithStats }> {
  return requestOwner<OwnerCouponsSnapshot & { coupon: CouponWithStats }>(
    `/api/owner/coupons/${encodeURIComponent(couponId)}/toggle`,
    {
      method: 'POST',
      ownerToken,
      body: { enabled },
    },
  );
}

export async function deleteOwnerCoupon(
  ownerToken: string,
  couponId: string,
): Promise<OwnerCouponsSnapshot & { deletedCode: string }> {
  return requestOwner<OwnerCouponsSnapshot & { deletedCode: string }>(
    `/api/owner/coupons/${encodeURIComponent(couponId)}`,
    {
      method: 'DELETE',
      ownerToken,
    },
  );
}

export async function fetchOwnerVisitorAnalytics(params: {
  ownerToken: string;
  preset: 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';
  startDate?: string;
  endDate?: string;
}): Promise<VisitorAnalyticsSnapshot> {
  const qs = new URLSearchParams({ preset: params.preset });
  if (params.preset === 'custom') {
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
  }
  const res = await requestOwner<{ analytics: VisitorAnalyticsSnapshot }>(
    `/api/owner/visitor-analytics?${qs.toString()}`,
    {
      method: 'GET',
      ownerToken: params.ownerToken,
    },
  );
  return res.analytics;
}
