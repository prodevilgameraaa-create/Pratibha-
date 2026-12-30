export type SkillCategoryId =
  | 'digital-business'
  | 'creative-design'
  | 'tech-ai'
  | 'writing-comm'
  | 'entrepreneurship'
  | 'marketing-growth'
  | 'finance-knowledge'
  | (string & {});

export type BusinessModelType =
  | 'skill'
  | 'service'
  | 'physical-product'
  | 'digital-product'
  | 'online-business'
  | 'finance-education';

export type SkillAccessLevel = 'free' | 'pro';
export type SkillDifficulty = 'Beginner' | 'Beginner–Intermediate' | 'Intermediate';
export type SkillPublishStatus = 'published' | 'draft' | 'unpublished';
export type SkillSortOption =
  | 'recommended'
  | 'beginner-friendly'
  | 'most-recent'
  | 'short-paths'
  | 'advanced'
  | 'trending';

export interface SkillLesson {
  id: string;
  title: string;
  durationMinutes: number;
  summary: string;
  keyPoints: string[];
  fictionalExample: string;
}

export interface SkillMission {
  id: string;
  title: string;
  deliverable: string;
  steps: string[];
  submissionFormat: 'text' | 'link' | 'image';
}

export interface SkillQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SkillCategoryDef {
  id: SkillCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  accent: 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'sky';
  isCustom?: boolean;
}

export interface SkillLibraryPath {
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
  whatItDoes: string;
  whyNeeded: string;
  tools: string[];
  lessons: SkillLesson[];
  missions: SkillMission[];
  practiceExercises: string[];
  quiz: SkillQuizQuestion[];
  commonMistakes: string[];
  projectAssignment: string;
  finalPortfolioProject: string;
  assessmentRubric: string[];
  nextSteps: string[];
  safetyNotice?: string;
  isCustom?: boolean;
}

export interface SkillCompletenessReport {
  isComplete: boolean;
  missingFields: string[];
}

export const BUILTIN_SKILL_CATEGORIES: SkillCategoryDef[] = [
  {
    id: 'digital-business',
    label: 'Digital Business',
    shortLabel: 'Digital Business',
    description: 'Online business models, e-commerce, digital products, and store operations.',
    accent: 'cyan',
  },
  {
    id: 'creative-design',
    label: 'Creative and Design Business',
    shortLabel: 'Creative Skills',
    description: 'Visual design, Canva poster crafting, video, motion, and brand identity services.',
    accent: 'violet',
  },
  {
    id: 'tech-ai',
    label: 'Technology and AI Business',
    shortLabel: 'AI and Technology',
    description: 'Websites, no-code workflows, AI automation, dashboards, and digital tools.',
    accent: 'sky',
  },
  {
    id: 'writing-comm',
    label: 'Writing and Communication Business',
    shortLabel: 'Writing',
    description: 'Content writing, copywriting, scripts, newsletters, and educational communication.',
    accent: 'emerald',
  },
  {
    id: 'entrepreneurship',
    label: 'Small Business and Entrepreneurship',
    shortLabel: 'Entrepreneurship',
    description: 'School-friendly micro-businesses, handmade crafts, inventory, pricing, and local retail.',
    accent: 'amber',
  },
  {
    id: 'marketing-growth',
    label: 'Marketing and Growth',
    shortLabel: 'Marketing',
    description: 'Audience research, SEO, social media growth, brand strategy, and sales communication.',
    accent: 'rose',
  },
  {
    id: 'finance-knowledge',
    label: 'Finance and Business Knowledge',
    shortLabel: 'Finance',
    description: 'Educational-only financial literacy, budgeting, business accounting, and risk fundamentals.',
    accent: 'emerald',
  },
];

export const MODEL_TYPE_META: Record<
  BusinessModelType,
  { label: string; shortLabel: string; description: string }
> = {
  skill: {
    label: 'Learning a Skill',
    shortLabel: 'Skill',
    description: 'A practical capability you master first before offering or combining it.',
  },
  service: {
    label: 'Skill / Service',
    shortLabel: 'Service',
    description: 'Deliver a defined creative, writing, or technical outcome for clients or teams.',
  },
  'physical-product': {
    label: 'Physical Product Business',
    shortLabel: 'Physical Product',
    description: 'Craft, source, package, and sell tangible items with real material/inventory costs.',
  },
  'digital-product': {
    label: 'Digital Product Model',
    shortLabel: 'Digital Product',
    description: 'Create original templates, guides, or tools once and distribute them digitally.',
  },
  'online-business': {
    label: 'Business Model',
    shortLabel: 'Business Model',
    description: 'Coordinate marketing, operations, customer value, and unit economics online.',
  },
  'finance-education': {
    label: 'Finance & Investment Education',
    shortLabel: 'Education Only',
    description: 'Learn how money, budgets, and markets work—never personalised investing advice.',
  },
};

export function checkSkillPathCompleteness(path: SkillLibraryPath): SkillCompletenessReport {
  const missing: string[] = [];
  if (!path.title || path.title.trim().length < 2) missing.push('title');
  if (!path.intro || path.intro.trim().length < 20) missing.push('intro');
  if (!path.whatItDoes || path.whatItDoes.trim().length < 15) missing.push('whatItDoes');
  if (!path.whyNeeded || path.whyNeeded.trim().length < 15) missing.push('whyNeeded');
  if (!Array.isArray(path.tools) || path.tools.length < 1) missing.push('tools');
  if (!Array.isArray(path.lessons) || path.lessons.length < 2) missing.push('lessons (min 2)');
  if (!Array.isArray(path.missions) || path.missions.length < 2) missing.push('missions (min 2)');
  if (!Array.isArray(path.quiz) || path.quiz.length < 1) missing.push('quiz (min 1)');
  if (!Array.isArray(path.commonMistakes) || path.commonMistakes.length < 1) missing.push('commonMistakes');
  if (!path.finalPortfolioProject || path.finalPortfolioProject.trim().length < 10) {
    missing.push('finalPortfolioProject');
  }
  if (!Array.isArray(path.assessmentRubric) || path.assessmentRubric.length < 1) {
    missing.push('assessmentRubric');
  }
  if (!Array.isArray(path.nextSteps) || path.nextSteps.length < 1) missing.push('nextSteps');
  return {
    isComplete: missing.length === 0,
    missingFields: missing,
  };
}

function difficultyRank(d: SkillDifficulty): number {
  if (d === 'Beginner') return 1;
  if (d === 'Beginner–Intermediate') return 2;
  return 3;
}

export function filterAndSortSkillPaths(
  paths: SkillLibraryPath[],
  opts: {
    category?: string;
    modelType?: BusinessModelType | 'all';
    access?: 'all' | SkillAccessLevel;
    search?: string;
    sort?: SkillSortOption;
  },
): SkillLibraryPath[] {
  const query = (opts.search ?? '').trim().toLowerCase();
  const filtered = paths.filter((p) => {
    if (opts.category && opts.category !== 'all' && p.category !== opts.category) return false;
    if (opts.modelType && opts.modelType !== 'all' && p.modelType !== opts.modelType) return false;
    if (opts.access && opts.access !== 'all' && p.accessLevel !== opts.access) return false;
    if (opts.sort === 'trending' && !p.trendingEvidenceNote) return false;
    if (query) {
      const hay = [
        p.title,
        p.intro,
        p.modelBadgeLabel,
        p.projectOutcome,
        ...p.tools,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const sort = opts.sort ?? 'recommended';
  return [...filtered].sort((a, b) => {
    if (sort === 'recommended') {
      if (a.isExistingCore && !b.isExistingCore) return -1;
      if (!a.isExistingCore && b.isExistingCore) return 1;
      return a.number - b.number;
    }
    if (sort === 'beginner-friendly') {
      return difficultyRank(a.difficulty) - difficultyRank(b.difficulty) || a.durationDays - b.durationDays;
    }
    if (sort === 'most-recent') {
      return b.addedAt.localeCompare(a.addedAt) || b.number - a.number;
    }
    if (sort === 'short-paths') {
      return a.durationDays - b.durationDays || a.number - b.number;
    }
    if (sort === 'advanced') {
      return difficultyRank(b.difficulty) - difficultyRank(a.difficulty) || b.durationDays - a.durationDays;
    }
    if (sort === 'trending') {
      return (b.trendingEvidenceNote ? 1 : 0) - (a.trendingEvidenceNote ? 1 : 0) || a.number - b.number;
    }
    return a.number - b.number;
  });
}

export function canAccessSkillRoadmapContent(params: {
  accessLevel: SkillAccessLevel;
  hasVerifiedPro: boolean;
  isOwner: boolean;
}): boolean {
  if (params.accessLevel === 'free') return true;
  return Boolean(params.hasVerifiedPro || params.isOwner);
}

export interface SkillDiscoveryRecommendation {
  skillId: string;
  skillTitle: string;
  categoryLabel: string;
  modelTypeLabel: string;
  whyRelevant: string;
  whatYouWillLearn: string;
  whatYouWillBuild: string;
  toolsRequired: string[];
  estimatedDuration: string;
  difficulty: string;
  possibleApplications: string[];
}

export function validateSkillDiscoveryResponse(
  raw: unknown,
  validSkillIds: Set<string>,
):
  | { ok: true; value: { summary: string; recommendations: SkillDiscoveryRecommendation[]; learningTip: string } }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'AI response is not a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const rawRecs = Array.isArray(obj.recommendations) ? obj.recommendations : [];
  const cleanRecs: SkillDiscoveryRecommendation[] = [];

  for (const item of rawRecs) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const sid = typeof r.skillId === 'string' ? r.skillId.trim() : '';
    if (!sid || !validSkillIds.has(sid)) continue;
    const title = typeof r.skillTitle === 'string' ? r.skillTitle.trim() : sid;
    const why = typeof r.whyRelevant === 'string' ? r.whyRelevant.trim() : '';
    const learn = typeof r.whatYouWillLearn === 'string' ? r.whatYouWillLearn.trim() : '';
    const build = typeof r.whatYouWillBuild === 'string' ? r.whatYouWillBuild.trim() : '';
    if (why.length < 10 || learn.length < 10 || build.length < 6) continue;
    cleanRecs.push({
      skillId: sid,
      skillTitle: title,
      categoryLabel: typeof r.categoryLabel === 'string' ? r.categoryLabel.trim() : '',
      modelTypeLabel: typeof r.modelTypeLabel === 'string' ? r.modelTypeLabel.trim() : '',
      whyRelevant: why,
      whatYouWillLearn: learn,
      whatYouWillBuild: build,
      toolsRequired: Array.isArray(r.toolsRequired)
        ? r.toolsRequired.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 6)
        : [],
      estimatedDuration: typeof r.estimatedDuration === 'string' ? r.estimatedDuration.trim() : '10-14 days',
      difficulty: typeof r.difficulty === 'string' ? r.difficulty.trim() : 'Beginner',
      possibleApplications: Array.isArray(r.possibleApplications)
        ? r.possibleApplications.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 5)
        : [],
    });
  }

  if (cleanRecs.length < 2) {
    return { ok: false, error: 'Skill Discovery AI must return at least 2 valid library recommendations.' };
  }

  return {
    ok: true,
    value: {
      summary:
        typeof obj.summary === 'string' && obj.summary.trim()
          ? obj.summary.trim()
          : 'Here are diverse skill paths matched to your goals, time, and interests.',
      recommendations: cleanRecs.slice(0, 5),
      learningTip:
        typeof obj.learningTip === 'string' && obj.learningTip.trim()
          ? obj.learningTip.trim()
          : 'Pick one primary path to build a finished portfolio sample before starting a second path.',
    },
  };
}
