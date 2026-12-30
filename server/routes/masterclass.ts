import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  MASTERCLASS_DAYS_SERVER,
  PUBLIC_MASTERCLASS_OVERVIEW,
  sanitizeDayLessonForClient,
} from '../data/masterclassCourseData.ts';
import {
  MASTERCLASS_DOWNLOADABLE_CHECKLISTS,
  MASTERCLASS_PRACTICAL_PROJECTS,
  MASTERCLASS_PROMPT_LIBRARY_14,
  MASTERCLASS_PUBLIC_WORKFLOW_PREVIEW,
  MASTERCLASS_SETUP_STEPS,
  MASTERCLASS_TROUBLESHOOTING_GUIDE,
  MASTERCLASS_WORKFLOW_STAGES,
} from '../data/masterclassWorkflowExpansion.ts';
import {
  gradeQuizSubmission,
  resolveMasterclassAccessRole,
} from '../../src/lib/masterclassRules.ts';
import {
  normalizeProjectEvaluation,
  validateProjectSubmissionFields,
  validateUrlForProject2,
  type MasterclassProjectEvaluationResult,
} from '../../src/lib/masterclassExpansionRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getDb } from '../services/db.ts';
import { AiServiceError, getGeminiClient, runFastJsonInteraction } from '../services/geminiService.ts';
import {
  getOrCreateSubscriberSession,
  verifyProAccessForRequest,
} from '../services/subscriptionStore.ts';
import { getConfiguredOwnerEmail } from '../services/upiService.ts';
import { isExclusiveOwnerAccount } from '../../src/lib/ownerModerationRules.ts';

export const masterclassRouter = Router();

const masterclassQuizLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
});

const masterclassAiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
});

interface StoredMasterclassState {
  currentDay: number;
  completedDays: number[];
  completedStepsByDay: Record<string, string[]>;
  completedTaskDays: number[];
  completedWorkflowStages: string[];
  completedSetupSteps: number[];
  quizResultsByDay: Record<string, unknown>;
  testingChecklist: Record<string, boolean>;
  projectSubmissions: Record<string, { fields: Record<string, string>; evaluation: MasterclassProjectEvaluationResult | null; updatedAt: string }>;
  updatedAt: string;
}

function emptyState(): StoredMasterclassState {
  return {
    currentDay: 1,
    completedDays: [],
    completedStepsByDay: {},
    completedTaskDays: [],
    completedWorkflowStages: [],
    completedSetupSteps: [],
    quizResultsByDay: {},
    testingChecklist: {},
    projectSubmissions: {},
    updatedAt: new Date().toISOString(),
  };
}

function safeJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function resolveActor(req: Request, res: Response): Promise<{ actorKey: string; userId: string | null }> {
  const user = getAuthenticatedUserFromRequest(req);
  if (user) return { actorKey: `u:${user.id}`, userId: user.id };
  const sub = await getOrCreateSubscriberSession(req, res);
  return { actorKey: `s:${sub.record.subscriberId}`, userId: null };
}

function loadMasterclassState(actorKey: string): StoredMasterclassState {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM masterclass_progress WHERE actor_key = ?')
    .get(actorKey) as Record<string, unknown> | undefined;

  const base = emptyState();
  if (row) {
    base.currentDay = Number(row.current_day) || 1;
    base.completedDays = safeJson(row.completed_days_json, []);
    base.completedStepsByDay = safeJson(row.completed_steps_json, {});
    base.completedTaskDays = safeJson(row.completed_tasks_json, []);
    base.quizResultsByDay = safeJson(row.quiz_results_json, {});
    base.testingChecklist = safeJson(row.testing_checklist_json, {});
    const extra = safeJson<{ completedWorkflowStages?: string[]; completedSetupSteps?: number[] }>(
      row.client_feedback_json,
      {},
    );
    if (Array.isArray(extra.completedWorkflowStages)) {
      base.completedWorkflowStages = extra.completedWorkflowStages;
    }
    if (Array.isArray(extra.completedSetupSteps)) {
      base.completedSetupSteps = extra.completedSetupSteps;
    }
    base.updatedAt = String(row.updated_at || base.updatedAt);
  }

  // Load 3-project submissions stored in masterclass_final_projects
  const projRows = db
    .prepare('SELECT actor_key, payload_json, ai_evaluation_json, updated_at FROM masterclass_final_projects WHERE actor_key = ? OR actor_key LIKE ?')
    .all(actorKey, `${actorKey}::%`) as Array<{
      actor_key: string;
      payload_json: string;
      ai_evaluation_json: string | null;
      updated_at: string;
    }>;

  for (const pr of projRows) {
    if (pr.actor_key.includes('::')) {
      const pid = pr.actor_key.split('::')[1];
      base.projectSubmissions[pid] = {
        fields: safeJson<Record<string, string>>(pr.payload_json, {}),
        evaluation: safeJson<MasterclassProjectEvaluationResult | null>(pr.ai_evaluation_json, null),
        updatedAt: pr.updated_at,
      };
    }
  }

  return base;
}

function saveMasterclassState(actorKey: string, userId: string | null, state: StoredMasterclassState) {
  const db = getDb();
  const now = new Date().toISOString();
  state.updatedAt = now;
  const extraPayload = {
    completedWorkflowStages: state.completedWorkflowStages,
    completedSetupSteps: state.completedSetupSteps,
  };

  db.prepare(
    `INSERT INTO masterclass_progress (
      actor_key, user_id, current_day, completed_days_json, completed_steps_json,
      completed_tasks_json, quiz_results_json, testing_checklist_json, client_feedback_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(actor_key) DO UPDATE SET
      current_day = excluded.current_day,
      completed_days_json = excluded.completed_days_json,
      completed_steps_json = excluded.completed_steps_json,
      completed_tasks_json = excluded.completed_tasks_json,
      quiz_results_json = excluded.quiz_results_json,
      testing_checklist_json = excluded.testing_checklist_json,
      client_feedback_json = excluded.client_feedback_json,
      updated_at = excluded.updated_at`,
  ).run(
    actorKey,
    userId,
    state.currentDay,
    JSON.stringify(state.completedDays),
    JSON.stringify(state.completedStepsByDay),
    JSON.stringify(state.completedTaskDays),
    JSON.stringify(state.quizResultsByDay),
    JSON.stringify(state.testingChecklist),
    JSON.stringify(extraPayload),
    now,
  );
}

async function checkAccess(req: Request) {
  const user = getAuthenticatedUserFromRequest(req);
  const pro = await verifyProAccessForRequest(req);
  const ownerVerified = Boolean(user && isExclusiveOwnerAccount(user, getConfiguredOwnerEmail()));
  const roleRes = resolveMasterclassAccessRole({
    subscription: pro.allowed
      ? {
          plan: 'pro',
          status: 'active',
          currentPeriodEnd: new Date(Date.now() + 86400000).toISOString(),
          isLiveSubscription: true,
          mode: 'live',
        }
      : null,
    authUser: user,
    ownerEmailConfigured: getConfiguredOwnerEmail(),
    ownerTokenVerified: ownerVerified,
  });
  return { ...roleRes, user };
}

// PUBLIC overview + 18-stage 3D timeline titles (no protected lessons/prompts leaked)
masterclassRouter.get('/masterclass/overview', async (req: Request, res: Response) => {
  const access = await checkAccess(req);
  res.json({
    ok: true,
    overview: {
      ...PUBLIC_MASTERCLASS_OVERVIEW,
      accessGranted: access.allowed,
      accessRole: access.role,
      workflowPreview: MASTERCLASS_PUBLIC_WORKFLOW_PREVIEW,
      totalSetupSteps: MASTERCLASS_SETUP_STEPS.length,
      totalPrompts: MASTERCLASS_PROMPT_LIBRARY_14.length,
      totalProjects: MASTERCLASS_PRACTICAL_PROJECTS.length,
      honestyDisclaimer:
        'PRATIBHA provides step-by-step guidance, diagrams, prompts, and AI evaluation. It does NOT directly operate Google AI Studio, GitHub, or Render on your behalf.',
    },
  });
});

// PROTECTED full masterclass content (PRO / Owner only)
masterclassRouter.get('/masterclass/content', async (req: Request, res: Response) => {
  const access = await checkAccess(req);
  if (!access.allowed) {
    res.status(403).json({
      ok: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error: 'PRATIBHA PRO is required to access the full 15-Day AI Website Building Masterclass.',
    });
    return;
  }
  const { actorKey } = await resolveActor(req, res);
  const progress = loadMasterclassState(actorKey);

  res.json({
    ok: true,
    accessRole: access.role,
    days: MASTERCLASS_DAYS_SERVER.map(sanitizeDayLessonForClient),
    setupSteps: MASTERCLASS_SETUP_STEPS,
    workflowStages: MASTERCLASS_WORKFLOW_STAGES,
    prompts: MASTERCLASS_PROMPT_LIBRARY_14,
    projects: MASTERCLASS_PRACTICAL_PROJECTS,
    troubleshooting: MASTERCLASS_TROUBLESHOOTING_GUIDE,
    checklists: MASTERCLASS_DOWNLOADABLE_CHECKLISTS,
    progress,
  });
});

// Progress actions (PRO / Owner only)
masterclassRouter.post('/masterclass/progress', async (req: Request, res: Response) => {
  const access = await checkAccess(req);
  if (!access.allowed) {
    res.status(403).json({
      ok: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error: 'PRATIBHA PRO is required to save masterclass progress.',
    });
    return;
  }

  const { actorKey, userId } = await resolveActor(req, res);
  const state = loadMasterclassState(actorKey);
  const body = (req.body || {}) as Record<string, unknown>;
  const action = String(body.action || '');

  if (action === 'toggle_workflow_stage') {
    const id = String(body.stageId || '');
    if (id) {
      state.completedWorkflowStages = state.completedWorkflowStages.includes(id)
        ? state.completedWorkflowStages.filter((x) => x !== id)
        : [...state.completedWorkflowStages, id];
    }
  } else if (action === 'toggle_setup_step') {
    const num = Number(body.stepNumber);
    if (Number.isInteger(num) && num >= 1 && num <= 17) {
      state.completedSetupSteps = state.completedSetupSteps.includes(num)
        ? state.completedSetupSteps.filter((x) => x !== num)
        : [...state.completedSetupSteps, num].sort((a, b) => a - b);
    }
  } else if (action === 'toggle_day_step') {
    const day = Number(body.dayNumber);
    const stepId = String(body.stepId || '');
    if (Number.isInteger(day) && day >= 1 && day <= 15 && stepId) {
      const k = String(day);
      const list = state.completedStepsByDay[k] ?? [];
      state.completedStepsByDay[k] = list.includes(stepId)
        ? list.filter((x) => x !== stepId)
        : [...list, stepId];
      state.currentDay = day;
    }
  } else if (action === 'toggle_day_task') {
    const day = Number(body.dayNumber);
    if (Number.isInteger(day) && day >= 1 && day <= 15) {
      state.completedTaskDays = state.completedTaskDays.includes(day)
        ? state.completedTaskDays.filter((x) => x !== day)
        : [...state.completedTaskDays, day].sort((a, b) => a - b);
    }
  } else if (action === 'toggle_day_complete') {
    const day = Number(body.dayNumber);
    if (Number.isInteger(day) && day >= 1 && day <= 15) {
      state.completedDays = state.completedDays.includes(day)
        ? state.completedDays.filter((x) => x !== day)
        : [...state.completedDays, day].sort((a, b) => a - b);
    }
  } else if (action === 'toggle_checklist_item') {
    const key = String(body.key || '');
    if (key) {
      state.testingChecklist[key] = !state.testingChecklist[key];
    }
  } else {
    res.status(400).json({ ok: false, code: 'UNKNOWN_ACTION', error: 'Unsupported progress action.' });
    return;
  }

  saveMasterclassState(actorKey, userId, state);
  res.json({ ok: true, progress: state });
});

// Grade day quiz on server
masterclassRouter.post('/masterclass/quiz/:dayNumber', masterclassQuizLimiter, async (req: Request, res: Response) => {
  const access = await checkAccess(req);
  if (!access.allowed) {
    res.status(403).json({
      ok: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error: 'PRATIBHA PRO is required to submit masterclass quizzes.',
    });
    return;
  }

  const dayNumber = Number(req.params.dayNumber);
  const day = MASTERCLASS_DAYS_SERVER.find((d) => d.dayNumber === dayNumber);
  if (!day) {
    res.status(404).json({ ok: false, code: 'DAY_NOT_FOUND', error: 'Masterclass day not found.' });
    return;
  }
  const answers = (req.body?.answers || {}) as Record<string, number>;
  const result = gradeQuizSubmission({
    dayNumber,
    questions: day.quiz,
    answers,
  });

  const { actorKey, userId } = await resolveActor(req, res);
  const state = loadMasterclassState(actorKey);
  state.quizResultsByDay[String(dayNumber)] = result;
  saveMasterclassState(actorKey, userId, state);

  res.json({ ok: true, result, progress: state });
});

// Live Gemini AI Prompt Generator (Step 2 / Day 3)
masterclassRouter.post('/masterclass/prompt-generator', masterclassAiLimiter, async (req: Request, res: Response) => {
  const access = await checkAccess(req);
  if (!access.allowed) {
    res.status(403).json({
      ok: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error: 'PRATIBHA PRO is required to use the Masterclass Prompt Generator.',
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const websiteName = String(body.websiteName || '').trim();
  const purpose = String(body.purpose || '').trim();
  if (websiteName.length < 2 || purpose.length < 8) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_PROMPT_INPUT',
      error: 'Enter a website name and purpose (at least 8 characters).',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      ok: false,
      code: 'AI_UNAVAILABLE',
      error: 'AI Prompt Generator is not configured on the server (GEMINI_API_KEY missing).',
    });
    return;
  }

  try {
    const out = await runFastJsonInteraction<{ prompt: string; backendNotes: string[]; nextSteps: string[] }>({
      ai,
      systemInstruction:
        'You are a senior web architect writing beginner-friendly Google AI Studio Build Mode prompts. Never invent fake metrics/reviews or include hardcoded secrets/passwords. Return strictly JSON.',
      input: JSON.stringify({
        websiteName,
        purpose,
        targetAudience: String(body.targetAudience || 'Beginners and everyday visitors'),
        features: String(body.features || 'Clean navigation, responsive pages, validated inquiry form'),
        design: String(body.design || 'Modern clean aesthetic with strong contrast and clear typography'),
        specialRequirements: String(body.specialRequirements || 'Mobile friendly down to 375px'),
      }),
      schema: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          backendNotes: { type: 'array', items: { type: 'string' } },
          nextSteps: { type: 'array', items: { type: 'string' } },
        },
        required: ['prompt', 'backendNotes', 'nextSteps'],
      },
      validate: (raw) => {
        if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid JSON' };
        const o = raw as Record<string, unknown>;
        if (typeof o.prompt !== 'string' || o.prompt.trim().length < 40) {
          return { ok: false, error: 'Generated prompt was too short.' };
        }
        return {
          ok: true,
          value: {
            prompt: o.prompt.trim(),
            backendNotes: Array.isArray(o.backendNotes) ? o.backendNotes.map(String).slice(0, 5) : [],
            nextSteps: Array.isArray(o.nextSteps) ? o.nextSteps.map(String).slice(0, 4) : [],
          },
        };
      },
    });
    res.json({ ok: true, data: out });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ ok: false, code: 'INTERNAL_ERROR', error: 'Unable to generate prompt.' });
  }
});

// Real server-side AI Evaluator for the 3 Practical Projects
masterclassRouter.post('/masterclass/projects/:projectId/evaluate', masterclassAiLimiter, async (req: Request, res: Response) => {
  const access = await checkAccess(req);
  if (!access.allowed) {
    res.status(403).json({
      ok: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error: 'PRATIBHA PRO is required to evaluate masterclass projects.',
    });
    return;
  }

  const projectId = String(req.params.projectId || '').trim();
  const project = MASTERCLASS_PRACTICAL_PROJECTS.find((p) => p.id === projectId);
  if (!project) {
    res.status(404).json({ ok: false, code: 'PROJECT_NOT_FOUND', error: 'Practical project not found.' });
    return;
  }

  const rawFields = (req.body?.fields || {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  for (const f of project.fields) {
    fields[f.key] = String(rawFields[f.key] || '').trim().slice(0, 4000);
  }

  const fieldCheck = validateProjectSubmissionFields(fields, project.fields);
  if (!fieldCheck.ok) {
    res.status(400).json({ ok: false, code: 'INCOMPLETE_PROJECT', error: fieldCheck.error });
    return;
  }
  if (project.id === 'project-2-publish-dash') {
    const urlCheck = validateUrlForProject2(fields);
    if (!urlCheck.ok) {
      res.status(400).json({ ok: false, code: 'INVALID_URLS', error: urlCheck.error });
      return;
    }
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      ok: false,
      code: 'AI_UNAVAILABLE',
      error: 'AI Evaluator is not configured on the server (GEMINI_API_KEY missing).',
    });
    return;
  }

  try {
    const evalRaw = await runFastJsonInteraction<MasterclassProjectEvaluationResult>({
      ai,
      systemInstruction: `You are a strict but supportive senior web development instructor evaluating a student's real submitted project work for "${project.title}".
DO NOT award Ready if the answers are vague, copied placeholders, missing concrete testing details, missing security (.gitignore/.env) confirmation, or missing honest limitations.
Criteria: ${project.evaluationCriteria.join(' | ')}
Respond strictly with JSON.`,
      input: JSON.stringify({
        projectTitle: project.title,
        customerBrief: project.customerBrief ?? null,
        submittedWork: fields,
      }),
      schema: {
        type: 'object',
        properties: {
          verdict: { type: 'string', enum: ['Ready', 'Needs Improvement'] },
          score: { type: 'number' },
          summary: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          missingOrWeak: { type: 'array', items: { type: 'string' } },
          nextAction: { type: 'string' },
        },
        required: ['verdict', 'score', 'summary', 'strengths', 'missingOrWeak', 'nextAction'],
      },
      validate: (raw) => {
        const normalized = normalizeProjectEvaluation(projectId, raw);
        return { ok: true, value: normalized };
      },
    });

    const { actorKey, userId } = await resolveActor(req, res);
    const db = getDb();
    const now = new Date().toISOString();
    const storageKey = `${actorKey}::${projectId}`;
    db.prepare(
      `INSERT INTO masterclass_final_projects (actor_key, user_id, payload_json, ai_evaluation_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(actor_key) DO UPDATE SET
         payload_json = excluded.payload_json,
         ai_evaluation_json = excluded.ai_evaluation_json,
         updated_at = excluded.updated_at`,
    ).run(storageKey, userId, JSON.stringify(fields), JSON.stringify(evalRaw), now, now);

    res.json({
      ok: true,
      evaluation: evalRaw,
      progress: loadMasterclassState(actorKey),
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ ok: false, code: 'INTERNAL_ERROR', error: 'Unable to evaluate project.' });
  }
});
