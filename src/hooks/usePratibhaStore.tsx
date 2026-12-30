import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMissionById, SKILLS } from '../data/skills.ts';
import {
  evaluateAchievements,
  getLatestSubmissionForMission,
  isSubmissionApproved,
} from '../lib/missionRules.ts';
import {
  createDefaultEarningHubWorkspace,
  createDefaultProWorkspace,
  createInitialState,
  normalizePratibhaState,
  pratibhaStorage,
} from '../services/storage.ts';
import type {
  AppPreferences,
  Earning,
  EarningHubWorkspaceData,
  ExplorerSkillTrack,
  FocusSession,
  MissionDraft,
  OnboardingAnswers,
  PortfolioProject,
  PratibhaState,
  ProjectMentorPlan,
  ProjectMentorReview,
  ProofFeedback,
  SkillExplorerFeedback,
  SkillExplorerRoadmap,
  SkillId,
  SkillRecommendation,
  Submission,
  User,
  WebsiteProjectState,
} from '../types/pratibha.ts';

interface PratibhaContextValue {
  state: PratibhaState;
  completeOnboarding: (params: {
    answers: OnboardingAnswers;
    selectedSkillId: SkillId;
    recommendation: SkillRecommendation | null;
  }) => void;
  selectSkill: (skillId: SkillId) => void;
  updateDisplayName: (displayName: string) => void;
  saveDraft: (draft: MissionDraft) => void;
  clearDraft: (missionId: string) => void;
  recordSubmission: (params: {
    missionId: string;
    submissionType: 'image' | 'text';
    content: string;
    assetId?: string;
    fileName?: string;
    mimeType?: string;
    feedback: ProofFeedback;
  }) => Submission;
  toggleProjectVisibility: (projectId: string) => void;
  updatePortfolioDescription: (projectId: string, projectDescription: string) => void;
  removePortfolioProject: (projectId: string) => void;
  addEarning: (input: Omit<Earning, 'id' | 'createdAt'>) => void;
  updateEarning: (id: string, updates: Partial<Omit<Earning, 'id' | 'createdAt'>>) => void;
  deleteEarning: (id: string) => void;
  recordFocusSession: (session: Omit<FocusSession, 'id'>) => void;
  updatePreferences: (updates: Partial<AppPreferences>) => void;
  updateWebsiteProject: (updater: (prev: WebsiteProjectState) => WebsiteProjectState) => void;
  saveExplorerRoadmap: (track: ExplorerSkillTrack, roadmap: SkillExplorerRoadmap) => void;
  saveExplorerFeedback: (track: ExplorerSkillTrack, feedback: SkillExplorerFeedback) => void;
  toggleExplorerLesson: (track: ExplorerSkillTrack, lessonId: string) => void;
  addProjectPlan: (plan: ProjectMentorPlan) => void;
  toggleProjectTask: (planGeneratedAt: string, taskId: string) => void;
  saveProjectTaskReview: (planGeneratedAt: string, taskId: string, review: ProjectMentorReview) => void;
  updateEarningHub: (updater: (prev: EarningHubWorkspaceData) => EarningHubWorkspaceData) => void;
  replaceWorkspaceFromCloud: (remoteState: PratibhaState) => void;
  localChangeCounter: number;
  exportUserDataJson: () => string;
  resetAllLocalData: () => Promise<void>;
}

const PratibhaContext = createContext<PratibhaContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function PratibhaProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PratibhaState>(() => pratibhaStorage.loadState());
  const [localChangeCounter, setLocalChangeCounter] = useState(0);
  const skipNextCounterRef = React.useRef(true);

  // Persist structured state automatically & track local mutations
  useEffect(() => {
    pratibhaStorage.saveState(state);
    if (skipNextCounterRef.current) {
      skipNextCounterRef.current = false;
      return;
    }
    setLocalChangeCounter((c) => c + 1);
  }, [state]);

  // Sync theme and reduced motion classes on document root
  useEffect(() => {
    const root = document.documentElement;
    if (state.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (state.preferences.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
  }, [state.preferences.theme, state.preferences.reducedMotion]);

  const commitWithAchievements = useCallback((updater: (prev: PratibhaState) => PratibhaState) => {
    setState((prev) => {
      const next = updater(prev);
      const nextAchievements = evaluateAchievements(
        {
          submissions: next.submissions,
          portfolioProjects: next.portfolioProjects,
          earnings: next.earnings,
          focusSessions: next.focusSessions,
        },
        next.achievements,
      );
      return {
        ...next,
        achievements: nextAchievements,
      };
    });
  }, []);

  const completeOnboarding = useCallback(
    (params: {
      answers: OnboardingAnswers;
      selectedSkillId: SkillId;
      recommendation: SkillRecommendation | null;
    }) => {
      pratibhaStorage.clearOnboardingDraft();
      commitWithAchievements((prev) => {
        const now = new Date().toISOString();
        const nextUser: User = prev.user
          ? {
              ...prev.user,
              displayName: params.answers.displayName || prev.user.displayName,
              onboardingAnswers: params.answers,
              selectedSkillId: params.selectedSkillId,
              recommendation: params.recommendation,
            }
          : {
              id: makeId('user'),
              displayName: params.answers.displayName,
              onboardingAnswers: params.answers,
              selectedSkillId: params.selectedSkillId,
              recommendation: params.recommendation,
              createdAt: now,
            };
        return {
          ...prev,
          user: nextUser,
        };
      });
    },
    [commitWithAchievements],
  );

  const selectSkill = useCallback(
    (skillId: SkillId) => {
      commitWithAchievements((prev) => {
        const now = new Date().toISOString();
        const user: User = prev.user
          ? { ...prev.user, selectedSkillId: skillId }
          : {
              id: makeId('user'),
              displayName: '',
              onboardingAnswers: null,
              selectedSkillId: skillId,
              recommendation: null,
              createdAt: now,
            };
        return { ...prev, user };
      });
    },
    [commitWithAchievements],
  );

  const updateDisplayName = useCallback(
    (displayName: string) => {
      commitWithAchievements((prev) => {
        const now = new Date().toISOString();
        const user: User = prev.user
          ? { ...prev.user, displayName: displayName.trim() }
          : {
              id: makeId('user'),
              displayName: displayName.trim(),
              onboardingAnswers: null,
              selectedSkillId: 'canva-poster-design',
              recommendation: null,
              createdAt: now,
            };
        return { ...prev, user };
      });
    },
    [commitWithAchievements],
  );

  const saveDraft = useCallback((draft: MissionDraft) => {
    setState((prev) => ({
      ...prev,
      drafts: {
        ...prev.drafts,
        [draft.missionId]: draft,
      },
    }));
  }, []);

  const clearDraft = useCallback((missionId: string) => {
    setState((prev) => {
      const nextDrafts = { ...prev.drafts };
      delete nextDrafts[missionId];
      return {
        ...prev,
        drafts: nextDrafts,
      };
    });
  }, []);

  const recordSubmission = useCallback(
    (params: {
      missionId: string;
      submissionType: 'image' | 'text';
      content: string;
      assetId?: string;
      fileName?: string;
      mimeType?: string;
      feedback: ProofFeedback;
    }): Submission => {
      const mission = getMissionById(params.missionId);
      const skillId: SkillId = mission?.skillId ?? 'content-writing';
      const now = new Date().toISOString();

      let createdSubmission!: Submission;

      commitWithAchievements((prev) => {
        const latest = getLatestSubmissionForMission(params.missionId, prev.submissions);
        const nextVersion = latest ? latest.version + 1 : 1;

        createdSubmission = {
          id: makeId('sub'),
          missionId: params.missionId,
          skillId,
          submissionType: params.submissionType,
          content: params.content,
          assetId: params.assetId,
          fileName: params.fileName,
          mimeType: params.mimeType,
          version: nextVersion,
          verdict: params.feedback.verdict,
          feedback: params.feedback,
          createdAt: now,
        };

        const nextSubmissions = [...prev.submissions, createdSubmission];
        let nextPortfolio = [...prev.portfolioProjects];

        if (isSubmissionApproved(createdSubmission) && mission) {
          const existingIdx = nextPortfolio.findIndex((p) => p.missionId === mission.id);
          const projectRecord: PortfolioProject = {
            id: existingIdx >= 0 ? nextPortfolio[existingIdx].id : makeId('proj'),
            missionId: mission.id,
            submissionId: createdSubmission.id,
            title: `Day ${mission.day}: ${mission.title}`,
            skillId,
            skillTitle: SKILLS[skillId].title,
            projectDescription: params.feedback.portfolioSummary,
            aiFeedbackSummary: params.feedback.summary,
            submissionType: params.submissionType,
            textContent: params.submissionType === 'text' ? params.content : undefined,
            assetId: params.assetId,
            completionDate: now,
            visibility: existingIdx >= 0 ? nextPortfolio[existingIdx].visibility : 'private',
          };

          if (existingIdx >= 0) {
            nextPortfolio[existingIdx] = projectRecord;
          } else {
            nextPortfolio = [projectRecord, ...nextPortfolio];
          }
        }

        const nextDrafts = { ...prev.drafts };
        if (isSubmissionApproved(createdSubmission)) {
          delete nextDrafts[params.missionId];
        }

        return {
          ...prev,
          submissions: nextSubmissions,
          portfolioProjects: nextPortfolio,
          drafts: nextDrafts,
        };
      });

      return createdSubmission;
    },
    [commitWithAchievements],
  );

  const toggleProjectVisibility = useCallback(
    (projectId: string) => {
      commitWithAchievements((prev) => ({
        ...prev,
        portfolioProjects: prev.portfolioProjects.map((p) =>
          p.id === projectId
            ? { ...p, visibility: p.visibility === 'private' ? 'preview-ready' : 'private' }
            : p,
        ),
      }));
    },
    [commitWithAchievements],
  );

  const updatePortfolioDescription = useCallback(
    (projectId: string, projectDescription: string) => {
      const cleaned = projectDescription.trim();
      if (!cleaned) return;
      commitWithAchievements((prev) => ({
        ...prev,
        portfolioProjects: prev.portfolioProjects.map((p) =>
          p.id === projectId ? { ...p, projectDescription: cleaned } : p,
        ),
      }));
    },
    [commitWithAchievements],
  );

  const removePortfolioProject = useCallback(
    (projectId: string) => {
      commitWithAchievements((prev) => ({
        ...prev,
        portfolioProjects: prev.portfolioProjects.filter((p) => p.id !== projectId),
      }));
    },
    [commitWithAchievements],
  );

  const addEarning = useCallback(
    (input: Omit<Earning, 'id' | 'createdAt'>) => {
      commitWithAchievements((prev) => ({
        ...prev,
        earnings: [
          {
            ...input,
            id: makeId('earn'),
            createdAt: new Date().toISOString(),
          },
          ...prev.earnings,
        ],
      }));
    },
    [commitWithAchievements],
  );

  const updateEarning = useCallback(
    (id: string, updates: Partial<Omit<Earning, 'id' | 'createdAt'>>) => {
      commitWithAchievements((prev) => ({
        ...prev,
        earnings: prev.earnings.map((e) => (e.id === id ? { ...e, ...updates } : e)),
      }));
    },
    [commitWithAchievements],
  );

  const deleteEarning = useCallback(
    (id: string) => {
      commitWithAchievements((prev) => ({
        ...prev,
        earnings: prev.earnings.filter((e) => e.id !== id),
      }));
    },
    [commitWithAchievements],
  );

  const recordFocusSession = useCallback(
    (session: Omit<FocusSession, 'id'>) => {
      commitWithAchievements((prev) => ({
        ...prev,
        focusSessions: [{ ...session, id: makeId('focus') }, ...prev.focusSessions],
      }));
    },
    [commitWithAchievements],
  );

  const updatePreferences = useCallback((updates: Partial<AppPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        ...updates,
      },
    }));
  }, []);

  const updateWebsiteProject = useCallback(
    (updater: (prev: WebsiteProjectState) => WebsiteProjectState) => {
      setState((prev) => {
        const currentPro = prev.proWorkspace ?? createDefaultProWorkspace();
        const updatedProject = updater(currentPro.websiteProject);
        return {
          ...prev,
          proWorkspace: {
            ...currentPro,
            websiteProject: {
              ...updatedProject,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [],
  );

  const saveExplorerRoadmap = useCallback(
    (track: ExplorerSkillTrack, roadmap: SkillExplorerRoadmap) => {
      setState((prev) => {
        const currentPro = prev.proWorkspace ?? createDefaultProWorkspace();
        return {
          ...prev,
          proWorkspace: {
            ...currentPro,
            explorerRoadmaps: {
              ...currentPro.explorerRoadmaps,
              [track]: roadmap,
            },
          },
        };
      });
    },
    [],
  );

  const saveExplorerFeedback = useCallback(
    (track: ExplorerSkillTrack, feedback: SkillExplorerFeedback) => {
      setState((prev) => {
        const currentPro = prev.proWorkspace ?? createDefaultProWorkspace();
        return {
          ...prev,
          proWorkspace: {
            ...currentPro,
            explorerChallengeFeedback: {
              ...currentPro.explorerChallengeFeedback,
              [track]: feedback,
            },
          },
        };
      });
    },
    [],
  );

  const addProjectPlan = useCallback((plan: ProjectMentorPlan) => {
    setState((prev) => {
      const currentPro = prev.proWorkspace ?? createDefaultProWorkspace();
      return {
        ...prev,
        proWorkspace: {
          ...currentPro,
          projectPlans: [plan, ...currentPro.projectPlans].slice(0, 10),
        },
      };
    });
  }, []);

  const toggleProjectTask = useCallback((planGeneratedAt: string, taskId: string) => {
    setState((prev) => {
      const currentPro = prev.proWorkspace ?? createDefaultProWorkspace();
      return {
        ...prev,
        proWorkspace: {
          ...currentPro,
          projectPlans: currentPro.projectPlans.map((plan) =>
            plan.generatedAt === planGeneratedAt
              ? {
                  ...plan,
                  tasks: plan.tasks.map((t) =>
                    t.id === taskId ? { ...t, completed: !t.completed } : t,
                  ),
                }
              : plan,
          ),
        },
      };
    });
  }, []);

  const saveProjectTaskReview = useCallback(
    (planGeneratedAt: string, taskId: string, review: ProjectMentorReview) => {
      setState((prev) => {
        const currentPro = prev.proWorkspace ?? createDefaultProWorkspace();
        return {
          ...prev,
          proWorkspace: {
            ...currentPro,
            projectTaskReviews: {
              ...currentPro.projectTaskReviews,
              [`${planGeneratedAt}::${taskId}`]: review,
            },
          },
        };
      });
    },
    [],
  );

  const toggleExplorerLesson = useCallback((track: ExplorerSkillTrack, lessonId: string) => {
    setState((prev) => {
      const currentPro = prev.proWorkspace ?? createDefaultProWorkspace();
      const existing = currentPro.explorerLessonProgress?.[track] ?? [];
      const nextList = existing.includes(lessonId)
        ? existing.filter((id) => id !== lessonId)
        : [...existing, lessonId];
      return {
        ...prev,
        proWorkspace: {
          ...currentPro,
          explorerLessonProgress: {
            ...(currentPro.explorerLessonProgress ?? {}),
            [track]: nextList,
          },
        },
      };
    });
  }, []);

  const updateEarningHub = useCallback(
    (updater: (prev: EarningHubWorkspaceData) => EarningHubWorkspaceData) => {
      setState((prev) => {
        const currentHub = prev.earningHub ?? createDefaultEarningHubWorkspace();
        return {
          ...prev,
          earningHub: updater(currentHub),
        };
      });
    },
    [],
  );

  const replaceWorkspaceFromCloud = useCallback((remoteState: PratibhaState) => {
    skipNextCounterRef.current = true;
    setState(normalizePratibhaState(remoteState));
  }, []);

  const exportUserDataJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        storageNote: 'PRATIBHA export. Uploaded image binaries remain stored locally in browser IndexedDB.',
        data: state,
      },
      null,
      2,
    );
  }, [state]);

  const resetAllLocalData = useCallback(async () => {
    await pratibhaStorage.clearAll();
    setState(createInitialState());
  }, []);

  const value = useMemo<PratibhaContextValue>(
    () => ({
      state,
      completeOnboarding,
      selectSkill,
      updateDisplayName,
      saveDraft,
      clearDraft,
      recordSubmission,
      toggleProjectVisibility,
      updatePortfolioDescription,
      removePortfolioProject,
      addEarning,
      updateEarning,
      deleteEarning,
      recordFocusSession,
      updatePreferences,
      updateWebsiteProject,
      saveExplorerRoadmap,
      saveExplorerFeedback,
      toggleExplorerLesson,
      addProjectPlan,
      toggleProjectTask,
      saveProjectTaskReview,
      updateEarningHub,
      replaceWorkspaceFromCloud,
      localChangeCounter,
      exportUserDataJson,
      resetAllLocalData,
    }),
    [
      state,
      completeOnboarding,
      selectSkill,
      updateDisplayName,
      saveDraft,
      clearDraft,
      recordSubmission,
      toggleProjectVisibility,
      updatePortfolioDescription,
      removePortfolioProject,
      addEarning,
      updateEarning,
      deleteEarning,
      recordFocusSession,
      updatePreferences,
      updateWebsiteProject,
      saveExplorerRoadmap,
      saveExplorerFeedback,
      toggleExplorerLesson,
      addProjectPlan,
      toggleProjectTask,
      saveProjectTaskReview,
      updateEarningHub,
      replaceWorkspaceFromCloud,
      localChangeCounter,
      exportUserDataJson,
      resetAllLocalData,
    ],
  );

  return <PratibhaContext.Provider value={value}>{children}</PratibhaContext.Provider>;
}

export function usePratibhaStore(): PratibhaContextValue {
  const ctx = useContext(PratibhaContext);
  if (!ctx) {
    throw new Error('usePratibhaStore must be used inside PratibhaProvider');
  }
  return ctx;
}
