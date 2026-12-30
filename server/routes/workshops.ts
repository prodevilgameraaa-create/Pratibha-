import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { moderateWorkshopQuestion } from '../../src/lib/earningRules.ts';
import {
  mapAiClassificationToFinalStatus,
  sanitizePublicQuestionView,
  validateCaseStudyInput,
} from '../../src/lib/ownerModerationRules.ts';
import type {
  LiveSessionRecord,
  OwnerModeratedQuestion,
  ProoffolioCaseStudyRecord,
} from '../../src/types/pratibha.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getDb } from '../services/db.ts';
import { AiServiceError, mapGeminiError } from '../services/geminiService.ts';
import { broadcastLiveSessionEvent, registerLiveSseClient } from '../services/liveEventBus.ts';
import { getLiveKitConfig, issueLiveKitParticipantToken } from '../services/livekitService.ts';
import {
  listAnnouncementsFromDb,
  listCaseStudiesForOwnerFromDb,
  listLiveQuestionsForOwnerFromDb,
  listLiveSessionsFromDb,
} from '../services/ownerDashboardService.ts';
import {
  evaluateCaseStudyWithGemini,
  moderateLiveQuestionWithGemini,
} from '../services/ownerLiveModerationGeminiService.ts';

export const workshopsRouter = Router();

const workshopRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
});

const questionSubmitLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 8,
});

function resolveActorKey(req: Request): string {
  const authUser = getAuthenticatedUserFromRequest(req);
  if (authUser?.id) return `u:${authUser.id}`;
  const headerSub =
    typeof req.headers['x-subscriber-id'] === 'string' ? req.headers['x-subscriber-id'].trim() : '';
  if (headerSub && /^sub_[a-zA-Z0-9_-]{6,64}$/.test(headerSub)) {
    return `s:${headerSub}`;
  }
  const ipHash = crypto.createHash('sha256').update(req.ip || 'local').digest('hex').slice(0, 12);
  return `g:${ipHash}`;
}

function getParticipantModerationState(sessionId: string, actorKey: string): {
  mutedUntil: string | null;
  removedAt: string | null;
  mutedReason: string | null;
} {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT muted_until, removed_at, muted_reason FROM live_session_participants WHERE session_id = ? AND actor_key = ? LIMIT 1',
    )
    .get(sessionId, actorKey) as
    | { muted_until: string | null; removed_at: string | null; muted_reason: string | null }
    | undefined;
  if (!row) {
    return { mutedUntil: null, removedAt: null, mutedReason: null };
  }
  const activeMute =
    row.muted_until && Date.parse(row.muted_until) > Date.now() ? row.muted_until : null;
  return {
    mutedUntil: activeMute,
    removedAt: row.removed_at,
    mutedReason: row.muted_reason,
  };
}

function getVisibleSessions(): LiveSessionRecord[] {
  return listLiveSessionsFromDb().filter((s) => s.status !== 'draft');
}

function sessionExistsAndPublic(sessionId: string): LiveSessionRecord | null {
  return getVisibleSessions().find((s) => s.id === sessionId) ?? null;
}

function sanitizeQuestionsForViewer(
  questions: OwnerModeratedQuestion[],
  actorKey: string,
): ReturnType<typeof sanitizePublicQuestionView>[] {
  const db = getDb();
  const upvoteRows = db
    .prepare('SELECT question_id FROM question_upvotes WHERE actor_key = ?')
    .all(actorKey) as Array<{ question_id: string }>;
  const upvotedSet = new Set(upvoteRows.map((r) => r.question_id));

  return questions
    .filter((q) => q.finalStatus !== 'removed')
    .map((q) => sanitizePublicQuestionView(q, actorKey, upvotedSet.has(q.id)))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

function getVisibleCaseStudiesForActor(actorKey: string): ProoffolioCaseStudyRecord[] {
  const db = getDb();
  const all = listCaseStudiesForOwnerFromDb();
  const ownershipRows = db
    .prepare('SELECT id, actor_key FROM prooffolio_case_studies')
    .all() as Array<{ id: string; actor_key: string }>;
  const ownerActorMap = new Map(ownershipRows.map((r) => [r.id, r.actor_key]));

  return all
    .filter((cs) => {
      const isMine = ownerActorMap.get(cs.id) === actorKey;
      const isPublicApproved = cs.ownerStatus === 'approved_public' && cs.creatorPublicPermission;
      return isMine || isPublicApproved;
    })
    .map((cs) => ({
      ...cs,
      isMine: ownerActorMap.get(cs.id) === actorKey,
    }));
}

workshopsRouter.get('/workshops', (req: Request, res: Response) => {
  const db = getDb();
  const actorKey = resolveActorKey(req);
  const sessions = getVisibleSessions();
  const livekit = getLiveKitConfig();

  const partRows = db
    .prepare(
      'SELECT session_id, opt_in_reminder, registered_at, muted_until, removed_at, muted_reason FROM live_session_participants WHERE actor_key = ?',
    )
    .all(actorKey) as Array<{
    session_id: string;
    opt_in_reminder: number;
    registered_at: string;
    muted_until: string | null;
    removed_at: string | null;
    muted_reason: string | null;
  }>;

  const visibleIds = new Set(sessions.map((s) => s.id));
  const announcements = listAnnouncementsFromDb().filter((a) => visibleIds.has(a.sessionId));
  const rawQuestions = listLiveQuestionsForOwnerFromDb().filter((q) => visibleIds.has(q.sessionId));
  const questions = sanitizeQuestionsForViewer(rawQuestions, actorKey);
  const caseStudies = getVisibleCaseStudiesForActor(actorKey);

  const fRows = db
    .prepare(
      'SELECT id, session_id, clarity_rating, comment, created_at FROM workshop_feedback WHERE actor_key = ? ORDER BY created_at DESC LIMIT 30',
    )
    .all(actorKey) as Array<{
    id: string;
    session_id: string;
    clarity_rating: number;
    comment: string;
    created_at: string;
  }>;

  res.json({
    ok: true,
    livekitConfigured: livekit.configured,
    sessions,
    announcements,
    registrations: partRows.map((r) => ({
      sessionId: r.session_id,
      optInReminder: r.opt_in_reminder === 1,
      registeredAt: r.registered_at,
      mutedUntil: r.muted_until && Date.parse(r.muted_until) > Date.now() ? r.muted_until : null,
      removedAt: r.removed_at,
      mutedReason: r.muted_reason,
    })),
    questions,
    caseStudies,
    feedback: fRows.map((f) => ({
      id: f.id,
      sessionId: f.session_id,
      clarityRating: f.clarity_rating,
      comment: f.comment,
      createdAt: f.created_at,
    })),
  });
});

workshopsRouter.get('/workshops/stream', (req: Request, res: Response) => {
  const sessionId =
    typeof req.query.sessionId === 'string' && req.query.sessionId.trim()
      ? req.query.sessionId.trim()
      : null;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, sessionId })}\n\n`);
  const unregister = registerLiveSseClient(res, sessionId);
  const keepAlive = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      clearInterval(keepAlive);
      unregister();
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unregister();
  });
});

workshopsRouter.post('/workshops/register', workshopRateLimiter, (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const sess = sessionExistsAndPublic(sessionId);
  if (!sess) {
    res.status(400).json({ ok: false, error: 'Unknown PRATIBHA LIVE workshop session.' });
    return;
  }

  const optInReminder = body.optInReminder === true;
  const actorKey = resolveActorKey(req);
  const authUser = getAuthenticatedUserFromRequest(req);
  const rawName =
    typeof body.displayName === 'string' && body.displayName.trim()
      ? body.displayName.trim().slice(0, 40)
      : authUser?.displayName || 'Learner';
  const displayName = rawName.replace(/[^\w\s-]/g, '').trim() || 'Learner';
  const now = new Date().toISOString();
  const db = getDb();

  db.prepare(`
    INSERT INTO live_session_participants (
      id, session_id, actor_key, display_name, opt_in_reminder, registered_at, last_seen_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id, actor_key) DO UPDATE SET
      display_name = excluded.display_name,
      opt_in_reminder = excluded.opt_in_reminder,
      last_seen_at = excluded.last_seen_at
  `).run(`part_${crypto.randomBytes(6).toString('hex')}`, sessionId, actorKey, displayName, optInReminder ? 1 : 0, now, now);

  db.prepare(`
    INSERT INTO workshop_registrations (id, session_id, actor_key, opt_in_reminder, registered_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(session_id, actor_key) DO UPDATE SET
      opt_in_reminder = excluded.opt_in_reminder,
      registered_at = excluded.registered_at
  `).run(`reg_${crypto.randomBytes(6).toString('hex')}`, sessionId, actorKey, optInReminder ? 1 : 0, now);

  res.json({
    ok: true,
    registration: { sessionId, optInReminder, registeredAt: now },
  });
});

workshopsRouter.post('/workshops/live-token', workshopRateLimiter, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const sess = sessionExistsAndPublic(sessionId);
  if (!sess) {
    res.status(404).json({ ok: false, error: 'Live session not found.' });
    return;
  }
  if (sess.status !== 'live' && sess.status !== 'paused') {
    res.status(400).json({ ok: false, error: 'This session is not currently live.' });
    return;
  }

  const actorKey = resolveActorKey(req);
  const modState = getParticipantModerationState(sessionId, actorKey);
  if (modState.removedAt) {
    res.status(403).json({
      ok: false,
      code: 'PARTICIPANT_REMOVED',
      error: 'You have been removed from this live session by the host.',
    });
    return;
  }

  const authUser = getAuthenticatedUserFromRequest(req);
  const displayName =
    (typeof body.displayName === 'string' && body.displayName.trim().slice(0, 32)) ||
    authUser?.displayName ||
    'PRATIBHA Learner';

  const tokenRes = await issueLiveKitParticipantToken({
    roomName: sess.livekitRoomName,
    participantIdentity: actorKey,
    participantName: displayName,
  });

  if (!tokenRes.ok) {
    const fail = tokenRes as { ok: false; code: string; error: string; setupRequired: true };
    res.status(503).json({
      ok: false,
      code: fail.code,
      error: fail.error,
      setupRequired: true,
    });
    return;
  }

  res.json(tokenRes);
});

workshopsRouter.post('/workshops/questions', questionSubmitLimiter, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const sess = sessionExistsAndPublic(sessionId);
  if (!sess) {
    res.status(400).json({ ok: false, error: 'Unknown PRATIBHA LIVE workshop session.' });
    return;
  }

  const actorKey = resolveActorKey(req);
  const modState = getParticipantModerationState(sessionId, actorKey);
  if (modState.removedAt) {
    res.status(403).json({
      ok: false,
      code: 'PARTICIPANT_REMOVED',
      error: 'You cannot submit questions because the host removed you from this session.',
    });
    return;
  }
  if (modState.mutedUntil) {
    res.status(403).json({
      ok: false,
      code: 'PARTICIPANT_MUTED',
      error: `You are temporarily muted until ${new Date(modState.mutedUntil).toLocaleTimeString('en-IN')}.`,
    });
    return;
  }

  const piiCheck = moderateWorkshopQuestion(body.questionText);
  if (!piiCheck.ok) {
    res.status(400).json({ ok: false, code: 'MODERATION_BLOCKED', error: (piiCheck as { ok: false; error: string }).error });
    return;
  }

  const parentQuestionId =
    typeof body.parentQuestionId === 'string' && body.parentQuestionId.trim()
      ? body.parentQuestionId.trim().slice(0, 64)
      : null;

  const db = getDb();
  // Prevent spammy rapid identical submissions from the same participant
  const recentDup = db
    .prepare(
      `SELECT id FROM live_questions WHERE session_id = ? AND actor_key = ? AND LOWER(question_text) = LOWER(?) AND created_at >= ? LIMIT 1`,
    )
    .get(sessionId, actorKey, piiCheck.sanitized, new Date(Date.now() - 3 * 60 * 1000).toISOString()) as
    | { id?: string }
    | undefined;
  if (recentDup?.id) {
    res.status(429).json({
      ok: false,
      code: 'DUPLICATE_SUBMISSION',
      error: 'You already submitted that question recently. Please wait or edit your previous submission.',
    });
    return;
  }

  const recentRows = db
    .prepare('SELECT question_text FROM live_questions WHERE session_id = ? ORDER BY created_at DESC LIMIT 8')
    .all(sessionId) as Array<{ question_text: string }>;

  let aiMod;
  try {
    aiMod = await moderateLiveQuestionWithGemini({
      sessionTitle: sess.title,
      sessionTopic: sess.topic,
      sessionCategory: sess.category,
      rulesText: sess.rulesText,
      questionText: piiCheck.sanitized,
      recentSessionQuestions: recentRows.map((r) => r.question_text),
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({
      ok: false,
      code: mapped.code,
      error: mapped.message,
    });
    return;
  }

  const authUser = getAuthenticatedUserFromRequest(req);
  const rawLabel =
    typeof body.authorLabel === 'string' && body.authorLabel.trim()
      ? body.authorLabel.trim().slice(0, 28)
      : authUser?.displayName?.slice(0, 28) || 'Learner';
  const authorLabel = rawLabel.replace(/[^\w\s-]/g, '').trim() || 'Learner';

  const id = `wq_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();
  const finalStatus = mapAiClassificationToFinalStatus(aiMod.classification);

  // Upsert participant row so owner sees active submitters in Live Control Center
  db.prepare(`
    INSERT INTO live_session_participants (
      id, session_id, actor_key, display_name, opt_in_reminder, registered_at, last_seen_at
    ) VALUES (?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(session_id, actor_key) DO UPDATE SET
      display_name = excluded.display_name,
      last_seen_at = excluded.last_seen_at
  `).run(`part_${crypto.randomBytes(6).toString('hex')}`, sessionId, actorKey, authorLabel, now, now);

  db.prepare(`
    INSERT INTO live_questions (
      id, session_id, parent_question_id, actor_key, author_label, question_text,
      ai_classification, ai_relevance_score, ai_reason_category, ai_private_notes,
      user_explanation, final_status, owner_override, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    id,
    sessionId,
    parentQuestionId,
    actorKey,
    authorLabel,
    piiCheck.sanitized,
    aiMod.classification,
    aiMod.relevanceScore,
    aiMod.reasonCategory,
    aiMod.privateReasoning,
    aiMod.politeExplanation || null,
    finalStatus,
    now,
    now,
  );

  db.prepare(`
    INSERT INTO moderation_history (
      id, question_id, session_id, actor_role, action, previous_status, new_status, note, created_at
    ) VALUES (?, ?, ?, 'ai', ?, 'new', ?, ?, ?)
  `).run(
    `mh_${crypto.randomBytes(6).toString('hex')}`,
    id,
    sessionId,
    aiMod.classification,
    finalStatus,
    `${aiMod.reasonCategory} (${aiMod.relevanceScore}%)`,
    now,
  );

  if (finalStatus === 'approved') {
    broadcastLiveSessionEvent('question_updated', sessionId);
  }

  res.json({
    ok: true,
    question: {
      id,
      sessionId,
      parentQuestionId,
      authorLabel,
      questionText: piiCheck.sanitized,
      status: finalStatus,
      isPinned: false,
      isAnswered: false,
      hostAnswerText: null,
      upvotesCount: 0,
      hasUpvoted: false,
      isMine: true,
      userExplanation: finalStatus === 'approved' ? null : aiMod.politeExplanation || null,
      createdAt: now,
      updatedAt: now,
    },
  });
});

workshopsRouter.patch('/workshops/questions/:questionId', questionSubmitLimiter, async (req: Request, res: Response) => {
  const questionId = typeof req.params.questionId === 'string' ? req.params.questionId.trim() : '';
  const body = (req.body ?? {}) as Record<string, unknown>;
  const actorKey = resolveActorKey(req);

  const db = getDb();
  const existing = db
    .prepare('SELECT id, session_id, actor_key, final_status FROM live_questions WHERE id = ? LIMIT 1')
    .get(questionId) as
    | { id: string; session_id: string; actor_key: string; final_status: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, error: 'Question not found.' });
    return;
  }
  if (existing.actor_key !== actorKey) {
    res.status(403).json({ ok: false, error: 'You can only edit your own submitted questions.' });
    return;
  }

  const sess = sessionExistsAndPublic(existing.session_id);
  if (!sess) {
    res.status(404).json({ ok: false, error: 'Session not found.' });
    return;
  }

  const piiCheck = moderateWorkshopQuestion(body.questionText);
  if (!piiCheck.ok) {
    res.status(400).json({ ok: false, code: 'MODERATION_BLOCKED', error: (piiCheck as { ok: false; error: string }).error });
    return;
  }

  let aiMod;
  try {
    aiMod = await moderateLiveQuestionWithGemini({
      sessionTitle: sess.title,
      sessionTopic: sess.topic,
      sessionCategory: sess.category,
      rulesText: sess.rulesText,
      questionText: piiCheck.sanitized,
      recentSessionQuestions: [],
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ ok: false, code: mapped.code, error: mapped.message });
    return;
  }

  const now = new Date().toISOString();
  const finalStatus = mapAiClassificationToFinalStatus(aiMod.classification);

  db.prepare(`
    UPDATE live_questions
    SET question_text = ?, ai_classification = ?, ai_relevance_score = ?,
        ai_reason_category = ?, ai_private_notes = ?, user_explanation = ?,
        final_status = ?, owner_override = 0, updated_at = ?
    WHERE id = ?
  `).run(
    piiCheck.sanitized,
    aiMod.classification,
    aiMod.relevanceScore,
    aiMod.reasonCategory,
    aiMod.privateReasoning,
    aiMod.politeExplanation || null,
    finalStatus,
    now,
    questionId,
  );

  db.prepare(`
    INSERT INTO moderation_history (
      id, question_id, session_id, actor_role, action, previous_status, new_status, note, created_at
    ) VALUES (?, ?, ?, 'ai', 'RESUBMIT', ?, ?, ?, ?)
  `).run(
    `mh_${crypto.randomBytes(6).toString('hex')}`,
    questionId,
    existing.session_id,
    existing.final_status,
    finalStatus,
    `Edited & re-checked: ${aiMod.reasonCategory}`,
    now,
  );

  if (finalStatus === 'approved') {
    broadcastLiveSessionEvent('question_updated', existing.session_id);
  }

  res.json({
    ok: true,
    status: finalStatus,
    questionText: piiCheck.sanitized,
    userExplanation: finalStatus === 'approved' ? null : aiMod.politeExplanation || null,
  });
});

workshopsRouter.post('/workshops/questions/:questionId/upvote', workshopRateLimiter, (req: Request, res: Response) => {
  const questionId = typeof req.params.questionId === 'string' ? req.params.questionId.trim() : '';
  const actorKey = resolveActorKey(req);
  const db = getDb();

  const existingQ = db
    .prepare('SELECT id, session_id, final_status FROM live_questions WHERE id = ? LIMIT 1')
    .get(questionId) as { id: string; session_id: string; final_status: string } | undefined;

  if (!existingQ || existingQ.final_status !== 'approved') {
    res.status(404).json({ ok: false, error: 'Approved question not found.' });
    return;
  }

  const already = db
    .prepare('SELECT 1 FROM question_upvotes WHERE question_id = ? AND actor_key = ? LIMIT 1')
    .get(questionId, actorKey);

  let hasUpvoted = false;
  if (already) {
    db.prepare('DELETE FROM question_upvotes WHERE question_id = ? AND actor_key = ?').run(questionId, actorKey);
    hasUpvoted = false;
  } else {
    db.prepare('INSERT INTO question_upvotes (question_id, actor_key, created_at) VALUES (?, ?, ?)').run(
      questionId,
      actorKey,
      new Date().toISOString(),
    );
    hasUpvoted = true;
  }

  const cntRow = db
    .prepare('SELECT COUNT(*) as cnt FROM question_upvotes WHERE question_id = ?')
    .get(questionId) as { cnt?: number };
  const upvotesCount = Number(cntRow?.cnt ?? 0);

  db.prepare('UPDATE live_questions SET upvotes_count = ? WHERE id = ?').run(upvotesCount, questionId);
  broadcastLiveSessionEvent('question_updated', existingQ.session_id);

  res.json({ ok: true, questionId, upvotesCount, hasUpvoted });
});

workshopsRouter.post('/workshops/questions/:questionId/report', workshopRateLimiter, (req: Request, res: Response) => {
  const questionId = typeof req.params.questionId === 'string' ? req.params.questionId.trim() : '';
  const body = (req.body ?? {}) as Record<string, unknown>;
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : 'Inappropriate or off-topic content';
  const actorKey = resolveActorKey(req);
  const db = getDb();

  const existingQ = db
    .prepare('SELECT id, session_id FROM live_questions WHERE id = ? LIMIT 1')
    .get(questionId) as { id: string; session_id: string } | undefined;

  if (!existingQ) {
    res.status(404).json({ ok: false, error: 'Question not found.' });
    return;
  }

  db.prepare(`
    INSERT OR IGNORE INTO question_reports (id, question_id, session_id, actor_key, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(`rep_${crypto.randomBytes(6).toString('hex')}`, questionId, existingQ.session_id, actorKey, reason, new Date().toISOString());

  const cntRow = db
    .prepare('SELECT COUNT(*) as cnt FROM question_reports WHERE question_id = ?')
    .get(questionId) as { cnt?: number };
  const reportCount = Number(cntRow?.cnt ?? 0);

  db.prepare('UPDATE live_questions SET report_count = ? WHERE id = ?').run(reportCount, questionId);
  res.json({ ok: true, reportCount });
});

workshopsRouter.post('/workshops/case-studies', questionSubmitLimiter, async (req: Request, res: Response) => {
  const validated = validateCaseStudyInput(req.body);
  if (!validated.ok) {
    res.status(400).json({ ok: false, error: (validated as { ok: false; error: string }).error });
    return;
  }

  const v = validated.value;
  const authUser = getAuthenticatedUserFromRequest(req);
  const actorKey = resolveActorKey(req);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const creatorLabel =
    (typeof body.creatorLabel === 'string' && body.creatorLabel.trim().slice(0, 40)) ||
    authUser?.displayName ||
    'PRATIBHA Creator';

  const db = getDb();
  let actualMissionSubmissionText: string | null = null;
  if (authUser?.id) {
    const subRow = db
      .prepare('SELECT content FROM submissions WHERE user_id = ? AND mission_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(authUser.id, v.missionId) as { content?: string } | undefined;
    actualMissionSubmissionText = subRow?.content ?? null;
  }

  let aiEval;
  try {
    aiEval = await evaluateCaseStudyWithGemini({
      ...v,
      actualMissionSubmissionText,
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ ok: false, code: mapped.code, error: mapped.message });
    return;
  }

  const id = `cs_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();

  // Case studies remain STRICTLY private by default until reviewed & approved by owner (with creator permission)
  db.prepare(`
    INSERT INTO prooffolio_case_studies (
      id, user_id, actor_key, creator_label, session_id, mission_id, mission_title,
      project_title, wanted_to_build, skills_used_json, problems_faced, how_solved,
      actually_created, what_learned, improve_next, supporting_evidence,
      creator_public_permission, ai_completeness_status, ai_feedback_summary,
      ai_supported_by_project, owner_status, owner_review_note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'private', NULL, ?, ?)
  `).run(
    id,
    authUser?.id ?? null,
    actorKey,
    creatorLabel,
    v.sessionId,
    v.missionId,
    v.missionTitle,
    v.projectTitle,
    v.wantedToBuild,
    JSON.stringify(v.skillsUsed),
    v.problemsFaced,
    v.howSolved,
    v.actuallyCreated,
    v.whatLearned,
    v.improveNext,
    v.supportingEvidence,
    v.creatorPublicPermission ? 1 : 0,
    aiEval.completenessStatus,
    aiEval.feedbackSummary,
    aiEval.supportedByProject ? 1 : 0,
    now,
    now,
  );

  const created: ProoffolioCaseStudyRecord = {
    id,
    sessionId: v.sessionId,
    missionId: v.missionId,
    missionTitle: v.missionTitle,
    creatorLabel,
    projectTitle: v.projectTitle,
    wantedToBuild: v.wantedToBuild,
    skillsUsed: v.skillsUsed,
    problemsFaced: v.problemsFaced,
    howSolved: v.howSolved,
    actuallyCreated: v.actuallyCreated,
    whatLearned: v.whatLearned,
    improveNext: v.improveNext,
    supportingEvidence: v.supportingEvidence,
    creatorPublicPermission: v.creatorPublicPermission,
    aiCompletenessStatus: aiEval.completenessStatus,
    aiFeedbackSummary: aiEval.feedbackSummary,
    aiSupportedByProject: aiEval.supportedByProject,
    ownerStatus: 'private',
    ownerReviewNote: null,
    isMine: true,
    createdAt: now,
    updatedAt: now,
  };

  res.status(201).json({ ok: true, caseStudy: created });
});

workshopsRouter.post('/workshops/feedback', workshopRateLimiter, (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionExistsAndPublic(sessionId)) {
    res.status(400).json({ ok: false, error: 'Unknown PRATIBHA LIVE workshop session.' });
    return;
  }
  const rating = Number(body.clarityRating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ ok: false, error: 'Clarity rating must be between 1 and 5.' });
    return;
  }
  const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 400) : '';
  if (comment.length < 4) {
    res.status(400).json({ ok: false, error: 'Please share a brief feedback note (4+ characters).' });
    return;
  }

  const actorKey = resolveActorKey(req);
  const id = `wf_${crypto.randomBytes(8).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const db = getDb();

  db.prepare(`
    INSERT INTO workshop_feedback (id, session_id, actor_key, clarity_rating, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, actorKey, rating, comment, createdAt);

  res.json({
    ok: true,
    feedback: { id, sessionId, clarityRating: rating, comment, createdAt },
  });
});
