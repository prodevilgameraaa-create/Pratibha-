export type MarketplaceProductType =
  | 'digital_download'
  | 'template'
  | 'service'
  | 'study_resource'
  | 'ebook'
  | 'custom_project';

export type MarketplaceAvailability = 'available' | 'limited' | 'paused' | 'sold_out';

export type MarketplaceReviewStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type MarketplaceAgeGroup = '18_plus' | 'under_18_with_guardian';

export type MarketplaceSellerStatus = 'active' | 'suspended';

export type MarketplaceEnquiryStatus = 'open' | 'replied' | 'closed';

export type MarketplaceReportReason =
  | 'prohibited_content'
  | 'misleading'
  | 'copyright'
  | 'spam'
  | 'safety_concern'
  | 'suspicious_file'
  | 'harassment'
  | 'fraud_attempt'
  | 'other';

export type MarketplaceReportTargetType =
  | 'listing'
  | 'message'
  | 'conversation'
  | 'user'
  | 'file';

export type MarketplaceReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type FileScanStatus =
  | 'scan_unavailable'
  | 'clean'
  | 'quarantined'
  | 'blocked_type'
  | 'error';

export type DeliveryStatus =
  | 'submitted'
  | 'accepted'
  | 'revision_requested';

export type ConversationStatus = 'active' | 'closed' | 'blocked';

export type MessageKind =
  | 'text'
  | 'system'
  | 'delivery'
  | 'payment_evidence'
  | 'delivery_response';

export interface MarketplaceCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconKey: string;
  displayOrder: number;
  isActive: boolean;
  publishedCount: number;
}

export interface PortfolioProjectItem {
  title: string;
  description: string;
  url?: string;
}

export interface CreatorProfilePublic {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  skills: string[];
  portfolioProjects: PortfolioProjectItem[];
  isVerified: boolean;
  verifiedAt: string | null;
  sellerStatus: MarketplaceSellerStatus;
  ageGroup: MarketplaceAgeGroup;
  guardianVerified: boolean;
  publishedListingsCount: number;
  createdAt: string;
}

export interface CreatorProfilePrivate extends CreatorProfilePublic {
  guardianName: string | null;
  guardianEmail: string | null;
  guardianConsentConfirmed: boolean;
  guardianConsentAt: string | null;
}

export interface MarketplaceListingPublic {
  id: string;
  slug: string;
  sellerUserId: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  title: string;
  description: string;
  productType: MarketplaceProductType;
  priceInr: number;
  currency: 'INR';
  previewImages: string[];
  deliverableSummary: string;
  availabilityStatus: MarketplaceAvailability;
  reviewStatus: MarketplaceReviewStatus;
  isFeatured: boolean;
  viewsCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  creator: {
    userId: string;
    handle: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
    ageGroup: MarketplaceAgeGroup;
    guardianVerified: boolean;
  };
}

export interface MarketplaceListingSeller extends MarketplaceListingPublic {
  reviewNote: string | null;
}

export interface MarketplaceEnquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  listingSlug: string;
  buyerUserId: string;
  buyerDisplayName: string;
  sellerUserId: string;
  sellerDisplayName: string;
  sellerHandle: string;
  subject: string;
  message: string;
  sellerReply: string | null;
  status: MarketplaceEnquiryStatus;
  createdAt: string;
  updatedAt: string;
  repliedAt: string | null;
}

export interface DirectMarketplacePolicy {
  mode: 'direct_buyer_seller';
  onlinePaymentsEnabled: false;
  label: string;
  notice: string;
  scannerConfigured: boolean;
  scannerLabel: string;
}

export interface DeliveryFileRecord {
  id: string;
  deliveryId: string | null;
  conversationId: string;
  uploaderUserId: string;
  purpose: 'final_delivery' | 'payment_evidence';
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  scanStatus: FileScanStatus;
  scanEngine: string;
  scanDetail: string;
  isQuarantined: boolean;
  downloadAllowed: boolean;
  downloadUrl: string | null;
  createdAt: string;
}

export interface MarketplaceDeliveryRecord {
  id: string;
  conversationId: string;
  listingId: string;
  sellerUserId: string;
  buyerUserId: string;
  versionNumber: number;
  description: string;
  status: DeliveryStatus;
  buyerResponseNote: string | null;
  buyerRespondedAt: string | null;
  files: DeliveryFileRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface MarketplacePaymentEvidenceRecord {
  id: string;
  conversationId: string;
  uploaderUserId: string;
  uploaderRole: 'buyer' | 'seller';
  note: string;
  file: DeliveryFileRecord | null;
  verificationLabel: 'UNVERIFIED';
  advisoryFlags: string[];
  flaggedForHumanReview: boolean;
  createdAt: string;
}

export interface MarketplaceMessageRecord {
  id: string;
  conversationId: string;
  senderUserId: string | null;
  senderRole: 'buyer' | 'seller' | 'system';
  senderDisplayName: string;
  kind: MessageKind;
  body: string;
  contactWarning: string | null;
  deliveryId: string | null;
  evidenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface MarketplaceConversationSummary {
  id: string;
  listingId: string;
  listingTitle: string;
  listingSlug: string;
  listingPriceInr: number;
  listingPreviewImage: string | null;
  agreedPriceInr: number;
  buyerUserId: string;
  buyerDisplayName: string;
  sellerUserId: string;
  sellerDisplayName: string;
  sellerHandle: string;
  sellerIsVerified: boolean;
  buyerAgeGroup: MarketplaceAgeGroup;
  sellerAgeGroup: MarketplaceAgeGroup;
  sellerGuardianVerified: boolean;
  viewerRole: 'buyer' | 'seller' | 'moderator';
  status: ConversationStatus;
  buyerAcknowledgedAt: string | null;
  sellerAcknowledgedAt: string | null;
  contactSharingRestricted: boolean;
  isBlockedByMe: boolean;
  isBlockedByOther: boolean;
  unreadCount: number;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  latestDeliveryStatus: DeliveryStatus | null;
  pendingDeliveriesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceConversationDetail {
  conversation: MarketplaceConversationSummary;
  messages: MarketplaceMessageRecord[];
  deliveries: MarketplaceDeliveryRecord[];
  paymentEvidence: MarketplacePaymentEvidenceRecord[];
  policy: DirectMarketplacePolicy;
}

export interface MarketplaceNotificationRecord {
  id: string;
  type:
    | 'new_conversation'
    | 'new_message'
    | 'delivery_submitted'
    | 'delivery_accepted'
    | 'revision_requested'
    | 'payment_evidence_uploaded'
    | 'file_quarantined'
    | 'report_update';
  title: string;
  body: string;
  conversationId: string | null;
  listingSlug: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface MarketplaceReportRecord {
  id: string;
  targetType: MarketplaceReportTargetType;
  listingId: string | null;
  listingTitle: string | null;
  listingSlug: string | null;
  listingReviewStatus: MarketplaceReviewStatus | null;
  conversationId: string | null;
  messageId: string | null;
  reportedUserId: string | null;
  reportedUserName: string | null;
  fileId: string | null;
  fileName: string | null;
  reporterUserId: string | null;
  reporterName: string | null;
  reason: MarketplaceReportReason;
  details: string;
  status: MarketplaceReportStatus;
  resolutionNote: string | null;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceAuditLogRecord {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface ShopHomePayload {
  categories: MarketplaceCategory[];
  featuredListings: MarketplaceListingPublic[];
  trendingListings: MarketplaceListingPublic[];
  recentListings: MarketplaceListingPublic[];
  featuredCreators: CreatorProfilePublic[];
  policy: DirectMarketplacePolicy;
  stats: {
    publishedListings: number;
    activeCreators: number;
    activeCategories: number;
  };
}

export interface SellerDashboardPayload {
  profile: CreatorProfilePrivate | null;
  listings: MarketplaceListingSeller[];
  enquiries: MarketplaceEnquiry[];
  conversations: MarketplaceConversationSummary[];
  deliveries: Array<
    MarketplaceDeliveryRecord & {
      listingTitle: string;
      buyerDisplayName: string;
    }
  >;
  notifications: MarketplaceNotificationRecord[];
  policy: DirectMarketplacePolicy;
  stats: {
    totalListings: number;
    approvedListings: number;
    pendingReviewListings: number;
    openEnquiries: number;
    activeConversations: number;
    unreadMessages: number;
    pendingDeliveries: number;
    completedDeliveries: number;
    revisionRequests: number;
  };
}

export interface OwnerMarketplaceOverview {
  listings: Array<
    MarketplaceListingSeller & {
      sellerEmail: string;
      sellerStatus: MarketplaceSellerStatus;
    }
  >;
  categories: MarketplaceCategory[];
  reports: MarketplaceReportRecord[];
  creators: Array<
    CreatorProfilePrivate & {
      email: string;
      warningCount: number;
    }
  >;
  suspiciousFiles: Array<
    DeliveryFileRecord & {
      listingTitle: string | null;
      uploaderName: string;
    }
  >;
  reportedConversations: Array<
    MarketplaceConversationSummary & {
      reportCount: number;
    }
  >;
  auditLogs: MarketplaceAuditLogRecord[];
  policy: DirectMarketplacePolicy;
  analytics: {
    totalListings: number;
    pendingReviewCount: number;
    approvedCount: number;
    rejectedCount: number;
    suspendedCount: number;
    openReportsCount: number;
    openFileReportsCount: number;
    openConversationReportsCount: number;
    openUserReportsCount: number;
    quarantinedFilesCount: number;
    activeConversationsCount: number;
    totalDeliveriesCount: number;
    acceptedDeliveriesCount: number;
    activeCreatorsCount: number;
    verifiedCreatorsCount: number;
    minorGuardianProfilesCount: number;
  };
}
