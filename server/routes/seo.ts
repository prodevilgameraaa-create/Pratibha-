import { Router } from 'express';
import type { Request, Response } from 'express';
import { authorizeOwnerRequest } from './owner.ts';
import {
  createSeoArticle,
  deleteSeoArticle,
  generateLiveRobotsTxt,
  generateLiveSitemapXml,
  getEffectiveSeoSiteOrigin,
  getOwnerSeoOverview,
  getPublishedSeoArticleBySlug,
  listPublishedSeoArticles,
  updateIndexedPageTracking,
  updateSeoArticle,
  updateSeoChecklistItem,
  type IndexingStatus,
} from '../services/seoService.ts';
import { recordOwnerAuditLog } from '../services/ownerDashboardService.ts';

export const seoPublicRouter = Router();
export const seoApiRouter = Router();

function resolveOriginFromReq(req: Request): string {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const protocol =
    typeof forwardedProto === 'string' && forwardedProto.trim()
      ? forwardedProto.split(',')[0].trim()
      : req.protocol;
  const forwardedHost = req.headers['x-forwarded-host'];
  const host =
    (typeof forwardedHost === 'string' && forwardedHost.split(',')[0].trim()) ||
    req.get('host') ||
    '';
  return getEffectiveSeoSiteOrigin(host, protocol);
}

// Root-level crawler files (public, HTTP 200, no auth)
seoPublicRouter.get('/sitemap.xml', (req: Request, res: Response) => {
  const origin = resolveOriginFromReq(req);
  const xml = generateLiveSitemapXml(origin);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(200).send(xml);
});

seoPublicRouter.get('/robots.txt', (req: Request, res: Response) => {
  const origin = resolveOriginFromReq(req);
  const txt = generateLiveRobotsTxt(origin);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(200).send(txt);
});

// Public read-only published blog API
seoApiRouter.get('/seo/articles', (_req: Request, res: Response) => {
  const articles = listPublishedSeoArticles();
  res.json({ ok: true, articles });
});

seoApiRouter.get('/seo/articles/:slug', (req: Request, res: Response) => {
  const article = getPublishedSeoArticleBySlug(String(req.params.slug || ''));
  if (!article) {
    res.status(404).json({
      ok: false,
      code: 'ARTICLE_NOT_FOUND',
      error: 'Article not found.',
    });
    return;
  }
  res.json({ ok: true, article });
});

// Owner-only SEO Admin Dashboard API (protected via existing server-side owner auth)
seoApiRouter.get('/owner/seo/overview', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const origin = resolveOriginFromReq(req);
  const overview = getOwnerSeoOverview(origin);
  res.json({ ok: true, overview });
});

seoApiRouter.patch('/owner/seo/indexed-pages', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const urlPath = typeof body.urlPath === 'string' ? body.urlPath : '';
  const status = typeof body.status === 'string' ? (body.status as IndexingStatus) : 'pending';
  const note = typeof body.note === 'string' ? body.note : '';

  const result = updateIndexedPageTracking({ urlPath, status, note });
  if (!result.ok) {
    res.status(400).json({ ok: false, code: 'INVALID_INDEXING_UPDATE', error: result.error });
    return;
  }

  recordOwnerAuditLog({
    actorEmail: session.ownerEmail,
    actionType: 'SEO_INDEX_STATUS_UPDATED',
    targetType: 'seo_indexed_pages',
    targetId: result.record.urlPath,
    detailsSummary: `Updated indexing status for ${result.record.urlPath} to ${result.record.status}.`,
  });
  res.json({ ok: true, record: result.record });
});

seoApiRouter.patch('/owner/seo/checklist', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const key = typeof body.key === 'string' ? body.key : '';
  const completed = Boolean(body.completed);
  const note = typeof body.note === 'string' ? body.note : '';

  const result = updateSeoChecklistItem({ key, completed, note });
  if (!result.ok) {
    res.status(400).json({ ok: false, code: 'INVALID_CHECKLIST_ITEM', error: result.error });
    return;
  }
  res.json({ ok: true });
});

seoApiRouter.post('/owner/seo/articles', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const result = createSeoArticle((req.body ?? {}) as Record<string, unknown>);
  if (!result.ok) {
    res.status(result.status).json({ ok: false, code: result.code, error: result.error });
    return;
  }

  recordOwnerAuditLog({
    actorEmail: session.ownerEmail,
    actionType: 'SEO_ARTICLE_CREATED',
    targetType: 'seo_articles',
    targetId: result.article.id,
    detailsSummary: `Created blog article "${result.article.title}" (${result.article.status}).`,
  });
  res.status(201).json({ ok: true, article: result.article });
});

seoApiRouter.patch('/owner/seo/articles/:id', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const id = String(req.params.id || '');
  const result = updateSeoArticle(id, (req.body ?? {}) as Record<string, unknown>);
  if (!result.ok) {
    res.status(result.status).json({ ok: false, code: result.code, error: result.error });
    return;
  }

  recordOwnerAuditLog({
    actorEmail: session.ownerEmail,
    actionType: 'SEO_ARTICLE_UPDATED',
    targetType: 'seo_articles',
    targetId: result.article.id,
    detailsSummary: `Updated blog article "${result.article.title}" (${result.article.status}).`,
  });
  res.json({ ok: true, article: result.article });
});

seoApiRouter.delete('/owner/seo/articles/:id', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const id = String(req.params.id || '');
  const deleted = deleteSeoArticle(id);
  if (!deleted) {
    res.status(404).json({ ok: false, code: 'ARTICLE_NOT_FOUND', error: 'Article not found.' });
    return;
  }

  recordOwnerAuditLog({
    actorEmail: session.ownerEmail,
    actionType: 'SEO_ARTICLE_DELETED',
    targetType: 'seo_articles',
    targetId: id,
    detailsSummary: `Deleted blog article ${id}.`,
  });
  res.json({ ok: true });
});
