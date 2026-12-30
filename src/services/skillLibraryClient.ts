import { getInMemoryAuthToken } from './aiClient.ts';
import type { MarketRadarItem } from '../data/skillLibrary/marketRadarData.ts';
import type {
  BusinessModelType,
  SkillAccessLevel,
  SkillCategoryDef,
  SkillCategoryId,
  SkillDifficulty,
  SkillDiscoveryRecommendation,
  SkillLibraryPath,
  SkillPublishStatus,
} from '../lib/skillLibraryRules.ts';

export interface SkillCardSummary {
  id: string;
  number: number;
  title: string;
  category: SkillCategoryId;
  modelType: BusinessModelType;
  modelBadgeLabel: string;
  accessLevel: SkillAccessLevel;
  difficulty: SkillDifficulty;
  durationDays: number;
  addedAt: string;
  isExistingCore?: boolean;
  coreMissionSkillId?: 'canva-poster-design' | 'content-writing';
  status: SkillPublishStatus;
  trendingEvidenceNote?: string;
  projectOutcome: string;
  intro: string;
  tools: string[];
  lessonCount: number;
  missionCount: number;
  quizCount: number;
  isComplete: boolean;
  safetyNotice?: string;
}

export interface SkillProgressDTO {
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

export interface SkillLibraryAudit {
  totalPaths: number;
  publishedPaths: number;
  draftOrUnpublished: number;
  completePaths: number;
  incompletePaths: Array<{ id: string; title: string; missingFields: string[] }>;
  freePaths: number;
  proPaths: number;
  totalLessons: number;
  totalMissions: number;
  totalQuizzes: number;
  totalFinalProjects: number;
}

export interface SkillFeedbackDTO {
  id: string;
  skillId: string;
  learnerLabel: string;
  rating: number;
  comment: string;
  createdAt: string;
}

function buildHeaders(ownerToken?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const auth = getInMemoryAuthToken();
  if (auth) headers['x-pratibha-auth'] = auth;
  if (ownerToken) headers['Authorization'] = `Bearer ${ownerToken}`;
  return headers;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', ...init });
  const json = (await res.json().catch(() => null)) as
    | ({ ok: true } & T)
    | { ok: false; code?: string; error?: string; preview?: SkillCardSummary }
    | null;

  if (!res.ok || !json || !json.ok) {
    const err = new Error(
      (json && 'error' in json && json.error) || `Request failed (${res.status})`,
    ) as Error & { code?: string; status?: number; preview?: SkillCardSummary };
    err.code = json && 'code' in json ? json.code : undefined;
    err.status = res.status;
    err.preview = json && 'preview' in json ? json.preview : undefined;
    throw err;
  }
  return json as T;
}

export function fetchSkillLibraryCatalog() {
  return apiJson<{
    hasProAccess: boolean;
    categories: SkillCategoryDef[];
    audit: SkillLibraryAudit;
    radar: MarketRadarItem[];
    skills: SkillCardSummary[];
    progress: Record<string, SkillProgressDTO>;
  }>('/api/skills', { headers: buildHeaders() });
}

export function fetchSkillRoadmap(skillId: string) {
  return apiJson<{ skill: SkillLibraryPath; progress: SkillProgressDTO }>(
    `/api/skills/${encodeURIComponent(skillId)}`,
    { headers: buildHeaders() },
  );
}

export function postSkillAction(
  skillId: string,
  payload: Record<string, unknown>,
) {
  return apiJson<{ progress: SkillProgressDTO }>(
    `/api/skills/${encodeURIComponent(skillId)}/action`,
    {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(payload),
    },
  );
}

export function postSkillFeedback(skillId: string, rating: number, comment: string) {
  return apiJson<{ feedback: SkillFeedbackDTO }>(
    `/api/skills/${encodeURIComponent(skillId)}/feedback`,
    {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({ rating, comment }),
    },
  );
}

export function requestSkillDiscoveryAI(payload: {
  existingSkills: string;
  interests: string;
  previousProjects: string;
  learningLevel: string;
  availableTime: string;
  preferredBusinessModel: string;
}) {
  return apiJson<{
    data: {
      summary: string;
      recommendations: SkillDiscoveryRecommendation[];
      learningTip: string;
    };
  }>('/api/skills-ai/discover', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
}

// Owner APIs
export function fetchOwnerSkillLibrary(ownerToken: string) {
  return apiJson<{
    categories: SkillCategoryDef[];
    audit: SkillLibraryAudit;
    feedback: SkillFeedbackDTO[];
    skills: SkillLibraryPath[];
  }>('/api/owner/skills', { headers: buildHeaders(ownerToken) });
}

export function createOwnerSkill(ownerToken: string, skill: Partial<SkillLibraryPath>) {
  return apiJson<{ skill: SkillLibraryPath }>('/api/owner/skills', {
    method: 'POST',
    headers: buildHeaders(ownerToken),
    body: JSON.stringify(skill),
  });
}

export function updateOwnerSkill(
  ownerToken: string,
  skillId: string,
  patch: Partial<SkillLibraryPath>,
) {
  return apiJson<{ skill: SkillLibraryPath }>(
    `/api/owner/skills/${encodeURIComponent(skillId)}`,
    {
      method: 'PATCH',
      headers: buildHeaders(ownerToken),
      body: JSON.stringify(patch),
    },
  );
}

export function createOwnerSkillCategory(
  ownerToken: string,
  payload: { label: string; shortLabel?: string; description?: string; accent?: string },
) {
  return apiJson<{ category: SkillCategoryDef }>('/api/owner/skills/categories', {
    method: 'POST',
    headers: buildHeaders(ownerToken),
    body: JSON.stringify(payload),
  });
}

export function deleteOwnerCustomSkill(ownerToken: string, skillId: string) {
  return apiJson<{}>(`/api/owner/skills/${encodeURIComponent(skillId)}`, {
    method: 'DELETE',
    headers: buildHeaders(ownerToken),
  });
}
