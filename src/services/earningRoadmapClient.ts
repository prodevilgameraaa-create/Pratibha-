import type {
  EarningAchievementBadge,
  EarningDashboardMetrics,
  EarningOpportunityRecord,
  EarningRoadmapProgressRow,
  EarningSimulationSubmission,
  EarningStageNumber,
  OpportunityTotals,
  SkillEarningRoadmap,
  VerifiedPlatform,
} from '../lib/earningRoadmapRules';

export interface EarningRoadmapCatalogItem {
  skillId: string;
  skillTitle: string;
  summary: string;
  businessModels: string[];
  platformIds: string[];
  isFinanceEducationalOnly: boolean;
}

export interface EarningRoadmapDetailResponse {
  ok: true;
  hasProAccess: boolean;
  roadmap: SkillEarningRoadmap;
  platforms: VerifiedPlatform[];
  progress: EarningRoadmapProgressRow;
  currentStage: EarningStageNumber;
  learning: {
    lessonsCompleted: number;
    missionsCompleted: number;
    addedToProoffolio: boolean;
    prooffolioProjects: Array<{
      id: string;
      title: string;
      completionDate: string;
      summary: string;
    }>;
  };
  simulations: EarningSimulationSubmission[];
  opportunities: EarningOpportunityRecord[];
  opportunityTotals: OpportunityTotals;
}

export interface EarningDashboardResponse {
  ok: true;
  hasProAccess: boolean;
  metrics: EarningDashboardMetrics;
  totals: OpportunityTotals;
  achievements: EarningAchievementBadge[];
  activeRoadmaps: Array<{
    skillId: string;
    skillTitle: string;
    completedCount: number;
    currentStage: number;
  }>;
  opportunities: EarningOpportunityRecord[];
}

export interface OpportunityFinderResult {
  skillTitle: string;
  mode: 'basic' | 'advanced';
  importantHonestyNote: string;
  customerCategories: Array<{ category: string; whyTheyNeedIt: string; bestStarterOffer: string }>;
  industries: string[];
  researchMethods: string[];
  searchQueries: string[];
  outreachPrepChecklist: string[];
  legitimacyAndScamChecks: string[];
  channelComparisons: Array<{ channel: string; bestFor: string; caution: string }>;
  advancedAngles: string[];
}

export interface EarningMentorResult {
  whatToDo: string;
  whyItMatters: string;
  howToDoIt: string[];
  whatSuccessLooksLike: string;
  suggestedStageNumber: number;
  safetyReminder: string;
  proDeepDiveTip?: string;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || data.ok === false) {
    throw new Error(String(data.error || `Request failed (${res.status})`));
  }
  return data as T;
}

export const earningRoadmapClient = {
  listCatalog: () =>
    fetchJson<{
      ok: true;
      hasProAccess: boolean;
      totalBuiltinRoadmaps: number;
      verifiedPlatforms: VerifiedPlatform[];
      roadmaps: EarningRoadmapCatalogItem[];
    }>('/api/earning-roadmaps'),

  getSkillRoadmap: (skillId: string) =>
    fetchJson<EarningRoadmapDetailResponse>(
      `/api/earning-roadmaps/${encodeURIComponent(skillId)}`,
    ),

  updateProgress: (
    skillId: string,
    payload: {
      toggleStage?: EarningStageNumber;
      completeStage?: EarningStageNumber;
      incrementCommsPractice?: boolean;
      incrementResearched?: boolean;
      incrementProposal?: boolean;
    },
  ) =>
    fetchJson<{ ok: true; progress: EarningRoadmapProgressRow; currentStage: EarningStageNumber }>(
      `/api/earning-roadmaps/${encodeURIComponent(skillId)}/progress`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  getDashboard: () => fetchJson<EarningDashboardResponse>('/api/earning-roadmaps/dashboard'),

  listOpportunities: (skillId?: string) =>
    fetchJson<{ ok: true; opportunities: EarningOpportunityRecord[]; totals: OpportunityTotals }>(
      skillId
        ? `/api/earning-roadmaps/opportunities?skillId=${encodeURIComponent(skillId)}`
        : '/api/earning-roadmaps/opportunities',
    ),

  createOpportunity: (payload: Partial<EarningOpportunityRecord> & { skillId: string; customerName: string }) =>
    fetchJson<{ ok: true; opportunity: EarningOpportunityRecord }>(
      '/api/earning-roadmaps/opportunities',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  updateOpportunity: (id: string, payload: Partial<EarningOpportunityRecord>) =>
    fetchJson<{ ok: true; opportunity: EarningOpportunityRecord }>(
      `/api/earning-roadmaps/opportunities/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
    ),

  deleteOpportunity: (id: string) =>
    fetchJson<{ ok: true }>(`/api/earning-roadmaps/opportunities/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  submitSimulation: (
    skillId: string,
    payload: { submissionText: string; includeProExtension?: boolean; customTitle?: string },
  ) =>
    fetchJson<{ ok: true; simulation: EarningSimulationSubmission }>(
      `/api/earning-roadmaps/${encodeURIComponent(skillId)}/simulation`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  runOpportunityFinder: (payload: {
    skillId: string;
    customTitle?: string;
    targetRegion?: string;
    learnerContext?: string;
    advanced?: boolean;
  }) =>
    fetchJson<{ ok: true; result: OpportunityFinderResult }>(
      '/api/earning-roadmaps/ai/opportunity-finder',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  askEarningMentor: (payload: { skillId: string; customTitle?: string; question?: string }) =>
    fetchJson<{ ok: true; result: EarningMentorResult }>(
      '/api/earning-roadmaps/ai/mentor',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  generateCustomRoadmap: (payload: {
    skillId?: string;
    skillTitle: string;
    category?: string;
    modelType?: string;
    summary?: string;
    deliverable?: string;
    tools?: string[];
  }) =>
    fetchJson<{
      ok: true;
      hasProAccess: boolean;
      roadmap: SkillEarningRoadmap;
      platforms: VerifiedPlatform[];
    }>('/api/earning-roadmaps/custom/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
