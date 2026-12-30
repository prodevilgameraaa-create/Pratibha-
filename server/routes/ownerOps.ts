import { Router } from 'express';
import type { Request, Response } from 'express';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { getAiUsageSummary } from '../services/aiUsageService.ts';
import { getDb } from '../services/db.ts';
import { authorizeOwnerRequest } from './owner.ts';

export const ownerOpsRouter = Router();

const opsLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

// Non-payment Owner Dashboard operations: Users & Activity, Learning Progress, Web Editor Projects, AI Usage, Audit Logs
ownerOpsRouter.get('/owner/ops/users', opsLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    const db = getDb();
    const rows = db
      .prepare(`
        SELECT
          u.id,
          u.account_id,
          u.email,
          u.display_name,
          u.role,
          u.created_at,
          u.updated_at,
          p.selected_skill_id,
          (SELECT COUNT(*) FROM submissions s WHERE s.user_id = u.id) AS submission_count,
          (SELECT COUNT(*) FROM web_editor_projects w WHERE w.owner_user_id = u.id) AS web_projects_count,
          (SELECT MAX(ss.created_at) FROM sessions ss WHERE ss.user_id = u.id) AS last_session_at
        FROM users u
        LEFT JOIN profiles p ON p.user_id = u.id
        ORDER BY u.created_at DESC
        LIMIT 200
      `)
      .all() as Array<{
      id: string;
      account_id: string | null;
      email: string;
      display_name: string;
      role: string;
      created_at: string;
      updated_at: string;
      selected_skill_id: string | null;
      submission_count: number;
      web_projects_count: number;
      last_session_at: string | null;
    }>;

    const progressRows = db
      .prepare(`SELECT actor_key, completed_lessons_json FROM skill_path_progress`)
      .all() as Array<{ actor_key: string; completed_lessons_json: string }>;
    const completedByActor = new Map<string, number>();
    for (const pr of progressRows) {
      try {
        const arr = JSON.parse(pr.completed_lessons_json);
        if (Array.isArray(arr)) {
          completedByActor.set(pr.actor_key, (completedByActor.get(pr.actor_key) ?? 0) + arr.length);
        }
      } catch {
        // Skip malformed progress JSON
      }
    }

    res.json({
      ok: true,
      users: rows.map((r) => ({
        id: r.id,
        accountId: r.account_id,
        email: r.email,
        displayName: r.display_name || 'Learner',
        role: r.role,
        selectedSkillId: r.selected_skill_id,
        submissionCount: Number(r.submission_count ?? 0),
        completedLessons: completedByActor.get(`user:${r.id}`) ?? 0,
        webProjectsCount: Number(r.web_projects_count ?? 0),
        createdAt: r.created_at,
        lastActiveAt: r.last_session_at ?? r.updated_at,
      })),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'OPS_USERS_FAILED', error: 'Unable to load user directory.' });
  }
});

ownerOpsRouter.get('/owner/ops/web-projects', opsLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    const db = getDb();
    const rows = db
      .prepare(`
        SELECT id, owner_actor_key, title, slug, published_slug, status, document_json, updated_at, published_at
        FROM web_editor_projects
        ORDER BY updated_at DESC
        LIMIT 150
      `)
      .all() as Array<{
      id: string;
      owner_actor_key: string;
      title: string;
      slug: string;
      published_slug: string | null;
      status: string;
      document_json: string;
      updated_at: string;
      published_at: string | null;
    }>;

    const projects = rows.map((r) => {
      let pageCount = 0;
      let blockCount = 0;
      let themeId = 'modern';
      try {
        const parsed = JSON.parse(r.document_json) as {
          themeId?: string;
          pages?: Array<{ blocks?: unknown[] }>;
        };
        themeId = parsed.themeId || 'modern';
        if (Array.isArray(parsed.pages)) {
          pageCount = parsed.pages.length;
          blockCount = parsed.pages.reduce(
            (sum, p) => sum + (Array.isArray(p.blocks) ? p.blocks.length : 0),
            0,
          );
        }
      } catch {
        // Ignore parse failures on legacy rows
      }
      return {
        id: r.id,
        ownerActorKey: r.owner_actor_key,
        title: r.title,
        slug: r.slug,
        publishedSlug: r.published_slug,
        status: r.status,
        themeId,
        pageCount,
        blockCount,
        updatedAt: r.updated_at,
        publishedAt: r.published_at,
      };
    });

    res.json({
      ok: true,
      projects,
      totals: {
        totalProjects: projects.length,
        publishedCount: projects.filter((p) => p.status === 'published').length,
        draftCount: projects.filter((p) => p.status !== 'published').length,
      },
    });
  } catch {
    res.status(500).json({ ok: false, code: 'OPS_WEB_PROJECTS_FAILED', error: 'Unable to load Web Editor projects.' });
  }
});

ownerOpsRouter.get('/owner/ops/ai-usage', opsLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    res.json({
      ok: true,
      usage: getAiUsageSummary(),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'OPS_AI_USAGE_FAILED', error: 'Unable to load AI usage metrics.' });
  }
});

ownerOpsRouter.get('/owner/ops/audit-logs', opsLimiter, async (req: Request, res: Response) => {
  const session = await authorizeOwnerRequest(req, res);
  if (!session) return;

  try {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM owner_audit_logs ORDER BY created_at DESC LIMIT 120`)
      .all() as Array<{
      id: string;
      actor_email: string;
      action_type: string;
      target_type: string;
      target_id: string;
      details_summary: string;
      created_at: string;
    }>;

    res.json({
      ok: true,
      logs: rows.map((r) => ({
        id: r.id,
        actorEmail: r.actor_email,
        actionType: r.action_type,
        targetType: r.target_type,
        targetId: r.target_id,
        detailsSummary: r.details_summary,
        createdAt: r.created_at,
      })),
    });
  } catch {
    res.status(500).json({ ok: false, code: 'OPS_AUDIT_FAILED', error: 'Unable to load audit logs.' });
  }
});
