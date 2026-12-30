import type {
  LiveSessionLifecycleStatus,
  OwnerModeratedQuestion,
  ProoffolioCaseStudyRecord,
  PublicModeratedQuestion,
  QuestionAiClassification,
  QuestionFinalStatus,
  QuestionReasonCategory,
  WorkshopCategory,
} from '../types/pratibha.ts';
import { WORKSHOP_CATEGORIES } from '../data/earningHubData.ts';

export interface AiQuestionModerationOutput {
  classification: QuestionAiClassification;
  relevanceScore: number;
  reasonCategory: QuestionReasonCategory;
  privateReasoning: string;
  politeExplanation: string;
}

export interface CaseStudyValidationResult {
  sessionId: string | null;
  missionId: string;
  missionTitle: string;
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
}

export interface CaseStudyAiEvaluation {
  completenessStatus: 'complete' | 'needs_detail' | 'unsupported';
  supportedByProject: boolean;
  feedbackSummary: string;
}

const VALID_CATEGORIES = new Set<WorkshopCategory>(WORKSHOP_CATEGORIES);

const VALID_REASON_CATEGORIES = new Set<QuestionReasonCategory>([
  'relevant_question',
  'beginner_or_short_genuine',
  'unclear_needs_context',
  'repetitive_or_spam',
  'unrelated_promotion',
  'disruptive_or_abusive',
  'off_topic',
]);

export function enforceSafeSignupRole(requestedRole: unknown): 'student' | 'educator' {
  // Owner accounts can NEVER be created via public signup or self-promotion
  return requestedRole === 'educator' ? 'educator' : 'student';
}

export function isExclusiveOwnerAccount(
  user: { email?: string | null; role?: string | null } | null | undefined,
  configuredOwnerEmail: string | null | undefined,
): boolean {
  if (!user || user.role !== 'owner') {
    return false;
  }
  const expectedEmail = configuredOwnerEmail?.trim().toLowerCase() || '';
  const actualEmail = user.email?.trim().toLowerCase() || '';
  return Boolean(expectedEmail && actualEmail && actualEmail === expectedEmail);
}

export function canAccessOwnerConsole(params: {
  hasVerifiedOwnerToken: boolean;
  tokenExpired: boolean;
  tokenRevoked: boolean;
  appUserEmail?: string | null;
  appUserRole?: string | null;
  configuredOwnerEmail?: string | null;
}): boolean {
  if (!params.hasVerifiedOwnerToken || params.tokenExpired || params.tokenRevoked) {
    return false;
  }
  const envOwner = params.configuredOwnerEmail?.trim().toLowerCase() || '';
  const appEmail = params.appUserEmail?.trim().toLowerCase() || '';
  if (params.appUserRole !== undefined && params.appUserRole !== null && params.appUserRole !== 'owner') {
    return false;
  }
  if (envOwner && appEmail && appEmail !== envOwner) {
    return false;
  }
  return true;
}

export function canTransitionLiveSession(
  current: LiveSessionLifecycleStatus,
  action: 'publish' | 'go_live' | 'pause' | 'resume' | 'end',
): { ok: true; nextStatus: LiveSessionLifecycleStatus } | { ok: false; error: string } {
  if (action === 'publish') {
    if (current === 'live' || current === 'paused') {
      return { ok: false, error: 'Cannot revert an active live session back to scheduled.' };
    }
    return { ok: true, nextStatus: 'scheduled' };
  }
  if (action === 'go_live') {
    if (current === 'ended') {
      return { ok: false, error: 'Ended sessions cannot go live again. Create or duplicate a new session.' };
    }
    return { ok: true, nextStatus: 'live' };
  }
  if (action === 'pause') {
    if (current !== 'live') {
      return { ok: false, error: 'Only a live session can be paused.' };
    }
    return { ok: true, nextStatus: 'paused' };
  }
  if (action === 'resume') {
    if (current !== 'paused') {
      return { ok: false, error: 'Only a paused session can be resumed.' };
    }
    return { ok: true, nextStatus: 'live' };
  }
  if (action === 'end') {
    if (current === 'ended') {
      return { ok: false, error: 'This session has already ended.' };
    }
    return { ok: true, nextStatus: 'ended' };
  }
  return { ok: false, error: 'Unsupported live session action.' };
}

export function validateLiveSessionInput(raw: unknown):
  | {
      ok: true;
      value: {
        title: string;
        description: string;
        topic: string;
        category: WorkshopCategory;
        scheduledDate: string;
        scheduledTime: string;
        durationMinutes: number;
        rulesText: string;
        status: 'draft' | 'scheduled';
      };
    }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Session details must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 140) : '';
  const description = typeof obj.description === 'string' ? obj.description.trim().slice(0, 800) : '';
  const topic = typeof obj.topic === 'string' ? obj.topic.trim().slice(0, 140) : '';
  const category =
    typeof obj.category === 'string' && VALID_CATEGORIES.has(obj.category as WorkshopCategory)
      ? (obj.category as WorkshopCategory)
      : null;
  const scheduledDate =
    typeof obj.scheduledDate === 'string' ? obj.scheduledDate.trim().slice(0, 20) : '';
  const scheduledTime =
    typeof obj.scheduledTime === 'string' ? obj.scheduledTime.trim().slice(0, 20) : '';
  const durationMinutes = Number(obj.durationMinutes);
  const rulesText = typeof obj.rulesText === 'string' ? obj.rulesText.trim().slice(0, 800) : '';
  const status = obj.status === 'draft' ? 'draft' : 'scheduled';

  if (title.length < 4) {
    return { ok: false, error: 'Session title must be at least 4 characters.' };
  }
  if (description.length < 10) {
    return { ok: false, error: 'Please write a short description (10+ characters).' };
  }
  if (topic.length < 3) {
    return { ok: false, error: 'Please specify the session topic.' };
  }
  if (!category) {
    return { ok: false, error: 'Please choose a valid PRATIBHA skill category.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) || !/^\d{2}:\d{2}$/.test(scheduledTime)) {
    return { ok: false, error: 'Please set a valid session date (YYYY-MM-DD) and time (HH:MM).' };
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 10 || durationMinutes > 240) {
    return { ok: false, error: 'Duration must be between 10 and 240 minutes.' };
  }

  return {
    ok: true,
    value: {
      title,
      description,
      topic,
      category,
      scheduledDate,
      scheduledTime,
      durationMinutes,
      rulesText:
        rulesText ||
        'Keep questions respectful, topic-related, and free of phone numbers, emails, or promotional links.',
      status,
    },
  };
}

export function validateAiQuestionModerationResult(
  raw: unknown,
): { ok: true; value: AiQuestionModerationOutput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI moderation output must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const rawClass = typeof obj.classification === 'string' ? obj.classification.trim().toUpperCase() : '';
  let classification: QuestionAiClassification | null =
    rawClass === 'APPROVED' || rawClass === 'NEEDS_REVIEW' || rawClass === 'REJECTED'
      ? (rawClass as QuestionAiClassification)
      : null;

  if (!classification) {
    return { ok: false, error: 'Invalid AI moderation classification.' };
  }

  const rawScore = Number(obj.relevanceScore);
  const relevanceScore = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 50;

  const rawReason = typeof obj.reasonCategory === 'string' ? obj.reasonCategory.trim() : '';
  const reasonCategory: QuestionReasonCategory = VALID_REASON_CATEGORIES.has(
    rawReason as QuestionReasonCategory,
  )
    ? (rawReason as QuestionReasonCategory)
    : classification === 'APPROVED'
      ? 'relevant_question'
      : 'unclear_needs_context';

  // Safety rail: never automatically reject beginner/short genuine or uncertain questions; route to Owner Review
  if (
    classification === 'REJECTED' &&
    (reasonCategory === 'beginner_or_short_genuine' ||
      reasonCategory === 'unclear_needs_context' ||
      reasonCategory === 'relevant_question')
  ) {
    classification = 'NEEDS_REVIEW';
  }

  const privateReasoning =
    typeof obj.privateReasoning === 'string' && obj.privateReasoning.trim()
      ? obj.privateReasoning.trim().slice(0, 400)
      : 'Automated relevance and safety evaluation.';

  const politeExplanation =
    classification === 'APPROVED'
      ? ''
      : typeof obj.politeExplanation === 'string' && obj.politeExplanation.trim()
        ? obj.politeExplanation.trim().slice(0, 280)
        : classification === 'NEEDS_REVIEW'
          ? 'Your question is in the host review queue before appearing publicly. You can refine it if needed.'
          : 'Please rephrase your question to focus clearly on the workshop topic without spam, promotional links, or disrespectful language.';

  return {
    ok: true,
    value: {
      classification,
      relevanceScore,
      reasonCategory,
      privateReasoning,
      politeExplanation,
    },
  };
}

export function mapAiClassificationToFinalStatus(
  classification: QuestionAiClassification,
): QuestionFinalStatus {
  if (classification === 'APPROVED') return 'approved';
  if (classification === 'NEEDS_REVIEW') return 'pending';
  return 'rejected';
}

export function sanitizePublicQuestionView(
  question: OwnerModeratedQuestion,
  viewerActorKey: string,
  viewerHasUpvoted: boolean,
): PublicModeratedQuestion | null {
  if (question.finalStatus === 'removed') {
    return null;
  }
  const isMine = Boolean(viewerActorKey && question.actorKey === viewerActorKey);

  // Only approved questions are public; pending/rejected remain strictly private to the author & owner
  if (question.finalStatus !== 'approved' && !isMine) {
    return null;
  }

  return {
    id: question.id,
    sessionId: question.sessionId,
    parentQuestionId: question.parentQuestionId,
    authorLabel: question.authorLabel,
    questionText: question.questionText,
    status: question.finalStatus,
    isPinned: question.isPinned,
    isAnswered: question.isAnswered,
    hostAnswerText: question.hostAnswerText,
    upvotesCount: question.upvotesCount,
    hasUpvoted: viewerHasUpvoted,
    isMine,
    // Expose polite guidance ONLY to the submitting author, NEVER private AI reasoning/scores
    userExplanation: isMine && question.finalStatus !== 'approved' ? question.userExplanation : null,
    createdAt: question.createdAt,
    updatedAt: question.updatedAt,
  };
}

export function validateCaseStudyInput(raw: unknown):
  | { ok: true; value: CaseStudyValidationResult }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Case study submission must be a structured object.' };
  }
  const obj = raw as Record<string, unknown>;
  const sessionId =
    typeof obj.sessionId === 'string' && obj.sessionId.trim() ? obj.sessionId.trim().slice(0, 80) : null;
  const missionId = typeof obj.missionId === 'string' ? obj.missionId.trim().slice(0, 80) : '';
  const missionTitle = typeof obj.missionTitle === 'string' ? obj.missionTitle.trim().slice(0, 120) : '';
  const projectTitle = typeof obj.projectTitle === 'string' ? obj.projectTitle.trim().slice(0, 120) : '';
  const wantedToBuild = typeof obj.wantedToBuild === 'string' ? obj.wantedToBuild.trim().slice(0, 600) : '';
  const problemsFaced = typeof obj.problemsFaced === 'string' ? obj.problemsFaced.trim().slice(0, 700) : '';
  const howSolved = typeof obj.howSolved === 'string' ? obj.howSolved.trim().slice(0, 700) : '';
  const actuallyCreated = typeof obj.actuallyCreated === 'string' ? obj.actuallyCreated.trim().slice(0, 700) : '';
  const whatLearned = typeof obj.whatLearned === 'string' ? obj.whatLearned.trim().slice(0, 600) : '';
  const improveNext = typeof obj.improveNext === 'string' ? obj.improveNext.trim().slice(0, 600) : '';
  const supportingEvidence =
    typeof obj.supportingEvidence === 'string' ? obj.supportingEvidence.trim().slice(0, 500) : '';

  const skillsRaw = Array.isArray(obj.skillsUsed)
    ? obj.skillsUsed
    : typeof obj.skillsUsed === 'string'
      ? obj.skillsUsed.split(',')
      : [];
  const skillsUsed = skillsRaw
    .map((s) => (typeof s === 'string' ? s.trim().slice(0, 50) : ''))
    .filter(Boolean)
    .slice(0, 8);

  const creatorPublicPermission = obj.creatorPublicPermission === true;

  if (!missionId || !missionTitle) {
    return { ok: false, error: 'Please link an actual completed PRATIBHA mission or project.' };
  }
  if (projectTitle.length < 4) {
    return { ok: false, error: 'Please give your case study project a clear title (4+ characters).' };
  }
  if (
    wantedToBuild.length < 10 ||
    problemsFaced.length < 10 ||
    howSolved.length < 10 ||
    actuallyCreated.length < 10 ||
    whatLearned.length < 10 ||
    improveNext.length < 8
  ) {
    return {
      ok: false,
      error:
        'Please complete all reflection fields honestly (what you wanted to build, problems, solution, actual output, learning, and next improvement).',
    };
  }
  if (skillsUsed.length === 0) {
    return { ok: false, error: 'Please list at least one real skill used.' };
  }

  return {
    ok: true,
    value: {
      sessionId,
      missionId,
      missionTitle,
      projectTitle,
      wantedToBuild,
      skillsUsed,
      problemsFaced,
      howSolved,
      actuallyCreated,
      whatLearned,
      improveNext,
      supportingEvidence: supportingEvidence || 'Linked PRATIBHA completed mission submission',
      creatorPublicPermission,
    },
  };
}

export function validateCaseStudyAiEvaluation(
  raw: unknown,
): { ok: true; value: CaseStudyAiEvaluation } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI case study evaluation must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const completenessStatus =
    obj.completenessStatus === 'complete' ||
    obj.completenessStatus === 'needs_detail' ||
    obj.completenessStatus === 'unsupported'
      ? obj.completenessStatus
      : null;

  if (!completenessStatus || typeof obj.supportedByProject !== 'boolean') {
    return { ok: false, error: 'Invalid case study AI check payload.' };
  }
  const feedbackSummary =
    typeof obj.feedbackSummary === 'string' && obj.feedbackSummary.trim()
      ? obj.feedbackSummary.trim().slice(0, 500)
      : 'Reviewed case study structure and alignment with submitted work.';

  return {
    ok: true,
    value: {
      completenessStatus,
      supportedByProject: obj.supportedByProject,
      feedbackSummary,
    },
  };
}

export function canApproveCaseStudyForPublicDisplay(params: {
  caseStudy: Pick<ProoffolioCaseStudyRecord, 'creatorPublicPermission' | 'aiSupportedByProject'>;
}): { ok: true } | { ok: false; error: string } {
  if (!params.caseStudy.creatorPublicPermission) {
    return {
      ok: false,
      error: 'Cannot publish case study publicly without explicit creator display permission.',
    };
  }
  if (!params.caseStudy.aiSupportedByProject) {
    return {
      ok: false,
      error: 'Case study is flagged as unsupported by submitted project details; request revision first.',
    };
  }
  return { ok: true };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildOwnerAnalyticsCsv(params: {
  questions: OwnerModeratedQuestion[];
  caseStudies: ProoffolioCaseStudyRecord[];
  startDate?: string;
  endDate?: string;
}): string {
  const startMs = params.startDate ? Date.parse(`${params.startDate}T00:00:00.000Z`) : null;
  const endMs = params.endDate ? Date.parse(`${params.endDate}T23:59:59.999Z`) : null;

  const inRange = (iso: string) => {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return true;
    if (startMs && Number.isFinite(startMs) && ms < startMs) return false;
    if (endMs && Number.isFinite(endMs) && ms > endMs) return false;
    return true;
  };

  const lines: string[] = [
    ['RecordType', 'ID', 'SessionOrMission', 'AuthorOrCreator', 'TitleOrQuestion', 'Status', 'ScoreOrPermission', 'UpvotesOrNotes', 'CreatedAt']
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const q of params.questions.filter((row) => inRange(row.createdAt))) {
    lines.push(
      [
        'QUESTION',
        q.id,
        q.sessionTitle,
        q.authorLabel,
        q.questionText,
        `${q.finalStatus} (AI: ${q.aiClassification})`,
        `${q.aiRelevanceScore}%`,
        `Upvotes: ${q.upvotesCount} | Answered: ${q.isAnswered ? 'Yes' : 'No'}`,
        q.createdAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  for (const cs of params.caseStudies.filter((row) => inRange(row.createdAt))) {
    lines.push(
      [
        'CASE_STUDY',
        cs.id,
        cs.missionTitle,
        cs.creatorLabel,
        cs.projectTitle,
        cs.ownerStatus,
        cs.creatorPublicPermission ? 'Creator Permission Granted' : 'Private Only',
        cs.aiFeedbackSummary,
        cs.createdAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\n');
}
