import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MASTERCLASS_DOWNLOADABLE_CHECKLISTS,
  MASTERCLASS_PRACTICAL_PROJECTS,
  MASTERCLASS_PROMPT_LIBRARY_14,
  MASTERCLASS_PUBLIC_WORKFLOW_PREVIEW,
  MASTERCLASS_SETUP_STEPS,
  MASTERCLASS_TROUBLESHOOTING_GUIDE,
  MASTERCLASS_WORKFLOW_STAGES,
} from '../../server/data/masterclassWorkflowExpansion.ts';
import { MASTERCLASS_DAYS_SERVER } from '../../server/data/masterclassCourseData.ts';
import {
  formatChecklistAsMarkdown,
  normalizeProjectEvaluation,
  validateProjectSubmissionFields,
  validateUrlForProject2,
} from './masterclassExpansionRules.ts';

test('Masterclass keeps all 15 existing days and adds 18 workflow stages, 17 setup steps, 14 prompts, and 3 projects', () => {
  assert.equal(MASTERCLASS_DAYS_SERVER.length, 15);
  assert.equal(MASTERCLASS_WORKFLOW_STAGES.length, 18);
  assert.equal(MASTERCLASS_PUBLIC_WORKFLOW_PREVIEW.length, 18);
  assert.equal(MASTERCLASS_SETUP_STEPS.length, 17);
  assert.equal(MASTERCLASS_PROMPT_LIBRARY_14.length, 14);
  assert.equal(MASTERCLASS_PRACTICAL_PROJECTS.length, 3);
  assert.ok(MASTERCLASS_TROUBLESHOOTING_GUIDE.length >= 6);
  assert.ok(MASTERCLASS_DOWNLOADABLE_CHECKLISTS.length >= 4);

  // Confirm realistic Render subdomain example & honest free-tier warning
  const step10 = MASTERCLASS_SETUP_STEPS.find((s) => s.stepNumber === 10)!;
  assert.ok(step10.checklist.join(' ').includes('ekagra-by-paliwa.onrender.com'));
  assert.ok(step10.importantNotes.join(' ').toLowerCase().includes('free'));

  // Confirm under-18 guardian warning on handover step
  const step17 = MASTERCLASS_SETUP_STEPS.find((s) => s.stepNumber === 17)!;
  assert.ok(step17.importantNotes.join(' ').toLowerCase().includes('parent or guardian'));
});

test('Project validation blocks empty submissions and invalid GitHub/Render URLs', () => {
  const proj2 = MASTERCLASS_PRACTICAL_PROJECTS[1];
  const badFields = validateProjectSubmissionFields({}, proj2.fields);
  assert.equal(badFields.ok, false);

  const badUrl = validateUrlForProject2({
    githubRepoUrl: 'https://example.com/not-github',
    liveUrl: 'not-a-url',
  });
  assert.equal(badUrl.ok, false);

  const goodUrl = validateUrlForProject2({
    githubRepoUrl: 'https://github.com/student/dash-website',
    liveUrl: 'https://ekagra-by-paliwa.onrender.com',
  });
  assert.equal(goodUrl.ok, true);
});

test('AI Project Evaluation normalizer never awards Ready below score 70', () => {
  const lowScore = normalizeProjectEvaluation('project-1-dash', {
    verdict: 'Ready',
    score: 52,
    summary: 'Missing iteration details.',
  });
  assert.equal(lowScore.verdict, 'Needs Improvement');

  const highScore = normalizeProjectEvaluation('project-1-dash', {
    verdict: 'Ready',
    score: 88,
    summary: 'Solid prompt, real iteration, and clear mobile checks.',
    strengths: ['Detailed prompt'],
  });
  assert.equal(highScore.verdict, 'Ready');
  assert.equal(highScore.score, 88);
});

test('Checklist Markdown exporter formats downloadable file cleanly', () => {
  const md = formatChecklistAsMarkdown('Audit', 'Pre-launch checks', ['Check links', 'Check mobile']);
  assert.ok(md.includes('# Audit'));
  assert.ok(md.includes('- [ ] Check links'));
  assert.ok(md.includes('- [ ] Check mobile'));
});
