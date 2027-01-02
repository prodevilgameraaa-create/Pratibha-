import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  ALLOWED_DELIVERY_EXTENSIONS,
  ALLOWED_EVIDENCE_EXTENSIONS,
  DIRECT_PAYMENT_POLICY_NOTICE,
  MAX_DELIVERY_FILE_BYTES,
  MAX_DELIVERY_FILES_PER_SUBMISSION,
  MAX_PAYMENT_EVIDENCE_BYTES,
  buildPaymentEvidenceAdvisoryFlags,
  detectContactInfoInMessage,
  inspectBufferSignatureSafety,
  inspectFileNameSafety,
  isFinalDeliveryCommand,
} from '../../src/lib/directMarketplaceRules.ts';
import type {
  ConversationStatus,
  DeliveryFileRecord,
  DeliveryStatus,
  DirectMarketplacePolicy,
  FileScanStatus,
  MarketplaceAgeGroup,
  MarketplaceAuditLogRecord,
  MarketplaceConversationDetail,
  MarketplaceConversationSummary,
  MarketplaceDeliveryRecord,
  MarketplaceMessageRecord,
  MarketplaceNotificationRecord,
  MarketplacePaymentEvidenceRecord,
  MarketplaceReportReason,
  MarketplaceReportRecord,
  MarketplaceReportStatus,
  MarketplaceReportTargetType,
  MarketplaceReviewStatus,
} from '../../src/types/marketplace.ts';
import { getDb } from './db.ts';
import {
  getScannerCapability,
  moveStoredFileBetweenQuarantine,
  resolveSafeDeliveryFilePath,
  scanUploadedDeliveryBuffer,
  writeFileSafelyToStore,
} from './fileScannerService.ts';

function safeParseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function getDirectMarketplacePolicy(): DirectMarketplacePolicy {
  const scanner = getScannerCapability();
  return {
    mode: 'direct_buyer_seller',
    onlinePaymentsEnabled: false,
    label: 'Direct buyer-to-seller marketplace (no integrated payments, wallet, or escrow)',
    notice: DIRECT_PAYMENT_POLICY_NOTICE,
    scannerConfigured: scanner.configured,
    scannerLabel: scanner.label,
  };
}

export function recordMarketplaceAuditLog(params: {
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO marketplace_audit_logs (id, actor_email, action, target_type, target_id, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    `aud_${crypto.randomBytes(8).toString('hex')}`,
    params.actorEmail.slice(0, 120),
    params.action.slice(0, 64),
    params.targetType.slice(0, 40),
    params.targetId.slice(0, 80),
    params.summary.slice(0, 500),
    new Date().toISOString(),
  );
}

function createNotification(params: {
  userId: string;
  type: MarketplaceNotificationRecord['type'];
  title: string;
  body: string;
  conversationId?: string | null;
  listingSlug?: string | null;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO marketplace_notifications (
      id, user_id, type, title, body, conversation_id, listing_slug, is_read, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    `ntf_${crypto.randomBytes(8).toString('hex')}`,
    params.userId,
    params.type,
    params.title.slice(0, 120),
    params.body.slice(0, 400),
    params.conversationId ?? null,
    params.listingSlug ?? null,
    new Date().toISOString(),
  );
}

function isUserBlocked(blockerId: string, blockedId: string): boolean {
  const db = getDb();
  const row = db
    .prepare('SELECT id FROM marketplace_blocks WHERE blocker_user_id = ? AND blocked_user_id = ? LIMIT 1')
    .get(blockerId, blockedId);
  return Boolean(row);
}

function mapFileRow(row: Record<string, unknown>, viewerIsModerator = false): DeliveryFileRecord {
  const quarantined = Number(row.is_quarantined ?? 0) === 1;
  const scanStatus = String(row.scan_status ?? 'scan_unavailable') as FileScanStatus;
  const downloadAllowed = !quarantined && scanStatus !== 'blocked_type' && scanStatus !== 'quarantined';
  const id = String(row.id);

  return {
    id,
    deliveryId: row.delivery_id ? String(row.delivery_id) : null,
    conversationId: String(row.conversation_id),
    uploaderUserId: String(row.uploader_user_id),
    purpose: row.purpose === 'payment_evidence' ? 'payment_evidence' : 'final_delivery',
    originalName: String(row.original_name),
    extension: String(row.extension),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes ?? 0),
    sha256: String(row.sha256),
    scanStatus,
    scanEngine: String(row.scan_engine ?? 'none'),
    scanDetail: String(row.scan_detail ?? ''),
    isQuarantined: quarantined,
    downloadAllowed: viewerIsModerator ? false : downloadAllowed,
    downloadUrl: downloadAllowed && !viewerIsModerator ? `/api/shop/deliveries/files/${encodeURIComponent(id)}` : null,
    createdAt: String(row.created_at),
  };
}

function getConversationSummaryById(
  conversationId: string,
  viewerUserId: string | null,
  viewerIsModerator = false,
): MarketplaceConversationSummary | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT
        c.*,
        l.title AS listing_title,
        l.slug AS listing_slug,
        l.price_inr AS listing_price_inr,
        l.preview_images_json AS listing_previews_json,
        bu.display_name AS buyer_display_name,
        su.display_name AS seller_user_name,
        cp.display_name AS seller_display_name,
        cp.handle AS seller_handle,
        cp.is_verified AS seller_is_verified,
        cp.age_group AS seller_age_group,
        cp.guardian_verified AS seller_guardian_verified,
        bcp.age_group AS buyer_age_group
      FROM marketplace_conversations c
      JOIN marketplace_listings l ON l.id = c.listing_id
      JOIN users bu ON bu.id = c.buyer_user_id
      JOIN users su ON su.id = c.seller_user_id
      LEFT JOIN creator_profiles cp ON cp.user_id = c.seller_user_id
      LEFT JOIN creator_profiles bcp ON bcp.user_id = c.buyer_user_id
      WHERE c.id = ?
      LIMIT 1
    `)
    .get(conversationId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const buyerId = String(row.buyer_user_id);
  const sellerId = String(row.seller_user_id);
  const viewerRole: 'buyer' | 'seller' | 'moderator' = viewerIsModerator
    ? 'moderator'
    : viewerUserId === sellerId
      ? 'seller'
      : 'buyer';

  const lastMsg = db
    .prepare(`
      SELECT body, created_at
      FROM marketplace_messages
      WHERE conversation_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `)
    .get(conversationId) as { body: string; created_at: string } | undefined;

  const unreadCount =
    viewerUserId && !viewerIsModerator
      ? Number(
          (
            db
              .prepare(`
                SELECT COUNT(*) AS cnt
                FROM marketplace_messages
                WHERE conversation_id = ?
                  AND is_read = 0
                  AND sender_role != 'system'
                  AND sender_user_id != ?
              `)
              .get(conversationId, viewerUserId) as { cnt?: number } | undefined
          )?.cnt ?? 0,
        )
      : 0;

  const latestDelivery = db
    .prepare(`
      SELECT status
      FROM marketplace_deliveries
      WHERE conversation_id = ?
      ORDER BY version_number DESC
      LIMIT 1
    `)
    .get(conversationId) as { status: DeliveryStatus } | undefined;

  const pendingDeliveriesCount = Number(
    (
      db
        .prepare(`
          SELECT COUNT(*) AS cnt
          FROM marketplace_deliveries
          WHERE conversation_id = ? AND status = 'submitted'
        `)
        .get(conversationId) as { cnt?: number } | undefined
    )?.cnt ?? 0,
  );

  const buyerAgeGroup: MarketplaceAgeGroup =
    row.buyer_age_group === 'under_18_with_guardian' ? 'under_18_with_guardian' : '18_plus';
  const sellerAgeGroup: MarketplaceAgeGroup =
    row.seller_age_group === 'under_18_with_guardian' ? 'under_18_with_guardian' : '18_plus';
  const sellerGuardianVerified = Number(row.seller_guardian_verified ?? 0) === 1;

  const contactSharingRestricted =
    buyerAgeGroup === 'under_18_with_guardian' ||
    (sellerAgeGroup === 'under_18_with_guardian' && !sellerGuardianVerified);

  const otherUserId = viewerRole === 'buyer' ? sellerId : buyerId;
  const isBlockedByMe =
    viewerUserId && !viewerIsModerator ? isUserBlocked(viewerUserId, otherUserId) : false;
  const isBlockedByOther =
    viewerUserId && !viewerIsModerator ? isUserBlocked(otherUserId, viewerUserId) : false;

  const previews = safeParseJsonArray<string>(String(row.listing_previews_json ?? '[]'));

  return {
    id: String(row.id),
    listingId: String(row.listing_id),
    listingTitle: String(row.listing_title ?? ''),
    listingSlug: String(row.listing_slug ?? ''),
    listingPriceInr: Number(row.listing_price_inr ?? 0),
    listingPreviewImage: previews[0] ?? null,
    agreedPriceInr: Number(row.agreed_price_inr ?? row.listing_price_inr ?? 0),
    buyerUserId: buyerId,
    buyerDisplayName: String(row.buyer_display_name || 'Buyer'),
    sellerUserId: sellerId,
    sellerDisplayName: String(row.seller_display_name || row.seller_user_name || 'Seller'),
    sellerHandle: String(row.seller_handle || ''),
    sellerIsVerified: Number(row.seller_is_verified ?? 0) === 1,
    buyerAgeGroup,
    sellerAgeGroup,
    sellerGuardianVerified,
    viewerRole,
    status: (isBlockedByMe || isBlockedByOther ? 'blocked' : String(row.status ?? 'active')) as ConversationStatus,
    buyerAcknowledgedAt: row.buyer_acknowledged_at ? String(row.buyer_acknowledged_at) : null,
    sellerAcknowledgedAt: row.seller_acknowledged_at ? String(row.seller_acknowledged_at) : null,
    contactSharingRestricted,
    isBlockedByMe,
    isBlockedByOther,
    unreadCount,
    lastMessagePreview: lastMsg?.body ? lastMsg.body.slice(0, 120) : null,
    lastMessageAt: lastMsg?.created_at ?? null,
    latestDeliveryStatus: latestDelivery?.status ?? null,
    pendingDeliveriesCount,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// =========================================================================
// CONVERSATIONS & MESSAGING
// =========================================================================

export function startOrGetConversation(params: {
  buyerUserId: string;
  listingId: string;
  initialMessage?: string;
}): { ok: true; conversation: MarketplaceConversationSummary; created: boolean } | { ok: false; status: number; error: string } {
  const db = getDb();
  const listing = db
    .prepare(`
      SELECT l.id, l.slug, l.title, l.price_inr, l.seller_user_id, l.review_status, cp.seller_status
      FROM marketplace_listings l
      JOIN creator_profiles cp ON cp.user_id = l.seller_user_id
      WHERE l.id = ?
      LIMIT 1
    `)
    .get(params.listingId) as
    | {
        id: string;
        slug: string;
        title: string;
        price_inr: number;
        seller_user_id: string;
        review_status: string;
        seller_status: string;
      }
    | undefined;

  if (!listing || listing.review_status !== 'approved' || listing.seller_status !== 'active') {
    return { ok: false, status: 404, error: 'This listing is not available for contact right now.' };
  }
  if (listing.seller_user_id === params.buyerUserId) {
    return { ok: false, status: 400, error: 'You cannot start a conversation with yourself on your own listing.' };
  }
  if (
    isUserBlocked(params.buyerUserId, listing.seller_user_id) ||
    isUserBlocked(listing.seller_user_id, params.buyerUserId)
  ) {
    return { ok: false, status: 403, error: 'Messaging is blocked between these accounts.' };
  }

  const existing = db
    .prepare(`
      SELECT id FROM marketplace_conversations
      WHERE listing_id = ? AND buyer_user_id = ? AND seller_user_id = ?
      LIMIT 1
    `)
    .get(listing.id, params.buyerUserId, listing.seller_user_id) as { id: string } | undefined;

  if (existing) {
    const summary = getConversationSummaryById(existing.id, params.buyerUserId, false)!;
    return { ok: true, conversation: summary, created: false };
  }

  const id = `cnv_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO marketplace_conversations (
      id, listing_id, buyer_user_id, seller_user_id, agreed_price_inr,
      status, buyer_acknowledged_at, seller_acknowledged_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'active', NULL, NULL, ?, ?)
  `).run(id, listing.id, params.buyerUserId, listing.seller_user_id, listing.price_inr, now, now);

  // Add transparent policy system message
  db.prepare(`
    INSERT INTO marketplace_messages (
      id, conversation_id, sender_user_id, sender_role, kind, body, contact_warning, delivery_id, evidence_id, is_read, created_at
    ) VALUES (?, ?, NULL, 'system', 'system', ?, NULL, NULL, NULL, 1, ?)
  `).run(
    `msg_${crypto.randomBytes(8).toString('hex')}`,
    id,
    `Private conversation opened for "${listing.title}" (asking price: ₹${listing.price_inr.toLocaleString('en-IN')}). PRATIBHA does not collect, hold, verify or guarantee payments. Both parties must acknowledge the direct payment policy before arranging payment independently.`,
    now,
  );

  // Optional initial message from buyer
  const firstMsg = (params.initialMessage ?? '').trim().slice(0, 1500);
  if (firstMsg.length > 0) {
    sendConversationMessage({
      conversationId: id,
      senderUserId: params.buyerUserId,
      body: firstMsg,
    });
  }

  createNotification({
    userId: listing.seller_user_id,
    type: 'new_conversation',
    title: 'New buyer enquiry',
    body: `A buyer contacted you about "${listing.title}".`,
    conversationId: id,
    listingSlug: listing.slug,
  });

  const summary = getConversationSummaryById(id, params.buyerUserId, false)!;
  return { ok: true, conversation: summary, created: true };
}

export function listConversationsForUser(userId: string): MarketplaceConversationSummary[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT id FROM marketplace_conversations
      WHERE buyer_user_id = ? OR seller_user_id = ?
      ORDER BY updated_at DESC
    `)
    .all(userId, userId) as Array<{ id: string }>;

  return rows
    .map((r) => getConversationSummaryById(r.id, userId, false))
    .filter((x): x is MarketplaceConversationSummary => Boolean(x));
}

export function getUnreadCountsForUser(userId: string): {
  unreadMessages: number;
  unreadNotifications: number;
} {
  const db = getDb();
  const msgRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM marketplace_messages m
      JOIN marketplace_conversations c ON c.id = m.conversation_id
      WHERE (c.buyer_user_id = ? OR c.seller_user_id = ?)
        AND m.is_read = 0
        AND m.sender_role != 'system'
        AND m.sender_user_id != ?
    `)
    .get(userId, userId, userId) as { cnt?: number } | undefined;

  const notifRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt FROM marketplace_notifications
      WHERE user_id = ? AND is_read = 0
    `)
    .get(userId) as { cnt?: number } | undefined;

  return {
    unreadMessages: Number(msgRow?.cnt ?? 0),
    unreadNotifications: Number(notifRow?.cnt ?? 0),
  };
}

export function getConversationDetailForParticipant(params: {
  conversationId: string;
  userId: string;
  isModerator?: boolean;
}): { ok: true; detail: MarketplaceConversationDetail } | { ok: false; status: number; error: string } {
  const db = getDb();
  const raw = db
    .prepare('SELECT id, buyer_user_id, seller_user_id FROM marketplace_conversations WHERE id = ? LIMIT 1')
    .get(params.conversationId) as
    | { id: string; buyer_user_id: string; seller_user_id: string }
    | undefined;

  if (!raw) return { ok: false, status: 404, error: 'Conversation not found.' };

  const isParticipant = raw.buyer_user_id === params.userId || raw.seller_user_id === params.userId;
  if (!isParticipant && !params.isModerator) {
    return { ok: false, status: 403, error: 'You do not have permission to view this conversation.' };
  }

  // Mark incoming messages read for real participant view (never on moderator audits)
  if (isParticipant && !params.isModerator) {
    db.prepare(`
      UPDATE marketplace_messages
      SET is_read = 1
      WHERE conversation_id = ? AND sender_role != 'system' AND sender_user_id != ? AND is_read = 0
    `).run(params.conversationId, params.userId);
  }

  const conversation = getConversationSummaryById(
    params.conversationId,
    params.userId,
    Boolean(params.isModerator && !isParticipant),
  )!;

  const msgRows = db
    .prepare(`
      SELECT m.*, u.display_name AS sender_name, cp.display_name AS creator_name
      FROM marketplace_messages m
      LEFT JOIN users u ON u.id = m.sender_user_id
      LEFT JOIN creator_profiles cp ON cp.user_id = m.sender_user_id
      WHERE m.conversation_id = ?
      ORDER BY m.created_at ASC
    `)
    .all(params.conversationId) as Array<Record<string, unknown>>;

  const messages: MarketplaceMessageRecord[] = msgRows.map((m) => ({
    id: String(m.id),
    conversationId: String(m.conversation_id),
    senderUserId: m.sender_user_id ? String(m.sender_user_id) : null,
    senderRole: String(m.sender_role) as 'buyer' | 'seller' | 'system',
    senderDisplayName:
      m.sender_role === 'system'
        ? 'PRATIBHA Policy'
        : String(m.sender_role === 'seller' ? m.creator_name || m.sender_name || 'Seller' : m.sender_name || 'Buyer'),
    kind: String(m.kind) as MarketplaceMessageRecord['kind'],
    body: String(m.body),
    contactWarning: m.contact_warning ? String(m.contact_warning) : null,
    deliveryId: m.delivery_id ? String(m.delivery_id) : null,
    evidenceId: m.evidence_id ? String(m.evidence_id) : null,
    isRead: Number(m.is_read ?? 0) === 1,
    createdAt: String(m.created_at),
  }));

  const viewerIsModOnly = Boolean(params.isModerator && !isParticipant);
  const delivRows = db
    .prepare(`
      SELECT * FROM marketplace_deliveries
      WHERE conversation_id = ?
      ORDER BY version_number DESC
    `)
    .all(params.conversationId) as Array<Record<string, unknown>>;

  const deliveries: MarketplaceDeliveryRecord[] = delivRows.map((d) => {
    const fileRows = db
      .prepare('SELECT * FROM marketplace_delivery_files WHERE delivery_id = ? ORDER BY created_at ASC')
      .all(String(d.id)) as Array<Record<string, unknown>>;
    return {
      id: String(d.id),
      conversationId: String(d.conversation_id),
      listingId: String(d.listing_id),
      sellerUserId: String(d.seller_user_id),
      buyerUserId: String(d.buyer_user_id),
      versionNumber: Number(d.version_number ?? 1),
      description: String(d.description),
      status: String(d.status) as DeliveryStatus,
      buyerResponseNote: d.buyer_response_note ? String(d.buyer_response_note) : null,
      buyerRespondedAt: d.buyer_responded_at ? String(d.buyer_responded_at) : null,
      files: fileRows.map((f) => mapFileRow(f, viewerIsModOnly)),
      createdAt: String(d.created_at),
      updatedAt: String(d.updated_at),
    };
  });

  const evidenceRows = db
    .prepare(`
      SELECT e.*, f.id AS f_id, f.delivery_id AS f_delivery_id, f.conversation_id AS f_conv_id,
             f.uploader_user_id AS f_uploader_id, f.purpose AS f_purpose, f.original_name AS f_name,
             f.extension AS f_ext, f.mime_type AS f_mime, f.size_bytes AS f_size, f.sha256 AS f_sha,
             f.scan_status AS f_scan, f.scan_engine AS f_engine, f.scan_detail AS f_detail,
             f.is_quarantined AS f_quar, f.created_at AS f_created
      FROM marketplace_payment_evidence e
      LEFT JOIN marketplace_delivery_files f ON f.id = e.file_id
      WHERE e.conversation_id = ?
      ORDER BY e.created_at DESC
    `)
    .all(params.conversationId) as Array<Record<string, unknown>>;

  const paymentEvidence: MarketplacePaymentEvidenceRecord[] = evidenceRows.map((ev) => ({
    id: String(ev.id),
    conversationId: String(ev.conversation_id),
    uploaderUserId: String(ev.uploader_user_id),
    uploaderRole: ev.uploader_role === 'seller' ? 'seller' : 'buyer',
    note: String(ev.note ?? ''),
    file: ev.f_id
      ? mapFileRow(
          {
            id: ev.f_id,
            delivery_id: ev.f_delivery_id,
            conversation_id: ev.f_conv_id,
            uploader_user_id: ev.f_uploader_id,
            purpose: ev.f_purpose,
            original_name: ev.f_name,
            extension: ev.f_ext,
            mime_type: ev.f_mime,
            size_bytes: ev.f_size,
            sha256: ev.f_sha,
            scan_status: ev.f_scan,
            scan_engine: ev.f_engine,
            scan_detail: ev.f_detail,
            is_quarantined: ev.f_quar,
            created_at: ev.f_created,
          },
          viewerIsModOnly,
        )
      : null,
    verificationLabel: 'UNVERIFIED',
    advisoryFlags: safeParseJsonArray<string>(String(ev.advisory_flags_json ?? '[]')),
    flaggedForHumanReview: Number(ev.flagged_for_human_review ?? 0) === 1,
    createdAt: String(ev.created_at),
  }));

  return {
    ok: true,
    detail: {
      conversation,
      messages,
      deliveries,
      paymentEvidence,
      policy: getDirectMarketplacePolicy(),
    },
  };
}

export function sendConversationMessage(params: {
  conversationId: string;
  senderUserId: string;
  body: string;
}):
  | { ok: true; message: MarketplaceMessageRecord; triggerFinalGateway?: false }
  | { ok: true; triggerFinalGateway: true }
  | { ok: false; status: number; code?: string; error: string } {
  const cleanBody = params.body.trim().slice(0, 2000);
  if (!cleanBody) {
    return { ok: false, status: 400, error: 'Message cannot be empty.' };
  }

  const summary = getConversationSummaryById(params.conversationId, params.senderUserId, false);
  if (!summary) {
    return { ok: false, status: 404, error: 'Conversation not found.' };
  }
  const isBuyer = summary.buyerUserId === params.senderUserId;
  const isSeller = summary.sellerUserId === params.senderUserId;
  if (!isBuyer && !isSeller) {
    return { ok: false, status: 403, error: 'You are not a participant in this conversation.' };
  }
  if (summary.isBlockedByMe || summary.isBlockedByOther) {
    return { ok: false, status: 403, code: 'BLOCKED', error: 'Messaging is currently blocked between these accounts.' };
  }

  // Detect /final command for authorized seller
  if (isFinalDeliveryCommand(cleanBody)) {
    if (!isSeller) {
      return {
        ok: false,
        status: 403,
        code: 'SELLER_ONLY_FINAL',
        error: 'Only the seller participating in this conversation can open the /final delivery gateway.',
      };
    }
    return { ok: true, triggerFinalGateway: true };
  }

  // Contact-info safety checks for privacy and minor protection
  const contactCheck = detectContactInfoInMessage(cleanBody);
  let contactWarning: string | null = null;
  if (contactCheck.hasContactInfo) {
    if (summary.contactSharingRestricted) {
      return {
        ok: false,
        status: 400,
        code: 'MINOR_CONTACT_RESTRICTED',
        error: `Sharing personal contact details (${contactCheck.reasons.join(', ')}) is restricted in this conversation to protect younger users. Please keep communication inside PRATIBHA.`,
      };
    }
    contactWarning = `Safety reminder: this message appears to contain a ${contactCheck.reasons.join(', ')}. Exchange personal contact or payment details only if you trust the other party. PRATIBHA cannot verify external payments.`;
  }

  const db = getDb();
  const id = `msg_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();
  const senderRole = isSeller ? 'seller' : 'buyer';

  db.prepare(`
    INSERT INTO marketplace_messages (
      id, conversation_id, sender_user_id, sender_role, kind, body,
      contact_warning, delivery_id, evidence_id, is_read, created_at
    ) VALUES (?, ?, ?, ?, 'text', ?, ?, NULL, NULL, 0, ?)
  `).run(id, params.conversationId, params.senderUserId, senderRole, cleanBody, contactWarning, now);

  db.prepare('UPDATE marketplace_conversations SET updated_at = ? WHERE id = ?').run(now, params.conversationId);

  const recipientId = isSeller ? summary.buyerUserId : summary.sellerUserId;
  createNotification({
    userId: recipientId,
    type: 'new_message',
    title: isSeller ? `Message from ${summary.sellerDisplayName}` : `Message from ${summary.buyerDisplayName}`,
    body: cleanBody.slice(0, 120),
    conversationId: params.conversationId,
    listingSlug: summary.listingSlug,
  });

  return {
    ok: true,
    triggerFinalGateway: false,
    message: {
      id,
      conversationId: params.conversationId,
      senderUserId: params.senderUserId,
      senderRole,
      senderDisplayName: isSeller ? summary.sellerDisplayName : summary.buyerDisplayName,
      kind: 'text',
      body: cleanBody,
      contactWarning,
      deliveryId: null,
      evidenceId: null,
      isRead: false,
      createdAt: now,
    },
  };
}

export function acknowledgeDirectPaymentPolicy(params: {
  conversationId: string;
  userId: string;
}): { ok: true; conversation: MarketplaceConversationSummary } | { ok: false; status: number; error: string } {
  const db = getDb();
  const row = db
    .prepare('SELECT id, buyer_user_id, seller_user_id FROM marketplace_conversations WHERE id = ? LIMIT 1')
    .get(params.conversationId) as
    | { id: string; buyer_user_id: string; seller_user_id: string }
    | undefined;
  if (!row) return { ok: false, status: 404, error: 'Conversation not found.' };

  const now = new Date().toISOString();
  if (row.buyer_user_id === params.userId) {
    db.prepare('UPDATE marketplace_conversations SET buyer_acknowledged_at = ?, updated_at = ? WHERE id = ?').run(
      now,
      now,
      params.conversationId,
    );
  } else if (row.seller_user_id === params.userId) {
    db.prepare('UPDATE marketplace_conversations SET seller_acknowledged_at = ?, updated_at = ? WHERE id = ?').run(
      now,
      now,
      params.conversationId,
    );
  } else {
    return { ok: false, status: 403, error: 'Only conversation participants can acknowledge the policy.' };
  }

  return {
    ok: true,
    conversation: getConversationSummaryById(params.conversationId, params.userId, false)!,
  };
}

export function updateConversationAgreedPrice(params: {
  conversationId: string;
  userId: string;
  agreedPriceInr: number;
}): { ok: true; conversation: MarketplaceConversationSummary } | { ok: false; status: number; error: string } {
  if (!Number.isInteger(params.agreedPriceInr) || params.agreedPriceInr < 0 || params.agreedPriceInr > 500_000) {
    return { ok: false, status: 400, error: 'Please enter a valid whole INR amount between ₹0 and ₹5,00,000.' };
  }
  const db = getDb();
  const conv = getConversationSummaryById(params.conversationId, params.userId, false);
  if (!conv) return { ok: false, status: 404, error: 'Conversation not found.' };
  if (conv.buyerUserId !== params.userId && conv.sellerUserId !== params.userId) {
    return { ok: false, status: 403, error: 'Unauthorized.' };
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE marketplace_conversations SET agreed_price_inr = ?, updated_at = ? WHERE id = ?').run(
    params.agreedPriceInr,
    now,
    params.conversationId,
  );
  db.prepare(`
    INSERT INTO marketplace_messages (
      id, conversation_id, sender_user_id, sender_role, kind, body, contact_warning, delivery_id, evidence_id, is_read, created_at
    ) VALUES (?, ?, NULL, 'system', 'system', ?, NULL, NULL, NULL, 1, ?)
  `).run(
    `msg_${crypto.randomBytes(8).toString('hex')}`,
    params.conversationId,
    `Updated discussed price to ₹${params.agreedPriceInr.toLocaleString('en-IN')}. Both parties arrange payment directly outside PRATIBHA.`,
    now,
  );

  return {
    ok: true,
    conversation: getConversationSummaryById(params.conversationId, params.userId, false)!,
  };
}

// =========================================================================
// /FINAL DELIVERY GATEWAY & SECURE FILE SCANNING
// =========================================================================

export interface RawUploadedFileInput {
  originalName: string;
  mimeType: string;
  base64Data: string;
}

function decodeBase64FilePayload(input: RawUploadedFileInput, maxBytes: number): {
  ok: true;
  buffer: Buffer;
} | {
  ok: false;
  error: string;
} {
  const cleaned = input.base64Data.includes(',')
    ? input.base64Data.split(',').pop() || ''
    : input.base64Data;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleaned)) {
    return { ok: false, error: 'Invalid base64 file encoding.' };
  }
  const buffer = Buffer.from(cleaned, 'base64');
  if (buffer.length === 0) return { ok: false, error: 'Uploaded file is empty.' };
  if (buffer.length > maxBytes) {
    return {
      ok: false,
      error: `File exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`,
    };
  }
  return { ok: true, buffer };
}

export async function submitFinalDelivery(params: {
  conversationId: string;
  sellerUserId: string;
  description: string;
  files: RawUploadedFileInput[];
}): Promise<
  | { ok: true; delivery: MarketplaceDeliveryRecord; quarantinedFilesCount: number }
  | { ok: false; status: number; code?: string; error: string }
> {
  const conv = getConversationSummaryById(params.conversationId, params.sellerUserId, false);
  if (!conv) return { ok: false, status: 404, error: 'Conversation not found.' };
  if (conv.sellerUserId !== params.sellerUserId) {
    return {
      ok: false,
      status: 403,
      code: 'SELLER_ONLY',
      error: 'Only the seller participating in this conversation can submit final deliveries.',
    };
  }
  if (conv.isBlockedByMe || conv.isBlockedByOther) {
    return { ok: false, status: 403, error: 'Deliveries cannot be submitted while accounts are blocked.' };
  }

  const description = params.description.trim().slice(0, 2000);
  if (description.length < 5) {
    return { ok: false, status: 400, error: 'Please add a short delivery description (at least 5 characters).' };
  }
  if (!Array.isArray(params.files) || params.files.length === 0) {
    return { ok: false, status: 400, error: 'Please attach at least one delivery file.' };
  }
  if (params.files.length > MAX_DELIVERY_FILES_PER_SUBMISSION) {
    return {
      ok: false,
      status: 400,
      error: `You can attach up to ${MAX_DELIVERY_FILES_PER_SUBMISSION} files per delivery.`,
    };
  }

  const db = getDb();
  const verRow = db
    .prepare('SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM marketplace_deliveries WHERE conversation_id = ?')
    .get(params.conversationId) as { max_ver?: number } | undefined;
  const nextVersion = Number(verRow?.max_ver ?? 0) + 1;

  const processedFiles: Array<{
    fileName: string;
    extension: string;
    mimeType: string;
    sizeBytes: number;
    buffer: Buffer;
    scanStatus: FileScanStatus;
    scanEngine: string;
    scanDetail: string;
    quarantined: boolean;
  }> = [];

  for (const rawFile of params.files) {
    const nameCheck = inspectFileNameSafety(rawFile.originalName);
    if (!nameCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: 'BLOCKED_FILE_TYPE',
        error: nameCheck.reason || 'Disallowed file type.',
      };
    }
    if (!ALLOWED_DELIVERY_EXTENSIONS.has(nameCheck.extension)) {
      return {
        ok: false,
        status: 400,
        code: 'UNSUPPORTED_EXTENSION',
        error: `Extension ${nameCheck.extension} is not in the allowed delivery list.`,
      };
    }

    const decoded = decodeBase64FilePayload(rawFile, MAX_DELIVERY_FILE_BYTES);
    if (!decoded.ok) {
      return { ok: false, status: 400, error: decoded.error };
    }

    const sigCheck = inspectBufferSignatureSafety({
      buffer: decoded.buffer,
      extension: nameCheck.extension,
      declaredMime: rawFile.mimeType || 'application/octet-stream',
    });

    let scanStatus: FileScanStatus;
    let scanEngine = 'signature-check';
    let scanDetail = sigCheck.detail;
    let quarantined = false;

    if (sigCheck.suspicious) {
      scanStatus = 'quarantined';
      quarantined = true;
      scanDetail = `QUARANTINED — ${sigCheck.detail}`;
    } else {
      const avResult = await scanUploadedDeliveryBuffer(decoded.buffer);
      scanStatus = avResult.status;
      scanEngine = avResult.engine;
      scanDetail = `${sigCheck.detail} ${avResult.detail}`.trim();
      quarantined = avResult.quarantine;
    }

    processedFiles.push({
      fileName: nameCheck.safeName,
      extension: nameCheck.extension,
      mimeType: (rawFile.mimeType || sigCheck.detectedType || 'application/octet-stream').slice(0, 120),
      sizeBytes: decoded.buffer.length,
      buffer: decoded.buffer,
      scanStatus,
      scanEngine,
      scanDetail,
      quarantined,
    });
  }

  const writtenFiles: Array<{
    pf: (typeof processedFiles)[number];
    storedName: string;
    sha256: string;
  }> = [];

  for (const pf of processedFiles) {
    const written = writeFileSafelyToStore({
      extension: pf.extension,
      buffer: pf.buffer,
      quarantined: pf.quarantined,
    });
    if (!written) {
      for (const prev of writtenFiles) {
        try {
          const prevPath = resolveSafeDeliveryFilePath(prev.storedName, prev.pf.quarantined);
          if (prevPath && fs.existsSync(prevPath)) fs.unlinkSync(prevPath);
        } catch {
          // ignore cleanup failure
        }
      }
      return { ok: false, status: 500, error: 'Unable to safely store uploaded file.' };
    }
    writtenFiles.push({
      pf,
      storedName: written.storedName,
      sha256: written.sha256,
    });
  }

  const deliveryId = `dlv_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO marketplace_deliveries (
      id, conversation_id, listing_id, seller_user_id, buyer_user_id,
      version_number, description, status, buyer_response_note, buyer_responded_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted', NULL, NULL, ?, ?)
  `).run(
    deliveryId,
    params.conversationId,
    conv.listingId,
    conv.sellerUserId,
    conv.buyerUserId,
    nextVersion,
    description,
    now,
    now,
  );

  const savedFileRecords: DeliveryFileRecord[] = [];
  let quarantinedCount = 0;

  for (const item of writtenFiles) {
    const { pf, storedName, sha256 } = item;
    const fileId = `fil_${crypto.randomBytes(8).toString('hex')}`;
    db.prepare(`
      INSERT INTO marketplace_delivery_files (
        id, delivery_id, conversation_id, uploader_user_id, purpose,
        original_name, stored_name, extension, mime_type, size_bytes, sha256,
        scan_status, scan_engine, scan_detail, is_quarantined, created_at
      ) VALUES (?, ?, ?, ?, 'final_delivery', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      fileId,
      deliveryId,
      params.conversationId,
      params.sellerUserId,
      pf.fileName,
      storedName,
      pf.extension,
      pf.mimeType,
      pf.sizeBytes,
      sha256,
      pf.scanStatus,
      pf.scanEngine,
      pf.scanDetail,
      pf.quarantined ? 1 : 0,
      now,
    );

    if (pf.quarantined) {
      quarantinedCount += 1;
      submitModerationReport({
        targetType: 'file',
        fileId,
        conversationId: params.conversationId,
        listingId: conv.listingId,
        reportedUserId: params.sellerUserId,
        reporterUserId: null,
        reason: 'suspicious_file',
        details: `Automatic quarantine on delivery #${nextVersion}: ${pf.scanDetail}`,
        isSystemAutomated: true,
      });
    }

    const fRow = db
      .prepare('SELECT * FROM marketplace_delivery_files WHERE id = ? LIMIT 1')
      .get(fileId) as Record<string, unknown>;
    savedFileRecords.push(mapFileRow(fRow, false));
  }

  db.prepare(`
    INSERT INTO marketplace_messages (
      id, conversation_id, sender_user_id, sender_role, kind, body, contact_warning, delivery_id, evidence_id, is_read, created_at
    ) VALUES (?, ?, ?, 'seller', 'delivery', ?, NULL, ?, NULL, 0, ?)
  `).run(
    `msg_${crypto.randomBytes(8).toString('hex')}`,
    params.conversationId,
    params.sellerUserId,
    `Submitted /final delivery v${nextVersion}: ${description}`,
    deliveryId,
    now,
  );
  db.prepare('UPDATE marketplace_conversations SET updated_at = ? WHERE id = ?').run(now, params.conversationId);

  createNotification({
    userId: conv.buyerUserId,
    type: quarantinedCount > 0 ? 'file_quarantined' : 'delivery_submitted',
    title:
      quarantinedCount > 0
        ? `Delivery v${nextVersion} submitted (file quarantined)`
        : `Final delivery v${nextVersion} submitted`,
    body:
      quarantinedCount > 0
        ? `${conv.sellerDisplayName} uploaded delivery v${nextVersion}, but ${quarantinedCount} file(s) failed security checks and were quarantined.`
        : `${conv.sellerDisplayName} submitted final work for "${conv.listingTitle}". Review and accept or request a revision.`,
    conversationId: params.conversationId,
    listingSlug: conv.listingSlug,
  });

  return {
    ok: true,
    quarantinedFilesCount: quarantinedCount,
    delivery: {
      id: deliveryId,
      conversationId: params.conversationId,
      listingId: conv.listingId,
      sellerUserId: conv.sellerUserId,
      buyerUserId: conv.buyerUserId,
      versionNumber: nextVersion,
      description,
      status: 'submitted',
      buyerResponseNote: null,
      buyerRespondedAt: null,
      files: savedFileRecords,
      createdAt: now,
      updatedAt: now,
    },
  };
}

export function respondToDelivery(params: {
  deliveryId: string;
  buyerUserId: string;
  decision: 'accept' | 'request_revision';
  note?: string;
}): { ok: true; deliveryStatus: DeliveryStatus } | { ok: false; status: number; error: string } {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM marketplace_deliveries WHERE id = ? LIMIT 1')
    .get(params.deliveryId) as Record<string, unknown> | undefined;

  if (!row) return { ok: false, status: 404, error: 'Delivery not found.' };
  if (String(row.buyer_user_id) !== params.buyerUserId) {
    return { ok: false, status: 403, error: 'Only the buyer in this conversation can accept or request revisions.' };
  }
  if (String(row.status) !== 'submitted') {
    return {
      ok: false,
      status: 409,
      error: `This delivery has already been marked as ${String(row.status).replace(/_/g, ' ')}.`,
    };
  }

  const nextStatus: DeliveryStatus =
    params.decision === 'accept' ? 'accepted' : 'revision_requested';
  const note = (params.note ?? '').trim().slice(0, 1000);
  if (nextStatus === 'revision_requested' && note.length < 5) {
    return { ok: false, status: 400, error: 'Please explain what needs to be revised (at least 5 characters).' };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE marketplace_deliveries
    SET status = ?, buyer_response_note = ?, buyer_responded_at = ?, updated_at = ?
    WHERE id = ?
  `).run(nextStatus, note || null, now, now, params.deliveryId);

  const convId = String(row.conversation_id);
  const ver = Number(row.version_number ?? 1);
  const body =
    nextStatus === 'accepted'
      ? `Buyer accepted delivery v${ver}.${note ? ` Note: ${note}` : ''}`
      : `Buyer requested a revision for delivery v${ver}: ${note}`;

  db.prepare(`
    INSERT INTO marketplace_messages (
      id, conversation_id, sender_user_id, sender_role, kind, body, contact_warning, delivery_id, evidence_id, is_read, created_at
    ) VALUES (?, ?, ?, 'buyer', 'delivery_response', ?, NULL, ?, NULL, 0, ?)
  `).run(`msg_${crypto.randomBytes(8).toString('hex')}`, convId, params.buyerUserId, body, params.deliveryId, now);
  db.prepare('UPDATE marketplace_conversations SET updated_at = ? WHERE id = ?').run(now, convId);

  createNotification({
    userId: String(row.seller_user_id),
    type: nextStatus === 'accepted' ? 'delivery_accepted' : 'revision_requested',
    title: nextStatus === 'accepted' ? `Delivery v${ver} accepted` : `Revision requested on v${ver}`,
    body,
    conversationId: convId,
  });

  return { ok: true, deliveryStatus: nextStatus };
}

export function resolveAuthorizedDeliveryFileDownload(params: {
  fileId: string;
  userId: string;
}):
  | { ok: true; filePath: string; fileName: string; mimeType: string }
  | { ok: false; status: number; error: string } {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT f.*, c.buyer_user_id, c.seller_user_id
      FROM marketplace_delivery_files f
      JOIN marketplace_conversations c ON c.id = f.conversation_id
      WHERE f.id = ?
      LIMIT 1
    `)
    .get(params.fileId) as Record<string, unknown> | undefined;

  if (!row) return { ok: false, status: 404, error: 'File not found.' };

  const isParticipant =
    String(row.buyer_user_id) === params.userId || String(row.seller_user_id) === params.userId;
  if (!isParticipant) {
    return { ok: false, status: 403, error: 'You are not authorized to download this file.' };
  }
  if (Number(row.is_quarantined ?? 0) === 1 || row.scan_status === 'blocked_type' || row.scan_status === 'quarantined') {
    return {
      ok: false,
      status: 403,
      error: 'This file is quarantined due to security checks and cannot be downloaded.',
    };
  }

  const filePath = resolveSafeDeliveryFilePath(String(row.stored_name), false);
  if (!filePath || !fs.existsSync(filePath)) {
    return { ok: false, status: 404, error: 'Stored file is no longer available on disk.' };
  }

  return {
    ok: true,
    filePath,
    fileName: String(row.original_name),
    mimeType: String(row.mime_type || 'application/octet-stream'),
  };
}

// =========================================================================
// OPTIONAL UNVERIFIED PAYMENT EVIDENCE
// =========================================================================

export async function uploadPaymentEvidence(params: {
  conversationId: string;
  userId: string;
  note: string;
  file?: RawUploadedFileInput | null;
}): Promise<
  { ok: true; evidence: MarketplacePaymentEvidenceRecord } | { ok: false; status: number; error: string }
> {
  const conv = getConversationSummaryById(params.conversationId, params.userId, false);
  if (!conv) return { ok: false, status: 404, error: 'Conversation not found.' };
  const isBuyer = conv.buyerUserId === params.userId;
  const isSeller = conv.sellerUserId === params.userId;
  if (!isBuyer && !isSeller) {
    return { ok: false, status: 403, error: 'Unauthorized.' };
  }
  if (conv.isBlockedByMe || conv.isBlockedByOther) {
    return { ok: false, status: 403, error: 'Actions are blocked between these accounts.' };
  }

  const note = params.note.trim().slice(0, 800);
  if (!params.file && note.length < 5) {
    return { ok: false, status: 400, error: 'Please attach an evidence image/PDF or write a brief note.' };
  }

  const db = getDb();
  let fileId: string | null = null;
  let savedFile: DeliveryFileRecord | null = null;
  let sizeBytes = 0;
  let isDuplicateHash = false;
  let scanStatus: FileScanStatus = 'scan_unavailable';

  if (params.file) {
    const nameCheck = inspectFileNameSafety(params.file.originalName);
    if (!nameCheck.ok || !ALLOWED_EVIDENCE_EXTENSIONS.has(nameCheck.extension)) {
      return { ok: false, status: 400, error: 'Payment evidence must be a PNG, JPEG, WebP, or PDF file.' };
    }
    const decoded = decodeBase64FilePayload(params.file, MAX_PAYMENT_EVIDENCE_BYTES);
    if (!decoded.ok) return { ok: false, status: 400, error: decoded.error };

    const sigCheck = inspectBufferSignatureSafety({
      buffer: decoded.buffer,
      extension: nameCheck.extension,
      declaredMime: params.file.mimeType || 'application/octet-stream',
    });

    let quarantined = false;
    let scanEngine = 'signature-check';
    let scanDetail = sigCheck.detail;

    if (sigCheck.suspicious) {
      scanStatus = 'quarantined';
      quarantined = true;
      scanDetail = `QUARANTINED — ${sigCheck.detail}`;
    } else {
      const av = await scanUploadedDeliveryBuffer(decoded.buffer);
      scanStatus = av.status;
      scanEngine = av.engine;
      scanDetail = `${sigCheck.detail} ${av.detail}`.trim();
      quarantined = av.quarantine;
    }

    const written = writeFileSafelyToStore({
      extension: nameCheck.extension,
      buffer: decoded.buffer,
      quarantined,
    });
    if (!written) return { ok: false, status: 500, error: 'Unable to store evidence file.' };

    const dupRow = db
      .prepare('SELECT id FROM marketplace_delivery_files WHERE sha256 = ? AND conversation_id != ? LIMIT 1')
      .get(written.sha256, params.conversationId);
    isDuplicateHash = Boolean(dupRow);
    sizeBytes = decoded.buffer.length;

    fileId = `fil_${crypto.randomBytes(8).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO marketplace_delivery_files (
        id, delivery_id, conversation_id, uploader_user_id, purpose,
        original_name, stored_name, extension, mime_type, size_bytes, sha256,
        scan_status, scan_engine, scan_detail, is_quarantined, created_at
      ) VALUES (?, NULL, ?, ?, 'payment_evidence', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      fileId,
      params.conversationId,
      params.userId,
      nameCheck.safeName,
      written.storedName,
      nameCheck.extension,
      (params.file.mimeType || sigCheck.detectedType || 'application/octet-stream').slice(0, 120),
      sizeBytes,
      written.sha256,
      scanStatus,
      scanEngine,
      scanDetail,
      quarantined ? 1 : 0,
      now,
    );

    const fRow = db
      .prepare('SELECT * FROM marketplace_delivery_files WHERE id = ? LIMIT 1')
      .get(fileId) as Record<string, unknown>;
    savedFile = mapFileRow(fRow, false);
  }

  const advisoryFlags = buildPaymentEvidenceAdvisoryFlags({
    sizeBytes: params.file ? sizeBytes : 10_000,
    isDuplicateHash,
    scanStatus,
    note,
  });
  const flaggedForHumanReview = advisoryFlags.length > 0;
  const evidenceId = `evd_${crypto.randomBytes(8).toString('hex')}`;
  const uploaderRole = isSeller ? 'seller' : 'buyer';
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO marketplace_payment_evidence (
      id, conversation_id, uploader_user_id, uploader_role, file_id, note,
      verification_label, advisory_flags_json, flagged_for_human_review, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'UNVERIFIED', ?, ?, ?)
  `).run(
    evidenceId,
    params.conversationId,
    params.userId,
    uploaderRole,
    fileId,
    note,
    JSON.stringify(advisoryFlags),
    flaggedForHumanReview ? 1 : 0,
    now,
  );

  db.prepare(`
    INSERT INTO marketplace_messages (
      id, conversation_id, sender_user_id, sender_role, kind, body, contact_warning, delivery_id, evidence_id, is_read, created_at
    ) VALUES (?, ?, ?, ?, 'payment_evidence', ?, NULL, NULL, ?, 0, ?)
  `).run(
    `msg_${crypto.randomBytes(8).toString('hex')}`,
    params.conversationId,
    params.userId,
    uploaderRole,
    `Shared UNVERIFIED payment evidence for discussion. Do NOT rely on screenshots — confirm payment directly with your payment provider.${note ? ` Note: ${note}` : ''}`,
    evidenceId,
    now,
  );
  db.prepare('UPDATE marketplace_conversations SET updated_at = ? WHERE id = ?').run(now, params.conversationId);

  if (flaggedForHumanReview) {
    submitModerationReport({
      targetType: 'conversation',
      conversationId: params.conversationId,
      fileId,
      reportedUserId: params.userId,
      reporterUserId: null,
      reason: 'fraud_attempt',
      details: `UNVERIFIED payment evidence flagged for human review: ${advisoryFlags.join(' | ')}`,
      isSystemAutomated: true,
    });
  }

  const otherId = isSeller ? conv.buyerUserId : conv.sellerUserId;
  createNotification({
    userId: otherId,
    type: 'payment_evidence_uploaded',
    title: 'UNVERIFIED payment evidence shared',
    body: 'Verify payment directly with your bank/UPI app — never trust screenshots alone.',
    conversationId: params.conversationId,
    listingSlug: conv.listingSlug,
  });

  return {
    ok: true,
    evidence: {
      id: evidenceId,
      conversationId: params.conversationId,
      uploaderUserId: params.userId,
      uploaderRole,
      note,
      file: savedFile,
      verificationLabel: 'UNVERIFIED',
      advisoryFlags,
      flaggedForHumanReview,
      createdAt: now,
    },
  };
}

// =========================================================================
// BLOCKING, REPORTING & NOTIFICATIONS
// =========================================================================

export function toggleBlockUser(params: {
  blockerUserId: string;
  blockedUserId: string;
  reason?: string;
}): { ok: true; blocked: boolean } | { ok: false; status: number; error: string } {
  if (params.blockerUserId === params.blockedUserId) {
    return { ok: false, status: 400, error: 'You cannot block yourself.' };
  }
  const db = getDb();
  const targetUser = db.prepare('SELECT id FROM users WHERE id = ? LIMIT 1').get(params.blockedUserId);
  if (!targetUser) {
    return { ok: false, status: 404, error: 'User account not found.' };
  }
  const existing = db
    .prepare('SELECT id FROM marketplace_blocks WHERE blocker_user_id = ? AND blocked_user_id = ? LIMIT 1')
    .get(params.blockerUserId, params.blockedUserId) as { id: string } | undefined;

  if (existing) {
    db.prepare('DELETE FROM marketplace_blocks WHERE id = ?').run(existing.id);
    return { ok: true, blocked: false };
  }

  db.prepare(`
    INSERT INTO marketplace_blocks (id, blocker_user_id, blocked_user_id, reason, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    `blk_${crypto.randomBytes(8).toString('hex')}`,
    params.blockerUserId,
    params.blockedUserId,
    (params.reason ?? '').trim().slice(0, 300),
    new Date().toISOString(),
  );
  return { ok: true, blocked: true };
}

export function submitModerationReport(params: {
  targetType: MarketplaceReportTargetType;
  listingId?: string | null;
  conversationId?: string | null;
  messageId?: string | null;
  reportedUserId?: string | null;
  fileId?: string | null;
  reporterUserId: string | null;
  reason: MarketplaceReportReason;
  details: string;
  isSystemAutomated?: boolean;
}): { ok: true; reportId: string } | { ok: false; status: number; error: string } {
  const allowedTargets: MarketplaceReportTargetType[] = [
    'listing',
    'message',
    'conversation',
    'user',
    'file',
  ];
  const allowedReasons: MarketplaceReportReason[] = [
    'prohibited_content',
    'misleading',
    'copyright',
    'spam',
    'safety_concern',
    'suspicious_file',
    'harassment',
    'fraud_attempt',
    'other',
  ];
  if (!allowedTargets.includes(params.targetType)) {
    return { ok: false, status: 400, error: 'Invalid report target type.' };
  }
  if (!allowedReasons.includes(params.reason)) {
    return { ok: false, status: 400, error: 'Please select a valid report reason.' };
  }

  const db = getDb();
  let resolvedListingId = params.listingId?.trim() || null;
  let resolvedConversationId = params.conversationId?.trim() || null;
  let resolvedMessageId = params.messageId?.trim() || null;
  let resolvedReportedUserId = params.reportedUserId?.trim() || null;
  let resolvedFileId = params.fileId?.trim() || null;

  // Enforce strict authorization & entity validation for non-system reports
  if (!params.isSystemAutomated) {
    if (params.targetType !== 'listing' && !params.reporterUserId) {
      return { ok: false, status: 401, error: 'Please sign in to submit this report.' };
    }

    if (resolvedListingId) {
      const listingRow = db
        .prepare('SELECT id, seller_user_id FROM marketplace_listings WHERE id = ? LIMIT 1')
        .get(resolvedListingId) as { id: string; seller_user_id: string } | undefined;
      if (!listingRow) return { ok: false, status: 404, error: 'Referenced listing not found.' };
      if (!resolvedReportedUserId) resolvedReportedUserId = listingRow.seller_user_id;
    }

    if (resolvedFileId) {
      const fileRow = db
        .prepare('SELECT id, conversation_id, uploader_user_id FROM marketplace_delivery_files WHERE id = ? LIMIT 1')
        .get(resolvedFileId) as { id: string; conversation_id: string; uploader_user_id: string } | undefined;
      if (!fileRow) return { ok: false, status: 404, error: 'Referenced file not found.' };
      if (!resolvedConversationId) resolvedConversationId = fileRow.conversation_id;
      if (!resolvedReportedUserId) resolvedReportedUserId = fileRow.uploader_user_id;
    }

    if (resolvedMessageId) {
      const msgRow = db
        .prepare('SELECT id, conversation_id, sender_user_id FROM marketplace_messages WHERE id = ? LIMIT 1')
        .get(resolvedMessageId) as { id: string; conversation_id: string; sender_user_id: string | null } | undefined;
      if (!msgRow) return { ok: false, status: 404, error: 'Referenced message not found.' };
      if (!resolvedConversationId) resolvedConversationId = msgRow.conversation_id;
      if (!resolvedReportedUserId && msgRow.sender_user_id) resolvedReportedUserId = msgRow.sender_user_id;
    }

    if (
      (params.targetType === 'conversation' ||
        params.targetType === 'message' ||
        params.targetType === 'file') &&
      !resolvedConversationId
    ) {
      return { ok: false, status: 400, error: 'A valid conversation reference is required for this report.' };
    }

    if (resolvedConversationId) {
      const convRow = db
        .prepare('SELECT id, listing_id, buyer_user_id, seller_user_id FROM marketplace_conversations WHERE id = ? LIMIT 1')
        .get(resolvedConversationId) as
        | { id: string; listing_id: string; buyer_user_id: string; seller_user_id: string }
        | undefined;
      if (!convRow) return { ok: false, status: 404, error: 'Referenced conversation not found.' };
      const isParticipant =
        params.reporterUserId === convRow.buyer_user_id ||
        params.reporterUserId === convRow.seller_user_id;
      if (!isParticipant) {
        return { ok: false, status: 403, error: 'Only conversation participants can report this conversation.' };
      }
      if (!resolvedListingId) resolvedListingId = convRow.listing_id;
    }

    if (resolvedReportedUserId) {
      const userRow = db.prepare('SELECT id FROM users WHERE id = ? LIMIT 1').get(resolvedReportedUserId);
      if (!userRow) return { ok: false, status: 404, error: 'Referenced user not found.' };
    }

    if (params.targetType === 'listing' && !resolvedListingId) {
      return { ok: false, status: 400, error: 'Listing ID is required to report a listing.' };
    }
    if (params.targetType === 'user' && !resolvedReportedUserId) {
      return { ok: false, status: 400, error: 'User ID is required to report a user.' };
    }
  }

  const id = `mrp_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO marketplace_moderation_reports (
      id, target_type, listing_id, conversation_id, message_id, reported_user_id, file_id,
      reporter_user_id, reason, details, status, resolution_note, reviewed_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', NULL, NULL, ?, ?)
  `).run(
    id,
    params.targetType,
    resolvedListingId,
    resolvedConversationId,
    resolvedMessageId,
    resolvedReportedUserId,
    resolvedFileId,
    params.reporterUserId,
    params.reason,
    params.details.trim().slice(0, 1000),
    now,
    now,
  );
  return { ok: true, reportId: id };
}

export function listNotificationsForUser(userId: string): MarketplaceNotificationRecord[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT * FROM marketplace_notifications
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 40
    `)
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    type: String(r.type) as MarketplaceNotificationRecord['type'],
    title: String(r.title),
    body: String(r.body),
    conversationId: r.conversation_id ? String(r.conversation_id) : null,
    listingSlug: r.listing_slug ? String(r.listing_slug) : null,
    isRead: Number(r.is_read ?? 0) === 1,
    createdAt: String(r.created_at),
  }));
}

export function markAllNotificationsRead(userId: string): void {
  const db = getDb();
  db.prepare('UPDATE marketplace_notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(
    userId,
  );
}

// =========================================================================
// SELLER DIRECT-MARKETPLACE DELIVERIES & STATS
// =========================================================================

export function listDeliveriesForSeller(sellerUserId: string): Array<
  MarketplaceDeliveryRecord & {
    listingTitle: string;
    buyerDisplayName: string;
  }
> {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT d.*, l.title AS listing_title, bu.display_name AS buyer_display_name
      FROM marketplace_deliveries d
      JOIN marketplace_listings l ON l.id = d.listing_id
      JOIN users bu ON bu.id = d.buyer_user_id
      WHERE d.seller_user_id = ?
      ORDER BY d.updated_at DESC
      LIMIT 80
    `)
    .all(sellerUserId) as Array<Record<string, unknown>>;

  return rows.map((d) => {
    const fileRows = db
      .prepare('SELECT * FROM marketplace_delivery_files WHERE delivery_id = ? ORDER BY created_at ASC')
      .all(String(d.id)) as Array<Record<string, unknown>>;
    return {
      id: String(d.id),
      conversationId: String(d.conversation_id),
      listingId: String(d.listing_id),
      sellerUserId: String(d.seller_user_id),
      buyerUserId: String(d.buyer_user_id),
      versionNumber: Number(d.version_number ?? 1),
      description: String(d.description),
      status: String(d.status) as DeliveryStatus,
      buyerResponseNote: d.buyer_response_note ? String(d.buyer_response_note) : null,
      buyerRespondedAt: d.buyer_responded_at ? String(d.buyer_responded_at) : null,
      files: fileRows.map((f) => mapFileRow(f, false)),
      createdAt: String(d.created_at),
      updatedAt: String(d.updated_at),
      listingTitle: String(d.listing_title ?? ''),
      buyerDisplayName: String(d.buyer_display_name ?? 'Buyer'),
    };
  });
}

// =========================================================================
// ADMIN / OWNER MODERATION EXTENSIONS & AUDIT LOGS
// =========================================================================

export function listAllModerationReportsForOwner(): MarketplaceReportRecord[] {
  const db = getDb();

  // Combine new multi-target moderation reports + legacy listing reports seamlessly
  const newRows = db
    .prepare(`
      SELECT r.*,
        l.title AS listing_title, l.slug AS listing_slug, l.review_status AS listing_review_status,
        ru.display_name AS reporter_name,
        tu.display_name AS reported_user_name,
        df.original_name AS file_name
      FROM marketplace_moderation_reports r
      LEFT JOIN marketplace_listings l ON l.id = r.listing_id
      LEFT JOIN users ru ON ru.id = r.reporter_user_id
      LEFT JOIN users tu ON tu.id = r.reported_user_id
      LEFT JOIN marketplace_delivery_files df ON df.id = r.file_id
      ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END, r.created_at DESC
      LIMIT 150
    `)
    .all() as Array<Record<string, unknown>>;

  const legacyRows = db
    .prepare(`
      SELECT r.*,
        l.title AS listing_title, l.slug AS listing_slug, l.review_status AS listing_review_status,
        ru.display_name AS reporter_name
      FROM marketplace_reports r
      JOIN marketplace_listings l ON l.id = r.listing_id
      LEFT JOIN users ru ON ru.id = r.reporter_user_id
      ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END, r.created_at DESC
      LIMIT 100
    `)
    .all() as Array<Record<string, unknown>>;

  const mappedNew: MarketplaceReportRecord[] = newRows.map((r) => ({
    id: String(r.id),
    targetType: String(r.target_type) as MarketplaceReportTargetType,
    listingId: r.listing_id ? String(r.listing_id) : null,
    listingTitle: r.listing_title ? String(r.listing_title) : null,
    listingSlug: r.listing_slug ? String(r.listing_slug) : null,
    listingReviewStatus: r.listing_review_status
      ? (String(r.listing_review_status) as MarketplaceReviewStatus)
      : null,
    conversationId: r.conversation_id ? String(r.conversation_id) : null,
    messageId: r.message_id ? String(r.message_id) : null,
    reportedUserId: r.reported_user_id ? String(r.reported_user_id) : null,
    reportedUserName: r.reported_user_name ? String(r.reported_user_name) : null,
    fileId: r.file_id ? String(r.file_id) : null,
    fileName: r.file_name ? String(r.file_name) : null,
    reporterUserId: r.reporter_user_id ? String(r.reporter_user_id) : null,
    reporterName: r.reporter_name ? String(r.reporter_name) : null,
    reason: String(r.reason) as MarketplaceReportReason,
    details: String(r.details ?? ''),
    status: String(r.status) as MarketplaceReportStatus,
    resolutionNote: r.resolution_note ? String(r.resolution_note) : null,
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

  const mappedLegacy: MarketplaceReportRecord[] = legacyRows.map((r) => ({
    id: String(r.id),
    targetType: 'listing',
    listingId: String(r.listing_id),
    listingTitle: String(r.listing_title ?? ''),
    listingSlug: String(r.listing_slug ?? ''),
    listingReviewStatus: String(r.listing_review_status ?? 'pending_review') as MarketplaceReviewStatus,
    conversationId: null,
    messageId: null,
    reportedUserId: null,
    reportedUserName: null,
    fileId: null,
    fileName: null,
    reporterUserId: r.reporter_user_id ? String(r.reporter_user_id) : null,
    reporterName: r.reporter_name ? String(r.reporter_name) : null,
    reason: String(r.reason) as MarketplaceReportReason,
    details: String(r.details ?? ''),
    status: String(r.status) as MarketplaceReportStatus,
    resolutionNote: r.resolution_note ? String(r.resolution_note) : null,
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

  return [...mappedNew, ...mappedLegacy];
}

export function reviewAnyModerationReportAsOwner(params: {
  reportId: string;
  reviewerEmail: string;
  status: MarketplaceReportStatus;
  resolutionNote?: string;
}): { ok: true } | { ok: false; status: number; error: string } {
  const allowed: MarketplaceReportStatus[] = ['open', 'reviewing', 'resolved', 'dismissed'];
  if (!allowed.includes(params.status)) {
    return { ok: false, status: 400, error: 'Invalid report status.' };
  }
  const db = getDb();
  const note = (params.resolutionNote ?? '').trim().slice(0, 500) || null;
  const now = new Date().toISOString();

  const inNew = db
    .prepare('SELECT id, target_type FROM marketplace_moderation_reports WHERE id = ? LIMIT 1')
    .get(params.reportId) as { id: string; target_type: string } | undefined;

  if (inNew) {
    db.prepare(`
      UPDATE marketplace_moderation_reports
      SET status = ?, resolution_note = ?, reviewed_by = ?, updated_at = ?
      WHERE id = ?
    `).run(params.status, note, params.reviewerEmail, now, params.reportId);
    recordMarketplaceAuditLog({
      actorEmail: params.reviewerEmail,
      action: `report_${params.status}`,
      targetType: inNew.target_type,
      targetId: params.reportId,
      summary: `Marked ${inNew.target_type} report as ${params.status}.${note ? ` Note: ${note}` : ''}`,
    });
    return { ok: true };
  }

  const inLegacy = db
    .prepare('SELECT id FROM marketplace_reports WHERE id = ? LIMIT 1')
    .get(params.reportId);
  if (!inLegacy) return { ok: false, status: 404, error: 'Report not found.' };

  db.prepare(`
    UPDATE marketplace_reports
    SET status = ?, resolution_note = ?, reviewed_by = ?, updated_at = ?
    WHERE id = ?
  `).run(params.status, note, params.reviewerEmail, now, params.reportId);
  recordMarketplaceAuditLog({
    actorEmail: params.reviewerEmail,
    action: `report_${params.status}`,
    targetType: 'listing',
    targetId: params.reportId,
    summary: `Marked listing report as ${params.status}.${note ? ` Note: ${note}` : ''}`,
  });
  return { ok: true };
}

export function getSuspiciousFilesForOwner(): Array<
  DeliveryFileRecord & {
    listingTitle: string | null;
    uploaderName: string;
  }
> {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT f.*, l.title AS listing_title, u.display_name AS uploader_name
      FROM marketplace_delivery_files f
      LEFT JOIN marketplace_conversations c ON c.id = f.conversation_id
      LEFT JOIN marketplace_listings l ON l.id = c.listing_id
      LEFT JOIN users u ON u.id = f.uploader_user_id
      WHERE f.is_quarantined = 1 OR f.scan_status IN ('quarantined', 'blocked_type', 'error')
      ORDER BY f.created_at DESC
      LIMIT 100
    `)
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    ...mapFileRow(r, true),
    listingTitle: r.listing_title ? String(r.listing_title) : null,
    uploaderName: String(r.uploader_name || 'User'),
  }));
}

export function updateFileQuarantineAsOwner(params: {
  fileId: string;
  reviewerEmail: string;
  quarantined: boolean;
  note?: string;
}): { ok: true } | { ok: false; status: number; error: string } {
  const db = getDb();
  const row = db
    .prepare('SELECT id, stored_name, is_quarantined, original_name FROM marketplace_delivery_files WHERE id = ? LIMIT 1')
    .get(params.fileId) as
    | { id: string; stored_name: string; is_quarantined: number; original_name: string }
    | undefined;
  if (!row) return { ok: false, status: 404, error: 'File record not found.' };

  const fromQuar = Number(row.is_quarantined ?? 0) === 1;
  const moved = moveStoredFileBetweenQuarantine({
    storedName: row.stored_name,
    fromQuarantined: fromQuar,
    toQuarantined: params.quarantined,
  });
  if (!moved) {
    return { ok: false, status: 500, error: 'Unable to move stored file between quarantine and active storage.' };
  }

  db.prepare(`
    UPDATE marketplace_delivery_files
    SET is_quarantined = ?,
        scan_status = ?,
        scan_detail = ?
    WHERE id = ?
  `).run(
    params.quarantined ? 1 : 0,
    params.quarantined ? 'quarantined' : 'scan_unavailable',
    params.quarantined
      ? `Quarantined by owner moderation. ${params.note ?? ''}`.trim()
      : `Released from quarantine by owner review (no external malware scan performed). ${params.note ?? ''}`.trim(),
    params.fileId,
  );

  recordMarketplaceAuditLog({
    actorEmail: params.reviewerEmail,
    action: params.quarantined ? 'file_quarantined' : 'file_released',
    targetType: 'file',
    targetId: params.fileId,
    summary: `${params.quarantined ? 'Quarantined' : 'Released'} file "${row.original_name}".`,
  });
  return { ok: true };
}

export function getReportedConversationsForOwner(): Array<
  MarketplaceConversationSummary & { reportCount: number }
> {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT r.conversation_id, COUNT(*) AS report_cnt
      FROM marketplace_moderation_reports r
      WHERE r.conversation_id IS NOT NULL
      GROUP BY r.conversation_id
      ORDER BY MAX(r.created_at) DESC
      LIMIT 60
    `)
    .all() as Array<{ conversation_id: string; report_cnt: number }>;

  return rows
    .map((r) => {
      const summary = getConversationSummaryById(r.conversation_id, null, true);
      if (!summary) return null;
      return { ...summary, reportCount: Number(r.report_cnt ?? 0) };
    })
    .filter((x): x is MarketplaceConversationSummary & { reportCount: number } => Boolean(x));
}

export function inspectReportedConversationAsOwner(params: {
  conversationId: string;
  reviewerEmail: string;
}): { ok: true; detail: MarketplaceConversationDetail } | { ok: false; status: number; error: string } {
  const db = getDb();
  // Transparent privacy policy: owners may ONLY inspect conversations that have an open/existing report
  const hasReport = db
    .prepare('SELECT id FROM marketplace_moderation_reports WHERE conversation_id = ? LIMIT 1')
    .get(params.conversationId);
  if (!hasReport) {
    return {
      ok: false,
      status: 403,
      error: 'Under PRATIBHA privacy policy, administrators may only inspect reported conversations.',
    };
  }

  const res = getConversationDetailForParticipant({
    conversationId: params.conversationId,
    userId: '',
    isModerator: true,
  });
  if (!res.ok) return res;

  recordMarketplaceAuditLog({
    actorEmail: params.reviewerEmail,
    action: 'conversation_inspected',
    targetType: 'conversation',
    targetId: params.conversationId,
    summary: `Moderator inspected reported conversation "${res.detail.conversation.listingTitle}".`,
  });
  return res;
}

export function issueUserWarningAsOwner(params: {
  userId: string;
  reviewerEmail: string;
  reason: string;
}): { ok: true } | { ok: false; status: number; error: string } {
  const reason = params.reason.trim().slice(0, 400);
  if (reason.length < 5) {
    return { ok: false, status: 400, error: 'Please provide a clear warning reason (at least 5 characters).' };
  }
  const db = getDb();
  const user = db.prepare('SELECT id FROM users WHERE id = ? LIMIT 1').get(params.userId);
  if (!user) return { ok: false, status: 404, error: 'User not found.' };

  db.prepare(`
    INSERT INTO marketplace_user_warnings (id, user_id, issued_by, reason, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    `wrn_${crypto.randomBytes(8).toString('hex')}`,
    params.userId,
    params.reviewerEmail,
    reason,
    new Date().toISOString(),
  );

  createNotification({
    userId: params.userId,
    type: 'report_update',
    title: 'Account moderation notice',
    body: `PRATIBHA Moderation issued a warning: ${reason}`,
  });

  recordMarketplaceAuditLog({
    actorEmail: params.reviewerEmail,
    action: 'user_warned',
    targetType: 'user',
    targetId: params.userId,
    summary: `Issued warning: ${reason}`,
  });
  return { ok: true };
}

export function listMarketplaceAuditLogs(limit = 80): MarketplaceAuditLogRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM marketplace_audit_logs ORDER BY created_at DESC LIMIT ?')
    .all(Math.max(1, Math.min(200, Math.floor(limit)))) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    actorEmail: String(r.actor_email),
    action: String(r.action),
    targetType: String(r.target_type),
    targetId: String(r.target_id),
    summary: String(r.summary),
    createdAt: String(r.created_at),
  }));
}
