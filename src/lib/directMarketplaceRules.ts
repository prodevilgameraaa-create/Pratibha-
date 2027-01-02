import type { FileScanStatus } from '../types/marketplace.ts';

export const DIRECT_PAYMENT_POLICY_NOTICE =
  "PRATIBHA connects buyers and sellers but does not collect, hold, verify or guarantee payments. Buyers and sellers arrange payment independently. Check the seller's identity and confirm payment directly with your payment provider. Do not rely on screenshots as proof of payment. Transactions are undertaken at your own risk.";

export const MAX_DELIVERY_FILE_BYTES = 15 * 1024 * 1024; // 15 MB per delivery file
export const MAX_DELIVERY_FILES_PER_SUBMISSION = 5;
export const MAX_PAYMENT_EVIDENCE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_DELIVERY_EXTENSIONS = new Set([
  '.pdf',
  '.pptx',
  '.ppt',
  '.docx',
  '.doc',
  '.xlsx',
  '.xls',
  '.csv',
  '.txt',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.zip',
  '.fig',
  '.mp4',
  '.mp3',
  '.wav',
]);

export const BLOCKED_EXECUTABLE_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.com',
  '.scr',
  '.pif',
  '.vbs',
  '.vbe',
  '.js',
  '.jse',
  '.wsf',
  '.wsh',
  '.ps1',
  '.sh',
  '.bash',
  '.zsh',
  '.app',
  '.dmg',
  '.pkg',
  '.deb',
  '.rpm',
  '.apk',
  '.jar',
  '.dll',
  '.so',
  '.dylib',
  '.sys',
  '.php',
  '.phtml',
  '.asp',
  '.aspx',
  '.jsp',
  '.py',
  '.rb',
  '.pl',
  '.html',
  '.htm',
  '.svg',
  '.hta',
  '.lnk',
  '.reg',
]);

export const ALLOWED_EVIDENCE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf']);

export const FILE_SCAN_LABELS: Record<FileScanStatus, string> = {
  scan_unavailable: 'SCAN UNAVAILABLE',
  clean: 'Scanned (Clean)',
  quarantined: 'Quarantined (Blocked)',
  blocked_type: 'Blocked File Type',
  error: 'Scan Error',
};

export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  submitted: 'Delivered (Awaiting Review)',
  accepted: 'Accepted by Buyer',
  revision_requested: 'Revision Requested',
};

/**
 * Checks whether a seller typed the `/final` delivery gateway command.
 */
export function isFinalDeliveryCommand(text: string): boolean {
  const trimmed = text.trim();
  return /^\/final(?:\s|$)/i.test(trimmed);
}

/**
 * Detects private contact details (phone numbers, emails, UPI handles, external messaging links)
 * to warn users or block automatic sharing when minor safeguards apply.
 */
export function detectContactInfoInMessage(text: string): {
  hasContactInfo: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  const value = text || '';

  // Email addresses
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(value)) {
    reasons.push('email address');
  }
  // Indian / international phone numbers (10+ digits with optional separators/+country code)
  const digitRuns = value.match(/(?:\+?\d[\s\-().]*){10,14}/g) ?? [];
  if (digitRuns.some((run) => run.replace(/\D/g, '').length >= 10)) {
    reasons.push('phone number');
  }
  // UPI handles (name@okaxis, name@ybl, name@ibl, name@paytm, etc.)
  if (/\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl)\b/i.test(value)) {
    reasons.push('UPI ID');
  }
  // Direct external chat/meeting links
  if (/(?:wa\.me|api\.whatsapp\.com|t\.me|telegram\.me|discord\.gg|instagram\.com)/i.test(value)) {
    reasons.push('external contact link');
  }

  return {
    hasContactInfo: reasons.length > 0,
    reasons,
  };
}

/**
 * Safe file extension extraction and double-extension check (e.g., invoice.pdf.exe).
 */
export function inspectFileNameSafety(fileName: string): {
  ok: boolean;
  safeName: string;
  extension: string;
  reason?: string;
} {
  const base = (fileName || 'file')
    .replace(/\\/g, '/')
    .split('/')
    .pop()!
    .trim();

  if (!base || base.length > 140) {
    return { ok: false, safeName: 'file', extension: '', reason: 'Invalid file name.' };
  }

  const sanitized = base.replace(/[^a-zA-Z0-9._ -]/g, '_').replace(/\.{2,}/g, '.');
  const parts = sanitized.toLowerCase().split('.');
  if (parts.length < 2) {
    return {
      ok: false,
      safeName: sanitized,
      extension: '',
      reason: 'File must have a valid supported extension (such as .pdf, .pptx, .png, or .zip).',
    };
  }

  const ext = `.${parts[parts.length - 1]}`;

  // Reject dangerous final extensions
  if (BLOCKED_EXECUTABLE_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      safeName: sanitized,
      extension: ext,
      reason: `Executable or script file type (${ext}) is strictly blocked for buyer safety.`,
    };
  }

  // Reject double extensions hiding an executable (e.g., report.exe.pdf)
  for (let i = 1; i < parts.length - 1; i++) {
    const innerExt = `.${parts[i]}`;
    if (BLOCKED_EXECUTABLE_EXTENSIONS.has(innerExt)) {
      return {
        ok: false,
        safeName: sanitized,
        extension: ext,
        reason: `Suspicious double extension (${innerExt}${ext}) detected and blocked.`,
      };
    }
  }

  return { ok: true, safeName: sanitized, extension: ext };
}

/**
 * Inspects raw file bytes for executable headers, EICAR test virus string,
 * and basic magic-byte signature verification for common allowed formats.
 */
export function inspectBufferSignatureSafety(params: {
  buffer: Uint8Array;
  extension: string;
  declaredMime: string;
}): {
  suspicious: boolean;
  signatureValid: boolean;
  detail: string;
  detectedType: string;
} {
  const buf = params.buffer;
  if (buf.length === 0) {
    return { suspicious: true, signatureValid: false, detail: 'Empty file buffer.', detectedType: 'empty' };
  }

  // 1. EICAR standard antivirus test string detection (safe test vector)
  const headAscii = new TextDecoder('latin1').decode(buf.subarray(0, Math.min(buf.length, 4096)));
  if (headAscii.includes('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*')) {
    return {
      suspicious: true,
      signatureValid: false,
      detail: 'Test malware signature (EICAR) detected — file automatically quarantined.',
      detectedType: 'eicar-test',
    };
  }

  // 2. Reject disguised executable binary headers regardless of extension
  // Windows PE / DOS MZ executable
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) {
    return {
      suspicious: true,
      signatureValid: false,
      detail: 'Windows executable binary signature (MZ) detected inside uploaded file.',
      detectedType: 'executable-mz',
    };
  }
  // Linux ELF binary
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return {
      suspicious: true,
      signatureValid: false,
      detail: 'ELF executable binary signature detected inside uploaded file.',
      detectedType: 'executable-elf',
    };
  }
  // macOS Mach-O binaries
  if (
    buf.length >= 4 &&
    ((buf[0] === 0xfe && buf[1] === 0xed && buf[2] === 0xfa && (buf[3] === 0xce || buf[3] === 0xcf)) ||
      (buf[0] === 0xcf && buf[1] === 0xfa && buf[2] === 0xed && buf[3] === 0xfe) ||
      (buf[0] === 0xca && buf[1] === 0xfe && buf[2] === 0xba && buf[3] === 0xbe))
  ) {
    return {
      suspicious: true,
      signatureValid: false,
      detail: 'Mach-O / Java class executable signature detected inside uploaded file.',
      detectedType: 'executable-macho',
    };
  }
  // Shebang script masquerading as text/document
  if (headAscii.startsWith('#!/')) {
    return {
      suspicious: true,
      signatureValid: false,
      detail: 'Shell/script shebang header detected inside uploaded file.',
      detectedType: 'script-shebang',
    };
  }
  // HTML/SVG active script payloads inside disguised files
  if (/^\s*(?:<!doctype\s+html|<html|<script|<svg)/i.test(headAscii) && params.extension !== '.md') {
    return {
      suspicious: true,
      signatureValid: false,
      detail: 'HTML or SVG markup detected inside a non-markup file type.',
      detectedType: 'active-markup',
    };
  }

  // 3. Verify expected file signatures for common formats
  const ext = params.extension.toLowerCase();
  const matchesPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const matchesJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const matchesGif = buf.length >= 4 && headAscii.startsWith('GIF8');
  const matchesWebp = buf.length >= 12 && headAscii.slice(0, 4) === 'RIFF' && headAscii.slice(8, 12) === 'WEBP';
  const matchesPdf = buf.length >= 5 && headAscii.startsWith('%PDF-');
  const matchesZip = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07);
  const matchesOle = buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  const matchesMp3 = buf.length >= 3 && (headAscii.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0));
  const matchesWav = buf.length >= 12 && headAscii.slice(0, 4) === 'RIFF' && headAscii.slice(8, 12) === 'WAVE';
  const matchesMp4 = buf.length >= 12 && headAscii.slice(4, 8) === 'ftyp';

  if (ext === '.png') {
    return matchesPng
      ? { suspicious: false, signatureValid: true, detail: 'PNG signature verified.', detectedType: 'image/png' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match PNG signature.', detectedType: 'mismatch' };
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return matchesJpeg
      ? { suspicious: false, signatureValid: true, detail: 'JPEG signature verified.', detectedType: 'image/jpeg' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match JPEG signature.', detectedType: 'mismatch' };
  }
  if (ext === '.gif') {
    return matchesGif
      ? { suspicious: false, signatureValid: true, detail: 'GIF signature verified.', detectedType: 'image/gif' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match GIF signature.', detectedType: 'mismatch' };
  }
  if (ext === '.webp') {
    return matchesWebp
      ? { suspicious: false, signatureValid: true, detail: 'WebP signature verified.', detectedType: 'image/webp' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match WebP signature.', detectedType: 'mismatch' };
  }
  if (ext === '.pdf') {
    return matchesPdf
      ? { suspicious: false, signatureValid: true, detail: 'PDF signature verified.', detectedType: 'application/pdf' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match PDF signature.', detectedType: 'mismatch' };
  }
  if (ext === '.zip' || ext === '.pptx' || ext === '.docx' || ext === '.xlsx' || ext === '.fig') {
    return matchesZip
      ? { suspicious: false, signatureValid: true, detail: 'Archive/OpenXML signature verified.', detectedType: 'application/zip' }
      : { suspicious: true, signatureValid: false, detail: `File bytes do not match expected ${ext} archive signature.`, detectedType: 'mismatch' };
  }
  if (ext === '.ppt' || ext === '.doc' || ext === '.xls') {
    return matchesOle
      ? { suspicious: false, signatureValid: true, detail: 'Legacy Office OLE signature verified.', detectedType: 'application/msword' }
      : { suspicious: true, signatureValid: false, detail: `File bytes do not match expected ${ext} document signature.`, detectedType: 'mismatch' };
  }
  if (ext === '.mp4') {
    return matchesMp4
      ? { suspicious: false, signatureValid: true, detail: 'MP4 signature verified.', detectedType: 'video/mp4' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match MP4 signature.', detectedType: 'mismatch' };
  }
  if (ext === '.mp3') {
    return matchesMp3
      ? { suspicious: false, signatureValid: true, detail: 'MP3 signature verified.', detectedType: 'audio/mpeg' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match MP3 signature.', detectedType: 'mismatch' };
  }
  if (ext === '.wav') {
    return matchesWav
      ? { suspicious: false, signatureValid: true, detail: 'WAV signature verified.', detectedType: 'audio/wav' }
      : { suspicious: true, signatureValid: false, detail: 'File bytes do not match WAV signature.', detectedType: 'mismatch' };
  }
  if (ext === '.txt' || ext === '.md' || ext === '.csv') {
    // Reject obvious binary NUL bytes inside plain text files
    const hasNull = buf.subarray(0, Math.min(buf.length, 4096)).includes(0x00);
    return hasNull
      ? { suspicious: true, signatureValid: false, detail: 'Binary data detected inside plain-text file.', detectedType: 'binary-in-text' }
      : { suspicious: false, signatureValid: true, detail: 'Plain-text check passed.', detectedType: params.declaredMime || 'text/plain' };
  }

  return {
    suspicious: true,
    signatureValid: false,
    detail: `Unsupported extension ${ext}.`,
    detectedType: 'unsupported',
  };
}

/**
 * Generates transparent advisory flags on optional UNVERIFIED payment evidence uploads.
 * NEVER certifies a payment as genuine.
 */
export function buildPaymentEvidenceAdvisoryFlags(params: {
  sizeBytes: number;
  isDuplicateHash: boolean;
  scanStatus: FileScanStatus;
  note: string;
}): string[] {
  const flags: string[] = [];
  if (params.sizeBytes < 8_000) {
    flags.push('Very small file size — inspect carefully for cropped or incomplete evidence.');
  }
  if (params.isDuplicateHash) {
    flags.push('Exact same file was previously uploaded in another conversation (possible reuse).');
  }
  if (params.scanStatus === 'quarantined' || params.scanStatus === 'blocked_type') {
    flags.push('Uploaded file triggered a security warning and was quarantined.');
  }
  if (/\b(edited|sample|mock|demo|test|fake)\b/i.test(params.note)) {
    flags.push('Uploader note contains terms suggesting sample or edited material.');
  }
  return flags;
}
