import assert from 'node:assert/strict';
import test from 'node:test';
import { SEEDED_BLOG_ARTICLES } from '../data/blogArticles.ts';
import {
  DEFAULT_PRODUCTION_SITE_URL,
  FEATURED_PUBLIC_SEO_LINKS,
  SEO_FOUNDER_NAME,
  SEO_HOMEPAGE_DESCRIPTION,
  SEO_HOMEPAGE_INTRO,
  SEO_HOMEPAGE_TITLE,
  SEO_ORGANIZATION_DESCRIPTION,
  SEO_PUBLIC_ROBOTS,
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
  serializeJsonLdGraph,
} from './seoConfig.ts';

test('all public catalog URLs have unique non-empty titles, descriptions, and zero broken blog links', () => {
  const pages = getAllCatalogPublicSeoPages(SEEDED_BLOG_ARTICLES);
  assert.ok(pages.length >= 200, `Expected at least 200 public URLs including /about, got ${pages.length}`);

  const audit = auditSeoEntries({ pages, articles: SEEDED_BLOG_ARTICLES });
  assert.equal(audit.missingTitles, 0);
  assert.equal(audit.missingDescriptions, 0);
  assert.equal(audit.duplicateTitles, 0);
  assert.equal(audit.duplicateDescriptions, 0);
  assert.equal(audit.brokenInternalLinks, 0);
});

test('homepage and about JSON-LD @graph link Organization, WebSite, and WebPage via @id without invented data', () => {
  const home = resolveSeoMetaForPath('/');
  assert.equal(home.title, 'PRATIBHA BY PALIWAL – Learn Practical Skills, AI & Website Development');
  assert.equal(home.title, SEO_HOMEPAGE_TITLE);
  assert.equal(
    home.description,
    'PRATIBHA BY PALIWAL is an online learning and practical-skills platform created by Raghav Paliwal at age 11. Explore AI tools, website development, practical skills and beginner-friendly earning education.',
  );
  assert.equal(home.description, SEO_HOMEPAGE_DESCRIPTION);
  assert.ok(home.description.includes('PRATIBHA BY PALIWAL'));
  assert.ok(home.description.includes('Raghav Paliwal'));

  const parsed = JSON.parse(serializeJsonLdGraph(buildJsonLdGraphForMeta(DEFAULT_PRODUCTION_SITE_URL, home)));
  assert.equal(parsed['@context'], 'https://schema.org');
  const graph = parsed['@graph'] as Array<Record<string, unknown>>;

  const webSites = graph.filter((node) => node['@type'] === 'WebSite');
  assert.equal(webSites.length, 1, 'Expected exactly one WebSite entity on homepage');

  const org = graph.find((node) => node['@type'] === 'Organization');
  const founder = graph.find((node) => node['@type'] === 'Person');
  const site = webSites[0];
  const page = graph.find((node) => node['@type'] === 'WebPage');
  const app = graph.find((node) => node['@type'] === 'WebApplication');

  const orgId = `${DEFAULT_PRODUCTION_SITE_URL}/#organization`;
  const founderId = `${DEFAULT_PRODUCTION_SITE_URL}/#founder`;
  const siteId = `${DEFAULT_PRODUCTION_SITE_URL}/#website`;
  const pageId = `${DEFAULT_PRODUCTION_SITE_URL}/#webpage`;

  assert.equal(org?.['@id'], orgId);
  assert.equal(org?.name, SEO_SITE_NAME);
  assert.equal(org?.alternateName, 'PRATIBHA');
  assert.equal(org?.url, `${DEFAULT_PRODUCTION_SITE_URL}/`);
  assert.equal(
    org?.description,
    'An online learning and practical-skills platform helping students and beginners learn practical skills, explore AI tools, understand website development, build projects, and discover beginner-friendly earning opportunities.',
  );
  assert.equal(org?.description, SEO_ORGANIZATION_DESCRIPTION);
  assert.deepEqual(org?.founder, { '@id': founderId });
  assert.deepEqual(org?.logo, {
    '@type': 'ImageObject',
    url: `${DEFAULT_PRODUCTION_SITE_URL}/favicon.svg`,
    width: 512,
    height: 512,
  });
  assert.deepEqual(org?.address, {
    '@type': 'PostalAddress',
    addressLocality: 'Jaunpur',
    addressRegion: 'Uttar Pradesh',
    addressCountry: 'IN',
  });
  assert.equal(org?.sameAs, undefined);
  assert.equal(org?.aggregateRating, undefined);

  assert.equal(founder?.['@id'], founderId);
  assert.equal(founder?.name, SEO_FOUNDER_NAME);
  assert.deepEqual(founder?.worksFor, { '@id': orgId });
  assert.deepEqual(founder?.homeLocation, {
    '@type': 'Place',
    name: 'Jaunpur, Uttar Pradesh, India',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Jaunpur',
      addressRegion: 'Uttar Pradesh',
      addressCountry: 'IN',
    },
  });
  assert.equal(founder?.birthDate, undefined);
  assert.equal(founder?.address, undefined);
  assert.equal(founder?.telephone, undefined);
  assert.equal(founder?.alumniOf, undefined);
  assert.equal(founder?.sameAs, undefined);

  assert.equal(site?.['@id'], siteId);
  assert.equal(site?.name, SEO_SITE_NAME);
  assert.equal(site?.alternateName, 'PRATIBHA');
  assert.equal(site?.url, `${DEFAULT_PRODUCTION_SITE_URL}/`);
  assert.deepEqual(site?.publisher, { '@id': orgId });

  assert.equal(page?.['@id'], pageId);
  assert.equal(page?.url, `${DEFAULT_PRODUCTION_SITE_URL}/`);
  assert.deepEqual(page?.isPartOf, { '@id': siteId });
  assert.deepEqual(page?.about, { '@id': orgId });
  assert.deepEqual(page?.publisher, { '@id': orgId });

  assert.equal(app?.name, SEO_SITE_NAME);
  assert.deepEqual(app?.provider, { '@id': orgId });

  const aboutMeta = resolveSeoMetaForPath('/about');
  const aboutParsed = JSON.parse(serializeJsonLdGraph(buildJsonLdGraphForMeta(DEFAULT_PRODUCTION_SITE_URL, aboutMeta)));
  const aboutGraph = aboutParsed['@graph'] as Array<Record<string, unknown>>;
  const aboutPage = aboutGraph.find((node) => node['@type'] === 'AboutPage');
  assert.ok(aboutPage);
  assert.deepEqual(aboutPage?.mainEntity, { '@id': orgId });
  assert.deepEqual(aboutPage?.isPartOf, { '@id': siteId });
  assert.ok(aboutGraph.some((node) => node['@type'] === 'Person' && node['@id'] === founderId));
});

test('sitemap.xml includes public pages including /about and strictly excludes private routes', () => {
  const pages = getAllCatalogPublicSeoPages(SEEDED_BLOG_ARTICLES);
  const xml = buildSitemapXml(DEFAULT_PRODUCTION_SITE_URL, pages, '2026-12-31T00:00:00.000Z');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/</loc>`));
  assert.ok(xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/about</loc>`));
  assert.ok(xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/skill-library/canva-poster-design</loc>`));
  assert.ok(xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/blog/practical-digital-skills-for-beginners-india</loc>`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/owner`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/account`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/dashboard`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/subscription</loc>`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/subscription/`));
  assert.ok(!xml.includes(`<loc>${DEFAULT_PRODUCTION_SITE_URL}/api/`));
});

test('robots.txt allows Google verification file and assets while disallowing private dashboards & auth', () => {
  const txt = buildRobotsTxt(DEFAULT_PRODUCTION_SITE_URL);
  assert.ok(txt.includes('Allow: /assets/'));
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
    '</head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
  ].join('');

  const homeHtml = injectSeoMetaIntoHtml(
    sampleHtml,
    DEFAULT_PRODUCTION_SITE_URL,
    resolveSeoMetaForPath('/'),
    null,
    SEEDED_BLOG_ARTICLES,
  );
  assert.ok(homeHtml.includes(SEO_HOMEPAGE_INTRO));
  assert.ok(homeHtml.includes('Raghav Paliwal'));
  assert.ok(homeHtml.includes(`<meta name="robots" content="${SEO_PUBLIC_ROBOTS}" />`));
  assert.ok(!homeHtml.includes('noindex'));
  assert.ok(!homeHtml.includes('nosnippet'));
  assert.ok(homeHtml.includes('href="/about"'));
  assert.ok(homeHtml.includes('href="/skill-library/canva-poster-design"'));
  assert.ok(homeHtml.includes('href="/earning-roadmap/website-design-fundamentals"'));
  assert.ok(homeHtml.includes('href="/blog/practical-digital-skills-for-beginners-india"'));

  const skillHtml = injectSeoMetaIntoHtml(
    sampleHtml,
    DEFAULT_PRODUCTION_SITE_URL,
    resolveSeoMetaForPath('/skill-library/canva-poster-design'),
  );
  assert.ok(skillHtml.includes(`<link rel="canonical" href="${DEFAULT_PRODUCTION_SITE_URL}/skill-library/canva-poster-design" />`));
  assert.ok(skillHtml.includes('"@type":"Course"'));
  assert.ok(skillHtml.includes(`<meta name="robots" content="${SEO_PUBLIC_ROBOTS}" />`));

  const ownerHtml = injectSeoMetaIntoHtml(
    sampleHtml,
    DEFAULT_PRODUCTION_SITE_URL,
    resolveSeoMetaForPath('/owner'),
  );
  assert.ok(ownerHtml.includes('<meta name="robots" content="noindex, nofollow" />'));
  assert.ok(ownerHtml.includes('excluded from search indexing'));
  assert.ok(!ownerHtml.includes('href="/skill-library/canva-poster-design"'));
});

test('all featured public SEO links exist in the generated catalog', () => {
  const pages = getAllCatalogPublicSeoPages(SEEDED_BLOG_ARTICLES);
  const validPaths = new Set(pages.map((p) => p.path));
  for (const item of [...FEATURED_PUBLIC_SEO_LINKS.skills, ...FEATURED_PUBLIC_SEO_LINKS.roadmaps]) {
    assert.ok(validPaths.has(item.path), `Missing catalog path: ${item.path}`);
  }
});
