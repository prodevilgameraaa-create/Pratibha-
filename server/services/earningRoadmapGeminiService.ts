import {
  AiServiceError,
  getGeminiClient,
  mapGeminiError,
  runFastJsonInteraction,
} from './geminiService.ts';
import type { SkillEarningRoadmap, VerifiedPlatform } from '../../src/lib/earningRoadmapRules.ts';

export interface OpportunityFinderResult {
  skillTitle: string;
  mode: 'basic' | 'advanced';
  importantHonestyNote: string;
  customerCategories: Array<{ category: string; whyTheyNeedIt: string; bestStarterOffer: string }>;
  industries: string[];
  researchMethods: string[];
  searchQueries: string[];
  outreachPrepChecklist: string[];
  legitimacyAndScamChecks: string[];
  channelComparisons: Array<{ channel: string; bestFor: string; caution: string }>;
  advancedAngles: string[];
}

export interface EarningMentorResult {
  whatToDo: string;
  whyItMatters: string;
  howToDoIt: string[];
  whatSuccessLooksLike: string;
  suggestedStageNumber: number;
  safetyReminder: string;
  proDeepDiveTip?: string;
}

export interface SimulationReviewResult {
  verdict: 'Strong' | 'Developing' | 'Needs Work';
  score: number;
  summaryFeedback: string;
  strengths: string[];
  improvements: string[];
  revisedSnippetTip: string;
}

function requireAi() {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use live AI earning tools.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }
  return ai;
}

function nonEmptyStringArray(raw: unknown, max = 8): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
    .slice(0, max);
}

export async function findOpportunitiesWithGemini(input: {
  roadmap: SkillEarningRoadmap;
  platforms: VerifiedPlatform[];
  targetRegion?: string;
  learnerContext?: string;
  isProAdvanced: boolean;
}): Promise<OpportunityFinderResult> {
  const ai = requireAi();
  const mode = input.isProAdvanced ? 'advanced' : 'basic';

  const platformFacts = input.platforms
    .map(
      (p) =>
        `- ${p.name}: Age="${p.minAgeSummary}" | Fees="${p.feesSummary}"`,
    )
    .join('\n');

  const prompt = [
    `Generate practical, ethical customer-research guidance for the skill: "${input.roadmap.skillTitle}".`,
    `Mode: ${mode === 'advanced' ? 'ADVANCED PRO (deeper B2B/niche analysis & extra positioning angles)' : 'BASIC FREE (core customer categories, research steps & scam checks)'}`,
    `Preferred Region / Setting: ${(input.targetRegion || 'India & online global channels').slice(0, 120)}`,
    input.learnerContext ? `Learner Note: ${input.learnerContext.slice(0, 400)}` : '',
    input.roadmap.isFinanceEducationalOnly
      ? 'STRICT SAFETY: Finance-related skill — EDUCATIONAL templates/literacy ONLY. Never encourage speculative trading, stock-picking, or minor investing!'
      : '',
    '',
    'Verified Platform Policy Facts (DO NOT contradict or invent fake fees/ages):',
    platformFacts,
    '',
    'Rules:',
    '- NEVER pretend you searched the live web for real named businesses or invented live leads/emails.',
    '- Clearly frame all suggestions as research categories, search queries, and preparation guides.',
    '- Include real scam/fake-client/payment-request red flags and protect minors (no age-bypass advice).',
    '- No guaranteed income or fake statistics.',
    mode === 'advanced'
      ? '- Provide 3–4 sharp advancedAngles (retainers, bundles, underserved niches).'
      : '- Keep advancedAngles concise or empty (1 starter tip max).',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA AI Opportunity Finder. Help learners discover realistic customer categories, ethical research methods, search queries, and safety checks without ever fabricating live customer leads, prices, or guaranteed earnings.',
      schema: {
        type: 'object',
        properties: {
          importantHonestyNote: { type: 'string' },
          customerCategories: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: { type: 'string' },
                whyTheyNeedIt: { type: 'string' },
                bestStarterOffer: { type: 'string' },
              },
              required: ['category', 'whyTheyNeedIt', 'bestStarterOffer'],
            },
          },
          industries: { type: 'array', items: { type: 'string' } },
          researchMethods: { type: 'array', items: { type: 'string' } },
          searchQueries: { type: 'array', items: { type: 'string' } },
          outreachPrepChecklist: { type: 'array', items: { type: 'string' } },
          legitimacyAndScamChecks: { type: 'array', items: { type: 'string' } },
          channelComparisons: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                channel: { type: 'string' },
                bestFor: { type: 'string' },
                caution: { type: 'string' },
              },
              required: ['channel', 'bestFor', 'caution'],
            },
          },
          advancedAngles: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'importantHonestyNote',
          'customerCategories',
          'industries',
          'researchMethods',
          'searchQueries',
          'outreachPrepChecklist',
          'legitimacyAndScamChecks',
          'channelComparisons',
          'advancedAngles',
        ],
      },
      validate: (parsed) => {
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'Invalid AI response format.' };
        }
        const p = parsed as Record<string, unknown>;
        const categories = Array.isArray(p.customerCategories)
          ? p.customerCategories
              .map((c) => {
                const obj = c as Record<string, unknown>;
                return {
                  category: String(obj?.category || '').trim(),
                  whyTheyNeedIt: String(obj?.whyTheyNeedIt || '').trim(),
                  bestStarterOffer: String(obj?.bestStarterOffer || '').trim(),
                };
              })
              .filter((c) => c.category && c.whyTheyNeedIt)
              .slice(0, 6)
          : [];
        const comparisons = Array.isArray(p.channelComparisons)
          ? p.channelComparisons
              .map((c) => {
                const obj = c as Record<string, unknown>;
                return {
                  channel: String(obj?.channel || '').trim(),
                  bestFor: String(obj?.bestFor || '').trim(),
                  caution: String(obj?.caution || '').trim(),
                };
              })
              .filter((c) => c.channel)
              .slice(0, 5)
          : [];
        if (categories.length === 0) {
          return { ok: false, error: 'AI returned no customer categories. Please try again.' };
        }
        return {
          ok: true,
          value: {
            skillTitle: input.roadmap.skillTitle,
            mode,
            importantHonestyNote:
              String(p.importantHonestyNote || '').trim() ||
              'These are structured research guides and categories—not pre-verified live client leads. Verify every prospect independently before outreach.',
            customerCategories: categories,
            industries: nonEmptyStringArray(p.industries, 8),
            researchMethods: nonEmptyStringArray(p.researchMethods, 6),
            searchQueries: nonEmptyStringArray(p.searchQueries, 8),
            outreachPrepChecklist: nonEmptyStringArray(p.outreachPrepChecklist, 6),
            legitimacyAndScamChecks: nonEmptyStringArray(p.legitimacyAndScamChecks, 6),
            channelComparisons: comparisons,
            advancedAngles: mode === 'advanced' ? nonEmptyStringArray(p.advancedAngles, 5) : [],
          },
        };
      },
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function mentorEarningNextStepWithGemini(input: {
  skillTitle: string;
  isFinanceEducationalOnly: boolean;
  lessonsCompleted: number;
  missionsCompleted: number;
  portfolioCount: number;
  completedStages: number[];
  currentStage: number;
  simulationsCount: number;
  opportunitiesCount: number;
  userQuestion?: string;
  isProAdvanced: boolean;
}): Promise<EarningMentorResult> {
  const ai = requireAi();
  const prompt = [
    'You are the PRATIBHA Personal Earning Mentor. Give the learner ONE concrete, practical next action grounded in their REAL progress below:',
    `- Selected Skill: ${input.skillTitle}`,
    `- Lessons Completed: ${input.lessonsCompleted}`,
    `- Missions Completed: ${input.missionsCompleted}`,
    `- Saved Prooffolio / Portfolio Projects: ${input.portfolioCount}`,
    `- Completed Earning Roadmap Stages (1-8): ${input.completedStages.length ? input.completedStages.join(', ') : 'None yet'}`,
    `- Current Active Stage: Stage ${input.currentStage}`,
    `- Practice Simulations Completed: ${input.simulationsCount}`,
    `- Tracker Opportunities Logged: ${input.opportunitiesCount}`,
    input.userQuestion ? `- Learner Question: "${input.userQuestion.slice(0, 600)}"` : '',
    input.isFinanceEducationalOnly
      ? 'STRICT SAFETY: Keep guidance strictly educational (templates, literacy, bookkeeping hygiene). Zero speculative investing or minor trading advice!'
      : '',
    '',
    'Output rules:',
    '- Respond specifically with: whatToDo, whyItMatters, howToDoIt (3–4 short crisp steps), whatSuccessLooksLike, suggestedStageNumber (1..8), safetyReminder.',
    '- Never invent fake client leads, fake stats, or income guarantees.',
    '- Protect students/minors: remind about parent/guardian involvement where relevant.',
    input.isProAdvanced
      ? '- Also include proDeepDiveTip: 1 sharp positioning, pricing, or retainer tip.'
      : '- Keep proDeepDiveTip empty string.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are a calm, practical, honest earning mentor for learners and young creators. Tailor every recommendation strictly to the real progress stats provided.',
      schema: {
        type: 'object',
        properties: {
          whatToDo: { type: 'string' },
          whyItMatters: { type: 'string' },
          howToDoIt: { type: 'array', items: { type: 'string' } },
          whatSuccessLooksLike: { type: 'string' },
          suggestedStageNumber: { type: 'integer' },
          safetyReminder: { type: 'string' },
          proDeepDiveTip: { type: 'string' },
        },
        required: [
          'whatToDo',
          'whyItMatters',
          'howToDoIt',
          'whatSuccessLooksLike',
          'suggestedStageNumber',
          'safetyReminder',
        ],
      },
      validate: (parsed) => {
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'Invalid mentor response.' };
        }
        const p = parsed as Record<string, unknown>;
        const whatToDo = String(p.whatToDo || '').trim();
        if (!whatToDo) {
          return { ok: false, error: 'Mentor response missing next action.' };
        }
        const rawStage = Math.round(Number(p.suggestedStageNumber) || input.currentStage);
        const suggestedStageNumber = Math.max(1, Math.min(8, rawStage));
        return {
          ok: true,
          value: {
            whatToDo,
            whyItMatters: String(p.whyItMatters || '').trim(),
            howToDoIt: nonEmptyStringArray(p.howToDoIt, 5),
            whatSuccessLooksLike: String(p.whatSuccessLooksLike || '').trim(),
            suggestedStageNumber,
            safetyReminder:
              String(p.safetyReminder || '').trim() ||
              'Involve a parent/guardian before opening seller accounts or accepting payments if under 18. Never pay upfront fees to "unlock" client work.',
            proDeepDiveTip: input.isProAdvanced
              ? String(p.proDeepDiveTip || '').trim() || undefined
              : undefined,
          },
        };
      },
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function evaluateSimulationWithGemini(input: {
  roadmap: SkillEarningRoadmap;
  submissionText: string;
  includeProExtension: boolean;
}): Promise<SimulationReviewResult> {
  const ai = requireAi();
  const cleaned = input.submissionText.trim().slice(0, 10000);
  if (cleaned.length < 30) {
    throw new AiServiceError(
      'Please write a fuller simulation response (at least 30 characters) so the AI evaluator can critique your real work.',
      400,
      'SIMULATION_TOO_SHORT',
    );
  }

  const prompt = [
    `Evaluate this learner's PRACTICE SIMULATION response (NOT a real client order).`,
    `Skill: ${input.roadmap.skillTitle}`,
    `Fictional Client Brief: ${input.roadmap.simulation.fictionalClientName}`,
    `Context: ${input.roadmap.simulation.clientContext}`,
    `Challenge: ${input.roadmap.simulation.challenge}`,
    `Requested Deliverables:\n- ${input.roadmap.simulation.deliverablesRequested.join('\n- ')}`,
    `Constraints:\n- ${input.roadmap.simulation.constraints.join('\n- ')}`,
    input.includeProExtension
      ? `PRO Scope-Creep Extension Included: ${input.roadmap.simulation.proExtensionPrompt}`
      : '',
    '',
    'Learner Submission:',
    `"""\n${cleaned}\n"""`,
    '',
    'Evaluation Rules:',
    '- Grade ONLY what is genuinely written above. Never invent praise for missing items.',
    '- If empty, gibberish, or off-topic, assign verdict="Needs Work" and low score (0–40).',
    '- Give score 0–100 reflecting clarity, brief fit, deliverable completeness, professionalism, and honesty/safety.',
    '- Provide 1–3 genuine strengths, 1–3 concrete improvements, and 1 crisp revisedSnippetTip.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are the PRATIBHA Practice Simulation Evaluator. Give honest, constructive, rubric-grounded feedback on fictional client practice submissions.',
      schema: {
        type: 'object',
        properties: {
          verdict: { type: 'string', enum: ['Strong', 'Developing', 'Needs Work'] },
          score: { type: 'integer' },
          summaryFeedback: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          improvements: { type: 'array', items: { type: 'string' } },
          revisedSnippetTip: { type: 'string' },
        },
        required: [
          'verdict',
          'score',
          'summaryFeedback',
          'strengths',
          'improvements',
          'revisedSnippetTip',
        ],
      },
      validate: (parsed) => {
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'Invalid simulation review JSON.' };
        }
        const p = parsed as Record<string, unknown>;
        const rawVerdict = String(p.verdict || 'Developing');
        const verdict: SimulationReviewResult['verdict'] =
          rawVerdict === 'Strong' || rawVerdict === 'Needs Work' ? rawVerdict : 'Developing';
        const score = Math.max(0, Math.min(100, Math.round(Number(p.score) || 0)));
        return {
          ok: true,
          value: {
            verdict,
            score,
            summaryFeedback: String(p.summaryFeedback || '').trim(),
            strengths: nonEmptyStringArray(p.strengths, 4),
            improvements: nonEmptyStringArray(p.improvements, 4),
            revisedSnippetTip: String(p.revisedSnippetTip || '').trim(),
          },
        };
      },
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}
