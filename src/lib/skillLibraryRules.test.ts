import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILTIN_SKILL_LIBRARY, MARKET_OPPORTUNITY_RADAR } from '../data/skillLibrary/index.ts';
import {
  canAccessSkillRoadmapContent,
  checkSkillPathCompleteness,
  filterAndSortSkillPaths,
  validateSkillDiscoveryResponse,
} from './skillLibraryRules.ts';

test('BUILTIN_SKILL_LIBRARY contains exactly 90 unique complete skill paths (40 Free + 50 PRO) and preserves Canva & Content Writing as FREE', () => {
  assert.equal(BUILTIN_SKILL_LIBRARY.length, 90);
  const ids = new Set(BUILTIN_SKILL_LIBRARY.map((s) => s.id));
  assert.equal(ids.size, 90);
  const titles = new Set(BUILTIN_SKILL_LIBRARY.map((s) => s.title.toLowerCase()));
  assert.equal(titles.size, 90);

  const freePaths = BUILTIN_SKILL_LIBRARY.filter((s) => s.accessLevel === 'free');
  const proPaths = BUILTIN_SKILL_LIBRARY.filter((s) => s.accessLevel === 'pro');
  assert.equal(freePaths.length, 40, `Expected 40 FREE paths, got ${freePaths.length}`);
  assert.equal(proPaths.length, 50, `Expected 50 PRO paths, got ${proPaths.length}`);

  const canva = BUILTIN_SKILL_LIBRARY.find((s) => s.id === 'canva-poster-design');
  const writing = BUILTIN_SKILL_LIBRARY.find((s) => s.id === 'content-writing');
  assert.ok(canva?.isExistingCore && canva.coreMissionSkillId === 'canva-poster-design');
  assert.equal(canva?.accessLevel, 'free');
  assert.ok(writing?.isExistingCore && writing.coreMissionSkillId === 'content-writing');
  assert.equal(writing?.accessLevel, 'free');

  for (const skill of BUILTIN_SKILL_LIBRARY) {
    const check = checkSkillPathCompleteness(skill);
    assert.equal(
      check.isComplete,
      true,
      `Skill ${skill.id} is incomplete: ${check.missingFields.join(', ')}`,
    );
  }
});

test('entrepreneurship and finance skill paths include mandatory safety notices', () => {
  const schoolBiz = BUILTIN_SKILL_LIBRARY.find((s) => s.id === 'school-friendly-micro-business');
  assert.ok(schoolBiz?.safetyNotice?.toLowerCase().includes('school permission'));

  const financePaths = BUILTIN_SKILL_LIBRARY.filter((s) => s.category === 'finance-knowledge');
  assert.equal(financePaths.length, 3);
  for (const f of financePaths) {
    assert.ok(f.safetyNotice?.toLowerCase().includes('educational only'));
    assert.equal(f.modelType, 'finance-education');
  }
});

test('checkSkillPathCompleteness blocks empty title-only drafts from publishing', () => {
  const emptyDraft = {
    ...BUILTIN_SKILL_LIBRARY[0],
    intro: '',
    lessons: [],
    missions: [],
    quiz: [],
  };
  const check = checkSkillPathCompleteness(emptyDraft);
  assert.equal(check.isComplete, false);
  assert.ok(check.missingFields.includes('lessons (min 2)'));
  assert.ok(check.missingFields.includes('missions (min 2)'));
});

test('canAccessSkillRoadmapContent enforces Free vs Pro + Owner access strictly', () => {
  assert.equal(canAccessSkillRoadmapContent({ accessLevel: 'free', hasVerifiedPro: false, isOwner: false }), true);
  assert.equal(canAccessSkillRoadmapContent({ accessLevel: 'pro', hasVerifiedPro: false, isOwner: false }), false);
  assert.equal(canAccessSkillRoadmapContent({ accessLevel: 'pro', hasVerifiedPro: true, isOwner: false }), true);
  assert.equal(canAccessSkillRoadmapContent({ accessLevel: 'pro', hasVerifiedPro: false, isOwner: true }), true);
});

test('filterAndSortSkillPaths filters by category, modelType, search, and sorts accurately', () => {
  const filtered = filterAndSortSkillPaths(BUILTIN_SKILL_LIBRARY, {
    category: 'digital-business',
    modelType: 'digital-product',
  });
  assert.ok(filtered.length >= 3);
  assert.ok(filtered.every((s) => s.category === 'digital-business' && s.modelType === 'digital-product'));

  const byShort = filterAndSortSkillPaths(BUILTIN_SKILL_LIBRARY, { sort: 'short-paths' });
  assert.ok(byShort[0].durationDays <= byShort[byShort.length - 1].durationDays);

  const search = filterAndSortSkillPaths(BUILTIN_SKILL_LIBRARY, { search: 'Bookmark' });
  assert.ok(search.some((s) => s.id === 'handmade-bookmark-business'));

  const trending = filterAndSortSkillPaths(BUILTIN_SKILL_LIBRARY, { sort: 'trending' });
  assert.ok(trending.every((s) => Boolean(s.trendingEvidenceNote)));
});

test('MARKET_OPPORTUNITY_RADAR labels baseline entries honestly and links to valid skill IDs', () => {
  assert.ok(MARKET_OPPORTUNITY_RADAR.length >= 6);
  const validIds = new Set(BUILTIN_SKILL_LIBRARY.map((s) => s.id));
  for (const item of MARKET_OPPORTUNITY_RADAR) {
    assert.ok(item.source.length > 10);
    assert.ok(item.lastVerifiedDate.length >= 10);
    assert.equal(item.dataConfidence, 'educational-background');
    for (const relId of item.relatedSkillIds) {
      assert.ok(
        validIds.has(relId),
        `Radar item ${item.id} references missing skill ID: ${relId}`,
      );
    }
  }
});

test('validateSkillDiscoveryResponse rejects unknown IDs and accepts valid recommendations', () => {
  const validIds = new Set(BUILTIN_SKILL_LIBRARY.map((s) => s.id));
  const res = validateSkillDiscoveryResponse(
    {
      summary: 'Matched across design and AI.',
      learningTip: 'Focus on one project at a time.',
      recommendations: [
        {
          skillId: 'nonexistent-fake-id',
          skillTitle: 'Fake',
          whyRelevant: 'Should be stripped out cleanly.',
          whatYouWillLearn: 'Nothing',
          whatYouWillBuild: 'Nothing',
        },
        {
          skillId: 'presentation-designing',
          skillTitle: 'Presentation Designing',
          whyRelevant: 'Pairs visual clarity with structured storytelling.',
          whatYouWillLearn: 'Slide hierarchy, visual restraint, and clean charts.',
          whatYouWillBuild: '10-slide redesigned deck case study.',
          toolsRequired: ['Google Slides', 'Canva Free'],
          estimatedDuration: '10 days',
          difficulty: 'Beginner',
          possibleApplications: ['Pitch decks', 'Study slides'],
        },
        {
          skillId: 'spreadsheet-automation',
          skillTitle: 'Spreadsheet Automation',
          whyRelevant: 'Builds practical operational organization skills.',
          whatYouWillLearn: 'Formulas, validation dropdowns, and clean logs.',
          whatYouWillBuild: 'Automated tracker spreadsheet.',
          toolsRequired: ['Google Sheets'],
          estimatedDuration: '10 days',
          difficulty: 'Beginner',
          possibleApplications: ['Budget logs', 'Stock sheets'],
        },
      ],
    },
    validIds,
  );
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.recommendations.length, 2);
    assert.equal(res.value.recommendations[0].skillId, 'presentation-designing');
  }
});
