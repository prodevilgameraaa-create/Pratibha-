import nodemailer from 'nodemailer';
import {
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_NAME,
  OFFICIAL_BUSINESS_REPLY_TO,
} from '../../src/lib/businessContact.ts';
import { isValidEmailAddress } from '../../src/lib/runtimeConfigRules.ts';

export interface SmtpConfigState {
  configured: boolean;
  host: string | null;
  port: number;
  secure: boolean;
  from: string | null;
  replyTo: string;
  hasAuth: boolean;
}

function extractBareEmail(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).trim();
}

function resolveReplyTo(): string {
  const envReplyTo = process.env.EMAIL_REPLY_TO?.trim() || '';
  if (envReplyTo && isValidEmailAddress(extractBareEmail(envReplyTo))) {
    return envReplyTo;
  }
  return OFFICIAL_BUSINESS_REPLY_TO;
}

export function getSmtpConfig(): SmtpConfigState {
  const host = process.env.SMTP_HOST?.trim() || '';
  const portRaw = Number(process.env.SMTP_PORT || 587);
  const port = Number.isInteger(portRaw) && portRaw > 0 && portRaw <= 65535 ? portRaw : 587;
  const secure = process.env.SMTP_SECURE?.trim().toLowerCase() === 'true' || port === 465;
  const rawFrom = process.env.EMAIL_FROM?.trim() || '';
  const bareFrom = extractBareEmail(rawFrom);
  const formattedFrom = rawFrom.includes('<')
    ? rawFrom
    : `"${OFFICIAL_BUSINESS_NAME}" <${bareFrom}>`;
  const replyTo = resolveReplyTo();
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const authBalanced = (Boolean(user) && Boolean(pass)) || (!user && !pass);

  if (!host || !isValidEmailAddress(bareFrom) || !authBalanced) {
    return {
      configured: false,
      host: null,
      port,
      secure,
      from: null,
      replyTo,
      hasAuth: Boolean(user && pass),
    };
  }

  return {
    configured: true,
    host,
    port,
    secure,
    from: formattedFrom,
    replyTo,
    hasAuth: Boolean(user && pass),
  };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig().configured;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<
  | { ok: true; messageId: string }
  | { ok: false; code: 'SMTP_NOT_CONFIGURED' | 'INVALID_RECIPIENT' | 'SMTP_SEND_FAILED'; error: string }
> {
  if (!isValidEmailAddress(params.to)) {
    return { ok: false, code: 'INVALID_RECIPIENT', error: 'Invalid recipient email address.' };
  }

  const cfg = getSmtpConfig();
  if (!cfg.configured || !cfg.host || !cfg.from) {
    return {
      ok: false,
      code: 'SMTP_NOT_CONFIGURED',
      error:
        `SMTP email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM on the server (reply-to defaults to ${OFFICIAL_BUSINESS_EMAIL}).`,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.hasAuth
        ? {
            user: process.env.SMTP_USER!.trim(),
            pass: process.env.SMTP_PASS!.trim(),
          }
        : undefined,
    });
    const candidateReplyTo = params.replyTo?.trim();
    const replyTo =
      candidateReplyTo && isValidEmailAddress(extractBareEmail(candidateReplyTo))
        ? candidateReplyTo
        : cfg.replyTo;
    const info = await transporter.sendMail({
      from: cfg.from,
      replyTo,
      to: params.to.trim(),
      subject: params.subject.trim().slice(0, 180),
      text: params.text,
    });
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    return {
      ok: false,
      code: 'SMTP_SEND_FAILED',
      error: err instanceof Error ? err.message : 'Unable to send email via SMTP.',
    };
  }
}
