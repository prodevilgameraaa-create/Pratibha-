import { Router } from 'express';
import type { Request, Response } from 'express';
import { isExclusiveOwnerAccount } from '../../src/lib/ownerModerationRules.ts';
import {
  canAccessSoftwareMasterclass,
  createEmptySoftwareProgress,
  gradeSoftwareQuiz,
  isValidMentorMode,
  type SoftwareMasterclassProgress,
  type SoftwareMentorMode,
  type SoftwareStageId,
} from '../../src/lib/softwareMasterclassRules.ts';
import {
  GOOGLE_AI_STUDIO_WORKFLOW_15,
  PUBLIC_SOFTWARE_OVERVIEW,
  sanitizeStageForClient,
  SOFTWARE_PROJECTS_A_TO_E,
  SOFTWARE_ROADMAP_STAGES,
} from '../data/softwareMasterclassData.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getDb } from '../services/db.ts';
import { AiServiceError, getGeminiClient } from '../services/geminiService.ts';
import {
  getOrCreateSubscriberSession,
  verifyProAccessForRequest,
} from '../services/subscriptionStore.ts';
import { getConfiguredOwnerEmail } from '../services/upiService.ts';

export const softwareMasterclassRouter = Router();

const progressRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

const mentorRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
});

let tableReady = false;
function ensureProgressTable() {
  if (tableReady) return;
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS software_masterclass_progress (
      actor_key TEXT PRIMARY KEY,
      user_id TEXT,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  tableReady = true;
}

function isRequestOwner(req: Request): boolean {
  const user = getAuthenticatedUserFromRequest(req);
  return Boolean(user && isExclusiveOwnerAccount(user, getConfiguredOwnerEmail()));
}

async function resolveActor(req: Request, res: Response): Promise<{ actorKey: string; userId: string | null }> {
  const user = getAuthenticatedUserFromRequest(req);
  if (user) return { actorKey: `u:${user.id}`, userId: user.id };
  const sub = await getOrCreateSubscriberSession(req, res);
  return { actorKey: `s:${sub.record.subscriberId}`, userId: null };
}

function loadProgress(actorKey: string): SoftwareMasterclassProgress {
  ensureProgressTable();
  const db = getDb();
  const row = db
    .prepare('SELECT state_json FROM software_masterclass_progress WHERE actor_key = ?')
    .get(actorKey) as { state_json?: string } | undefined;
  if (!row?.state_json) return createEmptySoftwareProgress();
  try {
    const parsed = JSON.parse(row.state_json) as Partial<SoftwareMasterclassProgress>;
    const empty = createEmptySoftwareProgress();
    return {
      completedStages: Array.isArray(parsed.completedStages) ? parsed.completedStages : empty.completedStages,
      completedModules: Array.isArray(parsed.completedModules) ? parsed.completedModules : empty.completedModules,
      completedWorkflowSteps: Array.isArray(parsed.completedWorkflowSteps)
        ? parsed.completedWorkflowSteps
        : empty.completedWorkflowSteps,
      completedProjectChecks:
        parsed.completedProjectChecks && typeof parsed.completedProjectChecks === 'object'
          ? parsed.completedProjectChecks
          : empty.completedProjectChecks,
      assignmentNotes:
        parsed.assignmentNotes && typeof parsed.assignmentNotes === 'object'
          ? parsed.assignmentNotes
          : empty.assignmentNotes,
      quizResults:
        parsed.quizResults && typeof parsed.quizResults === 'object'
          ? parsed.quizResults
          : empty.quizResults,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : empty.updatedAt,
    };
  } catch {
    return createEmptySoftwareProgress();
  }
}

function saveProgress(actorKey: string, userId: string | null, next: SoftwareMasterclassProgress): SoftwareMasterclassProgress {
  ensureProgressTable();
  const db = getDb();
  const updated: SoftwareMasterclassProgress = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  db.prepare(`
    INSERT INTO software_masterclass_progress (actor_key, user_id, state_json, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(actor_key) DO UPDATE SET
      user_id = COALESCE(excluded.user_id, software_masterclass_progress.user_id),
      state_json = excluded.state_json,
      updated_at = excluded.updated_at
  `).run(actorKey, userId, JSON.stringify(updated), updated.updatedAt);
  return updated;
}

async function requireSoftwareProAccess(req: Request, res: Response): Promise<boolean> {
  const proAccess = await verifyProAccessForRequest(req);
  const owner = isRequestOwner(req);
  if (!canAccessSoftwareMasterclass({ hasVerifiedPro: proAccess.allowed, isOwner: owner })) {
    res.status(403).json({
      ok: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error:
        'An active verified PRATIBHA PRO subscription (or verified owner account) is required to access the AI Software Builder Masterclass lessons, prompts, projects, assignments, and AI mentor.',
    });
    return false;
  }
  return true;
}

// Public preview metadata ONLY — zero lessons, prompts, assignments, or projects leaked
softwareMasterclassRouter.get('/software-masterclass/overview', async (req: Request, res: Response) => {
  const proAccess = await verifyProAccessForRequest(req);
  const owner = isRequestOwner(req);
  const hasAccess = canAccessSoftwareMasterclass({ hasVerifiedPro: proAccess.allowed, isOwner: owner });
  res.json({
    ok: true,
    hasAccess,
    isOwner: owner,
    overview: PUBLIC_SOFTWARE_OVERVIEW,
  });
});

// Full PRO-gated course content + user progress
softwareMasterclassRouter.get('/software-masterclass/course', async (req: Request, res: Response) => {
  if (!(await requireSoftwareProAccess(req, res))) return;
  const { actorKey } = await resolveActor(req, res);
  const progress = loadProgress(actorKey);
  res.json({
    ok: true,
    overview: PUBLIC_SOFTWARE_OVERVIEW,
    stages: SOFTWARE_ROADMAP_STAGES.map(sanitizeStageForClient),
    projects: SOFTWARE_PROJECTS_A_TO_E,
    workflow: GOOGLE_AI_STUDIO_WORKFLOW_15,
    progress,
  });
});

// Save progress / submit server-graded quiz (strictly PRO-gated)
softwareMasterclassRouter.post('/software-masterclass/progress', progressRateLimiter, async (req: Request, res: Response) => {
  if (!(await requireSoftwareProAccess(req, res))) return;
  const { actorKey, userId } = await resolveActor(req, res);
  const body = (req.body || {}) as Record<string, unknown>;
  const action = String(body.action || '');
  const current = loadProgress(actorKey);

  if (action === 'toggle_stage') {
    const stageId = String(body.stageId || '') as SoftwareStageId;
    if (!SOFTWARE_ROADMAP_STAGES.some((s) => s.id === stageId)) {
      res.status(400).json({ ok: false, code: 'INVALID_STAGE', error: 'Invalid stage ID.' });
      return;
    }
    current.completedStages = current.completedStages.includes(stageId)
      ? current.completedStages.filter((id) => id !== stageId)
      : [...current.completedStages, stageId];
    res.json({ ok: true, progress: saveProgress(actorKey, userId, current) });
    return;
  }

  if (action === 'toggle_module') {
    const moduleNumber = Number(body.moduleNumber);
    if (!Number.isInteger(moduleNumber) || moduleNumber < 1 || moduleNumber > 22) {
      res.status(400).json({ ok: false, code: 'INVALID_MODULE', error: 'Invalid module number.' });
      return;
    }
    current.completedModules = current.completedModules.includes(moduleNumber)
      ? current.completedModules.filter((n) => n !== moduleNumber)
      : [...current.completedModules, moduleNumber];
    res.json({ ok: true, progress: saveProgress(actorKey, userId, current) });
    return;
  }

  if (action === 'toggle_workflow_step') {
    const stepNumber = Number(body.stepNumber);
    if (!Number.isInteger(stepNumber) || stepNumber < 1 || stepNumber > 15) {
      res.status(400).json({ ok: false, code: 'INVALID_STEP', error: 'Invalid workflow step number.' });
      return;
    }
    current.completedWorkflowSteps = current.completedWorkflowSteps.includes(stepNumber)
      ? current.completedWorkflowSteps.filter((n) => n !== stepNumber)
      : [...current.completedWorkflowSteps, stepNumber];
    res.json({ ok: true, progress: saveProgress(actorKey, userId, current) });
    return;
  }

  if (action === 'toggle_project_check') {
    const projectId = String(body.projectId || '');
    const checkKey = String(body.checkKey || '').trim().slice(0, 120);
    if (!SOFTWARE_PROJECTS_A_TO_E.some((p) => p.id === projectId) || !checkKey) {
      res.status(400).json({ ok: false, code: 'INVALID_CHECK', error: 'Invalid project checklist item.' });
      return;
    }
    const existing = Array.isArray(current.completedProjectChecks[projectId])
      ? current.completedProjectChecks[projectId]
      : [];
    current.completedProjectChecks[projectId] = existing.includes(checkKey)
      ? existing.filter((k) => k !== checkKey)
      : [...existing, checkKey];
    res.json({ ok: true, progress: saveProgress(actorKey, userId, current) });
    return;
  }

  if (action === 'save_assignment') {
    const stageId = String(body.stageId || '') as SoftwareStageId;
    if (!SOFTWARE_ROADMAP_STAGES.some((s) => s.id === stageId)) {
      res.status(400).json({ ok: false, code: 'INVALID_STAGE', error: 'Invalid stage ID.' });
      return;
    }
    const notes = String(body.notes || '').slice(0, 5000);
    current.assignmentNotes[stageId] = notes;
    res.json({ ok: true, progress: saveProgress(actorKey, userId, current) });
    return;
  }

  if (action === 'submit_quiz') {
    const stageId = String(body.stageId || '') as SoftwareStageId;
    const stage = SOFTWARE_ROADMAP_STAGES.find((s) => s.id === stageId);
    if (!stage) {
      res.status(400).json({ ok: false, code: 'INVALID_STAGE', error: 'Invalid stage ID.' });
      return;
    }
    const rawAnswers = (body.answers && typeof body.answers === 'object' ? body.answers : {}) as Record<string, unknown>;
    const answers: Record<string, number> = {};
    for (const q of stage.quiz) {
      const val = rawAnswers[q.id];
      if (typeof val === 'number' && Number.isInteger(val)) {
        answers[q.id] = val;
      }
    }
    const result = gradeSoftwareQuiz(stage.quiz, answers);
    current.quizResults[stageId] = result;
    const saved = saveProgress(actorKey, userId, current);
    res.json({ ok: true, result, progress: saved });
    return;
  }

  res.status(400).json({ ok: false, code: 'UNKNOWN_ACTION', error: 'Unsupported progress action.' });
});

const MENTOR_MODE_INSTRUCTIONS: Record<SoftwareMentorMode, string> = {
  explain: 'Explain the requested software engineering concept clearly in simple beginner-friendly language with one concrete everyday analogy.',
  plan_software: 'Turn the learner’s idea into a clear MVP software plan: user roles, pages, core workflows, data entities, and what to leave out of v1.',
  generate_prompt: 'Generate one complete, structured, copy-pasteable prompt tailored for Google AI Studio Build Mode covering layout, routes, fields, validation, empty/error states, backend separation, and responsive design.',
  explain_code: 'Walk through the pasted code snippet line-by-line or block-by-block in plain English and highlight any subtle risks or beginner pitfalls.',
  diagnose_error: 'Diagnose the pasted error message step by step: likely root cause, exact thing to inspect, smallest safe fix, and how to re-test it.',
  design_database: 'Design a clean database structure (suggesting Supabase PostgreSQL tables or Firebase Firestore collections) with exact field names, relationships, and basic access control rules.',
  api_integration: 'Explain how to connect the requested API safely via a backend server route using environment variables, input validation, error handling, and clear notes on required external accounts/keys.',
  testing_checklist: 'Create a practical 5-pass QA checklist covering happy paths, empty states, bad inputs, persistence across refresh, authorization checks, and mobile responsiveness.',
  review_requirements: 'Review the pasted requirements/SRD for missing edge cases, security gaps, unclear role boundaries, and unnecessary v1 complexity.',
  improve_project: 'Suggest high-impact, realistic improvements to UX, reliability, responsiveness, and security ordered from easiest to hardest.',
};

// Interactive AI Software Development Mentor (strictly PRO-gated, live Gemini server-side)
softwareMasterclassRouter.post('/software-masterclass/mentor', mentorRateLimiter, async (req: Request, res: Response) => {
  if (!(await requireSoftwareProAccess(req, res))) return;

  const body = (req.body || {}) as Record<string, unknown>;
  const modeRaw = String(body.mode || 'explain');
  if (!isValidMentorMode(modeRaw)) {
    res.status(400).json({ ok: false, code: 'INVALID_MENTOR_MODE', error: 'Unsupported mentor mode.' });
    return;
  }
  const message = String(body.message || '').trim();
  const stageContext = String(body.stageContext || '').trim().slice(0, 160);
  if (message.length < 5) {
    res.status(400).json({ ok: false, code: 'MESSAGE_TOO_SHORT', error: 'Please enter at least 5 characters so the mentor can help.' });
    return;
  }
  if (message.length > 6000) {
    res.status(400).json({ ok: false, code: 'MESSAGE_TOO_LONG', error: 'Please keep your message under 6,000 characters.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        code: 'AI_NOT_CONFIGURED',
        error:
          'The AI Software Development Mentor is unavailable because the server GEMINI_API_KEY is not configured yet.',
      });
      return;
    }
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: [
        'You are the PRATIBHA AI Software Development Mentor for the AI Software Builder Masterclass (powered by Google AI Studio workflow).',
        MENTOR_MODE_INSTRUCTIONS[modeRaw],
        'Rules:',
        '- Speak clearly in plain, encouraging English suitable for beginners and students.',
        '- Format responses cleanly with short headings, bullet lists, or fenced code/prompt blocks when helpful.',
        '- Keep guidance practical, honest, and safe (always advise storing secrets on the backend, verifying auth server-side, and involving a parent/guardian for minors launching real commercial apps).',
        '- NEVER claim you can see the user’s screen, directly open/operate Google AI Studio, access their private GitHub/Render accounts, or automatically fix/deploy external projects.',
        '- Never ask the user to share passwords or real API keys.',
      ].join('\n'),
      input: stageContext
        ? `Current course stage: ${stageContext}\n\nLearner request:\n${message}`
        : message,
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({
        ok: false,
        code: 'EMPTY_AI_RESPONSE',
        error: 'The AI mentor returned an empty response. Please try again with a bit more detail.',
      });
      return;
    }

    res.json({ ok: true, mode: modeRaw, reply });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'AI mentor service unavailable.';
    res.status(502).json({
      ok: false,
      code: 'AI_MENTOR_ERROR',
      error: `Unable to reach the AI Software Development Mentor right now: ${msg}`,
    });
  }
});
