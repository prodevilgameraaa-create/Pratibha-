import { ALL_BUILTIN_EARNING_ROADMAPS } from '../data/earningRoadmaps/index.ts';
import { BUILTIN_SKILL_LIBRARY } from '../data/skillLibrary/index.ts';

export const DEFAULT_PRODUCTION_SITE_URL = 'https://pratibha-by-paliwal.onrender.com';
export const SEO_SITE_NAME = 'PRATIBHA BY PALIWAL';
export const SEO_SITE_ALT_NAME = 'PRATIBHA';
export const SEO_HOMEPAGE_TITLE =
  'PRATIBHA BY PALIWAL – Learn Practical Skills, AI & Website Development';
export const SEO_HOMEPAGE_DESCRIPTION =
  'PRATIBHA BY PALIWAL is an online learning and practical-skills platform created by Raghav Paliwal at age 11. Explore AI tools, website development, practical skills and beginner-friendly earning education.';
export const SEO_HOMEPAGE_INTRO =
  'PRATIBHA BY PALIWAL is an online learning and practical-skills platform created by Raghav Paliwal at age 11. It helps students and beginners explore practical skills, AI tools, website development, project building, and beginner-friendly earning education.';
export const SEO_ORGANIZATION_DESCRIPTION =
  'An online learning and practical-skills platform helping students and beginners learn practical skills, explore AI tools, understand website development, build projects, and discover beginner-friendly earning opportunities.';
export const SEO_FOUNDER_NAME = 'Raghav Paliwal';
export const SEO_BRAND_CITY = 'Jaunpur';
export const SEO_BRAND_REGION = 'Uttar Pradesh';
export const SEO_BRAND_COUNTRY = 'IN';
export const SEO_BRAND_LOCATION_LABEL = 'Jaunpur, Uttar Pradesh, India';
export const SEO_FOUNDER_DESCRIPTION =
  'Young student and aspiring entrepreneur from Jaunpur, Uttar Pradesh, India who created PRATIBHA BY PALIWAL at age 11 to help students and beginners develop practical skills, explore artificial intelligence, learn website development, build projects, and discover beginner-friendly earning opportunities.';
export const SEO_PUBLIC_ROBOTS =
  'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
export const SEO_VERIFICATION_FILE = 'google027e8b96e0f5c4d5.html';

export const FEATURED_PUBLIC_SEO_LINKS = {
  skills: [
    { path: '/skill-library/canva-poster-design', label: 'Canva Poster Designing' },
    { path: '/skill-library/content-writing', label: 'Content Writing' },
    { path: '/skill-library/website-design-fundamentals', label: 'Website Design Fundamentals' },
    { path: '/skill-library/no-code-website-building', label: 'No-Code Website Building' },
    { path: '/skill-library/ai-assisted-research', label: 'AI-Assisted Research' },
    { path: '/skill-library/video-editing', label: 'Video Editing Fundamentals' },
  ],
  roadmaps: [
    { path: '/earning-roadmap/canva-poster-design', label: 'Canva Poster Design Earning Roadmap' },
    { path: '/earning-roadmap/content-writing', label: 'Content Writing Earning Roadmap' },
    { path: '/earning-roadmap/website-design-fundamentals', label: 'Website Design Earning Roadmap' },
    { path: '/earning-roadmap/no-code-website-building', label: 'No-Code Website Building Roadmap' },
  ],
} as const;

export type SeoPageKind =
  | 'home'
  | 'about'
  | 'catalog'
  | 'course'
  | 'roadmap'
  | 'blog-index'
  | 'blog-article'
  | 'info'
  | 'legal'
  | 'private';

export interface SeoPageMeta {
  path: string;
  title: string;
  description: string;
  kind: SeoPageKind;
  indexable: boolean;
  priority: number;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  ogType: 'website' | 'article';
  breadcrumbs?: Array<{ name: string; path: string }>;
  courseMeta?: {
    name: string;
    description: string;
    category: string;
    difficulty: string;
    durationDays: number;
    isFree: boolean;
  };
}

export interface SeoBlogArticleInput {
  slug: string;
  title: string;
  metaTitle?: string | null;
  metaDescription?: string | null;
  category: string;
  excerpt: string;
  bodyMarkdown: string;
  relatedSkillIds?: string[];
  status: 'draft' | 'published';
  authorName?: string;
  readingTimeMinutes?: number;
  publishedAt?: string | null;
  updatedAt?: string | null;
}

export interface SeoAuditIssue {
  path: string;
  severity: 'error' | 'warning';
  code:
    | 'missing_title'
    | 'title_too_short'
    | 'title_too_long'
    | 'missing_description'
    | 'description_too_short'
    | 'description_too_long'
    | 'duplicate_title'
    | 'duplicate_description'
    | 'broken_internal_link';
  message: string;
}

export interface SeoAuditSummary {
  totalPublicUrls: number;
  missingTitles: number;
  missingDescriptions: number;
  duplicateTitles: number;
  duplicateDescriptions: number;
  brokenInternalLinks: number;
  warningsCount: number;
  errorsCount: number;
  validMetadataCount: number;
  issues: SeoAuditIssue[];
}

export function normalizeSiteOrigin(raw?: string | null): string {
  const clean = (raw ?? '').trim().replace(/\/+$/, '');
  if (!clean) return DEFAULT_PRODUCTION_SITE_URL;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // Fall back to default production domain if invalid
  }
  return DEFAULT_PRODUCTION_SITE_URL;
}

export function getClientSiteOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return DEFAULT_PRODUCTION_SITE_URL;
}

export function buildCanonicalUrl(path: string, origin?: string): string {
  const base = normalizeSiteOrigin(origin ?? getClientSiteOrigin());
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const normalized = cleanPath.length > 1 ? cleanPath.replace(/\/+$/, '') : '/';
  return `${base}${normalized}`;
}

export function clampMetaText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const STATIC_PUBLIC_SEO_PAGES: SeoPageMeta[] = [
  {
    path: '/',
    title: SEO_HOMEPAGE_TITLE,
    description: SEO_HOMEPAGE_DESCRIPTION,
    kind: 'home',
    indexable: true,
    priority: 1.0,
    changefreq: 'weekly',
    ogType: 'website',
  },
  {
    path: '/about',
    title: 'About PRATIBHA BY PALIWAL & Founder Raghav Paliwal',
    description:
      'Learn about PRATIBHA BY PALIWAL, an online learning platform founded by Raghav Paliwal at age 11 to help beginners build practical skills, AI tools, and projects.',
    kind: 'about',
    indexable: true,
    priority: 0.85,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'About PRATIBHA BY PALIWAL', path: '/about' },
    ],
  },
  {
    path: '/skill-library',
    title: 'Skill Library — 90 Skills | PRATIBHA BY PALIWAL',
    description:
      'Explore 90 structured beginner-to-advanced digital skill paths across design, writing, tech, AI, marketing, and business with guided practice projects.',
    kind: 'catalog',
    indexable: true,
    priority: 0.9,
    changefreq: 'weekly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Skill Library', path: '/skill-library' },
    ],
  },
  {
    path: '/earning-roadmap',
    title: 'Beginner Earning Roadmaps | PRATIBHA BY PALIWAL',
    description:
      'Step-by-step earning roadmaps explaining what services or digital products you can offer, who needs them, and safe platforms for beginners and students.',
    kind: 'catalog',
    indexable: true,
    priority: 0.9,
    changefreq: 'weekly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Earning Roadmaps', path: '/earning-roadmap' },
    ],
  },
  {
    path: '/blog',
    title: 'PRATIBHA BY PALIWAL Blog — Digital Skills & AI Guides',
    description:
      'Read practical guides from PRATIBHA BY PALIWAL on digital skills, using AI responsibly, building proof-backed portfolios, and safe beginner projects in India.',
    kind: 'blog-index',
    indexable: true,
    priority: 0.85,
    changefreq: 'weekly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Blog', path: '/blog' },
    ],
  },
  {
    path: '/masterclass',
    title: '15-Day Creative Masterclass | PRATIBHA BY PALIWAL',
    description:
      'Join the structured 15-day practical masterclass designed to take beginners from fundamentals to a finished portfolio project with step-by-step guidance.',
    kind: 'course',
    indexable: true,
    priority: 0.8,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: '15-Day Masterclass', path: '/masterclass' },
    ],
  },
  {
    path: '/software-masterclass',
    title: 'AI Software Masterclass | PRATIBHA BY PALIWAL',
    description:
      'Learn to plan, build, test, and deploy real software projects with AI-assisted workflows through practical modules inside the PRATIBHA PRO masterclass.',
    kind: 'course',
    indexable: true,
    priority: 0.8,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'AI Software Masterclass', path: '/software-masterclass' },
    ],
  },
  {
    path: '/business-opportunities',
    title: 'Beginner Business Opportunities | PRATIBHA BY PALIWAL',
    description:
      'Explore realistic digital service models, local business offers, and beginner-friendly product ideas grounded in practical skills and real customer needs.',
    kind: 'info',
    indexable: true,
    priority: 0.75,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Business Opportunities', path: '/business-opportunities' },
    ],
  },
  {
    path: '/investment-academy',
    title: 'Finance Literacy Basics | PRATIBHA BY PALIWAL',
    description:
      'Educational-only finance literacy lessons covering budgeting, saving, and business bookkeeping fundamentals for students and beginners. No trading advice.',
    kind: 'info',
    indexable: true,
    priority: 0.7,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Investment Academy', path: '/investment-academy' },
    ],
  },
  {
    path: '/pro',
    title: 'PRATIBHA BY PALIWAL PRO Plans — Monthly & Annual',
    description:
      'Compare Free and PRATIBHA PRO plans on PRATIBHA BY PALIWAL. Unlock advanced skill paths, AI software builder masterclass, and guided project tools.',
    kind: 'info',
    indexable: true,
    priority: 0.8,
    changefreq: 'weekly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'PRATIBHA PRO', path: '/pro' },
    ],
  },
  {
    path: '/school-pilot',
    title: 'School Pilot Program | PRATIBHA BY PALIWAL',
    description:
      'Bring structured practical digital skill labs and guided portfolio missions to students at your school or college with the PRATIBHA BY PALIWAL pilot program.',
    kind: 'info',
    indexable: true,
    priority: 0.7,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'School Pilot', path: '/school-pilot' },
    ],
  },
  {
    path: '/contact',
    title: 'Contact PRATIBHA BY PALIWAL — Support & Enquiries',
    description:
      'Reach the PRATIBHA BY PALIWAL team for platform support, school pilot enquiries, account help, or general feedback via our official business email.',
    kind: 'info',
    indexable: true,
    priority: 0.6,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Contact Us', path: '/contact' },
    ],
  },
  {
    path: '/privacy',
    title: 'Privacy Policy | PRATIBHA BY PALIWAL',
    description:
      'Read how PRATIBHA BY PALIWAL collects, uses, secures, and manages student accounts, learning progress, and platform data with official privacy contact details.',
    kind: 'legal',
    indexable: true,
    priority: 0.3,
    changefreq: 'yearly',
    ogType: 'website',
  },
  {
    path: '/terms',
    title: 'Terms & Conditions | PRATIBHA BY PALIWAL',
    description:
      'Review the Terms and Conditions governing PRATIBHA BY PALIWAL accounts, learning content, subscriptions, student safety guidelines, and acceptable use.',
    kind: 'legal',
    indexable: true,
    priority: 0.3,
    changefreq: 'yearly',
    ogType: 'website',
  },
  {
    path: '/refund',
    title: 'Refund & Cancellation Policy | PRATIBHA BY PALIWAL',
    description:
      'Understand PRATIBHA BY PALIWAL PRO monthly and annual subscription billing, cancellation terms, payment verification timelines, and refund procedures.',
    kind: 'legal',
    indexable: true,
    priority: 0.3,
    changefreq: 'yearly',
    ogType: 'website',
  },
];

export const PRIVATE_DISALLOW_PATHS = [
  '/owner',
  '/account',
  '/forgot-password',
  '/dashboard',
  '/onboarding',
  '/missions',
  '/constellation',
  '/prooffolio',
  '/earning-hub',
  '/earnings',
  '/investment-mentor',
  '/pro-workspace',
  '/subscription',
  '/settings',
  '/live/',
  '/web-editor',
  '/sites/',
  '/shop/seller',
  '/shop/account',
  '/shop/messages',
  '/api/',
] as const;

export function isPrivateNoindexPath(pathname: string): boolean {
  const clean = (pathname || '/').split('?')[0].split('#')[0];
  return PRIVATE_DISALLOW_PATHS.some((prefix) => {
    const base = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
    return clean === base || clean.startsWith(`${base}/`);
  });
}

function formatCategoryLabel(category: string): string {
  return category
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function getSkillSeoMeta(skillId: string): SeoPageMeta | null {
  const skill = BUILTIN_SKILL_LIBRARY.find((s) => s.id === skillId);
  if (!skill) return null;

  const title = clampMetaText(`${skill.title} Course & Roadmap | PRATIBHA`, 62);
  const rawDesc =
    skill.intro ||
    `Learn ${skill.title} (${skill.difficulty}, ${skill.durationDays} days). ${skill.projectOutcome}.`;
  const description = clampMetaText(
    `${rawDesc} ${skill.durationDays}-day ${skill.difficulty.toLowerCase()} path with hands-on practice.`,
    158,
  );

  return {
    path: `/skill-library/${skill.id}`,
    title,
    description,
    kind: 'course',
    indexable: true,
    priority: 0.75,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Skill Library', path: '/skill-library' },
      { name: skill.title, path: `/skill-library/${skill.id}` },
    ],
    courseMeta: {
      name: skill.title,
      description,
      category: formatCategoryLabel(skill.category),
      difficulty: skill.difficulty,
      durationDays: skill.durationDays,
      isFree: skill.accessLevel === 'free',
    },
  };
}

export function getRoadmapSeoMeta(skillId: string): SeoPageMeta | null {
  const roadmap = ALL_BUILTIN_EARNING_ROADMAPS.find((r) => r.skillId === skillId);
  if (!roadmap) return null;

  const title = clampMetaText(`${roadmap.skillTitle} Earning Roadmap | PRATIBHA`, 62);
  const description = clampMetaText(
    `${roadmap.summary} Covers services, beginner projects, outreach tips, and safe platforms.`,
    158,
  );

  return {
    path: `/earning-roadmap/${roadmap.skillId}`,
    title,
    description,
    kind: 'roadmap',
    indexable: true,
    priority: 0.7,
    changefreq: 'monthly',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Earning Roadmaps', path: '/earning-roadmap' },
      { name: `${roadmap.skillTitle} Roadmap`, path: `/earning-roadmap/${roadmap.skillId}` },
    ],
  };
}

export function getAllCatalogPublicSeoPages(
  publishedArticles: SeoBlogArticleInput[] = [],
): SeoPageMeta[] {
  const skillPages = BUILTIN_SKILL_LIBRARY.map((s) => getSkillSeoMeta(s.id)).filter(
    (item): item is SeoPageMeta => Boolean(item),
  );
  const roadmapPages = ALL_BUILTIN_EARNING_ROADMAPS.map((r) => getRoadmapSeoMeta(r.skillId)).filter(
    (item): item is SeoPageMeta => Boolean(item),
  );
  const blogPages: SeoPageMeta[] = publishedArticles
    .filter((a) => a.status === 'published' && a.slug.trim())
    .map((a) => ({
      path: `/blog/${a.slug.trim()}`,
      title: clampMetaText((a.metaTitle || `${a.title} | PRATIBHA Blog`).trim(), 64),
      description: clampMetaText((a.metaDescription || a.excerpt || a.title).trim(), 160),
      kind: 'blog-article',
      indexable: true,
      priority: 0.75,
      changefreq: 'monthly',
      ogType: 'article',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Blog', path: '/blog' },
        { name: a.title, path: `/blog/${a.slug.trim()}` },
      ],
    }));

  return [...STATIC_PUBLIC_SEO_PAGES, ...blogPages, ...skillPages, ...roadmapPages];
}

export function resolveSeoMetaForPath(
  pathname: string,
  publishedArticles: SeoBlogArticleInput[] = [],
): SeoPageMeta {
  const cleanPath = (pathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';

  if (isPrivateNoindexPath(cleanPath)) {
    return {
      path: cleanPath,
      title: 'PRATIBHA Workspace',
      description: 'Private PRATIBHA account and learning workspace.',
      kind: 'private',
      indexable: false,
      priority: 0,
      changefreq: 'monthly',
      ogType: 'website',
    };
  }

  const staticHit = STATIC_PUBLIC_SEO_PAGES.find((p) => p.path === cleanPath);
  if (staticHit) return staticHit;

  if (cleanPath === '/shop') {
    return {
      path: '/shop',
      title: 'PRATIBHA Shop – Digital Products & Creative Services Marketplace',
      description:
        'Discover digital products, website templates, graphic designs, study resources, and creative services from independent creators on PRATIBHA Shop.',
      kind: 'catalog',
      indexable: true,
      priority: 0.9,
      changefreq: 'daily',
      ogType: 'website',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Shop', path: '/shop' },
      ],
    };
  }
  if (cleanPath === '/shop/categories' || cleanPath.startsWith('/shop/category/')) {
    const slug = cleanPath.startsWith('/shop/category/')
      ? cleanPath.slice('/shop/category/'.length)
      : '';
    const label = slug ? formatCategoryLabel(slug) : 'Categories';
    return {
      path: cleanPath,
      title: `${label} | PRATIBHA Shop`,
      description: `Browse ${label.toLowerCase()} digital products, templates, and creative services reviewed on PRATIBHA Shop.`,
      kind: 'catalog',
      indexable: true,
      priority: 0.8,
      changefreq: 'daily',
      ogType: 'website',
    };
  }
  if (cleanPath === '/shop/creators' || cleanPath.startsWith('/shop/creator/')) {
    return {
      path: cleanPath,
      title: 'Creators | PRATIBHA Shop',
      description: 'Meet independent creators building and selling original digital work on PRATIBHA Shop.',
      kind: 'catalog',
      indexable: true,
      priority: 0.75,
      changefreq: 'weekly',
      ogType: 'website',
    };
  }
  if (cleanPath.startsWith('/shop/product/')) {
    return {
      path: cleanPath,
      title: 'Marketplace Listing | PRATIBHA Shop',
      description: 'Original digital product or creative service listed on PRATIBHA Shop.',
      kind: 'catalog',
      indexable: true,
      priority: 0.75,
      changefreq: 'weekly',
      ogType: 'website',
    };
  }

  if (cleanPath.startsWith('/skill-library/')) {
    const skillId = decodeURIComponent(cleanPath.slice('/skill-library/'.length));
    const hit = getSkillSeoMeta(skillId);
    if (hit) return hit;
  }

  if (cleanPath.startsWith('/earning-roadmap/')) {
    const skillId = decodeURIComponent(cleanPath.slice('/earning-roadmap/'.length));
    const hit = getRoadmapSeoMeta(skillId);
    if (hit) return hit;
  }

  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    const article = publishedArticles.find((a) => a.slug === slug && a.status === 'published');
    if (article) {
      return {
        path: `/blog/${article.slug}`,
        title: clampMetaText((article.metaTitle || `${article.title} | PRATIBHA Blog`).trim(), 64),
        description: clampMetaText((article.metaDescription || article.excerpt || article.title).trim(), 160),
        kind: 'blog-article',
        indexable: true,
        priority: 0.75,
        changefreq: 'monthly',
        ogType: 'article',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: article.title, path: `/blog/${article.slug}` },
        ],
      };
    }
    return {
      path: cleanPath,
      title: 'Guide | PRATIBHA Blog',
      description: 'Practical digital skills and AI learning guide from the PRATIBHA Team.',
      kind: 'blog-article',
      indexable: true,
      priority: 0.7,
      changefreq: 'monthly',
      ogType: 'article',
    };
  }

  return STATIC_PUBLIC_SEO_PAGES[0];
}

export function buildSitemapXml(
  origin: string,
  pages: SeoPageMeta[],
  lastmodIso?: string,
): string {
  const base = normalizeSiteOrigin(origin);
  const lastmod = (lastmodIso || new Date().toISOString()).slice(0, 10);
  const unique = new Map<string, SeoPageMeta>();
  for (const page of pages) {
    if (!page.indexable || isPrivateNoindexPath(page.path)) continue;
    if (!unique.has(page.path)) {
      unique.set(page.path, page);
    }
  }

  const urls = Array.from(unique.values()).map((page) => {
    const loc = buildCanonicalUrl(page.path, base);
    return [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      `    <changefreq>${page.changefreq}</changefreq>`,
      `    <priority>${page.priority.toFixed(1)}</priority>`,
      '  </url>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(origin: string): string {
  const base = normalizeSiteOrigin(origin);
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Allow: /assets/',
    `Allow: /${SEO_VERIFICATION_FILE}`,
    ...PRIVATE_DISALLOW_PATHS.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ];
  return lines.join('\n');
}

function getEntityIds(origin: string) {
  const base = normalizeSiteOrigin(origin);
  const rootUrl = `${base}/`;
  return {
    base,
    rootUrl,
    organizationId: `${base}/#organization`,
    founderId: `${base}/#founder`,
    websiteId: `${base}/#website`,
    webpageId: `${base}/#webpage`,
    webappId: `${base}/#webapp`,
  };
}

export function buildFounderPersonJsonLd(origin: string): Record<string, unknown> {
  const ids = getEntityIds(origin);
  return {
    '@type': 'Person',
    '@id': ids.founderId,
    name: SEO_FOUNDER_NAME,
    jobTitle: 'Founder',
    description: SEO_FOUNDER_DESCRIPTION,
    url: `${ids.base}/about#founder`,
    homeLocation: {
      '@type': 'Place',
      name: SEO_BRAND_LOCATION_LABEL,
      address: {
        '@type': 'PostalAddress',
        addressLocality: SEO_BRAND_CITY,
        addressRegion: SEO_BRAND_REGION,
        addressCountry: SEO_BRAND_COUNTRY,
      },
    },
    worksFor: { '@id': ids.organizationId },
  };
}

export function buildOrganizationJsonLd(origin: string): Record<string, unknown> {
  const ids = getEntityIds(origin);
  return {
    '@type': 'Organization',
    '@id': ids.organizationId,
    name: SEO_SITE_NAME,
    alternateName: SEO_SITE_ALT_NAME,
    url: ids.rootUrl,
    logo: {
      '@type': 'ImageObject',
      url: `${ids.base}/favicon.svg`,
      width: 512,
      height: 512,
    },
    description: SEO_ORGANIZATION_DESCRIPTION,
    founder: { '@id': ids.founderId },
    foundingLocation: {
      '@type': 'Place',
      name: SEO_BRAND_LOCATION_LABEL,
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: SEO_BRAND_CITY,
      addressRegion: SEO_BRAND_REGION,
      addressCountry: SEO_BRAND_COUNTRY,
    },
    areaServed: {
      '@type': 'Country',
      name: 'India',
    },
    email: 'prodevilgamer.aaa@gmail.com',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'prodevilgamer.aaa@gmail.com',
      availableLanguage: ['English', 'Hindi'],
    },
  };
}

export function buildWebSiteJsonLd(origin: string): Record<string, unknown> {
  const ids = getEntityIds(origin);
  return {
    '@type': 'WebSite',
    '@id': ids.websiteId,
    name: SEO_SITE_NAME,
    alternateName: SEO_SITE_ALT_NAME,
    url: ids.rootUrl,
    inLanguage: 'en-IN',
    description: SEO_ORGANIZATION_DESCRIPTION,
    publisher: { '@id': ids.organizationId },
  };
}

export function buildWebPageJsonLd(
  origin: string,
  meta: SeoPageMeta,
  pageType: 'WebPage' | 'AboutPage' = 'WebPage',
): Record<string, unknown> {
  const ids = getEntityIds(origin);
  const canonicalUrl = buildCanonicalUrl(meta.path, ids.base);
  return {
    '@type': pageType,
    '@id': meta.path === '/' ? ids.webpageId : `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: meta.title,
    description: meta.description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': ids.websiteId },
    about: { '@id': ids.organizationId },
    publisher: { '@id': ids.organizationId },
    ...(pageType === 'AboutPage' ? { mainEntity: { '@id': ids.organizationId } } : {}),
  };
}

export function buildWebAppJsonLd(origin: string): Record<string, unknown> {
  const ids = getEntityIds(origin);
  return {
    '@type': 'WebApplication',
    '@id': ids.webappId,
    name: SEO_SITE_NAME,
    alternateName: SEO_SITE_ALT_NAME,
    url: ids.rootUrl,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'All',
    inLanguage: 'en-IN',
    description: SEO_ORGANIZATION_DESCRIPTION,
    provider: { '@id': ids.organizationId },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
      description: 'Free starter plan with optional PRATIBHA PRO upgrade.',
    },
  };
}

export function buildBreadcrumbJsonLd(
  origin: string,
  items: Array<{ name: string; path: string }>,
): Record<string, unknown> {
  const base = normalizeSiteOrigin(origin);
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path, base),
    })),
  };
}

export function buildCourseJsonLd(
  origin: string,
  meta: SeoPageMeta,
): Record<string, unknown> | null {
  if (!meta.courseMeta) return null;
  const ids = getEntityIds(origin);
  return {
    '@type': 'Course',
    name: meta.courseMeta.name,
    description: meta.courseMeta.description,
    url: buildCanonicalUrl(meta.path, ids.base),
    educationalLevel: meta.courseMeta.difficulty,
    provider: {
      '@id': ids.organizationId,
      '@type': 'Organization',
      name: SEO_SITE_NAME,
      url: ids.rootUrl,
    },
    offers: meta.courseMeta.isFree
      ? { '@type': 'Offer', price: '0', priceCurrency: 'INR', category: 'Free' }
      : { '@type': 'Offer', price: '299', priceCurrency: 'INR', category: 'Subscription' },
  };
}

export function buildArticleJsonLd(
  origin: string,
  article: SeoBlogArticleInput,
): Record<string, unknown> {
  const ids = getEntityIds(origin);
  const url = buildCanonicalUrl(`/blog/${article.slug}`, ids.base);
  return {
    '@type': 'Article',
    headline: article.title,
    description: article.metaDescription || article.excerpt,
    mainEntityOfPage: url,
    url,
    author: {
      '@type': 'Organization',
      name: article.authorName || 'PRATIBHA Team',
      url: ids.rootUrl,
    },
    publisher: {
      '@id': ids.organizationId,
      '@type': 'Organization',
      name: SEO_SITE_NAME,
      url: ids.rootUrl,
    },
    datePublished: article.publishedAt || undefined,
    dateModified: article.updatedAt || article.publishedAt || undefined,
  };
}

export function buildJsonLdGraphForMeta(
  origin: string,
  meta: SeoPageMeta,
  article?: SeoBlogArticleInput | null,
): Array<Record<string, unknown>> {
  const graph: Array<Record<string, unknown>> = [];
  if (meta.kind === 'home') {
    graph.push(buildOrganizationJsonLd(origin));
    graph.push(buildFounderPersonJsonLd(origin));
    graph.push(buildWebSiteJsonLd(origin));
    graph.push(buildWebPageJsonLd(origin, meta, 'WebPage'));
    graph.push(buildWebAppJsonLd(origin));
  } else if (meta.kind === 'about') {
    graph.push(buildOrganizationJsonLd(origin));
    graph.push(buildFounderPersonJsonLd(origin));
    graph.push(buildWebSiteJsonLd(origin));
    graph.push(buildWebPageJsonLd(origin, meta, 'AboutPage'));
  }
  if (meta.courseMeta) {
    const course = buildCourseJsonLd(origin, meta);
    if (course) graph.push(course);
  }
  if (article) {
    graph.push(buildArticleJsonLd(origin, article));
  }
  if (meta.breadcrumbs && meta.breadcrumbs.length > 0) {
    graph.push(buildBreadcrumbJsonLd(origin, meta.breadcrumbs));
  }
  return graph;
}

export function serializeJsonLdGraph(graph: Array<Record<string, unknown>>): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

function escapeJsonForScriptTag(json: string): string {
  return json.replace(/</g, '\\u003c');
}

function renderFallbackLinkList(items: ReadonlyArray<{ path: string; label: string }>): string {
  return items
    .map((item) => `<li><a href="${escapeXml(item.path)}">${escapeXml(item.label)}</a></li>`)
    .join('');
}

export function buildServerRootFallbackHtml(
  meta: SeoPageMeta,
  origin: string,
  article?: SeoBlogArticleInput | null,
  publishedArticles: SeoBlogArticleInput[] = [],
): string {
  if (!meta.indexable || isPrivateNoindexPath(meta.path)) {
    return '<main style="max-width:48rem;margin:0 auto;padding:3rem 1.5rem;font-family:system-ui,sans-serif;color:#f8fafc;"><h1>PRATIBHA BY PALIWAL Workspace</h1><p>This area requires authentication and is excluded from search indexing.</p></main>';
  }

  const base = normalizeSiteOrigin(origin);
  const breadcrumbHtml =
    meta.breadcrumbs && meta.breadcrumbs.length > 0
      ? `<nav aria-label="Breadcrumb">${meta.breadcrumbs
          .map((b) => `<a href="${escapeXml(b.path)}">${escapeXml(b.name)}</a>`)
          .join(' / ')}</nav>`
      : '';

  const articleLinks = publishedArticles
    .filter((a) => a.status === 'published' && a.slug.trim())
    .slice(0, 8)
    .map((a) => ({ path: `/blog/${a.slug.trim()}`, label: a.title }));

  if (article) {
    return [
      '<main style="max-width:60rem;margin:0 auto;padding:3rem 1.5rem;font-family:system-ui,sans-serif;color:#f8fafc;">',
      breadcrumbHtml,
      `<p>PRATIBHA BY PALIWAL Blog · ${escapeXml(article.category)}</p>`,
      `<h1>${escapeXml(article.title)}</h1>`,
      `<p>${escapeXml(article.excerpt || meta.description)}</p>`,
      '<nav aria-label="Explore PRATIBHA BY PALIWAL">',
      '<ul>',
      renderFallbackLinkList([
        { path: '/blog', label: 'All Learning Guides & Blog' },
        { path: '/skill-library', label: '90 Practical Digital Skill Paths' },
        { path: '/earning-roadmap', label: 'Beginner Earning Roadmaps' },
        { path: '/about', label: 'About PRATIBHA BY PALIWAL' },
      ]),
      '</ul>',
      '</nav>',
      '</main>',
    ].join('');
  }

  const heading =
    meta.kind === 'home'
      ? SEO_HOMEPAGE_TITLE
      : meta.kind === 'about'
        ? 'About PRATIBHA BY PALIWAL'
        : meta.title;

  const introParagraph =
    meta.kind === 'home' || meta.kind === 'about'
      ? SEO_HOMEPAGE_INTRO
      : meta.description;

  const coreLinks = [
    { path: '/about', label: 'About PRATIBHA BY PALIWAL' },
    { path: '/skill-library', label: 'Skill Library (90 Practical Digital Skill Paths)' },
    { path: '/earning-roadmap', label: 'Beginner Earning Roadmaps' },
    { path: '/blog', label: 'PRATIBHA BY PALIWAL Blog & Learning Guides' },
    { path: '/masterclass', label: '15-Day Creative Masterclass' },
    { path: '/software-masterclass', label: 'AI Software Builder Masterclass' },
    { path: '/business-opportunities', label: 'Beginner Business Opportunities' },
    { path: '/investment-academy', label: 'Personal Finance Literacy Basics' },
    { path: '/pro', label: 'PRATIBHA PRO Plans' },
    { path: '/school-pilot', label: 'School Pilot Program' },
    { path: '/contact', label: 'Contact PRATIBHA Team' },
    { path: '/privacy', label: 'Privacy Policy' },
    { path: '/terms', label: 'Terms & Conditions' },
    { path: '/refund', label: 'Refund & Cancellation Policy' },
  ];

  return [
    '<main style="max-width:72rem;margin:0 auto;padding:3rem 1.5rem;font-family:system-ui,sans-serif;color:#f8fafc;">',
    breadcrumbHtml,
    `<p>${escapeXml(SEO_SITE_NAME)} · Online Learning Platform &amp; Practical Skills Education</p>`,
    `<h1>${escapeXml(heading)}</h1>`,
    `<p>${escapeXml(introParagraph)}</p>`,
    meta.kind === 'home' || meta.kind === 'about'
      ? `<p>Created by <strong>${escapeXml(SEO_FOUNDER_NAME)}</strong> at age 11 in ${escapeXml(SEO_BRAND_LOCATION_LABEL)}. Official website: <a href="${escapeXml(base)}/">${escapeXml(base)}/</a></p><section id="founder"><h2>Founder</h2><p><strong>${escapeXml(SEO_FOUNDER_NAME)}</strong> — ${escapeXml(SEO_FOUNDER_DESCRIPTION)}</p><p><a href="/about#founder">Read more about the founder on the About page</a></p></section>`
      : '',
    '<section><h2>Explore Platform Sections</h2><nav aria-label="Primary sections"><ul>',
    renderFallbackLinkList(coreLinks),
    '</ul></nav></section>',
    '<section><h2>Featured Skill Paths &amp; Courses</h2><ul>',
    renderFallbackLinkList(FEATURED_PUBLIC_SEO_LINKS.skills),
    '</ul></section>',
    '<section><h2>Featured Beginner Earning Roadmaps</h2><ul>',
    renderFallbackLinkList(FEATURED_PUBLIC_SEO_LINKS.roadmaps),
    '</ul></section>',
    articleLinks.length > 0
      ? `<section><h2>Published Learning Guides</h2><ul>${renderFallbackLinkList(articleLinks)}</ul></section>`
      : '',
    '</main>',
  ].join('');
}

export function injectSeoMetaIntoHtml(
  html: string,
  origin: string,
  meta: SeoPageMeta,
  article?: SeoBlogArticleInput | null,
  publishedArticles: SeoBlogArticleInput[] = [],
): string {
  const canonicalUrl = buildCanonicalUrl(meta.path, origin);
  const robotsValue = meta.indexable ? SEO_PUBLIC_ROBOTS : 'noindex, nofollow';
  const graph = buildJsonLdGraphForMeta(origin, meta, article);
  const safeTitle = escapeXml(meta.title);
  const safeDesc = escapeXml(meta.description);
  const safeCanonical = escapeXml(canonicalUrl);
  const safeSiteName = escapeXml(SEO_SITE_NAME);

  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  out = out.replace(
    /<meta\s+name="description"[^>]*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`,
  );
  out = out.replace(
    /<meta\s+name="robots"[^>]*\/?>/i,
    `<meta name="robots" content="${robotsValue}" />`,
  );
  if (/<link\s+rel="canonical"[^>]*\/?>/i.test(out)) {
    out = out.replace(
      /<link\s+rel="canonical"[^>]*\/?>/i,
      `<link rel="canonical" href="${safeCanonical}" />`,
    );
  } else {
    out = out.replace('</head>', `    <link rel="canonical" href="${safeCanonical}" />\n  </head>`);
  }
  out = out.replace(
    /<meta\s+property="og:site_name"[^>]*\/?>/i,
    `<meta property="og:site_name" content="${safeSiteName}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:type"[^>]*\/?>/i,
    `<meta property="og:type" content="${escapeXml(meta.ogType)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:title"[^>]*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"[^>]*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`,
  );
  if (/<meta\s+property="og:url"[^>]*\/?>/i.test(out)) {
    out = out.replace(
      /<meta\s+property="og:url"[^>]*\/?>/i,
      `<meta property="og:url" content="${safeCanonical}" />`,
    );
  } else {
    out = out.replace(
      '</head>',
      `    <meta property="og:url" content="${safeCanonical}" />\n  </head>`,
    );
  }
  out = out.replace(
    /<meta\s+name="twitter:title"[^>]*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[^>]*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`,
  );

  const jsonLdScript = graph.length
    ? `<script id="pratibha-jsonld" type="application/ld+json">${escapeJsonForScriptTag(
        serializeJsonLdGraph(graph),
      )}</script>`
    : '';
  if (/<script\s+id="pratibha-jsonld"[\s\S]*?<\/script>/i.test(out)) {
    out = out.replace(/<script\s+id="pratibha-jsonld"[\s\S]*?<\/script>/i, jsonLdScript);
  } else if (jsonLdScript) {
    out = out.replace('</head>', `    ${jsonLdScript}\n  </head>`);
  }

  const rootFallback = buildServerRootFallbackHtml(meta, origin, article, publishedArticles);
  if (/<div\s+id="root">[\s\S]*?<\/div>\s*(?=<script|<\/body>)/i.test(out)) {
    out = out.replace(
      /<div\s+id="root">[\s\S]*?<\/div>\s*(?=<script|<\/body>)/i,
      `<div id="root">${rootFallback}</div>\n  `,
    );
  }

  return out;
}

export function extractMarkdownInternalLinks(markdown: string): string[] {
  const out: string[] = [];
  const regex = /\[[^\]]+\]\((\/[^)\s#?]+)(?:[?#][^)]*)?\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    if (match[1]) out.push(match[1]);
  }
  return out;
}

export function auditSeoEntries(params: {
  pages: SeoPageMeta[];
  articles?: SeoBlogArticleInput[];
}): SeoAuditSummary {
  const issues: SeoAuditIssue[] = [];
  const titleMap = new Map<string, string[]>();
  const descMap = new Map<string, string[]>();
  const validPaths = new Set<string>(params.pages.map((p) => p.path));

  let missingTitles = 0;
  let missingDescriptions = 0;
  let validMetadataCount = 0;

  for (const page of params.pages) {
    if (!page.indexable) continue;
    const title = page.title.trim();
    const desc = page.description.trim();
    let pageHasError = false;

    if (!title) {
      missingTitles++;
      pageHasError = true;
      issues.push({
        path: page.path,
        severity: 'error',
        code: 'missing_title',
        message: 'Page is missing a title tag.',
      });
    } else {
      const normalizedTitle = title.toLowerCase();
      titleMap.set(normalizedTitle, [...(titleMap.get(normalizedTitle) ?? []), page.path]);
      if (title.length < 25) {
        issues.push({
          path: page.path,
          severity: 'warning',
          code: 'title_too_short',
          message: `Title is short (${title.length} chars). Aim for 30–60 chars.`,
        });
      } else if (title.length > 68) {
        issues.push({
          path: page.path,
          severity: 'warning',
          code: 'title_too_long',
          message: `Title may truncate (${title.length} chars). Aim for 30–60 chars.`,
        });
      }
    }

    if (!desc) {
      missingDescriptions++;
      pageHasError = true;
      issues.push({
        path: page.path,
        severity: 'error',
        code: 'missing_description',
        message: 'Page is missing a meta description.',
      });
    } else {
      const normalizedDesc = desc.toLowerCase();
      descMap.set(normalizedDesc, [...(descMap.get(normalizedDesc) ?? []), page.path]);
      if (desc.length < 70) {
        issues.push({
          path: page.path,
          severity: 'warning',
          code: 'description_too_short',
          message: `Description is short (${desc.length} chars). Aim for 120–160 chars.`,
        });
      } else if (desc.length > 168) {
        issues.push({
          path: page.path,
          severity: 'warning',
          code: 'description_too_long',
          message: `Description may truncate (${desc.length} chars). Aim for 120–160 chars.`,
        });
      }
    }

    if (!pageHasError) {
      validMetadataCount++;
    }
  }

  let duplicateTitles = 0;
  for (const [, paths] of titleMap) {
    if (paths.length > 1) {
      duplicateTitles++;
      issues.push({
        path: paths.join(', '),
        severity: 'warning',
        code: 'duplicate_title',
        message: `Duplicate title shared by ${paths.length} public URLs.`,
      });
    }
  }

  let duplicateDescriptions = 0;
  for (const [, paths] of descMap) {
    if (paths.length > 1) {
      duplicateDescriptions++;
      issues.push({
        path: paths.join(', '),
        severity: 'warning',
        code: 'duplicate_description',
        message: `Duplicate meta description shared by ${paths.length} public URLs.`,
      });
    }
  }

  let brokenInternalLinks = 0;
  for (const article of params.articles ?? []) {
    const links = extractMarkdownInternalLinks(article.bodyMarkdown || '');
    for (const target of links) {
      const normalized = target.length > 1 ? target.replace(/\/+$/, '') : '/';
      if (!validPaths.has(normalized) && !isPrivateNoindexPath(normalized)) {
        brokenInternalLinks++;
        issues.push({
          path: `/blog/${article.slug}`,
          severity: 'error',
          code: 'broken_internal_link',
          message: `Article links to an unknown internal path: ${target}`,
        });
      }
    }
    for (const skillId of article.relatedSkillIds ?? []) {
      if (!validPaths.has(`/skill-library/${skillId}`)) {
        brokenInternalLinks++;
        issues.push({
          path: `/blog/${article.slug}`,
          severity: 'error',
          code: 'broken_internal_link',
          message: `Related skill ID does not exist in Skill Library: ${skillId}`,
        });
      }
    }
  }

  const errorsCount = issues.filter((i) => i.severity === 'error').length;
  const warningsCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    totalPublicUrls: params.pages.filter((p) => p.indexable).length,
    missingTitles,
    missingDescriptions,
    duplicateTitles,
    duplicateDescriptions,
    brokenInternalLinks,
    warningsCount,
    errorsCount,
    validMetadataCount,
    issues,
  };
}
