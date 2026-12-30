import {
  validateAiQuestionModerationResult,
  validateCaseStudyAiEvaluation,
  type AiQuestionModerationOutput,
  type CaseStudyAiEvaluation,
} from '../../src/lib/ownerModerationRules.ts';
import {
  AiServiceError,
  getGeminiClient,
  runFastJsonInteraction,
} from './geminiService.ts';

export async function moderateLiveQuestionWithGemini(params: {
  sessionTitle: string;
  sessionTopic: string;
  sessionCategory: string;
  rulesText: string;
  questionText: string;
  recentSessionQuestions: string[];
}): Promise<AiQuestionModerationOutput> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run live question moderation.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const systemInstruction = `
You are an AI Question Quality & Safety Checker assisting the human host of a PRATIBHA live educational workshop for Indian students and beginners.

Evaluate the submitted question against these 7 criteria:
1. Relevance to the live session topic (${params.sessionTopic}) and category (${params.sessionCategory}).
2. Whether it expresses a genuine question, curiosity, or follow-up.
3. Meaningfulness and understandability.
4. Whether it is repetitive or spam compared to recent submissions.
5. Whether it is deliberately disruptive or trolling.
6. Whether it contains harassment, personal attacks, hate speech, or inappropriate content.
7. Whether it is unrelated advertising, self-promotion, or external recruitment.

CRITICAL MODERATION PHILOSOPHY — YOU MUST OBEY THESE RULES:
- DO NOT reject a beginner's question simply because it is basic or simple.
- DO NOT reject questions because of grammar mistakes, spelling mistakes, Hinglish phrasing, or imperfect English.
- DO NOT reject questions merely because they are short (e.g., "Can I use Canva free?" or "How much to charge first?").
- DO NOT assume an unusual or creative question is time-wasting if it reflects genuine curiosity.
- ALLOW genuine questions about learning, skills, missions, projects, portfolios, freelancing, pricing, digital products, and ethical earning.
- IF YOU ARE UNCERTAIN OR BORDERLINE, classify as "NEEDS_REVIEW" so the human owner reviews it—NEVER auto-reject borderline or genuine beginner questions!
- Only classify as "REJECTED" for clear spam, harassment/abuse, unrelated ads/promotion, or deliberately disruptive content.

Return strictly valid JSON with keys:
{
  "classification": "APPROVED" | "NEEDS_REVIEW" | "REJECTED",
  "relevanceScore": 0-100 integer,
  "reasonCategory": "relevant_question" | "beginner_or_short_genuine" | "unclear_needs_context" | "repetitive_or_spam" | "unrelated_promotion" | "disruptive_or_abusive" | "off_topic",
  "privateReasoning": "1 concise sentence for the private owner dashboard only (never shown to public).",
  "politeExplanation": "Empty string if APPROVED; if NEEDS_REVIEW or REJECTED, a warm, respectful 1-sentence guidance telling the learner why or how to clarify/resubmit without exposing private AI scores or internal reasoning."
}
`.trim();

  const recentExcerpt =
    params.recentSessionQuestions.length > 0
      ? params.recentSessionQuestions.slice(0, 8).map((q, i) => `${i + 1}. ${q}`).join('\n')
      : 'None yet.';

  const prompt = `
Live Session Title: ${params.sessionTitle}
Topic: ${params.sessionTopic}
Category: ${params.sessionCategory}
Session Rules: ${params.rulesText}

Recent Questions in This Session:
${recentExcerpt}

Submitted Message / Question to Evaluate:
"${params.questionText}"

Classify strictly following the beginner-friendly fairness rules above and return JSON only.
`.trim();

  return runFastJsonInteraction<AiQuestionModerationOutput>({
    ai,
    input: prompt,
    systemInstruction,
    schema: {
      type: 'object',
      properties: {
        classification: {
          type: 'string',
          enum: ['APPROVED', 'NEEDS_REVIEW', 'REJECTED'],
        },
        relevanceScore: { type: 'integer' },
        reasonCategory: { type: 'string' },
        privateReasoning: { type: 'string' },
        politeExplanation: { type: 'string' },
      },
      required: [
        'classification',
        'relevanceScore',
        'reasonCategory',
        'privateReasoning',
        'politeExplanation',
      ],
    },
    validate: validateAiQuestionModerationResult,
  });
}

export async function evaluateCaseStudyWithGemini(params: {
  missionId: string;
  missionTitle: string;
  projectTitle: string;
  wantedToBuild: string;
  skillsUsed: string[];
  problemsFaced: string;
  howSolved: string;
  actuallyCreated: string;
  whatLearned: string;
  improveNext: string;
  supportingEvidence: string;
  actualMissionSubmissionText?: string | null;
}): Promise<CaseStudyAiEvaluation> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to evaluate Prooffolio case studies.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const systemInstruction = `
You are an honest educational case-study reviewer for PRATIBHA ("From First Mission to Honest Prooffolio Case Study").
Evaluate whether the learner's case study is complete, coherent, honest, and supported by the mission & project details provided.

Rules:
- Never invent clients, revenue, testimonials, or achievements that the student did not accomplish.
- Check whether "wantedToBuild", "problemsFaced", "howSolved", "actuallyCreated", "whatLearned", and "improveNext" form a realistic, specific reflection matching the mission (${params.missionTitle}).
- Mark "supportedByProject": false ONLY if the submission is gibberish, empty filler, contradicts the mission completely, or invents impossible fake claims.
- Keep feedback encouraging, honest, and grounded strictly in the provided evidence.

Return strictly valid JSON:
{
  "completenessStatus": "complete" | "needs_detail" | "unsupported",
  "supportedByProject": boolean,
  "feedbackSummary": "2-3 concise sentences evaluating honesty, completeness, and clarity."
}
`.trim();

  const prompt = `
Linked Mission: ${params.missionId} — ${params.missionTitle}
Case Study Title: ${params.projectTitle}
Skills Used: ${params.skillsUsed.join(', ')}
Wanted To Build: ${params.wantedToBuild}
Problems Faced: ${params.problemsFaced}
How Solved: ${params.howSolved}
Actually Created: ${params.actuallyCreated}
What Learned: ${params.whatLearned}
Improve Next Time: ${params.improveNext}
Supporting Evidence Note: ${params.supportingEvidence}
${params.actualMissionSubmissionText ? `Verified Mission Submission Excerpt:\n${params.actualMissionSubmissionText.slice(0, 600)}` : ''}
`.trim();

  return runFastJsonInteraction<CaseStudyAiEvaluation>({
    ai,
    input: prompt,
    systemInstruction,
    schema: {
      type: 'object',
      properties: {
        completenessStatus: {
          type: 'string',
          enum: ['complete', 'needs_detail', 'unsupported'],
        },
        supportedByProject: { type: 'boolean' },
        feedbackSummary: { type: 'string' },
      },
      required: ['completenessStatus', 'supportedByProject', 'feedbackSummary'],
    },
    validate: validateCaseStudyAiEvaluation,
  });
}
