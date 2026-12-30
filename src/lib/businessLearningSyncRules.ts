import type { BusinessIdeaExplorerResult, InvestmentMentorReply } from './businessAndInvestmentRules.ts';

export interface ExpenseEntrySync {
  id: string;
  label: string;
  category: 'Material' | 'Packaging' | 'Printing' | 'Tool' | 'Shipping' | 'Other' | 'Sample Sale';
  amountInr: number;
  kind: 'expense' | 'income';
  createdAt: string;
}

export interface DigitalProductDraftSync {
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

export interface SavedIdeaReportSync {
  id: string;
  createdAt: string;
  advanced: boolean;
  preferredModel: string;
  report: BusinessIdeaExplorerResult;
}

export interface InvestmentChatMessageSync {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  meta?: Omit<InvestmentMentorReply, 'answer'>;
  advancedMode?: boolean;
}

export interface BusinessLearningStateSync {
  exploredCategories: string[];
  completedLessons: string[];
  completedMissions: string[];
  completedSimulators: string[];
  quizScores: Record<string, { score: number; total: number; updatedAt: string }>;
  expenseEntries: ExpenseEntrySync[];
  digitalProductDrafts: DigitalProductDraftSync[];
  savedIdeas: SavedIdeaReportSync[];
}

const VALID_EXPENSE_CATEGORIES = new Set([
  'Material',
  'Packaging',
  'Printing',
  'Tool',
  'Shipping',
  'Other',
  'Sample Sale',
]);

export function emptyBusinessLearningState(): BusinessLearningStateSync {
  return {
    exploredCategories: [],
    completedLessons: [],
    completedMissions: [],
    completedSimulators: [],
    quizScores: {},
    expenseEntries: [],
    digitalProductDrafts: [],
    savedIdeas: [],
  };
}

function uniqueStrings(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, 120);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

export function sanitizeBusinessLearningState(raw: unknown): BusinessLearningStateSync {
  if (!raw || typeof raw !== 'object') return emptyBusinessLearningState();
  const obj = raw as Record<string, unknown>;

  const quizScores: BusinessLearningStateSync['quizScores'] = {};
  if (obj.quizScores && typeof obj.quizScores === 'object') {
    for (const [k, v] of Object.entries(obj.quizScores as Record<string, unknown>).slice(0, 120)) {
      if (!v || typeof v !== 'object') continue;
      const q = v as Record<string, unknown>;
      const total = Math.max(1, Math.min(200, Math.round(Number(q.total) || 1)));
      const score = Math.max(0, Math.min(total, Math.round(Number(q.score) || 0)));
      quizScores[k.slice(0, 100)] = {
        score,
        total,
        updatedAt: typeof q.updatedAt === 'string' ? q.updatedAt.slice(0, 40) : new Date().toISOString(),
      };
    }
  }

  const expenseEntries: ExpenseEntrySync[] = [];
  if (Array.isArray(obj.expenseEntries)) {
    for (const item of obj.expenseEntries.slice(0, 200)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      const id = String(e.id || '').trim().slice(0, 80);
      if (!id) continue;
      const category = VALID_EXPENSE_CATEGORIES.has(String(e.category))
        ? (String(e.category) as ExpenseEntrySync['category'])
        : 'Other';
      expenseEntries.push({
        id,
        label: String(e.label || '').trim().slice(0, 140),
        category,
        amountInr: Math.max(0, Math.min(100_000_000, Number(e.amountInr) || 0)),
        kind: e.kind === 'income' ? 'income' : 'expense',
        createdAt: typeof e.createdAt === 'string' ? e.createdAt.slice(0, 40) : new Date().toISOString(),
      });
    }
  }

  const digitalProductDrafts: DigitalProductDraftSync[] = [];
  if (Array.isArray(obj.digitalProductDrafts)) {
    for (const item of obj.digitalProductDrafts.slice(0, 60)) {
      if (!item || typeof item !== 'object') continue;
      const d = item as Record<string, unknown>;
      const id = String(d.id || '').trim().slice(0, 80);
      if (!id) continue;
      digitalProductDrafts.push({
        id,
        productType: String(d.productType || '').trim().slice(0, 80),
        title: String(d.title || '').trim().slice(0, 160),
        audience: String(d.audience || '').trim().slice(0, 240),
        problemSolved: String(d.problemSolved || '').trim().slice(0, 600),
        outline: String(d.outline || '').slice(0, 4000),
        priceInr: Math.max(0, Math.min(1_000_000, Number(d.priceInr) || 0)),
        licenseNote: String(d.licenseNote || '').slice(0, 400),
        checklistDone: uniqueStrings(d.checklistDone, 40),
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt.slice(0, 40) : new Date().toISOString(),
      });
    }
  }

  const savedIdeas: SavedIdeaReportSync[] = [];
  if (Array.isArray(obj.savedIdeas)) {
    for (const item of obj.savedIdeas.slice(0, 25)) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      const id = String(s.id || '').trim().slice(0, 80);
      if (!id || !s.report || typeof s.report !== 'object') continue;
      savedIdeas.push({
        id,
        createdAt: typeof s.createdAt === 'string' ? s.createdAt.slice(0, 40) : new Date().toISOString(),
        advanced: Boolean(s.advanced),
        preferredModel: String(s.preferredModel || '').slice(0, 100),
        report: s.report as BusinessIdeaExplorerResult,
      });
    }
  }

  return {
    exploredCategories: uniqueStrings(obj.exploredCategories, 100),
    completedLessons: uniqueStrings(obj.completedLessons, 400),
    completedMissions: uniqueStrings(obj.completedMissions, 400),
    completedSimulators: uniqueStrings(obj.completedSimulators, 100),
    quizScores,
    expenseEntries,
    digitalProductDrafts,
    savedIdeas,
  };
}

export function sanitizeMentorMessages(raw: unknown): InvestmentChatMessageSync[] {
  if (!Array.isArray(raw)) return [];
  const out: InvestmentChatMessageSync[] = [];
  for (const item of raw.slice(-40)) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const id = String(m.id || '').trim().slice(0, 80);
    const text = String(m.text || '').slice(0, 6000);
    if (!id || !text.trim()) continue;
    out.push({
      id,
      role: m.role === 'assistant' ? 'assistant' : 'user',
      text,
      createdAt: typeof m.createdAt === 'string' ? m.createdAt.slice(0, 40) : new Date().toISOString(),
      meta: m.meta && typeof m.meta === 'object' ? (m.meta as InvestmentChatMessageSync['meta']) : undefined,
      advancedMode: Boolean(m.advancedMode),
    });
  }
  return out;
}

export function mergeByIdNewest<T extends { id: string }>(
  serverItems: T[],
  localItems: T[],
  getTs: (item: T) => string,
  maxItems: number,
): T[] {
  const byId = new Map<string, T>();
  for (const item of serverItems) byId.set(item.id, item);
  for (const item of localItems) {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
    } else if (Date.parse(getTs(item)) > Date.parse(getTs(existing))) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => Date.parse(getTs(b)) - Date.parse(getTs(a)))
    .slice(0, maxItems);
}

export function mergeBusinessLearningStates(
  serverRaw: BusinessLearningStateSync,
  localRaw: BusinessLearningStateSync,
): BusinessLearningStateSync {
  const server = sanitizeBusinessLearningState(serverRaw);
  const local = sanitizeBusinessLearningState(localRaw);

  const quizScores = { ...server.quizScores };
  for (const [k, v] of Object.entries(local.quizScores)) {
    const prev = quizScores[k];
    if (!prev || v.score > prev.score || Date.parse(v.updatedAt) > Date.parse(prev.updatedAt)) {
      quizScores[k] = v;
    }
  }

  return {
    exploredCategories: uniqueStrings([...server.exploredCategories, ...local.exploredCategories], 100),
    completedLessons: uniqueStrings([...server.completedLessons, ...local.completedLessons], 400),
    completedMissions: uniqueStrings([...server.completedMissions, ...local.completedMissions], 400),
    completedSimulators: uniqueStrings([...server.completedSimulators, ...local.completedSimulators], 100),
    quizScores,
    expenseEntries: mergeByIdNewest(server.expenseEntries, local.expenseEntries, (x) => x.createdAt, 200),
    digitalProductDrafts: mergeByIdNewest(
      server.digitalProductDrafts,
      local.digitalProductDrafts,
      (x) => x.updatedAt,
      60,
    ),
    savedIdeas: mergeByIdNewest(server.savedIdeas, local.savedIdeas, (x) => x.createdAt, 25),
  };
}

export function mergeMentorMessages(
  serverRaw: InvestmentChatMessageSync[],
  localRaw: InvestmentChatMessageSync[],
): InvestmentChatMessageSync[] {
  const server = sanitizeMentorMessages(serverRaw);
  const local = sanitizeMentorMessages(localRaw);
  const byId = new Map<string, InvestmentChatMessageSync>();
  for (const m of server) byId.set(m.id, m);
  for (const m of local) {
    if (!byId.has(m.id)) byId.set(m.id, m);
  }
  return Array.from(byId.values())
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(-40);
}
