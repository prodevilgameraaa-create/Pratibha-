import fs from 'node:fs';
import path from 'node:path';
import { SEEDED_BLOG_ARTICLES } from '../src/data/blogArticles.ts';
import {
  DEFAULT_PRODUCTION_SITE_URL,
  buildRobotsTxt,
  buildSitemapXml,
  getAllCatalogPublicSeoPages,
  normalizeSiteOrigin,
} from '../src/lib/seoConfig.ts';

const origin = normalizeSiteOrigin(process.env.PUBLIC_SITE_URL || DEFAULT_PRODUCTION_SITE_URL);
const pages = getAllCatalogPublicSeoPages(SEEDED_BLOG_ARTICLES);
const sitemapXml = buildSitemapXml(origin, pages);
const robotsTxt = buildRobotsTxt(origin);

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf8');
fs.writeFileSync(path.join(publicDir, 'robots.txt'), robotsTxt, 'utf8');

console.log(`Generated public/sitemap.xml (${pages.length} public URLs) and public/robots.txt for ${origin}`);
