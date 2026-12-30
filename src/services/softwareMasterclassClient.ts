import type {
  GoogleAiStudioWorkflowStep,
  PublicSoftwareOverview,
  SoftwareMasterclassProgress,
  SoftwareMentorMode,
  SoftwareProjectSpec,
  SoftwareQuizResult,
  SoftwareRoadmapStageClient,
} from '../lib/softwareMasterclassRules.ts';

export interface SoftwareOverviewResponse {
  ok: true;
  hasAccess: boolean;
  isOwner: boolean;
  overview: PublicSoftwareOverview;
}

export interface SoftwareCourseResponse {
  ok: true;
  overview: PublicSoftwareOverview;
  stages: SoftwareRoadmapStageClient[];
  projects: SoftwareProjectSpec[];
  workflow: GoogleAiStudioWorkflowStep[];
  progress: SoftwareMasterclassProgress;
}

export async function fetchSoftwareOverview(): Promise<SoftwareOverviewResponse> {
  const res = await fetch('/api/software-masterclass/overview', {
    credentials: 'include',
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to load course overview.');
  }
  return data as SoftwareOverviewResponse;
}

export async function fetchSoftwareCourse(): Promise<SoftwareCourseResponse> {
  const res = await fetch('/api/software-masterclass/course', {
    credentials: 'include',
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error || 'Unable to load course content.') as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data as SoftwareCourseResponse;
}

export async function postSoftwareProgress(
  payload: Record<string, unknown>,
): Promise<{ progress: SoftwareMasterclassProgress; result?: SoftwareQuizResult }> {
  const res = await fetch('/api/software-masterclass/progress', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to save progress.');
  }
  return data as { progress: SoftwareMasterclassProgress; result?: SoftwareQuizResult };
}

export async function askSoftwareMentor(input: {
  mode: SoftwareMentorMode;
  message: string;
  stageContext?: string;
}): Promise<{ reply: string; mode: SoftwareMentorMode }> {
  const res = await fetch('/api/software-masterclass/mentor', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to reach AI Software Development Mentor.');
  }
  return data as { reply: string; mode: SoftwareMentorMode };
}
