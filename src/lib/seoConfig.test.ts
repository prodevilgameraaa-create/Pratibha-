import assert from 'node:assert/strict';
import test from 'node:test';
import { SEEDED_BLOG_ARTICLES } from '../data/blogArticles.ts';
import {
  DEFAULT_PRODUCTION_SITE_URL,
  SEO_HOMEPAGE_DESCRIPTION,
  SEO_HOMEPAGE_TITLE,
  SEO_SITE_NAME,
  auditSeoEntries,
  buildCanonicalUrl,
  buildCourseJsonLd,
  buildJsonLdGraphForMeta,
  buildRobotsTxt,
  buildSitemapXml,
  getAllCatalogPublicSeoPages,
  injectSeoMetaIntoHtml,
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

test('homepage metadata and structured data use exact PRATIBHA BY PALIWAL branding', () => {
  const home = resolveSeoMetaForPath('/');
  assert.equal(home.title, 'PRATIBHA BY PALIWAL – Learn Skills & Build Your Future');
  assert.equal(home.title, SEO_HOMEPAGE_TITLE);
  assert.equal(home.description, SEO_HOMEPAGE_DESCRIPTION);
  assert.ok(home.description.includes('PRATIBHA BY PALIWAL'));
  assert.ok(home.description.length >= 120 && home.description.length <= 160);

  const graph = buildJsonLdGraphForMeta(DEFAULT_PRODUCTION_SITE_URL, home);
  const org = graph.find((node) => node['@type'] === 'Organization');
  const site = graph.find((node) => node['@type'] === 'WebSite');
  const app = graph.find((node) => node['@type'] === 'WebApplication');

  assert.equal(org?.name, SEO_SITE_NAME);
  assert.equal(org?.url, `${DEFAULT_PRODUCTION_SITE_URL}/`);
  assert.equal(site?.name, SEO_SITE_NAME);
  assert.equal(site?.url, `${DEFAULT_PRODUCTION_SITE_URL}/`);
  assert.equal(app?.name, SEO_SITE_NAME);
  assert.equal(app?.url, `${DEFAULT_PRODUCTION_SITE_URL}/`);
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

test('injectSeoMetaIntoHtml updates title, canonical, og tags, robots, and JSON-LD', () => {
  const sampleHtml = [
    '<!doctype html><html><head>',
    '<title>Old</title>',
    '<meta name="description" content="Old desc">',
    '<meta name="robots" content="index, follow">',
    '<link rel="canonical" href="https://example.com/">',
    '<meta property="og:site_name" content="Old">',
    '<meta property="og:type" content="website">',
    '<meta property="og:title" content="Old">',
    '<meta property="og:description" content="Old desc">',
    '<meta property="og:url" content="https://example.com/">',
    '<meta name="twitter:title" content="Old">',
    '<meta name="twitter:description" content="Old desc">',
    '<script id="pratibha-jsonld" type="application/ld+json">{}</script>',
    '</head><body></body></html>',
  ].join('');

  const skillHtml = injectSeoMetaIntoHtml(
    sampleHtml,
    DEFAULT_PRODUCTION_SITE_URL,
    resolveSeoMetaForPath('/skill-library/canva-poster-design'),
  );
  assert.ok(skillHtml.includes(`<link rel="canonical" href="${DEFAULT_PRODUCTION_SITE_URL}/skill-library/canva-poster-design" />`));
  assert.ok(skillHtml.includes('"@type":"Course"'));
  assert.ok(skillHtml.includes('<meta name="robots" content="index, follow" />'));

  const ownerHtml = injectSeoMetaIntoHtml(
    sampleHtml,
    DEFAULT_PRODUCTION_SITE_URL,
    resolveSeoMetaForPath('/owner'),
  );
  assert.ok(ownerHtml.includes('<meta name="robots" content="noindex, nofollow" />'));
});
