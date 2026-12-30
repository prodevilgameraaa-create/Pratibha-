import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_BLOCK_CATALOG,
  SITE_THEMES,
  addSitePage,
  applyAiPatchOperations,
  collectUsedAssetIds,
  createDefaultSiteDocument,
  createSiteBlock,
  deleteBlock,
  deleteSitePage,
  duplicateBlock,
  duplicateSitePage,
  insertBlockAt,
  normalizeSiteDocument,
  parseVideoEmbedUrl,
  reorderBlock,
  sanitizeSafeUrl,
  sanitizeSlug,
  setHomepage,
} from './siteEditorRules';

test('defines all 17 requested block types and 6 themes', () => {
  assert.equal(SITE_BLOCK_CATALOG.length, 17);
  assert.deepEqual(Object.keys(SITE_THEMES).sort(), [
    'business',
    'creative',
    'ecommerce',
    'minimal',
    'modern',
    'portfolio',
  ]);
});

test('block insert, reorder, duplicate, and delete work deterministically', () => {
  const b1 = createSiteBlock('heading');
  const b2 = createSiteBlock('text');
  const b3 = createSiteBlock('button');

  let blocks = insertBlockAt([b1, b3], b2, 1);
  assert.deepEqual(blocks.map((b) => b.id), [b1.id, b2.id, b3.id]);

  blocks = reorderBlock(blocks, 0, 2);
  assert.deepEqual(blocks.map((b) => b.id), [b2.id, b3.id, b1.id]);

  const dup = duplicateBlock(blocks, b2.id);
  assert.equal(dup.blocks.length, 4);
  assert.ok(dup.newBlockId && dup.newBlockId !== b2.id);
  assert.equal(dup.blocks[1].id, dup.newBlockId);

  const afterDelete = deleteBlock(dup.blocks, dup.newBlockId!);
  assert.equal(afterDelete.length, 3);
});

test('page add, duplicate, setHomepage, and delete preserve at least one homepage', () => {
  let doc = createDefaultSiteDocument('Studio Alpha');
  const added = addSitePage(doc, 'Services', 'Our Services!');
  doc = added.doc;
  assert.equal(doc.pages.length, 4);
  assert.equal(doc.pages[3].slug, 'our-services');

  const dup = duplicateSitePage(doc, added.pageId);
  doc = dup.doc;
  assert.equal(doc.pages.length, 5);
  assert.equal(doc.pages[4].slug, 'our-services-copy');

  doc = setHomepage(doc, added.pageId);
  assert.equal(doc.pages.find((p) => p.id === added.pageId)?.isHome, true);

  doc = deleteSitePage(doc, added.pageId);
  assert.equal(doc.pages.some((p) => p.isHome), true);
});

test('sanitizeSafeUrl blocks javascript and unsafe data schemes', () => {
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), '#');
  assert.equal(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>'), '#');
  assert.equal(sanitizeSafeUrl('https://example.com/about'), 'https://example.com/about');
  assert.equal(sanitizeSafeUrl('/contact'), '#'.length > 0 ? '/contact' : '#');
  assert.equal(sanitizeSafeUrl('mailto:hello@example.com'), 'mailto:hello@example.com');
});

test('parseVideoEmbedUrl allows only valid YouTube and Vimeo embeds', () => {
  assert.equal(
    parseVideoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  );
  assert.equal(
    parseVideoEmbedUrl('https://youtu.be/dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  );
  assert.equal(
    parseVideoEmbedUrl('https://vimeo.com/123456789'),
    'https://player.vimeo.com/video/123456789',
  );
  assert.equal(parseVideoEmbedUrl('https://evil.example/embed/123'), null);
});

test('collectUsedAssetIds detects assets inside image and gallery blocks', () => {
  const doc = createDefaultSiteDocument('Asset Test');
  doc.pages[0].blocks.push(
    createSiteBlock('image', { props: { assetId: 'asset-1', src: '/api/assets/file/a.png' } }),
    createSiteBlock('gallery', { props: { items: [{ assetId: 'asset-2', src: '/api/assets/file/b.png' }] } }),
  );
  const used = collectUsedAssetIds(doc);
  assert.equal(used.has('asset-1'), true);
  assert.equal(used.has('asset-2'), true);
  assert.equal(used.has('asset-3'), false);
});

test('applyAiPatchOperations updates theme, adds page, and refines typography', () => {
  const doc = createDefaultSiteDocument('AI Site');
  const homeId = doc.pages[0].id;
  const res = applyAiPatchOperations(doc, homeId, [
    { op: 'set_theme', themeId: 'creative' },
    { op: 'add_page', title: 'Services', slug: 'services', includeFeatures: true },
    { op: 'improve_typography', scale: 'bold' },
  ]);
  assert.equal(res.doc.themeId, 'creative');
  assert.ok(res.doc.pages.some((p) => p.slug === 'services'));
  assert.equal(res.appliedSummary.length, 3);
  assert.equal(sanitizeSlug('My Awesome Page!!'), 'my-awesome-page');
  assert.equal(normalizeSiteDocument(res.doc).themeId, 'creative');
});
