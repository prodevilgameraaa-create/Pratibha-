import { Router } from 'express';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import type {
  MarketplaceReportReason,
  MarketplaceReportStatus,
  MarketplaceReportTargetType,
  MarketplaceSellerStatus,
} from '../../src/types/marketplace.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import {
  acknowledgeDirectPaymentPolicy,
  getConversationDetailForParticipant,
  getDirectMarketplacePolicy,
  getUnreadCountsForUser,
  inspectReportedConversationAsOwner,
  issueUserWarningAsOwner,
  listConversationsForUser,
  listNotificationsForUser,
  markAllNotificationsRead,
  recordMarketplaceAuditLog,
  resolveAuthorizedDeliveryFileDownload,
  respondToDelivery,
  reviewAnyModerationReportAsOwner,
  sendConversationMessage,
  startOrGetConversation,
  submitFinalDelivery,
  submitModerationReport,
  toggleBlockUser,
  updateConversationAgreedPrice,
  updateFileQuarantineAsOwner,
  uploadPaymentEvidence,
  type RawUploadedFileInput,
} from '../services/directMarketplaceService.ts';
import {
  createEnquiry,
  createSellerListing,
  deleteSellerListing,
  getOwnerMarketplaceOverview,
  getPublicCreatorByHandle,
  getPublicListingBySlug,
  getSellerDashboardPayload,
  getShopHomePayload,
  listEnquiriesForBuyer,
  listMarketplaceCategories,
  listPublicCreators,
  listWishlistForUser,
  moderateListingAsOwner,
  replyToSellerEnquiry,
  searchPublicListings,
  submitListingReport,
  toggleWishlistItem,
  updateCreatorAsOwner,
  updateSellerListing,
  upsertCategoryAsOwner,
  upsertCreatorProfileForUser,
} from '../services/marketplaceService.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const marketplaceRouter = Router();

const shopWriteLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 50,
  message: 'Too many marketplace requests. Please wait a moment and try again.',
});

const shopOwnerLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 80,
});

// Higher JSON limit strictly for /final delivery & evidence uploads (base64 overhead)
const deliveryJsonParser = express.json({ limit: '28mb' });

const SAFE_DOWNLOAD_MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.zip': 'application/zip',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.doc': 'application/msword',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.xls': 'application/vnd.ms-excel',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

function getSafeDownloadContentType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return SAFE_DOWNLOAD_MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

function requireAuthenticatedUser(req: Request, res: Response) {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    res.status(401).json({
      ok: false,
      code: 'AUTH_REQUIRED',
      error: 'Please sign in to your PRATIBHA account to continue.',
    });
    return null;
  }
  return user;
}

// =========================================================================
// PUBLIC SHOP ENDPOINTS
// =========================================================================

marketplaceRouter.get('/shop/home', (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, data: getShopHomePayload() });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load PRATIBHA Shop right now.' });
  }
});

marketplaceRouter.get('/shop/policy', (_req: Request, res: Response) => {
  res.json({ ok: true, policy: getDirectMarketplacePolicy() });
});

marketplaceRouter.get('/shop/categories', (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, categories: listMarketplaceCategories(false) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load marketplace categories.' });
  }
});

marketplaceRouter.get('/shop/listings', (req: Request, res: Response) => {
  try {
    const minPrice =
      req.query.minPrice !== undefined && req.query.minPrice !== ''
        ? Number(req.query.minPrice)
        : undefined;
    const maxPrice =
      req.query.maxPrice !== undefined && req.query.maxPrice !== ''
        ? Number(req.query.maxPrice)
        : undefined;
    const listings = searchPublicListings({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      categorySlug: typeof req.query.category === 'string' ? req.query.category : undefined,
      productType: typeof req.query.type === 'string' ? req.query.type : undefined,
      availability: typeof req.query.availability === 'string' ? req.query.availability : undefined,
      minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : 48,
    });
    res.json({ ok: true, listings });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to search marketplace listings.' });
  }
});

marketplaceRouter.get('/shop/listings/:slug', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUserFromRequest(req);
    const result = getPublicListingBySlug(
      String(req.params.slug || ''),
      user?.id ?? null,
      user?.role === 'owner',
    );
    if (!result) {
      res.status(404).json({ ok: false, error: 'Listing not found or not yet published.' });
      return;
    }
    res.json({ ok: true, ...result });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load listing details.' });
  }
});

marketplaceRouter.get('/shop/creators', (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, creators: listPublicCreators(48) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load creator directory.' });
  }
});

marketplaceRouter.get('/shop/creators/:handle', (req: Request, res: Response) => {
  try {
    const result = getPublicCreatorByHandle(String(req.params.handle || ''));
    if (!result) {
      res.status(404).json({ ok: false, error: 'Creator profile not found.' });
      return;
    }
    res.json({ ok: true, ...result });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load creator profile.' });
  }
});

marketplaceRouter.post('/shop/listings/:id/report', shopWriteLimiter, (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUserFromRequest(req);
    const body = (req.body ?? {}) as { reason?: unknown; details?: unknown };
    const result = submitListingReport({
      listingId: String(req.params.id || ''),
      reporterUserId: user?.id ?? null,
      reason: String(body.reason ?? 'other') as MarketplaceReportReason,
      details: typeof body.details === 'string' ? body.details : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.status(201).json({ ok: true, reportId: result.reportId });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to submit listing report.' });
  }
});

// =========================================================================
// DIRECT BUYER-SELLER MESSAGING, /FINAL DELIVERY & FILE SECURITY
// =========================================================================

marketplaceRouter.get('/shop/messages/unread-count', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    res.json({ ok: true, ...getUnreadCountsForUser(user.id) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load unread counts.' });
  }
});

marketplaceRouter.get('/shop/notifications', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    res.json({ ok: true, notifications: listNotificationsForUser(user.id) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load notifications.' });
  }
});

marketplaceRouter.post('/shop/notifications/read-all', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    markAllNotificationsRead(user.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to mark notifications as read.' });
  }
});

marketplaceRouter.get('/shop/conversations', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    res.json({ ok: true, conversations: listConversationsForUser(user.id) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load conversations.' });
  }
});

marketplaceRouter.post('/shop/conversations/start', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { listingId?: unknown; initialMessage?: unknown };
    const result = startOrGetConversation({
      buyerUserId: user.id,
      listingId: String(body.listingId ?? ''),
      initialMessage: typeof body.initialMessage === 'string' ? body.initialMessage : undefined,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.status(result.created ? 201 : 200).json(result);
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to start conversation.' });
  }
});

marketplaceRouter.get('/shop/conversations/:id', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const result = getConversationDetailForParticipant({
      conversationId: String(req.params.id || ''),
      userId: user.id,
      isModerator: false,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, detail: result.detail });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load conversation.' });
  }
});

marketplaceRouter.post('/shop/conversations/:id/messages', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { body?: unknown };
    const result = sendConversationMessage({
      conversationId: String(req.params.id || ''),
      senderUserId: user.id,
      body: typeof body.body === 'string' ? body.body : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; code?: string; error: string };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }
    if (result.triggerFinalGateway) {
      res.json({ ok: true, triggerFinalGateway: true });
      return;
    }
    res.status(201).json({ ok: true, triggerFinalGateway: false, message: result.message });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to send message.' });
  }
});

marketplaceRouter.post('/shop/conversations/:id/acknowledge', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const result = acknowledgeDirectPaymentPolicy({
      conversationId: String(req.params.id || ''),
      userId: user.id,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, conversation: result.conversation });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to save policy acknowledgement.' });
  }
});

marketplaceRouter.put('/shop/conversations/:id/agreed-price', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { agreedPriceInr?: unknown };
    const result = updateConversationAgreedPrice({
      conversationId: String(req.params.id || ''),
      userId: user.id,
      agreedPriceInr: Number(body.agreedPriceInr),
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, conversation: result.conversation });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to update discussed price.' });
  }
});

marketplaceRouter.post(
  '/shop/conversations/:id/deliveries',
  shopWriteLimiter,
  deliveryJsonParser,
  async (req: Request, res: Response) => {
    const user = requireAuthenticatedUser(req, res);
    if (!user) return;
    try {
      const body = (req.body ?? {}) as {
        description?: unknown;
        files?: Array<{ originalName?: unknown; mimeType?: unknown; base64Data?: unknown }>;
      };
      const files: RawUploadedFileInput[] = Array.isArray(body.files)
        ? body.files.map((f) => ({
            originalName: typeof f?.originalName === 'string' ? f.originalName : 'file',
            mimeType: typeof f?.mimeType === 'string' ? f.mimeType : 'application/octet-stream',
            base64Data: typeof f?.base64Data === 'string' ? f.base64Data : '',
          }))
        : [];

      const result = await submitFinalDelivery({
        conversationId: String(req.params.id || ''),
        sellerUserId: user.id,
        description: typeof body.description === 'string' ? body.description : '',
        files,
      });
      if (!result.ok) {
        const fail = result as { ok: false; status: number; code?: string; error: string };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }
      res.status(201).json({
        ok: true,
        delivery: result.delivery,
        quarantinedFilesCount: result.quarantinedFilesCount,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to submit delivery right now.' });
    }
  },
);

marketplaceRouter.post('/shop/deliveries/:id/respond', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { decision?: unknown; note?: unknown };
    if (body.decision !== 'accept' && body.decision !== 'request_revision') {
      res.status(400).json({
        ok: false,
        error: 'Decision must be either "accept" or "request_revision".',
      });
      return;
    }
    const result = respondToDelivery({
      deliveryId: String(req.params.id || ''),
      buyerUserId: user.id,
      decision: body.decision,
      note: typeof body.note === 'string' ? body.note : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, deliveryStatus: result.deliveryStatus });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to record delivery response.' });
  }
});

marketplaceRouter.get('/shop/deliveries/files/:fileId', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const result = resolveAuthorizedDeliveryFileDownload({
      fileId: String(req.params.fileId || ''),
      userId: user.id,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    const safeHeaderName = result.fileName.replace(/["\\\r\n]/g, '_');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', getSafeDownloadContentType(result.fileName));
    res.setHeader('Content-Disposition', `attachment; filename="${safeHeaderName}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    const stream = fs.createReadStream(result.filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: 'Unable to read stored file.' });
      } else {
        res.end();
      }
    });
    stream.pipe(res);
  } catch {
    if (!res.headersSent) {
      res.status(500).json({ ok: false, error: 'Unable to download file.' });
    }
  }
});

marketplaceRouter.post(
  '/shop/conversations/:id/evidence',
  shopWriteLimiter,
  deliveryJsonParser,
  async (req: Request, res: Response) => {
    const user = requireAuthenticatedUser(req, res);
    if (!user) return;
    try {
      const body = (req.body ?? {}) as {
        note?: unknown;
        file?: { originalName?: unknown; mimeType?: unknown; base64Data?: unknown } | null;
      };
      const fileInput: RawUploadedFileInput | null =
        body.file && typeof body.file === 'object'
          ? {
              originalName: typeof body.file.originalName === 'string' ? body.file.originalName : 'evidence.png',
              mimeType: typeof body.file.mimeType === 'string' ? body.file.mimeType : 'image/png',
              base64Data: typeof body.file.base64Data === 'string' ? body.file.base64Data : '',
            }
          : null;

      const result = await uploadPaymentEvidence({
        conversationId: String(req.params.id || ''),
        userId: user.id,
        note: typeof body.note === 'string' ? body.note : '',
        file: fileInput,
      });
      if (!result.ok) {
        const fail = result as { ok: false; status: number; error: string };
        res.status(fail.status).json({ ok: false, error: fail.error });
        return;
      }
      res.status(201).json({ ok: true, evidence: result.evidence });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to upload payment evidence right now.' });
    }
  },
);

marketplaceRouter.post('/shop/users/:userId/block', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { reason?: unknown };
    const result = toggleBlockUser({
      blockerUserId: user.id,
      blockedUserId: String(req.params.userId || ''),
      reason: typeof body.reason === 'string' ? body.reason : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, blocked: result.blocked });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to update block status.' });
  }
});

marketplaceRouter.post('/shop/reports', shopWriteLimiter, (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUserFromRequest(req);
    const body = (req.body ?? {}) as {
      targetType?: unknown;
      listingId?: unknown;
      conversationId?: unknown;
      messageId?: unknown;
      reportedUserId?: unknown;
      fileId?: unknown;
      reason?: unknown;
      details?: unknown;
    };
    const result = submitModerationReport({
      targetType: String(body.targetType ?? 'listing') as MarketplaceReportTargetType,
      listingId: typeof body.listingId === 'string' ? body.listingId : null,
      conversationId: typeof body.conversationId === 'string' ? body.conversationId : null,
      messageId: typeof body.messageId === 'string' ? body.messageId : null,
      reportedUserId: typeof body.reportedUserId === 'string' ? body.reportedUserId : null,
      fileId: typeof body.fileId === 'string' ? body.fileId : null,
      reporterUserId: user?.id ?? null,
      reason: String(body.reason ?? 'other') as MarketplaceReportReason,
      details: typeof body.details === 'string' ? body.details : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.status(201).json({ ok: true, reportId: result.reportId });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to submit moderation report.' });
  }
});

// =========================================================================
// BUYER WISHLIST & LEGACY ENQUIRIES
// =========================================================================

marketplaceRouter.get('/shop/wishlist', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    res.json({ ok: true, listings: listWishlistForUser(user.id) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load saved items.' });
  }
});

marketplaceRouter.post('/shop/wishlist/toggle', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { listingId?: unknown };
    const result = toggleWishlistItem(user.id, String(body.listingId ?? ''));
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, wishlisted: result.wishlisted });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to update saved list.' });
  }
});

marketplaceRouter.get('/shop/enquiries/buyer', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    res.json({ ok: true, enquiries: listEnquiriesForBuyer(user.id) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load enquiries.' });
  }
});

marketplaceRouter.post('/shop/enquiries', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { listingId?: unknown; subject?: unknown; message?: unknown };
    const result = createEnquiry({
      buyerUserId: user.id,
      listingId: String(body.listingId ?? ''),
      subject: typeof body.subject === 'string' ? body.subject : '',
      message: typeof body.message === 'string' ? body.message : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.status(201).json({ ok: true, enquiry: result.enquiry });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to submit enquiry.' });
  }
});

// =========================================================================
// SELLER DASHBOARD ENDPOINTS (AUTHENTICATED + STRICT OWNERSHIP)
// =========================================================================

marketplaceRouter.get('/shop/seller/dashboard', (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    res.json({ ok: true, data: getSellerDashboardPayload(user.id) });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load seller dashboard.' });
  }
});

marketplaceRouter.put('/shop/seller/profile', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = upsertCreatorProfileForUser(user.id, body);
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, profile: result.profile });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to save creator profile.' });
  }
});

marketplaceRouter.post('/shop/seller/listings', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = createSellerListing(user.id, user.email, body);
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.status(201).json({ ok: true, listing: result.listing });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to create listing.' });
  }
});

marketplaceRouter.put('/shop/seller/listings/:id', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = updateSellerListing(user.id, user.email, String(req.params.id || ''), body);
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({
      ok: true,
      listing: result.listing,
      reSubmittedForReview: result.reSubmittedForReview,
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to update listing.' });
  }
});

marketplaceRouter.delete('/shop/seller/listings/:id', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const result = deleteSellerListing(user.id, String(req.params.id || ''));
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to delete listing.' });
  }
});

marketplaceRouter.post('/shop/seller/enquiries/:id/reply', shopWriteLimiter, (req: Request, res: Response) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  try {
    const body = (req.body ?? {}) as { reply?: unknown; close?: unknown };
    const result = replyToSellerEnquiry({
      sellerUserId: user.id,
      enquiryId: String(req.params.id || ''),
      reply: typeof body.reply === 'string' ? body.reply : '',
      close: body.close === true,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, enquiry: result.enquiry });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to reply to enquiry.' });
  }
});

// =========================================================================
// OWNER / ADMIN MODERATION ENDPOINTS (AUDIT-LOGGED)
// =========================================================================

marketplaceRouter.get('/owner/shop/overview', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    res.json({ ok: true, overview: getOwnerMarketplaceOverview() });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to load marketplace overview.' });
  }
});

marketplaceRouter.post('/owner/shop/listings/:id/moderate', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const body = (req.body ?? {}) as { action?: unknown; note?: unknown };
    const action = String(body.action ?? '') as
      | 'approve'
      | 'reject'
      | 'suspend'
      | 'restore'
      | 'feature'
      | 'unfeature'
      | 'remove';
    const result = moderateListingAsOwner({
      listingId: String(req.params.id || ''),
      reviewerEmail: session.ownerEmail,
      action,
      note: typeof body.note === 'string' ? body.note : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    recordMarketplaceAuditLog({
      actorEmail: session.ownerEmail,
      action: `listing_${action}`,
      targetType: 'listing',
      targetId: String(req.params.id || ''),
      summary: `Applied "${action}" to listing.${typeof body.note === 'string' && body.note.trim() ? ` Note: ${body.note.trim()}` : ''}`,
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to moderate listing.' });
  }
});

marketplaceRouter.post('/owner/shop/reports/:id/review', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const body = (req.body ?? {}) as { status?: unknown; resolutionNote?: unknown };
    const result = reviewAnyModerationReportAsOwner({
      reportId: String(req.params.id || ''),
      reviewerEmail: session.ownerEmail,
      status: String(body.status ?? 'reviewing') as MarketplaceReportStatus,
      resolutionNote: typeof body.resolutionNote === 'string' ? body.resolutionNote : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to review report.' });
  }
});

marketplaceRouter.get('/owner/shop/conversations/:id/inspect', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const result = inspectReportedConversationAsOwner({
      conversationId: String(req.params.id || ''),
      reviewerEmail: session.ownerEmail,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true, detail: result.detail });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to inspect conversation.' });
  }
});

marketplaceRouter.put('/owner/shop/files/:fileId/quarantine', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const body = (req.body ?? {}) as { quarantined?: unknown; note?: unknown };
    const result = updateFileQuarantineAsOwner({
      fileId: String(req.params.fileId || ''),
      reviewerEmail: session.ownerEmail,
      quarantined: body.quarantined !== false,
      note: typeof body.note === 'string' ? body.note : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to update file quarantine status.' });
  }
});

marketplaceRouter.post('/owner/shop/users/:userId/warn', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const body = (req.body ?? {}) as { reason?: unknown };
    const result = issueUserWarningAsOwner({
      userId: String(req.params.userId || ''),
      reviewerEmail: session.ownerEmail,
      reason: typeof body.reason === 'string' ? body.reason : '',
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to issue warning.' });
  }
});

marketplaceRouter.put('/owner/shop/creators/:userId', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const body = (req.body ?? {}) as {
      isVerified?: unknown;
      sellerStatus?: unknown;
      guardianVerified?: unknown;
    };
    const result = updateCreatorAsOwner({
      creatorUserId: String(req.params.userId || ''),
      isVerified: typeof body.isVerified === 'boolean' ? body.isVerified : undefined,
      sellerStatus:
        body.sellerStatus === 'active' || body.sellerStatus === 'suspended'
          ? (body.sellerStatus as MarketplaceSellerStatus)
          : undefined,
      guardianVerified:
        typeof body.guardianVerified === 'boolean' ? body.guardianVerified : undefined,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    recordMarketplaceAuditLog({
      actorEmail: session.ownerEmail,
      action: 'creator_updated',
      targetType: 'creator',
      targetId: String(req.params.userId || ''),
      summary: `Updated creator flags: verified=${body.isVerified ?? 'unchanged'}, status=${body.sellerStatus ?? 'unchanged'}, guardian=${body.guardianVerified ?? 'unchanged'}.`,
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to update creator.' });
  }
});

marketplaceRouter.post('/owner/shop/categories', shopOwnerLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;
  try {
    const body = (req.body ?? {}) as {
      id?: unknown;
      name?: unknown;
      slug?: unknown;
      description?: unknown;
      iconKey?: unknown;
      displayOrder?: unknown;
      isActive?: unknown;
    };
    const result = upsertCategoryAsOwner({
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined,
      name: typeof body.name === 'string' ? body.name : '',
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      iconKey: typeof body.iconKey === 'string' ? body.iconKey : undefined,
      displayOrder: body.displayOrder !== undefined ? Number(body.displayOrder) : undefined,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
    });
    if (!result.ok) {
      const fail = result as { ok: false; status: number; error: string };
      res.status(fail.status).json({ ok: false, error: fail.error });
      return;
    }
    recordMarketplaceAuditLog({
      actorEmail: session.ownerEmail,
      action: body.id ? 'category_updated' : 'category_created',
      targetType: 'category',
      targetId: result.category.id,
      summary: `${body.id ? 'Updated' : 'Created'} category "${result.category.name}".`,
    });
    res.status(body.id ? 200 : 201).json({ ok: true, category: result.category });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to save category.' });
  }
});
