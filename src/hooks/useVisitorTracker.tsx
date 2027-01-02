import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { getInMemoryAuthToken } from '../services/aiClient.ts';
import { shouldExcludeTrackedPath } from '../lib/visitorAnalyticsRules.ts';

const VISITOR_ID_KEY = 'pratibha_anon_vid_v1';
const SESSION_ID_KEY = 'pratibha_anon_sid_v1';
const HEARTBEAT_INTERVAL_MS = 30_000;
const MIN_HEARTBEAT_FLUSH_GAP_MS = 1_500;

function generateAnonToken(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  }
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateAnonIds(): { visitorId: string; sessionId: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    let visitorId = window.localStorage.getItem(VISITOR_ID_KEY);
    if (!visitorId || !/^[a-zA-Z0-9_-]{8,80}$/.test(visitorId)) {
      visitorId = generateAnonToken('v');
      window.localStorage.setItem(VISITOR_ID_KEY, visitorId);
    }

    let sessionId = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (!sessionId || !/^[a-zA-Z0-9_-]{8,80}$/.test(sessionId)) {
      sessionId = generateAnonToken('s');
      window.sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    }

    return { visitorId, sessionId };
  } catch {
    return null;
  }
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getInMemoryAuthToken();
  if (token) headers['x-pratibha-auth'] = token;
  return headers;
}

/**
 * Lightweight, privacy-first anonymous route & heartbeat tracker.
 * - Uses random opaque first-party tokens only (no email, name, GPS, or IP).
 * - Automatically excludes /owner routes and authenticated owner accounts server-side.
 */
export function VisitorTracker(): null {
  const location = useLocation();
  const lastEventRef = useRef<string | null>(null);
  const currentPathRef = useRef<string>(location.pathname);
  currentPathRef.current = location.pathname;

  // Record page view once per route navigation
  useEffect(() => {
    const pathname = location.pathname || '/';
    if (shouldExcludeTrackedPath(pathname)) return;
    const ids = getOrCreateAnonIds();
    if (!ids) return;

    const navSig = `${ids.sessionId}:${pathname}:${Math.floor(Date.now() / 1500)}`;
    if (lastEventRef.current === navSig) return;
    lastEventRef.current = navSig;

    const eventKey = generateAnonToken('pv');
    void fetch('/api/analytics/pageview', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify({
        visitorId: ids.visitorId,
        sessionId: ids.sessionId,
        path: pathname,
        referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
        eventKey,
        viewportWidth: typeof window !== 'undefined' ? window.innerWidth : undefined,
      }),
    }).catch(() => {
      // Never interrupt user experience if analytics endpoint is unreachable
    });
  }, [location.pathname]);

  // Send anonymous activity heartbeat every 30s while visible, plus flush on tab hide/close
  useEffect(() => {
    let lastHeartbeatAtMs = 0;

    const sendHeartbeat = (force = false) => {
      if (!force && typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastHeartbeatAtMs < MIN_HEARTBEAT_FLUSH_GAP_MS) return;
      const pathname = currentPathRef.current || '/';
      if (shouldExcludeTrackedPath(pathname)) return;
      const ids = getOrCreateAnonIds();
      if (!ids) return;

      lastHeartbeatAtMs = now;
      void fetch('/api/analytics/heartbeat', {
        method: 'POST',
        headers: buildHeaders(),
        credentials: 'include',
        keepalive: true,
        body: JSON.stringify({
          visitorId: ids.visitorId,
          sessionId: ids.sessionId,
          path: pathname,
          viewportWidth: typeof window !== 'undefined' ? window.innerWidth : undefined,
        }),
      }).catch(() => {});
    };

    const intervalId = window.setInterval(() => sendHeartbeat(false), HEARTBEAT_INTERVAL_MS);
    const onVisibility = () => {
      // Flush duration both when switching away from the tab and when returning
      sendHeartbeat(true);
    };
    const onPageHide = () => {
      sendHeartbeat(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  return null;
}
