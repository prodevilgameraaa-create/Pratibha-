import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  SITE_BLOCK_CATALOG,
  SITE_THEMES,
  applyAiPatchOperations,
  createDefaultSiteDocument,
  normalizeSiteDocument,
  sanitizeSlug,
  type AiSitePatchOp,
  type SiteDocument,
} from '../../src/lib/siteEditorRules.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { recordAiUsageLog } from '../services/aiUsageService.ts';
import { getAuthenticatedUserFromRequest } from '../services/authService.ts';
import { getDb } from '../services/db.ts';
import {
  AiServiceError,
  extractJsonFromAiText,
  getGeminiClient,
  mapGeminiError,
} from '../services/geminiService.ts';
import { getOrCreateSubscriberSession } from '../services/subscriptionStore.ts';

export const webEditorRouter = Router();

const editorWriteLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
});

const editorAiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
  message: 'Too many AI design requests. Please wait a minute and try again.',
});

interface ProjectRow {
  id: string;
  owner_actor_key: string;
  owner_user_id: string | null;
  title: string;
  slug: string;
  published_slug: string | null;
  status: string;
  document_json: string;
  published_document_json: string | null;
  versions_json: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

interface ProjectVersionEntry {
  id: string;
  label: string;
  savedAt: string;
  document: SiteDocument;
}

function mapProjectRow(row: ProjectRow) {
  let document: SiteDocument;
  try {
    document = normalizeSiteDocument(JSON.parse(row.document_json), row.title);
  } catch {
    document = createDefaultSiteDocument(row.title);
  }
  let versions: ProjectVersionEntry[] = [];
  try {
    const parsed = JSON.parse(row.versions_json);
    if (Array.isArray(parsed)) versions = parsed.slice(0, 15);
  } catch {
    versions = [];
  }
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    publishedSlug: row.published_slug,
    status: row.status === 'published' ? 'published' : 'draft',
    document,
    versions,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
  };
}

async function resolveActor(req: Request, res: Response): Promise<{
  actorKey: string;
  userId: string | null;
  userRole: string;
  isOwner: boolean;
}> {
  const authUser = getAuthenticatedUserFromRequest(req);
  const { record } = await getOrCreateSubscriberSession(req, res);
  const actorKey = authUser?.id ? `user:${authUser.id}` : `sub:${record.subscriberId}`;
  return {
    actorKey,
    userId: authUser?.id ?? null,
    userRole: authUser?.role ?? 'guest',
    isOwner: authUser?.role === 'owner',
  };
}

function generateUniqueProjectSlug(desired: string, excludeId?: string): string {
  const db = getDb();
  const base = sanitizeSlug(desired, 'my-site');
  let candidate = base;
  let counter = 2;
  while (true) {
    const row = db
      .prepare(`SELECT id FROM web_editor_projects WHERE slug = ? OR published_slug = ? LIMIT 1`)
      .get(candidate, candidate) as { id?: string } | undefined;
    if (!row || (excludeId && row.id === excludeId)) {
      return candidate;
    }
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

webEditorRouter.get('/web-editor/projects', async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM web_editor_projects WHERE owner_actor_key = ? ORDER BY updated_at DESC LIMIT 30`)
      .all(actor.actorKey) as unknown as ProjectRow[];

    res.json({
      ok: true,
      projects: rows.map(mapProjectRow),
      hostingNotice:
        'Published sites are served immediately on this PRATIBHA host at /sites/<slug>. Custom external domains require DNS setup with your hosting provider.',
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PROJECTS_LOAD_FAILED', error: 'Unable to load website projects.' });
  }
});

webEditorRouter.post('/web-editor/projects', editorWriteLimiter, async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const body = (req.body ?? {}) as { title?: unknown; slug?: unknown; document?: unknown };
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 80)
        : 'My PRATIBHA Website';
    const slug = generateUniqueProjectSlug(typeof body.slug === 'string' ? body.slug : title);
    const document = body.document
      ? normalizeSiteDocument(body.document, title)
      : createDefaultSiteDocument(title);
    const now = new Date().toISOString();
    const id = `site_${crypto.randomBytes(8).toString('hex')}`;

    const db = getDb();
    db.prepare(`
      INSERT INTO web_editor_projects (
        id, owner_actor_key, owner_user_id, title, slug, published_slug,
        status, document_json, published_document_json, versions_json,
        created_at, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, NULL, 'draft', ?, NULL, '[]', ?, ?, NULL)
    `).run(id, actor.actorKey, actor.userId, title, slug, JSON.stringify(document), now, now);

    const created = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(id) as unknown as ProjectRow;
    res.status(201).json({ ok: true, project: mapProjectRow(created) });
  } catch {
    res.status(500).json({ ok: false, code: 'PROJECT_CREATE_FAILED', error: 'Unable to create website project.' });
  }
});

webEditorRouter.get('/web-editor/projects/:id', async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const db = getDb();
    const row = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(String(req.params.id)) as ProjectRow | undefined;
    if (!row) {
      res.status(404).json({ ok: false, code: 'PROJECT_NOT_FOUND', error: 'Website project not found.' });
      return;
    }
    if (!actor.isOwner && row.owner_actor_key !== actor.actorKey) {
      res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'You do not have access to this project.' });
      return;
    }
    res.json({ ok: true, project: mapProjectRow(row) });
  } catch {
    res.status(500).json({ ok: false, code: 'PROJECT_LOAD_FAILED', error: 'Unable to load website project.' });
  }
});

webEditorRouter.put('/web-editor/projects/:id', editorWriteLimiter, async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const db = getDb();
    const existing = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(String(req.params.id)) as ProjectRow | undefined;
    if (!existing) {
      res.status(404).json({ ok: false, code: 'PROJECT_NOT_FOUND', error: 'Website project not found.' });
      return;
    }
    if (!actor.isOwner && existing.owner_actor_key !== actor.actorKey) {
      res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'You do not have access to modify this project.' });
      return;
    }

    const body = (req.body ?? {}) as {
      title?: unknown;
      slug?: unknown;
      document?: unknown;
      saveSnapshotLabel?: unknown;
    };

    const nextTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 80)
        : existing.title;
    const nextSlug =
      typeof body.slug === 'string' && body.slug.trim()
        ? generateUniqueProjectSlug(body.slug, existing.id)
        : existing.slug;
    const nextDoc = body.document
      ? normalizeSiteDocument(body.document, nextTitle)
      : normalizeSiteDocument(JSON.parse(existing.document_json), nextTitle);
    const now = new Date().toISOString();
    nextDoc.updatedAt = now;

    let versions: ProjectVersionEntry[] = [];
    try {
      const parsed = JSON.parse(existing.versions_json);
      if (Array.isArray(parsed)) versions = parsed;
    } catch {
      versions = [];
    }

    if (typeof body.saveSnapshotLabel === 'string' && body.saveSnapshotLabel.trim()) {
      versions = [
        {
          id: `ver_${crypto.randomBytes(6).toString('hex')}`,
          label: body.saveSnapshotLabel.trim().slice(0, 60),
          savedAt: now,
          document: nextDoc,
        },
        ...versions,
      ].slice(0, 12);
    }

    db.prepare(`
      UPDATE web_editor_projects
      SET title = ?, slug = ?, document_json = ?, versions_json = ?, updated_at = ?
      WHERE id = ?
    `).run(nextTitle, nextSlug, JSON.stringify(nextDoc), JSON.stringify(versions), now, existing.id);

    const updated = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(existing.id) as unknown as ProjectRow;
    res.json({ ok: true, project: mapProjectRow(updated) });
  } catch {
    res.status(500).json({ ok: false, code: 'PROJECT_SAVE_FAILED', error: 'Unable to save website project.' });
  }
});

webEditorRouter.delete('/web-editor/projects/:id', editorWriteLimiter, async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const db = getDb();
    const existing = db
      .prepare(`SELECT id, owner_actor_key FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(String(req.params.id)) as { id: string; owner_actor_key: string } | undefined;
    if (!existing) {
      res.status(404).json({ ok: false, code: 'PROJECT_NOT_FOUND', error: 'Website project not found.' });
      return;
    }
    if (!actor.isOwner && existing.owner_actor_key !== actor.actorKey) {
      res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'You do not have permission to delete this project.' });
      return;
    }
    db.prepare(`DELETE FROM web_editor_projects WHERE id = ?`).run(existing.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, code: 'PROJECT_DELETE_FAILED', error: 'Unable to delete website project.' });
  }
});

webEditorRouter.post('/web-editor/projects/:id/publish', editorWriteLimiter, async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const db = getDb();
    const existing = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(String(req.params.id)) as ProjectRow | undefined;
    if (!existing) {
      res.status(404).json({ ok: false, code: 'PROJECT_NOT_FOUND', error: 'Website project not found.' });
      return;
    }
    if (!actor.isOwner && existing.owner_actor_key !== actor.actorKey) {
      res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'You do not have permission to publish this project.' });
      return;
    }

    const body = (req.body ?? {}) as { slug?: unknown; document?: unknown };
    const pubSlug = generateUniqueProjectSlug(
      typeof body.slug === 'string' && body.slug.trim() ? body.slug : existing.published_slug || existing.slug,
      existing.id,
    );
    const normalized = body.document
      ? normalizeSiteDocument(body.document, existing.title)
      : normalizeSiteDocument(JSON.parse(existing.document_json), existing.title);
    const now = new Date().toISOString();
    normalized.updatedAt = now;

    db.prepare(`
      UPDATE web_editor_projects
      SET slug = ?, published_slug = ?, status = 'published',
          document_json = ?, published_document_json = ?,
          published_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      pubSlug,
      pubSlug,
      JSON.stringify(normalized),
      JSON.stringify(normalized),
      now,
      now,
      existing.id,
    );

    const updated = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(existing.id) as unknown as ProjectRow;
    res.json({
      ok: true,
      project: mapProjectRow(updated),
      publishedPath: `/sites/${pubSlug}`,
      customDomainNotice:
        'This site is live inside PRATIBHA at /sites/' +
        pubSlug +
        '. Connecting a custom domain (e.g. yourbrand.com) requires external DNS CNAME/A-record hosting configuration.',
    });
  } catch {
    res.status(500).json({ ok: false, code: 'PUBLISH_FAILED', error: 'Unable to publish website.' });
  }
});

webEditorRouter.post('/web-editor/projects/:id/unpublish', editorWriteLimiter, async (req: Request, res: Response) => {
  try {
    const actor = await resolveActor(req, res);
    const db = getDb();
    const existing = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(String(req.params.id)) as ProjectRow | undefined;
    if (!existing) {
      res.status(404).json({ ok: false, code: 'PROJECT_NOT_FOUND', error: 'Website project not found.' });
      return;
    }
    if (!actor.isOwner && existing.owner_actor_key !== actor.actorKey) {
      res.status(403).json({ ok: false, code: 'FORBIDDEN', error: 'You do not have permission to unpublish this project.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE web_editor_projects
      SET status = 'draft', published_document_json = NULL, updated_at = ?
      WHERE id = ?
    `).run(now, existing.id);

    const updated = db
      .prepare(`SELECT * FROM web_editor_projects WHERE id = ? LIMIT 1`)
      .get(existing.id) as unknown as ProjectRow;
    res.json({ ok: true, project: mapProjectRow(updated) });
  } catch {
    res.status(500).json({ ok: false, code: 'UNPUBLISH_FAILED', error: 'Unable to unpublish website.' });
  }
});

// Public live viewer route — serves strictly published JSON snapshots
webEditorRouter.get('/public/sites/:slug', (req: Request, res: Response) => {
  try {
    const slug = sanitizeSlug(String(req.params.slug || ''), '');
    if (!slug) {
      res.status(404).json({ ok: false, code: 'SITE_NOT_FOUND', error: 'Published site not found.' });
      return;
    }
    const db = getDb();
    const row = db
      .prepare(`
        SELECT title, published_slug, published_document_json, published_at
        FROM web_editor_projects
        WHERE published_slug = ? AND status = 'published' AND published_document_json IS NOT NULL
        LIMIT 1
      `)
      .get(slug) as
      | { title: string; published_slug: string; published_document_json: string; published_at: string }
      | undefined;
    if (!row) {
      res.status(404).json({ ok: false, code: 'SITE_NOT_FOUND', error: 'Published site not found.' });
      return;
    }
    const document = normalizeSiteDocument(JSON.parse(row.published_document_json), row.title);
    res.json({
      ok: true,
      site: {
        title: row.title,
        slug: row.published_slug,
        publishedAt: row.published_at,
        document,
      },
    });
  } catch {
    res.status(500).json({ ok: false, code: 'SITE_LOAD_FAILED', error: 'Unable to load published site.' });
  }
});

// Real Gemini AI Website Assistant — returns structured undoable operations for SiteDocument
webEditorRouter.post('/web-editor/ai-assist', editorAiLimiter, async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const actor = await resolveActor(req, res);
  const body = (req.body ?? {}) as {
    instruction?: unknown;
    activePageId?: unknown;
    document?: unknown;
  };

  const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : '';
  if (instruction.length < 4 || instruction.length > 600) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_INSTRUCTION',
      error: 'Please enter a website change request between 4 and 600 characters.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    recordAiUsageLog({
      action: 'web_editor_ai_assist',
      model: 'gemini-helium',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      actorKey: actor.actorKey,
      userRole: actor.userRole,
      errorCode: 'GEMINI_NOT_CONFIGURED',
    });
    res.status(503).json({
      ok: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use the AI Website Assistant.',
    });
    return;
  }

  const currentDoc = normalizeSiteDocument(body.document);
  const activePageId =
    typeof body.activePageId === 'string' && currentDoc.pages.some((p) => p.id === body.activePageId)
      ? body.activePageId
      : currentDoc.pages[0].id;

  const docSummary = {
    siteName: currentDoc.siteName,
    themeId: currentDoc.themeId,
    availableThemes: Object.keys(SITE_THEMES),
    availableBlockTypes: SITE_BLOCK_CATALOG.map((b) => b.type),
    pages: currentDoc.pages.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      isHome: p.isHome,
      blocks: p.blocks.map((b) => ({ type: b.type, label: b.label })),
    })),
  };

  const prompt = [
    'You are the PRATIBHA AI Website Assistant.',
    'Convert the user request into 1 to 5 concrete JSON patch operations that edit the structured website document.',
    `Current site state: ${JSON.stringify(docSummary)}`,
    `Active page ID: ${activePageId}`,
    `User request: "${instruction}"`,
    '',
    'Allowed operations:',
    '- { "op": "set_theme", "themeId": "modern"|"minimal"|"business"|"portfolio"|"creative"|"ecommerce" }',
    '- { "op": "set_site_meta", "siteName": "...", "tagline": "...", "seoDescription": "..." }',
    '- { "op": "add_block", "pageSlug": "optional", "blockType": "<from availableBlockTypes>", "position": "top"|"bottom", "props": { ... } }',
    '- { "op": "update_block_by_type", "pageSlug": "optional", "blockType": "<type>", "props": { ... }, "styles": { "align": "left"|"center"|"right", "paddingY": number } }',
    '- { "op": "add_page", "title": "...", "slug": "...", "showInNav": true, "includeHero": true, "includeFeatures": true, "includeContact": false }',
    '- { "op": "improve_typography", "scale": "editorial"|"compact"|"bold" }',
    '',
    'Return ONLY valid JSON: { "explanation": "short plain summary", "operations": [ ... ] }',
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You output strictly valid JSON website edits matching the allowed schema. Keep copy concise, clean, and modern. Never include HTML script tags or javascript: URLs.',
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            explanation: { type: 'string' },
            operations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  op: { type: 'string' },
                  themeId: { type: 'string' },
                  siteName: { type: 'string' },
                  tagline: { type: 'string' },
                  seoDescription: { type: 'string' },
                  pageSlug: { type: 'string' },
                  blockType: { type: 'string' },
                  position: { type: 'string' },
                  title: { type: 'string' },
                  slug: { type: 'string' },
                  showInNav: { type: 'boolean' },
                  includeHero: { type: 'boolean' },
                  includeFeatures: { type: 'boolean' },
                  includeContact: { type: 'boolean' },
                  scale: { type: 'string' },
                  props: { type: 'object', properties: { heading: { type: 'string' }, subheading: { type: 'string' }, text: { type: 'string' }, eyebrow: { type: 'string' }, ctaLabel: { type: 'string' }, ctaHref: { type: 'string' } } },
                  styles: { type: 'object', properties: { align: { type: 'string' }, paddingY: { type: 'number' }, fontSizePx: { type: 'number' } } },
                },
                required: ['op'],
              },
            },
          },
          required: ['explanation', 'operations'],
        },
      },
      store: false,
    });

    const parsed = extractJsonFromAiText(interaction.output_text) as {
      explanation?: string;
      operations?: AiSitePatchOp[];
    };
    const ops = Array.isArray(parsed?.operations) ? parsed.operations.slice(0, 6) : [];
    const applied = applyAiPatchOperations(currentDoc, activePageId, ops);

    recordAiUsageLog({
      action: 'web_editor_ai_assist',
      model: 'gemini-helium',
      status: 'ok',
      latencyMs: Date.now() - startedAt,
      actorKey: actor.actorKey,
      userRole: actor.userRole,
    });

    res.json({
      ok: true,
      explanation: typeof parsed?.explanation === 'string' ? parsed.explanation : 'Applied requested updates.',
      appliedSummary: applied.appliedSummary,
      document: applied.doc,
      activePageId: applied.activePageId,
    });
  } catch (err) {
    const mapped = err instanceof AiServiceError ? err : mapGeminiError(err);
    recordAiUsageLog({
      action: 'web_editor_ai_assist',
      model: 'gemini-helium',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      actorKey: actor.actorKey,
      userRole: actor.userRole,
      errorCode: mapped.code,
    });
    res.status(mapped.status).json({
      ok: false,
      code: mapped.code,
      error: mapped.message,
    });
  }
});
