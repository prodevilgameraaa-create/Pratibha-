import type {
  MarketplaceAgeGroup,
  MarketplaceAvailability,
  MarketplaceListingPublic,
  MarketplaceProductType,
  MarketplaceReportReason,
  MarketplaceReviewStatus,
  PortfolioProjectItem,
} from '../types/marketplace.ts';

export interface SeedCategoryDef {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconKey: string;
  displayOrder: number;
}

export const SEEDED_MARKETPLACE_CATEGORIES: readonly SeedCategoryDef[] = [
  {
    id: 'cat_graphic_design',
    slug: 'graphic-design',
    name: 'Graphic Design',
    description: 'Posters, brand kits, logo concepts, and visual identity assets crafted by designers.',
    iconKey: 'palette',
    displayOrder: 1,
  },
  {
    id: 'cat_website_templates',
    slug: 'website-templates',
    name: 'Website Templates',
    description: 'Responsive landing pages, portfolios, and starter layouts ready to customize.',
    iconKey: 'layout',
    displayOrder: 2,
  },
  {
    id: 'cat_ebooks_guides',
    slug: 'ebooks-and-digital-guides',
    name: 'E-books and Digital Guides',
    description: 'Original handbooks, playbooks, and step-by-step practical guides.',
    iconKey: 'book',
    displayOrder: 3,
  },
  {
    id: 'cat_study_resources',
    slug: 'study-resources',
    name: 'Study Resources',
    description: 'Structured notes, revision sheets, flashcards, and exam preparation kits.',
    iconKey: 'graduation',
    displayOrder: 4,
  },
  {
    id: 'cat_presentations',
    slug: 'presentations',
    name: 'Presentations',
    description: 'Pitch decks, classroom slide systems, and clean visual presentation templates.',
    iconKey: 'presentation',
    displayOrder: 5,
  },
  {
    id: 'cat_social_media_templates',
    slug: 'social-media-templates',
    name: 'Social Media Templates',
    description: 'Editable carousel kits, thumbnails, stories, and content calendars.',
    iconKey: 'share',
    displayOrder: 6,
  },
  {
    id: 'cat_video_editing',
    slug: 'video-editing',
    name: 'Video Editing',
    description: 'Short-form editing services, motion packs, and color-grading presets.',
    iconKey: 'film',
    displayOrder: 7,
  },
  {
    id: 'cat_writing_services',
    slug: 'writing-services',
    name: 'Writing Services',
    description: 'Copywriting, blog articles, script writing, and structured editing support.',
    iconKey: 'pen',
    displayOrder: 8,
  },
  {
    id: 'cat_website_development',
    slug: 'website-development',
    name: 'Website Development',
    description: 'Custom web builds, frontend refinements, and responsive site setup services.',
    iconKey: 'code',
    displayOrder: 9,
  },
  {
    id: 'cat_other_digital_products',
    slug: 'other-digital-products',
    name: 'Other Digital Products',
    description: 'Spreadsheets, planners, productivity systems, and original creative tools.',
    iconKey: 'box',
    displayOrder: 10,
  },
] as const;

export const PRODUCT_TYPE_LABELS: Record<MarketplaceProductType, string> = {
  digital_download: 'Digital Download',
  template: 'Template',
  service: 'Creative Service',
  study_resource: 'Study Resource',
  ebook: 'E-book / Guide',
  custom_project: 'Custom Project',
};

export const AVAILABILITY_LABELS: Record<MarketplaceAvailability, string> = {
  available: 'Available',
  limited: 'Limited Slots',
  paused: 'Paused',
  sold_out: 'Sold Out',
};

export const REVIEW_STATUS_LABELS: Record<MarketplaceReviewStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending Review',
  approved: 'Published',
  rejected: 'Needs Revision',
  suspended: 'Suspended',
};

export const REPORT_REASON_LABELS: Record<MarketplaceReportReason, string> = {
  prohibited_content: 'Prohibited or unsafe content',
  misleading: 'Misleading description or price',
  copyright: 'Copyright or stolen work',
  spam: 'Spam or duplicate listing',
  safety_concern: 'Minor safety concern',
  suspicious_file: 'Suspicious or unsafe file',
  harassment: 'Harassment or abusive conduct',
  fraud_attempt: 'Suspected fraud or scam attempt',
  other: 'Other concern',
};

export const MAX_LISTING_PRICE_INR = 500_000;
export const MAX_CART_ITEM_QUANTITY = 20;

export function slugifyMarketplaceText(input: string, maxLen = 72): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned.slice(0, maxLen) || 'item';
}

export function isValidHandle(handle: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{2,31}$/.test(handle);
}

export function sanitizeMarketplaceUrl(raw: unknown, allowRelativeAsset = false): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) return null;

  if (allowRelativeAsset && trimmed.startsWith('/api/assets/file/')) {
    const filePart = trimmed.slice('/api/assets/file/'.length);
    if (/^[a-zA-Z0-9._-]+$/.test(filePart) && !filePart.includes('..')) {
      return trimmed;
    }
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizePreviewImageList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const valid = sanitizeMarketplaceUrl(item, true);
    if (valid && !out.includes(valid)) {
      out.push(valid);
    }
    if (out.length >= 6) break;
  }
  return out;
}

export function sanitizeSkillsList(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, 40);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 12) break;
  }
  return out;
}

export function sanitizePortfolioProjects(raw: unknown): PortfolioProjectItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PortfolioProjectItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 80) : '';
    const description =
      typeof obj.description === 'string' ? obj.description.trim().slice(0, 280) : '';
    if (!title) continue;
    const safeUrl = obj.url ? sanitizeMarketplaceUrl(obj.url, false) : null;
    out.push({
      title,
      description,
      ...(safeUrl ? { url: safeUrl } : {}),
    });
    if (out.length >= 6) break;
  }
  return out;
}

export function validateCreatorProfileInput(input: {
  handle?: unknown;
  displayName?: unknown;
  bio?: unknown;
  avatarUrl?: unknown;
  skills?: unknown;
  portfolioProjects?: unknown;
  ageGroup?: unknown;
  guardianName?: unknown;
  guardianEmail?: unknown;
  guardianConsentConfirmed?: unknown;
}):
  | {
      ok: true;
      data: {
        handle: string;
        displayName: string;
        bio: string;
        avatarUrl: string | null;
        skills: string[];
        portfolioProjects: PortfolioProjectItem[];
        ageGroup: MarketplaceAgeGroup;
        guardianName: string | null;
        guardianEmail: string | null;
        guardianConsentConfirmed: boolean;
      };
    }
  | { ok: false; error: string } {
  const displayName =
    typeof input.displayName === 'string' ? input.displayName.trim().slice(0, 60) : '';
  if (displayName.length < 2) {
    return { ok: false, error: 'Display name must be at least 2 characters.' };
  }

  const rawHandle =
    typeof input.handle === 'string'
      ? input.handle.trim().toLowerCase()
      : slugifyMarketplaceText(displayName, 24);
  if (!isValidHandle(rawHandle)) {
    return {
      ok: false,
      error: 'Handle must be 3–32 characters using lowercase letters, numbers, hyphens, or underscores.',
    };
  }

  const bio = typeof input.bio === 'string' ? input.bio.trim().slice(0, 500) : '';
  const avatarUrl = input.avatarUrl
    ? sanitizeMarketplaceUrl(input.avatarUrl, true)
    : null;
  if (input.avatarUrl && typeof input.avatarUrl === 'string' && input.avatarUrl.trim() && !avatarUrl) {
    return { ok: false, error: 'Avatar image URL must be a valid uploaded image or HTTPS link.' };
  }

  const ageGroup: MarketplaceAgeGroup =
    input.ageGroup === 'under_18_with_guardian' ? 'under_18_with_guardian' : '18_plus';

  let guardianName: string | null = null;
  let guardianEmail: string | null = null;
  let guardianConsentConfirmed = false;

  if (ageGroup === 'under_18_with_guardian') {
    guardianName =
      typeof input.guardianName === 'string' ? input.guardianName.trim().slice(0, 80) : '';
    guardianEmail =
      typeof input.guardianEmail === 'string'
        ? input.guardianEmail.trim().toLowerCase().slice(0, 120)
        : '';
    guardianConsentConfirmed = input.guardianConsentConfirmed === true;

    if (guardianName.length < 2) {
      return {
        ok: false,
        error: 'Parent or legal guardian full name is required for creators under 18.',
      };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
      return {
        ok: false,
        error: 'A valid parent or legal guardian email address is required for creators under 18.',
      };
    }
    if (!guardianConsentConfirmed) {
      return {
        ok: false,
        error:
          'Guardian consent confirmation is required before a creator under 18 can publish listings.',
      };
    }
  }

  return {
    ok: true,
    data: {
      handle: rawHandle,
      displayName,
      bio,
      avatarUrl,
      skills: sanitizeSkillsList(input.skills),
      portfolioProjects: sanitizePortfolioProjects(input.portfolioProjects),
      ageGroup,
      guardianName,
      guardianEmail,
      guardianConsentConfirmed,
    },
  };
}

export function validateMarketplaceListingInput(input: {
  title?: unknown;
  description?: unknown;
  priceInr?: unknown;
  categoryId?: unknown;
  productType?: unknown;
  previewImages?: unknown;
  deliverableSummary?: unknown;
  availabilityStatus?: unknown;
}):
  | {
      ok: true;
      data: {
        title: string;
        description: string;
        priceInr: number;
        categoryId: string;
        productType: MarketplaceProductType;
        previewImages: string[];
        deliverableSummary: string;
        availabilityStatus: MarketplaceAvailability;
      };
    }
  | { ok: false; error: string } {
  const title = typeof input.title === 'string' ? input.title.trim().slice(0, 100) : '';
  if (title.length < 4) {
    return { ok: false, error: 'Listing title must be at least 4 characters.' };
  }

  const description =
    typeof input.description === 'string' ? input.description.trim().slice(0, 3000) : '';
  if (description.length < 20) {
    return { ok: false, error: 'Please write a clear description of at least 20 characters.' };
  }

  const rawPrice = Number(input.priceInr);
  if (!Number.isFinite(rawPrice) || !Number.isInteger(rawPrice) || rawPrice < 0 || rawPrice > MAX_LISTING_PRICE_INR) {
    return {
      ok: false,
      error: `Price must be a whole number in INR between 0 and ${MAX_LISTING_PRICE_INR.toLocaleString('en-IN')}.`,
    };
  }

  const categoryId = typeof input.categoryId === 'string' ? input.categoryId.trim() : '';
  if (!categoryId || categoryId.length > 80) {
    return { ok: false, error: 'Please select a valid marketplace category.' };
  }

  const allowedTypes: MarketplaceProductType[] = [
    'digital_download',
    'template',
    'service',
    'study_resource',
    'ebook',
    'custom_project',
  ];
  const productType = allowedTypes.includes(input.productType as MarketplaceProductType)
    ? (input.productType as MarketplaceProductType)
    : 'digital_download';

  const allowedAvail: MarketplaceAvailability[] = ['available', 'limited', 'paused', 'sold_out'];
  const availabilityStatus = allowedAvail.includes(
    input.availabilityStatus as MarketplaceAvailability,
  )
    ? (input.availabilityStatus as MarketplaceAvailability)
    : 'available';

  const deliverableSummary =
    typeof input.deliverableSummary === 'string'
      ? input.deliverableSummary.trim().slice(0, 400)
      : '';

  return {
    ok: true,
    data: {
      title,
      description,
      priceInr: rawPrice,
      categoryId,
      productType,
      previewImages: sanitizePreviewImageList(input.previewImages),
      deliverableSummary,
      availabilityStatus,
    },
  };
}

export function canListingUseOnlineCheckout(params: {
  ageGroup: MarketplaceAgeGroup;
  guardianVerified: boolean;
  priceInr: number;
  availabilityStatus: MarketplaceAvailability;
  reviewStatus: MarketplaceReviewStatus;
  sellerStatus: 'active' | 'suspended';
  onlinePaymentsConfigured: boolean;
}): boolean {
  if (!params.onlinePaymentsConfigured) return false;
  if (params.sellerStatus !== 'active') return false;
  if (params.reviewStatus !== 'approved') return false;
  if (params.availabilityStatus !== 'available' && params.availabilityStatus !== 'limited') {
    return false;
  }
  if (params.priceInr <= 0) return false;
  // Minors require verified guardian oversight before enabling direct online checkout/payouts
  if (params.ageGroup === 'under_18_with_guardian' && !params.guardianVerified) {
    return false;
  }
  return true;
}

export function computeAuthoritativeOrderTotals(
  items: Array<{ unitPriceInr: number; quantity: number }>,
): { subtotalPaise: number; totalPaise: number; totalInr: number } {
  let totalInr = 0;
  for (const item of items) {
    const qty = Math.max(1, Math.min(MAX_CART_ITEM_QUANTITY, Math.floor(item.quantity)));
    const unit = Math.max(0, Math.floor(item.unitPriceInr));
    totalInr += unit * qty;
  }
  const totalPaise = totalInr * 100;
  return {
    subtotalPaise: totalPaise,
    totalPaise,
    totalInr,
  };
}

export function didMaterialListingFieldsChange(
  previous: {
    title: string;
    description: string;
    priceInr: number;
    categoryId: string;
    productType: string;
    deliverableSummary: string;
    previewImages: string[];
  },
  next: {
    title: string;
    description: string;
    priceInr: number;
    categoryId: string;
    productType: string;
    deliverableSummary: string;
    previewImages: string[];
  },
): boolean {
  if (previous.title !== next.title) return true;
  if (previous.description !== next.description) return true;
  if (previous.priceInr !== next.priceInr) return true;
  if (previous.categoryId !== next.categoryId) return true;
  if (previous.productType !== next.productType) return true;
  if (previous.deliverableSummary !== next.deliverableSummary) return true;
  if (previous.previewImages.length !== next.previewImages.length) return true;
  for (let i = 0; i < previous.previewImages.length; i++) {
    if (previous.previewImages[i] !== next.previewImages[i]) return true;
  }
  return false;
}

export function formatMarketplacePrice(priceInr: number): string {
  if (!Number.isFinite(priceInr) || priceInr <= 0) return 'Free / Enquiry';
  return `₹${Math.round(priceInr).toLocaleString('en-IN')}`;
}

export function isListingPubliclyPurchasable(listing: MarketplaceListingPublic): boolean {
  return (
    listing.reviewStatus === 'approved' &&
    (listing.availabilityStatus === 'available' || listing.availabilityStatus === 'limited')
  );
}
