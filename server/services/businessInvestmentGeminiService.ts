import {
  detectSensitiveFinancialData,
  validateBusinessIdeaExplorerResponse,
  validateInvestmentMentorResponse,
  type BusinessIdeaExplorerResult,
  type InvestmentMentorReply,
} from '../../src/lib/businessAndInvestmentRules.ts';
import {
  AiServiceError,
  getGeminiClient,
  mapGeminiError,
  runFastJsonInteraction,
} from './geminiService.ts';

function requireGemini() {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }
  return ai;
}

const INVESTMENT_SAFETY_SYSTEM_INSTRUCTION = [
  'You are PRATIBHA Investment Mentor, a strictly EDUCATIONAL financial literacy tutor for students and beginners in India.',
  'STRICT RULES:',
  '1. You are NOT a registered financial adviser or broker.',
  '2. NEVER tell a user (especially a minor) which specific stock, mutual fund, ETF, bond, or cryptocurrency to buy, sell, or hold.',
  '3. NEVER promise returns, guaranteed profits, or "safe high-yield" gains.',
  '4. NEVER encourage day trading, leverage, options/futures speculation, crypto gambling, or borrowing to invest.',
  '5. NEVER ask for or store bank account numbers, OTPs, UPI PINs, passwords, Aadhaar/PAN, or brokerage credentials.',
  '6. Always explain risk, uncertainty, time horizon, and costs clearly.',
  '7. Use fictional examples when teaching financial statements, funds, or portfolios.',
  '8. Encourage parent/guardian involvement and qualified independent professional advice for real financial decisions.',
  '9. Keep answers clear, beginner-friendly, calm, and educational.',
].join('\n');

export async function exploreBusinessIdeaWithGemini(input: {
  interests: string;
  skills: string;
  experienceLevel: string;
  availableTime: string;
  startingBudget: string;
  preferredModel: string;
  learningGoals: string;
  advanced?: boolean;
}): Promise<BusinessIdeaExplorerResult> {
  const ai = requireGemini();
  const prompt = [
    input.advanced
      ? 'Generate an ADVANCED deep-dive beginner business exploration report with concrete differentiation, realistic risk mitigation, and a 30-day validation sprint.'
      : 'Generate a practical, honest, beginner-safe business idea exploration report for a student/beginner in India.',
    `Interests: ${input.interests.slice(0, 300)}`,
    `Skills: ${input.skills.slice(0, 300)}`,
    `Experience level: ${input.experienceLevel.slice(0, 80)}`,
    `Available time: ${input.availableTime.slice(0, 80)}`,
    `Starting budget: ${input.startingBudget.slice(0, 80)}`,
    `Preferred business model: ${input.preferredModel.slice(0, 120)}`,
    `Learning goals: ${input.learningGoals.slice(0, 300)}`,
    '',
    'Strict Rules:',
    '- Cover all 10 sections clearly and honestly.',
    '- NEVER guarantee customers, sales, virality, or income.',
    '- Mention school permission rules if relevant to students, and parent/guardian involvement for payments/suppliers/legal eligibility.',
    '- Keep starting costs realistic in INR (₹) as rough hypothetical estimates.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Business Idea Explorer. Recommend practical, ethical, beginner-friendly business learning projects in India with honest risks and zero income guarantees.',
      schema: {
        type: 'object',
        properties: {
          businessIdea: { type: 'string' },
          problemItSolves: { type: 'string' },
          targetAudience: { type: 'string' },
          skillsRequired: { type: 'array', items: { type: 'string' } },
          toolsRequired: { type: 'array', items: { type: 'string' } },
          estimatedStartingCosts: { type: 'string' },
          possibleRisks: { type: 'array', items: { type: 'string' } },
          beginnerRoadmap: { type: 'array', items: { type: 'string' } },
          firstPracticalProject: { type: 'string' },
          evaluationChecklist: { type: 'array', items: { type: 'string' } },
          safetyAndEligibilityNote: { type: 'string' },
        },
        required: [
          'businessIdea',
          'problemItSolves',
          'targetAudience',
          'skillsRequired',
          'toolsRequired',
          'estimatedStartingCosts',
          'possibleRisks',
          'beginnerRoadmap',
          'firstPracticalProject',
          'evaluationChecklist',
        ],
      },
      validate: validateBusinessIdeaExplorerResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function runAdvancedBusinessSimulationWithGemini(input: {
  businessType: string;
  scenario: string;
  numbersSummary: string;
}): Promise<InvestmentMentorReply> {
  const ai = requireGemini();
  const prompt = [
    'Act as an honest business education mentor analyzing a fictional simulation stress-test.',
    `Business model: ${input.businessType.slice(0, 120)}`,
    `Stress-test scenario: ${input.scenario.slice(0, 400)}`,
    `Current fictional numbers: ${input.numbersSummary.slice(0, 400)}`,
    'Explain what happens to cash flow, margins, customer trust, and risk mitigation. Never promise profit.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro Business Simulation Mentor. Give honest financial and operational feedback on fictional business scenarios—zero hype.',
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          keyTakeaways: { type: 'array', items: { type: 'string' } },
          riskReminder: { type: 'string' },
          followUpSuggestions: { type: 'array', items: { type: 'string' } },
        },
        required: ['answer', 'keyTakeaways', 'riskReminder', 'followUpSuggestions'],
      },
      validate: validateInvestmentMentorResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function chatInvestmentMentorWithGemini(input: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  advancedMode?: boolean;
}): Promise<InvestmentMentorReply> {
  if (detectSensitiveFinancialData(input.question)) {
    throw new AiServiceError(
      'For your safety, please never enter OTPs, UPI PINs, bank account numbers, card details, or passwords into PRATIBHA Investment Mentor.',
      400,
      'SENSITIVE_FINANCIAL_DATA_BLOCKED',
    );
  }

  const ai = requireGemini();
  const compactHistory = input.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Learner' : 'Mentor'}: ${m.text.slice(0, 350)}`)
    .join('\n');

  const prompt = [
    compactHistory ? `Recent educational conversation:\n${compactHistory}\n` : '',
    `Current learner question: ${input.question.slice(0, 600)}`,
    input.advancedMode
      ? 'Provide a deeper Pro educational breakdown with concrete fictional numbers, comparisons, common misconceptions, and a short comprehension question.'
      : 'Provide a clear beginner-friendly educational explanation using simple analogies or fictional examples.',
    'Remember: NEVER recommend buying/selling any specific real stock, mutual fund, or crypto; ALWAYS explain risk clearly.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction: INVESTMENT_SAFETY_SYSTEM_INSTRUCTION,
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          keyTakeaways: { type: 'array', items: { type: 'string' } },
          riskReminder: { type: 'string' },
          followUpSuggestions: { type: 'array', items: { type: 'string' } },
        },
        required: ['answer', 'keyTakeaways', 'riskReminder', 'followUpSuggestions'],
      },
      validate: validateInvestmentMentorResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function generateInvestmentCaseStudyWithGemini(input: {
  topic: string;
  difficulty: string;
}): Promise<InvestmentMentorReply> {
  const ai = requireGemini();
  const prompt = [
    'Generate a detailed FICTIONAL investment case study for financial literacy education (NOT real stock advice).',
    `Topic: ${input.topic.slice(0, 160)}`,
    `Level: ${input.difficulty.slice(0, 60)}`,
    'Invent clearly labeled fictional company/fund names and numbers. Walk through what looks strong, what risks stand out, and include 2 reflection questions for the learner.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction: INVESTMENT_SAFETY_SYSTEM_INSTRUCTION,
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          keyTakeaways: { type: 'array', items: { type: 'string' } },
          riskReminder: { type: 'string' },
          followUpSuggestions: { type: 'array', items: { type: 'string' } },
        },
        required: ['answer', 'keyTakeaways', 'riskReminder', 'followUpSuggestions'],
      },
      validate: validateInvestmentMentorResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}
