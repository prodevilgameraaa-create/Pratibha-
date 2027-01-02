import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pratibha-shop-direct-test-'));
const tempDbPath = path.join(tempDir, 'shop.db');
process.env.SQLITE_DB_PATH = tempDbPath;
process.env.DELIVERY_STORAGE_DIR = path.join(tempDir, 'deliveries');
delete process.env.CLAMAV_HOST;
delete process.env.CLAMAV_PORT;

let dbMod: typeof import('./db.ts');
let mkt: typeof import('./marketplaceService.ts');
let direct: typeof import('./directMarketplaceService.ts');

const SELLER_A = { id: 'usr_seller_a', email: 'seller.a@example.com', name: 'Riya Designs' };
const SELLER_B = { id: 'usr_seller_b', email: 'seller.b@example.com', name: 'Karan Studio' };
const BUYER = { id: 'usr_buyer_1', email: 'buyer@example.com', name: 'Ananya Verma' };
const INTRUDER = { id: 'usr_intruder', email: 'intruder@example.com', name: 'Third Party' };
const MINOR_SELLER = { id: 'usr_minor_1', email: 'minor@example.com', name: 'Dev Student' };

let approvedListingId = '';
let minorListingId = '';
let activeConvId = '';
let minorConvId = '';
let v1DeliveryId = '';
let validPdfFileId = '';
let quarantinedFileId = '';

function seedTestUsers(): void {
  const db = dbMod.getDb();
  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO users (
      id, email, display_name, role, password_salt, password_hash,
      recovery_salt, recovery_hash, subscriber_id, created_at, updated_at
    ) VALUES (?, ?, ?, 'student', 'salt', 'hash', 'rsalt', 'rhash', ?, ?, ?)
  `);
  for (const u of [SELLER_A, SELLER_B, BUYER, INTRUDER, MINOR_SELLER]) {
    insert.run(u.id, u.email, u.name, `SUB-${crypto.randomBytes(3).toString('hex')}`, now, now);
  }
}

before(async () => {
  dbMod = await import('./db.ts');
  mkt = await import('./marketplaceService.ts');
  direct = await import('./directMarketplaceService.ts');
  dbMod.getDb();
  seedTestUsers();
});

after(() => {
  try {
    dbMod.getDb().close();
  } catch {
    // Ignore close errors during cleanup
  }
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('SQLite seeds all 10 required marketplace categories on init', () => {
  const categories = mkt.listMarketplaceCategories(true);
  assert.equal(categories.length, 10);
  const slugs = new Set(categories.map((c) => c.slug));
  for (const required of [
    'graphic-design',
    'website-templates',
    'ebooks-and-digital-guides',
    'study-resources',
    'presentations',
    'social-media-templates',
    'video-editing',
    'writing-services',
    'website-development',
    'other-digital-products',
  ]) {
    assert.equal(slugs.has(required), true, `Missing category ${required}`);
  }
});

test('direct marketplace policy reports no integrated payments and honest SCAN UNAVAILABLE', () => {
  const policy = direct.getDirectMarketplacePolicy();
  assert.equal(policy.mode, 'direct_buyer_seller');
  assert.equal(policy.onlinePaymentsEnabled, false);
  assert.equal(policy.scannerConfigured, false);
  assert.match(policy.scannerLabel, /^SCAN UNAVAILABLE/);
  assert.match(policy.notice, /does not collect, hold, verify or guarantee payments/i);
});

test('creator profile enforces minor/guardian consent and unique handles', () => {
  const missingGuardian = mkt.upsertCreatorProfileForUser(MINOR_SELLER.id, {
    handle: 'dev_student',
    displayName: 'Dev Student',
    bio: 'Creating study sheets and clean slides.',
    ageGroup: 'under_18_with_guardian',
    skills: ['Slides', 'Notes'],
  });
  assert.equal(missingGuardian.ok, false);

  const minorOk = mkt.upsertCreatorProfileForUser(MINOR_SELLER.id, {
    handle: 'dev_student',
    displayName: 'Dev Student',
    bio: 'Creating study sheets and clean slides.',
    ageGroup: 'under_18_with_guardian',
    guardianName: 'Parent Name',
    guardianEmail: 'parent@example.com',
    guardianConsentConfirmed: true,
    skills: ['Slides', 'Notes'],
  });
  assert.equal(minorOk.ok, true);
  if (minorOk.ok) {
    assert.equal(minorOk.profile.guardianVerified, false);
  }

  const sellerAOk = mkt.upsertCreatorProfileForUser(SELLER_A.id, {
    handle: 'riya_designs',
    displayName: 'Riya Designs',
    bio: 'Minimalist presentation decks and brand kits.',
    ageGroup: '18_plus',
    skills: ['Canva', 'Presentations'],
    portfolioProjects: [{ title: 'Brand Deck', description: 'Clean 15-slide startup deck', url: 'https://example.com' }],
  });
  assert.equal(sellerAOk.ok, true);

  const sellerBOk = mkt.upsertCreatorProfileForUser(SELLER_B.id, {
    handle: 'karan_studio',
    displayName: 'Karan Studio',
    bio: 'Web templates and landing systems.',
    ageGroup: '18_plus',
  });
  assert.equal(sellerBOk.ok, true);

  // Duplicate handle rejected
  const dup = mkt.upsertCreatorProfileForUser(SELLER_B.id, {
    handle: 'riya_designs',
    displayName: 'Karan Studio',
    bio: 'Trying to steal handle.',
  });
  assert.equal(dup.ok, false);
});

test('listing creation, review gating, ownership checks, and anti bait-and-switch re-review', () => {
  const created = mkt.createSellerListing(SELLER_A.id, SELLER_A.email, {
    title: 'Startup Pitch Deck Template',
    description: 'Editable 20-slide presentation deck designed for student founders and demos.',
    priceInr: 499,
    categoryId: 'cat_presentations',
    productType: 'template',
    deliverableSummary: 'PPTX + PDF reference guide',
    submitForReview: true,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  approvedListingId = created.listing.id;
  assert.equal(created.listing.reviewStatus, 'pending_review');

  // Cannot appear publicly before approval
  assert.equal(mkt.searchPublicListings({}).some((l) => l.id === approvedListingId), false);

  // Seller B cannot edit Seller A listing
  const stealEdit = mkt.updateSellerListing(SELLER_B.id, SELLER_B.email, approvedListingId, {
    title: 'Hacked Title',
    description: 'Trying to tamper with another creator listing.',
    priceInr: 10,
    categoryId: 'cat_presentations',
  });
  assert.equal(stealEdit.ok, false);
  if (!stealEdit.ok) assert.equal(stealEdit.status, 403);

  // Owner approves listing
  const mod = mkt.moderateListingAsOwner({
    listingId: approvedListingId,
    action: 'approve',
    reviewerEmail: 'owner@pratibha.test',
    note: 'Clean original deck.',
  });
  assert.equal(mod.ok, true);
  assert.equal(mkt.searchPublicListings({}).some((l) => l.id === approvedListingId), true);

  // Material edit re-submits for review
  const edit = mkt.updateSellerListing(SELLER_A.id, SELLER_A.email, approvedListingId, {
    title: 'Startup Pitch Deck Template v2',
    description: 'Updated 24-slide presentation deck designed for student founders and demos.',
    priceInr: 599,
    categoryId: 'cat_presentations',
    productType: 'template',
    deliverableSummary: 'PPTX + PDF reference guide',
    submitForReview: true,
  });
  assert.equal(edit.ok, true);
  if (edit.ok) assert.equal(edit.reSubmittedForReview, true);

  // Re-approve for subsequent tests
  mkt.moderateListingAsOwner({
    listingId: approvedListingId,
    action: 'approve',
    reviewerEmail: 'owner@pratibha.test',
  });

  // Also create & approve minor seller listing
  const minorCreated = mkt.createSellerListing(MINOR_SELLER.id, MINOR_SELLER.email, {
    title: 'Clean Study Notes Pack',
    description: 'Structured class revision sheets and quick formula summaries.',
    priceInr: 199,
    categoryId: 'cat_study_resources',
    productType: 'study_resource',
    submitForReview: true,
  });
  assert.equal(minorCreated.ok, true);
  if (minorCreated.ok) {
    minorListingId = minorCreated.listing.id;
    mkt.moderateListingAsOwner({
      listingId: minorListingId,
      action: 'approve',
      reviewerEmail: 'owner@pratibha.test',
    });
  }
});

test('buyer contacts seller to open private conversation and notifies seller without exposing email', () => {
  const started = direct.startOrGetConversation({
    listingId: approvedListingId,
    buyerUserId: BUYER.id,
  });
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.created, true);
  activeConvId = started.conversation.id;
  assert.equal(started.conversation.agreedPriceInr, 599);

  // Duplicate start returns same conversation
  const repeat = direct.startOrGetConversation({
    listingId: approvedListingId,
    buyerUserId: BUYER.id,
  });
  assert.equal(repeat.ok, true);
  if (repeat.ok) {
    assert.equal(repeat.created, false);
    assert.equal(repeat.conversation.id, activeConvId);
  }

  // Ensure seller got notified
  const notifs = direct.listNotificationsForUser(SELLER_A.id);
  assert.equal(notifs.some((n) => n.conversationId === activeConvId), true);

  // Ensure no public email exposed in summary
  const rawSummary = JSON.stringify(started.conversation);
  assert.equal(rawSummary.includes(SELLER_A.email), false);
  assert.equal(rawSummary.includes(BUYER.email), false);
});

test('strict participant isolation blocks unauthorized third party (403)', () => {
  const intruderRead = direct.getConversationDetailForParticipant({
    conversationId: activeConvId,
    userId: INTRUDER.id,
  });
  assert.equal(intruderRead.ok, false);
  if (!intruderRead.ok) assert.equal(intruderRead.status, 403);

  const intruderSend = direct.sendConversationMessage({
    conversationId: activeConvId,
    senderUserId: INTRUDER.id,
    body: 'Sneaking into your chat',
  });
  assert.equal(intruderSend.ok, false);
  if (!intruderSend.ok) assert.equal(intruderSend.status, 403);
});

test('mutual replies, contact warnings, minor contact blocking, and policy acknowledgement', () => {
  const bAck = direct.acknowledgeDirectPaymentPolicy({ conversationId: activeConvId, userId: BUYER.id });
  assert.equal(bAck.ok, true);
  const sAck = direct.acknowledgeDirectPaymentPolicy({ conversationId: activeConvId, userId: SELLER_A.id });
  assert.equal(sAck.ok, true);
  if (sAck.ok) {
    assert.ok(sAck.conversation.buyerAcknowledgedAt);
    assert.ok(sAck.conversation.sellerAcknowledgedAt);
  }

  const priceUpd = direct.updateConversationAgreedPrice({
    conversationId: activeConvId,
    userId: SELLER_A.id,
    agreedPriceInr: 550,
  });
  assert.equal(priceUpd.ok, true);
  if (priceUpd.ok) assert.equal(priceUpd.conversation.agreedPriceInr, 550);

  // Adult thread warns on contact info
  const warnMsg = direct.sendConversationMessage({
    conversationId: activeConvId,
    senderUserId: BUYER.id,
    body: 'You can reach me at testbuyer@example.com for details',
  });
  assert.equal(warnMsg.ok, true);
  if (warnMsg.ok && !warnMsg.triggerFinalGateway) {
    assert.ok(warnMsg.message.contactWarning);
  }

  // Minor thread BLOCKS contact info sharing automatically
  const minorStart = direct.startOrGetConversation({
    listingId: minorListingId,
    buyerUserId: BUYER.id,
  });
  assert.equal(minorStart.ok, true);
  if (!minorStart.ok) return;
  minorConvId = minorStart.conversation.id;
  assert.equal(minorStart.conversation.contactSharingRestricted, true);

  const blockedContact = direct.sendConversationMessage({
    conversationId: minorConvId,
    senderUserId: BUYER.id,
    body: 'Call me on +91 9876543210 or https://wa.me/919876543210',
  });
  assert.equal(blockedContact.ok, false);
  if (!blockedContact.ok) assert.equal(blockedContact.status, 400);
});

test('/final command triggers gateway only for seller; buyer gets 403', () => {
  const buyerFinal = direct.sendConversationMessage({
    conversationId: activeConvId,
    senderUserId: BUYER.id,
    body: '/final',
  });
  assert.equal(buyerFinal.ok, false);
  if (!buyerFinal.ok) assert.equal(buyerFinal.status, 403);

  const sellerFinal = direct.sendConversationMessage({
    conversationId: activeConvId,
    senderUserId: SELLER_A.id,
    body: '/final',
  });
  assert.equal(sellerFinal.ok, true);
  if (sellerFinal.ok) assert.equal(sellerFinal.triggerFinalGateway, true);
});

test('seller submits /final delivery with valid PDF (SCAN UNAVAILABLE) and blocks unauthorized download', async () => {
  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
  const delivered = await direct.submitFinalDelivery({
    conversationId: activeConvId,
    sellerUserId: SELLER_A.id,
    description: 'Completed 24-slide pitch deck exported in PDF format.',
    files: [
      {
        originalName: 'StartupDeck_Final.pdf',
        mimeType: 'application/pdf',
        base64Data: validPdf.toString('base64'),
      },
    ],
  });
  assert.equal(delivered.ok, true);
  if (!delivered.ok) return;
  assert.equal(delivered.quarantinedFilesCount, 0);
  v1DeliveryId = delivered.delivery.id;
  validPdfFileId = delivered.delivery.files[0].id;
  assert.equal(delivered.delivery.status, 'submitted');
  assert.equal(delivered.delivery.files[0].scanStatus, 'scan_unavailable');
  assert.equal(delivered.delivery.files[0].isQuarantined, false);

  // Intruder download blocked with 403
  const badDownload = direct.resolveAuthorizedDeliveryFileDownload({
    fileId: validPdfFileId,
    userId: INTRUDER.id,
  });
  assert.equal(badDownload.ok, false);
  if (!badDownload.ok) assert.equal(badDownload.status, 403);

  // Buyer download allowed
  const buyerDownload = direct.resolveAuthorizedDeliveryFileDownload({
    fileId: validPdfFileId,
    userId: BUYER.id,
  });
  assert.equal(buyerDownload.ok, true);
  if (buyerDownload.ok) assert.equal(fs.existsSync(buyerDownload.filePath), true);
});

test('disguised executable (MZ header in .pdf) is auto-quarantined and blocked from download', async () => {
  const fakeExePdf = Buffer.concat([Buffer.from([0x4d, 0x5a, 0x90, 0x00]), Buffer.from('not-a-pdf')]);
  const res = await direct.submitFinalDelivery({
    conversationId: activeConvId,
    sellerUserId: SELLER_A.id,
    description: 'Attempting to upload a disguised binary file for testing.',
    files: [
      {
        originalName: 'suspicious_payload.pdf',
        mimeType: 'application/pdf',
        base64Data: fakeExePdf.toString('base64'),
      },
    ],
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.quarantinedFilesCount, 1);
  quarantinedFileId = res.delivery.files[0].id;
  assert.equal(res.delivery.files[0].isQuarantined, true);
  assert.equal(res.delivery.files[0].downloadAllowed, false);

  // Even authorized buyer gets 403 downloading quarantined file
  const dl = direct.resolveAuthorizedDeliveryFileDownload({
    fileId: quarantinedFileId,
    userId: BUYER.id,
  });
  assert.equal(dl.ok, false);
  if (!dl.ok) assert.equal(dl.status, 403);
});

test('buyer requests revision on v1 and accepts v2 (never auto-approved)', async () => {
  const rev = direct.respondToDelivery({
    deliveryId: v1DeliveryId,
    buyerUserId: BUYER.id,
    decision: 'request_revision',
    note: 'Please adjust slide 4 typography and spacing.',
  });
  assert.equal(rev.ok, true);
  if (rev.ok) assert.equal(rev.deliveryStatus, 'revision_requested');

  const validPdfV2 = Buffer.from('%PDF-1.4\n%v2\n%%EOF\n', 'utf8');
  const v2 = await direct.submitFinalDelivery({
    conversationId: activeConvId,
    sellerUserId: SELLER_A.id,
    description: 'Updated slide 4 typography and spacing as requested.',
    files: [
      {
        originalName: 'StartupDeck_v2.pdf',
        mimeType: 'application/pdf',
        base64Data: validPdfV2.toString('base64'),
      },
    ],
  });
  assert.equal(v2.ok, true);
  if (!v2.ok) return;
  assert.equal(v2.delivery.versionNumber, 3); // v1, quarantined test, v2

  const acc = direct.respondToDelivery({
    deliveryId: v2.delivery.id,
    buyerUserId: BUYER.id,
    decision: 'accept',
  });
  assert.equal(acc.ok, true);
  if (acc.ok) assert.equal(acc.deliveryStatus, 'accepted');
});

test('optional UNVERIFIED payment evidence always carries UNVERIFIED label and advisory flags', async () => {
  const tinyPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const ev = await direct.uploadPaymentEvidence({
    conversationId: activeConvId,
    userId: BUYER.id,
    note: 'Sample test receipt reference',
    file: {
      originalName: 'receipt.png',
      mimeType: 'image/png',
      base64Data: tinyPng.toString('base64'),
    },
  });
  assert.equal(ev.ok, true);
  if (!ev.ok) return;
  assert.equal(ev.evidence.verificationLabel, 'UNVERIFIED');
  assert.equal(ev.evidence.flaggedForHumanReview, true);
  assert.ok(ev.evidence.advisoryFlags.length >= 2);
});

test('blocking prevents messaging; multi-target report unlocks owner inspection with audit log', () => {
  // Owner CANNOT inspect unreported minor conversation
  const blockedInspect = direct.inspectReportedConversationAsOwner({
    conversationId: minorConvId,
    reviewerEmail: 'owner@pratibha.test',
  });
  assert.equal(blockedInspect.ok, false);
  if (!blockedInspect.ok) assert.equal(blockedInspect.status, 403);

  // Buyer reports active conversation
  const rep = direct.submitModerationReport({
    targetType: 'conversation',
    listingId: approvedListingId,
    conversationId: activeConvId,
    reportedUserId: SELLER_A.id,
    reporterUserId: BUYER.id,
    reason: 'suspicious_file',
    details: 'One of the attached files looked suspicious.',
  });
  assert.equal(rep.ok, true);

  // Now owner CAN inspect the reported conversation (audit logged)
  const okInspect = direct.inspectReportedConversationAsOwner({
    conversationId: activeConvId,
    reviewerEmail: 'owner@pratibha.test',
  });
  assert.equal(okInspect.ok, true);

  // Owner issues warning & checks overview/audit logs
  const warn = direct.issueUserWarningAsOwner({
    userId: SELLER_A.id,
    reviewerEmail: 'owner@pratibha.test',
    reason: 'Please verify files before uploading final deliveries.',
  });
  assert.equal(warn.ok, true);

  // Quarantine release / re-quarantine toggle audit logged
  const rel = direct.updateFileQuarantineAsOwner({
    fileId: quarantinedFileId,
    quarantined: true,
    reviewerEmail: 'owner@pratibha.test',
    note: 'Kept quarantined after review.',
  });
  assert.equal(rel.ok, true);

  const overview = mkt.getOwnerMarketplaceOverview();
  assert.ok(overview.reportedConversations.some((c) => c.id === activeConvId));
  assert.ok(overview.suspiciousFiles.some((f) => f.id === quarantinedFileId));
  assert.ok(overview.auditLogs.some((a) => a.action === 'conversation_inspected'));
  assert.ok(overview.auditLogs.some((a) => a.action === 'user_warned'));
  assert.ok(overview.auditLogs.some((a) => a.action === 'file_quarantined'));

  // Seller dashboard reports direct counts, zero fake revenue
  const sellerDash = mkt.getSellerDashboardPayload(SELLER_A.id);
  assert.equal(sellerDash.stats.activeConversations, 1);
  assert.equal(sellerDash.stats.completedDeliveries, 1);
  assert.equal(sellerDash.stats.revisionRequests, 1);

  // Blocking stops further messages
  const blk = direct.toggleBlockUser({ blockerUserId: BUYER.id, blockedUserId: SELLER_A.id });
  assert.equal(blk.ok, true);
  if (blk.ok) assert.equal(blk.blocked, true);

  const blockedMsg = direct.sendConversationMessage({
    conversationId: activeConvId,
    senderUserId: SELLER_A.id,
    body: 'Trying to message after being blocked',
  });
  assert.equal(blockedMsg.ok, false);
  if (!blockedMsg.ok) assert.equal(blockedMsg.status, 403);
});

test('regression: non-participants and anonymous callers cannot report private conversations or unlock inspection', () => {
  const anonReport = direct.submitModerationReport({
    targetType: 'conversation',
    conversationId: minorConvId,
    reporterUserId: null,
    reason: 'harassment',
    details: 'Trying to force moderator inspection anonymously.',
  });
  assert.equal(anonReport.ok, false);
  if (!anonReport.ok) assert.equal(anonReport.status, 401);

  const intruderReport = direct.submitModerationReport({
    targetType: 'conversation',
    conversationId: minorConvId,
    reporterUserId: INTRUDER.id,
    reason: 'harassment',
    details: 'Trying to force moderator inspection as non-participant.',
  });
  assert.equal(intruderReport.ok, false);
  if (!intruderReport.ok) assert.equal(intruderReport.status, 403);

  const stillBlocked = direct.inspectReportedConversationAsOwner({
    conversationId: minorConvId,
    reviewerEmail: 'owner@pratibha.test',
  });
  assert.equal(stillBlocked.ok, false);
  if (!stillBlocked.ok) assert.equal(stillBlocked.status, 403);
});

test('regression: invalid entity IDs return 404 instead of SQLite FK 500, and accepted deliveries cannot be flipped', () => {
  const badListingRep = direct.submitModerationReport({
    targetType: 'listing',
    listingId: 'lst_does_not_exist',
    reporterUserId: BUYER.id,
    reason: 'spam',
    details: 'Should return 404 cleanly.',
  });
  assert.equal(badListingRep.ok, false);
  if (!badListingRep.ok) assert.equal(badListingRep.status, 404);

  const badBlock = direct.toggleBlockUser({
    blockerUserId: BUYER.id,
    blockedUserId: 'usr_nonexistent',
  });
  assert.equal(badBlock.ok, false);
  if (!badBlock.ok) assert.equal(badBlock.status, 404);

  // Delivery v1 already has status 'revision_requested' -> cannot be accepted again without a new delivery
  const repeatRespond = direct.respondToDelivery({
    deliveryId: v1DeliveryId,
    buyerUserId: BUYER.id,
    decision: 'accept',
  });
  assert.equal(repeatRespond.ok, false);
  if (!repeatRespond.ok) assert.equal(repeatRespond.status, 409);

  // Deleting a listing that has conversations & reports cascades cleanly without FK errors
  const deleted = mkt.deleteSellerListing(SELLER_A.id, approvedListingId);
  assert.equal(deleted.ok, true);
  assert.equal(direct.getConversationDetailForParticipant({
    conversationId: activeConvId,
    userId: BUYER.id,
  }).ok, false);
});

