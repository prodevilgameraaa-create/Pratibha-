import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  canAccessSkillRoadmapContent,
  checkSkillPathCompleteness,
  type SkillLibraryPath,
} from '../../src/lib/skillLibraryRules.ts';
import { MARKET_OPPORTUNITY_RADAR } from '../../src/data/skillLibrary/marketRadarData.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getOrCreateSubscriberSession, verifyProAccessForRequest } from '../services/subscriptionStore.ts';
import { isExclusiveOwnerAccount } from '../../src/lib/ownerModerationRules.ts';
import { getConfiguredOwnerEmail } from '../services/upiService.ts';
import {
  addCustomCategory,
  addSkillFeedback,
  computeSkillLibraryAudit,
  deleteCustomSkillAsOwner,
  getMergedSkillPathById,
  getOrInitProgressRecord,
  listAllCategories,
  listAllSkillFeedback,
  listMergedSkillPaths,
  saveProgressRecord,
  upsertSkillPathAsOwner,
  getProgressMapForActor,
} from '../services/skillLibraryService.ts';
import {
  discoverSkillsWithGemini,
  evaluateSkillEvidenceWithGemini,
} from '../services/skillDiscoveryGeminiService.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { AiServiceError } from '../services/geminiService.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const skillLibraryRouter = Router();

const skillActionLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

const skillFeedbackLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
});

const skillDiscoverLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
});

async function getActorKey(
  req: Request,
  res: Response,
): Promise<{ actorKey: string; displayName: string }> {
  const user = getAuthenticatedUserFromRequest(req);
  if (user) {
    return { actorKey: `u:${user.id}`, displayName: user.displayName || user.email };
  }
  const sub = await getOrCreateSubscriberSession(req, res);
  return { actorKey: `s:${sub.record.subscriberId}`, displayName: 'Learner' };
}

function isRequestOwner(req: Request): boolean {
  const user = getAuthenticatedUserFromRequest(req);
  return Boolean(user && isExclusiveOwnerAccount(user, getConfiguredOwnerEmail()));
}

function summarizeSkillCard(p: SkillLibraryPath) {
  return {
    id: p.id,
    number: p.number,
    title: p.title,
    category: p.category,
    modelType: p.modelType,
    modelBadgeLabel: p.modelBadgeLabel,
    accessLevel: p.accessLevel,
    difficulty: p.difficulty,
    durationDays: p.durationDays,
    addedAt: p.addedAt,
    isExistingCore: p.isExistingCore,
    coreMissionSkillId: p.coreMissionSkillId,
    status: p.status,
    trendingEvidenceNote: p.trendingEvidenceNote,
    projectOutcome: p.projectOutcome,
    intro: p.intro,
    tools: p.tools,
    lessonCount: p.lessons.length,
    missionCount: p.missions.length,
    quizCount: p.quiz.length,
    isComplete: checkSkillPathCompleteness(p).isComplete,
    safetyNotice: p.safetyNotice,
  };
}

// Public catalog metadata + caller's own progress (Pro roadmap content is NOT leaked here)
skillLibraryRouter.get('/skills', async (req: Request, res: Response) => {
  const { actorKey } = await getActorKey(req, res);
  const paths = listMergedSkillPaths(false);
  const categories = listAllCategories();
  const progress = getProgressMapForActor(actorKey);
  const audit = computeSkillLibraryAudit(paths);
  const proAccess = await verifyProAccessForRequest(req);

  res.json({
    ok: true,
    hasProAccess: proAccess.allowed || isRequestOwner(req),
    categories,
    audit,
    radar: MARKET_OPPORTUNITY_RADAR,
    skills: paths.map(summarizeSkillCard),
    progress,
  });
});

// Full skill roadmap — BACKEND-ENFORCED PRO GATE
skillLibraryRouter.get('/skills/:skillId', async (req: Request, res: Response) => {
  const skillId = String(req.params.skillId || '').trim();
  const skill = getMergedSkillPathById(skillId);
  if (!skill || skill.status !== 'published') {
    res.status(404).json({ ok: false, code: 'SKILL_NOT_FOUND', error: 'Skill path not found.' });
    return;
  }

  const proAccess = await verifyProAccessForRequest(req);
  const owner = isRequestOwner(req);
  if (
    !canAccessSkillRoadmapContent({
      accessLevel: skill.accessLevel,
      hasVerifiedPro: proAccess.allowed,
      isOwner: owner,
    })
  ) {
    res.status(403).json({
      ok: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error: `PRATIBHA PRO is required to unlock the full "${skill.title}" roadmap, lessons, mission instructions, quizzes, project assignments, and AI feedback.`,
      preview: summarizeSkillCard(skill),
    });
    return;
  }

  const { actorKey } = await getActorKey(req, res);
  const progress = getOrInitProgressRecord(actorKey, skillId);
  res.json({ ok: true, skill, progress });
});

// Progress actions (start, save, toggle lesson/mission, quiz, project evidence, prooffolio)
skillLibraryRouter.post('/skills/:skillId/action', skillActionLimiter, async (req: Request, res: Response) => {
  const skillId = String(req.params.skillId || '').trim();
  const skill = getMergedSkillPathById(skillId);
  if (!skill || skill.status !== 'published') {
    res.status(404).json({ ok: false, code: 'SKILL_NOT_FOUND', error: 'Skill path not found.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const action = String(body.action || '');

  // Free users may save a PRO skill for later, but cannot complete PRO lessons/missions/evidence
  if (action !== 'toggle_save') {
    const proAccess = await verifyProAccessForRequest(req);
    if (
      !canAccessSkillRoadmapContent({
        accessLevel: skill.accessLevel,
        hasVerifiedPro: proAccess.allowed,
        isOwner: isRequestOwner(req),
      })
    ) {
      res.status(403).json({
        ok: false,
        code: 'PRO_SUBSCRIPTION_REQUIRED',
        error: 'An active PRATIBHA PRO subscription is required for this skill path.',
      });
      return;
    }
  }

  const { actorKey } = await getActorKey(req, res);
  const rec = getOrInitProgressRecord(actorKey, skillId);

  if (action === 'start') {
    rec.isStarted = true;
  } else if (action === 'toggle_save') {
    rec.isSaved = !rec.isSaved;
  } else if (action === 'toggle_lesson') {
    const lessonId = String(body.lessonId || '');
    if (lessonId) {
      rec.isStarted = true;
      rec.completedLessons = rec.completedLessons.includes(lessonId)
        ? rec.completedLessons.filter((x) => x !== lessonId)
        : [...rec.completedLessons, lessonId];
    }
  } else if (action === 'toggle_mission') {
    const missionId = String(body.missionId || '');
    if (missionId) {
      rec.isStarted = true;
      rec.completedMissions = rec.completedMissions.includes(missionId)
        ? rec.completedMissions.filter((x) => x !== missionId)
        : [...rec.completedMissions, missionId];
    }
  } else if (action === 'save_quiz') {
    rec.isStarted = true;
    rec.quizScore = Math.max(0, Number(body.score) || 0);
    rec.quizTotal = Math.max(1, Number(body.total) || skill.quiz.length);
  } else if (action === 'submit_evidence') {
    const missionId = String(body.missionId || '');
    const summary = String(body.summary || '').trim();
    const link = typeof body.link === 'string' ? body.link.trim().slice(0, 300) : undefined;
    if (summary.length < 15) {
      res.status(400).json({
        ok: false,
        code: 'EVIDENCE_TOO_SHORT',
        error: 'Please describe what you built (at least 15 characters).',
      });
      return;
    }

    let aiFeedbackText = '';
    if (body.requestAiFeedback) {
      try {
        const mission = skill.missions.find((m) => m.id === missionId);
        const aiRes = await evaluateSkillEvidenceWithGemini({
          skillTitle: skill.title,
          missionTitle: mission?.title || skill.title,
          deliverable: mission?.deliverable || skill.projectOutcome,
          evidenceSummary: summary,
        });
        aiFeedbackText = [
          aiRes.feedback,
          aiRes.strengths.length ? `Strengths: ${aiRes.strengths.join(' | ')}` : '',
          `Next improvement: ${aiRes.nextImprovement}`,
        ]
          .filter(Boolean)
          .join('\n');
      } catch (err) {
        if (err instanceof AiServiceError) {
          aiFeedbackText = `AI feedback unavailable: ${err.message}`;
        }
      }
    }

    rec.isStarted = true;
    rec.evidence = [
      {
        id: `ev_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        missionId,
        summary: summary.slice(0, 2000),
        link,
        aiFeedback: aiFeedbackText || undefined,
        createdAt: new Date().toISOString(),
      },
      ...rec.evidence,
    ].slice(0, 15);
    if (missionId && !rec.completedMissions.includes(missionId)) {
      rec.completedMissions = [...rec.completedMissions, missionId];
    }
  } else if (action === 'mark_prooffolio') {
    rec.addedToProoffolio = true;
  } else {
    res.status(400).json({ ok: false, code: 'UNKNOWN_SKILL_ACTION', error: 'Unsupported action.' });
    return;
  }

  const saved = saveProgressRecord(actorKey, rec);
  res.json({ ok: true, progress: saved });
});

// Learner feedback for owner review
skillLibraryRouter.post('/skills/:skillId/feedback', skillFeedbackLimiter, async (req: Request, res: Response) => {
  const skillId = String(req.params.skillId || '').trim();
  const body = (req.body || {}) as Record<string, unknown>;
  const comment = String(body.comment || '').trim();
  if (comment.length < 5) {
    res.status(400).json({ ok: false, code: 'FEEDBACK_TOO_SHORT', error: 'Please enter a short comment (5+ chars).' });
    return;
  }
  const { actorKey, displayName } = await getActorKey(req, res);
  const record = addSkillFeedback({
    skillId,
    actorKey,
    learnerLabel: displayName,
    rating: Number(body.rating) || 5,
    comment,
  });
  res.json({ ok: true, feedback: record });
});

// SKILL DISCOVERY AI (Free, live Gemini)
skillLibraryRouter.post('/skills-ai/discover', skillDiscoverLimiter, async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const interests = String(body.interests || '').trim();
    if (interests.length < 3) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_DISCOVERY_INPUT',
        error: 'Please enter your interests to get personalized Skill Discovery recommendations.',
      });
      return;
    }
    const catalog = listMergedSkillPaths(false);
    const data = await discoverSkillsWithGemini({
      existingSkills: String(body.existingSkills || ''),
      interests,
      previousProjects: String(body.previousProjects || ''),
      learningLevel: String(body.learningLevel || 'Beginner'),
      availableTime: String(body.availableTime || '3-5 hours/week'),
      preferredBusinessModel: String(body.preferredBusinessModel || 'Open to all'),
      catalog,
    });
    res.json({ ok: true, data });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ ok: false, code: 'INTERNAL_ERROR', error: 'Unable to run Skill Discovery AI.' });
  }
});

// ==================== OWNER SKILL MANAGEMENT ====================
skillLibraryRouter.get('/owner/skills', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const paths = listMergedSkillPaths(true);
  res.json({
    ok: true,
    categories: listAllCategories(),
    audit: computeSkillLibraryAudit(paths),
    feedback: listAllSkillFeedback(60),
    skills: paths,
  });
});

skillLibraryRouter.post('/owner/skills', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const body = (req.body || {}) as Partial<SkillLibraryPath>;
  const title = String(body.title || '').trim();
  if (title.length < 3) {
    res.status(400).json({ ok: false, code: 'INVALID_TITLE', error: 'Skill title must be at least 3 characters.' });
    return;
  }
  const all = listMergedSkillPaths(true);
  const slug =
    body.id?.trim() ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);

  const skill: SkillLibraryPath = {
    id: slug,
    number: body.number || Math.max(90, ...all.map((s) => s.number)) + 1,
    title,
    category: body.category || 'digital-business',
    modelType: body.modelType || 'skill',
    modelBadgeLabel: body.modelBadgeLabel || 'Learning a Skill',
    accessLevel: body.accessLevel === 'pro' ? 'pro' : 'free',
    difficulty: body.difficulty || 'Beginner',
    durationDays: Math.max(3, Math.min(60, Number(body.durationDays) || 10)),
    addedAt: new Date().toISOString().slice(0, 10),
    status: body.status === 'published' ? 'published' : 'draft',
    projectOutcome: String(body.projectOutcome || '').trim(),
    intro: String(body.intro || '').trim(),
    whatItDoes: String(body.whatItDoes || '').trim(),
    whyNeeded: String(body.whyNeeded || '').trim(),
    tools: Array.isArray(body.tools) ? body.tools : [],
    lessons: Array.isArray(body.lessons) ? body.lessons : [],
    missions: Array.isArray(body.missions) ? body.missions : [],
    practiceExercises: Array.isArray(body.practiceExercises) ? body.practiceExercises : [],
    quiz: Array.isArray(body.quiz) ? body.quiz : [],
    commonMistakes: Array.isArray(body.commonMistakes) ? body.commonMistakes : [],
    projectAssignment: String(body.projectAssignment || '').trim(),
    finalPortfolioProject: String(body.finalPortfolioProject || '').trim(),
    assessmentRubric: Array.isArray(body.assessmentRubric) ? body.assessmentRubric : [],
    nextSteps: Array.isArray(body.nextSteps) ? body.nextSteps : [],
    safetyNotice: typeof body.safetyNotice === 'string' ? body.safetyNotice : undefined,
    isCustom: true,
  };

  const saved = upsertSkillPathAsOwner(skill);
  if (!saved.ok) {
    res.status(saved.status).json(saved);
    return;
  }
  res.status(201).json({ ok: true, skill: saved.skill });
});

skillLibraryRouter.patch('/owner/skills/:skillId', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const skillId = String(req.params.skillId || '').trim();
  const existing = getMergedSkillPathById(skillId);
  if (!existing) {
    res.status(404).json({ ok: false, code: 'SKILL_NOT_FOUND', error: 'Skill path not found.' });
    return;
  }
  const patch = (req.body || {}) as Partial<SkillLibraryPath>;
  const updated: SkillLibraryPath = {
    ...existing,
    ...patch,
    id: existing.id,
    isExistingCore: existing.isExistingCore,
    coreMissionSkillId: existing.coreMissionSkillId,
    accessLevel: patch.accessLevel === 'pro' ? 'pro' : patch.accessLevel === 'free' ? 'free' : existing.accessLevel,
    status:
      patch.status === 'published' || patch.status === 'unpublished' || patch.status === 'draft'
        ? patch.status
        : existing.status,
  };

  const saved = upsertSkillPathAsOwner(updated);
  if (!saved.ok) {
    res.status(saved.status).json(saved);
    return;
  }
  res.json({ ok: true, skill: saved.skill });
});

skillLibraryRouter.post('/owner/skills/categories', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const body = (req.body || {}) as Record<string, unknown>;
  const label = String(body.label || '').trim();
  if (label.length < 3) {
    res.status(400).json({ ok: false, code: 'INVALID_CATEGORY', error: 'Category label must be at least 3 characters.' });
    return;
  }
  const category = addCustomCategory({
    label,
    shortLabel: typeof body.shortLabel === 'string' ? body.shortLabel : undefined,
    description: typeof body.description === 'string' ? body.description : undefined,
    accent: typeof body.accent === 'string' ? body.accent : undefined,
  });
  res.status(201).json({ ok: true, category });
});

skillLibraryRouter.delete('/owner/skills/:skillId', async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  const skillId = String(req.params.skillId || '').trim();
  const result = deleteCustomSkillAsOwner(skillId);
  if (!result.ok) {
    res.status(result.status).json(result);
    return;
  }
  res.json({ ok: true });
});
