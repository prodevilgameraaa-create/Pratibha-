import { getInMemoryAuthToken } from './aiClient.ts';
import type { SeoAuditSummary, SeoBlogArticleInput } from '../lib/seoConfig.ts';

export type IndexingStatus = 'pending' | 'submitted' | 'indexed' | 'excluded';

export interface SeoArticleRecord extends SeoBlogArticleInput {
  id: string;
  relatedSkillIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SeoIndexedPageRecord {
  urlPath: string;
  title: string;
  kind: string;
  status: IndexingStatus;
  lastCheckedAt: string | null;
  note: string;
  updatedAt: string | null;
}

export interface SeoChecklistRecord {
  key: string;
  label: string;
  description: string;
  completed: boolean;
  note: string;
  updatedAt: string | null;
}

export interface OwnerSeoOverview {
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
  indexedPages: SeoIndexedPageRecord[];
  indexedCounts: Record<IndexingStatus, number>;
  checklist: SeoChecklistRecord[];
  articles: SeoArticleRecord[];
  searchConsoleReadiness: {
    verificationFileReady: boolean;
    sitemapReady: boolean;
    robotsReady: boolean;
    appUrlConfigured: boolean;
    liveApiConnected: boolean;
    statusMessage: string;
  };
}

async function requestSeo<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    ownerToken?: string | null;
    body?: unknown;
  },
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.ownerToken) {
    headers.Authorization = `Bearer ${options.ownerToken}`;
  }
  const authToken = getInMemoryAuthToken();
  if (authToken) {
    headers['x-pratibha-auth'] = authToken;
  }

  const res = await fetch(path, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const json = (await res.json().catch(() => null)) as
    | (T & { ok: true })
    | { ok: false; error?: string }
    | null;

  if (!res.ok || !json || !json.ok) {
    throw new Error((json && !json.ok && json.error) || `SEO request failed (${res.status}).`);
  }
  return json;
}

export async function fetchPublishedBlogArticles(): Promise<SeoArticleRecord[]> {
  const res = await requestSeo<{ articles: SeoArticleRecord[] }>('/api/seo/articles');
  return res.articles;
}

export async function fetchPublishedBlogArticleBySlug(slug: string): Promise<SeoArticleRecord> {
  const res = await requestSeo<{ article: SeoArticleRecord }>(
    `/api/seo/articles/${encodeURIComponent(slug)}`,
  );
  return res.article;
}

export async function fetchOwnerSeoOverview(ownerToken: string): Promise<OwnerSeoOverview> {
  const res = await requestSeo<{ overview: OwnerSeoOverview }>('/api/owner/seo/overview', {
    ownerToken,
  });
  return res.overview;
}

export async function updateOwnerIndexedPageStatus(params: {
  ownerToken: string;
  urlPath: string;
  status: IndexingStatus;
  note?: string;
}): Promise<SeoIndexedPageRecord> {
  const res = await requestSeo<{ record: SeoIndexedPageRecord }>('/api/owner/seo/indexed-pages', {
    method: 'PATCH',
    ownerToken: params.ownerToken,
    body: { urlPath: params.urlPath, status: params.status, note: params.note ?? '' },
  });
  return res.record;
}

export async function updateOwnerSeoChecklistItem(params: {
  ownerToken: string;
  key: string;
  completed: boolean;
  note?: string;
}): Promise<void> {
  await requestSeo<Record<string, unknown>>('/api/owner/seo/checklist', {
    method: 'PATCH',
    ownerToken: params.ownerToken,
    body: { key: params.key, completed: params.completed, note: params.note ?? '' },
  });
}

export async function createOwnerSeoArticle(params: {
  ownerToken: string;
  payload: Partial<SeoBlogArticleInput> & { title: string; bodyMarkdown: string };
}): Promise<SeoArticleRecord> {
  const res = await requestSeo<{ article: SeoArticleRecord }>('/api/owner/seo/articles', {
    method: 'POST',
    ownerToken: params.ownerToken,
    body: params.payload,
  });
  return res.article;
}

export async function updateOwnerSeoArticle(params: {
  ownerToken: string;
  id: string;
  payload: Partial<SeoBlogArticleInput>;
}): Promise<SeoArticleRecord> {
  const res = await requestSeo<{ article: SeoArticleRecord }>(
    `/api/owner/seo/articles/${encodeURIComponent(params.id)}`,
    {
      method: 'PATCH',
      ownerToken: params.ownerToken,
      body: params.payload,
    },
  );
  return res.article;
}

export async function deleteOwnerSeoArticle(params: {
  ownerToken: string;
  id: string;
}): Promise<void> {
  await requestSeo<Record<string, unknown>>(
    `/api/owner/seo/articles/${encodeURIComponent(params.id)}`,
    {
      method: 'DELETE',
      ownerToken: params.ownerToken,
    },
  );
}
