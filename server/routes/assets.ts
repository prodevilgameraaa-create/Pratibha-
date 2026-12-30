import fs from 'node:fs';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import {
  deleteUploadedAsset,
  getAssetMetadataByStoredName,
  listAssetsForOwner,
  resolveSafeAssetFilePath,
  saveUploadedImageAsset,
} from '../services/assetStorageService.ts';
import { getOrCreateSubscriberSession } from '../services/subscriptionStore.ts';

export const assetsRouter = Router();

const uploadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
  message: 'Too many file uploads. Please wait a minute before uploading again.',
});

async function resolveActor(req: Request, res: Response): Promise<{
  actorKey: string;
  userId: string | null;
  isOwner: boolean;
}> {
  const authUser = getAuthenticatedUserFromRequest(req);
  const { record } = await getOrCreateSubscriberSession(req, res);
  const actorKey = authUser?.id ? `user:${authUser.id}` : `sub:${record.subscriberId}`;
  return {
    actorKey,
    userId: authUser?.id ?? null,
    isOwner: authUser?.role === 'owner',
  };
}

assetsRouter.get('/assets', async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const purpose = typeof req.query.purpose === 'string' ? req.query.purpose : undefined;
    const assets = listAssetsForOwner(actor.actorKey, purpose);
    res.json({ ok: true, assets });
  } catch {
    res.status(500).json({ ok: false, code: 'ASSETS_LIST_FAILED', error: 'Unable to load uploaded assets.' });
  }
});

assetsRouter.post('/assets/upload', uploadLimiter, async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const body = (req.body ?? {}) as {
      dataUrl?: unknown;
      fileName?: unknown;
      purpose?: unknown;
    };
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName : 'upload.png';
    const purpose = typeof body.purpose === 'string' ? body.purpose : 'website-image';

    const saved = saveUploadedImageAsset({
      ownerActorKey: actor.actorKey,
      ownerUserId: actor.userId,
      purpose,
      originalName: fileName,
      dataUrl,
    });
    if (!saved.ok) {
      const fail = saved as { ok: false; status: number; code: string; error: string };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }

    res.status(201).json({ ok: true, asset: saved.asset });
  } catch {
    res.status(500).json({ ok: false, code: 'UPLOAD_FAILED', error: 'Unable to store uploaded file.' });
  }
});

assetsRouter.get('/assets/file/:storedName', async (req: Request, res: Response) => {
  const rawName = String(req.params.storedName || '');
  const filePath = resolveSafeAssetFilePath(rawName);
  if (!filePath) {
    res.status(400).json({ ok: false, code: 'INVALID_ASSET_NAME', error: 'Invalid asset filename.' });
    return;
  }

  const meta = getAssetMetadataByStoredName(rawName);
  if (!meta) {
    res.status(404).json({ ok: false, code: 'ASSET_NOT_FOUND', error: 'Asset not found.' });
    return;
  }

  // Non-website private learning resources require owner/uploader access
  if (meta.purpose === 'learning-resource') {
    const actor = await resolveActor(req, res);
    if (!actor.isOwner && actor.actorKey !== meta.ownerActorKey) {
      res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'Unauthorized asset access.' });
      return;
    }
  }

  if (!fs.existsSync(filePath)) {
    res.status(404).json({ ok: false, code: 'FILE_MISSING', error: 'Stored file is no longer available on disk.' });
    return;
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', meta.mimeType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  fs.createReadStream(filePath).pipe(res);
});

assetsRouter.delete('/assets/:id', async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const result = deleteUploadedAsset({
      assetId: String(req.params.id || ''),
      ownerActorKey: actor.actorKey,
      isOwnerAdmin: actor.isOwner,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; code: string; error: string };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, code: 'ASSET_DELETE_FAILED', error: 'Unable to delete asset.' });
  }
});
