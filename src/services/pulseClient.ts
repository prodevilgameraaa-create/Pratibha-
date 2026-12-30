import {
  getInMemoryAuthToken,
  getInMemorySessionToken,
  setInMemorySessionToken,
} from './aiClient.ts';
import type {
  PulseAudience,
  PulseCampaignRecord,
  PulseCategory,
  PulseChannelReadiness,
  PulseNotification,
  PulseOwnerOverviewData,
  PulsePreferences,
} from '../types/pratibha.ts';

export class PulseApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'PULSE_ERROR', status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function requestPulse<T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown },
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const authToken = getInMemoryAuthToken();
  if (authToken) {
    headers['x-pratibha-auth'] = authToken;
  }
  const sessionToken = getInMemorySessionToken();
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }

  const res = await fetch(`/api${path}`, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = (await res.json().catch(() => null)) as
    | (T & { ok?: boolean; error?: string; code?: string; sessionToken?: string })
    | null;

  if (payload?.sessionToken && typeof payload.sessionToken === 'string') {
    setInMemorySessionToken(payload.sessionToken);
  }

  if (!res.ok || payload?.ok === false) {
    throw new PulseApiError(
      payload?.error || 'Unable to reach notification service.',
      payload?.code || 'PULSE_ERROR',
      res.status,
    );
  }

  return payload as T;
}

export function fetchPulseNotifications(params?: {
  category?: string;
  unreadOnly?: boolean;
  limit?: number;
}): Promise<{
  ok: true;
  notifications: PulseNotification[];
  unreadCount: number;
  channels: PulseChannelReadiness;
}> {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.unreadOnly) qs.set('unreadOnly', 'true');
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return requestPulse(`/pulse/notifications${query ? `?${query}` : ''}`);
}

export function markPulseNotificationRead(id: string): Promise<{ ok: true }> {
  return requestPulse(`/pulse/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
}

export function markAllPulseNotificationsRead(): Promise<{ ok: true; updatedCount: number }> {
  return requestPulse('/pulse/notifications/read-all', { method: 'POST' });
}

export function recordPulseNotificationClick(id: string): Promise<{ ok: true }> {
  return requestPulse(`/pulse/notifications/${encodeURIComponent(id)}/click`, { method: 'POST' });
}

export function deletePulseNotification(id: string): Promise<{ ok: true }> {
  return requestPulse(`/pulse/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function recordPulseActivityPing(): Promise<{ ok: true }> {
  return requestPulse('/pulse/activity', { method: 'POST' });
}

export function fetchPulsePreferences(): Promise<{
  ok: true;
  preferences: PulsePreferences;
  channels: PulseChannelReadiness;
}> {
  return requestPulse('/pulse/preferences');
}

export function savePulsePreferences(
  patch: Partial<PulsePreferences>,
): Promise<{
  ok: true;
  preferences: PulsePreferences;
  channels: PulseChannelReadiness;
}> {
  return requestPulse('/pulse/preferences', { method: 'PUT', body: patch });
}

export function subscribePulsePush(
  subscription: PushSubscriptionJSON,
): Promise<{ ok: true; preferences: PulsePreferences }> {
  return requestPulse('/pulse/push/subscribe', { method: 'POST', body: subscription });
}

export function unsubscribePulsePush(
  endpoint?: string,
): Promise<{ ok: true; preferences: PulsePreferences }> {
  return requestPulse('/pulse/push/unsubscribe', {
    method: 'POST',
    body: endpoint ? { endpoint } : {},
  });
}

// ==========================================
// Owner-only PRATIBHA PULSE client
// ==========================================

async function requestOwnerPulse<T>(
  path: string,
  ownerToken: string | null,
  options?: { method?: 'GET' | 'POST'; body?: unknown },
): Promise<T> {
  const headers: Record<string, string> = {};
  if (ownerToken) headers.Authorization = `Bearer ${ownerToken}`;
  if (options?.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${path}`, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const payload = (await res.json().catch(() => null)) as
    | (T & { ok?: boolean; error?: string; code?: string })
    | null;
  if (!res.ok || payload?.ok === false) {
    throw new PulseApiError(
      payload?.error || 'Unable to reach owner Pulse service.',
      payload?.code || 'PULSE_OWNER_ERROR',
      res.status,
    );
  }
  return payload as T;
}

export function fetchOwnerPulseOverview(
  ownerToken: string | null,
): Promise<{ ok: true; overview: PulseOwnerOverviewData }> {
  return requestOwnerPulse('/owner/pulse/overview', ownerToken);
}

export function sendOwnerPulseAnnouncement(
  ownerToken: string | null,
  payload: {
    title: string;
    body: string;
    category: PulseCategory;
    targetUrl?: string;
    audience: PulseAudience;
    sendPush?: boolean;
    sendEmail?: boolean;
  },
): Promise<{ ok: true; campaign: PulseCampaignRecord; overview: PulseOwnerOverviewData }> {
  return requestOwnerPulse('/owner/pulse/announcements', ownerToken, {
    method: 'POST',
    body: payload,
  });
}

export function triggerOwnerPulseScheduler(ownerToken: string | null): Promise<{
  ok: true;
  summary: { inactivitySent: number; inactivitySkipped: number; renewalSent: number; ranAt: string };
  overview: PulseOwnerOverviewData;
}> {
  return requestOwnerPulse('/owner/pulse/run-scheduler', ownerToken, { method: 'POST' });
}
