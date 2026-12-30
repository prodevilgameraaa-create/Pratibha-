import crypto from 'node:crypto';
import { BUILTIN_SKILL_LIBRARY } from '../../src/data/skillLibrary/index.ts';
import {
  BUILTIN_SKILL_CATEGORIES,
  checkSkillPathCompleteness,
  type SkillAccessLevel,
  type SkillCategoryDef,
  type SkillLibraryPath,
  type SkillPublishStatus,
} from '../../src/lib/skillLibraryRules.ts';
import { getDb } from './db.ts';

export interface SkillProgressRecord {
  skillId: string;
  isStarted: boolean;
  isSaved: boolean;
  completedLessons: string[];
  completedMissions: string[];
  quizScore: number | null;
  quizTotal: number | null;
  evidence: Array<{
    id: string;
    missionId: string;
    summary: string;
    link?: string;
    aiFeedback?: string;
    createdAt: string;
  }>;
  addedToProoffolio: boolean;
  updatedAt: string;
}

export interface SkillFeedbackRecord {
  id: string;
  skillId: string;
  learnerLabel: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export function listAllCategories(): SkillCategoryDef[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, label, short_label, description, accent FROM custom_skill_categories ORDER BY created_at ASC')
    .all() as Array<{
    id: string;
    label: string;
    short_label: string;
    description: string;
    accent: string;
  }>;

  const custom: SkillCategoryDef[] = rows.map((r) => ({
    id: r.id,
    label: r.label,
    shortLabel: r.short_label,
    description: r.description,
    accent: (['cyan', 'violet', 'emerald', 'amber', 'rose', 'sky'].includes(r.accent)
      ? r.accent
      : 'cyan') as SkillCategoryDef['accent'],
    isCustom: true,
  }));

  return [...BUILTIN_SKILL_CATEGORIES, ...custom];
}

export function addCustomCategory(input: {
  label: string;
  shortLabel?: string;
  description?: string;
  accent?: string;
}): SkillCategoryDef {
  const db = getDb();
  const slug = input.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const id = slug || `cat-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date().toISOString();
  const accent = ['cyan', 'violet', 'emerald', 'amber', 'rose', 'sky'].includes(input.accent ?? '')
    ? String(input.accent)
    : 'cyan';
  db.prepare(`
    INSERT INTO custom_skill_categories (id, label, short_label, description, accent, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET label = excluded.label, short_label = excluded.short_label, description = excluded.description, accent = excluded.accent
  `).run(
    id,
    input.label.trim().slice(0, 60),
    (input.shortLabel || input.label).trim().slice(0, 28),
    (input.description || '').trim().slice(0, 220),
    accent,
    now,
  );

  return {
    id,
    label: input.label.trim().slice(0, 60),
    shortLabel: (input.shortLabel || input.label).trim().slice(0, 28),
    description: (input.description || '').trim().slice(0, 220),
    accent: accent as SkillCategoryDef['accent'],
    isCustom: true,
  };
}

export function listMergedSkillPaths(includeUnpublished = false): SkillLibraryPath[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, payload_json, access_level, status, is_builtin_override FROM custom_skill_paths')
    .all() as Array<{
    id: string;
    payload_json: string;
    access_level: SkillAccessLevel;
    status: SkillPublishStatus;
    is_builtin_override: number;
  }>;

  const byId = new Map<string, SkillLibraryPath>();
  for (const s of BUILTIN_SKILL_LIBRARY) {
    byId.set(s.id, s);
  }

  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.payload_json) as Partial<SkillLibraryPath>;
      const base = byId.get(row.id);
      if (base) {
        byId.set(row.id, {
          ...base,
          ...parsed,
          id: base.id,
          isExistingCore: base.isExistingCore,
          coreMissionSkillId: base.coreMissionSkillId,
          accessLevel: row.access_level === 'pro' ? 'pro' : 'free',
          status:
            row.status === 'published' || row.status === 'unpublished' ? row.status : 'draft',
        });
      } else if (parsed.title) {
        byId.set(row.id, {
          ...(parsed as SkillLibraryPath),
          id: row.id,
          accessLevel: row.access_level === 'pro' ? 'pro' : 'free',
          status:
            row.status === 'published' || row.status === 'unpublished' ? row.status : 'draft',
          isCustom: true,
        });
      }
    } catch {
      // Ignore malformed row
    }
  }

  const list = Array.from(byId.values()).sort((a, b) => a.number - b.number);
  return includeUnpublished ? list : list.filter((s) => s.status === 'published');
}

export function getMergedSkillPathById(skillId: string): SkillLibraryPath | undefined {
  return listMergedSkillPaths(true).find((s) => s.id === skillId);
}

export function upsertSkillPathAsOwner(
  skill: SkillLibraryPath,
): { ok: true; skill: SkillLibraryPath } | { ok: false; code: string; error: string; status: number } {
  const completeness = checkSkillPathCompleteness(skill);
  if (skill.status === 'published' && !completeness.isComplete) {
    return {
      ok: false,
      code: 'SKILL_INCOMPLETE',
      error: `Cannot publish an incomplete skill path. Missing: ${completeness.missingFields.join(', ')}`,
      status: 400,
    };
  }

  const db = getDb();
  const isBuiltin = BUILTIN_SKILL_LIBRARY.some((s) => s.id === skill.id);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO custom_skill_paths (id, payload_json, access_level, status, is_builtin_override, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      payload_json = excluded.payload_json,
      access_level = excluded.access_level,
      status = excluded.status,
      updated_at = excluded.updated_at
  `).run(
    skill.id,
    JSON.stringify(skill),
    skill.accessLevel === 'pro' ? 'pro' : 'free',
    skill.status,
    isBuiltin ? 1 : 0,
    now,
  );

  return { ok: true, skill };
}

export function deleteCustomSkillAsOwner(
  skillId: string,
): { ok: true } | { ok: false; code: string; error: string; status: number } {
  const builtin = BUILTIN_SKILL_LIBRARY.find((s) => s.id === skillId);
  if (builtin?.isExistingCore) {
    return {
      ok: false,
      code: 'CORE_SKILL_PROTECTED',
      error: 'Canva Poster Designing and Content Writing cannot be deleted.',
      status: 400,
    };
  }
  const db = getDb();
  db.prepare('DELETE FROM custom_skill_paths WHERE id = ?').run(skillId);
  return { ok: true };
}

export function getProgressMapForActor(actorKey: string): Record<string, SkillProgressRecord> {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM skill_path_progress WHERE actor_key = ?')
    .all(actorKey) as Array<{
    skill_id: string;
    is_started: number;
    is_saved: number;
    completed_lessons_json: string;
    completed_missions_json: string;
    quiz_score: number | null;
    quiz_total: number | null;
    evidence_json: string;
    added_to_prooffolio: number;
    updated_at: string;
  }>;

  const map: Record<string, SkillProgressRecord> = {};
  for (const r of rows) {
    map[r.skill_id] = {
      skillId: r.skill_id,
      isStarted: Boolean(r.is_started),
      isSaved: Boolean(r.is_saved),
      completedLessons: safeParseJson<string[]>(r.completed_lessons_json, []),
      completedMissions: safeParseJson<string[]>(r.completed_missions_json, []),
      quizScore: r.quiz_score,
      quizTotal: r.quiz_total,
      evidence: safeParseJson<SkillProgressRecord['evidence']>(r.evidence_json, []),
      addedToProoffolio: Boolean(r.added_to_prooffolio),
      updatedAt: r.updated_at,
    };
  }
  return map;
}

export function getOrInitProgressRecord(actorKey: string, skillId: string): SkillProgressRecord {
  const map = getProgressMapForActor(actorKey);
  if (map[skillId]) return map[skillId];
  return {
    skillId,
    isStarted: false,
    isSaved: false,
    completedLessons: [],
    completedMissions: [],
    quizScore: null,
    quizTotal: null,
    evidence: [],
    addedToProoffolio: false,
    updatedAt: new Date().toISOString(),
  };
}

export function saveProgressRecord(actorKey: string, rec: SkillProgressRecord): SkillProgressRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const next = { ...rec, updatedAt: now };
  db.prepare(`
    INSERT INTO skill_path_progress (
      actor_key, skill_id, is_started, is_saved,
      completed_lessons_json, completed_missions_json,
      quiz_score, quiz_total, evidence_json, added_to_prooffolio, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(actor_key, skill_id) DO UPDATE SET
      is_started = excluded.is_started,
      is_saved = excluded.is_saved,
      completed_lessons_json = excluded.completed_lessons_json,
      completed_missions_json = excluded.completed_missions_json,
      quiz_score = excluded.quiz_score,
      quiz_total = excluded.quiz_total,
      evidence_json = excluded.evidence_json,
      added_to_prooffolio = excluded.added_to_prooffolio,
      updated_at = excluded.updated_at
  `).run(
    actorKey,
    next.skillId,
    next.isStarted ? 1 : 0,
    next.isSaved ? 1 : 0,
    JSON.stringify(next.completedLessons),
    JSON.stringify(next.completedMissions),
    next.quizScore,
    next.quizTotal,
    JSON.stringify(next.evidence),
    next.addedToProoffolio ? 1 : 0,
    now,
  );
  return next;
}

export function addSkillFeedback(params: {
  skillId: string;
  actorKey: string;
  learnerLabel: string;
  rating: number;
  comment: string;
}): SkillFeedbackRecord {
  const db = getDb();
  const id = `sfb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date().toISOString();
  const rating = Math.min(5, Math.max(1, Math.round(params.rating || 5)));
  const cleanComment = params.comment.trim().slice(0, 600);
  const label = (params.learnerLabel || 'Learner').trim().slice(0, 60);
  db.prepare(`
    INSERT INTO skill_path_feedback (id, skill_id, actor_key, learner_label, rating, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, params.skillId, params.actorKey, label, rating, cleanComment, now);
  return { id, skillId: params.skillId, learnerLabel: label, rating, comment: cleanComment, createdAt: now };
}

export function listAllSkillFeedback(limit = 50): SkillFeedbackRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, skill_id, learner_label, rating, comment, created_at FROM skill_path_feedback ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Array<{
    id: string;
    skill_id: string;
    learner_label: string;
    rating: number;
    comment: string;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    skillId: r.skill_id,
    learnerLabel: r.learner_label,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.created_at,
  }));
}

export function computeSkillLibraryAudit(paths: SkillLibraryPath[]) {
  const completePaths = paths.filter((p) => checkSkillPathCompleteness(p).isComplete);
  const incompletePaths = paths.filter((p) => !checkSkillPathCompleteness(p).isComplete);
  return {
    totalPaths: paths.length,
    publishedPaths: paths.filter((p) => p.status === 'published').length,
    draftOrUnpublished: paths.filter((p) => p.status !== 'published').length,
    completePaths: completePaths.length,
    incompletePaths: incompletePaths.map((p) => ({
      id: p.id,
      title: p.title,
      missingFields: checkSkillPathCompleteness(p).missingFields,
    })),
    freePaths: paths.filter((p) => p.accessLevel === 'free').length,
    proPaths: paths.filter((p) => p.accessLevel === 'pro').length,
    totalLessons: paths.reduce((sum, p) => sum + p.lessons.length, 0),
    totalMissions: paths.reduce((sum, p) => sum + p.missions.length, 0),
    totalQuizzes: paths.reduce((sum, p) => sum + p.quiz.length, 0),
    totalFinalProjects: paths.filter(
      (p) => typeof p.finalPortfolioProject === 'string' && p.finalPortfolioProject.trim().length >= 10,
    ).length,
  };
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
