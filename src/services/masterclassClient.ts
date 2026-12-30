import { getInMemoryAuthToken } from './aiClient.ts';
import type {
  MasterclassChecklistDoc,
  MasterclassPracticalProject,
  MasterclassPromptItem,
  MasterclassSetupStep,
  MasterclassTroubleshootingItem,
  MasterclassWorkflowStage,
  WorkflowPhaseId,
} from '../../server/data/masterclassWorkflowExpansion.ts';
import type { MasterclassProjectEvaluationResult } from '../lib/masterclassExpansionRules.ts';
import type { MasterclassDayLesson, MasterclassQuizResult } from '../types/pratibha.ts';

export interface MasterclassWorkflowPreviewItem {
  id: string;
  order: number;
  label: string;
  shortLabel: string;
  phase: WorkflowPhaseId;
  phaseLabel: string;
  mappedDay: number;
}

export interface MasterclassOverviewDTO {
  courseTitle: string;
  tagline: string;
  summary: string;
  durationDays: number;
  monthlyPriceInr: number;
  outcomes: string[];
  accessGranted: boolean;
  accessRole: 'free' | 'pro' | 'owner';
  workflowPreview: MasterclassWorkflowPreviewItem[];
  totalSetupSteps: number;
  totalPrompts: number;
  totalProjects: number;
  honestyDisclaimer: string;
}

export interface MasterclassStoredProgress {
  currentDay: number;
  completedDays: number[];
  completedStepsByDay: Record<string, string[]>;
  completedTaskDays: number[];
  completedWorkflowStages: string[];
  completedSetupSteps: number[];
  quizResultsByDay: Record<string, MasterclassQuizResult>;
  testingChecklist: Record<string, boolean>;
  projectSubmissions: Record<
    string,
    {
      fields: Record<string, string>;
      evaluation: MasterclassProjectEvaluationResult | null;
      updatedAt: string;
    }
  >;
  updatedAt: string;
}

export interface MasterclassFullContentDTO {
  accessRole: 'free' | 'pro' | 'owner';
  days: MasterclassDayLesson[];
  setupSteps: MasterclassSetupStep[];
  workflowStages: MasterclassWorkflowStage[];
  prompts: MasterclassPromptItem[];
  projects: MasterclassPracticalProject[];
  troubleshooting: MasterclassTroubleshootingItem[];
  checklists: MasterclassChecklistDoc[];
  progress: MasterclassStoredProgress;
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const tok = getInMemoryAuthToken();
  if (tok) h['x-pratibha-auth'] = tok;
  return h;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', ...init });
  const json = (await res.json().catch(() => null)) as
    | ({ ok: true } & T)
    | { ok: false; code?: string; error?: string }
    | null;
  if (!res.ok || !json || !json.ok) {
    const err = new Error(
      (json && 'error' in json && json.error) || `Request failed (${res.status})`,
    ) as Error & { code?: string; status?: number };
    err.code = json && 'code' in json ? json.code : undefined;
    err.status = res.status;
    throw err;
  }
  return json as T;
}

export function fetchMasterclassOverview() {
  return reqJson<{ overview: MasterclassOverviewDTO }>('/api/masterclass/overview', {
    headers: headers(),
  });
}

export function fetchMasterclassContent() {
  return reqJson<MasterclassFullContentDTO>('/api/masterclass/content', {
    headers: headers(),
  });
}

export function postMasterclassProgress(payload: Record<string, unknown>) {
  return reqJson<{ progress: MasterclassStoredProgress }>('/api/masterclass/progress', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
}

export function submitMasterclassQuiz(dayNumber: number, answers: Record<string, number>) {
  return reqJson<{ result: MasterclassQuizResult; progress: MasterclassStoredProgress }>(
    `/api/masterclass/quiz/${dayNumber}`,
    {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ answers }),
    },
  );
}

export function generateMasterclassPrompt(payload: {
  websiteName: string;
  purpose: string;
  targetAudience: string;
  features: string;
  design: string;
  specialRequirements: string;
}) {
  return reqJson<{
    data: { prompt: string; backendNotes: string[]; nextSteps: string[] };
  }>('/api/masterclass/prompt-generator', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
}

export function evaluateMasterclassProject(projectId: string, fields: Record<string, string>) {
  return reqJson<{
    evaluation: MasterclassProjectEvaluationResult;
    progress: MasterclassStoredProgress;
  }>(`/api/masterclass/projects/${encodeURIComponent(projectId)}/evaluate`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ fields }),
  });
}
