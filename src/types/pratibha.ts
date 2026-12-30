export type SkillId = 'canva-poster-design' | 'content-writing';

export type DeviceType = 'phone' | 'laptop';

export type WorkPreference = 'visual-design' | 'writing-storytelling' | 'both';

export type ExperienceLevel = 'complete-beginner' | 'tried-a-little' | 'some-practice';

export type MissionStatus =
  | 'Locked'
  | 'Available'
  | 'In Progress'
  | 'Under Review'
  | 'Needs Improvement'
  | 'Completed';

export type SubmissionFormat = 'image' | 'text' | 'either';

export type ProofVerdict = 'Ready' | 'Almost there' | 'Needs improvement';

export type EarningStatus = 'Pending' | 'Received';

export type AchievementId =
  | 'first-mission-completed'
  | 'first-project-approved'
  | 'first-portfolio-project'
  | 'seven-day-streak'
  | 'first-100-received'
  | 'milestone-1000'
  | 'milestone-10000';

export interface OnboardingAnswers {
  displayName: string;
  interests: string[];
  existingAbilities: string[];
  learningGoal?: string;
  hoursPerDay: number;
  device: DeviceType;
  preferredWorkType: WorkPreference;
  experienceLevel: ExperienceLevel;
}

export interface SkillRecommendation {
  recommendedSkillId: SkillId;
  explanation: string;
  whyReasonable: string;
  firstAction: string;
  generatedAt: string;
}

export interface User {
  id: string;
  displayName: string;
  onboardingAnswers: OnboardingAnswers | null;
  selectedSkillId: SkillId | null;
  recommendation: SkillRecommendation | null;
  createdAt: string;
}

export interface Skill {
  id: SkillId;
  title: string;
  shortTitle: string;
  description: string;
  difficulty: 'Beginner Friendly' | 'Practical Foundation';
  idealFor: string;
  toolsNeeded: string;
}

export interface Mission {
  id: string;
  skillId: SkillId;
  day: number;
  title: string;
  objective: string;
  estimatedMinutes: number;
  instructions: string[];
  deliverable: string;
  submissionFormat: SubmissionFormat;
  acceptanceCriteria: string[];
  guidanceExample: string;
  completionRequirements: string;
  constellationPosition: [number, number, number];
}

export interface ProofFeedback {
  verdict: ProofVerdict;
  summary: string;
  strengths: string[];
  problems?: string[];
  improvements: string[];
  nextSteps: string[];
  completionEligible: boolean;
  portfolioSummary: string;
}

export interface MissionAssistantResponse {
  answer: string;
  hints: string[];
  exampleIdea: string;
  nextStep: string;
}

export interface WritingAssistantResponse {
  overallReadability: string;
  headlineSuggestions: string[];
  grammarIssues: string[];
  unclearSentences: Array<{
    original: string;
    issue: string;
    suggestion: string;
  }>;
  alternativeWording: string[];
}

export interface DesignAssistantResponse {
  overallImpression: string;
  readabilityIssues: string[];
  hierarchyFeedback: string[];
  contrastFeedback: string[];
  layoutSuggestions: string[];
}

export type SubscriptionPlan = 'free' | 'pro';

export type SubscriptionStatus =
  | 'free'
  | 'pending_checkout'
  | 'active'
  | 'payment_failed'
  | 'cancelled'
  | 'expired';

export type PaymentMode = 'live' | 'test';

export interface PaymentHistoryRecord {
  id: string;
  providerPaymentId: string;
  providerSubscriptionId: string;
  amountInr: number;
  status: 'captured' | 'failed' | 'refunded' | 'sandbox_verified';
  mode: PaymentMode;
  description: string;
  recordedAt: string;
  billingCycle?: 'monthly' | 'annual' | null;
  originalAmountInr?: number | null;
  couponCode?: string | null;
  discountPercent?: number | null;
  discountAmountInr?: number | null;
}

export interface UpiPaymentProof {
  id: string;
  subscriberId: string;
  utr: string;
  payerApp: 'PhonePe' | 'Google Pay' | 'Paytm' | 'BHIM / Other UPI';
  payerName: string;
  amountInr: number;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  billingCycle?: 'monthly' | 'annual';
  originalAmountInr?: number;
  couponCode?: string | null;
  discountPercent?: number;
  discountAmountInr?: number;
}

export interface PaymentConfigInfo {
  payeePhone: string;
  payeeName: string;
  upiId: string | null;
  upiUri: string | null;
  razorpayConfigured: boolean;
  razorpayAnnualSubscriptionConfigured?: boolean;
  monthlyPriceInr?: number;
  annualPriceInr?: number;
}

export interface PricingQuote {
  billingCycle: 'monthly' | 'annual';
  planLabel: string;
  durationDays: number;
  originalAmountPaise: number;
  originalAmountInr: number;
  couponCode: string | null;
  discountPercent: number;
  discountAmountPaise: number;
  discountAmountInr: number;
  finalAmountPaise: number;
  finalAmountInr: number;
  couponDescription?: string | null;
  couponEndsAt?: string | null;
}

export interface CouponWithStats {
  id: string;
  code: string;
  discountPercent: number;
  description: string;
  enabled: boolean;
  eligiblePlans: Array<'monthly' | 'annual'>;
  startsAt: string | null;
  endsAt: string | null;
  maxTotalUses: number | null;
  perUserLimit: number | null;
  totalUses: number;
  remainingUses: number | null;
  uniqueCustomers: number;
  monthlyUses: number;
  annualUses: number;
  lastRedeemedAt: string | null;
  totalDiscountGivenInr: number;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRedemptionRecord {
  id: string;
  couponId: string;
  couponCode: string;
  subscriberId: string;
  userId: string | null;
  billingCycle: 'monthly' | 'annual';
  originalAmountInr: number;
  discountPercent: number;
  discountAmountInr: number;
  finalAmountInr: number;
  paymentReference: string;
  paymentProvider: 'razorpay' | 'upi';
  redeemedAt: string;
}

export interface VisitorAnalyticsDailyPoint {
  date: string;
  label: string;
  visitors: number;
  uniqueVisitors: number;
  pageViews: number;
}

export interface VisitorAnalyticsBucketPoint {
  bucket: string;
  label: string;
  visitors: number;
  uniqueVisitors: number;
  pageViews: number;
}

export interface VisitorAnalyticsSnapshot {
  range: {
    preset: 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';
    startDate: string;
    endDate: string;
    timezone: string;
  };
  kpis: {
    activeVisitorsNow: number;
    totalVisitors: number;
    uniqueVisitors: number;
    visitorsToday: number;
    visitorsLast7d: number;
    visitorsLast30d: number;
    totalPageViews: number;
    avgSessionDurationSeconds: number;
    rangeVisitors: number;
    rangeUniqueVisitors: number;
    rangePageViews: number;
    rangeAvgSessionDurationSeconds: number;
  };
  dailySeries: VisitorAnalyticsDailyPoint[];
  weeklySeries: VisitorAnalyticsBucketPoint[];
  monthlySeries: VisitorAnalyticsBucketPoint[];
  trafficSources: Array<{
    source: 'google' | 'direct' | 'referral' | 'social';
    label: string;
    visitors: number;
    sharePercent: number;
  }>;
  topPages: Array<{
    path: string;
    pageViews: number;
    uniqueVisitors: number;
  }>;
  devices: Array<{
    device: 'desktop' | 'mobile' | 'tablet';
    label: string;
    visitors: number;
    sharePercent: number;
  }>;
  countries: Array<{
    countryCode: string;
    countryName: string;
    visitors: number;
    sharePercent: number;
  }>;
  geoConfigured: boolean;
  dataPolicy: {
    activeWindowMinutes: number;
    excludesBots: boolean;
    excludesOwnerTraffic: boolean;
    storesPersonalIdentity: boolean;
    geoSource: 'cdn_header' | 'unavailable';
  };
  generatedAt: string;
}

export interface OwnerAuthState {
  requiresSetup: boolean;
  envManaged: boolean;
  ownerEmailConfigured?: boolean;
  ownerInitialized?: boolean;
  livekitConfigured?: boolean;
  accessDeniedForCurrentUser?: boolean;
  authenticatedOwner?: {
    email: string;
    displayName: string;
    role: 'owner';
  } | null;
}

export interface OwnerSubscriberSummary {
  subscriberId: string;
  userId?: string | null;
  accountId?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  plan: SubscriptionPlan;
  billingCycle?: 'monthly' | 'annual' | null;
  status: SubscriptionStatus;
  displayStatus?: 'ACTIVE' | 'EXPIRED' | 'PENDING' | 'FREE';
  mode: PaymentMode;
  hasProAccess: boolean;
  provider: 'razorpay' | 'upi';
  currentPeriodStart?: string | null;
  currentPeriodEnd: string | null;
  nextBillingAt: string | null;
  remainingMs?: number;
  hasPendingPayment?: boolean;
  verifiedPaymentsCount: number;
  totalCapturedInr: number;
  updatedAt: string;
}

export type LiveSessionLifecycleStatus = 'draft' | 'scheduled' | 'live' | 'paused' | 'ended';

export type QuestionAiClassification = 'APPROVED' | 'NEEDS_REVIEW' | 'REJECTED';

export type QuestionFinalStatus = 'pending' | 'approved' | 'rejected' | 'removed';

export type QuestionReasonCategory =
  | 'relevant_question'
  | 'beginner_or_short_genuine'
  | 'unclear_needs_context'
  | 'repetitive_or_spam'
  | 'unrelated_promotion'
  | 'disruptive_or_abusive'
  | 'off_topic';

export type ClassroomRole = 'host' | 'moderator' | 'participant';
export type ClassroomChatMode = 'everyone' | 'host_only' | 'disabled';
export type ClassroomAdmitStatus = 'waiting' | 'admitted' | 'denied';

export interface LiveSessionRecord {
  id: string;
  title: string;
  description: string;
  topic: string;
  category: WorkshopCategory;
  hostName: string;
  scheduledDate: string;
  scheduledTime: string;
  scheduledAtLabel: string;
  durationMinutes: number;
  rulesText: string;
  status: LiveSessionLifecycleStatus;
  livekitRoomName: string;
  waitingRoomEnabled?: boolean;
  allowSelfUnmute?: boolean;
  allowParticipantCamera?: boolean;
  chatMode?: ClassroomChatMode;
  recordingNotice?: string;
  peakConcurrentCount?: number;
  startedAt: string | null;
  pausedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClassroomParticipant {
  participantId: string;
  displayName: string;
  role: ClassroomRole;
  isConnected: boolean;
  admittedStatus: ClassroomAdmitStatus;
  micEnabled: boolean;
  micMutedByHost: boolean;
  canSpeakOverride: boolean;
  camEnabled: boolean;
  cameraRestricted: boolean;
  isSpeaking: boolean;
  handRaised: boolean;
  handRaisedAt: string | null;
  chatMutedUntil: string | null;
  chatMutedPermanently: boolean;
  invitedToSpeakAt: string | null;
  unmuteRequestedAt: string | null;
  camOffRequestedAt: string | null;
  joinedAt: string | null;
  attendanceSeconds: number;
  isSelf?: boolean;
}

export interface ClassroomChatMessage {
  id: string;
  sessionId: string;
  senderParticipantId: string;
  senderName: string;
  senderRole: ClassroomRole;
  messageText: string;
  messageType: 'chat' | 'announcement';
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: string;
}

export interface ClassroomMessageReport {
  id: string;
  sessionId: string;
  messageId: string;
  messageText: string;
  senderName: string;
  senderParticipantId: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'dismissed' | 'actioned';
  createdAt: string;
}

export interface ClassroomModerationLogEntry {
  id: string;
  sessionId: string;
  moderatorName: string;
  moderatorRole: ClassroomRole;
  action: string;
  targetName: string | null;
  details: string;
  createdAt: string;
}

export interface ClassroomRoomSettings {
  waitingRoomEnabled: boolean;
  allowSelfUnmute: boolean;
  allowParticipantCamera: boolean;
  chatMode: ClassroomChatMode;
  recordingNotice: string;
}

export interface ClassroomSnapshot {
  session: LiveSessionRecord;
  livekitConfigured: boolean;
  settings: ClassroomRoomSettings;
  self: ClassroomParticipant;
  participants: ClassroomParticipant[];
  waitingParticipants: ClassroomParticipant[];
  raisedHandsQueue: ClassroomParticipant[];
  messages: ClassroomChatMessage[];
  announcements: LiveSessionAnnouncement[];
  reports: ClassroomMessageReport[];
  moderationLogs: ClassroomModerationLogEntry[];
  stats: {
    activeParticipantCount: number;
    peakConcurrentCount: number;
    totalJoinedCount: number;
    chatMessagesCount: number;
    raisedHandsCount: number;
    openReportsCount: number;
  };
}

export interface LiveSessionAnnouncement {
  id: string;
  sessionId: string;
  message: string;
  pinned: boolean;
  createdAt: string;
}

export interface PublicModeratedQuestion {
  id: string;
  sessionId: string;
  parentQuestionId: string | null;
  authorLabel: string;
  questionText: string;
  status: QuestionFinalStatus;
  isPinned: boolean;
  isAnswered: boolean;
  hostAnswerText: string | null;
  upvotesCount: number;
  hasUpvoted: boolean;
  isMine: boolean;
  userExplanation: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerModeratedQuestion {
  id: string;
  sessionId: string;
  sessionTitle: string;
  parentQuestionId: string | null;
  actorKey: string;
  authorLabel: string;
  questionText: string;
  aiClassification: QuestionAiClassification;
  aiRelevanceScore: number;
  aiReasonCategory: QuestionReasonCategory;
  aiPrivateNotes: string;
  userExplanation: string | null;
  finalStatus: QuestionFinalStatus;
  ownerOverride: boolean;
  isPinned: boolean;
  isAnswered: boolean;
  hostAnswerText: string | null;
  upvotesCount: number;
  reportCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ModerationHistoryEntry {
  id: string;
  questionId: string;
  sessionId: string;
  actorRole: 'ai' | 'owner';
  action: string;
  previousStatus: string;
  newStatus: string;
  note: string;
  createdAt: string;
}

export interface LiveSessionParticipantSummary {
  id: string;
  sessionId: string;
  actorKey: string;
  displayName: string;
  optInReminder: boolean;
  mutedUntil: string | null;
  removedAt: string | null;
  mutedReason: string | null;
  registeredAt: string;
  lastSeenAt: string;
}

export interface ProoffolioCaseStudyRecord {
  id: string;
  sessionId: string | null;
  missionId: string;
  missionTitle: string;
  creatorLabel: string;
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
  aiCompletenessStatus: 'complete' | 'needs_detail' | 'unsupported';
  aiFeedbackSummary: string;
  aiSupportedByProject: boolean;
  ownerStatus: 'private' | 'approved_public' | 'needs_revision';
  ownerReviewNote: string | null;
  isMine?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerPlatformOverview {
  totalRegisteredUsers: number;
  activeUsers7d: number;
  freeUsersCount: number;
  proSubscribersCount: number;
  totalLiveSessions: number;
  upcomingLiveSessions: number;
  activeLiveNowCount: number;
  questionsReceived: number;
  questionsApprovedByAi: number;
  questionsNeedsReview: number;
  questionsRejectedOrFlagged: number;
  popularSkills: Array<{ skillId: string; submissionsCount: number; learnersCount: number }>;
  popularMissions: Array<{ missionId: string; submissionsCount: number; readyCount: number }>;
  feedbackAndReports: Array<{
    id: string;
    source: 'testing_feedback' | 'question_report' | 'workshop_feedback';
    authorLabel: string;
    summary: string;
    createdAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    type: string;
    summary: string;
    createdAt: string;
  }>;
}

export interface OwnerAnalyticsSummary {
  mostAskedQuestions: Array<{
    id: string;
    questionText: string;
    sessionTitle: string;
    upvotesCount: number;
    isAnswered: boolean;
  }>;
  popularLiveSessions: Array<{
    sessionId: string;
    title: string;
    category: string;
    registrationsCount: number;
    questionsCount: number;
    avgRating: number | null;
  }>;
  commonBeginnerDifficulties: Array<{ label: string; count: number }>;
  mostRequestedSkills: Array<{ label: string; count: number }>;
  questionsWaitingReview: number;
  caseStudiesSubmitted: number;
  caseStudiesApprovedPublic: number;
  satisfactionAvgRating: number | null;
  satisfactionResponsesCount: number;
}

export interface OwnerAuditLogEntry {
  id: string;
  actorEmail: string;
  actionType: string;
  targetType: string;
  targetId: string;
  detailsSummary: string;
  createdAt: string;
}

export interface OwnerDashboardData {
  payoutPhone: string;
  payeeName: string;
  upiId: string | null;
  razorpayConfigured: boolean;
  envManaged: boolean;
  ownerEmail: string | null;
  sessionExpiresAt: string;
  serverTime?: string;
  livekitConfigured: boolean;
  livekitUrl: string | null;
  verifiedRevenueInr: number;
  capturedPaymentsCount: number;
  activeProCount: number;
  pendingUpiCount: number;
  approvedUpiCount: number;
  rejectedUpiCount: number;
  totalSubscribers: number;
  upiProofs: UpiPaymentProof[];
  subscribers: OwnerSubscriberSummary[];
  overview: OwnerPlatformOverview;
  liveSessions: LiveSessionRecord[];
  announcements: LiveSessionAnnouncement[];
  participants: LiveSessionParticipantSummary[];
  questions: OwnerModeratedQuestion[];
  moderationHistory: ModerationHistoryEntry[];
  caseStudies: ProoffolioCaseStudyRecord[];
  analytics: OwnerAnalyticsSummary;
  auditLogs: OwnerAuditLogEntry[];
  courseSupportTickets?: MasterclassSupportTicket[];
}

export interface MasterclassPublicOverview {
  courseTitle: string;
  tagline: string;
  summary: string;
  durationDays: number;
  monthlyPriceInr: number;
  outcomes: string[];
  accessGranted: boolean;
  accessRole: 'free' | 'pro' | 'owner';
  subscriptionStatus: SubscriptionStatus;
}

export interface MasterclassLessonStep {
  id: string;
  stepNumber: number;
  toolName: string;
  actionTitle: string;
  exactClicks: string;
  typeOrPaste?: string;
  expectedResult: string;
}

export interface MasterclassQuizQuestionPublic {
  id: string;
  question: string;
  options: string[];
}

export interface MasterclassDayLesson {
  dayNumber: number;
  phase: 'Foundations' | 'Build & Refine' | 'Testing & Publishing' | 'Client Delivery';
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  summary: string;
  whatYouNeed: string[];
  diagramSteps?: Array<{ stage: string; role: string; detail: string }>;
  steps: MasterclassLessonStep[];
  examplePromptBlock?: { label: string; promptText: string };
  securityWarnings: string[];
  practicalTask: {
    title: string;
    instructions: string;
    deliverableHint: string;
  };
  interactiveToolId?:
    | 'day3_prompt_gen'
    | 'day6_design_review'
    | 'day8_testing_checklist'
    | 'day9_final_review'
    | 'day12_client_brief'
    | 'day14_client_feedback'
    | 'day15_final_project';
  quiz: MasterclassQuizQuestionPublic[];
}

export interface PromptMyWebsiteTemplate {
  id: string;
  categoryNumber: number;
  categoryTitle: string;
  whenToUse: string;
  requiredInfo: string[];
  editableTemplate: string;
}

export interface MasterclassQuizResult {
  dayNumber: number;
  score: number;
  total: number;
  passed: boolean;
  completedAt: string;
  feedback: Array<{
    questionId: string;
    correct: boolean;
    selectedIndex: number;
    correctIndex: number;
    explanation: string;
  }>;
}

export interface MasterclassClientFeedbackForm {
  clientNameOrType: string;
  whatWorkedWell: string;
  requestedChanges: string;
  mustFixBeforeLaunch: string;
  futureImprovements: string;
  aiActionPlan?: {
    summary: string;
    priorityFixes: string[];
    revisionPromptForAi: string;
    politeClientReply: string;
  };
}

export interface MasterclassFinalProjectPayload {
  websiteConcept: string;
  projectBrief: string;
  originalPrompts: string;
  websitePreviewNotes: string;
  testedFunctionality: string;
  githubRepoUrl: string;
  liveDeploymentUrl: string;
  finalScreenshotNotes: string;
  projectExplanation: string;
}

export interface MasterclassFinalEvaluation {
  verdict: ProofVerdict;
  summary: string;
  verifiedStrengths: string[];
  missingOrIncomplete: string[];
  honestCaseStudyDraft: {
    projectTitle: string;
    wantedToBuild: string;
    problemsFaced: string;
    howSolved: string;
    actuallyCreated: string;
    whatLearned: string;
    improveNext: string;
  };
  reviewedAt: string;
}

export interface MasterclassProgressState {
  currentDay: number;
  completedDays: number[];
  completedStepsByDay: Record<number, string[]>;
  completedTaskDays: number[];
  quizResultsByDay: Record<number, MasterclassQuizResult>;
  testingChecklist: Record<string, boolean>;
  clientFeedback: MasterclassClientFeedbackForm;
  finalProject: MasterclassFinalProjectPayload;
  finalEvaluation: MasterclassFinalEvaluation | null;
  publishedCaseStudyId: string | null;
  updatedAt: string;
}

export interface MasterclassMentorResponse {
  actionType: 'explain_again' | 'completed_step' | 'stuck' | 'generate_prompt' | 'check_progress';
  toolToOpen: string;
  whatToClick: string;
  textToCopyOrPaste: string;
  expectedOutcome: string;
  mentorGuidance: string;
  nextStepInstruction: string;
}

export interface MasterclassSupportTicket {
  id: string;
  actorKey: string;
  learnerLabel: string;
  learnerEmail: string;
  dayNumber: number;
  lessonTitle: string;
  question: string;
  aiAttemptedAnswer: string;
  status: 'waiting_for_owner' | 'answered';
  ownerReply: string | null;
  repliedByEmail: string | null;
  repliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}


export interface SubscriptionState {
  subscriberId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  mode: PaymentMode;
  isLiveSubscription: boolean;
  livePaymentsConfigured: boolean;
  hasProAccess: boolean;
  monthlyPriceInr: number;
  annualPriceInr?: number;
  billingCycle?: 'monthly' | 'annual' | null;
  lastCouponCode?: string | null;
  provider: 'razorpay' | 'upi';
  providerSubscriptionId: string | null;
  nextBillingAt: string | null;
  currentPeriodStart?: string | null;
  currentPeriodEnd: string | null;
  cancelAtCycleEnd: boolean;
  lastError: string | null;
  paymentHistory: PaymentHistoryRecord[];
  pendingUpiProof?: UpiPaymentProof | null;
  serverTime?: string;
  remainingMs?: number;
  updatedAt: string;
}

export interface WebsiteFile {
  path: string;
  language: 'html' | 'css' | 'javascript' | 'text';
  content: string;
  updatedAt: string;
}

export interface WebsiteVersionSnapshot {
  id: string;
  label: string;
  savedAt: string;
  files: WebsiteFile[];
}

export interface WebsiteFinalReview {
  verdict: ProofVerdict;
  summary: string;
  strengths: string[];
  improvements: string[];
  readinessChecklist: string[];
  reviewedAt: string;
}

export interface WebsiteStepGuide {
  stepNumber: number;
  stepTitle: string;
  explanation: string;
  keyConcept: string;
  codeSnippet: string;
  codeWalkthrough: string;
  checklist: string[];
  debugOrDesignTip: string;
  portfolioTakeaway: string;
}

export interface WebsiteProjectState {
  websiteIdea: string;
  targetAudience: string;
  designStyle: string;
  completedSteps: number[];
  stepNotes: Record<number, string>;
  stepGuides: Record<number, WebsiteStepGuide>;
  files: WebsiteFile[];
  activeFilePath: string;
  versions: WebsiteVersionSnapshot[];
  finalReview: WebsiteFinalReview | null;
  certificateIssuedAt: string | null;
  updatedAt: string;
}

export type ExplorerSkillTrack =
  | 'Website development'
  | 'Graphic design'
  | 'UI/UX design'
  | 'Video editing'
  | 'Content writing'
  | 'Digital marketing'
  | 'Basic app development'
  | 'AI productivity'
  | 'Automation';

export interface SkillExplorerRoadmap {
  skillTrack: ExplorerSkillTrack;
  overview: string;
  lessons: Array<{
    title: string;
    summary: string;
    assignment: string;
    deliverable: string;
  }>;
  skillChallenge: {
    title: string;
    brief: string;
    successCriteria: string[];
  };
  finalProject: {
    title: string;
    description: string;
    portfolioOutcome: string;
  };
  generatedAt: string;
}

export interface SkillExplorerFeedback {
  verdict: ProofVerdict;
  summary: string;
  strengths: string[];
  improvements: string[];
  nextAction: string;
}

export interface ProjectMentorTask {
  id: string;
  title: string;
  explanation: string;
  skillsNeeded: string[];
  deliverable: string;
  completed: boolean;
}

export interface ProjectMentorPlan {
  projectTitle: string;
  ideaSummary: string;
  recommendedSkills: string[];
  recommendedTools?: string[];
  roadmapSummary: string;
  tasks: ProjectMentorTask[];
  generatedAt: string;
}

export interface ProjectMentorReview {
  taskId: string;
  verdict: ProofVerdict;
  summary: string;
  strengths: string[];
  improvements: string[];
  nextStep: string;
  reviewedAt: string;
}

export interface AdvancedProofFeedback {
  verdict: ProofVerdict;
  overallSummary: string;
  qualityReview: string;
  accuracyReview: string;
  designReview: string;
  creativityReview: string;
  completenessReview: string;
  improvementsNeeded: string[];
  nextSteps: string[];
  completionEligible: boolean;
}

export interface Submission {
  id: string;
  missionId: string;
  skillId: SkillId;
  submissionType: 'image' | 'text';
  content: string; // Text body or summary reference when asset is in IndexedDB
  assetId?: string; // IndexedDB asset key for uploaded image
  fileName?: string;
  mimeType?: string;
  version: number;
  verdict: ProofVerdict;
  feedback: ProofFeedback;
  createdAt: string;
}

export interface MissionDraft {
  missionId: string;
  textContent: string;
  assetId?: string;
  fileName?: string;
  mimeType?: string;
  updatedAt: string;
}

export interface PortfolioProject {
  id: string;
  missionId: string;
  submissionId: string;
  title: string;
  skillId: SkillId;
  skillTitle: string;
  projectDescription: string;
  aiFeedbackSummary: string;
  submissionType: 'image' | 'text';
  textContent?: string;
  assetId?: string;
  completionDate: string;
  visibility: 'private' | 'preview-ready';
}

export type EarningEntryType = 'income' | 'expense' | 'refund';
export type RevenueSourceType = 'service' | 'digital-product' | 'other';

export interface Earning {
  id: string;
  amount: number;
  category: string;
  date: string;
  status: EarningStatus;
  description: string;
  createdAt: string;
  entryType?: EarningEntryType;
  revenueSource?: RevenueSourceType;
  projectId?: string;
  projectName?: string;
}

export type EarningHubTabId =
  | 'journey'
  | 'academy'
  | 'services'
  | 'products'
  | 'opportunities'
  | 'comms'
  | 'proposals'
  | 'pricing'
  | 'projects'
  | 'growth'
  | 'live';

export type EarningPreferenceMode = 'freelancing' | 'digital-products' | 'services' | 'business-building';

export interface EarningRoadmapWeek {
  week: string;
  focusTitle: string;
  learningActivities: string[];
  deliverable: string;
}

export interface EarningRoadmap {
  skills: string;
  enjoyCreating: string;
  experienceLevel: string;
  goalToBuild: string;
  weeklyHours: number;
  preferenceMode: EarningPreferenceMode;
  summary: string;
  weeks: EarningRoadmapWeek[];
  nextOpportunityPrep: string;
  disclaimer: string;
  generatedAt: string;
}

export interface ServicePackageDraft {
  id: string;
  serviceType: string;
  title: string;
  problemSolved: string;
  targetAudience: string;
  deliverable: string;
  includedItems: string[];
  excludedItems: string[];
  deliveryTimeline: string;
  pricingFactors: string;
  requiredTools: string[];
  portfolioAngle: string;
  createdAt: string;
}

export interface DigitalProductPlan {
  id: string;
  productType: string;
  title: string;
  targetBuyer: string;
  problemSolved: string;
  completedStepIds: string[];
  aiFeedback?: {
    originalityAssessment: string;
    improvementChecklist: string[];
    publishingReadinessNotes: string[];
    policyReminders: string[];
    nextStep: string;
    reviewedAt: string;
  };
  updatedAt: string;
}

export type OpportunityListingType = 'educational-example' | 'verified-opportunity';

export interface OpportunityListing {
  id: string;
  listingType: OpportunityListingType;
  title: string;
  channel: string;
  requiredSkillIds: SkillId[];
  minCompletedMissions: number;
  minPortfolioCount: number;
  minExperience: ExperienceLevel;
  recommendedHoursPerDay: number;
  deviceRequirement: 'any' | DeviceType;
  summary: string;
  deliverableExample: string;
  typicalBeginnerRangeInr: string;
  safetyNote: string;
}

export interface OpportunityMatchResult {
  listing: OpportunityListing;
  qualified: boolean;
  readinessLabel: 'Ready to explore' | 'Almost qualified' | 'Build foundation first';
  matchScore: number;
  matchReasons: string[];
  missingRequirements: string[];
}

export type ClientCommScenario =
  | 'First introduction message'
  | 'Asking clarifying questions'
  | 'Sending a project proposal'
  | 'Explaining pricing clearly'
  | 'Sending work updates'
  | 'Handling feedback and revisions'
  | 'Delivering final files'
  | 'Polite follow-up';

export type ClientCommTone = 'Professional' | 'Friendly' | 'Short and direct' | 'Formal';

export interface ClientCommunicationDraft {
  id: string;
  scenario: ClientCommScenario;
  tone: ClientCommTone;
  subjectLine: string;
  messageBody: string;
  keyChecklist: string[];
  safetyReminder: string;
  generatedAt: string;
}

export interface ProposalDocument {
  id: string;
  projectTitle: string;
  clientType: string;
  requirementsSummary: string;
  deliverablesList: string[];
  timelineText: string;
  quotedPriceInr: number;
  selectedPortfolioIds: string[];
  sections: {
    overview: string;
    understandingRequirements: string;
    proposedSolution: string;
    deliverables: string[];
    timelineMilestones: string[];
    pricingBreakdown: string;
    portfolioProof: string[];
    nextSteps: string;
  };
  createdAt: string;
}

export interface PricingEstimateInput {
  hoursRequired: number;
  complexity: 'basic' | 'standard' | 'advanced';
  toolsCostInr: number;
  extraExpensesInr: number;
  revisionsIncluded: number;
  experienceLevel: 'beginner' | 'intermediate' | 'experienced';
}

export interface PricingEstimateResult {
  baseHourlyRateInr: number;
  complexityMultiplier: number;
  laborValueInr: number;
  revisionBufferInr: number;
  directCostsInr: number;
  minimumBreakEvenInr: number;
  suggestedLowInr: number;
  suggestedHighInr: number;
  estimatedGrossInr: number;
  estimatedExpensesInr: number;
  estimatedNetProfitBeforeTaxInr: number;
  effectiveHourlyProfitInr: number;
  disclaimer: string;
}

export type ClientProjectStatus =
  | 'Idea'
  | 'Planning'
  | 'In Progress'
  | 'Under Review'
  | 'Delivered'
  | 'Completed';

export interface ClientProjectTask {
  id: string;
  title: string;
  done: boolean;
}

export interface ClientProject {
  id: string;
  projectName: string;
  clientLabel: string;
  requirementsSummary: string;
  deliverablesSummary: string;
  status: ClientProjectStatus;
  deadline: string;
  tasks: ClientProjectTask[];
  revisionsUsed: number;
  revisionsAllowed: number;
  agreedAmountInr: number;
  paymentStatus: 'Unpaid' | 'Partial' | 'Paid';
  privateNotes: string;
  updatedAt: string;
}

export interface BusinessIdeaValidation {
  id: string;
  ideaTitle: string;
  ideaPitch: string;
  problemAnalysis: string;
  targetAudience: string;
  existingAlternatives: string[];
  requiredSkillsAndResources: string[];
  potentialDifficulties: string[];
  lowCostValidationExperiments: string[];
  basicBusinessModel: string;
  possibleRevenuePaths: string[];
  cautionNote: string;
  generatedAt: string;
}

export interface BusinessGrowthReview {
  id: string;
  focusArea: string;
  diagnosisSummary: string;
  unclearOfferings: string[];
  portfolioGaps: string[];
  workflowImprovements: string[];
  nextRecommendedMilestone: string;
  generatedAt: string;
}

export interface OpportunityMentorResponse {
  answer: string;
  recommendedChannels: string[];
  readinessChecklist: string[];
  scamCheckTip: string;
  nextAction: string;
  generatedAt: string;
}

export interface PortfolioAssistantResponse {
  rolePositioning: string;
  polishedDescriptions: Array<{
    projectId: string;
    title: string;
    clientReadySummary: string;
  }>;
  missingCaseStudyDetails: string[];
  safetyChecklist: string[];
  generatedAt: string;
}

export type WorkshopCategory =
  | 'Freelancing fundamentals'
  | 'Portfolio building'
  | 'Client communication'
  | 'Digital product creation'
  | 'Pricing basics'
  | 'Real project walkthroughs'
  | 'Ethical monetization';

export interface WorkshopSession {
  id: string;
  title: string;
  category: WorkshopCategory;
  hostRole: string;
  scheduledAtLabel: string;
  durationMinutes: number;
  level: 'Beginner' | 'All Levels';
  learningOutcomes: string[];
  description: string;
}

export interface WorkshopRegistration {
  sessionId: string;
  optInReminder: boolean;
  registeredAt: string;
  mutedUntil?: string | null;
  removedAt?: string | null;
  mutedReason?: string | null;
}

export interface WorkshopQuestion {
  id: string;
  sessionId: string;
  authorLabel: string;
  questionText: string;
  status: 'accepted' | 'moderated';
  createdAt: string;
}

export interface WorkshopFeedbackEntry {
  id: string;
  sessionId: string;
  clarityRating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string;
}

export interface EarningHubWorkspaceData {
  completedAcademyLessons: string[];
  roadmap: EarningRoadmap | null;
  services: ServicePackageDraft[];
  digitalProducts: DigitalProductPlan[];
  commDrafts: ClientCommunicationDraft[];
  proposals: ProposalDocument[];
  clientProjects: ClientProject[];
  ideaValidations: BusinessIdeaValidation[];
  growthReviews: BusinessGrowthReview[];
}

export interface Achievement {
  id: AchievementId;
  title: string;
  description: string;
  unlockedAt: string | null;
}

export interface FocusSession {
  id: string;
  missionId: string;
  missionTitle: string;
  plannedMinutes: number;
  completedMinutes: number;
  completed: boolean;
  startedAt: string;
  endedAt: string;
}

export interface AppPreferences {
  theme: 'dark' | 'light';
  reducedMotion: boolean;
  prefer2DConstellation: boolean;
}

export interface ProWorkspaceData {
  websiteProject: WebsiteProjectState;
  explorerRoadmaps: Partial<Record<ExplorerSkillTrack, SkillExplorerRoadmap>>;
  explorerChallengeFeedback: Partial<Record<ExplorerSkillTrack, SkillExplorerFeedback>>;
  explorerLessonProgress: Partial<Record<ExplorerSkillTrack, string[]>>;
  projectPlans: ProjectMentorPlan[];
  projectTaskReviews: Record<string, ProjectMentorReview>;
}

export interface PratibhaState {
  user: User | null;
  drafts: Record<string, MissionDraft>;
  submissions: Submission[];
  portfolioProjects: PortfolioProject[];
  earnings: Earning[];
  achievements: Achievement[];
  focusSessions: FocusSession[];
  preferences: AppPreferences;
  proWorkspace?: ProWorkspaceData;
  earningHub?: EarningHubWorkspaceData;
}

export interface AuthUser {
  id: string;
  accountId: string;
  email: string;
  displayName: string;
  role: 'student' | 'educator' | 'owner';
  subscriberId: string;
  createdAt: string;
  updatedAt: string;
}

export type RecoveryCodeStatus = 'active' | 'used' | 'revoked';

export interface AccountRecoveryStatus {
  accountId: string;
  recoveryStatus: RecoveryCodeStatus;
  recoveryGeneratedAt: string | null;
  recoveryUsedAt: string | null;
  recoveryVersion: number;
  resetEventsCount: number;
  lastResetAt: string | null;
}

export type SyncStatus = 'local-only' | 'syncing' | 'synced' | 'sync-error';

export interface TestingFeedbackPayload {
  testerName: string;
  testerRole: 'Student' | 'Teacher / School Coordinator' | 'Parent' | 'Internal QA';
  workedWell: string;
  feltConfusing: string;
  bugsEncountered: string;
  aiFeedbackHelpful: string;
  studentsWouldUse: string;
  schoolsWouldAdopt: string;
}

// ==========================================
// PRATIBHA PULSE — Retention & Notifications
// ==========================================

export type PulseCategory =
  | 'reminder'
  | 'learning'
  | 'achievement'
  | 'project'
  | 'subscription'
  | 'challenge'
  | 'announcement';

export type PulseChannel = 'in_app' | 'push' | 'email';

export type PulseFrequency = 'smart' | 'daily' | 'weekly';

export type PulseDeliveryStatus = 'sent' | 'failed' | 'skipped';

export type PulseAudience = 'all' | 'pro' | 'free' | 'inactive_2d' | 'inactive_5d' | 'inactive_7d';

export interface PulseNotification {
  id: string;
  category: PulseCategory;
  title: string;
  body: string;
  targetUrl: string | null;
  readAt: string | null;
  clickedAt: string | null;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface PulsePreferences {
  remindersEnabled: boolean;
  reminderFrequency: PulseFrequency;
  inAppEnabled: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
  learningEnabled: boolean;
  achievementEnabled: boolean;
  promotionalEnabled: boolean;
  subscriptionEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  timezone: string;
  unsubscribedEmail: boolean;
  lastMeaningfulActivityAt: string | null;
  updatedAt: string;
}

export interface PulseChannelReadiness {
  inApp: {
    configured: boolean;
    note: string;
  };
  push: {
    configured: boolean;
    publicKey: string | null;
    note: string;
  };
  email: {
    configured: boolean;
    note: string;
  };
  scheduler: {
    running: boolean;
    intervalMinutes: number;
    lastRunAt: string | null;
    lastRunSummary: {
      inactivitySent: number;
      inactivitySkipped: number;
      renewalSent: number;
    } | null;
  };
}

export interface PulseCampaignRecord {
  id: string;
  title: string;
  body: string;
  category: PulseCategory;
  targetUrl: string | null;
  audience: PulseAudience;
  sendPush: boolean;
  sendEmail: boolean;
  status: 'sent' | 'partial' | 'scheduled' | 'failed';
  createdBy: string;
  totalTargeted: number;
  totalSent: number;
  totalFailed: number;
  createdAt: string;
}

export interface PulseDeliveryLogRecord {
  id: string;
  notificationId: string | null;
  recipientMasked: string;
  category: PulseCategory | null;
  title: string | null;
  channel: PulseChannel;
  status: PulseDeliveryStatus;
  errorCode: string | null;
  errorMessage: string | null;
  campaignId: string | null;
  sentAt: string;
}

export interface PulseOwnerOverviewData {
  metrics: {
    totalUsersTracked: number;
    totalSent: number;
    totalDelivered: number;
    totalFailed: number;
    totalSkipped: number;
    totalClicked: number;
    clickThroughRatePercent: number;
    pushOptInCount: number;
    pushOptInRatePercent: number;
    emailOptInCount: number;
    emailOptInRatePercent: number;
    remindersOptInCount: number;
    remindersOptInRatePercent: number;
    inactive2To4Days: number;
    inactive5To6Days: number;
    inactive7PlusDays: number;
    activeWithin2Days: number;
    activePushDevices: number;
  };
  byChannel: {
    in_app: { sent: number; failed: number; skipped: number };
    push: { sent: number; failed: number; skipped: number };
    email: { sent: number; failed: number; skipped: number };
  };
  channels: PulseChannelReadiness;
  campaigns: PulseCampaignRecord[];
  recentLogs: PulseDeliveryLogRecord[];
}
