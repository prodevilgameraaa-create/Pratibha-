import crypto from 'node:crypto';
import {
  buildUpiPaymentUri,
  isValidUpiVpa,
  PRO_ANNUAL_PRICE_INR,
  PRO_MONTHLY_PRICE_INR,
} from '../../src/lib/subscriptionRules.ts';
import type { PaymentConfigInfo } from '../../src/types/pratibha.ts';
import { getDb } from './db.ts';
import {
  isLiveRazorpayConfigured,
  isRazorpaySubscriptionPlanConfigured,
} from './razorpayService.ts';

const DEFAULT_MERCHANT_PHONE = '7800973502';

export function getMerchantPaymentPhone(): string {
  const configured = process.env.MERCHANT_PAYMENT_PHONE?.trim() ?? '';
  const digits = configured.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : DEFAULT_MERCHANT_PHONE;
}

export function getMerchantUpiId(): string | null {
  const configured = process.env.MERCHANT_UPI_ID?.trim() ?? '';
  return configured && isValidUpiVpa(configured) ? configured : null;
}

export function getConfiguredOwnerEmail(): string {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase() ?? '';
  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return email;
  }
  // Never fall back to a hardcoded default owner email.
  // In production, fail closed when OWNER_EMAIL is not explicitly configured.
  if (process.env.NODE_ENV === 'production') {
    return '';
  }
  try {
    const db = getDb();
    const row = db
      .prepare("SELECT email FROM users WHERE role = 'owner' ORDER BY updated_at DESC LIMIT 1")
      .get() as { email?: string } | undefined;
    const dbEmail = row?.email?.trim().toLowerCase() ?? '';
    return dbEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dbEmail) ? dbEmail : '';
  } catch {
    return '';
  }
}

function getEffectiveOwnerSecret(): string {
  const ownerPasscode = process.env.OWNER_PASSCODE?.trim() ?? '';
  if (process.env.NODE_ENV === 'production') {
    return ownerPasscode;
  }
  return ownerPasscode || (process.env.MERCHANT_ADMIN_KEY?.trim() ?? '');
}

export function isMerchantAdminKeyConfigured(): boolean {
  return Boolean(getEffectiveOwnerSecret());
}

export function verifyMerchantAdminKey(candidateKey: string): boolean {
  const expected = getEffectiveOwnerSecret();
  const candidate = candidateKey.trim();
  if (!expected || !candidate) return false;
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf8').digest();
  const candidateHash = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  return crypto.timingSafeEqual(expectedHash, candidateHash);
}

export function getPublicPaymentConfig(): PaymentConfigInfo {
  const payeePhone = getMerchantPaymentPhone();
  const payeeName = process.env.MERCHANT_PAYEE_NAME?.trim() || 'PRATIBHA PRO';
  const upiId = getMerchantUpiId();
  const upiUri = upiId
    ? buildUpiPaymentUri({
        upiId,
        payeeName,
        amountInr: PRO_MONTHLY_PRICE_INR,
        note: 'PRATIBHA PRO Monthly',
      })
    : null;

  return {
    payeePhone,
    payeeName,
    upiId,
    upiUri,
    razorpayConfigured: isLiveRazorpayConfigured(),
    razorpayAnnualSubscriptionConfigured: isRazorpaySubscriptionPlanConfigured('annual'),
    monthlyPriceInr: PRO_MONTHLY_PRICE_INR,
    annualPriceInr: PRO_ANNUAL_PRICE_INR,
  };
}
