import {
  validateBusinessGrowthReviewResponse,
  validateBusinessIdeaValidationResponse,
  validateClientCommunicationResponse,
  validateDigitalProductMentorResponse,
  validateEarningRoadmapResponse,
  validateOpportunityMentorResponse,
  validatePortfolioAssistantResponse,
  validateProposalBuilderResponse,
  validateServiceBuilderResponse,
} from '../../src/lib/earningRules.ts';
import type {
  BusinessGrowthReview,
  BusinessIdeaValidation,
  ClientCommunicationDraft,
  ClientCommScenario,
  ClientCommTone,
  EarningPreferenceMode,
  EarningRoadmap,
  OpportunityMentorResponse,
  PortfolioAssistantResponse,
  ProposalDocument,
} from '../../src/types/pratibha.ts';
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

export async function generateEarningRoadmapWithGemini(input: {
  skills: string;
  enjoyCreating: string;
  experienceLevel: string;
  goalToBuild: string;
  weeklyHours: number;
  preferenceMode: EarningPreferenceMode;
}): Promise<EarningRoadmap> {
  const ai = requireGemini();
  const prompt = [
    'Generate a realistic, step-by-step beginner Earning & Skill-to-Income Readiness Roadmap for a student/beginner in India.',
    `Skills: ${input.skills.slice(0, 300)}`,
    `Enjoys creating: ${input.enjoyCreating.slice(0, 300)}`,
    `Experience level: ${input.experienceLevel.slice(0, 80)}`,
    `Goal to build: ${input.goalToBuild.slice(0, 300)}`,
    `Dedicated weekly hours: ${input.weeklyHours} hrs/week`,
    `Preferred path: ${input.preferenceMode}`,
    '',
    'Strict Rules:',
    '- Break into 4 practical sequential weeks/stages (Week 1 to Week 4).',
    '- Every week MUST include tangible learning activities and 1 concrete portfolio deliverable.',
    '- Explain clearly how to prepare for legitimate opportunities afterwards without spam.',
    '- NEVER promise or imply guaranteed income, instant clients, or fixed monthly earnings.',
  ].join('\n');

  try {
    const validated = await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Earning Journey Advisor. Create realistic week-by-week skill-building and portfolio deliverables—zero hype or income guarantees.',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          weeks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                week: { type: 'string' },
                focusTitle: { type: 'string' },
                learningActivities: { type: 'array', items: { type: 'string' } },
                deliverable: { type: 'string' },
              },
              required: ['week', 'focusTitle', 'learningActivities', 'deliverable'],
            },
          },
          nextOpportunityPrep: { type: 'string' },
        },
        required: ['summary', 'weeks', 'nextOpportunityPrep'],
      },
      validate: (raw) => validateEarningRoadmapResponse(raw, input),
    });

    return {
      ...validated,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function buildServicePackageWithGemini(input: {
  serviceType: string;
  userSkillSummary: string;
  targetAudienceHint?: string;
}) {
  const ai = requireGemini();
  const prompt = [
    `Package a clear, honest beginner-to-intermediate freelance service for: ${input.serviceType.slice(0, 100)}.`,
    `Learner Skill Summary: ${input.userSkillSummary.slice(0, 500)}`,
    input.targetAudienceHint ? `Target Audience Hint: ${input.targetAudienceHint.slice(0, 200)}` : '',
    '',
    'Include honest scope boundaries: problemSolved, targetAudience, deliverable, includedItems (3-5), excludedItems (2-4), deliveryTimeline, pricingFactors (how scope affects price without promising guaranteed rates), requiredTools, portfolioAngle.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA AI Service Builder. Help beginners structure clear, honest service offerings with unambiguous inclusions and exclusions.',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          problemSolved: { type: 'string' },
          targetAudience: { type: 'string' },
          deliverable: { type: 'string' },
          includedItems: { type: 'array', items: { type: 'string' } },
          excludedItems: { type: 'array', items: { type: 'string' } },
          deliveryTimeline: { type: 'string' },
          pricingFactors: { type: 'string' },
          requiredTools: { type: 'array', items: { type: 'string' } },
          portfolioAngle: { type: 'string' },
        },
        required: [
          'title',
          'problemSolved',
          'targetAudience',
          'deliverable',
          'includedItems',
          'excludedItems',
          'deliveryTimeline',
          'pricingFactors',
          'requiredTools',
          'portfolioAngle',
        ],
      },
      validate: validateServiceBuilderResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function mentorDigitalProductWithGemini(input: {
  productType: string;
  title: string;
  targetBuyer: string;
  problemSolved: string;
  draftOutline: string;
}) {
  const ai = requireGemini();
  const prompt = [
    `Review this digital product plan for a beginner creator in India:`,
    `Type: ${input.productType.slice(0, 80)}`,
    `Title: ${input.title.slice(0, 140)}`,
    `Target Buyer: ${input.targetBuyer.slice(0, 200)}`,
    `Problem Solved: ${input.problemSolved.slice(0, 300)}`,
    `Creator Outline / Notes: ${input.draftOutline.slice(0, 1500)}`,
    '',
    'Rules:',
    '- Check originality and warn against copying or reselling third-party templates.',
    '- Remind creators to verify marketplace policies, licensing of fonts/icons, and guardian involvement if under 18.',
    '- Never promise passive income or guaranteed sales.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro Digital Product Mentor. Give sharp, practical quality, originality, and readiness feedback.',
      schema: {
        type: 'object',
        properties: {
          originalityAssessment: { type: 'string' },
          improvementChecklist: { type: 'array', items: { type: 'string' } },
          publishingReadinessNotes: { type: 'array', items: { type: 'string' } },
          policyReminders: { type: 'array', items: { type: 'string' } },
          nextStep: { type: 'string' },
        },
        required: [
          'originalityAssessment',
          'improvementChecklist',
          'publishingReadinessNotes',
          'policyReminders',
          'nextStep',
        ],
      },
      validate: validateDigitalProductMentorResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function draftClientCommunicationWithGemini(input: {
  scenario: ClientCommScenario;
  tone: ClientCommTone;
  projectContext: string;
  skillTitle?: string;
}): Promise<Omit<ClientCommunicationDraft, 'id' | 'generatedAt'>> {
  const ai = requireGemini();
  const prompt = [
    `Write a respectful, clear message draft for scenario: "${input.scenario}".`,
    `Tone: ${input.tone}`,
    input.skillTitle ? `Creator Skill: ${input.skillTitle.slice(0, 80)}` : '',
    `Context from User: ${input.projectContext.slice(0, 800)}`,
    '',
    'Strict Rules:',
    '- Write honestly—NEVER invent fake past clients, fake awards, or fake years of experience.',
    '- Keep it concise, polite, and free of pushy sales spam.',
    '- Never insert placeholder phone numbers or personal home addresses.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Client Communication Studio. Help students and beginners write respectful, honest, non-spammy client messages.',
      schema: {
        type: 'object',
        properties: {
          subjectLine: { type: 'string' },
          messageBody: { type: 'string' },
          keyChecklist: { type: 'array', items: { type: 'string' } },
          safetyReminder: { type: 'string' },
        },
        required: ['subjectLine', 'messageBody', 'keyChecklist', 'safetyReminder'],
      },
      validate: (raw) =>
        validateClientCommunicationResponse(raw, { scenario: input.scenario, tone: input.tone }),
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function buildProposalWithGemini(input: {
  projectTitle: string;
  clientType: string;
  requirementsSummary: string;
  deliverablesList: string[];
  timelineText: string;
  quotedPriceInr: number;
  selectedPortfolioSummaries: string[];
}): Promise<ProposalDocument['sections']> {
  const ai = requireGemini();
  const prompt = [
    `Draft a structured, beginner-honest freelance proposal:`,
    `Project Title: ${input.projectTitle.slice(0, 140)}`,
    `Client / Organization Type: ${input.clientType.slice(0, 140)}`,
    `Client Requirements: ${input.requirementsSummary.slice(0, 900)}`,
    `Planned Deliverables: ${input.deliverablesList.join('; ').slice(0, 600)}`,
    `Timeline: ${input.timelineText.slice(0, 140)}`,
    `Estimated Fee: ₹${Math.max(0, Math.round(input.quotedPriceInr))}`,
    input.selectedPortfolioSummaries.length > 0
      ? `Verified Prooffolio Items to Reference:\n- ${input.selectedPortfolioSummaries.join('\n- ')}`
      : 'Verified Prooffolio Items: Learner is attaching curated sample work.',
    '',
    'Strict Rules:',
    '- Reference ONLY the real portfolio items provided above; never invent fake client names or results.',
    '- Keep pricing breakdown transparent and revisions/scope clearly bounded.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Proposal Builder. Generate clean, professional, realistic project proposals rooted strictly in the user scope and real portfolio samples.',
      schema: {
        type: 'object',
        properties: {
          overview: { type: 'string' },
          understandingRequirements: { type: 'string' },
          proposedSolution: { type: 'string' },
          deliverables: { type: 'array', items: { type: 'string' } },
          timelineMilestones: { type: 'array', items: { type: 'string' } },
          pricingBreakdown: { type: 'string' },
          portfolioProof: { type: 'array', items: { type: 'string' } },
          nextSteps: { type: 'string' },
        },
        required: [
          'overview',
          'understandingRequirements',
          'proposedSolution',
          'deliverables',
          'timelineMilestones',
          'pricingBreakdown',
          'portfolioProof',
          'nextSteps',
        ],
      },
      validate: validateProposalBuilderResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function validateBusinessIdeaWithGemini(input: {
  ideaTitle: string;
  ideaPitch: string;
  targetAudienceHint?: string;
}): Promise<Omit<BusinessIdeaValidation, 'id' | 'generatedAt'>> {
  const ai = requireGemini();
  const prompt = [
    `Critically evaluate this beginner micro-business or digital product idea:`,
    `Title: ${input.ideaTitle.slice(0, 140)}`,
    `Description: ${input.ideaPitch.slice(0, 1000)}`,
    input.targetAudienceHint ? `Audience Hint: ${input.targetAudienceHint.slice(0, 200)}` : '',
    '',
    'Strict Rules:',
    '- NEVER invent fake market sizes, TAM/SAM numbers, or guaranteed monthly revenue.',
    '- Identify realistic difficulties and suggest low-cost, zero-risk validation experiments first.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro AI Business Idea Validator. Give grounded, honest, beginner-friendly validation insights with real experiments and zero fabricated statistics.',
      schema: {
        type: 'object',
        properties: {
          problemAnalysis: { type: 'string' },
          targetAudience: { type: 'string' },
          existingAlternatives: { type: 'array', items: { type: 'string' } },
          requiredSkillsAndResources: { type: 'array', items: { type: 'string' } },
          potentialDifficulties: { type: 'array', items: { type: 'string' } },
          lowCostValidationExperiments: { type: 'array', items: { type: 'string' } },
          basicBusinessModel: { type: 'string' },
          possibleRevenuePaths: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'problemAnalysis',
          'targetAudience',
          'existingAlternatives',
          'requiredSkillsAndResources',
          'potentialDifficulties',
          'lowCostValidationExperiments',
          'basicBusinessModel',
          'possibleRevenuePaths',
        ],
      },
      validate: (raw) =>
        validateBusinessIdeaValidationResponse(raw, {
          ideaTitle: input.ideaTitle,
          ideaPitch: input.ideaPitch,
        }),
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function mentorBusinessGrowthWithGemini(input: {
  focusArea: string;
  currentServiceOrProduct: string;
  portfolioSummary: string;
  recentFeedbackOrChallenge: string;
}): Promise<Omit<BusinessGrowthReview, 'id' | 'generatedAt'>> {
  const ai = requireGemini();
  const prompt = [
    `Review this learner's real service/product offering and current progress:`,
    `Focus Area: ${input.focusArea.slice(0, 120)}`,
    `Offering Description: ${input.currentServiceOrProduct.slice(0, 900)}`,
    `Portfolio Context: ${input.portfolioSummary.slice(0, 600)}`,
    `Customer Feedback / Challenge: ${input.recentFeedbackOrChallenge.slice(0, 800)}`,
    '',
    'Rules: Diagnose unclear offerings, real portfolio gaps, workflow fixes, and 1 concrete next milestone. Never fabricate client testimonials or hype.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro Business Growth Mentor. Help users improve clarity, proof quality, and delivery reliability sustainably.',
      schema: {
        type: 'object',
        properties: {
          diagnosisSummary: { type: 'string' },
          unclearOfferings: { type: 'array', items: { type: 'string' } },
          portfolioGaps: { type: 'array', items: { type: 'string' } },
          workflowImprovements: { type: 'array', items: { type: 'string' } },
          nextRecommendedMilestone: { type: 'string' },
        },
        required: [
          'diagnosisSummary',
          'unclearOfferings',
          'portfolioGaps',
          'workflowImprovements',
          'nextRecommendedMilestone',
        ],
      },
      validate: (raw) => validateBusinessGrowthReviewResponse(raw, input.focusArea),
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function mentorOpportunityReadinessWithGemini(input: {
  question: string;
  skillSummary: string;
  completedMissionsCount: number;
  portfolioCount: number;
}): Promise<Omit<OpportunityMentorResponse, 'generatedAt'>> {
  const ai = requireGemini();
  const prompt = [
    `Learner Question about legitimate opportunities / freelancing / readiness:`,
    `Question: "${input.question.slice(0, 800)}"`,
    `Skill Profile: ${input.skillSummary.slice(0, 300)}`,
    `Completed Verified Missions: ${input.completedMissionsCount}`,
    `Prooffolio Projects: ${input.portfolioCount}`,
    '',
    'Rules:',
    '- Give practical, honest advice aligned to their actual mission & Prooffolio progress.',
    '- Include scam awareness tip (never pay fees, guardian for minors).',
    '- Never promise instant jobs or guaranteed payouts.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro AI Opportunity Mentor. Guide beginners honestly on readiness, safe discovery channels, and portfolio improvements.',
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          recommendedChannels: { type: 'array', items: { type: 'string' } },
          readinessChecklist: { type: 'array', items: { type: 'string' } },
          scamCheckTip: { type: 'string' },
          nextAction: { type: 'string' },
        },
        required: ['answer', 'recommendedChannels', 'readinessChecklist', 'scamCheckTip', 'nextAction'],
      },
      validate: validateOpportunityMentorResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function assistPortfolioShowcaseWithGemini(input: {
  targetRoleHint: string;
  projects: Array<{ id: string; title: string; skillTitle: string; projectDescription: string }>;
}): Promise<Omit<PortfolioAssistantResponse, 'generatedAt'>> {
  const ai = requireGemini();
  const projectLines = input.projects
    .slice(0, 6)
    .map((p) => `- [${p.id}] "${p.title}" (${p.skillTitle}): ${p.projectDescription.slice(0, 300)}`)
    .join('\n');

  const prompt = [
    `Polish this learner's real completed Prooffolio entries for respectful client showcase:`,
    `Target Role / Service Focus: ${input.targetRoleHint.slice(0, 140)}`,
    `Completed Real Projects:\n${projectLines}`,
    '',
    'Rules:',
    '- Keep every polished description faithful to the actual deliverable—never exaggerate or invent clients.',
    '- Use exact projectId values provided above.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro Portfolio Assistant. Turn completed missions into crisp, honest client-ready project summaries.',
      schema: {
        type: 'object',
        properties: {
          rolePositioning: { type: 'string' },
          polishedDescriptions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                projectId: { type: 'string' },
                title: { type: 'string' },
                clientReadySummary: { type: 'string' },
              },
              required: ['projectId', 'title', 'clientReadySummary'],
            },
          },
          missingCaseStudyDetails: { type: 'array', items: { type: 'string' } },
          safetyChecklist: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'rolePositioning',
          'polishedDescriptions',
          'missingCaseStudyDetails',
          'safetyChecklist',
        ],
      },
      validate: validatePortfolioAssistantResponse,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}
