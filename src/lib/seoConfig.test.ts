import assert from 'node:assert/strict';
import test from 'node:test';
import { SEEDED_BLOG_ARTICLES } from '../data/blogArticles.ts';
import {
  DEFAULT_PRODUCTION_SITE_URL,
  auditSeoEntries,
  buildCanonicalUrl,
  buildCourseJsonLd,
  buildRobotsTxt,
  buildSitemapXml,
  getAllCatalogPublicSeoPages,
  isPrivateNoindexPath,
  resolveSeoMetaForPath,
} from './seoConfig.ts';

test('all public catalog URLs have unique non-empty titles, descriptions, and zero broken blog links', () => {
  const pages = getAllCatalogPublicSeoPages(SEEDED_BLOG_ARTICLES);
  assert.ok(pages.length >= 190, `Expected at least 190 public URLs, got ${pages.length}`);

  const audit = auditSeoEntries({ pages, articles: SEEDED_BLOG_ARTICLES });
  assert.equal(audit.missingTitles, 0);
  assert.equal(audit.missingDescriptions, 0);
  assert.equal(audit.duplicateTitles, 0);
  assert.equal(audit.duplicateDescriptions, 0);
  assert.equal(audit.brokenInternalLinks, 0);
});

test('sitemap.xml includes public pages and strictly excludes private routes', () => {
  const pages = getAllCatalogPublicSeoPages(SEEDED_BLOG_ARTICLES);
  const xml = buildSitemapXml(DEFAULT_PRODUCTION_SITE_URL, pages, '2026-12-31T00:00:00.000Z');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/</loc>`));
  assert.ok(xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/skill-library/canva-poster-design</loc>`));
  assert.ok(xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/blog/practical-digital-skills-for-beginners-india</loc>`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/owner`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/account`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/dashboard`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/subscription</loc>`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/subscription/`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/api/`));
});

test('robots.txt allows Google verification file and disallows private dashboards & auth', () => {
  const txt = buildRobotsTxt(DEFAULT_PRODUCTION_SITE_URL);
  assert.ok(txt.includes('Allow: /google027e8b96e0f5c4d5.html'));
  assert.ok(txt.includes('Disallow: /owner'));
  assert.ok(txt.includes('Disallow: /account'));
  assert.ok(txt.includes('Disallow: /dashboard'));
  assert.ok(txt.includes(`Sitemap: ${DEFAULT_PRODUCTION_SITE_URL}/sitemap.xml`));
});

test('private paths resolve as non-indexable and course pages generate Course JSON-LD', () => {
  assert.equal(isPrivateNoindexPath('/owner'), true);
  assert.equal(isPrivateNoindexPath('/account'), true);
  assert.equal(isPrivateNoindexPath('/live/abc123'), true);
  assert.equal(isPrivateNoindexPath('/skill-library/canva-poster-design'), false);
  assert.equal(isPrivateNoindexPath('/blog'), false);

  const ownerMeta = resolveSeoMetaForPath('/owner');
  assert.equal(ownerMeta.indexable, false);

  const skillMeta = resolveSeoMetaForPath('/skill-library/canva-poster-design');
  assert.equal(skillMeta.indexable, true);
  const courseLd = buildCourseJsonLd(DEFAULT_PRODUCTION_SITE_URL, skillMeta);
  assert.equal(courseLd?.['@type'], 'Course');
  assert.equal(buildCanonicalUrl(skillMeta.path, DEFAULT_PRODUCTION_SITE_URL), `${DEFAULT_PRODUCTION_SITE_URL}/skill-library/canva-poster-design`);
});
