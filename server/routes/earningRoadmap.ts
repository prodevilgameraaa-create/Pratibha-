import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  ALL_BUILTIN_EARNING_ROADMAPS,
  getOrBuildEarningRoadmap,
  getPlatformsForRoadmap,
  VERIFIED_PLATFORMS,
} from '../../src/data/earningRoadmaps/index.ts';
import {
  computeEarningAchievements,
  computeOpportunityTotals,
  isValidStageNumber,
  resolveCurrentEarningStage,
  sanitizeOpportunityInput,
  type EarningDashboardMetrics,
  type EarningOpportunityRecord,
  type EarningRoadmapProgressRow,
  type EarningSimulationSubmission,
  type EarningStageNumber,
} from '../../src/lib/earningRoadmapRules.ts';
import { isExclusiveOwnerAccount } from '../../src/lib/ownerModerationRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getDb } from '../services/db.ts';
import {
  evaluateSimulationWithGemini,
  findOpportunitiesWithGemini,
  mentorEarningNextStepWithGemini,
} from '../services/earningRoadmapGeminiService.ts';
import { AiServiceError } from '../services/geminiService.ts';
import { getMergedSkillPathById } from '../services/skillLibraryService.ts';
import {
  getOrCreateSubscriberSession,
  verifyProAccessForRequest,
} from '../services/subscriptionStore.ts';
import { getConfiguredOwnerEmail } from '../services/upiService.ts';

export const earningRoadmapRouter = Router();

const roadmapMutationLimiter = createRateLimiter({ windowMs: 60 * 1000, maxRequests: 60 });
const roadmapAiLimiter = createRateLimiter({ windowMs: 60 * 1000, maxRequests: 15 });

async function getActor(req: Request, res: Response): Promise<{
  actorKey: string;
  userId: string | null;
  hasProAccess: boolean;
}> {
  const user = getAuthenticatedUserFromRequest(req);
  const isOwner = Boolean(user && isExclusiveOwnerAccount(user, getConfiguredOwnerEmail()));
  const proCheck = await verifyProAccessForRequest(req);
  if (user) {
    return {
      actorKey: `u:${user.id}`,
      userId: user.id,
      hasProAccess: Boolean(proCheck.allowed || isOwner),
    };
  }
  const sub = await getOrCreateSubscriberSession(req, res);
  return {
    actorKey: `s:${sub.record.subscriberId}`,
    userId: null,
    hasProAccess: Boolean(proCheck.allowed || isOwner),
  };
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapOpportunityRow(row: Record<string, unknown>): EarningOpportunityRecord {
  return {
    id: String(row.id),
    skillId: String(row.skill_id),
    skillTitle: String(row.skill_title),
    recordKind: (row.record_kind as EarningOpportunityRecord['recordKind']) || 'potential',
    customerName: String(row.customer_name),
    opportunityType: String(row.opportunity_type || 'Service'),
    channel: String(row.channel || 'Direct Outreach'),
    contactStatus: (row.contact_status as EarningOpportunityRecord['contactStatus']) || 'researched',
    proposalStatus: (row.proposal_status as EarningOpportunityRecord['proposalStatus']) || 'none',
    followUpDate: String(row.follow_up_date || ''),
    projectStatus: (row.project_status as EarningOpportunityRecord['projectStatus']) || 'not-started',
    agreedValueInr: Math.max(0, Number(row.agreed_value_inr) || 0),
    paymentStatus: (row.payment_status as EarningOpportunityRecord['paymentStatus']) || 'none',
    receivedAmountInr: Math.max(0, Number(row.received_amount_inr) || 0),
    notes: String(row.notes || ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapSimulationRow(row: Record<string, unknown>): EarningSimulationSubmission {
  const fb = safeParseJson<Record<string, unknown>>(String(row.ai_feedback_json || '{}'), {});
  return {
    id: String(row.id),
    skillId: String(row.skill_id),
    scenarioTitle: String(row.scenario_title),
    submissionText: String(row.submission_text),
    isPractice: true,
    aiVerdict: String(row.ai_verdict || 'Developing'),
    aiScore: Number(row.ai_score) || 0,
    strengths: Array.isArray(fb.strengths) ? fb.strengths.map(String) : [],
    improvements: Array.isArray(fb.improvements) ? fb.improvements.map(String) : [],
    revisedSnippetTip: String(fb.revisedSnippetTip || ''),
    summaryFeedback: String(fb.summaryFeedback || ''),
    createdAt: String(row.created_at),
  };
}

function getProgressRow(actorKey: string, skillId: string): EarningRoadmapProgressRow {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT skill_id, completed_stages_json, comms_practiced_count,
              opportunities_researched_count, proposals_prepared_count, updated_at
       FROM earning_roadmap_progress WHERE actor_key = ? AND skill_id = ?`,
    )
    .get(actorKey, skillId) as Record<string, unknown> | undefined;

  const simCountRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM earning_simulation_submissions WHERE actor_key = ? AND skill_id = ?`)
    .get(actorKey, skillId) as { cnt?: number } | undefined;

  if (!row) {
    return {
      skillId,
      completedStages: [],
      commsPracticedCount: 0,
      opportunitiesResearchedCount: 0,
      proposalsPreparedCount: 0,
      simulationsCompletedCount: Number(simCountRow?.cnt || 0),
      updatedAt: '',
    };
  }
  const stages = safeParseJson<number[]>(String(row.completed_stages_json || '[]'), []).filter(
    isValidStageNumber,
  );
  return {
    skillId: String(row.skill_id),
    completedStages: Array.from(new Set(stages)).sort((a, b) => a - b) as EarningStageNumber[],
    commsPracticedCount: Number(row.comms_practiced_count) || 0,
    opportunitiesResearchedCount: Number(row.opportunities_researched_count) || 0,
    proposalsPreparedCount: Number(row.proposals_prepared_count) || 0,
    simulationsCompletedCount: Number(simCountRow?.cnt || 0),
    updatedAt: String(row.updated_at || ''),
  };
}

function resolveSkillLearningContext(actorKey: string, userId: string | null, skillId: string) {
  const db = getDb();
  const sp = db
    .prepare(
      `SELECT completed_lessons_json, completed_missions_json, added_to_prooffolio
       FROM skill_path_progress WHERE actor_key = ? AND skill_id = ?`,
    )
    .get(actorKey, skillId) as Record<string, unknown> | undefined;

  const lessonsCompleted = sp
    ? safeParseJson<unknown[]>(String(sp.completed_lessons_json || '[]'), []).length
    : 0;
  const missionsCompleted = sp
    ? safeParseJson<unknown[]>(String(sp.completed_missions_json || '[]'), []).length
    : 0;

  let prooffolioProjects: Array<{ id: string; title: string; completionDate: string; summary: string }> = [];
  if (userId) {
    const rows = db
      .prepare(
        `SELECT id, title, completion_date, project_description
         FROM portfolio_entries WHERE user_id = ? AND skill_id = ? ORDER BY completion_date DESC LIMIT 12`,
      )
      .all(userId, skillId) as Array<Record<string, unknown>>;
    prooffolioProjects = rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      completionDate: String(r.completion_date),
      summary: String(r.project_description || ''),
    }));
  }

  return {
    lessonsCompleted,
    missionsCompleted,
    addedToProoffolio: Boolean(sp && Number(sp.added_to_prooffolio) === 1),
    prooffolioProjects,
  };
}

function computeGenuineDashboardMetrics(actorKey: string, userId: string | null): {
  metrics: EarningDashboardMetrics;
  opportunities: EarningOpportunityRecord[];
  activeRoadmaps: Array<{ skillId: string; skillTitle: string; completedCount: number; currentStage: number }>;
} {
  const db = getDb();

  const skillRows = db
    .prepare(`SELECT skill_id, is_started, completed_lessons_json FROM skill_path_progress WHERE actor_key = ?`)
    .all(actorKey) as Array<Record<string, unknown>>;

  let skillsStartedLearning = 0;
  let lessonsCompleted = 0;
  for (const r of skillRows) {
    const lessons = safeParseJson<unknown[]>(String(r.completed_lessons_json || '[]'), []);
    if (Number(r.is_started) === 1 || lessons.length > 0) skillsStartedLearning += 1;
    lessonsCompleted += lessons.length;
  }

  let portfolioCount = 0;
  if (userId) {
    const pRow = db
      .prepare(`SELECT COUNT(*) as cnt FROM portfolio_entries WHERE user_id = ?`)
      .get(userId) as { cnt?: number } | undefined;
    portfolioCount = Number(pRow?.cnt || 0);
  }
  const caseRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM prooffolio_case_studies WHERE actor_key = ?`)
    .get(actorKey) as { cnt?: number } | undefined;
  portfolioCount += Number(caseRow?.cnt || 0);

  const oppRows = db
    .prepare(`SELECT * FROM earning_opportunities WHERE actor_key = ? ORDER BY updated_at DESC`)
    .all(actorKey) as Array<Record<string, unknown>>;
  const opportunities = oppRows.map(mapOpportunityRow);
  const oppTotals = computeOpportunityTotals(opportunities);

  const progRows = db
    .prepare(
      `SELECT skill_id, completed_stages_json, comms_practiced_count,
              opportunities_researched_count, proposals_prepared_count
       FROM earning_roadmap_progress WHERE actor_key = ? ORDER BY updated_at DESC`,
    )
    .all(actorKey) as Array<Record<string, unknown>>;

  let commsCount = 0;
  let researchedExtra = 0;
  let proposalsExtra = 0;
  const activeRoadmaps: Array<{
    skillId: string;
    skillTitle: string;
    completedCount: number;
    currentStage: number;
  }> = [];

  for (const r of progRows) {
    const skillId = String(r.skill_id);
    const completed = safeParseJson<number[]>(String(r.completed_stages_json || '[]'), []).filter(
      isValidStageNumber,
    );
    commsCount += Number(r.comms_practiced_count) || 0;
    researchedExtra += Number(r.opportunities_researched_count) || 0;
    proposalsExtra += Number(r.proposals_prepared_count) || 0;
    const roadmap = getOrBuildEarningRoadmap(skillId);
    activeRoadmaps.push({
      skillId,
      skillTitle: roadmap.skillTitle,
      completedCount: completed.length,
      currentStage: resolveCurrentEarningStage(completed),
    });
  }

  const simRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM earning_simulation_submissions WHERE actor_key = ?`)
    .get(actorKey) as { cnt?: number } | undefined;

  const metrics: EarningDashboardMetrics = {
    skillsStartedLearning,
    lessonsCompleted,
    portfolioProjectsCompleted: portfolioCount,
    opportunitiesResearched: oppTotals.potentialCount + oppTotals.confirmedCount + researchedExtra,
    proposalsPrepared: oppTotals.proposalsPreparedCount + proposalsExtra,
    simulationsCompleted: Number(simRow?.cnt || 0),
    communicationPractices: commsCount,
    projectsDelivered: oppTotals.deliveredProjectsCount,
    verifiedPaymentsReceivedCount: oppTotals.receivedPaymentRecordsCount,
    verifiedPaymentsReceivedInr: oppTotals.receivedPaymentsInr,
    pendingPaymentsInr: oppTotals.pendingPaymentsInr,
    potentialPipelineInr: oppTotals.agreedPipelineInr,
    practiceEntriesCount: oppTotals.practiceCount,
  };

  return { metrics, opportunities, activeRoadmaps };
}

// ── Catalog summary across all 90 skills + verified platforms ──
earningRoadmapRouter.get('/earning-roadmaps', async (req: Request, res: Response) => {
  const { hasProAccess } = await getActor(req, res);
  res.json({
    ok: true,
    hasProAccess,
    totalBuiltinRoadmaps: ALL_BUILTIN_EARNING_ROADMAPS.length,
    verifiedPlatforms: Object.values(VERIFIED_PLATFORMS),
    roadmaps: ALL_BUILTIN_EARNING_ROADMAPS.map((r) => ({
      skillId: r.skillId,
      skillTitle: r.skillTitle,
      summary: r.summary,
      businessModels: r.businessModels,
      platformIds: r.platformIds,
      isFinanceEducationalOnly: Boolean(r.isFinanceEducationalOnly),
    })),
  });
});

// ── Genuine Progress Dashboard & Milestones ──
earningRoadmapRouter.get('/earning-roadmaps/dashboard', async (req: Request, res: Response) => {
  const { actorKey, userId, hasProAccess } = await getActor(req, res);
  const { metrics, opportunities, activeRoadmaps } = computeGenuineDashboardMetrics(actorKey, userId);
  const achievements = computeEarningAchievements(metrics);
  const totals = computeOpportunityTotals(opportunities);

  res.json({
    ok: true,
    hasProAccess,
    metrics,
    totals,
    achievements,
    activeRoadmaps,
    opportunities,
  });
});

// ── Stage 8 First Customer Tracker CRUD ──
earningRoadmapRouter.get('/earning-roadmaps/opportunities', async (req: Request, res: Response) => {
  const { actorKey } = await getActor(req, res);
  const skillIdFilter = String(req.query.skillId || '').trim();
  const db = getDb();
  const rows = skillIdFilter
    ? (db
        .prepare(
          `SELECT * FROM earning_opportunities WHERE actor_key = ? AND skill_id = ? ORDER BY updated_at DESC`,
        )
        .all(actorKey, skillIdFilter) as Array<Record<string, unknown>>)
    : (db
        .prepare(`SELECT * FROM earning_opportunities WHERE actor_key = ? ORDER BY updated_at DESC`)
        .all(actorKey) as Array<Record<string, unknown>>);

  const opportunities = rows.map(mapOpportunityRow);
  res.json({
    ok: true,
    opportunities,
    totals: computeOpportunityTotals(opportunities),
  });
});

earningRoadmapRouter.post(
  '/earning-roadmaps/opportunities',
  roadmapMutationLimiter,
  async (req: Request, res: Response) => {
    const { actorKey, userId } = await getActor(req, res);
    const parsed = sanitizeOpportunityInput((req.body || {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }

    const d = parsed.data;
    const id = `opp-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const db = getDb();
    db.prepare(
      `INSERT INTO earning_opportunities (
        id, actor_key, user_id, skill_id, skill_title, record_kind, customer_name,
        opportunity_type, channel, contact_status, proposal_status, follow_up_date,
        project_status, agreed_value_inr, payment_status, received_amount_inr,
        notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      actorKey,
      userId,
      d.skillId,
      d.skillTitle,
      d.recordKind,
      d.customerName,
      d.opportunityType,
      d.channel,
      d.contactStatus,
      d.proposalStatus,
      d.followUpDate,
      d.projectStatus,
      d.agreedValueInr,
      d.paymentStatus,
      d.receivedAmountInr,
      d.notes,
      now,
      now,
    );

    const created = db.prepare(`SELECT * FROM earning_opportunities WHERE id = ?`).get(id) as Record<
      string,
      unknown
    >;
    res.status(201).json({ ok: true, opportunity: mapOpportunityRow(created) });
  },
);

earningRoadmapRouter.patch(
  '/earning-roadmaps/opportunities/:id',
  roadmapMutationLimiter,
  async (req: Request, res: Response) => {
    const { actorKey } = await getActor(req, res);
    const id = String(req.params.id || '').trim();
    const db = getDb();
    const existing = db
      .prepare(`SELECT * FROM earning_opportunities WHERE id = ? AND actor_key = ?`)
      .get(id, actorKey) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Opportunity record not found.' });
      return;
    }

    const merged = {
      skillId: existing.skill_id,
      skillTitle: existing.skill_title,
      recordKind: req.body?.recordKind ?? existing.record_kind,
      customerName: req.body?.customerName ?? existing.customer_name,
      opportunityType: req.body?.opportunityType ?? existing.opportunity_type,
      channel: req.body?.channel ?? existing.channel,
      contactStatus: req.body?.contactStatus ?? existing.contact_status,
      proposalStatus: req.body?.proposalStatus ?? existing.proposal_status,
      followUpDate: req.body?.followUpDate ?? existing.follow_up_date,
      projectStatus: req.body?.projectStatus ?? existing.project_status,
      agreedValueInr: req.body?.agreedValueInr ?? existing.agreed_value_inr,
      paymentStatus: req.body?.paymentStatus ?? existing.payment_status,
      receivedAmountInr: req.body?.receivedAmountInr ?? existing.received_amount_inr,
      notes: req.body?.notes ?? existing.notes,
    };

    const parsed = sanitizeOpportunityInput(merged);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }
    const d = parsed.data;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE earning_opportunities SET
        record_kind = ?, customer_name = ?, opportunity_type = ?, channel = ?,
        contact_status = ?, proposal_status = ?, follow_up_date = ?, project_status = ?,
        agreed_value_inr = ?, payment_status = ?, received_amount_inr = ?, notes = ?, updated_at = ?
       WHERE id = ? AND actor_key = ?`,
    ).run(
      d.recordKind,
      d.customerName,
      d.opportunityType,
      d.channel,
      d.contactStatus,
      d.proposalStatus,
      d.followUpDate,
      d.projectStatus,
      d.agreedValueInr,
      d.paymentStatus,
      d.receivedAmountInr,
      d.notes,
      now,
      id,
      actorKey,
    );

    const updated = db.prepare(`SELECT * FROM earning_opportunities WHERE id = ?`).get(id) as Record<
      string,
      unknown
    >;
    res.json({ ok: true, opportunity: mapOpportunityRow(updated) });
  },
);

earningRoadmapRouter.delete(
  '/earning-roadmaps/opportunities/:id',
  roadmapMutationLimiter,
  async (req: Request, res: Response) => {
    const { actorKey } = await getActor(req, res);
    const id = String(req.params.id || '').trim();
    const db = getDb();
    const info = db
      .prepare(`DELETE FROM earning_opportunities WHERE id = ? AND actor_key = ?`)
      .run(id, actorKey);
    if (!info.changes) {
      res.status(404).json({ ok: false, error: 'Opportunity record not found.' });
      return;
    }
    res.json({ ok: true });
  },
);

// ── AI Opportunity Finder (Basic Free + Advanced PRO Depth) ──
earningRoadmapRouter.post(
  '/earning-roadmaps/ai/opportunity-finder',
  roadmapAiLimiter,
  async (req: Request, res: Response) => {
    const { hasProAccess } = await getActor(req, res);
    const skillId = String(req.body?.skillId || '').trim();
    if (!skillId) {
      res.status(400).json({ ok: false, error: 'Please choose a skill first.' });
      return;
    }
    const wantAdvanced = Boolean(req.body?.advanced);
    if (wantAdvanced && !hasProAccess) {
      res.status(403).json({
        ok: false,
        code: 'PRO_REQUIRED',
        error: 'Advanced AI customer research and niche positioning analysis is available on PRATIBHA PRO. Basic customer-finding guidance stays free for everyone.',
      });
      return;
    }

    const customSkill = getMergedSkillPathById(skillId);
    const roadmap = getOrBuildEarningRoadmap(
      skillId,
      req.body?.customTitle || customSkill
        ? {
            skillId,
            skillTitle: String(req.body?.customTitle || customSkill?.title || skillId),
            category: customSkill?.category,
            modelType: customSkill?.modelType,
            summary: customSkill?.intro,
            tools: customSkill?.tools,
          }
        : undefined,
    );
    const platforms = getPlatformsForRoadmap(roadmap);

    try {
      const result = await findOpportunitiesWithGemini({
        roadmap,
        platforms,
        targetRegion: String(req.body?.targetRegion || ''),
        learnerContext: String(req.body?.learnerContext || ''),
        isProAdvanced: Boolean(wantAdvanced && hasProAccess),
      });
      res.json({ ok: true, result });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.status).json({ ok: false, code: err.code, error: err.message });
        return;
      }
      res.status(500).json({ ok: false, error: 'Unable to run AI Opportunity Finder right now.' });
    }
  },
);

// ── AI Personal Earning Mentor (Reads real progress) ──
earningRoadmapRouter.post(
  '/earning-roadmaps/ai/mentor',
  roadmapAiLimiter,
  async (req: Request, res: Response) => {
    const { actorKey, userId, hasProAccess } = await getActor(req, res);
    const skillId = String(req.body?.skillId || '').trim();
    if (!skillId) {
      res.status(400).json({ ok: false, error: 'Please select a skill first.' });
      return;
    }

    const roadmap = getOrBuildEarningRoadmap(
      skillId,
      req.body?.customTitle
        ? { skillId, skillTitle: String(req.body.customTitle) }
        : undefined,
    );
    const progress = getProgressRow(actorKey, skillId);
    const learning = resolveSkillLearningContext(actorKey, userId, skillId);
    const db = getDb();
    const oppCountRow = db
      .prepare(`SELECT COUNT(*) as cnt FROM earning_opportunities WHERE actor_key = ? AND skill_id = ?`)
      .get(actorKey, skillId) as { cnt?: number } | undefined;

    try {
      const result = await mentorEarningNextStepWithGemini({
        skillTitle: roadmap.skillTitle,
        isFinanceEducationalOnly: Boolean(roadmap.isFinanceEducationalOnly),
        lessonsCompleted: learning.lessonsCompleted,
        missionsCompleted: learning.missionsCompleted,
        portfolioCount: learning.prooffolioProjects.length,
        completedStages: progress.completedStages,
        currentStage: resolveCurrentEarningStage(progress.completedStages),
        simulationsCount: progress.simulationsCompletedCount,
        opportunitiesCount: Number(oppCountRow?.cnt || 0),
        userQuestion: String(req.body?.question || ''),
        isProAdvanced: hasProAccess,
      });
      res.json({ ok: true, result, contextUsed: { ...learning, progress } });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.status).json({ ok: false, code: err.code, error: err.message });
        return;
      }
      res.status(500).json({ ok: false, error: 'Unable to reach AI Earning Mentor right now.' });
    }
  },
);

// ── Custom AI Skill Creator Roadmap Builder ──
earningRoadmapRouter.post(
  '/earning-roadmaps/custom/generate',
  roadmapMutationLimiter,
  async (req: Request, res: Response) => {
    const { hasProAccess } = await getActor(req, res);
    const skillTitle = String(req.body?.skillTitle || '').trim();
    if (!skillTitle) {
      res.status(400).json({ ok: false, error: 'Skill title is required.' });
      return;
    }
    const skillId =
      String(req.body?.skillId || '').trim() ||
      `custom-${skillTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 64)}`;
    const roadmap = getOrBuildEarningRoadmap(skillId, {
      skillId,
      skillTitle,
      category: req.body?.category ? String(req.body.category) : undefined,
      modelType: req.body?.modelType ? String(req.body.modelType) : undefined,
      summary: req.body?.summary ? String(req.body.summary) : undefined,
      deliverable: req.body?.deliverable ? String(req.body.deliverable) : undefined,
      tools: Array.isArray(req.body?.tools) ? req.body.tools.map(String) : undefined,
      whoNeedsIt: Array.isArray(req.body?.whoNeedsIt) ? req.body.whoNeedsIt.map(String) : undefined,
    });
    res.json({
      ok: true,
      hasProAccess,
      roadmap,
      platforms: getPlatformsForRoadmap(roadmap),
    });
  },
);

// ── Per-Skill Earning Roadmap (Basic educational info NOT locked behind PRO) ──
earningRoadmapRouter.get('/earning-roadmaps/:skillId', async (req: Request, res: Response) => {
  const { actorKey, userId, hasProAccess } = await getActor(req, res);
  const skillId = String(req.params.skillId || '').trim();
  const customSkill = getMergedSkillPathById(skillId);

  const roadmap = getOrBuildEarningRoadmap(
    skillId,
    customSkill
      ? {
          skillId: customSkill.id,
          skillTitle: customSkill.title,
          category: customSkill.category,
          modelType: customSkill.modelType,
          summary: customSkill.intro,
          deliverable: customSkill.projectOutcome,
          tools: customSkill.tools,
        }
      : undefined,
  );
  const platforms = getPlatformsForRoadmap(roadmap);
  const progress = getProgressRow(actorKey, skillId);
  const learning = resolveSkillLearningContext(actorKey, userId, skillId);

  const db = getDb();
  const simRows = db
    .prepare(
      `SELECT * FROM earning_simulation_submissions WHERE actor_key = ? AND skill_id = ? ORDER BY created_at DESC LIMIT 10`,
    )
    .all(actorKey, skillId) as Array<Record<string, unknown>>;
  const oppRows = db
    .prepare(
      `SELECT * FROM earning_opportunities WHERE actor_key = ? AND skill_id = ? ORDER BY updated_at DESC`,
    )
    .all(actorKey, skillId) as Array<Record<string, unknown>>;

  const opportunities = oppRows.map(mapOpportunityRow);

  res.json({
    ok: true,
    hasProAccess,
    roadmap,
    platforms,
    progress,
    currentStage: resolveCurrentEarningStage(progress.completedStages),
    learning,
    simulations: simRows.map(mapSimulationRow),
    opportunities,
    opportunityTotals: computeOpportunityTotals(opportunities),
  });
});

// ── Update roadmap stage completion & practice counters ──
earningRoadmapRouter.post(
  '/earning-roadmaps/:skillId/progress',
  roadmapMutationLimiter,
  async (req: Request, res: Response) => {
    const { actorKey } = await getActor(req, res);
    const skillId = String(req.params.skillId || '').trim();
    if (!skillId) {
      res.status(400).json({ ok: false, error: 'Missing skill ID.' });
      return;
    }

    const existing = getProgressRow(actorKey, skillId);
    const stagesSet = new Set<number>(existing.completedStages);

    if (isValidStageNumber(req.body?.toggleStage)) {
      const s = req.body.toggleStage;
      if (stagesSet.has(s)) stagesSet.delete(s);
      else stagesSet.add(s);
    }
    if (isValidStageNumber(req.body?.completeStage)) {
      stagesSet.add(req.body.completeStage);
    }

    const commsCount =
      existing.commsPracticedCount + (req.body?.incrementCommsPractice ? 1 : 0);
    const researchedCount =
      existing.opportunitiesResearchedCount + (req.body?.incrementResearched ? 1 : 0);
    const proposalsCount =
      existing.proposalsPreparedCount + (req.body?.incrementProposal ? 1 : 0);
    const completedStages = Array.from(stagesSet).sort((a, b) => a - b);
    const now = new Date().toISOString();

    getDb()
      .prepare(
        `INSERT INTO earning_roadmap_progress (
          actor_key, skill_id, completed_stages_json, comms_practiced_count,
          opportunities_researched_count, proposals_prepared_count, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(actor_key, skill_id) DO UPDATE SET
          completed_stages_json = excluded.completed_stages_json,
          comms_practiced_count = excluded.comms_practiced_count,
          opportunities_researched_count = excluded.opportunities_researched_count,
          proposals_prepared_count = excluded.proposals_prepared_count,
          updated_at = excluded.updated_at`,
      )
      .run(
        actorKey,
        skillId,
        JSON.stringify(completedStages),
        commsCount,
        researchedCount,
        proposalsCount,
        now,
      );

    res.json({
      ok: true,
      progress: getProgressRow(actorKey, skillId),
      currentStage: resolveCurrentEarningStage(completedStages),
    });
  },
);

// ── Stage 7 Practice Simulation Submission & Gemini Evaluation ──
earningRoadmapRouter.post(
  '/earning-roadmaps/:skillId/simulation',
  roadmapAiLimiter,
  async (req: Request, res: Response) => {
    const { actorKey, hasProAccess } = await getActor(req, res);
    const skillId = String(req.params.skillId || '').trim();
    const submissionText = String(req.body?.submissionText || '').trim();
    const includeProExtension = Boolean(req.body?.includeProExtension && hasProAccess);

    const roadmap = getOrBuildEarningRoadmap(
      skillId,
      req.body?.customTitle
        ? { skillId, skillTitle: String(req.body.customTitle) }
        : undefined,
    );

    try {
      const review = await evaluateSimulationWithGemini({
        roadmap,
        submissionText,
        includeProExtension,
      });

      const id = `sim-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      getDb()
        .prepare(
          `INSERT INTO earning_simulation_submissions (
            id, actor_key, skill_id, scenario_title, submission_text,
            is_practice, ai_verdict, ai_score, ai_feedback_json, created_at
          ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
        )
        .run(
          id,
          actorKey,
          skillId,
          roadmap.simulation.title,
          submissionText.slice(0, 10000),
          review.verdict,
          review.score,
          JSON.stringify(review),
          now,
        );

      const saved = getDb()
        .prepare(`SELECT * FROM earning_simulation_submissions WHERE id = ?`)
        .get(id) as Record<string, unknown>;

      res.status(201).json({
        ok: true,
        simulation: mapSimulationRow(saved),
      });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.status).json({ ok: false, code: err.code, error: err.message });
        return;
      }
      res.status(500).json({ ok: false, error: 'Unable to evaluate simulation right now.' });
    }
  },
);
