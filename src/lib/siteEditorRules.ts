export type SiteThemeId =
  | 'modern'
  | 'minimal'
  | 'business'
  | 'portfolio'
  | 'creative'
  | 'ecommerce';

export type SiteBlockType =
  | 'heading'
  | 'text'
  | 'image'
  | 'gallery'
  | 'button'
  | 'divider'
  | 'spacer'
  | 'navigation'
  | 'hero'
  | 'two-column'
  | 'three-column'
  | 'feature-cards'
  | 'testimonials'
  | 'contact-form'
  | 'video-embed'
  | 'social-links'
  | 'footer';

export type SiteViewportMode = 'desktop' | 'tablet' | 'mobile';

export interface SiteThemeConfig {
  id: SiteThemeId;
  label: string;
  description: string;
  pageBg: string;
  surfaceBg: string;
  surfaceBorder: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentSoft: string;
  buttonText: string;
  headingFont: string;
  bodyFont: string;
  radiusPx: number;
  swatch: [string, string, string];
}

export const SITE_THEMES: Record<SiteThemeId, SiteThemeConfig> = {
  modern: {
    id: 'modern',
    label: 'Modern',
    description: 'Deep navy surfaces with violet & cyan highlights.',
    pageBg: '#060A1B',
    surfaceBg: '#0D1330',
    surfaceBorder: 'rgba(148,163,184,0.18)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#7C3AED',
    accentSoft: 'rgba(34,211,238,0.14)',
    buttonText: '#FFFFFF',
    headingFont: 'Space Grotesk, system-ui, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    radiusPx: 14,
    swatch: ['#060A1B', '#7C3AED', '#22D3EE'],
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal',
    description: 'Crisp white canvas, generous spacing, refined monochrome.',
    pageBg: '#FFFFFF',
    surfaceBg: '#F8FAFC',
    surfaceBorder: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    accent: '#0F172A',
    accentSoft: '#F1F5F9',
    buttonText: '#FFFFFF',
    headingFont: 'Inter, system-ui, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    radiusPx: 8,
    swatch: ['#FFFFFF', '#0F172A', '#94A3B8'],
  },
  business: {
    id: 'business',
    label: 'Business',
    description: 'Clean executive layout with slate navy and royal blue.',
    pageBg: '#F8FAFC',
    surfaceBg: '#FFFFFF',
    surfaceBorder: '#CBD5E1',
    textPrimary: '#0F172A',
    textSecondary: '#334155',
    accent: '#1D4ED8',
    accentSoft: '#EFF6FF',
    buttonText: '#FFFFFF',
    headingFont: 'Inter, system-ui, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    radiusPx: 10,
    swatch: ['#F8FAFC', '#1D4ED8', '#0F172A'],
  },
  portfolio: {
    id: 'portfolio',
    label: 'Portfolio',
    description: 'Editorial charcoal showcase for creators and designers.',
    pageBg: '#0B0F19',
    surfaceBg: '#131A2B',
    surfaceBorder: 'rgba(255,255,255,0.12)',
    textPrimary: '#F8FAFC',
    textSecondary: '#A8B3C7',
    accent: '#14B8A6',
    accentSoft: 'rgba(20,184,166,0.14)',
    buttonText: '#042F2E',
    headingFont: 'Space Grotesk, system-ui, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    radiusPx: 12,
    swatch: ['#0B0F19', '#14B8A6', '#F8FAFC'],
  },
  creative: {
    id: 'creative',
    label: 'Creative',
    description: 'Warm sand backdrop with bold coral & indigo accents.',
    pageBg: '#FFFBF5',
    surfaceBg: '#FFFFFF',
    surfaceBorder: '#FED7AA',
    textPrimary: '#1C1917',
    textSecondary: '#57534E',
    accent: '#EA580C',
    accentSoft: '#FFF7ED',
    buttonText: '#FFFFFF',
    headingFont: 'Space Grotesk, system-ui, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    radiusPx: 18,
    swatch: ['#FFFBF5', '#EA580C', '#4F46E5'],
  },
  ecommerce: {
    id: 'ecommerce',
    label: 'E-commerce',
    description: 'High-contrast storefront styling with emerald callouts.',
    pageBg: '#F9FAFB',
    surfaceBg: '#FFFFFF',
    surfaceBorder: '#E5E7EB',
    textPrimary: '#111827',
    textSecondary: '#4B5563',
    accent: '#059669',
    accentSoft: '#ECFDF5',
    buttonText: '#FFFFFF',
    headingFont: 'Inter, system-ui, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    radiusPx: 10,
    swatch: ['#F9FAFB', '#059669', '#111827'],
  },
};

export interface SiteBlockStyles {
  backgroundColor?: string;
  textColor?: string;
  paddingY?: number;
  paddingX?: number;
  marginTop?: number;
  marginBottom?: number;
  align?: 'left' | 'center' | 'right';
  widthPct?: number;
  minHeightPx?: number;
  fontSizePx?: number;
  borderRadiusPx?: number;
}

export interface SiteBlock {
  id: string;
  type: SiteBlockType;
  label: string;
  props: Record<string, unknown>;
  styles: SiteBlockStyles;
}

export interface SitePage {
  id: string;
  title: string;
  slug: string;
  isHome: boolean;
  showInNav: boolean;
  blocks: SiteBlock[];
}

export interface SiteAssetRef {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export interface SiteDocument {
  version: 1;
  siteName: string;
  tagline: string;
  themeId: SiteThemeId;
  pages: SitePage[];
  assets: SiteAssetRef[];
  seoDescription: string;
  updatedAt: string;
}

export interface SiteBlockCatalogEntry {
  type: SiteBlockType;
  label: string;
  category: 'Basic' | 'Layout' | 'Content' | 'Media' | 'Navigation';
  description: string;
}

export const SITE_BLOCK_CATALOG: SiteBlockCatalogEntry[] = [
  { type: 'heading', label: 'Heading', category: 'Basic', description: 'Section title or headline' },
  { type: 'text', label: 'Text', category: 'Basic', description: 'Rich body copy block' },
  { type: 'button', label: 'Button', category: 'Basic', description: 'Call-to-action button' },
  { type: 'divider', label: 'Divider', category: 'Basic', description: 'Horizontal separator line' },
  { type: 'spacer', label: 'Spacer', category: 'Basic', description: 'Adjustable vertical gap' },
  { type: 'navigation', label: 'Navigation', category: 'Navigation', description: 'Brand & page nav bar' },
  { type: 'hero', label: 'Hero Section', category: 'Layout', description: 'Headline, intro & CTA banner' },
  { type: 'two-column', label: 'Two Columns', category: 'Layout', description: 'Side-by-side 2-column grid' },
  { type: 'three-column', label: 'Three Columns', category: 'Layout', description: 'Balanced 3-column layout' },
  { type: 'feature-cards', label: 'Feature Cards', category: 'Content', description: 'Structured highlight cards' },
  { type: 'testimonials', label: 'Testimonials', category: 'Content', description: 'Customer or learner quotes' },
  { type: 'contact-form', label: 'Contact Form', category: 'Content', description: 'Inquiry form section' },
  { type: 'image', label: 'Image', category: 'Media', description: 'Single responsive image' },
  { type: 'gallery', label: 'Gallery', category: 'Media', description: 'Multi-image visual grid' },
  { type: 'video-embed', label: 'Video Embed', category: 'Media', description: 'YouTube or Vimeo player' },
  { type: 'social-links', label: 'Social Links', category: 'Navigation', description: 'Social profile link bar' },
  { type: 'footer', label: 'Footer', category: 'Navigation', description: 'Closing links & copyright' },
];

export type AiSitePatchOp =
  | { op: 'set_theme'; themeId: SiteThemeId }
  | { op: 'set_site_meta'; siteName?: string; tagline?: string; seoDescription?: string }
  | { op: 'add_block'; pageSlug?: string; blockType: SiteBlockType; position?: 'top' | 'bottom'; props?: Record<string, unknown>; styles?: SiteBlockStyles }
  | { op: 'update_block_by_type'; pageSlug?: string; blockType: SiteBlockType; props?: Record<string, unknown>; styles?: SiteBlockStyles }
  | { op: 'add_page'; title: string; slug: string; showInNav?: boolean; includeHero?: boolean; includeFeatures?: boolean; includeContact?: boolean }
  | { op: 'improve_typography'; scale?: 'editorial' | 'compact' | 'bold' };

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeSlug(raw: string, fallback = 'page'): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function sanitizeSafeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '#';
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('mailto:') || trimmed.startsWith('tel:')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

export function parseVideoEmbedUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube.com/embed/${v}`;
      }
      const embedMatch = url.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) {
        return `https://www.youtube.com/embed/${embedMatch[1]}`;
      }
    }
    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube.com/embed/${id}`;
      }
    }
    if (host === 'vimeo.com') {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^\d{5,15}$/.test(id)) {
        return `https://player.vimeo.com/video/${id}`;
      }
    }
    if (host === 'player.vimeo.com') {
      const match = url.pathname.match(/^\/video\/(\d{5,15})/);
      if (match) {
        return `https://player.vimeo.com/video/${match[1]}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function createSiteBlock(type: SiteBlockType, overrides?: { props?: Record<string, unknown>; styles?: SiteBlockStyles }): SiteBlock {
  const baseDefaults: Record<SiteBlockType, { label: string; props: Record<string, unknown>; styles: SiteBlockStyles }> = {
    heading: {
      label: 'Heading',
      props: { text: 'Clear Section Headline', level: 'h2' },
      styles: { paddingY: 20, paddingX: 24, align: 'left', widthPct: 100 },
    },
    text: {
      label: 'Text',
      props: {
        text: 'Write a concise paragraph explaining your idea, project, or service. Click directly on any text inside the canvas to edit it.',
      },
      styles: { paddingY: 12, paddingX: 24, align: 'left', widthPct: 100 },
    },
    image: {
      label: 'Image',
      props: {
        src: '',
        alt: 'Uploaded showcase image',
        caption: 'Add a short caption describing this visual.',
        assetId: '',
      },
      styles: { paddingY: 20, paddingX: 24, align: 'center', widthPct: 100, borderRadiusPx: 12 },
    },
    gallery: {
      label: 'Gallery',
      props: {
        title: 'Project Gallery',
        items: [
          { src: '', alt: 'Gallery item 1', caption: 'Highlight 1', assetId: '' },
          { src: '', alt: 'Gallery item 2', caption: 'Highlight 2', assetId: '' },
          { src: '', alt: 'Gallery item 3', caption: 'Highlight 3', assetId: '' },
        ],
      },
      styles: { paddingY: 32, paddingX: 24, widthPct: 100 },
    },
    button: {
      label: 'Button',
      props: { text: 'Get Started', href: '#contact', variant: 'primary' },
      styles: { paddingY: 14, paddingX: 24, align: 'left', widthPct: 100 },
    },
    divider: {
      label: 'Divider',
      props: { thicknessPx: 1 },
      styles: { paddingY: 16, paddingX: 24, widthPct: 100 },
    },
    spacer: {
      label: 'Spacer',
      props: { heightPx: 48 },
      styles: { paddingY: 0, paddingX: 0, widthPct: 100, minHeightPx: 48 },
    },
    navigation: {
      label: 'Navigation',
      props: { brand: 'My Studio', showCta: true, ctaLabel: 'Contact', ctaHref: '/contact' },
      styles: { paddingY: 16, paddingX: 24, widthPct: 100 },
    },
    hero: {
      label: 'Hero Section',
      props: {
        eyebrow: 'FEATURED LAUNCH',
        heading: 'Build Something Remarkable',
        subheading: 'Showcase your skills, services, or project portfolio with a clean, responsive layout.',
        ctaLabel: 'Explore Work',
        ctaHref: '#work',
        secondaryLabel: 'Learn More',
        secondaryHref: '#about',
      },
      styles: { paddingY: 64, paddingX: 28, align: 'center', widthPct: 100 },
    },
    'two-column': {
      label: 'Two Columns',
      props: {
        leftTitle: 'Problem We Solve',
        leftBody: 'Describe the core challenge your audience faces in simple, direct language.',
        rightTitle: 'Our Approach',
        rightBody: 'Explain how your work delivers clear, measurable value without fluff.',
      },
      styles: { paddingY: 36, paddingX: 24, widthPct: 100 },
    },
    'three-column': {
      label: 'Three Columns',
      props: {
        columns: [
          { title: 'Plan', body: 'Map goals, pages, and priorities clearly.' },
          { title: 'Build', body: 'Assemble sections and upload real visuals.' },
          { title: 'Publish', body: 'Preview across screens and share live.' },
        ],
      },
      styles: { paddingY: 36, paddingX: 24, widthPct: 100 },
    },
    'feature-cards': {
      label: 'Feature Cards',
      props: {
        heading: 'What Makes This Stand Out',
        cards: [
          { tag: '01', title: 'Fast & Responsive', description: 'Adapts naturally across desktop, tablet, and phone.' },
          { tag: '02', title: 'Structured Content', description: 'Clean hierarchy designed for readability and trust.' },
          { tag: '03', title: 'Easy Updates', description: 'Edit sections, pages, and themes whenever you grow.' },
        ],
      },
      styles: { paddingY: 40, paddingX: 24, widthPct: 100 },
    },
    testimonials: {
      label: 'Testimonials',
      props: {
        heading: 'Voices From Collaborators',
        items: [
          { quote: 'Thoughtful layout, clear communication, and delivered on schedule.', author: 'Ananya Verma', role: 'Project Partner' },
          { quote: 'Turned a rough idea into a crisp, mobile-ready site we are proud to share.', author: 'Rohan Mehta', role: 'Community Lead' },
        ],
      },
      styles: { paddingY: 40, paddingX: 24, widthPct: 100 },
    },
    'contact-form': {
      label: 'Contact Form',
      props: {
        heading: 'Get in Touch',
        subheading: 'Have a question or project brief? Send a message below.',
        buttonLabel: 'Send Message',
        emailPlaceholder: 'you@example.com',
        note: 'Form submissions are validated in-browser. Connect your email/CRM endpoint to deliver live inquiries.',
      },
      styles: { paddingY: 40, paddingX: 24, widthPct: 100 },
    },
    'video-embed': {
      label: 'Video Embed',
      props: {
        title: 'Featured Walkthrough',
        url: '',
        caption: 'Paste a YouTube or Vimeo link in the properties panel to embed.',
      },
      styles: { paddingY: 32, paddingX: 24, widthPct: 100, borderRadiusPx: 12 },
    },
    'social-links': {
      label: 'Social Links',
      props: {
        heading: 'Connect Online',
        links: [
          { label: 'LinkedIn', href: 'https://linkedin.com' },
          { label: 'GitHub', href: 'https://github.com' },
          { label: 'YouTube', href: 'https://youtube.com' },
        ],
      },
      styles: { paddingY: 24, paddingX: 24, align: 'center', widthPct: 100 },
    },
    footer: {
      label: 'Footer',
      props: {
        brand: 'My Studio',
        copyright: `© ${new Date().getFullYear()} My Studio. All rights reserved.`,
        links: [
          { label: 'Home', href: '/' },
          { label: 'About', href: '/about' },
          { label: 'Contact', href: '/contact' },
        ],
      },
      styles: { paddingY: 28, paddingX: 24, widthPct: 100 },
    },
  };

  const def = baseDefaults[type];
  return {
    id: createId(type),
    type,
    label: def.label,
    props: { ...structuredClone(def.props), ...(overrides?.props ?? {}) },
    styles: { ...def.styles, ...(overrides?.styles ?? {}) },
  };
}

export function createDefaultSiteDocument(siteName = 'My PRATIBHA Site'): SiteDocument {
  const navBlock = createSiteBlock('navigation', {
    props: { brand: siteName, showCta: true, ctaLabel: 'Contact', ctaHref: '/contact' },
  });
  const footerBlock = createSiteBlock('footer', {
    props: {
      brand: siteName,
      copyright: `© ${new Date().getFullYear()} ${siteName}. Built with PRATIBHA Web Editor.`,
      links: [
        { label: 'Home', href: '/' },
        { label: 'About', href: '/about' },
        { label: 'Contact', href: '/contact' },
      ],
    },
  });

  return {
    version: 1,
    siteName,
    tagline: 'Practical showcase & portfolio built visually.',
    themeId: 'modern',
    seoDescription: `${siteName} — crafted with PRATIBHA Web Editor.`,
    assets: [],
    updatedAt: new Date().toISOString(),
    pages: [
      {
        id: createId('page'),
        title: 'Home',
        slug: 'home',
        isHome: true,
        showInNav: true,
        blocks: [
          navBlock,
          createSiteBlock('hero', {
            props: {
              eyebrow: 'WELCOME',
              heading: `Hello from ${siteName}`,
              subheading: 'Click any heading or paragraph to edit live, drag new sections from the left panel, and preview on desktop, tablet, or mobile.',
              ctaLabel: 'See Highlights',
              ctaHref: '#highlights',
              secondaryLabel: 'Get in Touch',
              secondaryHref: '/contact',
            },
          }),
          createSiteBlock('feature-cards'),
          createSiteBlock('two-column'),
          footerBlock,
        ],
      },
      {
        id: createId('page'),
        title: 'About',
        slug: 'about',
        isHome: false,
        showInNav: true,
        blocks: [
          createSiteBlock('navigation', { props: { brand: siteName, showCta: true, ctaLabel: 'Contact', ctaHref: '/contact' } }),
          createSiteBlock('heading', { props: { text: 'About This Project', level: 'h1' } }),
          createSiteBlock('text', { props: { text: 'Share your mission, story, skills, and what makes your work meaningful.' } }),
          createSiteBlock('testimonials'),
          createSiteBlock('footer', { props: { brand: siteName, copyright: `© ${new Date().getFullYear()} ${siteName}.`, links: [{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' }] } }),
        ],
      },
      {
        id: createId('page'),
        title: 'Contact',
        slug: 'contact',
        isHome: false,
        showInNav: true,
        blocks: [
          createSiteBlock('navigation', { props: { brand: siteName, showCta: false } }),
          createSiteBlock('contact-form'),
          createSiteBlock('social-links'),
          createSiteBlock('footer', { props: { brand: siteName, copyright: `© ${new Date().getFullYear()} ${siteName}.`, links: [{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' }] } }),
        ],
      },
    ],
  };
}

export function insertBlockAt(blocks: SiteBlock[], newBlock: SiteBlock, index: number): SiteBlock[] {
  const safeIndex = Math.max(0, Math.min(blocks.length, index));
  const next = [...blocks];
  next.splice(safeIndex, 0, newBlock);
  return next;
}

export function reorderBlock(blocks: SiteBlock[], fromIndex: number, toIndex: number): SiteBlock[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= blocks.length || toIndex >= blocks.length) {
    return blocks;
  }
  const next = [...blocks];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function duplicateBlock(blocks: SiteBlock[], blockId: string): { blocks: SiteBlock[]; newBlockId: string | null } {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx < 0) return { blocks, newBlockId: null };
  const original = blocks[idx];
  const clone: SiteBlock = {
    ...original,
    id: createId(original.type),
    props: structuredClone(original.props),
    styles: { ...original.styles },
  };
  const next = [...blocks];
  next.splice(idx + 1, 0, clone);
  return { blocks: next, newBlockId: clone.id };
}

export function deleteBlock(blocks: SiteBlock[], blockId: string): SiteBlock[] {
  return blocks.filter((b) => b.id !== blockId);
}

export function ensureUniquePageSlug(pages: SitePage[], desired: string, excludePageId?: string): string {
  const base = sanitizeSlug(desired, 'page');
  const existing = new Set(pages.filter((p) => p.id !== excludePageId).map((p) => p.slug));
  if (!existing.has(base)) return base;
  let n = 2;
  while (existing.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export function addSitePage(doc: SiteDocument, title: string, customSlug?: string): { doc: SiteDocument; pageId: string } {
  const cleanTitle = title.trim().slice(0, 48) || 'New Page';
  const slug = ensureUniquePageSlug(doc.pages, customSlug || cleanTitle);
  const newPage: SitePage = {
    id: createId('page'),
    title: cleanTitle,
    slug,
    isHome: doc.pages.length === 0,
    showInNav: true,
    blocks: [
      createSiteBlock('navigation', { props: { brand: doc.siteName, showCta: true, ctaLabel: 'Home', ctaHref: '/' } }),
      createSiteBlock('hero', {
        props: {
          eyebrow: cleanTitle.toUpperCase(),
          heading: cleanTitle,
          subheading: 'Describe what visitors will find on this page.',
          ctaLabel: 'Learn More',
          ctaHref: '#details',
          secondaryLabel: '',
          secondaryHref: '',
        },
      }),
      createSiteBlock('text'),
      createSiteBlock('footer', { props: { brand: doc.siteName, copyright: `© ${new Date().getFullYear()} ${doc.siteName}.`, links: [{ label: 'Home', href: '/' }] } }),
    ],
  };
  return {
    doc: { ...doc, pages: [...doc.pages, newPage], updatedAt: new Date().toISOString() },
    pageId: newPage.id,
  };
}

export function duplicateSitePage(doc: SiteDocument, pageId: string): { doc: SiteDocument; pageId: string | null } {
  const source = doc.pages.find((p) => p.id === pageId);
  if (!source) return { doc, pageId: null };
  const slug = ensureUniquePageSlug(doc.pages, `${source.slug}-copy`);
  const copy: SitePage = {
    id: createId('page'),
    title: `${source.title} Copy`.slice(0, 48),
    slug,
    isHome: false,
    showInNav: source.showInNav,
    blocks: source.blocks.map((b) => ({
      ...b,
      id: createId(b.type),
      props: structuredClone(b.props),
      styles: { ...b.styles },
    })),
  };
  return {
    doc: { ...doc, pages: [...doc.pages, copy], updatedAt: new Date().toISOString() },
    pageId: copy.id,
  };
}

export function deleteSitePage(doc: SiteDocument, pageId: string): SiteDocument {
  if (doc.pages.length <= 1) return doc;
  const remaining = doc.pages.filter((p) => p.id !== pageId);
  if (remaining.length === doc.pages.length) return doc;
  if (!remaining.some((p) => p.isHome)) {
    remaining[0] = { ...remaining[0], isHome: true };
  }
  return { ...doc, pages: remaining, updatedAt: new Date().toISOString() };
}

export function setHomepage(doc: SiteDocument, pageId: string): SiteDocument {
  if (!doc.pages.some((p) => p.id === pageId)) return doc;
  return {
    ...doc,
    pages: doc.pages.map((p) => ({ ...p, isHome: p.id === pageId })),
    updatedAt: new Date().toISOString(),
  };
}

export function collectUsedAssetIds(doc: SiteDocument): Set<string> {
  const used = new Set<string>();
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      if (block.type === 'image') {
        const assetId = block.props.assetId;
        if (typeof assetId === 'string' && assetId) used.add(assetId);
      } else if (block.type === 'gallery' && Array.isArray(block.props.items)) {
        for (const item of block.props.items) {
          if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).assetId === 'string') {
            const aid = (item as Record<string, unknown>).assetId as string;
            if (aid) used.add(aid);
          }
        }
      }
    }
  }
  return used;
}

export function applyAiPatchOperations(
  doc: SiteDocument,
  activePageId: string,
  ops: AiSitePatchOp[],
): { doc: SiteDocument; appliedSummary: string[]; activePageId: string } {
  let next: SiteDocument = structuredClone(doc);
  let targetActivePageId = activePageId;
  const appliedSummary: string[] = [];

  for (const op of ops) {
    if (op.op === 'set_theme' && op.themeId in SITE_THEMES) {
      next.themeId = op.themeId;
      appliedSummary.push(`Switched theme to ${SITE_THEMES[op.themeId].label}`);
    } else if (op.op === 'set_site_meta') {
      if (typeof op.siteName === 'string' && op.siteName.trim()) {
        next.siteName = op.siteName.trim().slice(0, 80);
      }
      if (typeof op.tagline === 'string' && op.tagline.trim()) {
        next.tagline = op.tagline.trim().slice(0, 160);
      }
      if (typeof op.seoDescription === 'string' && op.seoDescription.trim()) {
        next.seoDescription = op.seoDescription.trim().slice(0, 220);
      }
      appliedSummary.push('Updated site metadata');
    } else if (op.op === 'add_page') {
      const added = addSitePage(next, op.title, op.slug);
      next = added.doc;
      targetActivePageId = added.pageId;
      const pageIdx = next.pages.findIndex((p) => p.id === added.pageId);
      if (pageIdx >= 0) {
        const blocks: SiteBlock[] = [
          createSiteBlock('navigation', { props: { brand: next.siteName, showCta: true, ctaLabel: 'Contact', ctaHref: '/contact' } }),
        ];
        if (op.includeHero !== false) {
          blocks.push(
            createSiteBlock('hero', {
              props: { eyebrow: op.title.toUpperCase(), heading: op.title, subheading: `Explore our ${op.title.toLowerCase()} offerings and highlights.` },
            }),
          );
        }
        if (op.includeFeatures) {
          blocks.push(createSiteBlock('feature-cards', { props: { heading: `${op.title} Highlights` } }));
        }
        if (op.includeContact) {
          blocks.push(createSiteBlock('contact-form'));
        }
        blocks.push(createSiteBlock('footer', { props: { brand: next.siteName, copyright: `© ${new Date().getFullYear()} ${next.siteName}.`, links: [{ label: 'Home', href: '/' }] } }));
        next.pages[pageIdx] = {
          ...next.pages[pageIdx],
          showInNav: op.showInNav !== false,
          blocks,
        };
      }
      appliedSummary.push(`Added page "${op.title}"`);
    } else if (op.op === 'add_block') {
      const validType = SITE_BLOCK_CATALOG.some((c) => c.type === op.blockType);
      if (!validType) continue;
      const page =
        (op.pageSlug ? next.pages.find((p) => p.slug === op.pageSlug) : undefined) ??
        next.pages.find((p) => p.id === targetActivePageId) ??
        next.pages[0];
      if (!page) continue;
      const block = createSiteBlock(op.blockType, { props: op.props, styles: op.styles });
      if (op.position === 'top') {
        const navIdx = page.blocks.findIndex((b) => b.type === 'navigation');
        page.blocks = insertBlockAt(page.blocks, block, navIdx >= 0 ? navIdx + 1 : 0);
      } else {
        const footerIdx = page.blocks.findIndex((b) => b.type === 'footer');
        page.blocks = insertBlockAt(page.blocks, block, footerIdx >= 0 ? footerIdx : page.blocks.length);
      }
      appliedSummary.push(`Added ${block.label} block to ${page.title}`);
    } else if (op.op === 'update_block_by_type') {
      const page =
        (op.pageSlug ? next.pages.find((p) => p.slug === op.pageSlug) : undefined) ??
        next.pages.find((p) => p.id === targetActivePageId) ??
        next.pages[0];
      if (!page) continue;
      const block = page.blocks.find((b) => b.type === op.blockType);
      if (!block) continue;
      if (op.props && typeof op.props === 'object') {
        block.props = { ...block.props, ...op.props };
      }
      if (op.styles && typeof op.styles === 'object') {
        block.styles = { ...block.styles, ...op.styles };
      }
      appliedSummary.push(`Updated ${block.label} on ${page.title}`);
    } else if (op.op === 'improve_typography') {
      const headingSize = op.scale === 'bold' ? 44 : op.scale === 'compact' ? 32 : 38;
      const bodySize = op.scale === 'bold' ? 18 : op.scale === 'compact' ? 15 : 16;
      for (const page of next.pages) {
        for (const block of page.blocks) {
          if (block.type === 'heading' || block.type === 'hero') {
            block.styles = { ...block.styles, fontSizePx: headingSize, paddingY: Math.max(24, block.styles.paddingY ?? 24) };
          } else if (block.type === 'text') {
            block.styles = { ...block.styles, fontSizePx: bodySize };
          }
        }
      }
      appliedSummary.push(`Refined typography scale (${op.scale ?? 'editorial'})`);
    }
  }

  next.updatedAt = new Date().toISOString();
  return { doc: next, appliedSummary, activePageId: targetActivePageId };
}

export function normalizeSiteDocument(raw: unknown, fallbackName = 'My PRATIBHA Site'): SiteDocument {
  if (!raw || typeof raw !== 'object') return createDefaultSiteDocument(fallbackName);
  const obj = raw as Partial<SiteDocument>;
  const themeId: SiteThemeId =
    obj.themeId && obj.themeId in SITE_THEMES ? obj.themeId : 'modern';
  const pages = Array.isArray(obj.pages) && obj.pages.length > 0
    ? obj.pages
        .filter((p): p is SitePage => Boolean(p && typeof p === 'object' && typeof p.id === 'string' && typeof p.title === 'string'))
        .map((p, idx) => ({
          id: p.id,
          title: p.title.slice(0, 60),
          slug: sanitizeSlug(p.slug || p.title, `page-${idx + 1}`),
          isHome: Boolean(p.isHome),
          showInNav: p.showInNav !== false,
          blocks: Array.isArray(p.blocks)
            ? p.blocks.filter((b): b is SiteBlock => Boolean(b && typeof b === 'object' && typeof b.id === 'string' && typeof b.type === 'string'))
            : [],
        }))
    : createDefaultSiteDocument(fallbackName).pages;

  if (!pages.some((p) => p.isHome)) {
    pages[0] = { ...pages[0], isHome: true };
  }

  const assets = Array.isArray(obj.assets)
    ? obj.assets.filter((a): a is SiteAssetRef => Boolean(a && typeof a === 'object' && typeof a.id === 'string' && typeof a.url === 'string'))
    : [];

  return {
    version: 1,
    siteName: typeof obj.siteName === 'string' && obj.siteName.trim() ? obj.siteName.trim().slice(0, 80) : fallbackName,
    tagline: typeof obj.tagline === 'string' ? obj.tagline.slice(0, 160) : '',
    themeId,
    pages,
    assets,
    seoDescription: typeof obj.seoDescription === 'string' ? obj.seoDescription.slice(0, 220) : '',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}
