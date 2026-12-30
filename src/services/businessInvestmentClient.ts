import { getInMemoryAuthToken } from './aiClient.ts';
import type {
  BusinessIdeaExplorerResult,
  InvestmentMentorReply,
} from '../lib/businessAndInvestmentRules.ts';

async function callBusinessAi<T>(payload: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const authToken = getInMemoryAuthToken();
  if (authToken) {
    headers['x-pratibha-auth'] = authToken;
  }

  const res = await fetch('/api/ai', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  const json = (await res.json().catch(() => null)) as
    | { ok: true; data: T }
    | { ok: false; error?: string; code?: string }
    | null;

  if (!res.ok || !json || !json.ok) {
    const err = json && !json.ok ? json : null;
    const message = err?.error || `AI request failed (${res.status}).`;
    const e = new Error(message) as Error & { code?: string; status?: number };
    e.code = err?.code;
    e.status = res.status;
    throw e;
  }
  return json.data;
}

export function requestBusinessIdeaExplorer(
  input: {
    interests: string;
    skills: string;
    experienceLevel: string;
    availableTime: string;
    startingBudget: string;
    preferredModel: string;
    learningGoals: string;
  },
  advanced = false,
): Promise<BusinessIdeaExplorerResult> {
  return callBusinessAi<BusinessIdeaExplorerResult>({
    action: advanced ? 'advanced_business_explorer' : 'business_idea_explorer',
    ...input,
  });
}

export function requestAdvancedBusinessSimulation(input: {
  businessType: string;
  scenario: string;
  numbersSummary: string;
}): Promise<InvestmentMentorReply> {
  return callBusinessAi<InvestmentMentorReply>({
    action: 'advanced_business_simulation',
    ...input,
  });
}

export function requestInvestmentMentorChat(input: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  advancedMode?: boolean;
}): Promise<InvestmentMentorReply> {
  return callBusinessAi<InvestmentMentorReply>({
    action: input.advancedMode ? 'advanced_financial_literacy_mentor' : 'investment_mentor',
    question: input.question,
    history: input.history,
  });
}

export function requestInvestmentCaseStudy(input: {
  topic: string;
  difficulty: string;
}): Promise<InvestmentMentorReply> {
  return callBusinessAi<InvestmentMentorReply>({
    action: 'advanced_investment_case_study',
    ...input,
  });
}
