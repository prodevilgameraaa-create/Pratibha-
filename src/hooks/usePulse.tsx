import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  deletePulseNotification,
  fetchPulseNotifications,
  fetchPulsePreferences,
  markAllPulseNotificationsRead,
  markPulseNotificationRead,
  recordPulseActivityPing,
  recordPulseNotificationClick,
  savePulsePreferences,
  subscribePulsePush,
  unsubscribePulsePush,
} from '../services/pulseClient.ts';
import type {
  PulseChannelReadiness,
  PulseNotification,
  PulsePreferences,
} from '../types/pratibha.ts';
import { useAuth } from './useAuth.tsx';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export type BrowserPushState = 'unsupported' | 'unconfigured' | 'default' | 'granted' | 'denied';

interface PulseContextValue {
  notifications: PulseNotification[];
  unreadCount: number;
  preferences: PulsePreferences | null;
  channels: PulseChannelReadiness | null;
  loading: boolean;
  pushState: BrowserPushState;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  markClicked: (id: string) => Promise<void>;
  removeNotification: (id: string) => Promise<void>;
  updatePreferences: (patch: Partial<PulsePreferences>) => Promise<{ ok: boolean; error?: string }>;
  enableBrowserPush: () => Promise<{ ok: boolean; message: string }>;
  disableBrowserPush: () => Promise<{ ok: boolean; message: string }>;
  pingActivity: () => void;
}

const PulseContext = createContext<PulseContextValue | null>(null);

export function PulseProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<PulseNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState<PulsePreferences | null>(null);
  const [channels, setChannels] = useState<PulseChannelReadiness | null>(null);
  const [loading, setLoading] = useState(false);
  const [permissionState, setPermissionState] = useState<BrowserPushState>('default');
  const lastPingRef = useRef<number>(0);

  const computePushState = useCallback((ch: PulseChannelReadiness | null): BrowserPushState => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return 'unsupported';
    }
    if (!ch?.push.configured) {
      return 'unconfigured';
    }
    return Notification.permission as BrowserPushState;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [notifRes, prefRes] = await Promise.all([
        fetchPulseNotifications({ limit: 50 }),
        fetchPulsePreferences(),
      ]);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unreadCount);
      setPreferences(prefRes.preferences);
      setChannels(notifRes.channels || prefRes.channels);
      setPermissionState(computePushState(notifRes.channels || prefRes.channels));
    } catch {
      // Keep UI quiet on transient network error
    } finally {
      setLoading(false);
    }
  }, [computePushState]);

  useEffect(() => {
    refresh();
  }, [user?.id, refresh]);

  // Light polling every 2 minutes while tab is visible (no reliance on browser timers for scheduling!)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchPulseNotifications({ limit: 50 })
          .then((res) => {
            setNotifications(res.notifications);
            setUnreadCount(res.unreadCount);
            setChannels(res.channels);
          })
          .catch(() => undefined);
      }
    }, 120_000);
    return () => window.clearInterval(id);
  }, []);

  const pingActivity = useCallback(() => {
    const now = Date.now();
    // Debounce to at most once every 5 minutes
    if (now - lastPingRef.current < 5 * 60 * 1000) return;
    lastPingRef.current = now;
    recordPulseActivityPing().catch(() => undefined);
  }, []);

  const markRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n)),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await markPulseNotificationRead(id);
    } catch {
      refresh();
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    const now = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: now })));
    setUnreadCount(0);
    try {
      await markAllPulseNotificationsRead();
    } catch {
      refresh();
    }
  }, [refresh]);

  const markClicked = useCallback(async (id: string) => {
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, clickedAt: n.clickedAt ?? now, readAt: n.readAt ?? now } : n)),
    );
    setUnreadCount((prev) => {
      const target = notifications.find((n) => n.id === id);
      return target && !target.readAt ? Math.max(0, prev - 1) : prev;
    });
    try {
      await recordPulseNotificationClick(id);
    } catch {
      // Non-fatal
    }
  }, [notifications]);

  const removeNotification = useCallback(async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (target && !target.readAt) setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await deletePulseNotification(id);
    } catch {
      refresh();
    }
  }, [notifications, refresh]);

  const updatePreferences = useCallback(
    async (patch: Partial<PulsePreferences>): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await savePulsePreferences(patch);
        setPreferences(res.preferences);
        setChannels(res.channels);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Unable to save preferences.' };
      }
    },
    [],
  );

  const enableBrowserPush = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return {
        ok: false,
        message: 'Browser push notifications are not supported in this browser. In-app notifications remain active.',
      };
    }

    if (!channels?.push.configured || !channels.push.publicKey) {
      return {
        ok: false,
        message:
          'Browser Web Push is not live yet because server VAPID keys are not configured. In-app notifications remain active.',
      };
    }

    const permission = await Notification.requestPermission();
    setPermissionState(permission as BrowserPushState);
    if (permission !== 'granted') {
      await updatePreferences({ pushEnabled: false });
      return {
        ok: false,
        message: 'Notification permission was denied. PRATIBHA will continue using in-app notifications.',
      };
    }

    try {
      const reg = await navigator.serviceWorker.register('/pulse-sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      const existingSub = await reg.pushManager.getSubscription();
      const sub =
        existingSub ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(channels.push.publicKey),
        }));
      const res = await subscribePulsePush(sub.toJSON());
      setPreferences(res.preferences);
      return { ok: true, message: 'Browser push notifications are enabled for this device.' };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Could not register push notifications. In-app notifications remain active.',
      };
    }
  }, [channels, updatePreferences]);

  const disableBrowserPush = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    try {
      let endpoint: string | undefined;
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/pulse-sw.js');
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe().catch(() => undefined);
        }
      }
      const res = await unsubscribePulsePush(endpoint);
      setPreferences(res.preferences);
      return { ok: true, message: 'Browser push notifications disabled for this device.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to disable push notifications.',
      };
    }
  }, []);

  return (
    <PulseContext.Provider
      value={{
        notifications,
        unreadCount,
        preferences,
        channels,
        loading,
        pushState: permissionState,
        refresh,
        markRead,
        markAllRead,
        markClicked,
        removeNotification,
        updatePreferences,
        enableBrowserPush,
        disableBrowserPush,
        pingActivity,
      }}
    >
      {children}
    </PulseContext.Provider>
  );
}

export function usePulse() {
  const ctx = useContext(PulseContext);
  if (!ctx) {
    throw new Error('usePulse must be used within a PulseProvider');
  }
  return ctx;
}
