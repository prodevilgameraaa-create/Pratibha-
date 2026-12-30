import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { validateTestingFeedbackInput } from '../../src/lib/authAndSyncRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getDb } from '../services/db.ts';

export const testingRouter = Router();

const feedbackLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 12,
});

testingRouter.post('/testing/feedback', feedbackLimiter, (req: Request, res: Response) => {
  const validated = validateTestingFeedbackInput(req.body);
  if (!validated.ok) {
    const fail = validated as { ok: false; error: string };
    res.status(400).json({ ok: false, code: 'INVALID_FEEDBACK', error: fail.error });
    return;
  }

  try {
    const user = getAuthenticatedUserFromRequest(req);
    const db = getDb();
    const id = `tf_${crypto.randomBytes(8).toString('hex')}`;
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO testing_feedback (
        id, user_id, tester_name, tester_role, worked_well, felt_confusing,
        bugs_encountered, ai_feedback_helpful, students_would_use, schools_would_adopt, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      user?.id ?? null,
      validated.value.testerName,
      validated.value.testerRole,
      validated.value.workedWell,
      validated.value.feltConfusing,
      validated.value.bugsEncountered,
      validated.value.aiFeedbackHelpful,
      validated.value.studentsWouldUse,
      validated.value.schoolsWouldAdopt,
      createdAt,
    );

    res.status(201).json({
      ok: true,
      feedbackId: id,
      createdAt,
    });
  } catch {
    res.status(500).json({
      ok: false,
      code: 'FEEDBACK_SAVE_FAILED',
      error: 'Unable to store tester feedback right now.',
    });
  }
});
