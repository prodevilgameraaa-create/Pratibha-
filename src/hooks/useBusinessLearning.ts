import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BusinessIdeaExplorerResult,
  InvestmentMentorReply,
} from '../lib/businessAndInvestmentRules.ts';
import {
  emptyBusinessLearningState,
  mergeBusinessLearningStates,
  mergeMentorMessages,
  sanitizeBusinessLearningState,
  sanitizeMentorMessages,
} from '../lib/businessLearningSyncRules.ts';

const BIZ_STORAGE_KEY = 'pratibha_biz_inv_progress_v1';
const INV_CHAT_STORAGE_KEY = 'pratibha_investment_mentor_chat_v1';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface ExpenseEntry {
  id: string;
  label: string;
  category: 'Material' | 'Packaging' | 'Printing' | 'Tool' | 'Shipping' | 'Other' | 'Sample Sale';
  amountInr: number;
  kind: 'expense' | 'income';
  createdAt: string;
}

export interface DigitalProductDraft {
  id: string;
  productType: string;
  title: string;
  audience: string;
  problemSolved: string;
  outline: string;
  priceInr: number;
  licenseNote: string;
  checklistDone: string[];
  updatedAt: string;
}

export interface SavedIdeaReport {
  id: string;
  createdAt: string;
  advanced: boolean;
  preferredModel: string;
  report: BusinessIdeaExplorerResult;
}

export interface InvestmentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  meta?: Omit<InvestmentMentorReply, 'answer'>;
  advancedMode?: boolean;
}

export interface BusinessLearningState {
  exploredCategories: string[];
  completedLessons: string[];
  completedMissions: string[];
  completedSimulators: string[];
  quizScores: Record<string, { score: number; total: number; updatedAt: string }>;
  expenseEntries: ExpenseEntry[];
  digitalProductDrafts: DigitalProductDraft[];
  savedIdeas: SavedIdeaReport[];
}

function readLocalState(): BusinessLearningState {
  try {
    const raw = window.localStorage.getItem(BIZ_STORAGE_KEY);
    if (!raw) return emptyBusinessLearningState();
    return sanitizeBusinessLearningState(JSON.parse(raw));
  } catch {
    return emptyBusinessLearningState();
  }
}

function hasAnyBusinessData(s: BusinessLearningState): boolean {
  return (
    s.exploredCategories.length > 0 ||
    s.completedLessons.length > 0 ||
    s.completedMissions.length > 0 ||
    s.completedSimulators.length > 0 ||
    Object.keys(s.quizScores).length > 0 ||
    s.expenseEntries.length > 0 ||
    s.digitalProductDrafts.length > 0 ||
    s.savedIdeas.length > 0
  );
}

function readLocalMessages(): InvestmentChatMessage[] {
  try {
    const raw = window.localStorage.getItem(INV_CHAT_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeMentorMessages(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function useBusinessLearning() {
  const [data, setData] = useState<BusinessLearningState>(() => readLocalState());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const hydratedFromServerRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Cache locally for instant load & offline resilience
  useEffect(() => {
    try {
      window.localStorage.setItem(BIZ_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [data]);

  // Hydrate & safely migrate legacy localStorage records to server database on mount
  useEffect(() => {
    let active = true;
    const migrateAndHydrate = async () => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const local = readLocalState();
        const endpoint = hasAnyBusinessData(local)
          ? {
              url: '/api/business-learning/migrate',
              init: {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include' as const,
                body: JSON.stringify({ state: local }),
              },
            }
          : {
              url: '/api/business-learning',
              init: { method: 'GET', credentials: 'include' as const },
            };

        const res = await fetch(endpoint.url, endpoint.init);
        if (!res.ok) {
          throw new Error('Could not sync learning progress with the server.');
        }
        const json = (await res.json()) as {
          ok?: boolean;
          state?: BusinessLearningState;
        };
        if (!active || !json.ok || !json.state) return;

        const merged = mergeBusinessLearningStates(json.state, local);
        skipNextSaveRef.current = true;
        hydratedFromServerRef.current = true;
        setData(merged);
        setSyncStatus('synced');
      } catch (err) {
        if (!active) return;
        hydratedFromServerRef.current = true;
        setSyncStatus('error');
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Progress is saved on this device only until server connection returns.',
        );
      }
    };
    void migrateAndHydrate();
    return () => {
      active = false;
    };
  }, []);

  // Debounced server persistence on user updates
  useEffect(() => {
    if (!hydratedFromServerRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const res = await fetch('/api/business-learning', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ state: data }),
        });
        if (!res.ok) throw new Error('Unable to save business learning progress to server.');
        setSyncStatus('synced');
      } catch (err) {
        setSyncStatus('error');
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Saved locally; server sync will retry on next change.',
        );
      }
    }, 650);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [data]);

  const markCategoryExplored = useCallback((categoryId: string) => {
    setData((prev) =>
      prev.exploredCategories.includes(categoryId)
        ? prev
        : { ...prev, exploredCategories: [...prev.exploredCategories, categoryId] },
    );
  }, []);

  const toggleLesson = useCallback((lessonId: string) => {
    setData((prev) => ({
      ...prev,
      completedLessons: prev.completedLessons.includes(lessonId)
        ? prev.completedLessons.filter((id) => id !== lessonId)
        : [...prev.completedLessons, lessonId],
    }));
  }, []);

  const toggleMission = useCallback((missionId: string) => {
    setData((prev) => ({
      ...prev,
      completedMissions: prev.completedMissions.includes(missionId)
        ? prev.completedMissions.filter((id) => id !== missionId)
        : [...prev.completedMissions, missionId],
    }));
  }, []);

  const markSimulatorUsed = useCallback((simId: string) => {
    setData((prev) =>
      prev.completedSimulators.includes(simId)
        ? prev
        : { ...prev, completedSimulators: [...prev.completedSimulators, simId] },
    );
  }, []);

  const saveQuizScore = useCallback((quizKey: string, score: number, total: number) => {
    setData((prev) => ({
      ...prev,
      quizScores: {
        ...prev.quizScores,
        [quizKey]: { score, total, updatedAt: new Date().toISOString() },
      },
    }));
  }, []);

  const addExpenseEntry = useCallback((entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => {
    setData((prev) => ({
      ...prev,
      expenseEntries: [
        {
          ...entry,
          id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        },
        ...prev.expenseEntries,
      ],
    }));
  }, []);

  const removeExpenseEntry = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      expenseEntries: prev.expenseEntries.filter((e) => e.id !== id),
    }));
  }, []);

  const saveDigitalProductDraft = useCallback(
    (draft: Omit<DigitalProductDraft, 'id' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const id = draft.id || `dig_${Date.now()}`;
        const existingIdx = prev.digitalProductDrafts.findIndex((d) => d.id === id);
        const full: DigitalProductDraft = { ...draft, id, updatedAt: now };
        const next = [...prev.digitalProductDrafts];
        if (existingIdx >= 0) next[existingIdx] = full;
        else next.unshift(full);
        return { ...prev, digitalProductDrafts: next };
      });
    },
    [],
  );

  const deleteDigitalProductDraft = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      digitalProductDrafts: prev.digitalProductDrafts.filter((d) => d.id !== id),
    }));
  }, []);

  const saveIdeaReport = useCallback(
    (report: BusinessIdeaExplorerResult, preferredModel: string, advanced: boolean) => {
      setData((prev) => ({
        ...prev,
        savedIdeas: [
          {
            id: `idea_${Date.now()}`,
            createdAt: new Date().toISOString(),
            advanced,
            preferredModel,
            report,
          },
          ...prev.savedIdeas,
        ].slice(0, 15),
      }));
    },
    [],
  );

  return {
    data,
    syncStatus,
    syncError,
    markCategoryExplored,
    toggleLesson,
    toggleMission,
    markSimulatorUsed,
    saveQuizScore,
    addExpenseEntry,
    removeExpenseEntry,
    saveDigitalProductDraft,
    deleteDigitalProductDraft,
    saveIdeaReport,
  };
}

export function useInvestmentMentorHistory() {
  const [messages, setMessages] = useState<InvestmentChatMessage[]>(() => readLocalMessages());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const hydratedRef = useRef(false);
  const skipSaveRef = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(INV_CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      setSyncStatus('syncing');
      try {
        const local = readLocalMessages();
        const res =
          local.length > 0
            ? await fetch('/api/business-learning/migrate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ messages: local }),
              })
            : await fetch('/api/business-learning', { credentials: 'include' });

        if (!res.ok) throw new Error('Unable to sync mentor history.');
        const json = (await res.json()) as { ok?: boolean; messages?: InvestmentChatMessage[] };
        if (!active || !json.ok || !Array.isArray(json.messages)) return;
        skipSaveRef.current = true;
        hydratedRef.current = true;
        setMessages(mergeMentorMessages(json.messages, local));
        setSyncStatus('synced');
      } catch {
        if (!active) return;
        hydratedRef.current = true;
        setSyncStatus('error');
      }
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/business-learning/mentor-history', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ messages: messages.slice(-40) }),
        });
        setSyncStatus(res.ok ? 'synced' : 'error');
      } catch {
        setSyncStatus('error');
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [messages]);

  const appendMessage = useCallback((msg: Omit<InvestmentChatMessage, 'id' | 'createdAt'>) => {
    setMessages((prev) => [
      ...prev,
      {
        ...msg,
        id: `ichat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      },
    ]);
  }, []);

  const clearHistory = useCallback(() => {
    setMessages([]);
  }, []);

  return { messages, syncStatus, appendMessage, clearHistory };
}
