import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SEEDED_BLOG_ARTICLES } from '../../src/data/blogArticles.ts';
import {
  DEFAULT_PRODUCTION_SITE_URL,
  PRIVATE_DISALLOW_PATHS,
  SEO_VERIFICATION_FILE,
  auditSeoEntries,
  buildRobotsTxt,
  buildSitemapXml,
  getAllCatalogPublicSeoPages,
  injectSeoMetaIntoHtml,
  isPrivateNoindexPath,
  normalizeSiteOrigin,
  resolveSeoMetaForPath,
  type SeoAuditSummary,
  type SeoBlogArticleInput,
} from '../../src/lib/seoConfig.ts';
import { getDb } from './db.ts';

export type IndexingStatus = 'pending' | 'submitted' | 'indexed' | 'excluded';

export interface StoredSeoArticle extends SeoBlogArticleInput {
  id: string;
  relatedSkillIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredIndexedPage {
  urlPath: string;
  title: string;
  kind: string;
  status: IndexingStatus;
  lastCheckedAt: string | null;
  note: string;
  updatedAt: string | null;
}

export interface SeoChecklistItem {
  key: string;
  label: string;
  description: string;
  completed: boolean;
  note: string;
  updatedAt: string | null;
}

const DEFAULT_CHECKLIST_ITEMS: Array<{ key: string; label: string; description: string }> = [
  {
    key: 'gsc_property_verified',
    label: 'Verify domain in Google Search Console',
    description: `Keep /${SEO_VERIFICATION_FILE} live on production and click Verify in Search Console.`,
  },
  {
    key: 'gsc_sitemap_submitted',
    label: 'Submit /sitemap.xml in Search Console',
    description: 'Open Indexing → Sitemaps in Google Search Console and submit sitemap.xml.',
  },
  {
    key: 'gsc_robots_tested',
    label: 'Confirm /robots.txt allows public pages',
    description: 'Verify public pages crawl cleanly while /owner, /account, /dashboard, and /api stay disallowed.',
  },
  {
    key: 'gsc_url_inspection_home',
    label: 'Request indexing for homepage & Skill Library',
    description: 'Use URL Inspection in Search Console for /, /skill-library, /earning-roadmap, and /blog.',
  },
  {
    key: 'core_web_vitals_checked',
    label: 'Run PageSpeed Insights / Core Web Vitals check',
    description: 'Test mobile & desktop performance on production URL after deploying.',
  },
  {
    key: 'structured_data_tested',
    label: 'Validate JSON-LD with Google Rich Results Test',
    description: 'Check /, a /skill-library/:id course page, and a /blog/:slug article page.',
  },
];

let seededOnce = false;

function mapArticleRow(row: Record<string, unknown>): StoredSeoArticle {
  let relatedSkillIds: string[] = [];
  try {
    const parsed = JSON.parse(String(row.related_skill_ids_json || '[]'));
    if (Array.isArray(parsed)) {
      relatedSkillIds = parsed.filter((v): v is string => typeof v === 'string');
    }
  } catch {
    relatedSkillIds = [];
  }
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    metaTitle: row.meta_title ? String(row.meta_title) : null,
    metaDescription: row.meta_description ? String(row.meta_description) : null,
    category: String(row.category || 'Digital Skills'),
    excerpt: String(row.excerpt || ''),
    bodyMarkdown: String(row.body_markdown || ''),
    relatedSkillIds,
    status: row.status === 'published' ? 'published' : 'draft',
    authorName: String(row.author_name || 'PRATIBHA Team'),
    readingTimeMinutes: Number(row.reading_time_minutes) || 4,
    publishedAt: row.published_at ? String(row.published_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function ensureSeededSeoArticles(): void {
  if (seededOnce) return;
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO seo_articles (
      id, slug, title, meta_title, meta_description, category, excerpt,
      body_markdown, related_skill_ids_json, status, author_name,
      reading_time_minutes, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const a of SEEDED_BLOG_ARTICLES) {
    const ts = a.publishedAt || new Date().toISOString();
    stmt.run(
      a.id,
      a.slug,
      a.title,
      a.metaTitle ?? null,
      a.metaDescription ?? null,
      a.category,
      a.excerpt,
      a.bodyMarkdown,
      JSON.stringify(a.relatedSkillIds ?? []),
      a.status,
      a.authorName || 'PRATIBHA Team',
      a.readingTimeMinutes || 4,
      a.publishedAt ?? ts,
      ts,
      a.updatedAt ?? ts,
    );
  }
  seededOnce = true;
}

export function listPublishedSeoArticles(): StoredSeoArticle[] {
  ensureSeededSeoArticles();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM seo_articles WHERE status = 'published' ORDER BY COALESCE(published_at, updated_at) DESC`,
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapArticleRow);
}

export function listAllSeoArticlesForOwner(): StoredSeoArticle[] {
  ensureSeededSeoArticles();
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM seo_articles ORDER BY updated_at DESC`)
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapArticleRow);
}

export function getPublishedSeoArticleBySlug(slug: string): StoredSeoArticle | null {
  ensureSeededSeoArticles();
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM seo_articles WHERE slug = ? AND status = 'published' LIMIT 1`)
    .get(cleanSlug) as Record<string, unknown> | undefined;
  return row ? mapArticleRow(row) : null;
}

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

function estimateReadingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(30, Math.round(words / 180) || 1));
}

export function createSeoArticle(input: {
  title?: unknown;
  slug?: unknown;
  metaTitle?: unknown;
  metaDescription?: unknown;
  category?: unknown;
  excerpt?: unknown;
  bodyMarkdown?: unknown;
  relatedSkillIds?: unknown;
  status?: unknown;
}):
  | { ok: true; article: StoredSeoArticle }
  | { ok: false; code: string; error: string; status: number } {
  ensureSeededSeoArticles();
  const title = typeof input.title === 'string' ? input.title.trim().slice(0, 140) : '';
  if (title.length < 5) {
    return { ok: false, code: 'INVALID_TITLE', error: 'Article title must be at least 5 characters.', status: 400 };
  }
  const slugSource = typeof input.slug === 'string' && input.slug.trim() ? input.slug : title;
  const slug = normalizeSlug(slugSource);
  if (!slug || slug.length < 3) {
    return { ok: false, code: 'INVALID_SLUG', error: 'Provide a valid URL slug (letters, numbers, hyphens).', status: 400 };
  }
  const bodyMarkdown = typeof input.bodyMarkdown === 'string' ? input.bodyMarkdown.trim().slice(0, 30000) : '';
  if (bodyMarkdown.length < 20) {
    return { ok: false, code: 'INVALID_BODY', error: 'Article content must be at least 20 characters.', status: 400 };
  }

  const metaTitle =
    typeof input.metaTitle === 'string' && input.metaTitle.trim()
      ? input.metaTitle.trim().slice(0, 80)
      : `${title} | PRATIBHA Blog`.slice(0, 80);
  const excerpt =
    typeof input.excerpt === 'string' && input.excerpt.trim()
      ? input.excerpt.trim().slice(0, 300)
      : bodyMarkdown.replace(/[#*_`[\]()]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const metaDescription =
    typeof input.metaDescription === 'string' && input.metaDescription.trim()
      ? input.metaDescription.trim().slice(0, 180)
      : excerpt.slice(0, 160);
  const category =
    typeof input.category === 'string' && input.category.trim()
      ? input.category.trim().slice(0, 48)
      : 'Digital Skills';
  const relatedSkillIds = Array.isArray(input.relatedSkillIds)
    ? input.relatedSkillIds
        .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
        .map((v) => v.trim())
        .slice(0, 10)
    : [];
  const status: 'draft' | 'published' = input.status === 'published' ? 'published' : 'draft';
  const now = new Date().toISOString();
  const id = `art_${crypto.randomBytes(6).toString('hex')}`;
  const readingTimeMinutes = estimateReadingMinutes(bodyMarkdown);

  const db = getDb();
  const dup = db.prepare(`SELECT id FROM seo_articles WHERE slug = ? LIMIT 1`).get(slug) as { id?: string } | undefined;
  if (dup?.id) {
    return { ok: false, code: 'SLUG_EXISTS', error: 'An article with this URL slug already exists.', status: 409 };
  }

  db.prepare(`
    INSERT INTO seo_articles (
      id, slug, title, meta_title, meta_description, category, excerpt,
      body_markdown, related_skill_ids_json, status, author_name,
      reading_time_minutes, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PRATIBHA Team', ?, ?, ?, ?)
  `).run(
    id,
    slug,
    title,
    metaTitle,
    metaDescription,
    category,
    excerpt,
    bodyMarkdown,
    JSON.stringify(relatedSkillIds),
    status,
    readingTimeMinutes,
    status === 'published' ? now : null,
    now,
    now,
  );

  const row = db.prepare(`SELECT * FROM seo_articles WHERE id = ?`).get(id) as Record<string, unknown>;
  return { ok: true, article: mapArticleRow(row) };
}

export function updateSeoArticle(
  id: string,
  input: Record<string, unknown>,
):
  | { ok: true; article: StoredSeoArticle }
  | { ok: false; code: string; error: string; status: number } {
  ensureSeededSeoArticles();
  const db = getDb();
  const existingRow = db.prepare(`SELECT * FROM seo_articles WHERE id = ? LIMIT 1`).get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existingRow) {
    return { ok: false, code: 'ARTICLE_NOT_FOUND', error: 'Article not found.', status: 404 };
  }
  const current = mapArticleRow(existingRow);

  const title =
    typeof input.title === 'string' && input.title.trim()
      ? input.title.trim().slice(0, 140)
      : current.title;
  const slug =
    typeof input.slug === 'string' && input.slug.trim()
      ? normalizeSlug(input.slug)
      : current.slug;
  if (!slug || slug.length < 3) {
    return { ok: false, code: 'INVALID_SLUG', error: 'Invalid URL slug.', status: 400 };
  }
  if (slug !== current.slug) {
    const dup = db.prepare(`SELECT id FROM seo_articles WHERE slug = ? AND id != ? LIMIT 1`).get(slug, id) as
      | { id?: string }
      | undefined;
    if (dup?.id) {
      return { ok: false, code: 'SLUG_EXISTS', error: 'Another article already uses that slug.', status: 409 };
    }
  }

  const metaTitle =
    typeof input.metaTitle === 'string'
      ? input.metaTitle.trim().slice(0, 80) || null
      : current.metaTitle;
  const metaDescription =
    typeof input.metaDescription === 'string'
      ? input.metaDescription.trim().slice(0, 180) || null
      : current.metaDescription;
  const category =
    typeof input.category === 'string' && input.category.trim()
      ? input.category.trim().slice(0, 48)
      : current.category;
  const excerpt =
    typeof input.excerpt === 'string'
      ? input.excerpt.trim().slice(0, 300)
      : current.excerpt;
  const bodyMarkdown =
    typeof input.bodyMarkdown === 'string' && input.bodyMarkdown.trim()
      ? input.bodyMarkdown.trim().slice(0, 30000)
      : current.bodyMarkdown;
  const relatedSkillIds = Array.isArray(input.relatedSkillIds)
    ? input.relatedSkillIds
        .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
        .map((v) => v.trim())
        .slice(0, 10)
    : current.relatedSkillIds;
  const status: 'draft' | 'published' =
    input.status === 'published'
      ? 'published'
      : input.status === 'draft'
        ? 'draft'
        : current.status;
  const now = new Date().toISOString();
  const publishedAt =
    status === 'published' ? current.publishedAt || now : null;
  const readingTimeMinutes = estimateReadingMinutes(bodyMarkdown);

  db.prepare(`
    UPDATE seo_articles
    SET slug = ?, title = ?, meta_title = ?, meta_description = ?, category = ?,
        excerpt = ?, body_markdown = ?, related_skill_ids_json = ?, status = ?,
        reading_time_minutes = ?, published_at = ?, updated_at = ?
    WHERE id = ?
  `).run(
    slug,
    title,
    metaTitle ?? null,
    metaDescription ?? null,
    category,
    excerpt,
    bodyMarkdown,
    JSON.stringify(relatedSkillIds),
    status,
    readingTimeMinutes,
    publishedAt ?? null,
    now,
    id,
  );

  const updated = db.prepare(`SELECT * FROM seo_articles WHERE id = ?`).get(id) as Record<string, unknown>;
  return { ok: true, article: mapArticleRow(updated) };
}

export function deleteSeoArticle(id: string): boolean {
  ensureSeededSeoArticles();
  const db = getDb();
  const info = db.prepare(`DELETE FROM seo_articles WHERE id = ?`).run(id);
  return Number(info.changes) > 0;
}

export function updateIndexedPageTracking(params: {
  urlPath: string;
  status: IndexingStatus;
  note?: string;
}): { ok: true; record: StoredIndexedPage } | { ok: false; error: string } {
  const cleanPath = (params.urlPath || '').trim().split('?')[0].split('#')[0];
  if (!cleanPath.startsWith('/') || isPrivateNoindexPath(cleanPath)) {
    return { ok: false, error: 'Only public indexable paths can be tracked.' };
  }
  const allowedStatuses: IndexingStatus[] = ['pending', 'submitted', 'indexed', 'excluded'];
  if (!allowedStatuses.includes(params.status)) {
    return { ok: false, error: 'Invalid indexing status.' };
  }
  const note = (params.note ?? '').trim().slice(0, 280);
  const now = new Date().toISOString();
  const db = getDb();

  db.prepare(`
    INSERT INTO seo_indexed_pages (url_path, status, last_checked_at, note, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(url_path) DO UPDATE SET
      status = excluded.status,
      last_checked_at = excluded.last_checked_at,
      note = excluded.note,
      updated_at = excluded.updated_at
  `).run(cleanPath, params.status, now, note, now);

  const pages = getAllCatalogPublicSeoPages(listPublishedSeoArticles());
  const hit = pages.find((p) => p.path === cleanPath);
  return {
    ok: true,
    record: {
      urlPath: cleanPath,
      title: hit?.title || cleanPath,
      kind: hit?.kind || 'page',
      status: params.status,
      lastCheckedAt: now,
      note,
      updatedAt: now,
    },
  };
}

export function updateSeoChecklistItem(params: {
  key: string;
  completed: boolean;
  note?: string;
}): { ok: true } | { ok: false; error: string } {
  const valid = DEFAULT_CHECKLIST_ITEMS.some((item) => item.key === params.key);
  if (!valid) {
    return { ok: false, error: 'Unknown checklist key.' };
  }
  const now = new Date().toISOString();
  const db = getDb();
  db.prepare(`
    INSERT INTO seo_audit_checks (check_key, completed, note, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(check_key) DO UPDATE SET
      completed = excluded.completed,
      note = excluded.note,
      updated_at = excluded.updated_at
  `).run(params.key, params.completed ? 1 : 0, (params.note ?? '').trim().slice(0, 240), now);
  return { ok: true };
}

export function getEffectiveSeoSiteOrigin(requestHost?: string, protocol?: string): string {
  const envOrigin = process.env.APP_URL?.trim();
  if (envOrigin) {
    return normalizeSiteOrigin(envOrigin);
  }
  if (requestHost && !requestHost.includes('localhost') && !requestHost.includes('127.0.0.1')) {
    return normalizeSiteOrigin(`${protocol === 'http' ? 'http' : 'https'}://${requestHost}`);
  }
  return DEFAULT_PRODUCTION_SITE_URL;
}

export function generateLiveSitemapXml(origin: string): string {
  const published = listPublishedSeoArticles();
  const pages = getAllCatalogPublicSeoPages(published);
  return buildSitemapXml(origin, pages);
}

export function generateLiveRobotsTxt(origin: string): string {
  return buildRobotsTxt(origin);
}

export function renderSeoHtmlForRoute(html: string, origin: string, pathname: string): string {
  const cleanPath = (pathname || '/').split('?')[0].split('#')[0] || '/';
  const publishedArticles =
    cleanPath === '/' || cleanPath === '/about' || cleanPath === '/blog' || cleanPath.startsWith('/blog/')
      ? listPublishedSeoArticles()
      : [];
  let matchedArticle: StoredSeoArticle | null = null;
  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length).replace(/\/+$/, ''));
    matchedArticle = publishedArticles.find((a) => a.slug === slug) ?? getPublishedSeoArticleBySlug(slug);
  }
  const meta = resolveSeoMetaForPath(cleanPath, publishedArticles);
  return injectSeoMetaIntoHtml(html, origin, meta, matchedArticle, publishedArticles);
}

export function getOwnerSeoOverview(origin: string): {
  siteOrigin: string;
  sitemapUrl: string;
  robotsUrl: string;
  verificationFileUrl: string;
  verificationFilePresent: boolean;
  verificationFileInDist: boolean;
  sitemapStatus: {
    urlCount: number;
    staticPagesCount: number;
    skillPagesCount: number;
    roadmapPagesCount: number;
    publishedBlogCount: number;
    draftBlogCount: number;
    privateExcludedCount: number;
    lastGeneratedAt: string;
  };
  audit: SeoAuditSummary;
  indexedPages: StoredIndexedPage[];
  indexedCounts: Record<IndexingStatus, number>;
  checklist: SeoChecklistItem[];
  articles: StoredSeoArticle[];
  searchConsoleReadiness: {
    verificationFileReady: boolean;
    sitemapReady: boolean;
    robotsReady: boolean;
    appUrlConfigured: boolean;
    liveApiConnected: boolean;
    statusMessage: string;
  };
} {
  ensureSeededSeoArticles();
  const db = getDb();
  const allArticles = listAllSeoArticlesForOwner();
  const publishedArticles = allArticles.filter((a) => a.status === 'published');
  const draftArticles = allArticles.filter((a) => a.status === 'draft');
  const publicPages = getAllCatalogPublicSeoPages(publishedArticles);
  const audit = auditSeoEntries({ pages: publicPages, articles: allArticles });

  const trackingRows = db
    .prepare(`SELECT url_path, status, last_checked_at, note, updated_at FROM seo_indexed_pages`)
    .all() as Array<{
    url_path: string;
    status: string;
    last_checked_at: string | null;
    note: string;
    updated_at: string;
  }>;
  const trackingMap = new Map(trackingRows.map((r) => [r.url_path, r]));

  const indexedCounts: Record<IndexingStatus, number> = {
    pending: 0,
    submitted: 0,
    indexed: 0,
    excluded: 0,
  };
  const indexedPages: StoredIndexedPage[] = publicPages.map((page) => {
    const saved = trackingMap.get(page.path);
    const status: IndexingStatus =
      saved?.status === 'submitted' || saved?.status === 'indexed' || saved?.status === 'excluded'
        ? saved.status
        : 'pending';
    indexedCounts[status]++;
    return {
      urlPath: page.path,
      title: page.title,
      kind: page.kind,
      status,
      lastCheckedAt: saved?.last_checked_at ?? null,
      note: saved?.note ?? '',
      updatedAt: saved?.updated_at ?? null,
    };
  });

  const checkRows = db
    .prepare(`SELECT check_key, completed, note, updated_at FROM seo_audit_checks`)
    .all() as Array<{ check_key: string; completed: number; note: string; updated_at: string }>;
  const checkMap = new Map(checkRows.map((r) => [r.check_key, r]));

  const checklist: SeoChecklistItem[] = DEFAULT_CHECKLIST_ITEMS.map((item) => {
    const saved = checkMap.get(item.key);
    return {
      ...item,
      completed: Boolean(saved?.completed),
      note: saved?.note ?? '',
      updatedAt: saved?.updated_at ?? null,
    };
  });

  const publicVerificationFile = path.resolve(process.cwd(), 'public', SEO_VERIFICATION_FILE);
  const distVerificationFile = path.resolve(process.cwd(), 'dist', SEO_VERIFICATION_FILE);
  const verificationFilePresent = fs.existsSync(publicVerificationFile);
  const verificationFileInDist = fs.existsSync(distVerificationFile);
  const base = normalizeSiteOrigin(origin);

  const staticPagesCount = publicPages.filter(
    (p) => !p.path.startsWith('/skill-library/') && !p.path.startsWith('/earning-roadmap/') && !p.path.startsWith('/blog/'),
  ).length;
  const skillPagesCount = publicPages.filter((p) => p.path.startsWith('/skill-library/')).length;
  const roadmapPagesCount = publicPages.filter((p) => p.path.startsWith('/earning-roadmap/')).length;

  return {
    siteOrigin: base,
    sitemapUrl: `${base}/sitemap.xml`,
    robotsUrl: `${base}/robots.txt`,
    verificationFileUrl: `${base}/${SEO_VERIFICATION_FILE}`,
    verificationFilePresent,
    verificationFileInDist,
    sitemapStatus: {
      urlCount: publicPages.length,
      staticPagesCount,
      skillPagesCount,
      roadmapPagesCount,
      publishedBlogCount: publishedArticles.length,
      draftBlogCount: draftArticles.length,
      privateExcludedCount: PRIVATE_DISALLOW_PATHS.length,
      lastGeneratedAt: new Date().toISOString(),
    },
    audit,
    indexedPages,
    indexedCounts,
    checklist,
    articles: allArticles,
    searchConsoleReadiness: {
      verificationFileReady: verificationFilePresent,
      sitemapReady: publicPages.length > 0,
      robotsReady: true,
      appUrlConfigured: Boolean(process.env.APP_URL?.trim()),
      liveApiConnected: false,
      statusMessage:
        'Live Google Search Console API rankings and traffic are not connected. No fake ranking or click metrics are shown; monitor real search performance inside Google Search Console.',
    },
  };
}
