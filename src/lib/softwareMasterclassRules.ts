export type SoftwareStageId =
  | 'idea'
  | 'planning'
  | 'prompting'
  | 'building'
  | 'database'
  | 'ai-integration'
  | 'testing'
  | 'security'
  | 'deployment'
  | 'final-project';

export type SoftwareMentorMode =
  | 'explain'
  | 'plan_software'
  | 'generate_prompt'
  | 'explain_code'
  | 'diagnose_error'
  | 'design_database'
  | 'api_integration'
  | 'testing_checklist'
  | 'review_requirements'
  | 'improve_project';

export const SOFTWARE_MENTOR_MODES: Array<{
  id: SoftwareMentorMode;
  label: string;
  placeholder: string;
}> = [
  {
    id: 'explain',
    label: 'Explain a concept',
    placeholder: 'Example: What is the difference between frontend state and a backend database?',
  },
  {
    id: 'plan_software',
    label: 'Plan software',
    placeholder: 'Describe your problem and users (e.g., billing & stock tracker for a small bookstore)...',
  },
  {
    id: 'generate_prompt',
    label: 'Generate Build prompt',
    placeholder: 'Tell me the app name, pages, roles, data fields, and design style...',
  },
  {
    id: 'explain_code',
    label: 'Explain code',
    placeholder: 'Paste a code snippet from Google AI Studio and ask what each part does...',
  },
  {
    id: 'diagnose_error',
    label: 'Diagnose error',
    placeholder: 'Paste the exact console/build error message and what you clicked right before it...',
  },
  {
    id: 'design_database',
    label: 'Design database',
    placeholder: 'Describe what records you need to store (e.g., students, courses, quizzes, progress)...',
  },
  {
    id: 'api_integration',
    label: 'Explain API setup',
    placeholder: 'Ask how to connect Gemini, email, calendar, or a REST API safely from a backend...',
  },
  {
    id: 'testing_checklist',
    label: 'Create test checklist',
    placeholder: 'Describe the main features in your app so I can generate a real test plan...',
  },
  {
    id: 'review_requirements',
    label: 'Review requirements',
    placeholder: 'Paste your draft software requirement document (SRD) for gaps and edge cases...',
  },
  {
    id: 'improve_project',
    label: 'Suggest improvements',
    placeholder: 'Describe what your app already does and where users get confused or stuck...',
  },
];

export const SOFTWARE_STAGE_ORDER: SoftwareStageId[] = [
  'idea',
  'planning',
  'prompting',
  'building',
  'database',
  'ai-integration',
  'testing',
  'security',
  'deployment',
  'final-project',
];

export interface SoftwareModuleSummary {
  moduleNumber: number;
  title: string;
  keyTakeaway: string;
}

export interface SoftwareQuizQuestionClient {
  id: string;
  question: string;
  options: string[];
}

export interface SoftwareQuizQuestionServer extends SoftwareQuizQuestionClient {
  correctIndex: number;
  explanation: string;
}

export interface SoftwareStagePrompt {
  id: string;
  tool: 'ChatGPT' | 'Google AI Studio' | 'Testing / Security';
  label: string;
  prompt: string;
}

export interface SoftwareRoadmapStageServer {
  id: SoftwareStageId;
  order: number;
  shortLabel: string;
  title: string;
  summary: string;
  modules: SoftwareModuleSummary[];
  fullLesson: string[];
  practicalExplanation: string;
  exampleTitle: string;
  exampleBody: string;
  prompts: SoftwareStagePrompt[];
  assignment: {
    title: string;
    instructions: string[];
    deliverable: string;
  };
  quiz: SoftwareQuizQuestionServer[];
  completionRequirements: string[];
}

export interface SoftwareRoadmapStageClient
  extends Omit<SoftwareRoadmapStageServer, 'quiz'> {
  quiz: SoftwareQuizQuestionClient[];
}

export interface SoftwareProjectSpec {
  id: 'project-a' | 'project-b' | 'project-c' | 'project-d' | 'project-e';
  code: string;
  title: string;
  subtitle: string;
  difficulty: 'Intermediate' | 'Intermediate–Advanced' | 'Capstone';
  estimatedHours: string;
  imageKey: 'business' | 'support' | 'booking' | 'lms' | 'custom';
  coreFeatures: string[];
  externalSetup: string[];
  architectureSummary: string;
  buildSteps: string[];
  starterPrompt: string;
  testingChecklist: string[];
  handoverNote: string;
}

export interface GoogleAiStudioWorkflowStep {
  stepNumber: number;
  title: string;
  action: string;
  whatToCheck: string;
  externalNote?: string;
}

export interface PublicSoftwareOverview {
  courseId: string;
  title: string;
  subtitle: string;
  description: string;
  duration: string;
  level: string;
  moduleCount: number;
  projectCount: number;
  stageCount: number;
  previewImageUrl: string;
  learningOutcomes: string[];
  roadmapPreview: Array<{
    id: SoftwareStageId;
    order: number;
    shortLabel: string;
    title: string;
  }>;
  projectPreviews: Array<{
    id: string;
    code: string;
    title: string;
    subtitle: string;
  }>;
  externalDisclaimer: string;
}

export interface SoftwareQuizResult {
  score: number;
  total: number;
  passed: boolean;
  explanations: Array<{
    id: string;
    correct: boolean;
    correctIndex: number;
    explanation: string;
  }>;
  submittedAt: string;
}

export interface SoftwareMasterclassProgress {
  completedStages: SoftwareStageId[];
  completedModules: number[];
  completedWorkflowSteps: number[];
  completedProjectChecks: Record<string, string[]>;
  assignmentNotes: Record<string, string>;
  quizResults: Record<string, SoftwareQuizResult>;
  updatedAt: string;
}

export function createEmptySoftwareProgress(): SoftwareMasterclassProgress {
  return {
    completedStages: [],
    completedModules: [],
    completedWorkflowSteps: [],
    completedProjectChecks: {},
    assignmentNotes: {},
    quizResults: {},
    updatedAt: new Date().toISOString(),
  };
}

export function canAccessSoftwareMasterclass(input: {
  hasVerifiedPro: boolean;
  isOwner: boolean;
}): boolean {
  return Boolean(input.hasVerifiedPro || input.isOwner);
}

export function isValidMentorMode(mode: string): mode is SoftwareMentorMode {
  return SOFTWARE_MENTOR_MODES.some((m) => m.id === mode);
}

export function gradeSoftwareQuiz(
  questions: SoftwareQuizQuestionServer[],
  answers: Record<string, number>,
): SoftwareQuizResult {
  let score = 0;
  const explanations = questions.map((q) => {
    const picked = typeof answers[q.id] === 'number' ? answers[q.id] : -1;
    const correct = picked === q.correctIndex;
    if (correct) score += 1;
    return {
      id: q.id,
      correct,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    };
  });
  const total = questions.length;
  const passed = total > 0 && score >= Math.ceil(total * 0.67);
  return {
    score,
    total,
    passed,
    explanations,
    submittedAt: new Date().toISOString(),
  };
}

export function computeSoftwareCourseCompletion(
  progress: SoftwareMasterclassProgress,
  totalStages: number,
  totalModules: number,
  totalWorkflowSteps: number,
): {
  stagesDone: number;
  modulesDone: number;
  workflowDone: number;
  overallPercent: number;
} {
  const stagesDone = Math.min(totalStages, progress.completedStages.length);
  const modulesDone = Math.min(totalModules, progress.completedModules.length);
  const workflowDone = Math.min(totalWorkflowSteps, progress.completedWorkflowSteps.length);
  const denom = Math.max(1, totalStages + totalModules + totalWorkflowSteps);
  const overallPercent = Math.round(((stagesDone + modulesDone + workflowDone) / denom) * 100);
  return { stagesDone, modulesDone, workflowDone, overallPercent };
}
