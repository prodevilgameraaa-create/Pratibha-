import { DEFAULT_ACHIEVEMENTS } from '../lib/missionRules.ts';
import { normalizeWebsiteProjectState } from '../lib/websiteBuilderRules.ts';
import { clearAllAssets } from './indexedDb.ts';
import type { EarningHubWorkspaceData, OnboardingAnswers, PratibhaState } from '../types/pratibha.ts';

const STATE_KEY = 'pratibha_app_state_v1';
const ONBOARDING_DRAFT_KEY = 'pratibha_onboarding_draft_v1';
const EKAGRA_TIMER_KEY = 'pratibha_ekagra_timer_v1';

export interface ActiveFocusTimerState {
  missionId: string;
  missionTitle: string;
  plannedMinutes: number;
  remainingSeconds: number;
  isRunning: boolean;
  startedAt: string;
  lastTickAt: number;
}

export interface StorageRepository {
  readonly isLocalOnly: true;
  readonly storageEngine: 'localStorage+IndexedDB';
  loadState(): PratibhaState;
  saveState(state: PratibhaState): void;
  loadOnboardingDraft(): Partial<OnboardingAnswers> | null;
  saveOnboardingDraft(draft: Partial<OnboardingAnswers>): void;
  clearOnboardingDraft(): void;
  loadFocusTimer(): ActiveFocusTimerState | null;
  saveFocusTimer(timer: ActiveFocusTimerState | null): void;
  clearAll(): Promise<void>;
}

export function createDefaultProWorkspace(): NonNullable<PratibhaState['proWorkspace']> {
  return {
    websiteProject: normalizeWebsiteProjectState(undefined),
    explorerRoadmaps: {},
    explorerChallengeFeedback: {},
    explorerLessonProgress: {},
    projectPlans: [],
    projectTaskReviews: {},
  };
}

export function createDefaultEarningHubWorkspace(): EarningHubWorkspaceData {
  return {
    completedAcademyLessons: [],
    roadmap: null,
    services: [],
    digitalProducts: [],
    commDrafts: [],
    proposals: [],
    clientProjects: [],
    ideaValidations: [],
    growthReviews: [],
  };
}

export function createInitialState(): PratibhaState {
  return {
    user: null,
    drafts: {},
    submissions: [],
    portfolioProjects: [],
    earnings: [],
    achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: null })),
    focusSessions: [],
    preferences: {
      theme: 'dark',
      reducedMotion: false,
      prefer2DConstellation: false,
    },
    proWorkspace: createDefaultProWorkspace(),
    earningHub: createDefaultEarningHubWorkspace(),
  };
}

export function normalizePratibhaState(parsed: Partial<PratibhaState> | null | undefined): PratibhaState {
  const base = createInitialState();
  const defaultPro = createDefaultProWorkspace();
  const defaultHub = createDefaultEarningHubWorkspace();
  if (!parsed || typeof parsed !== 'object') {
    return base;
  }

  const rawRoadmaps = { ...(parsed.proWorkspace?.explorerRoadmaps ?? {}) } as Record<string, unknown>;
  if ('AI productivity and automation' in rawRoadmaps && !('AI productivity' in rawRoadmaps)) {
    const legacy = rawRoadmaps['AI productivity and automation'] as Record<string, unknown>;
    rawRoadmaps['AI productivity'] = { ...legacy, skillTrack: 'AI productivity' };
  }
  delete rawRoadmaps['AI productivity and automation'];

  const rawFeedback = { ...(parsed.proWorkspace?.explorerChallengeFeedback ?? {}) } as Record<string, unknown>;
  if ('AI productivity and automation' in rawFeedback && !('AI productivity' in rawFeedback)) {
    rawFeedback['AI productivity'] = rawFeedback['AI productivity and automation'];
  }
  delete rawFeedback['AI productivity and automation'];

  const rawHub = parsed.earningHub;

  return {
    user: parsed.user ?? null,
    drafts: parsed.drafts ?? {},
    submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    portfolioProjects: Array.isArray(parsed.portfolioProjects) ? parsed.portfolioProjects : [],
    earnings: Array.isArray(parsed.earnings) ? parsed.earnings : [],
    achievements:
      Array.isArray(parsed.achievements) && parsed.achievements.length > 0
        ? parsed.achievements
        : base.achievements,
    focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
    preferences: {
      theme: parsed.preferences?.theme === 'light' ? 'light' : 'dark',
      reducedMotion: Boolean(parsed.preferences?.reducedMotion),
      prefer2DConstellation: Boolean(parsed.preferences?.prefer2DConstellation),
    },
    proWorkspace: parsed.proWorkspace
      ? {
          websiteProject: normalizeWebsiteProjectState(parsed.proWorkspace.websiteProject),
          explorerRoadmaps: rawRoadmaps as NonNullable<PratibhaState['proWorkspace']>['explorerRoadmaps'],
          explorerChallengeFeedback:
            rawFeedback as NonNullable<PratibhaState['proWorkspace']>['explorerChallengeFeedback'],
          explorerLessonProgress: parsed.proWorkspace.explorerLessonProgress ?? {},
          projectPlans: Array.isArray(parsed.proWorkspace.projectPlans)
            ? parsed.proWorkspace.projectPlans
            : [],
          projectTaskReviews: parsed.proWorkspace.projectTaskReviews ?? {},
        }
      : defaultPro,
    earningHub: rawHub
      ? {
          completedAcademyLessons: Array.isArray(rawHub.completedAcademyLessons)
            ? rawHub.completedAcademyLessons
            : [],
          roadmap: rawHub.roadmap ?? null,
          services: Array.isArray(rawHub.services) ? rawHub.services : [],
          digitalProducts: Array.isArray(rawHub.digitalProducts) ? rawHub.digitalProducts : [],
          commDrafts: Array.isArray(rawHub.commDrafts) ? rawHub.commDrafts : [],
          proposals: Array.isArray(rawHub.proposals) ? rawHub.proposals : [],
          clientProjects: Array.isArray(rawHub.clientProjects) ? rawHub.clientProjects : [],
          ideaValidations: Array.isArray(rawHub.ideaValidations) ? rawHub.ideaValidations : [],
          growthReviews: Array.isArray(rawHub.growthReviews) ? rawHub.growthReviews : [],
        }
      : defaultHub,
  };
}

class LocalStorageRepository implements StorageRepository {
  readonly isLocalOnly = true as const;
  readonly storageEngine = 'localStorage+IndexedDB' as const;

  loadState(): PratibhaState {
    if (typeof window === 'undefined') return createInitialState();
    try {
      const raw = window.localStorage.getItem(STATE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw) as Partial<PratibhaState>;
      return normalizePratibhaState(parsed);
    } catch {
      return createInitialState();
    }
  }

  saveState(state: PratibhaState): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota safeguard: drafts remain in memory if full
    }
  }

  loadOnboardingDraft(): Partial<OnboardingAnswers> | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as Partial<OnboardingAnswers>;
    } catch {
      return null;
    }
  }

  saveOnboardingDraft(draft: Partial<OnboardingAnswers>): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }

  clearOnboardingDraft(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
  }

  loadFocusTimer(): ActiveFocusTimerState | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(EKAGRA_TIMER_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as ActiveFocusTimerState;
    } catch {
      return null;
    }
  }

  saveFocusTimer(timer: ActiveFocusTimerState | null): void {
    if (typeof window === 'undefined') return;
    if (!timer) {
      window.localStorage.removeItem(EKAGRA_TIMER_KEY);
      return;
    }
    try {
      window.localStorage.setItem(EKAGRA_TIMER_KEY, JSON.stringify(timer));
    } catch {
      // ignore
    }
  }

  async clearAll(): Promise<void> {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STATE_KEY);
      window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
      window.localStorage.removeItem(EKAGRA_TIMER_KEY);
    }
    await clearAllAssets();
  }
}

export const pratibhaStorage: StorageRepository = new LocalStorageRepository();
