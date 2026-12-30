import { Router } from 'express';
import type { Request, Response } from 'express';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  createCouponAsOwner,
  deleteCouponAsOwner,
  listCouponRedemptions,
  listCouponsWithStats,
  setCouponEnabledAsOwner,
  updateCouponAsOwner,
} from '../services/couponService.ts';
import { recordOwnerAuditLog } from '../services/ownerDashboardService.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const couponsRouter = Router();

const couponOwnerRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

function isSameOriginRequest(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') return true;
  try {
    const originHost = new URL(originHeader).host;
    const forwardedHost = req.headers['x-forwarded-host'];
    const hostHeader =
      (typeof forwardedHost === 'string' && forwardedHost.split(',')[0].trim()) ||
      req.headers.host ||
      '';
    return Boolean(originHost && hostHeader && originHost === hostHeader);
  } catch {
    return false;
  }
}

function rejectCrossOrigin(req: Request, res: Response): boolean {
  if (!isSameOriginRequest(req)) {
    res.status(403).json({
      ok: false,
      code: 'FORBIDDEN_ORIGIN',
      error: 'Cross-origin owner requests are not permitted.',
    });
    return true;
  }
  return false;
}

couponsRouter.get('/owner/coupons', couponOwnerRateLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    res.json({
      ok: true,
      coupons: listCouponsWithStats(),
      redemptions: listCouponRedemptions(200),
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'COUPON_LIST_FAILED',
      error: 'Unable to load coupon catalog right now.',
    });
  }
});

couponsRouter.get(
  '/owner/coupons/redemptions',
  couponOwnerRateLimiter,
  async (req: Request, res: Response) => {
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    try {
      res.json({
        ok: true,
        redemptions: listCouponRedemptions(300),
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'REDEMPTION_LIST_FAILED',
        error: 'Unable to load coupon redemption history right now.',
      });
    }
  },
);

couponsRouter.post('/owner/coupons', couponOwnerRateLimiter, async (req: Request, res: Response) => {
  if (rejectCrossOrigin(req, res)) return;
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    const result = createCouponAsOwner(req.body);
    if (!result.ok) {
      const fail = result as { ok: false; code: string; error: string; status: number };
      res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
      return;
    }

    recordOwnerAuditLog({
      actorEmail: session.ownerEmail,
      actionType: 'COUPON_CREATED',
      targetType: 'coupon',
      targetId: result.coupon.id,
      detailsSummary: `Created coupon ${result.coupon.code} (${result.coupon.discountPercent}% off).`,
    });

    res.status(201).json({
      ok: true,
      coupon: result.coupon,
      coupons: listCouponsWithStats(),
      redemptions: listCouponRedemptions(200),
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'COUPON_CREATE_FAILED',
      error: 'Unable to create coupon right now.',
    });
  }
});

couponsRouter.patch(
  '/owner/coupons/:id',
  couponOwnerRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ ok: false, code: 'INVALID_ID', error: 'Coupon ID is required.' });
      return;
    }

    try {
      const result = updateCouponAsOwner(id, req.body);
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }

      recordOwnerAuditLog({
        actorEmail: session.ownerEmail,
        actionType: 'COUPON_UPDATED',
        targetType: 'coupon',
        targetId: result.coupon.id,
        detailsSummary: `Updated coupon ${result.coupon.code} (${result.coupon.discountPercent}% off, enabled=${result.coupon.enabled}).`,
      });

      res.json({
        ok: true,
        coupon: result.coupon,
        coupons: listCouponsWithStats(),
        redemptions: listCouponRedemptions(200),
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'COUPON_UPDATE_FAILED',
        error: 'Unable to update coupon right now.',
      });
    }
  },
);

couponsRouter.post(
  '/owner/coupons/:id/toggle',
  couponOwnerRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const id = String(req.params.id || '').trim();
    const enabled = Boolean((req.body as { enabled?: unknown })?.enabled);
    if (!id) {
      res.status(400).json({ ok: false, code: 'INVALID_ID', error: 'Coupon ID is required.' });
      return;
    }

    try {
      const result = setCouponEnabledAsOwner(id, enabled);
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }

      recordOwnerAuditLog({
        actorEmail: session.ownerEmail,
        actionType: enabled ? 'COUPON_ENABLED' : 'COUPON_DISABLED',
        targetType: 'coupon',
        targetId: result.coupon.id,
        detailsSummary: `${enabled ? 'Enabled' : 'Disabled'} coupon ${result.coupon.code}.`,
      });

      res.json({
        ok: true,
        coupon: result.coupon,
        coupons: listCouponsWithStats(),
        redemptions: listCouponRedemptions(200),
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'COUPON_TOGGLE_FAILED',
        error: 'Unable to toggle coupon status right now.',
      });
    }
  },
);

couponsRouter.delete(
  '/owner/coupons/:id',
  couponOwnerRateLimiter,
  async (req: Request, res: Response) => {
    if (rejectCrossOrigin(req, res)) return;
    const session = await authorizeOwnerRequest(req, res);
    if (!session) return;

    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ ok: false, code: 'INVALID_ID', error: 'Coupon ID is required.' });
      return;
    }

    try {
      const result = deleteCouponAsOwner(id);
      if (!result.ok) {
        const fail = result as { ok: false; code: string; error: string; status: number };
        res.status(fail.status).json({ ok: false, code: fail.code, error: fail.error });
        return;
      }

      recordOwnerAuditLog({
        actorEmail: session.ownerEmail,
        actionType: 'COUPON_DELETED',
        targetType: 'coupon',
        targetId: id,
        detailsSummary: `Deleted unused coupon ${result.deletedCode}.`,
      });

      res.json({
        ok: true,
        deletedCode: result.deletedCode,
        coupons: listCouponsWithStats(),
        redemptions: listCouponRedemptions(200),
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'COUPON_DELETE_FAILED',
        error: 'Unable to delete coupon right now.',
      });
    }
  },
);
