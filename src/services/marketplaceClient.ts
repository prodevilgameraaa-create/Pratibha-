import { getInMemoryAuthToken } from './aiClient.ts';
import type {
  CreatorProfilePrivate,
  CreatorProfilePublic,
  DeliveryStatus,
  DirectMarketplacePolicy,
  MarketplaceCategory,
  MarketplaceConversationDetail,
  MarketplaceConversationSummary,
  MarketplaceDeliveryRecord,
  MarketplaceEnquiry,
  MarketplaceListingPublic,
  MarketplaceListingSeller,
  MarketplaceMessageRecord,
  MarketplaceNotificationRecord,
  MarketplacePaymentEvidenceRecord,
  MarketplaceReportReason,
  MarketplaceReportStatus,
  MarketplaceReportTargetType,
  MarketplaceSellerStatus,
  OwnerMarketplaceOverview,
  SellerDashboardPayload,
  ShopHomePayload,
} from '../types/marketplace.ts';

export class ShopApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function shopRequest<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    ownerToken?: string | null;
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
    | { ok: false; code?: string; error?: string }
    | null;

  if (!res.ok || !json || !json.ok) {
    const err = json && !json.ok ? json : null;
    throw new ShopApiError(
      err?.error || `Request failed (${res.status}).`,
      res.status,
      err?.code,
    );
  }
  return json;
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new ShopApiError('Failed to read selected file.', 400));
    reader.readAsDataURL(file);
  });
}

// Public
export async function fetchShopHome(): Promise<ShopHomePayload> {
  const res = await shopRequest<{ data: ShopHomePayload }>('/api/shop/home');
  return res.data;
}

export async function fetchDirectMarketplacePolicy(): Promise<DirectMarketplacePolicy> {
  const res = await shopRequest<{ policy: DirectMarketplacePolicy }>('/api/shop/policy');
  return res.policy;
}

export async function fetchShopCategories(): Promise<MarketplaceCategory[]> {
  const res = await shopRequest<{ categories: MarketplaceCategory[] }>('/api/shop/categories');
  return res.categories;
}

export async function fetchShopListings(params?: {
  q?: string;
  category?: string;
  type?: string;
  availability?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
}): Promise<MarketplaceListingPublic[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.category && params.category !== 'all') sp.set('category', params.category);
  if (params?.type && params.type !== 'all') sp.set('type', params.type);
  if (params?.availability && params.availability !== 'all') {
    sp.set('availability', params.availability);
  }
  if (params?.minPrice) sp.set('minPrice', params.minPrice);
  if (params?.maxPrice) sp.set('maxPrice', params.maxPrice);
  if (params?.sort) sp.set('sort', params.sort);
  const qs = sp.toString();
  const res = await shopRequest<{ listings: MarketplaceListingPublic[] }>(
    `/api/shop/listings${qs ? `?${qs}` : ''}`,
  );
  return res.listings;
}

export async function fetchShopListingDetail(slug: string): Promise<{
  listing: MarketplaceListingPublic;
  related: MarketplaceListingPublic[];
}> {
  const res = await shopRequest<{
    listing: MarketplaceListingPublic;
    related: MarketplaceListingPublic[];
  }>(`/api/shop/listings/${encodeURIComponent(slug)}`);
  return { listing: res.listing, related: res.related };
}

export async function fetchPublicCreators(): Promise<CreatorProfilePublic[]> {
  const res = await shopRequest<{ creators: CreatorProfilePublic[] }>('/api/shop/creators');
  return res.creators;
}

export async function fetchPublicCreatorProfile(handle: string): Promise<{
  creator: CreatorProfilePublic;
  listings: MarketplaceListingPublic[];
}> {
  const res = await shopRequest<{
    creator: CreatorProfilePublic;
    listings: MarketplaceListingPublic[];
  }>(`/api/shop/creators/${encodeURIComponent(handle)}`);
  return { creator: res.creator, listings: res.listings };
}

export async function reportMarketplaceListing(
  listingId: string,
  reason: MarketplaceReportReason,
  details: string,
): Promise<string> {
  const res = await shopRequest<{ reportId: string }>(
    `/api/shop/listings/${encodeURIComponent(listingId)}/report`,
    { method: 'POST', body: { reason, details } },
  );
  return res.reportId;
}

export async function submitMarketplaceModerationReport(payload: {
  targetType: MarketplaceReportTargetType;
  listingId?: string | null;
  conversationId?: string | null;
  messageId?: string | null;
  reportedUserId?: string | null;
  fileId?: string | null;
  reason: MarketplaceReportReason;
  details: string;
}): Promise<string> {
  const res = await shopRequest<{ reportId: string }>('/api/shop/reports', {
    method: 'POST',
    body: payload,
  });
  return res.reportId;
}

// Wishlist & Legacy Enquiries
export async function fetchBuyerWishlist(): Promise<MarketplaceListingPublic[]> {
  const res = await shopRequest<{ listings: MarketplaceListingPublic[] }>('/api/shop/wishlist');
  return res.listings;
}

export async function toggleBuyerWishlist(listingId: string): Promise<boolean> {
  const res = await shopRequest<{ wishlisted: boolean }>('/api/shop/wishlist/toggle', {
    method: 'POST',
    body: { listingId },
  });
  return res.wishlisted;
}

export async function fetchBuyerEnquiries(): Promise<MarketplaceEnquiry[]> {
  const res = await shopRequest<{ enquiries: MarketplaceEnquiry[] }>('/api/shop/enquiries/buyer');
  return res.enquiries;
}

export async function sendBuyerEnquiry(payload: {
  listingId: string;
  subject: string;
  message: string;
}): Promise<MarketplaceEnquiry> {
  const res = await shopRequest<{ enquiry: MarketplaceEnquiry }>('/api/shop/enquiries', {
    method: 'POST',
    body: payload,
  });
  return res.enquiry;
}

// Direct Buyer-Seller Messaging & /final Deliveries
export async function fetchShopUnreadCounts(): Promise<{
  unreadMessages: number;
  unreadNotifications: number;
}> {
  const res = await shopRequest<{ unreadMessages: number; unreadNotifications: number }>(
    '/api/shop/messages/unread-count',
  );
  return {
    unreadMessages: res.unreadMessages,
    unreadNotifications: res.unreadNotifications,
  };
}

export async function fetchShopNotifications(): Promise<MarketplaceNotificationRecord[]> {
  const res = await shopRequest<{ notifications: MarketplaceNotificationRecord[] }>(
    '/api/shop/notifications',
  );
  return res.notifications;
}

export async function markAllShopNotificationsRead(): Promise<void> {
  await shopRequest('/api/shop/notifications/read-all', { method: 'POST' });
}

export async function fetchShopConversations(): Promise<MarketplaceConversationSummary[]> {
  const res = await shopRequest<{ conversations: MarketplaceConversationSummary[] }>(
    '/api/shop/conversations',
  );
  return res.conversations;
}

export async function startOrOpenConversation(
  listingId: string,
  initialMessage?: string,
): Promise<{ conversation: MarketplaceConversationSummary; created: boolean }> {
  const res = await shopRequest<{
    conversation: MarketplaceConversationSummary;
    created: boolean;
  }>('/api/shop/conversations/start', {
    method: 'POST',
    body: { listingId, initialMessage },
  });
  return { conversation: res.conversation, created: res.created };
}

export async function fetchConversationDetail(
  conversationId: string,
): Promise<MarketplaceConversationDetail> {
  const res = await shopRequest<{ detail: MarketplaceConversationDetail }>(
    `/api/shop/conversations/${encodeURIComponent(conversationId)}`,
  );
  return res.detail;
}

export async function sendConversationMessageClient(
  conversationId: string,
  body: string,
): Promise<
  | { triggerFinalGateway: true }
  | { triggerFinalGateway: false; message: MarketplaceMessageRecord }
> {
  const res = await shopRequest<{
    triggerFinalGateway: boolean;
    message?: MarketplaceMessageRecord;
  }>(`/api/shop/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    body: { body },
  });
  if (res.triggerFinalGateway) return { triggerFinalGateway: true };
  return { triggerFinalGateway: false, message: res.message! };
}

export async function acknowledgeDirectPaymentPolicyClient(
  conversationId: string,
): Promise<MarketplaceConversationSummary> {
  const res = await shopRequest<{ conversation: MarketplaceConversationSummary }>(
    `/api/shop/conversations/${encodeURIComponent(conversationId)}/acknowledge`,
    { method: 'POST' },
  );
  return res.conversation;
}

export async function updateConversationAgreedPriceClient(
  conversationId: string,
  agreedPriceInr: number,
): Promise<MarketplaceConversationSummary> {
  const res = await shopRequest<{ conversation: MarketplaceConversationSummary }>(
    `/api/shop/conversations/${encodeURIComponent(conversationId)}/agreed-price`,
    { method: 'PUT', body: { agreedPriceInr } },
  );
  return res.conversation;
}

export async function submitFinalDeliveryClient(params: {
  conversationId: string;
  description: string;
  files: File[];
}): Promise<{ delivery: MarketplaceDeliveryRecord; quarantinedFilesCount: number }> {
  const encodedFiles = await Promise.all(
    params.files.map(async (f) => ({
      originalName: f.name,
      mimeType: f.type || 'application/octet-stream',
      base64Data: await fileToBase64(f),
    })),
  );
  const res = await shopRequest<{
    delivery: MarketplaceDeliveryRecord;
    quarantinedFilesCount: number;
  }>(`/api/shop/conversations/${encodeURIComponent(params.conversationId)}/deliveries`, {
    method: 'POST',
    body: {
      description: params.description,
      files: encodedFiles,
    },
  });
  return {
    delivery: res.delivery,
    quarantinedFilesCount: res.quarantinedFilesCount,
  };
}

export async function respondToDeliveryClient(params: {
  deliveryId: string;
  decision: 'accept' | 'request_revision';
  note?: string;
}): Promise<DeliveryStatus> {
  const res = await shopRequest<{ deliveryStatus: DeliveryStatus }>(
    `/api/shop/deliveries/${encodeURIComponent(params.deliveryId)}/respond`,
    {
      method: 'POST',
      body: { decision: params.decision, note: params.note ?? '' },
    },
  );
  return res.deliveryStatus;
}

export async function downloadProtectedDeliveryFile(
  fileId: string,
  originalName: string,
): Promise<void> {
  const headers: Record<string, string> = {};
  const authToken = getInMemoryAuthToken();
  if (authToken) headers['x-pratibha-auth'] = authToken;
  const res = await fetch(`/api/shop/deliveries/files/${encodeURIComponent(fileId)}`, {
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ShopApiError(json?.error || `Download failed (${res.status}).`, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = originalName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function uploadPaymentEvidenceClient(params: {
  conversationId: string;
  note: string;
  file?: File | null;
}): Promise<MarketplacePaymentEvidenceRecord> {
  const encodedFile = params.file
    ? {
        originalName: params.file.name,
        mimeType: params.file.type || 'application/octet-stream',
        base64Data: await fileToBase64(params.file),
      }
    : null;

  const res = await shopRequest<{ evidence: MarketplacePaymentEvidenceRecord }>(
    `/api/shop/conversations/${encodeURIComponent(params.conversationId)}/evidence`,
    { method: 'POST', body: { note: params.note, file: encodedFile } },
  );
  return res.evidence;
}

export async function toggleBlockUserClient(userId: string, reason?: string): Promise<boolean> {
  const res = await shopRequest<{ blocked: boolean }>(
    `/api/shop/users/${encodeURIComponent(userId)}/block`,
    { method: 'POST', body: { reason: reason ?? '' } },
  );
  return res.blocked;
}

// Seller
export async function fetchSellerDashboard(): Promise<SellerDashboardPayload> {
  const res = await shopRequest<{ data: SellerDashboardPayload }>('/api/shop/seller/dashboard');
  return res.data;
}

export async function saveSellerProfile(
  payload: Record<string, unknown>,
): Promise<CreatorProfilePrivate> {
  const res = await shopRequest<{ profile: CreatorProfilePrivate }>('/api/shop/seller/profile', {
    method: 'PUT',
    body: payload,
  });
  return res.profile;
}

export async function createSellerListingClient(
  payload: Record<string, unknown>,
): Promise<MarketplaceListingSeller> {
  const res = await shopRequest<{ listing: MarketplaceListingSeller }>('/api/shop/seller/listings', {
    method: 'POST',
    body: payload,
  });
  return res.listing;
}

export async function updateSellerListingClient(
  listingId: string,
  payload: Record<string, unknown>,
): Promise<{ listing: MarketplaceListingSeller; reSubmittedForReview: boolean }> {
  const res = await shopRequest<{
    listing: MarketplaceListingSeller;
    reSubmittedForReview: boolean;
  }>(`/api/shop/seller/listings/${encodeURIComponent(listingId)}`, {
    method: 'PUT',
    body: payload,
  });
  return { listing: res.listing, reSubmittedForReview: res.reSubmittedForReview };
}

export async function deleteSellerListingClient(listingId: string): Promise<void> {
  await shopRequest(`/api/shop/seller/listings/${encodeURIComponent(listingId)}`, {
    method: 'DELETE',
  });
}

export async function replySellerEnquiryClient(
  enquiryId: string,
  reply: string,
  close = false,
): Promise<MarketplaceEnquiry> {
  const res = await shopRequest<{ enquiry: MarketplaceEnquiry }>(
    `/api/shop/seller/enquiries/${encodeURIComponent(enquiryId)}/reply`,
    { method: 'POST', body: { reply, close } },
  );
  return res.enquiry;
}

export async function uploadMarketplacePreviewImage(
  file: File,
  purpose: 'marketplace-preview' | 'profile-image' = 'marketplace-preview',
): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new ShopApiError('Please upload a PNG, JPEG, WebP, or GIF image.', 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new ShopApiError('Image must be 5 MB or smaller.', 400);
  }
  const dataUrl = await fileToBase64(file);
  const res = await shopRequest<{ asset: { url: string } }>('/api/assets/upload', {
    method: 'POST',
    body: {
      dataUrl,
      fileName: file.name,
      purpose,
    },
  });
  return res.asset.url;
}

// Owner moderation
export async function fetchOwnerMarketplaceOverview(
  ownerToken: string,
): Promise<OwnerMarketplaceOverview> {
  const res = await shopRequest<{ overview: OwnerMarketplaceOverview }>(
    '/api/owner/shop/overview',
    { ownerToken },
  );
  return res.overview;
}

export async function moderateOwnerMarketplaceListing(params: {
  ownerToken: string;
  listingId: string;
  action: 'approve' | 'reject' | 'suspend' | 'restore' | 'feature' | 'unfeature' | 'remove';
  note?: string;
}): Promise<void> {
  await shopRequest(`/api/owner/shop/listings/${encodeURIComponent(params.listingId)}/moderate`, {
    method: 'POST',
    ownerToken: params.ownerToken,
    body: { action: params.action, note: params.note ?? '' },
  });
}

export async function reviewOwnerMarketplaceReport(params: {
  ownerToken: string;
  reportId: string;
  status: MarketplaceReportStatus;
  resolutionNote?: string;
}): Promise<void> {
  await shopRequest(`/api/owner/shop/reports/${encodeURIComponent(params.reportId)}/review`, {
    method: 'POST',
    ownerToken: params.ownerToken,
    body: { status: params.status, resolutionNote: params.resolutionNote ?? '' },
  });
}

export async function inspectOwnerReportedConversation(params: {
  ownerToken: string;
  conversationId: string;
}): Promise<MarketplaceConversationDetail> {
  const res = await shopRequest<{ detail: MarketplaceConversationDetail }>(
    `/api/owner/shop/conversations/${encodeURIComponent(params.conversationId)}/inspect`,
    { ownerToken: params.ownerToken },
  );
  return res.detail;
}

export async function updateOwnerFileQuarantine(params: {
  ownerToken: string;
  fileId: string;
  quarantined: boolean;
  note?: string;
}): Promise<void> {
  await shopRequest(`/api/owner/shop/files/${encodeURIComponent(params.fileId)}/quarantine`, {
    method: 'PUT',
    ownerToken: params.ownerToken,
    body: { quarantined: params.quarantined, note: params.note ?? '' },
  });
}

export async function warnOwnerMarketplaceUser(params: {
  ownerToken: string;
  userId: string;
  reason: string;
}): Promise<void> {
  await shopRequest(`/api/owner/shop/users/${encodeURIComponent(params.userId)}/warn`, {
    method: 'POST',
    ownerToken: params.ownerToken,
    body: { reason: params.reason },
  });
}

export async function updateOwnerMarketplaceCreator(params: {
  ownerToken: string;
  creatorUserId: string;
  isVerified?: boolean;
  sellerStatus?: MarketplaceSellerStatus;
  guardianVerified?: boolean;
}): Promise<void> {
  await shopRequest(`/api/owner/shop/creators/${encodeURIComponent(params.creatorUserId)}`, {
    method: 'PUT',
    ownerToken: params.ownerToken,
    body: {
      isVerified: params.isVerified,
      sellerStatus: params.sellerStatus,
      guardianVerified: params.guardianVerified,
    },
  });
}

export async function upsertOwnerMarketplaceCategory(params: {
  ownerToken: string;
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  iconKey?: string;
  displayOrder?: number;
  isActive?: boolean;
}): Promise<MarketplaceCategory> {
  const res = await shopRequest<{ category: MarketplaceCategory }>('/api/owner/shop/categories', {
    method: 'POST',
    ownerToken: params.ownerToken,
    body: {
      id: params.id,
      name: params.name,
      slug: params.slug,
      description: params.description,
      iconKey: params.iconKey,
      displayOrder: params.displayOrder,
      isActive: params.isActive,
    },
  });
  return res.category;
}
