import { createRequire } from 'node:module';
import type * as WebPushTypes from 'web-push';

const require = createRequire(import.meta.url);
const webPush = require('web-push') as typeof WebPushTypes;

export interface WebPushConfigState {
  configured: boolean;
  publicKey: string | null;
  subject: string | null;
}

let configuredSignature = '';

export function getWebPushConfig(): WebPushConfigState {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || '';
  const subject = process.env.VAPID_SUBJECT?.trim() || '';

  if (!publicKey || !privateKey || !subject) {
    return {
      configured: false,
      publicKey: null,
      subject: null,
    };
  }

  // Only allow valid mailto: or https:// VAPID subjects
  if (!subject.startsWith('mailto:') && !subject.startsWith('https://')) {
    return {
      configured: false,
      publicKey: null,
      subject: null,
    };
  }

  return {
    configured: true,
    publicKey,
    subject,
  };
}

export function isWebPushConfigured(): boolean {
  return getWebPushConfig().configured;
}

function ensureWebPushVapid(): boolean {
  const cfg = getWebPushConfig();
  if (!cfg.configured || !cfg.publicKey || !cfg.subject) return false;
  const privateKey = process.env.VAPID_PRIVATE_KEY!.trim();
  const nextSig = `${cfg.subject}:${cfg.publicKey}:${privateKey.slice(0, 6)}`;
  if (configuredSignature !== nextSig) {
    webPush.setVapidDetails(cfg.subject, cfg.publicKey, privateKey);
    configuredSignature = nextSig;
  }
  return true;
}

export async function sendWebPushNotification(params: {
  subscription: {
    endpoint: string;
    p256dh: string;
    auth: string;
  };
  payload: {
    title: string;
    body: string;
    targetUrl: string;
    notificationId: string;
  };
}): Promise<
  | { ok: true; statusCode: number }
  | {
      ok: false;
      code: 'PUSH_NOT_CONFIGURED' | 'SUBSCRIPTION_EXPIRED' | 'PUSH_SEND_FAILED';
      error: string;
      statusCode?: number;
    }
> {
  if (!ensureWebPushVapid()) {
    return {
      ok: false,
      code: 'PUSH_NOT_CONFIGURED',
      error:
        'Browser Web Push is not configured. Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT on the server.',
    };
  }

  try {
    const result = await webPush.sendNotification(
      {
        endpoint: params.subscription.endpoint,
        keys: {
          p256dh: params.subscription.p256dh,
          auth: params.subscription.auth,
        },
      },
      JSON.stringify(params.payload),
      { TTL: 86400 },
    );
    return { ok: true, statusCode: result.statusCode };
  } catch (err: unknown) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;
    if (statusCode === 404 || statusCode === 410) {
      return {
        ok: false,
        code: 'SUBSCRIPTION_EXPIRED',
        error: 'Push subscription is no longer valid.',
        statusCode,
      };
    }
    return {
      ok: false,
      code: 'PUSH_SEND_FAILED',
      error: err instanceof Error ? err.message : 'Unable to send Web Push notification.',
      statusCode,
    };
  }
}
