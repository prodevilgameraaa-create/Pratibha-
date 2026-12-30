import {
  MODEL_TYPE_META,
  type BusinessModelType,
  type SkillAccessLevel,
  type SkillCategoryId,
  type SkillDifficulty,
  type SkillLibraryPath,
} from '../../lib/skillLibraryRules.ts';

export interface SkillSeed {
  number: number;
  id: string;
  title: string;
  category: SkillCategoryId;
  modelType: BusinessModelType;
  accessLevel: SkillAccessLevel;
  difficulty: SkillDifficulty;
  durationDays: number;
  addedAt?: string;
  isExistingCore?: boolean;
  coreMissionSkillId?: 'canva-poster-design' | 'content-writing';
  trendingEvidenceNote?: string;
  tools: string[];
  outcome: string;
  whatItDoes: string;
  whyNeeded: string;
  fictionalBrand: string;
  keyConcept: string;
  mistakeFocus: string;
  quizQuestion: string;
  quizCorrect: string;
  quizWrongA: string;
  quizWrongB: string;
  quizExplain: string;
  submissionFormat?: 'text' | 'link' | 'image';
  safetyNotice?: string;
}

const SCHOOL_SAFETY_NOTICE =
  'School-related business projects must follow school rules and obtain school permission before selling on school premises. Involve a parent or guardian for payments, supplies, and customer commitments. Never disrupt classes, pressure classmates, or collect classmates’ personal information.';

const FINANCE_SAFETY_NOTICE =
  'Educational only: PRATIBHA does not provide personalised buy/sell recommendations or execute investments. Minors should learn financial literacy now and never make real investments without appropriate adult/guardian involvement and qualified independent professional guidance.';

export function buildSkillPath(seed: SkillSeed): SkillLibraryPath {
  const modelMeta = MODEL_TYPE_META[seed.modelType];
  const fmt = seed.submissionFormat ?? 'text';
  const defaultSafety =
    seed.safetyNotice ??
    (seed.category === 'finance-knowledge'
      ? FINANCE_SAFETY_NOTICE
      : seed.category === 'entrepreneurship'
        ? SCHOOL_SAFETY_NOTICE
        : undefined);

  const coreLessonCount = seed.isExistingCore ? 14 : 3;

  return {
    id: seed.id,
    number: seed.number,
    title: seed.title,
    category: seed.category,
    modelType: seed.modelType,
    modelBadgeLabel: modelMeta.label,
    accessLevel: seed.accessLevel,
    difficulty: seed.difficulty,
    durationDays: seed.durationDays,
    addedAt: seed.addedAt ?? (seed.isExistingCore ? '2026-10-01' : '2026-12-19'),
    isExistingCore: seed.isExistingCore,
    coreMissionSkillId: seed.coreMissionSkillId,
    status: 'published',
    trendingEvidenceNote: seed.trendingEvidenceNote,
    projectOutcome: seed.outcome,
    intro: `${seed.title} helps learners understand and apply ${seed.keyConcept.toLowerCase()} through realistic practice rather than vague theory. Classified clearly as a ${modelMeta.label}.`,
    whatItDoes: seed.whatItDoes,
    whyNeeded: seed.whyNeeded,
    tools: seed.tools,
    lessons: [
      {
        id: `${seed.id}-l1`,
        title: `Foundations of ${seed.title}`,
        durationMinutes: 25,
        summary: `Understand what ${seed.title} actually involves, who benefits from it, and why it is categorized as a ${modelMeta.label}.`,
        keyPoints: [
          seed.whatItDoes,
          `Core focus area: ${seed.keyConcept}.`,
          `Primary audience value: ${seed.whyNeeded}`,
        ],
        fictionalExample: `Fictional scenario: ${seed.fictionalBrand} uses structured ${seed.title.toLowerCase()} to solve a concrete customer or operational problem honestly—never relying on hype.`,
      },
      {
        id: `${seed.id}-l2`,
        title: `Core Workflow, Tools & Execution`,
        durationMinutes: 35,
        summary: `Walk step-by-step through the practical tools (${seed.tools.slice(0, 3).join(', ')}) and quality checkpoints beginners use in ${seed.title}.`,
        keyPoints: [
          `Set up a simple starter workspace using ${seed.tools[0] ?? 'free starter tools'} before worrying about paid upgrades.`,
          `Break work into three repeatable stages: Plan & Scope → Build Draft → Review & Improve.`,
          `Document every assumption, cost, or source transparently so reviewers can verify quality.`,
        ],
        fictionalExample: `In a practice sprint for ${seed.fictionalBrand}, starting with a small testable version prevents wasted time and highlights improvements early.`,
      },
      {
        id: `${seed.id}-l3`,
        title: `Quality Review, Ethics & Avoiding Common Traps`,
        durationMinutes: 30,
        summary: `Learn how to critique your own output, spot misleading shortcuts, and present honest proof of work.`,
        keyPoints: [
          `Avoid the #1 beginner mistake: ${seed.mistakeFocus}.`,
          `Check accuracy, clarity, originality, and mobile readability before sharing any work.`,
          seed.category === 'finance-knowledge'
            ? 'Always distinguish educational calculations from real-world financial advice or guaranteed returns.'
            : 'Respect copyright, privacy, and fair expectations—never promise guaranteed sales or instant income.',
        ],
        fictionalExample: `Before publishing a sample for ${seed.fictionalBrand}, run a peer/self review checking every requirement, number, and ethical disclosure.`,
      },
      ...(coreLessonCount > 3
        ? [
            {
              id: `${seed.id}-l-core`,
              title: `Full 14-Day Interactive Mission Engine Linked`,
              durationMinutes: 45,
              summary: `This flagship PRATIBHA path includes 14 full sequential AI-reviewed missions in the Mission Engine with image/text Proof Checker grading.`,
              keyPoints: [
                'All existing progress, drafts, streaks, and Prooffolio entries remain fully preserved.',
                'Open the Missions Workspace directly from this roadmap to continue Day 1–14.',
              ],
              fictionalExample: `Continue your active ${seed.title} track seamlessly without losing a single completed mission.`,
            },
          ]
        : []),
    ],
    missions: [
      {
        id: `${seed.id}-m1`,
        title: `Starter Research & Plan: ${seed.title}`,
        deliverable: `1-page structured brief for a fictional project (${seed.fictionalBrand})`,
        steps: [
          `Write down the exact problem ${seed.fictionalBrand} wants solved using ${seed.title}.`,
          `List the tools you will use (${seed.tools.slice(0, 2).join(', ')}) and 3 clear success criteria.`,
          `Identify 1 key risk or mistake to avoid (${seed.mistakeFocus}).`,
        ],
        submissionFormat: 'text',
      },
      {
        id: `${seed.id}-m2`,
        title: `Practical Portfolio Sample: ${seed.outcome}`,
        deliverable: seed.outcome,
        steps: [
          `Build version 1 of "${seed.outcome}" using your starter plan and free/available tools.`,
          `Self-check against clarity, originality, realistic expectations, and ethics.`,
          `Submit a concise summary, draft text, or link describing what you built and 2 improvements you made.`,
        ],
        submissionFormat: fmt,
      },
    ],
    practiceExercises: [
      `Write a 3-sentence plain-English pitch explaining ${seed.title} to a first-time beginner.`,
      `Audit one real or fictional example of ${seed.title} and list 2 strengths and 2 concrete improvements.`,
      `Create a reusable 5-item quality checklist tailored to ${seed.keyConcept.toLowerCase()}.`,
    ],
    quiz: [
      {
        id: `${seed.id}-q1`,
        question: seed.quizQuestion,
        options: [seed.quizWrongA, seed.quizCorrect, seed.quizWrongB],
        correctIndex: 1,
        explanation: seed.quizExplain,
      },
      {
        id: `${seed.id}-q2`,
        question: `Which habit best prevents weak results in ${seed.title}?`,
        options: [
          'Skipping planning and promising guaranteed outcomes immediately.',
          `Avoiding ${seed.mistakeFocus.toLowerCase()} and validating a small draft first.`,
          'Copying someone else’s finished work without understanding it.',
        ],
        correctIndex: 1,
        explanation: 'Clear scoping, originality, and testing a small draft first prevent costly mistakes and build trustworthy skill proof.',
      },
    ],
    commonMistakes: [
      seed.mistakeFocus,
      'Skipping a clear brief or quality checklist before producing the final output.',
      'Focusing on hype or shortcuts instead of genuine problem-solving and honest documentation.',
    ],
    projectAssignment: `Complete a realistic practice assignment for ${seed.fictionalBrand}: plan, execute, and refine ${seed.outcome} while documenting your tools, steps, and honest trade-offs.`,
    finalPortfolioProject: `${seed.outcome} — packaged as a clear problem → process → result → reflection showcase ready for Prooffolio.`,
    assessmentRubric: [
      'Clarity: Solves a specific, understandable user or business problem.',
      'Accuracy & Originality: Contains authentic, original work without copied assets or exaggerated claims.',
      'Execution Quality: Neat structure, attention to detail, and realistic scoping.',
      'Honest Reflection: Explains what worked, what failed, and how v2 can improve.',
    ],
    nextSteps: [
      `Add your finished "${seed.outcome}" reflection to Prooffolio once verified.`,
      'Explore a complementary skill in another category (for example, pairing a creative/tech skill with Marketing or Budgeting).',
      'Use Skill Discovery AI to plan your next 14-day focus without juggling too many paths at once.',
    ],
    safetyNotice: defaultSafety,
  };
}
