import { GoogleGenAI } from '@google/genai';
import { getMissionById, SKILLS } from '../../src/data/skills.ts';
import { recordAiUsageLog } from './aiUsageService.ts';
import {
  validateDesignAssistantResponse,
  validateMissionAssistantResponse,
  validateProofFeedbackResponse,
  validateSkillRecommendationResponse,
  validateWritingAssistantResponse,
} from '../../src/lib/missionRules.ts';
import type {
  DesignAssistantResponse,
  MissionAssistantResponse,
  OnboardingAnswers,
  ProofFeedback,
  SkillRecommendation,
  WritingAssistantResponse,
} from '../../src/types/pratibha.ts';

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BASE64_BYTES = 5 * 1024 * 1024; // 5 MB
const PRIMARY_FAST_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';
const INTERACTION_TIMEOUT_MS = 14000;

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: INTERACTION_TIMEOUT_MS,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export class AiServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'AI_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function mapGeminiError(err: unknown): AiServiceError {
  if (err instanceof AiServiceError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return new AiServiceError(
      'Gemini API credentials are not active or valid. Please check GEMINI_API_KEY in Settings > Secrets.',
      503,
      'GEMINI_AUTH_ERROR',
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new AiServiceError(
      'Gemini API quota limit reached. Please wait a moment and try again.',
      429,
      'GEMINI_QUOTA',
    );
  }
  if (msg.includes('TIMED_OUT')) {
    return new AiServiceError(
      'The AI check took longer than expected. Your draft is safely saved—please try again.',
      504,
      'GEMINI_TIMEOUT',
    );
  }
  return new AiServiceError(
    'Unable to reach the AI evaluation service right now. Your draft is safely saved—please try again in a moment.',
    502,
    'GEMINI_UNAVAILABLE',
  );
}

function isNonRetryableAuthOrQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('403') ||
    msg.includes('429')
  );
}

export function extractJsonFromAiText(rawText: string | undefined): unknown {
  let cleaned = (rawText ?? '').trim();
  if (!cleaned) {
    throw new AiServiceError('AI returned an empty response. Please retry.', 502, 'EMPTY_AI_RESPONSE');
  }
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new AiServiceError('AI response was not valid JSON. Please retry.', 502, 'INVALID_AI_RESPONSE');
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = INTERACTION_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('TIMED_OUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export type FastInteractionInput =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    >;

export async function runFastJsonInteraction<T>(params: {
  ai: GoogleGenAI;
  input: FastInteractionInput;
  systemInstruction: string;
  schema: Record<string, unknown>;
  validate: (parsed: unknown) => { ok: true; value: T } | { ok: false; error: string };
  primaryModel?: string;
  fallbackModel?: string;
}): Promise<T> {
  const primary = params.primaryModel ?? PRIMARY_FAST_MODEL;
  const fallback = params.fallbackModel ?? FALLBACK_MODEL;

  const attempts: Array<{ model: string; thinkingLevel: 'minimal' | 'low'; delayBeforeMs?: number }> = [
    { model: primary, thinkingLevel: 'minimal' },
    { model: primary, thinkingLevel: 'minimal', delayBeforeMs: 250 },
    { model: fallback, thinkingLevel: 'low' },
  ];

  let lastError: unknown;
  const startedAt = Date.now();
  for (const attempt of attempts) {
    if (attempt.delayBeforeMs) {
      await new Promise((r) => setTimeout(r, attempt.delayBeforeMs));
    }
    try {
      const interaction = await withTimeout(
        params.ai.interactions.create({
          model: attempt.model,
          input: params.input,
          system_instruction: params.systemInstruction,
          generation_config: {
            thinking_level: attempt.thinkingLevel,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: params.schema,
          },
          store: false,
        }),
      );

      const parsed = extractJsonFromAiText(interaction.output_text);
      const validated = params.validate(parsed);
      if (!validated.ok) {
        throw new AiServiceError(validated.error, 502, 'INVALID_AI_RESPONSE');
      }
      recordAiUsageLog({
        action: 'gemini_interaction',
        model: attempt.model,
        status: 'ok',
        latencyMs: Date.now() - startedAt,
      });
      return validated.value;
    } catch (err) {
      lastError = err;
      if (isNonRetryableAuthOrQuotaError(err)) {
        const mapped = mapGeminiError(err);
        recordAiUsageLog({
          action: 'gemini_interaction',
          model: attempt.model,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          errorCode: mapped.code,
        });
        throw err;
      }
    }
  }
  const mappedFinal = mapGeminiError(lastError);
  recordAiUsageLog({
    action: 'gemini_interaction',
    model: fallback,
    status: 'error',
    latencyMs: Date.now() - startedAt,
    errorCode: mappedFinal.code,
  });
  throw lastError;
}

export async function recommendSkillWithGemini(
  answers: OnboardingAnswers,
): Promise<SkillRecommendation> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run Skill DNA recommendations.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const prompt = [
    'Analyze this beginner learner profile from India and recommend EXACTLY ONE of the two available Phase 1 skills:',
    '1. "canva-poster-design" — Canva Poster Design (visual layout, typography, colour harmony, local business & event posters, works on phone or laptop)',
    '2. "content-writing" — Content Writing (clear explanations, hooks, product descriptions, captions, structured articles, works on phone or laptop)',
    '',
    'Learner Skill DNA answers:',
    `- Display name: ${answers.displayName || 'Not provided'}`,
    `- Interests: ${answers.interests.join(', ') || 'None specified'}`,
    `- Existing abilities: ${answers.existingAbilities.join(', ') || 'Starting fresh'}`,
    `- Learning goal: ${answers.learningGoal?.trim() || 'Build practical digital skill proof'}`,
    `- Available hours per day: ${answers.hoursPerDay} hours`,
    `- Primary device: ${answers.device}`,
    `- Preferred work type: ${answers.preferredWorkType}`,
    `- Experience level: ${answers.experienceLevel}`,
    '',
    'Rules:',
    '- Reference the user’s actual answers (including their learning goal) directly in your explanation.',
    '- Never promise guaranteed income or suggest unsafe outreach for minors.',
    '- Give a realistic, practical starting rationale and one concrete first action for Day 1.',
  ].join('\n');

  try {
    const result = await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Skill DNA Advisor. Recommend strictly either "canva-poster-design" or "content-writing". Be warm, grounded, honest, and age-appropriate.',
      schema: {
        type: 'object',
        properties: {
          recommendedSkillId: {
            type: 'string',
            enum: ['canva-poster-design', 'content-writing'],
            description: 'Strictly either "canva-poster-design" or "content-writing".',
          },
          explanation: {
            type: 'string',
            description: '2-3 sentences explaining the choice by directly referencing the user answers.',
          },
          whyReasonable: {
            type: 'string',
            description: '1-2 sentences explaining why this is a practical starting point given their device and hours.',
          },
          firstAction: {
            type: 'string',
            description: 'One clear, concrete first action to take on Day 1.',
          },
        },
        required: ['recommendedSkillId', 'explanation', 'whyReasonable', 'firstAction'],
      },
      validate: validateSkillRecommendationResponse,
    });

    return {
      ...result,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export interface EvaluateSubmissionInput {
  missionId: string;
  submissionType: 'text' | 'image';
  textContent?: string;
  imageDataUrl?: string;
  projectDescription?: string;
  supportingFileName?: string;
  supportingFileContent?: string;
}

export function parseDataUrl(dataUrl: string): { mimeType: string; base64Data: string } {
  const match = /^data:([a-zA-Z0-9/+.-]+)(?:;[^;,]+)*;base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new AiServiceError('Invalid image format. Please upload a PNG, JPG, or WebP image.', 400, 'INVALID_IMAGE');
  }
  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const base64Data = match[2].replace(/\s+/g, '');
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    throw new AiServiceError(
      'Unsupported image type. Please upload a PNG, JPG, or WebP image.',
      400,
      'UNSUPPORTED_MIME',
    );
  }
  const approxBytes = Math.ceil((base64Data.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BASE64_BYTES) {
    throw new AiServiceError(
      'Image file exceeds the 5 MB limit. Please compress or export a smaller image.',
      413,
      'IMAGE_TOO_LARGE',
    );
  }
  return { mimeType, base64Data };
}

export async function evaluateSubmissionWithGemini(
  input: EvaluateSubmissionInput,
): Promise<ProofFeedback> {
  const mission = getMissionById(input.missionId);
  if (!mission) {
    throw new AiServiceError('Unknown mission ID.', 400, 'UNKNOWN_MISSION');
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run the AI Proof Checker.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const skill = SKILLS[mission.skillId];

  const extraContext = [
    input.projectDescription?.trim()
      ? `Project Description by Learner: ${input.projectDescription.trim().slice(0, 800)}`
      : '',
    input.supportingFileName && input.supportingFileContent?.trim()
      ? `Supporting File (${input.supportingFileName.slice(0, 80)}):\n"""\n${input.supportingFileContent.trim().slice(0, 4000)}\n"""`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const evaluationRubric = [
    `Skill Path: ${skill.title}`,
    `Day ${mission.day} Mission: ${mission.title}`,
    `Objective: ${mission.objective}`,
    `Deliverable: ${mission.deliverable}`,
    `Acceptance Criteria:`,
    ...mission.acceptanceCriteria.map((c, idx) => `${idx + 1}. ${c}`),
    `Completion Requirement: ${mission.completionRequirements}`,
    extraContext ? `\n${extraContext}` : '',
    '',
    'Evaluation Criteria & Rules:',
    '- Evaluate Completeness, Quality, Accuracy, Creativity, and exact Mission Requirements.',
    '- Inspect ONLY what is actually present in the submission (never fabricate praise or strengths).',
    '- No numeric scores or percentages.',
    '- Never set verdict="Ready" or completionEligible=true if empty, off-topic, gibberish, or missing core criteria.',
    '- Return a concise 2-sentence summary, 1-3 strengths, 0-3 problems (clear gaps/errors found), 2-3 specific improvements, and 1-2 nextSteps.',
    '- completionEligible=true ONLY when verdict is "Ready".',
  ].join('\n');

  try {
    let interactionInput: FastInteractionInput;

    if (input.submissionType === 'image') {
      if (!input.imageDataUrl) {
        throw new AiServiceError('Please attach an image deliverable before submitting.', 400, 'MISSING_IMAGE');
      }
      const { mimeType, base64Data } = parseDataUrl(input.imageDataUrl);
      const captionNote = input.textContent?.trim()
        ? `\nLearner note accompanying design: "${input.textContent.trim().slice(0, 600)}"`
        : '';
      interactionInput = [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: `${evaluationRubric}${captionNote}\n\nInspect the attached image against the acceptance criteria and return JSON feedback.`,
        },
      ];
    } else {
      const cleanedText = (input.textContent ?? '').trim();
      if (cleanedText.length < 20) {
        throw new AiServiceError(
          'Your written submission is too short to evaluate properly. Please write at least 20 characters matching the mission deliverable.',
          400,
          'TEXT_TOO_SHORT',
        );
      }
      interactionInput = `${evaluationRubric}\n\nSubmitted Work:\n"""\n${cleanedText.slice(0, 12000)}\n"""\n\nEvaluate this written submission against the acceptance criteria and return JSON feedback.`;
    }

    return await runFastJsonInteraction({
      ai,
      input: interactionInput,
      systemInstruction:
        'You are the PRATIBHA AI Proof Checker. Inspect student work honestly across completeness, quality, accuracy, creativity, and mission criteria. Be concise, accurate, and strict on quality.',
      schema: {
        type: 'object',
        properties: {
          verdict: {
            type: 'string',
            enum: ['Ready', 'Almost there', 'Needs improvement'],
            description: 'Strictly one of: "Ready", "Almost there", or "Needs improvement".',
          },
          summary: {
            type: 'string',
            description: 'Concise 2-3 sentence evaluation referencing specific details observed.',
          },
          strengths: {
            type: 'array',
            items: { type: 'string' },
            description: '1-3 strengths genuinely observed in the submission.',
          },
          problems: {
            type: 'array',
            items: { type: 'string' },
            description: '0-3 specific issues or missing requirements observed.',
          },
          improvements: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 concrete, actionable improvements.',
          },
          nextSteps: {
            type: 'array',
            items: { type: 'string' },
            description: '1-2 clear next actions for the learner.',
          },
          completionEligible: {
            type: 'boolean',
            description: 'True ONLY when verdict is "Ready" and mission requirements are met.',
          },
          portfolioSummary: {
            type: 'string',
            description: 'Short 1-2 sentence portfolio description of this completed deliverable.',
          },
        },
        required: [
          'verdict',
          'summary',
          'strengths',
          'problems',
          'improvements',
          'nextSteps',
          'completionEligible',
          'portfolioSummary',
        ],
      },
      validate: validateProofFeedbackResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function assistMissionWithGemini(input: {
  missionId: string;
  question: string;
  draftExcerpt?: string;
}): Promise<MissionAssistantResponse> {
  const mission = getMissionById(input.missionId);
  if (!mission) {
    throw new AiServiceError('Unknown mission ID.', 400, 'UNKNOWN_MISSION');
  }

  const question = input.question.trim().slice(0, 1200);
  if (question.length < 3) {
    throw new AiServiceError('Please write a question of at least 3 characters.', 400, 'QUESTION_TOO_SHORT');
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use the AI Mission Assistant.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const skill = SKILLS[mission.skillId];
  const draftContext = input.draftExcerpt?.trim()
    ? `\nLearner's current draft notes/work (use only to tailor hints):\n"""\n${input.draftExcerpt.trim().slice(0, 2000)}\n"""`
    : '';

  const prompt = [
    `Skill Path: ${skill.title}`,
    `Day ${mission.day} Mission: ${mission.title}`,
    `Objective: ${mission.objective}`,
    `Instructions:\n${mission.instructions.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    `Required Deliverable: ${mission.deliverable}`,
    `Acceptance Criteria:\n${mission.acceptanceCriteria.map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
    draftContext,
    '',
    `Learner Question: "${question}"`,
    '',
    'Coaching Rules:',
    '- Explain clearly in beginner-friendly language suited for students in India.',
    '- Give helpful hints and one small illustrative example (clearly adaptable), WITHOUT writing the full finished deliverable for the learner.',
    '- Keep guidance strictly aligned with the mission criteria above.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA AI Mission Coach. Help beginners understand instructions, give targeted hints, and illustrate with a brief example without doing the full assignment for them.',
      schema: {
        type: 'object',
        properties: {
          answer: {
            type: 'string',
            description: 'Clear, direct answer to the learner question using the mission context.',
          },
          hints: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 practical hints to help the learner complete the mission themselves.',
          },
          exampleIdea: {
            type: 'string',
            description: 'A brief sample angle or micro-example showing how to approach it without completing the whole task.',
          },
          nextStep: {
            type: 'string',
            description: 'One immediate next step the learner can take right now.',
          },
        },
        required: ['answer', 'hints', 'exampleIdea', 'nextStep'],
      },
      validate: validateMissionAssistantResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function assistWritingWithGemini(input: {
  missionId: string;
  draftText: string;
}): Promise<WritingAssistantResponse> {
  const mission = getMissionById(input.missionId);
  if (!mission) {
    throw new AiServiceError('Unknown mission ID.', 400, 'UNKNOWN_MISSION');
  }
  if (mission.skillId !== 'content-writing') {
    throw new AiServiceError(
      'AI Writing Assistant is available on Content Writing missions.',
      400,
      'WRONG_SKILL_FOR_WRITING_ASSISTANT',
    );
  }

  const cleanedDraft = input.draftText.trim().slice(0, 12000);
  if (cleanedDraft.length < 15) {
    throw new AiServiceError(
      'Please write at least 15 characters in your draft before asking the AI Writing Assistant.',
      400,
      'DRAFT_TOO_SHORT',
    );
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use the AI Writing Assistant.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const prompt = [
    `Content Writing Mission: Day ${mission.day} — ${mission.title}`,
    `Deliverable Goal: ${mission.deliverable}`,
    `Acceptance Criteria:\n${mission.acceptanceCriteria.map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
    '',
    'Learner Draft Text:',
    `"""\n${cleanedDraft}\n"""`,
    '',
    'Review Rules:',
    '- Suggest 2-3 stronger, sharper headline options relevant to this draft.',
    '- Spot real grammar, punctuation, or spelling issues present in the draft (say "No major grammar errors noticed." if clean).',
    '- Explain any unclear or wordy sentences with original snippet, why it feels unclear, and a clearer alternative.',
    '- Suggest alternative wording options to improve punch and readability.',
    '- NEVER rewrite the entire submission or fabricate errors not in the text.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA AI Writing Assistant. Provide structured critique—headlines, grammar notes, readability review, unclear sentences, and alternative wording—without replacing the learner draft.',
      schema: {
        type: 'object',
        properties: {
          overallReadability: {
            type: 'string',
            description: 'Honest 1-2 sentence assessment of clarity, flow, and tone of the draft.',
          },
          headlineSuggestions: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 stronger headline or hook options for the learner to consider.',
          },
          grammarIssues: {
            type: 'array',
            items: { type: 'string' },
            description: 'Specific grammar, spelling, or punctuation observations found in the draft.',
          },
          unclearSentences: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                original: { type: 'string' },
                issue: { type: 'string' },
                suggestion: { type: 'string' },
              },
              required: ['original', 'issue', 'suggestion'],
            },
            description: 'Up to 3 unclear or awkward sentences with why and how to clarify them.',
          },
          alternativeWording: {
            type: 'array',
            items: { type: 'string' },
            description: '2-4 specific alternative word or phrase suggestions.',
          },
        },
        required: [
          'overallReadability',
          'headlineSuggestions',
          'grammarIssues',
          'unclearSentences',
          'alternativeWording',
        ],
      },
      validate: validateWritingAssistantResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function assistDesignWithGemini(input: {
  missionId: string;
  imageDataUrl: string;
  designNotes?: string;
}): Promise<DesignAssistantResponse> {
  const mission = getMissionById(input.missionId);
  if (!mission) {
    throw new AiServiceError('Unknown mission ID.', 400, 'UNKNOWN_MISSION');
  }
  if (mission.skillId !== 'canva-poster-design') {
    throw new AiServiceError(
      'AI Design Assistant is available on Canva Poster Design missions.',
      400,
      'WRONG_SKILL_FOR_DESIGN_ASSISTANT',
    );
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use the AI Design Assistant.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const { mimeType, base64Data } = parseDataUrl(input.imageDataUrl);
  const noteContext = input.designNotes?.trim()
    ? `\nLearner design notes: "${input.designNotes.trim().slice(0, 600)}"`
    : '';

  const prompt = [
    `Canva Poster Design Mission: Day ${mission.day} — ${mission.title}`,
    `Deliverable Goal: ${mission.deliverable}`,
    `Acceptance Criteria:\n${mission.acceptanceCriteria.map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
    noteContext,
    '',
    'Visual Critique Rules:',
    '- Inspect ONLY what is actually visible in the uploaded poster image.',
    '- Never invent or claim text, colours, icons, or layout elements that are not visible in the image.',
    '- Check readability (font legibility, text size, spacing), visual hierarchy (what eye sees first vs secondary info), colour contrast (foreground/background legibility), and layout balance/margins.',
    '- Provide concrete, actionable design improvements.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: [
        { type: 'image', mime_type: mimeType, data: base64Data },
        { type: 'text', text: prompt },
      ],
      systemInstruction:
        'You are PRATIBHA AI Design Critique Coach. Analyze only what is genuinely visible in the uploaded poster image across readability, hierarchy, colour contrast, and layout.',
      schema: {
        type: 'object',
        properties: {
          overallImpression: {
            type: 'string',
            description: 'Honest 2-3 sentence summary referencing visible elements in the poster.',
          },
          readabilityIssues: {
            type: 'array',
            items: { type: 'string' },
            description: 'Specific readability observations from the image.',
          },
          hierarchyFeedback: {
            type: 'array',
            items: { type: 'string' },
            description: 'Observations about focal point, title/subtitle scale, and visual order.',
          },
          contrastFeedback: {
            type: 'array',
            items: { type: 'string' },
            description: 'Observations about foreground vs background colour contrast.',
          },
          layoutSuggestions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Actionable spacing, alignment, margin, and layout improvements.',
          },
        },
        required: [
          'overallImpression',
          'readabilityIssues',
          'hierarchyFeedback',
          'contrastFeedback',
          'layoutSuggestions',
        ],
      },
      validate: validateDesignAssistantResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}
