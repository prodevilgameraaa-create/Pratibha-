import {
  validateSkillDiscoveryResponse,
  type SkillDiscoveryRecommendation,
  type SkillLibraryPath,
} from '../../src/lib/skillLibraryRules.ts';
import { MARKET_OPPORTUNITY_RADAR } from '../../src/data/skillLibrary/marketRadarData.ts';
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

export async function discoverSkillsWithGemini(params: {
  existingSkills: string;
  interests: string;
  previousProjects: string;
  learningLevel: string;
  availableTime: string;
  preferredBusinessModel: string;
  catalog: SkillLibraryPath[];
}): Promise<{
  summary: string;
  recommendations: SkillDiscoveryRecommendation[];
  learningTip: string;
}> {
  const ai = requireGemini();
  const validIds = new Set(params.catalog.map((s) => s.id));
  const compactCatalog = params.catalog
    .map(
      (s) =>
        `${s.id} | ${s.title} | cat:${s.category} | model:${s.modelBadgeLabel} | ${s.difficulty} | ${s.durationDays}d | ${s.accessLevel.toUpperCase()}`,
    )
    .join('\n');

  const radarSummary = MARKET_OPPORTUNITY_RADAR.filter((r) => r.radarGroup !== 'Declining / Saturated')
    .slice(0, 6)
    .map((r) => `- ${r.opportunityName}: ${r.skillsRequired.join(', ')}`)
    .join('\n');

  const prompt = [
    'You are PRATIBHA Skill Discovery AI. Recommend 4 DIVERSE skill paths from the exact catalog below.',
    'Do NOT just recommend Canva Poster Designing and Content Writing every time—match the learner across multiple categories and business models!',
    '',
    `Existing skills: ${params.existingSkills.slice(0, 260) || 'None yet'}`,
    `Interests: ${params.interests.slice(0, 260)}`,
    `Previous projects: ${params.previousProjects.slice(0, 260) || 'None yet'}`,
    `Learning level: ${params.learningLevel.slice(0, 80)}`,
    `Available time: ${params.availableTime.slice(0, 80)}`,
    `Preferred business model: ${params.preferredBusinessModel.slice(0, 100)}`,
    '',
    'Educational Opportunity Themes:',
    radarSummary,
    '',
    'VALID SKILL CATALOG (use exact skillId from column 1):',
    compactCatalog,
    '',
    'Rules:',
    '- Return 3 to 5 distinct skillIds strictly from the list above.',
    '- Never promise income or fake market statistics.',
    '- If recommending any finance path, note clearly it is educational only.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Skill Discovery AI. Recommend diverse, practical learning paths strictly using exact IDs from the provided library catalog.',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          learningTip: { type: 'string' },
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                skillId: { type: 'string' },
                skillTitle: { type: 'string' },
                categoryLabel: { type: 'string' },
                modelTypeLabel: { type: 'string' },
                whyRelevant: { type: 'string' },
                whatYouWillLearn: { type: 'string' },
                whatYouWillBuild: { type: 'string' },
                toolsRequired: { type: 'array', items: { type: 'string' } },
                estimatedDuration: { type: 'string' },
                difficulty: { type: 'string' },
                possibleApplications: { type: 'array', items: { type: 'string' } },
              },
              required: [
                'skillId',
                'skillTitle',
                'whyRelevant',
                'whatYouWillLearn',
                'whatYouWillBuild',
                'toolsRequired',
                'estimatedDuration',
                'difficulty',
                'possibleApplications',
              ],
            },
          },
        },
        required: ['summary', 'recommendations', 'learningTip'],
      },
      validate: (raw) => validateSkillDiscoveryResponse(raw, validIds),
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function evaluateSkillEvidenceWithGemini(params: {
  skillTitle: string;
  missionTitle: string;
  deliverable: string;
  evidenceSummary: string;
}): Promise<{ feedback: string; strengths: string[]; nextImprovement: string }> {
  const ai = requireGemini();
  const prompt = [
    `Skill path: ${params.skillTitle}`,
    `Mission: ${params.missionTitle}`,
    `Expected deliverable: ${params.deliverable}`,
    `Learner submitted project evidence:\n${params.evidenceSummary.slice(0, 1800)}`,
    'Give calm, honest, constructive beginner feedback with 2 strengths and 1 concrete next improvement.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Skill Proof Reviewer. Give practical, honest, encouraging feedback—never invent fake praise or guarantee income.',
      schema: {
        type: 'object',
        properties: {
          feedback: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          nextImprovement: { type: 'string' },
        },
        required: ['feedback', 'strengths', 'nextImprovement'],
      },
      validate: (raw) => {
        if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid response.' };
        const o = raw as Record<string, unknown>;
        if (typeof o.feedback !== 'string' || o.feedback.trim().length < 15) {
          return { ok: false, error: 'Feedback too short.' };
        }
        return {
          ok: true,
          value: {
            feedback: o.feedback.trim(),
            strengths: Array.isArray(o.strengths)
              ? o.strengths.filter((s): s is string => typeof s === 'string').slice(0, 4)
              : [],
            nextImprovement:
              typeof o.nextImprovement === 'string' && o.nextImprovement.trim()
                ? o.nextImprovement.trim()
                : 'Add one specific example or reflection note before adding to Prooffolio.',
          },
        };
      },
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}
