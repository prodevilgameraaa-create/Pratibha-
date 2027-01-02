import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, getResolvedDbPaths } from './db.ts';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_EXTENSIONS = new Map<string, string>([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const ALLOWED_PURPOSES = new Set([
  'website-image',
  'profile-image',
  'portfolio-project',
  'learning-resource',
  'marketplace-preview',
]);

export interface UploadedAssetRecord {
  id: string;
  purpose: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export function getUploadsDirectory(): string {
  const override = process.env.UPLOAD_STORAGE_DIR?.trim();
  if (override) return path.resolve(override);
  const { dataDir } = getResolvedDbPaths();
  return path.join(dataDir, 'uploads');
}

function ensureUploadsDir(): string {
  const dir = getUploadsDirectory();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function detectImageMagicMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // GIF: 47 49 46 38
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'image/gif';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function resolveSafeAssetFilePath(storedName: string): string | null {
  const clean = path.basename(storedName).trim();
  if (!clean || clean !== storedName || !/^[a-zA-Z0-9._-]+$/.test(clean)) {
    return null;
  }
  const baseDir = ensureUploadsDir();
  const resolved = path.resolve(baseDir, clean);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function saveUploadedImageAsset(params: {
  ownerActorKey: string;
  ownerUserId?: string | null;
  purpose?: string;
  originalName: string;
  dataUrl: string;
}): { ok: true; asset: UploadedAssetRecord } | { ok: false; status: number; code: string; error: string } {
  const match = params.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_DATA_URL',
      error: 'Please upload a valid PNG, JPEG, WebP, or GIF image.',
    };
  }

  const declaredMime = match[1].toLowerCase();
  const ext = ALLOWED_MIME_EXTENSIONS.get(declaredMime);
  if (!ext) {
    return {
      ok: false,
      status: 400,
      code: 'UNSUPPORTED_FILE_TYPE',
      error: 'Only PNG, JPEG, WebP, and GIF images are allowed.',
    };
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) {
    return { ok: false, status: 400, code: 'EMPTY_FILE', error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      status: 413,
      code: 'FILE_TOO_LARGE',
      error: 'Image exceeds the 5 MB upload limit.',
    };
  }

  const detectedMime = detectImageMagicMime(buffer);
  if (!detectedMime || detectedMime !== declaredMime) {
    return {
      ok: false,
      status: 400,
      code: 'FILE_SIGNATURE_MISMATCH',
      error: 'Uploaded file contents do not match the declared image format.',
    };
  }

  const safePurpose = params.purpose && ALLOWED_PURPOSES.has(params.purpose)
    ? params.purpose
    : 'website-image';
  const id = `ast_${crypto.randomBytes(8).toString('hex')}`;
  const storedName = `${id}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const filePath = resolveSafeAssetFilePath(storedName);
  if (!filePath) {
    return { ok: false, status: 500, code: 'STORAGE_PATH_ERROR', error: 'Unable to determine safe storage path.' };
  }

  fs.writeFileSync(filePath, buffer, { mode: 0o600 });

  const safeOriginalName = path.basename(params.originalName || `image${ext}`).replace(/[^a-zA-Z0-9._ -]/g, '').slice(0, 80) || `image${ext}`;
  const publicUrl = `/api/assets/file/${storedName}`;
  const createdAt = new Date().toISOString();

  const db = getDb();
  db.prepare(`
    INSERT INTO uploaded_assets (
      id, owner_actor_key, owner_user_id, purpose, original_name,
      stored_name, mime_type, size_bytes, public_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.ownerActorKey,
    params.ownerUserId ?? null,
    safePurpose,
    safeOriginalName,
    storedName,
    detectedMime,
    buffer.length,
    publicUrl,
    createdAt,
  );

  return {
    ok: true,
    asset: {
      id,
      purpose: safePurpose,
      originalName: safeOriginalName,
      storedName,
      mimeType: detectedMime,
      sizeBytes: buffer.length,
      url: publicUrl,
      createdAt,
    },
  };
}

export function listAssetsForOwner(ownerActorKey: string, purpose?: string): UploadedAssetRecord[] {
  const db = getDb();
  const rows = (
    purpose && ALLOWED_PURPOSES.has(purpose)
      ? db
          .prepare(
            `SELECT * FROM uploaded_assets WHERE owner_actor_key = ? AND purpose = ? ORDER BY created_at DESC LIMIT 120`,
          )
          .all(ownerActorKey, purpose)
      : db
          .prepare(
            `SELECT * FROM uploaded_assets WHERE owner_actor_key = ? ORDER BY created_at DESC LIMIT 120`,
          )
          .all(ownerActorKey)
  ) as Array<{
    id: string;
    purpose: string;
    original_name: string;
    stored_name: string;
    mime_type: string;
    size_bytes: number;
    public_url: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    purpose: r.purpose,
    originalName: r.original_name,
    storedName: r.stored_name,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    url: r.public_url,
    createdAt: r.created_at,
  }));
}

export function getAssetMetadataByStoredName(storedName: string): {
  id: string;
  storedName: string;
  mimeType: string;
  purpose: string;
  ownerActorKey: string;
} | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT id, stored_name, mime_type, purpose, owner_actor_key FROM uploaded_assets WHERE stored_name = ? LIMIT 1`)
    .get(storedName) as
    | { id: string; stored_name: string; mime_type: string; purpose: string; owner_actor_key: string }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    storedName: row.stored_name,
    mimeType: row.mime_type,
    purpose: row.purpose,
    ownerActorKey: row.owner_actor_key,
  };
}

export function deleteUploadedAsset(params: {
  assetId: string;
  ownerActorKey: string;
  isOwnerAdmin?: boolean;
}): { ok: true } | { ok: false; status: number; code: string; error: string } {
  const db = getDb();
  const row = db
    .prepare(`SELECT id, stored_name, owner_actor_key FROM uploaded_assets WHERE id = ? LIMIT 1`)
    .get(params.assetId) as
    | { id: string; stored_name: string; owner_actor_key: string }
    | undefined;
  if (!row) {
    return { ok: false, status: 404, code: 'ASSET_NOT_FOUND', error: 'Asset not found.' };
  }
  if (!params.isOwnerAdmin && row.owner_actor_key !== params.ownerActorKey) {
    return { ok: false, status: 403, code: 'FORBIDDEN', error: 'You do not have permission to delete this asset.' };
  }

  db.prepare(`DELETE FROM uploaded_assets WHERE id = ?`).run(row.id);
  const filePath = resolveSafeAssetFilePath(row.stored_name);
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup error after DB removal
    }
  }
  return { ok: true };
}
