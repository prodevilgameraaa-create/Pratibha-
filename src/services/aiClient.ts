import {
  validateDesignAssistantResponse,
  validateMissionAssistantResponse,
  validateProofFeedbackResponse,
  validateSkillRecommendationResponse,
  validateWritingAssistantResponse,
} from '../lib/missionRules.ts';
import {
  validateAdvancedProofFeedback,
  validateProjectMentorPlan,
  validateProjectMentorReview,
  validateSkillExplorerFeedback,
  validateSkillExplorerRoadmap,
  validateWebsiteFinalReview,
  validateWebsiteStepGuide,
} from '../lib/subscriptionRules.ts';
import {
  validateBusinessGrowthReviewResponse,
  validateBusinessIdeaValidationResponse,
  validateClientCommunicationResponse,
  validateDigitalProductMentorResponse,
  validateEarningRoadmapResponse,
  validateOpportunityMentorResponse,
  validatePortfolioAssistantResponse,
  validateProposalBuilderResponse,
  validateServiceBuilderResponse,
} from '../lib/earningRules.ts';
import type {
  AdvancedProofFeedback,
  BusinessGrowthReview,
  BusinessIdeaValidation,
  ClientCommunicationDraft,
  ClientCommScenario,
  ClientCommTone,
  DesignAssistantResponse,
  DigitalProductPlan,
  EarningPreferenceMode,
  EarningRoadmap,
  ExplorerSkillTrack,
  LiveSessionAnnouncement,
  LiveSessionRecord,
  MissionAssistantResponse,
  OnboardingAnswers,
  OpportunityMentorResponse,
  PortfolioAssistantResponse,
  ProjectMentorPlan,
  ProjectMentorReview,
  ProofFeedback,
  ProoffolioCaseStudyRecord,
  ProposalDocument,
  PublicModeratedQuestion,
  SkillExplorerFeedback,
  SkillExplorerRoadmap,
  SkillRecommendation,
  WebsiteFile,
  WebsiteFinalReview,
  WebsiteStepGuide,
  WorkshopFeedbackEntry,
  WorkshopRegistration,
  WritingAssistantResponse,
} from '../types/pratibha.ts';

// Ephemeral in-memory subscriber & auth tokens (never stored in localStorage)
let inMemorySessionToken: string | null = null;
let inMemoryAuthToken: string | null = null;
const inFlightAiRequests = new Map<string, Promise<unknown>>();

export function setInMemorySessionToken(token: string | null): void {
  inMemorySessionToken = token;
}

export function getInMemorySessionToken(): string | null {
  return inMemorySessionToken;
}

export function setInMemoryAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryAuthToken;
}

export class AiApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'AI_REQUEST_FAILED', status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function postAi<T>(payload: unknown): Promise<T> {
  const dedupeKey = JSON.stringify(payload);
  const existing = inFlightAiRequests.get(dedupeKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const runPromise = (async (): Promise<T> => {
    const maxAttempts = 2;
    let lastErr: AiApiError | null = null;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (attempt > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 300));
      }

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 32000);

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (inMemorySessionToken) {
          headers.Authorization = `Bearer ${inMemorySessionToken}`;
        }
        if (inMemoryAuthToken) {
          headers['x-pratibha-auth'] = inMemoryAuthToken;
        }

        const res = await fetch('/api/ai', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

      const json = (await res.json().catch(() => null)) as
        | { ok: true; data: T }
        | { ok: false; code?: string; error?: string }
        | null;

      if (!res.ok || !json || !json.ok) {
        const errObj = json && !json.ok ? json : null;
        const apiErr = new AiApiError(
          errObj?.error || `Request failed with status ${res.status}. Please try again.`,
          errObj?.code || 'AI_ERROR',
          res.status,
        );
        const isTransient =
          (res.status === 502 || res.status === 503 || res.status === 504) &&
          errObj?.code !== 'GEMINI_NOT_CONFIGURED' &&
          errObj?.code !== 'GEMINI_AUTH_ERROR';
        if (isTransient && attempt < maxAttempts - 1) {
          lastErr = apiErr;
          continue;
        }
        throw apiErr;
      }

      return json.data;
    } catch (err) {
      if (err instanceof AiApiError) {
        lastErr = err;
        const isTransient =
          (err.status === 502 || err.status === 503 || err.status === 504) &&
          err.code !== 'GEMINI_NOT_CONFIGURED' &&
          err.code !== 'GEMINI_AUTH_ERROR';
        if (isTransient && attempt < maxAttempts - 1) {
          continue;
        }
        throw err;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new AiApiError(
          'The AI request timed out. Your draft is safely saved—please try again.',
          'TIMEOUT',
          408,
        );
      }
      lastErr = new AiApiError(
        'Network error while contacting PRATIBHA AI. Please check your connection and retry.',
        'NETWORK_ERROR',
        0,
      );
      if (attempt < maxAttempts - 1) {
        continue;
      }
      throw lastErr;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  throw (
    lastErr ??
    new AiApiError(
      'Unable to reach PRATIBHA AI right now. Please try again.',
      'AI_ERROR',
      502,
    )
  );
  })();

  inFlightAiRequests.set(dedupeKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightAiRequests.delete(dedupeKey);
  }
}

export async function requestSkillRecommendation(
  answers: OnboardingAnswers,
): Promise<SkillRecommendation> {
  const raw = await postAi<SkillRecommendation>({
    action: 'recommend_skill',
    answers,
  });
  const validated = validateSkillRecommendationResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    generatedAt: raw.generatedAt || new Date().toISOString(),
  };
}

export async function requestProofEvaluation(params: {
  missionId: string;
  submissionType: 'text' | 'image';
  textContent?: string;
  imageDataUrl?: string;
  projectDescription?: string;
  supportingFileName?: string;
  supportingFileContent?: string;
}): Promise<ProofFeedback> {
  const raw = await postAi<ProofFeedback>({
    action: 'evaluate_submission',
    ...params,
  });
  const validated = validateProofFeedbackResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestMissionAssistance(params: {
  missionId: string;
  question: string;
  draftExcerpt?: string;
}): Promise<MissionAssistantResponse> {
  const raw = await postAi<MissionAssistantResponse>({
    action: 'mission_assistant',
    ...params,
  });
  const validated = validateMissionAssistantResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestWritingAssistance(params: {
  missionId: string;
  draftText: string;
}): Promise<WritingAssistantResponse> {
  const raw = await postAi<WritingAssistantResponse>({
    action: 'writing_assistant',
    ...params,
  });
  const validated = validateWritingAssistantResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestDesignAssistance(params: {
  missionId: string;
  imageDataUrl: string;
  designNotes?: string;
}): Promise<DesignAssistantResponse> {
  const raw = await postAi<DesignAssistantResponse>({
    action: 'design_assistant',
    ...params,
  });
  const validated = validateDesignAssistantResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestWebsiteMentorStep(params: {
  stepNumber: number;
  websiteIdea: string;
  targetAudience: string;
  designStyle: string;
  userCodeOrDraft?: string;
  errorOrQuestion?: string;
  activeFilePath?: string;
}): Promise<WebsiteStepGuide> {
  const raw = await postAi<WebsiteStepGuide>({
    action: 'website_mentor',
    mode: 'step_guide',
    ...params,
  });
  const validated = validateWebsiteStepGuide(raw, params.stepNumber);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestWebsiteFinalReview(params: {
  websiteIdea: string;
  targetAudience: string;
  files: WebsiteFile[];
}): Promise<WebsiteFinalReview> {
  const raw = await postAi<WebsiteFinalReview>({
    action: 'website_mentor',
    mode: 'final_review',
    ...params,
  });
  const validated = validateWebsiteFinalReview(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    reviewedAt: raw.reviewedAt || new Date().toISOString(),
  };
}

export async function requestSkillExplorerRoadmap(params: {
  skillTrack: ExplorerSkillTrack;
  learnerGoal?: string;
}): Promise<SkillExplorerRoadmap> {
  const raw = await postAi<SkillExplorerRoadmap>({
    action: 'skill_explorer',
    mode: 'roadmap',
    ...params,
  });
  const validated = validateSkillExplorerRoadmap(raw, params.skillTrack);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    generatedAt: raw.generatedAt || new Date().toISOString(),
  };
}

export async function requestSkillExplorerFeedback(params: {
  skillTrack: ExplorerSkillTrack;
  learnerGoal?: string;
  challengeSubmission: string;
}): Promise<SkillExplorerFeedback> {
  const raw = await postAi<SkillExplorerFeedback>({
    action: 'skill_explorer',
    mode: 'feedback',
    ...params,
  });
  const validated = validateSkillExplorerFeedback(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestProjectMentorPlan(params: {
  projectIdea: string;
}): Promise<ProjectMentorPlan> {
  const raw = await postAi<ProjectMentorPlan>({
    action: 'project_mentor',
    mode: 'plan',
    ...params,
  });
  const validated = validateProjectMentorPlan(raw, params.projectIdea);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    generatedAt: raw.generatedAt || new Date().toISOString(),
  };
}

export async function requestProjectMentorReview(params: {
  projectIdea: string;
  taskId: string;
  taskTitle: string;
  taskDeliverable: string;
  workSubmission: string;
}): Promise<ProjectMentorReview> {
  const raw = await postAi<ProjectMentorReview>({
    action: 'project_mentor',
    mode: 'review',
    ...params,
  });
  const validated = validateProjectMentorReview(raw, params.taskId);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    reviewedAt: raw.reviewedAt || new Date().toISOString(),
  };
}

export async function requestAdvancedProofCheck(params: {
  projectTitle: string;
  projectBrief: string;
  submissionType: 'text' | 'image';
  textContent?: string;
  imageDataUrl?: string;
}): Promise<AdvancedProofFeedback> {
  const raw = await postAi<AdvancedProofFeedback>({
    action: 'advanced_proof_checker',
    ...params,
  });
  const validated = validateAdvancedProofFeedback(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestEarningRoadmap(params: {
  skills: string;
  enjoyCreating: string;
  experienceLevel: string;
  goalToBuild: string;
  weeklyHours: number;
  preferenceMode: EarningPreferenceMode;
}): Promise<EarningRoadmap> {
  const raw = await postAi<EarningRoadmap>({
    action: 'earning_roadmap',
    ...params,
  });
  const validated = validateEarningRoadmapResponse(raw, params);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    generatedAt: raw.generatedAt || new Date().toISOString(),
  };
}

export async function requestServiceBuilder(params: {
  serviceType: string;
  userSkillSummary: string;
  targetAudienceHint?: string;
}) {
  const raw = await postAi<unknown>({
    action: 'service_builder',
    ...params,
  });
  const validated = validateServiceBuilderResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestDigitalProductMentor(params: {
  productType: string;
  title: string;
  targetBuyer: string;
  problemSolved: string;
  draftOutline: string;
}): Promise<NonNullable<DigitalProductPlan['aiFeedback']>> {
  const raw = await postAi<unknown>({
    action: 'digital_product_mentor',
    ...params,
  });
  const validated = validateDigitalProductMentorResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    reviewedAt: new Date().toISOString(),
  };
}

export async function requestClientCommunication(params: {
  scenario: ClientCommScenario;
  tone: ClientCommTone;
  projectContext: string;
  skillTitle?: string;
}): Promise<Omit<ClientCommunicationDraft, 'id' | 'generatedAt'>> {
  const raw = await postAi<unknown>({
    action: 'client_communication',
    ...params,
  });
  const validated = validateClientCommunicationResponse(raw, {
    scenario: params.scenario,
    tone: params.tone,
  });
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestProposalBuilder(params: {
  projectTitle: string;
  clientType: string;
  requirementsSummary: string;
  deliverablesList: string[];
  timelineText: string;
  quotedPriceInr: number;
  selectedPortfolioSummaries: string[];
}): Promise<ProposalDocument['sections']> {
  const raw = await postAi<unknown>({
    action: 'proposal_builder',
    ...params,
  });
  const validated = validateProposalBuilderResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestBusinessIdeaValidation(params: {
  ideaTitle: string;
  ideaPitch: string;
  targetAudienceHint?: string;
}): Promise<Omit<BusinessIdeaValidation, 'id' | 'generatedAt'>> {
  const raw = await postAi<unknown>({
    action: 'business_idea_validator',
    ...params,
  });
  const validated = validateBusinessIdeaValidationResponse(raw, {
    ideaTitle: params.ideaTitle,
    ideaPitch: params.ideaPitch,
  });
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestBusinessGrowthReview(params: {
  focusArea: string;
  currentServiceOrProduct: string;
  portfolioSummary: string;
  recentFeedbackOrChallenge: string;
}): Promise<Omit<BusinessGrowthReview, 'id' | 'generatedAt'>> {
  const raw = await postAi<unknown>({
    action: 'business_growth_mentor',
    ...params,
  });
  const validated = validateBusinessGrowthReviewResponse(raw, params.focusArea);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return validated.value;
}

export async function requestOpportunityMentor(params: {
  question: string;
  skillSummary: string;
  completedMissionsCount: number;
  portfolioCount: number;
}): Promise<OpportunityMentorResponse> {
  const raw = await postAi<unknown>({
    action: 'opportunity_mentor',
    ...params,
  });
  const validated = validateOpportunityMentorResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    generatedAt: new Date().toISOString(),
  };
}

export async function requestPortfolioAssistant(params: {
  targetRoleHint: string;
  projects: Array<{ id: string; title: string; skillTitle: string; projectDescription: string }>;
}): Promise<PortfolioAssistantResponse> {
  const raw = await postAi<unknown>({
    action: 'portfolio_assistant',
    ...params,
  });
  const validated = validatePortfolioAssistantResponse(raw);
  if (!validated.ok) {
    throw new AiApiError(validated.error, 'INVALID_AI_RESPONSE', 502);
  }
  return {
    ...validated.value,
    generatedAt: new Date().toISOString(),
  };
}

function buildApiHeaders(subscriberId?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (inMemorySessionToken) headers.Authorization = `Bearer ${inMemorySessionToken}`;
  if (inMemoryAuthToken) headers['x-pratibha-auth'] = inMemoryAuthToken;
  if (subscriberId) headers['x-subscriber-id'] = subscriberId;
  return headers;
}

export async function fetchWorkshopsData(subscriberId?: string): Promise<{
  livekitConfigured: boolean;
  sessions: LiveSessionRecord[];
  announcements: LiveSessionAnnouncement[];
  registrations: WorkshopRegistration[];
  questions: PublicModeratedQuestion[];
  caseStudies: ProoffolioCaseStudyRecord[];
  feedback: WorkshopFeedbackEntry[];
}> {
  const res = await fetch('/api/workshops', {
    headers: buildApiHeaders(subscriberId),
    credentials: 'include',
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Could not load PRATIBHA LIVE sessions.');
  }
  return {
    livekitConfigured: Boolean(json.livekitConfigured),
    sessions: json.sessions ?? [],
    announcements: json.announcements ?? [],
    registrations: json.registrations ?? [],
    questions: json.questions ?? [],
    caseStudies: json.caseStudies ?? [],
    feedback: json.feedback ?? [],
  };
}

export async function registerForWorkshop(params: {
  sessionId: string;
  optInReminder: boolean;
  displayName?: string;
  subscriberId?: string;
}): Promise<WorkshopRegistration> {
  const res = await fetch('/api/workshops/register', {
    method: 'POST',
    headers: buildApiHeaders(params.subscriberId),
    credentials: 'include',
    body: JSON.stringify({
      sessionId: params.sessionId,
      optInReminder: params.optInReminder,
      displayName: params.displayName,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Could not register for live session.');
  }
  return json.registration as WorkshopRegistration;
}

export async function requestWorkshopLiveToken(params: {
  sessionId: string;
  displayName?: string;
  subscriberId?: string;
}): Promise<{ token: string; url: string; roomName: string }> {
  const res = await fetch('/api/workshops/live-token', {
    method: 'POST',
    headers: buildApiHeaders(params.subscriberId),
    credentials: 'include',
    body: JSON.stringify({
      sessionId: params.sessionId,
      displayName: params.displayName,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Could not join live stream room.');
  }
  return {
    token: json.token,
    url: json.url,
    roomName: json.roomName,
  };
}

export async function submitWorkshopQuestion(params: {
  sessionId: string;
  questionText: string;
  parentQuestionId?: string | null;
  authorLabel?: string;
  subscriberId?: string;
}): Promise<PublicModeratedQuestion> {
  const res = await fetch('/api/workshops/questions', {
    method: 'POST',
    headers: buildApiHeaders(params.subscriberId),
    credentials: 'include',
    body: JSON.stringify({
      sessionId: params.sessionId,
      questionText: params.questionText,
      parentQuestionId: params.parentQuestionId || undefined,
      authorLabel: params.authorLabel,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Question could not be submitted.');
  }
  return json.question as PublicModeratedQuestion;
}

export async function resubmitWorkshopQuestion(params: {
  questionId: string;
  questionText: string;
  subscriberId?: string;
}): Promise<{
  status: PublicModeratedQuestion['status'];
  questionText: string;
  userExplanation: string | null;
}> {
  const res = await fetch(`/api/workshops/questions/${encodeURIComponent(params.questionId)}`, {
    method: 'PATCH',
    headers: buildApiHeaders(params.subscriberId),
    credentials: 'include',
    body: JSON.stringify({ questionText: params.questionText }),
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Updated question could not be resubmitted.');
  }
  return {
    status: json.status,
    questionText: json.questionText,
    userExplanation: json.userExplanation ?? null,
  };
}

export async function upvoteWorkshopQuestion(params: {
  questionId: string;
  subscriberId?: string;
}): Promise<{ questionId: string; upvotesCount: number; hasUpvoted: boolean }> {
  const res = await fetch(
    `/api/workshops/questions/${encodeURIComponent(params.questionId)}/upvote`,
    {
      method: 'POST',
      headers: buildApiHeaders(params.subscriberId),
      credentials: 'include',
      body: JSON.stringify({}),
    },
  );
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Could not update upvote.');
  }
  return {
    questionId: json.questionId,
    upvotesCount: json.upvotesCount,
    hasUpvoted: Boolean(json.hasUpvoted),
  };
}

export async function reportWorkshopQuestion(params: {
  questionId: string;
  reason?: string;
  subscriberId?: string;
}): Promise<{ reportCount: number }> {
  const res = await fetch(
    `/api/workshops/questions/${encodeURIComponent(params.questionId)}/report`,
    {
      method: 'POST',
      headers: buildApiHeaders(params.subscriberId),
      credentials: 'include',
      body: JSON.stringify({ reason: params.reason }),
    },
  );
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Could not report question.');
  }
  return { reportCount: json.reportCount };
}

export async function submitCaseStudy(params: {
  sessionId?: string | null;
  missionId: string;
  missionTitle: string;
  creatorLabel?: string;
  projectTitle: string;
  wantedToBuild: string;
  skillsUsed: string[];
  problemsFaced: string;
  howSolved: string;
  actuallyCreated: string;
  whatLearned: string;
  improveNext: string;
  supportingEvidence: string;
  creatorPublicPermission: boolean;
  subscriberId?: string;
}): Promise<ProoffolioCaseStudyRecord> {
  const res = await fetch('/api/workshops/case-studies', {
    method: 'POST',
    headers: buildApiHeaders(params.subscriberId),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Case study could not be submitted.');
  }
  return json.caseStudy as ProoffolioCaseStudyRecord;
}

export async function submitWorkshopFeedback(params: {
  sessionId: string;
  clarityRating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  subscriberId?: string;
}): Promise<WorkshopFeedbackEntry> {
  const res = await fetch('/api/workshops/feedback', {
    method: 'POST',
    headers: buildApiHeaders(params.subscriberId),
    credentials: 'include',
    body: JSON.stringify({
      sessionId: params.sessionId,
      clarityRating: params.clarityRating,
      comment: params.comment,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Feedback could not be submitted.');
  }
  return json.feedback as WorkshopFeedbackEntry;
}
