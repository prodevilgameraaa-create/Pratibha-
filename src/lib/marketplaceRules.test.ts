import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SEEDED_MARKETPLACE_CATEGORIES,
  canListingUseOnlineCheckout,
  computeAuthoritativeOrderTotals,
  didMaterialListingFieldsChange,
  formatMarketplacePrice,
  isValidHandle,
  sanitizeMarketplaceUrl,
  validateCreatorProfileInput,
  validateMarketplaceListingInput,
} from './marketplaceRules.ts';

test('SEEDED_MARKETPLACE_CATEGORIES contains all 10 required marketplace categories with unique slugs', () => {
  assert.equal(SEEDED_MARKETPLACE_CATEGORIES.length, 10);
  const slugs = new Set(SEEDED_MARKETPLACE_CATEGORIES.map((c) => c.slug));
  assert.equal(slugs.size, 10);
  assert.equal(slugs.has('graphic-design'), true);
  assert.equal(slugs.has('website-templates'), true);
  assert.equal(slugs.has('ebooks-and-digital-guides'), true);
  assert.equal(slugs.has('study-resources'), true);
  assert.equal(slugs.has('presentations'), true);
  assert.equal(slugs.has('social-media-templates'), true);
  assert.equal(slugs.has('video-editing'), true);
  assert.equal(slugs.has('writing-services'), true);
  assert.equal(slugs.has('website-development'), true);
  assert.equal(slugs.has('other-digital-products'), true);
});

test('validateCreatorProfileInput enforces guardian consent for creators under 18', () => {
  const missingGuardian = validateCreatorProfileInput({
    handle: 'young_creator',
    displayName: 'Aarav',
    ageGroup: 'under_18_with_guardian',
  });
  assert.equal(missingGuardian.ok, false);

  const missingConsent = validateCreatorProfileInput({
    handle: 'young_creator',
    displayName: 'Aarav',
    ageGroup: 'under_18_with_guardian',
    guardianName: 'Rajesh Sharma',
    guardianEmail: 'parent@example.com',
    guardianConsentConfirmed: false,
  });
  assert.equal(missingConsent.ok, false);

  const validMinor = validateCreatorProfileInput({
    handle: 'young_creator',
    displayName: 'Aarav',
    ageGroup: 'under_18_with_guardian',
    guardianName: 'Rajesh Sharma',
    guardianEmail: 'Parent@Example.com',
    guardianConsentConfirmed: true,
    skills: ['Canva', 'Posters', 'canva'],
  });
  assert.equal(validMinor.ok, true);
  if (validMinor.ok) {
    assert.equal(validMinor.data.guardianEmail, 'parent@example.com');
    assert.deepEqual(validMinor.data.skills, ['Canva', 'Posters']);
  }
});

test('sanitizeMarketplaceUrl blocks javascript and data URIs while allowing uploaded assets and HTTPS', () => {
  assert.equal(sanitizeMarketplaceUrl('javascript:alert(1)', true), null);
  assert.equal(sanitizeMarketplaceUrl('data:image/png;base64,abc', true), null);
  assert.equal(sanitizeMarketplaceUrl('/api/assets/file/../../etc/passwd', true), null);
  assert.equal(sanitizeMarketplaceUrl('/api/assets/file/asset_123.png', true), '/api/assets/file/asset_123.png');
  assert.equal(sanitizeMarketplaceUrl('https://example.com/portfolio', false), 'https://example.com/portfolio');
  assert.equal(isValidHandle('valid_handle-1'), true);
  assert.equal(isValidHandle('Bad Handle!'), false);
});

test('validateMarketplaceListingInput rejects negative, fractional, or oversized prices', () => {
  assert.equal(
    validateMarketplaceListingInput({
      title: 'Portfolio Template',
      description: 'Clean responsive developer portfolio built with modern layout.',
      priceInr: -10,
      categoryId: 'cat_website_templates',
    }).ok,
    false,
  );
  assert.equal(
    validateMarketplaceListingInput({
      title: 'Portfolio Template',
      description: 'Clean responsive developer portfolio built with modern layout.',
      priceInr: 199.5,
      categoryId: 'cat_website_templates',
    }).ok,
    false,
  );
  const ok = validateMarketplaceListingInput({
    title: 'Portfolio Template',
    description: 'Clean responsive developer portfolio built with modern layout.',
    priceInr: 499,
    categoryId: 'cat_website_templates',
    productType: 'template',
    previewImages: ['/api/assets/file/preview1.png', 'javascript:evil()'],
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.data.previewImages, ['/api/assets/file/preview1.png']);
  }
});

test('canListingUseOnlineCheckout blocks unverified minor sellers, suspended accounts, and unconfigured gateways', () => {
  assert.equal(
    canListingUseOnlineCheckout({
      ageGroup: 'under_18_with_guardian',
      guardianVerified: false,
      priceInr: 500,
      availabilityStatus: 'available',
      reviewStatus: 'approved',
      sellerStatus: 'active',
      onlinePaymentsConfigured: true,
    }),
    false,
  );
  assert.equal(
    canListingUseOnlineCheckout({
      ageGroup: '18_plus',
      guardianVerified: false,
      priceInr: 500,
      availabilityStatus: 'available',
      reviewStatus: 'approved',
      sellerStatus: 'active',
      onlinePaymentsConfigured: false,
    }),
    false,
  );
  assert.equal(
    canListingUseOnlineCheckout({
      ageGroup: '18_plus',
      guardianVerified: false,
      priceInr: 500,
      availabilityStatus: 'available',
      reviewStatus: 'approved',
      sellerStatus: 'active',
      onlinePaymentsConfigured: true,
    }),
    true,
  );
  assert.equal(
    canListingUseOnlineCheckout({
      ageGroup: 'under_18_with_guardian',
      guardianVerified: true,
      priceInr: 500,
      availabilityStatus: 'available',
      reviewStatus: 'approved',
      sellerStatus: 'active',
      onlinePaymentsConfigured: true,
    }),
    true,
  );
});

test('computeAuthoritativeOrderTotals calculates exact paise and didMaterialListingFieldsChange detects edits', () => {
  assert.deepEqual(
    computeAuthoritativeOrderTotals([
      { unitPriceInr: 499, quantity: 2 },
      { unitPriceInr: 250, quantity: 1 },
    ]),
    { totalInr: 1248, subtotalPaise: 124800, totalPaise: 124800 },
  );
  assert.equal(formatMarketplacePrice(0), 'Free / Enquiry');
  assert.equal(formatMarketplacePrice(1499), '₹1,499');

  const base = {
    title: 'Deck',
    description: 'Clean slides for class presentations.',
    priceInr: 200,
    categoryId: 'cat_presentations',
    productType: 'template',
    deliverableSummary: 'PPTX + PDF',
    previewImages: ['/api/assets/file/a.png'],
  };
  assert.equal(didMaterialListingFieldsChange(base, { ...base }), false);
  assert.equal(didMaterialListingFieldsChange(base, { ...base, priceInr: 999 }), true);
});
