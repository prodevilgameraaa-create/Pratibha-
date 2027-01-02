import crypto from 'node:crypto';
import {
  didMaterialListingFieldsChange,
  slugifyMarketplaceText,
  validateCreatorProfileInput,
  validateMarketplaceListingInput,
} from '../../src/lib/marketplaceRules.ts';
import type {
  CreatorProfilePrivate,
  CreatorProfilePublic,
  MarketplaceAgeGroup,
  MarketplaceAvailability,
  MarketplaceCategory,
  MarketplaceEnquiry,
  MarketplaceListingPublic,
  MarketplaceListingSeller,
  MarketplaceProductType,
  MarketplaceReportReason,
  MarketplaceReviewStatus,
  MarketplaceSellerStatus,
  OwnerMarketplaceOverview,
  PortfolioProjectItem,
  SellerDashboardPayload,
  ShopHomePayload,
} from '../../src/types/marketplace.ts';
import { getDb } from './db.ts';
import {
  getDirectMarketplacePolicy,
  getReportedConversationsForOwner,
  getSuspiciousFilesForOwner,
  getUnreadCountsForUser,
  listAllModerationReportsForOwner,
  listConversationsForUser,
  listDeliveriesForSeller,
  listMarketplaceAuditLogs,
  listNotificationsForUser,
  recordMarketplaceAuditLog,
  submitModerationReport,
} from './directMarketplaceService.ts';

function safeParseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function getMarketplacePolicySummary() {
  return getDirectMarketplacePolicy();
}

function ensureUniqueListingSlug(baseTitle: string, excludeId?: string): string {
  const db = getDb();
  const base = slugifyMarketplaceText(baseTitle, 56);
  let candidate = base;
  for (let i = 0; i < 6; i++) {
    const row = excludeId
      ? db.prepare('SELECT id FROM marketplace_listings WHERE slug = ? AND id != ? LIMIT 1').get(candidate, excludeId)
      : db.prepare('SELECT id FROM marketplace_listings WHERE slug = ? LIMIT 1').get(candidate);
    if (!row) return candidate;
    candidate = `${base}-${crypto.randomBytes(2).toString('hex')}`;
  }
  return `${base}-${crypto.randomBytes(4).toString('hex')}`;
}

function mapCategoryRow(row: Record<string, unknown>): MarketplaceCategory {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description ?? ''),
    iconKey: String(row.icon_key ?? 'box'),
    displayOrder: Number(row.display_order ?? 0),
    isActive: Number(row.is_active ?? 0) === 1,
    publishedCount: Number(row.published_count ?? 0),
  };
}

function mapCreatorPublic(row: Record<string, unknown>): CreatorProfilePublic {
  return {
    userId: String(row.user_id),
    handle: String(row.handle),
    displayName: String(row.display_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    bio: String(row.bio ?? ''),
    skills: safeParseJsonArray<string>(String(row.skills_json ?? '[]')),
    portfolioProjects: safeParseJsonArray<PortfolioProjectItem>(
      String(row.portfolio_projects_json ?? '[]'),
    ),
    isVerified: Number(row.is_verified ?? 0) === 1,
    verifiedAt: row.verified_at ? String(row.verified_at) : null,
    sellerStatus: (row.seller_status === 'suspended' ? 'suspended' : 'active') as MarketplaceSellerStatus,
    ageGroup: (row.age_group === 'under_18_with_guardian'
      ? 'under_18_with_guardian'
      : '18_plus') as MarketplaceAgeGroup,
    guardianVerified: Number(row.guardian_verified ?? 0) === 1,
    publishedListingsCount: Number(row.published_listings_count ?? 0),
    createdAt: String(row.created_at),
  };
}

function mapCreatorPrivate(row: Record<string, unknown>): CreatorProfilePrivate {
  const pub = mapCreatorPublic(row);
  return {
    ...pub,
    guardianName: row.guardian_name ? String(row.guardian_name) : null,
    guardianEmail: row.guardian_email ? String(row.guardian_email) : null,
    guardianConsentConfirmed: Number(row.guardian_consent_confirmed ?? 0) === 1,
    guardianConsentAt: row.guardian_consent_at ? String(row.guardian_consent_at) : null,
  };
}

function mapListingPublic(
  row: Record<string, unknown>,
  _unused = false,
): MarketplaceListingPublic {
  const ageGroup: MarketplaceAgeGroup =
    row.creator_age_group === 'under_18_with_guardian'
      ? 'under_18_with_guardian'
      : '18_plus';
  const guardianVerified = Number(row.creator_guardian_verified ?? 0) === 1;
  const reviewStatus = String(row.review_status ?? 'pending_review') as MarketplaceReviewStatus;
  const availabilityStatus = String(row.availability_status ?? 'available') as MarketplaceAvailability;
  const priceInr = Number(row.price_inr ?? 0);

  return {
    id: String(row.id),
    slug: String(row.slug),
    sellerUserId: String(row.seller_user_id),
    categoryId: String(row.category_id),
    categorySlug: String(row.category_slug ?? ''),
    categoryName: String(row.category_name ?? 'Other'),
    title: String(row.title),
    description: String(row.description),
    productType: String(row.product_type ?? 'digital_download') as MarketplaceProductType,
    priceInr,
    currency: 'INR',
    previewImages: safeParseJsonArray<string>(String(row.preview_images_json ?? '[]')),
    deliverableSummary: String(row.deliverable_summary ?? ''),
    availabilityStatus,
    reviewStatus,
    isFeatured: Number(row.is_featured ?? 0) === 1,
    viewsCount: Number(row.views_count ?? 0),
    publishedAt: row.published_at ? String(row.published_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    creator: {
      userId: String(row.seller_user_id),
      handle: String(row.creator_handle ?? ''),
      displayName: String(row.creator_display_name ?? 'Creator'),
      avatarUrl: row.creator_avatar_url ? String(row.creator_avatar_url) : null,
      isVerified: Number(row.creator_is_verified ?? 0) === 1,
      ageGroup,
      guardianVerified,
    },
  };
}

const LISTING_BASE_SELECT = `
  SELECT
    l.*,
    c.slug AS category_slug,
    c.name AS category_name,
    cp.handle AS creator_handle,
    cp.display_name AS creator_display_name,
    cp.avatar_url AS creator_avatar_url,
    cp.is_verified AS creator_is_verified,
    cp.age_group AS creator_age_group,
    cp.guardian_verified AS creator_guardian_verified,
    cp.seller_status AS creator_seller_status
  FROM marketplace_listings l
  JOIN marketplace_categories c ON c.id = l.category_id
  JOIN creator_profiles cp ON cp.user_id = l.seller_user_id
`;

function recordListingReviewEvent(params: {
  listingId: string;
  reviewerEmail: string;
  action: 'submitted' | 'approved' | 'rejected' | 'removed' | 'suspended' | 'restored' | 'featured' | 'unfeatured';
  note?: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO marketplace_listing_reviews (id, listing_id, reviewer_email, action, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    `rev_${crypto.randomBytes(8).toString('hex')}`,
    params.listingId,
    params.reviewerEmail,
    params.action,
    (params.note ?? '').slice(0, 500),
    new Date().toISOString(),
  );
}

// =========================================================================
// PUBLIC SHOP QUERIES
// =========================================================================

export function listMarketplaceCategories(includeInactive = false): MarketplaceCategory[] {
  const db = getDb();
  const where = includeInactive ? '' : 'WHERE c.is_active = 1';
  const rows = db
    .prepare(`
      SELECT c.*,
        (
          SELECT COUNT(*)
          FROM marketplace_listings l
          JOIN creator_profiles cp ON cp.user_id = l.seller_user_id
          WHERE l.category_id = c.id
            AND l.review_status = 'approved'
            AND cp.seller_status = 'active'
        ) AS published_count
      FROM marketplace_categories c
      ${where}
      ORDER BY c.display_order ASC, c.name ASC
    `)
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapCategoryRow);
}

export function listPublicCreators(limit = 24): CreatorProfilePublic[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const rows = db
    .prepare(`
      SELECT cp.*,
        (
          SELECT COUNT(*)
          FROM marketplace_listings l
          WHERE l.seller_user_id = cp.user_id
            AND l.review_status = 'approved'
        ) AS published_listings_count
      FROM creator_profiles cp
      WHERE cp.seller_status = 'active'
      ORDER BY cp.is_verified DESC, published_listings_count DESC, cp.created_at DESC
      LIMIT ?
    `)
    .all(safeLimit) as Array<Record<string, unknown>>;
  return rows.map(mapCreatorPublic);
}

export function getPublicCreatorByHandle(handle: string): {
  creator: CreatorProfilePublic;
  listings: MarketplaceListingPublic[];
} | null {
  const db = getDb();
  const clean = handle.trim().toLowerCase();
  const row = db
    .prepare(`
      SELECT cp.*,
        (
          SELECT COUNT(*)
          FROM marketplace_listings l
          WHERE l.seller_user_id = cp.user_id
            AND l.review_status = 'approved'
        ) AS published_listings_count
      FROM creator_profiles cp
      WHERE LOWER(cp.handle) = ? AND cp.seller_status = 'active'
      LIMIT 1
    `)
    .get(clean) as Record<string, unknown> | undefined;

  if (!row) return null;
  const creator = mapCreatorPublic(row);
  const onlineConfigured = false;
  const listingRows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      WHERE l.seller_user_id = ?
        AND l.review_status = 'approved'
        AND c.is_active = 1
      ORDER BY l.is_featured DESC, COALESCE(l.published_at, l.created_at) DESC
    `)
    .all(creator.userId) as Array<Record<string, unknown>>;

  return {
    creator,
    listings: listingRows.map((r) => mapListingPublic(r, onlineConfigured)),
  };
}

export function searchPublicListings(params: {
  q?: string;
  categorySlug?: string;
  productType?: string;
  availability?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  limit?: number;
}): MarketplaceListingPublic[] {
  const db = getDb();
  const onlineConfigured = false;
  const where: string[] = [
    `l.review_status = 'approved'`,
    `cp.seller_status = 'active'`,
    `c.is_active = 1`,
  ];
  const args: Array<string | number> = [];

  if (params.q && params.q.trim()) {
    const pattern = `%${params.q.trim().slice(0, 80)}%`;
    where.push(`(l.title LIKE ? OR l.description LIKE ? OR cp.display_name LIKE ? OR c.name LIKE ?)`);
    args.push(pattern, pattern, pattern, pattern);
  }
  if (params.categorySlug && params.categorySlug.trim() && params.categorySlug !== 'all') {
    where.push(`c.slug = ?`);
    args.push(params.categorySlug.trim().toLowerCase());
  }
  if (params.productType && params.productType.trim() && params.productType !== 'all') {
    where.push(`l.product_type = ?`);
    args.push(params.productType.trim());
  }
  if (params.availability && params.availability.trim() && params.availability !== 'all') {
    where.push(`l.availability_status = ?`);
    args.push(params.availability.trim());
  }
  if (typeof params.minPrice === 'number' && Number.isFinite(params.minPrice) && params.minPrice >= 0) {
    where.push(`l.price_inr >= ?`);
    args.push(Math.floor(params.minPrice));
  }
  if (typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice) && params.maxPrice >= 0) {
    where.push(`l.price_inr <= ?`);
    args.push(Math.floor(params.maxPrice));
  }

  let orderBy = `l.is_featured DESC, COALESCE(l.published_at, l.created_at) DESC`;
  switch (params.sort) {
    case 'trending':
      orderBy = `l.views_count DESC, COALESCE(l.published_at, l.created_at) DESC`;
      break;
    case 'price_asc':
      orderBy = `l.price_inr ASC, COALESCE(l.published_at, l.created_at) DESC`;
      break;
    case 'price_desc':
      orderBy = `l.price_inr DESC, COALESCE(l.published_at, l.created_at) DESC`;
      break;
    case 'newest':
      orderBy = `COALESCE(l.published_at, l.created_at) DESC`;
      break;
    default:
      break;
  }

  const limit = Math.max(1, Math.min(100, Math.floor(params.limit ?? 48)));
  args.push(limit);

  const rows = db
    .prepare(`${LISTING_BASE_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT ?`)
    .all(...args) as Array<Record<string, unknown>>;

  return rows.map((r) => mapListingPublic(r, onlineConfigured));
}

export function getShopHomePayload(): ShopHomePayload {
  const db = getDb();
  const onlineConfigured = false;
  const categories = listMarketplaceCategories(false);

  const featuredRows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      WHERE l.review_status = 'approved'
        AND l.is_featured = 1
        AND cp.seller_status = 'active'
        AND c.is_active = 1
      ORDER BY COALESCE(l.published_at, l.created_at) DESC
      LIMIT 6
    `)
    .all() as Array<Record<string, unknown>>;

  const trendingRows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      WHERE l.review_status = 'approved'
        AND cp.seller_status = 'active'
        AND c.is_active = 1
      ORDER BY l.views_count DESC, COALESCE(l.published_at, l.created_at) DESC
      LIMIT 6
    `)
    .all() as Array<Record<string, unknown>>;

  const recentRows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      WHERE l.review_status = 'approved'
        AND cp.seller_status = 'active'
        AND c.is_active = 1
      ORDER BY COALESCE(l.published_at, l.created_at) DESC
      LIMIT 6
    `)
    .all() as Array<Record<string, unknown>>;

  const featuredCreators = listPublicCreators(6);
  const pubCountRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM marketplace_listings l
      JOIN creator_profiles cp ON cp.user_id = l.seller_user_id
      JOIN marketplace_categories c ON c.id = l.category_id
      WHERE l.review_status = 'approved' AND cp.seller_status = 'active' AND c.is_active = 1
    `)
    .get() as { cnt?: number } | undefined;

  const activeCreatorsRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM creator_profiles WHERE seller_status = 'active'`)
    .get() as { cnt?: number } | undefined;

  return {
    categories,
    featuredListings: featuredRows.map((r) => mapListingPublic(r)),
    trendingListings: trendingRows.map((r) => mapListingPublic(r)),
    recentListings: recentRows.map((r) => mapListingPublic(r)),
    featuredCreators,
    policy: getDirectMarketplacePolicy(),
    stats: {
      publishedListings: Number(pubCountRow?.cnt ?? 0),
      activeCreators: Number(activeCreatorsRow?.cnt ?? 0),
      activeCategories: categories.length,
    },
  };
}

export function getPublicListingBySlug(
  slug: string,
  viewerUserId?: string | null,
  isViewerOwner = false,
): { listing: MarketplaceListingPublic; related: MarketplaceListingPublic[] } | null {
  const db = getDb();
  const onlineConfigured = false;
  const row = db
    .prepare(`${LISTING_BASE_SELECT} WHERE l.slug = ? LIMIT 1`)
    .get(slug.trim().toLowerCase()) as Record<string, unknown> | undefined;

  if (!row) return null;

  const isApproved = row.review_status === 'approved' && row.creator_seller_status === 'active';
  const isSeller = Boolean(viewerUserId && row.seller_user_id === viewerUserId);
  if (!isApproved && !isSeller && !isViewerOwner) {
    return null;
  }

  // Increment real view counter only for approved public views (not seller/owner previews)
  if (isApproved && !isSeller && !isViewerOwner) {
    db.prepare('UPDATE marketplace_listings SET views_count = views_count + 1 WHERE id = ?').run(
      String(row.id),
    );
    row.views_count = Number(row.views_count ?? 0) + 1;
  }

  const listing = mapListingPublic(row, onlineConfigured);
  const relatedRows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      WHERE l.category_id = ?
        AND l.id != ?
        AND l.review_status = 'approved'
        AND cp.seller_status = 'active'
        AND c.is_active = 1
      ORDER BY l.is_featured DESC, l.views_count DESC, COALESCE(l.published_at, l.created_at) DESC
      LIMIT 3
    `)
    .all(listing.categoryId, listing.id) as Array<Record<string, unknown>>;

  return {
    listing,
    related: relatedRows.map((r) => mapListingPublic(r, onlineConfigured)),
  };
}

// =========================================================================
// SELLER PROFILE & LISTING CRUD
// =========================================================================

export function getSellerProfileForUser(userId: string): CreatorProfilePrivate | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT cp.*,
        (
          SELECT COUNT(*)
          FROM marketplace_listings l
          WHERE l.seller_user_id = cp.user_id AND l.review_status = 'approved'
        ) AS published_listings_count
      FROM creator_profiles cp
      WHERE cp.user_id = ?
      LIMIT 1
    `)
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;
  return mapCreatorPrivate(row);
}

export function upsertCreatorProfileForUser(
  userId: string,
  input: Record<string, unknown>,
): { ok: true; profile: CreatorProfilePrivate } | { ok: false; status: number; error: string } {
  const parsed = validateCreatorProfileInput({
    handle: input.handle,
    displayName: input.displayName,
    bio: input.bio,
    avatarUrl: input.avatarUrl,
    skills: input.skills,
    portfolioProjects: input.portfolioProjects,
    ageGroup: input.ageGroup,
    guardianName: input.guardianName,
    guardianEmail: input.guardianEmail,
    guardianConsentConfirmed: input.guardianConsentConfirmed,
  });

  if (!parsed.ok) {
    return { ok: false, status: 400, error: parsed.error };
  }

  const db = getDb();
  const handleTaken = db
    .prepare('SELECT user_id FROM creator_profiles WHERE LOWER(handle) = ? AND user_id != ? LIMIT 1')
    .get(parsed.data.handle, userId);
  if (handleTaken) {
    return { ok: false, status: 409, error: 'That creator handle is already taken. Please choose another.' };
  }

  const now = new Date().toISOString();
  const existing = db
    .prepare('SELECT user_id, age_group, guardian_verified, guardian_email FROM creator_profiles WHERE user_id = ? LIMIT 1')
    .get(userId) as
    | {
        user_id: string;
        age_group: string;
        guardian_verified: number;
        guardian_email: string | null;
      }
    | undefined;

  const guardianConsentAt =
    parsed.data.ageGroup === 'under_18_with_guardian' && parsed.data.guardianConsentConfirmed
      ? now
      : null;

  if (!existing) {
    db.prepare(`
      INSERT INTO creator_profiles (
        user_id, handle, display_name, avatar_url, bio, skills_json, portfolio_projects_json,
        is_verified, verified_at, seller_status, age_group,
        guardian_name, guardian_email, guardian_consent_confirmed, guardian_consent_at,
        guardian_verified, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, 'active', ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      userId,
      parsed.data.handle,
      parsed.data.displayName,
      parsed.data.avatarUrl,
      parsed.data.bio,
      JSON.stringify(parsed.data.skills),
      JSON.stringify(parsed.data.portfolioProjects),
      parsed.data.ageGroup,
      parsed.data.guardianName,
      parsed.data.guardianEmail,
      parsed.data.guardianConsentConfirmed ? 1 : 0,
      guardianConsentAt,
      now,
      now,
    );
  } else {
    // Reset guardian_verified if guardian details changed
    const guardianChanged =
      existing.age_group !== parsed.data.ageGroup ||
      (existing.guardian_email ?? '') !== (parsed.data.guardianEmail ?? '');
    const nextGuardianVerified = guardianChanged ? 0 : Number(existing.guardian_verified ?? 0);

    db.prepare(`
      UPDATE creator_profiles
      SET handle = ?, display_name = ?, avatar_url = ?, bio = ?,
          skills_json = ?, portfolio_projects_json = ?,
          age_group = ?, guardian_name = ?, guardian_email = ?,
          guardian_consent_confirmed = ?,
          guardian_consent_at = COALESCE(?, guardian_consent_at),
          guardian_verified = ?,
          updated_at = ?
      WHERE user_id = ?
    `).run(
      parsed.data.handle,
      parsed.data.displayName,
      parsed.data.avatarUrl,
      parsed.data.bio,
      JSON.stringify(parsed.data.skills),
      JSON.stringify(parsed.data.portfolioProjects),
      parsed.data.ageGroup,
      parsed.data.guardianName,
      parsed.data.guardianEmail,
      parsed.data.guardianConsentConfirmed ? 1 : 0,
      guardianConsentAt,
      nextGuardianVerified,
      now,
      userId,
    );
  }

  const profile = getSellerProfileForUser(userId);
  if (!profile) {
    return { ok: false, status: 500, error: 'Unable to load updated creator profile.' };
  }
  return { ok: true, profile };
}

export function createSellerListing(
  sellerUserId: string,
  sellerEmail: string,
  input: Record<string, unknown>,
): { ok: true; listing: MarketplaceListingSeller } | { ok: false; status: number; error: string } {
  const profile = getSellerProfileForUser(sellerUserId);
  if (!profile) {
    return { ok: false, status: 400, error: 'Please complete your creator profile before creating a listing.' };
  }
  if (profile.sellerStatus !== 'active') {
    return { ok: false, status: 403, error: 'Your seller profile is currently suspended. Contact support for review.' };
  }
  if (profile.ageGroup === 'under_18_with_guardian' && !profile.guardianConsentConfirmed) {
    return {
      ok: false,
      status: 403,
      error: 'Guardian consent must be confirmed before creating marketplace listings.',
    };
  }

  const parsed = validateMarketplaceListingInput(input);
  if (!parsed.ok) {
    return { ok: false, status: 400, error: parsed.error };
  }

  const db = getDb();
  const catExists = db
    .prepare('SELECT id FROM marketplace_categories WHERE id = ? AND is_active = 1 LIMIT 1')
    .get(parsed.data.categoryId);
  if (!catExists) {
    return { ok: false, status: 400, error: 'Selected category is invalid or inactive.' };
  }

  const id = `lst_${crypto.randomBytes(8).toString('hex')}`;
  const slug = ensureUniqueListingSlug(parsed.data.title);
  const now = new Date().toISOString();
  const initialStatus: MarketplaceReviewStatus =
    input.submitForReview === false ? 'draft' : 'pending_review';

  db.prepare(`
    INSERT INTO marketplace_listings (
      id, slug, seller_user_id, category_id, title, description,
      product_type, price_inr, currency, preview_images_json, deliverable_summary,
      availability_status, review_status, review_note, is_featured, views_count,
      published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, NULL, 0, 0, NULL, ?, ?)
  `).run(
    id,
    slug,
    sellerUserId,
    parsed.data.categoryId,
    parsed.data.title,
    parsed.data.description,
    parsed.data.productType,
    parsed.data.priceInr,
    JSON.stringify(parsed.data.previewImages),
    parsed.data.deliverableSummary,
    parsed.data.availabilityStatus,
    initialStatus,
    now,
    now,
  );

  if (initialStatus === 'pending_review') {
    recordListingReviewEvent({
      listingId: id,
      reviewerEmail: sellerEmail,
      action: 'submitted',
      note: 'Listing submitted for owner review.',
    });
  }

  const row = db
    .prepare(`${LISTING_BASE_SELECT} WHERE l.id = ? LIMIT 1`)
    .get(id) as Record<string, unknown>;
  const pub = mapListingPublic(row);
  return { ok: true, listing: { ...pub, reviewNote: null } };
}

export function updateSellerListing(
  sellerUserId: string,
  sellerEmail: string,
  listingId: string,
  input: Record<string, unknown>,
): { ok: true; listing: MarketplaceListingSeller; reSubmittedForReview: boolean } | { ok: false; status: number; error: string } {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM marketplace_listings WHERE id = ? LIMIT 1')
    .get(listingId) as Record<string, unknown> | undefined;

  if (!existing) {
    return { ok: false, status: 404, error: 'Listing not found.' };
  }
  if (String(existing.seller_user_id) !== sellerUserId) {
    return { ok: false, status: 403, error: 'You can only edit your own listings.' };
  }
  if (existing.review_status === 'suspended') {
    return { ok: false, status: 403, error: 'Suspended listings cannot be edited. Contact the platform team.' };
  }

  const parsed = validateMarketplaceListingInput(input);
  if (!parsed.ok) {
    return { ok: false, status: 400, error: parsed.error };
  }

  const catExists = db
    .prepare('SELECT id FROM marketplace_categories WHERE id = ? AND is_active = 1 LIMIT 1')
    .get(parsed.data.categoryId);
  if (!catExists) {
    return { ok: false, status: 400, error: 'Selected category is invalid or inactive.' };
  }

  const prevPreviews = safeParseJsonArray<string>(String(existing.preview_images_json ?? '[]'));
  const materialChanged = didMaterialListingFieldsChange(
    {
      title: String(existing.title),
      description: String(existing.description),
      priceInr: Number(existing.price_inr),
      categoryId: String(existing.category_id),
      productType: String(existing.product_type),
      deliverableSummary: String(existing.deliverable_summary ?? ''),
      previewImages: prevPreviews,
    },
    parsed.data,
  );

  let nextReviewStatus = String(existing.review_status) as MarketplaceReviewStatus;
  let reSubmittedForReview = false;
  if (input.submitForReview === true) {
    if (nextReviewStatus === 'draft' || nextReviewStatus === 'rejected') {
      nextReviewStatus = 'pending_review';
      reSubmittedForReview = true;
    }
  }
  // Prevent post-approval bait-and-switch: material edits return approved listings to review queue
  if (existing.review_status === 'approved' && materialChanged) {
    nextReviewStatus = 'pending_review';
    reSubmittedForReview = true;
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE marketplace_listings
    SET category_id = ?, title = ?, description = ?, product_type = ?,
        price_inr = ?, preview_images_json = ?, deliverable_summary = ?,
        availability_status = ?, review_status = ?, updated_at = ?
    WHERE id = ? AND seller_user_id = ?
  `).run(
    parsed.data.categoryId,
    parsed.data.title,
    parsed.data.description,
    parsed.data.productType,
    parsed.data.priceInr,
    JSON.stringify(parsed.data.previewImages),
    parsed.data.deliverableSummary,
    parsed.data.availabilityStatus,
    nextReviewStatus,
    now,
    listingId,
    sellerUserId,
  );

  if (reSubmittedForReview) {
    recordListingReviewEvent({
      listingId,
      reviewerEmail: sellerEmail,
      action: 'submitted',
      note:
        existing.review_status === 'approved'
          ? 'Material edits triggered re-review before public display.'
          : 'Listing submitted for owner review.',
    });
  }

  const row = db
    .prepare(`${LISTING_BASE_SELECT} WHERE l.id = ? LIMIT 1`)
    .get(listingId) as Record<string, unknown>;
  const pub = mapListingPublic(row);
  return {
    ok: true,
    listing: { ...pub, reviewNote: row.review_note ? String(row.review_note) : null },
    reSubmittedForReview,
  };
}

export function deleteSellerListing(
  sellerUserId: string,
  listingId: string,
): { ok: true } | { ok: false; status: number; error: string } {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, seller_user_id FROM marketplace_listings WHERE id = ? LIMIT 1')
    .get(listingId) as { id: string; seller_user_id: string } | undefined;

  if (!existing) {
    return { ok: false, status: 404, error: 'Listing not found.' };
  }
  if (existing.seller_user_id !== sellerUserId) {
    return { ok: false, status: 403, error: 'You can only delete your own listings.' };
  }
  db.prepare('DELETE FROM marketplace_listings WHERE id = ? AND seller_user_id = ?').run(
    listingId,
    sellerUserId,
  );
  return { ok: true };
}

// =========================================================================
// WISHLIST, CART, ENQUIRIES, REPORTS
// =========================================================================

export function listWishlistForUser(userId: string): MarketplaceListingPublic[] {
  const db = getDb();
  const onlineConfigured = false;
  const rows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      JOIN marketplace_wishlists w ON w.listing_id = l.id
      WHERE w.user_id = ?
        AND l.review_status = 'approved'
        AND cp.seller_status = 'active'
      ORDER BY w.created_at DESC
    `)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((r) => mapListingPublic(r, onlineConfigured));
}

export function toggleWishlistItem(
  userId: string,
  listingId: string,
): { ok: true; wishlisted: boolean } | { ok: false; status: number; error: string } {
  const db = getDb();
  const listing = db
    .prepare('SELECT id FROM marketplace_listings WHERE id = ? AND review_status = ? LIMIT 1')
    .get(listingId, 'approved');
  if (!listing) {
    return { ok: false, status: 404, error: 'Published listing not found.' };
  }

  const existing = db
    .prepare('SELECT id FROM marketplace_wishlists WHERE user_id = ? AND listing_id = ? LIMIT 1')
    .get(userId, listingId) as { id: string } | undefined;

  if (existing) {
    db.prepare('DELETE FROM marketplace_wishlists WHERE id = ?').run(existing.id);
    return { ok: true, wishlisted: false };
  }

  db.prepare(
    'INSERT INTO marketplace_wishlists (id, user_id, listing_id, created_at) VALUES (?, ?, ?, ?)',
  ).run(`wl_${crypto.randomBytes(8).toString('hex')}`, userId, listingId, new Date().toISOString());
  return { ok: true, wishlisted: true };
}


export function createEnquiry(params: {
  buyerUserId: string;
  listingId: string;
  subject: string;
  message: string;
}): { ok: true; enquiry: MarketplaceEnquiry } | { ok: false; status: number; error: string } {
  const subject = params.subject.trim().slice(0, 120);
  const message = params.message.trim().slice(0, 1500);
  if (subject.length < 3) {
    return { ok: false, status: 400, error: 'Please include a brief subject (at least 3 characters).' };
  }
  if (message.length < 10) {
    return { ok: false, status: 400, error: 'Please write a clear message of at least 10 characters.' };
  }

  const db = getDb();
  const listing = db
    .prepare(`
      SELECT l.id, l.title, l.slug, l.seller_user_id, l.review_status, cp.seller_status
      FROM marketplace_listings l
      JOIN creator_profiles cp ON cp.user_id = l.seller_user_id
      WHERE l.id = ? LIMIT 1
    `)
    .get(params.listingId) as
    | {
        id: string;
        title: string;
        slug: string;
        seller_user_id: string;
        review_status: string;
        seller_status: string;
      }
    | undefined;

  if (!listing || listing.review_status !== 'approved' || listing.seller_status !== 'active') {
    return { ok: false, status: 404, error: 'Listing not available for enquiries.' };
  }
  if (listing.seller_user_id === params.buyerUserId) {
    return { ok: false, status: 400, error: 'You cannot send an enquiry to your own listing.' };
  }

  const id = `enq_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO marketplace_enquiries (
      id, listing_id, buyer_user_id, seller_user_id, subject, message,
      seller_reply, status, created_at, updated_at, replied_at
    ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'open', ?, ?, NULL)
  `).run(id, listing.id, params.buyerUserId, listing.seller_user_id, subject, message, now, now);

  const enquiries = listEnquiriesForBuyer(params.buyerUserId);
  const created = enquiries.find((e) => e.id === id);
  if (!created) {
    return { ok: false, status: 500, error: 'Unable to load saved enquiry.' };
  }
  return { ok: true, enquiry: created };
}

function mapEnquiryRow(row: Record<string, unknown>): MarketplaceEnquiry {
  return {
    id: String(row.id),
    listingId: String(row.listing_id),
    listingTitle: String(row.listing_title ?? ''),
    listingSlug: String(row.listing_slug ?? ''),
    buyerUserId: String(row.buyer_user_id),
    buyerDisplayName: String(row.buyer_display_name || 'Buyer'),
    sellerUserId: String(row.seller_user_id),
    sellerDisplayName: String(row.seller_display_name || 'Creator'),
    sellerHandle: String(row.seller_handle || ''),
    subject: String(row.subject),
    message: String(row.message),
    sellerReply: row.seller_reply ? String(row.seller_reply) : null,
    status: String(row.status) as 'open' | 'replied' | 'closed',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    repliedAt: row.replied_at ? String(row.replied_at) : null,
  };
}

export function listEnquiriesForBuyer(buyerUserId: string): MarketplaceEnquiry[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT e.*,
        l.title AS listing_title, l.slug AS listing_slug,
        bu.display_name AS buyer_display_name,
        cp.display_name AS seller_display_name, cp.handle AS seller_handle
      FROM marketplace_enquiries e
      JOIN marketplace_listings l ON l.id = e.listing_id
      JOIN users bu ON bu.id = e.buyer_user_id
      JOIN creator_profiles cp ON cp.user_id = e.seller_user_id
      WHERE e.buyer_user_id = ?
      ORDER BY e.updated_at DESC
    `)
    .all(buyerUserId) as Array<Record<string, unknown>>;
  return rows.map(mapEnquiryRow);
}

export function listEnquiriesForSeller(sellerUserId: string): MarketplaceEnquiry[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT e.*,
        l.title AS listing_title, l.slug AS listing_slug,
        bu.display_name AS buyer_display_name,
        cp.display_name AS seller_display_name, cp.handle AS seller_handle
      FROM marketplace_enquiries e
      JOIN marketplace_listings l ON l.id = e.listing_id
      JOIN users bu ON bu.id = e.buyer_user_id
      JOIN creator_profiles cp ON cp.user_id = e.seller_user_id
      WHERE e.seller_user_id = ?
      ORDER BY e.updated_at DESC
    `)
    .all(sellerUserId) as Array<Record<string, unknown>>;
  return rows.map(mapEnquiryRow);
}

export function replyToSellerEnquiry(params: {
  sellerUserId: string;
  enquiryId: string;
  reply: string;
  close?: boolean;
}): { ok: true; enquiry: MarketplaceEnquiry } | { ok: false; status: number; error: string } {
  const reply = params.reply.trim().slice(0, 1500);
  if (reply.length < 3) {
    return { ok: false, status: 400, error: 'Reply must be at least 3 characters.' };
  }
  const db = getDb();
  const existing = db
    .prepare('SELECT id, seller_user_id FROM marketplace_enquiries WHERE id = ? LIMIT 1')
    .get(params.enquiryId) as { id: string; seller_user_id: string } | undefined;

  if (!existing) {
    return { ok: false, status: 404, error: 'Enquiry not found.' };
  }
  if (existing.seller_user_id !== params.sellerUserId) {
    return { ok: false, status: 403, error: 'You can only reply to enquiries on your own listings.' };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE marketplace_enquiries
    SET seller_reply = ?, status = ?, replied_at = ?, updated_at = ?
    WHERE id = ? AND seller_user_id = ?
  `).run(reply, params.close ? 'closed' : 'replied', now, now, params.enquiryId, params.sellerUserId);

  const list = listEnquiriesForSeller(params.sellerUserId);
  const updated = list.find((e) => e.id === params.enquiryId);
  if (!updated) return { ok: false, status: 500, error: 'Unable to load updated enquiry.' };
  return { ok: true, enquiry: updated };
}

export function submitListingReport(params: {
  listingId: string;
  reporterUserId: string | null;
  reason: MarketplaceReportReason;
  details: string;
}): { ok: true; reportId: string } | { ok: false; status: number; error: string } {
  const db = getDb();
  const listing = db
    .prepare('SELECT id, seller_user_id FROM marketplace_listings WHERE id = ? LIMIT 1')
    .get(params.listingId) as { id: string; seller_user_id: string } | undefined;
  if (!listing) {
    return { ok: false, status: 404, error: 'Listing not found.' };
  }
  return submitModerationReport({
    targetType: 'listing',
    listingId: listing.id,
    reportedUserId: listing.seller_user_id,
    reporterUserId: params.reporterUserId,
    reason: params.reason,
    details: params.details,
  });
}



// =========================================================================
// SELLER DASHBOARD PAYLOAD (DIRECT BUYER-SELLER — NO FABRICATED EARNINGS)
// =========================================================================

export function getSellerDashboardPayload(sellerUserId: string): SellerDashboardPayload {
  const db = getDb();
  const profile = getSellerProfileForUser(sellerUserId);

  const listingRows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      WHERE l.seller_user_id = ?
      ORDER BY l.updated_at DESC
    `)
    .all(sellerUserId) as Array<Record<string, unknown>>;

  const listings: MarketplaceListingSeller[] = listingRows.map((row) => ({
    ...mapListingPublic(row),
    reviewNote: row.review_note ? String(row.review_note) : null,
  }));

  const enquiries = listEnquiriesForSeller(sellerUserId);
  const conversations = listConversationsForUser(sellerUserId).filter(
    (c) => c.sellerUserId === sellerUserId,
  );
  const deliveries = listDeliveriesForSeller(sellerUserId);
  const notifications = listNotificationsForUser(sellerUserId);
  const unread = getUnreadCountsForUser(sellerUserId);

  return {
    profile,
    listings,
    enquiries,
    conversations,
    deliveries,
    notifications,
    policy: getDirectMarketplacePolicy(),
    stats: {
      totalListings: listings.length,
      approvedListings: listings.filter((l) => l.reviewStatus === 'approved').length,
      pendingReviewListings: listings.filter((l) => l.reviewStatus === 'pending_review').length,
      openEnquiries: enquiries.filter((e) => e.status === 'open').length,
      activeConversations: conversations.filter((c) => c.status === 'active').length,
      unreadMessages: unread.unreadMessages,
      pendingDeliveries: deliveries.filter((d) => d.status === 'submitted').length,
      completedDeliveries: deliveries.filter((d) => d.status === 'accepted').length,
      revisionRequests: deliveries.filter((d) => d.status === 'revision_requested').length,
    },
  };
}

// =========================================================================
// OWNER / ADMIN MODERATION
// =========================================================================

export function getOwnerMarketplaceOverview(): OwnerMarketplaceOverview {
  const db = getDb();

  const listingRows = db
    .prepare(`
      ${LISTING_BASE_SELECT}
      JOIN users u ON u.id = l.seller_user_id
      ORDER BY
        CASE l.review_status WHEN 'pending_review' THEN 0 WHEN 'rejected' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END,
        l.updated_at DESC
    `)
    .all() as Array<Record<string, unknown>>;

  const emailRows = db
    .prepare('SELECT id, email FROM users')
    .all() as Array<{ id: string; email: string }>;
  const emailMap = new Map(emailRows.map((e) => [e.id, e.email]));

  const listings = listingRows.map((row) => ({
    ...mapListingPublic(row),
    reviewNote: row.review_note ? String(row.review_note) : null,
    sellerEmail: emailMap.get(String(row.seller_user_id)) ?? '',
    sellerStatus: (row.creator_seller_status === 'suspended' ? 'suspended' : 'active') as MarketplaceSellerStatus,
  }));

  const categories = listMarketplaceCategories(true);
  const reports = listAllModerationReportsForOwner();
  const suspiciousFiles = getSuspiciousFilesForOwner();
  const reportedConversations = getReportedConversationsForOwner();
  const auditLogs = listMarketplaceAuditLogs(80);

  const creatorRows = db
    .prepare(`
      SELECT cp.*, u.email AS owner_email,
        (
          SELECT COUNT(*)
          FROM marketplace_listings l
          WHERE l.seller_user_id = cp.user_id AND l.review_status = 'approved'
        ) AS published_listings_count,
        (
          SELECT COUNT(*)
          FROM marketplace_user_warnings w
          WHERE w.user_id = cp.user_id
        ) AS warning_count
      FROM creator_profiles cp
      JOIN users u ON u.id = cp.user_id
      ORDER BY cp.created_at DESC
    `)
    .all() as Array<Record<string, unknown>>;

  const creators = creatorRows.map((row) => ({
    ...mapCreatorPrivate(row),
    email: String(row.owner_email ?? ''),
    warningCount: Number(row.warning_count ?? 0),
  }));

  const activeConvCount = Number(
    (
      db.prepare(`SELECT COUNT(*) AS cnt FROM marketplace_conversations WHERE status = 'active'`).get() as
        | { cnt?: number }
        | undefined
    )?.cnt ?? 0,
  );
  const totalDelivCount = Number(
    (db.prepare('SELECT COUNT(*) AS cnt FROM marketplace_deliveries').get() as { cnt?: number } | undefined)?.cnt ?? 0,
  );
  const acceptedDelivCount = Number(
    (
      db.prepare(`SELECT COUNT(*) AS cnt FROM marketplace_deliveries WHERE status = 'accepted'`).get() as
        | { cnt?: number }
        | undefined
    )?.cnt ?? 0,
  );

  return {
    listings,
    categories,
    reports,
    creators,
    suspiciousFiles,
    reportedConversations,
    auditLogs,
    policy: getDirectMarketplacePolicy(),
    analytics: {
      totalListings: listings.length,
      pendingReviewCount: listings.filter((l) => l.reviewStatus === 'pending_review').length,
      approvedCount: listings.filter((l) => l.reviewStatus === 'approved').length,
      rejectedCount: listings.filter((l) => l.reviewStatus === 'rejected').length,
      suspendedCount: listings.filter((l) => l.reviewStatus === 'suspended').length,
      openReportsCount: reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length,
      openFileReportsCount: reports.filter(
        (r) => r.targetType === 'file' && (r.status === 'open' || r.status === 'reviewing'),
      ).length,
      openConversationReportsCount: reports.filter(
        (r) =>
          (r.targetType === 'conversation' || r.targetType === 'message') &&
          (r.status === 'open' || r.status === 'reviewing'),
      ).length,
      openUserReportsCount: reports.filter(
        (r) => r.targetType === 'user' && (r.status === 'open' || r.status === 'reviewing'),
      ).length,
      quarantinedFilesCount: suspiciousFiles.filter((f) => f.isQuarantined).length,
      activeConversationsCount: activeConvCount,
      totalDeliveriesCount: totalDelivCount,
      acceptedDeliveriesCount: acceptedDelivCount,
      activeCreatorsCount: creators.filter((c) => c.sellerStatus === 'active').length,
      verifiedCreatorsCount: creators.filter((c) => c.isVerified).length,
      minorGuardianProfilesCount: creators.filter((c) => c.ageGroup === 'under_18_with_guardian').length,
    },
  };
}

export function moderateListingAsOwner(params: {
  listingId: string;
  reviewerEmail: string;
  action: 'approve' | 'reject' | 'suspend' | 'restore' | 'feature' | 'unfeature' | 'remove';
  note?: string;
}): { ok: true } | { ok: false; status: number; error: string } {
  const db = getDb();
  const row = db
    .prepare('SELECT id, review_status FROM marketplace_listings WHERE id = ? LIMIT 1')
    .get(params.listingId) as { id: string; review_status: string } | undefined;

  if (!row) return { ok: false, status: 404, error: 'Listing not found.' };
  const now = new Date().toISOString();
  const note = (params.note ?? '').trim().slice(0, 500);

  if (params.action === 'remove') {
    recordListingReviewEvent({
      listingId: params.listingId,
      reviewerEmail: params.reviewerEmail,
      action: 'removed',
      note: note || 'Listing removed by platform owner.',
    });
    db.prepare('DELETE FROM marketplace_listings WHERE id = ?').run(params.listingId);
    return { ok: true };
  }

  if (params.action === 'approve' || params.action === 'restore') {
    db.prepare(`
      UPDATE marketplace_listings
      SET review_status = 'approved', review_note = ?,
          published_at = COALESCE(published_at, ?), updated_at = ?
      WHERE id = ?
    `).run(note || null, now, now, params.listingId);
    recordListingReviewEvent({
      listingId: params.listingId,
      reviewerEmail: params.reviewerEmail,
      action: params.action === 'approve' ? 'approved' : 'restored',
      note,
    });
    return { ok: true };
  }

  if (params.action === 'reject') {
    db.prepare(`
      UPDATE marketplace_listings
      SET review_status = 'rejected', review_note = ?, is_featured = 0, updated_at = ?
      WHERE id = ?
    `).run(note || 'Please update your listing details before resubmitting.', now, params.listingId);
    recordListingReviewEvent({
      listingId: params.listingId,
      reviewerEmail: params.reviewerEmail,
      action: 'rejected',
      note,
    });
    return { ok: true };
  }

  if (params.action === 'suspend') {
    db.prepare(`
      UPDATE marketplace_listings
      SET review_status = 'suspended', review_note = ?, is_featured = 0, updated_at = ?
      WHERE id = ?
    `).run(note || 'Listing suspended by platform moderation.', now, params.listingId);
    recordListingReviewEvent({
      listingId: params.listingId,
      reviewerEmail: params.reviewerEmail,
      action: 'suspended',
      note,
    });
    return { ok: true };
  }

  if (params.action === 'feature' || params.action === 'unfeature') {
    db.prepare(`
      UPDATE marketplace_listings
      SET is_featured = ?, updated_at = ?
      WHERE id = ?
    `).run(params.action === 'feature' ? 1 : 0, now, params.listingId);
    recordListingReviewEvent({
      listingId: params.listingId,
      reviewerEmail: params.reviewerEmail,
      action: params.action === 'feature' ? 'featured' : 'unfeatured',
      note,
    });
    return { ok: true };
  }

  return { ok: false, status: 400, error: 'Unsupported moderation action.' };
}



export function updateCreatorAsOwner(params: {
  creatorUserId: string;
  isVerified?: boolean;
  sellerStatus?: MarketplaceSellerStatus;
  guardianVerified?: boolean;
}): { ok: true } | { ok: false; status: number; error: string } {
  const db = getDb();
  const existing = db
    .prepare('SELECT user_id, is_verified, verified_at, seller_status, guardian_verified FROM creator_profiles WHERE user_id = ? LIMIT 1')
    .get(params.creatorUserId) as
    | {
        user_id: string;
        is_verified: number;
        verified_at: string | null;
        seller_status: string;
        guardian_verified: number;
      }
    | undefined;
  if (!existing) return { ok: false, status: 404, error: 'Creator profile not found.' };

  const now = new Date().toISOString();
  const nextVerified =
    typeof params.isVerified === 'boolean' ? (params.isVerified ? 1 : 0) : existing.is_verified;
  const nextVerifiedAt = nextVerified === 1 ? existing.verified_at || now : null;
  const nextStatus =
    params.sellerStatus === 'suspended' || params.sellerStatus === 'active'
      ? params.sellerStatus
      : existing.seller_status;
  const nextGuardianVerified =
    typeof params.guardianVerified === 'boolean'
      ? params.guardianVerified
        ? 1
        : 0
      : existing.guardian_verified;

  db.prepare(`
    UPDATE creator_profiles
    SET is_verified = ?, verified_at = ?, seller_status = ?, guardian_verified = ?, updated_at = ?
    WHERE user_id = ?
  `).run(nextVerified, nextVerifiedAt, nextStatus, nextGuardianVerified, now, params.creatorUserId);

  return { ok: true };
}

export function upsertCategoryAsOwner(params: {
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  iconKey?: string;
  displayOrder?: number;
  isActive?: boolean;
}): { ok: true; category: MarketplaceCategory } | { ok: false; status: number; error: string } {
  const name = params.name.trim().slice(0, 60);
  if (name.length < 2) {
    return { ok: false, status: 400, error: 'Category name must be at least 2 characters.' };
  }
  const slug = slugifyMarketplaceText(params.slug?.trim() || name, 48);
  const description = (params.description ?? '').trim().slice(0, 240);
  const iconKey = (params.iconKey ?? 'box').trim().slice(0, 32) || 'box';
  const displayOrder = Number.isFinite(params.displayOrder)
    ? Math.max(0, Math.min(999, Math.floor(Number(params.displayOrder))))
    : 50;
  const isActive = params.isActive === false ? 0 : 1;
  const now = new Date().toISOString();
  const db = getDb();

  if (params.id) {
    const existing = db
      .prepare('SELECT id FROM marketplace_categories WHERE id = ? LIMIT 1')
      .get(params.id);
    if (!existing) return { ok: false, status: 404, error: 'Category not found.' };

    const slugConflict = db
      .prepare('SELECT id FROM marketplace_categories WHERE slug = ? AND id != ? LIMIT 1')
      .get(slug, params.id);
    if (slugConflict) {
      return { ok: false, status: 409, error: 'Another category already uses that slug.' };
    }

    db.prepare(`
      UPDATE marketplace_categories
      SET name = ?, slug = ?, description = ?, icon_key = ?, display_order = ?, is_active = ?, updated_at = ?
      WHERE id = ?
    `).run(name, slug, description, iconKey, displayOrder, isActive, now, params.id);
    const updated = listMarketplaceCategories(true).find((c) => c.id === params.id)!;
    return { ok: true, category: updated };
  }

  const slugConflict = db
    .prepare('SELECT id FROM marketplace_categories WHERE slug = ? LIMIT 1')
    .get(slug);
  if (slugConflict) {
    return { ok: false, status: 409, error: 'A category with this slug already exists.' };
  }

  const newId = `cat_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT INTO marketplace_categories (
      id, slug, name, description, icon_key, display_order, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(newId, slug, name, description, iconKey, displayOrder, isActive, now, now);
  const created = listMarketplaceCategories(true).find((c) => c.id === newId)!;
  return { ok: true, category: created };
}
