import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleSandboxedPreviewHtml,
  createDefaultWebsiteFiles,
  createWebsiteVersionSnapshot,
  inferFileLanguage,
  normalizeFileName,
  normalizeWebsiteProjectState,
  WEBSITE_BUILDER_STEPS_15,
} from './websiteBuilderRules.ts';

test('15-step Website Builder roadmap covers planning through deployment sequentially', () => {
  assert.equal(WEBSITE_BUILDER_STEPS_15.length, 15);
  assert.equal(WEBSITE_BUILDER_STEPS_15[0]?.stepNumber, 1);
  assert.equal(WEBSITE_BUILDER_STEPS_15[14]?.stepNumber, 15);
  assert.equal(WEBSITE_BUILDER_STEPS_15[14]?.title.includes('Deployment'), true);
});

test('default multi-file project creates index, about, styles, script, and sitemap and renders safely in srcDoc', () => {
  const files = createDefaultWebsiteFiles();
  assert.equal(files.some((f) => f.path === 'index.html'), true);
  assert.equal(files.some((f) => f.path === 'about.html'), true);
  assert.equal(files.some((f) => f.path === 'styles.css'), true);
  assert.equal(files.some((f) => f.path === 'script.js'), true);
  assert.equal(files.some((f) => f.path === 'sitemap.txt'), true);

  const html = assembleSandboxedPreviewHtml(files, 'index.html');
  assert.equal(html.includes('<style>'), true);
  assert.equal(html.includes('pratibha-website-preview'), true);
  assert.equal(html.includes('Vidya Hub'), true);

  const aboutHtml = assembleSandboxedPreviewHtml(files, 'about.html');
  assert.equal(aboutHtml.includes('Built Step by Step'), true);
});

test('file helpers, version snapshots, and legacy state migration work safely', () => {
  assert.equal(inferFileLanguage('contact.html'), 'html');
  assert.equal(inferFileLanguage('theme.css'), 'css');
  assert.equal(inferFileLanguage('app.js'), 'javascript');
  assert.equal(inferFileLanguage('notes.txt'), 'text');

  assert.equal(normalizeFileName('  contact page  '), 'contactpage.html');
  assert.equal(normalizeFileName('gallery.css'), 'gallery.css');
  assert.equal(normalizeFileName('.hidden'), null);

  const files = createDefaultWebsiteFiles();
  const snap = createWebsiteVersionSnapshot(files, 'v1 milestone');
  assert.equal(snap.files.length, files.length);
  assert.equal(snap.label, 'v1 milestone');

  const migrated = normalizeWebsiteProjectState({ websiteIdea: 'School Library' });
  assert.equal(migrated.websiteIdea, 'School Library');
  assert.equal(migrated.files.length, 5);
  assert.equal(migrated.activeFilePath, 'index.html');
});
