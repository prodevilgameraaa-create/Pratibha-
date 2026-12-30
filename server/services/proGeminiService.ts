import {
  EXPLORER_SKILL_TRACKS,
  validateAdvancedProofFeedback,
  validateProjectMentorPlan,
  validateProjectMentorReview,
  validateSkillExplorerFeedback,
  validateSkillExplorerRoadmap,
  validateWebsiteFinalReview,
  validateWebsiteStepGuide,
  WEBSITE_BUILDER_STEPS,
} from '../../src/lib/subscriptionRules.ts';
import type {
  AdvancedProofFeedback,
  ExplorerSkillTrack,
  ProjectMentorPlan,
  ProjectMentorReview,
  SkillExplorerFeedback,
  SkillExplorerRoadmap,
  WebsiteFile,
  WebsiteFinalReview,
  WebsiteStepGuide,
} from '../../src/types/pratibha.ts';
import {
  AiServiceError,
  getGeminiClient,
  mapGeminiError,
  parseDataUrl,
  runFastJsonInteraction,
  type FastInteractionInput,
} from './geminiService.ts';

export async function assistWebsiteBuilderWithGemini(input: {
  stepNumber: number;
  websiteIdea: string;
  targetAudience: string;
  designStyle: string;
  userCodeOrDraft?: string;
  errorOrQuestion?: string;
  activeFilePath?: string;
}): Promise<WebsiteStepGuide> {
  const stepMeta = WEBSITE_BUILDER_STEPS.find((s) => s.stepNumber === input.stepNumber);
  if (!stepMeta) {
    throw new AiServiceError('Step number must be between 1 and 15.', 400, 'INVALID_STEP');
  }

  const websiteIdea = input.websiteIdea.trim().slice(0, 500);
  if (websiteIdea.length < 4) {
    throw new AiServiceError(
      'Please describe what kind of website you want to build first.',
      400,
      'MISSING_WEBSITE_IDEA',
    );
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const fileLabel = input.activeFilePath?.trim()
    ? `Active File: ${input.activeFilePath.trim().slice(0, 60)}`
    : '';
  const userDraft = input.userCodeOrDraft?.trim()
    ? `\nLearner's current draft / code:\n"""\n${input.userCodeOrDraft.trim().slice(0, 5000)}\n"""`
    : '';
  const questionBlock = input.errorOrQuestion?.trim()
    ? `\nLearner's question or console error to debug:\n"""\n${input.errorOrQuestion.trim().slice(0, 1500)}\n"""`
    : '';

  const prompt = [
    `Teach Step ${stepMeta.stepNumber} of 15 (${stepMeta.phase} Phase): "${stepMeta.title}"`,
    `Step Goal: ${stepMeta.goal}`,
    `Learner Website Idea: ${websiteIdea}`,
    `Target Audience: ${input.targetAudience.trim().slice(0, 200) || 'General local visitors'}`,
    `Preferred Design Direction: ${input.designStyle.trim().slice(0, 200) || 'Clean, readable modern layout'}`,
    fileLabel,
    userDraft,
    questionBlock,
    '',
    'Strict Teaching Rules:',
    '- Teach the learner step by step; NEVER dump a complete multi-page finished website.',
    '- Explain clearly WHY this step matters and how every line of code works.',
    '- If the learner shared code or a runtime error, inspect it honestly, debug the actual bug, and show targeted fixes.',
    '- Provide a focused, concise codeSnippet (<= 22 lines) AND a clear plain-English codeWalkthrough explaining what each part does.',
    '- Keep language warm, beginner-friendly, and practical for students in India.',
  ].join('\n');

  try {
    return await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro Website Builder Mentor. Guide learners through building a real website across 15 milestones. Explain concepts, walk through focused code, review design decisions, and debug errors without building the entire site for them.',
      schema: {
        type: 'object',
        properties: {
          stepTitle: { type: 'string' },
          explanation: {
            type: 'string',
            description: 'Clear 2-4 sentence mentor explanation tailored to the learner website idea and current step.',
          },
          keyConcept: {
            type: 'string',
            description: 'One essential web development or design principle taught in this step.',
          },
          codeSnippet: {
            type: 'string',
            description: 'Focused micro-example snippet (<= 22 lines) or structured outline relevant strictly to this step.',
          },
          codeWalkthrough: {
            type: 'string',
            description: 'Plain-English explanation of what each part of the codeSnippet or learner draft actually does.',
          },
          checklist: {
            type: 'array',
            items: { type: 'string' },
            description: '3-4 concrete actions the learner should complete before marking this step done.',
          },
          debugOrDesignTip: {
            type: 'string',
            description: 'Debugging advice (if error/question provided) or practical design/layout feedback for this step.',
          },
          portfolioTakeaway: {
            type: 'string',
            description: 'One sentence showing how this step contributes to their final website portfolio case study.',
          },
        },
        required: [
          'stepTitle',
          'explanation',
          'keyConcept',
          'codeSnippet',
          'codeWalkthrough',
          'checklist',
          'debugOrDesignTip',
          'portfolioTakeaway',
        ],
      },
      validate: (parsed) => validateWebsiteStepGuide(parsed, input.stepNumber),
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function reviewFinalWebsiteProjectWithGemini(input: {
  websiteIdea: string;
  targetAudience: string;
  files: WebsiteFile[];
}): Promise<WebsiteFinalReview> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }
  if (!Array.isArray(input.files) || input.files.length === 0) {
    throw new AiServiceError('Add project files before requesting Final Project Review.', 400, 'NO_FILES');
  }

  const fileSummary = input.files
    .slice(0, 6)
    .map((f) => `--- ${f.path} (${f.language}) ---\n${String(f.content ?? '').slice(0, 2200)}`)
    .join('\n\n');

  const prompt = [
    `Final Website Project Review`,
    `Website Idea: ${input.websiteIdea.trim() || 'Student Portfolio Website'}`,
    `Target Audience: ${input.targetAudience.trim() || 'General Visitors'}`,
    '',
    'Project Files:',
    fileSummary,
    '',
    'Review Rules:',
    '- Inspect semantic HTML, navigation between pages, CSS responsive clarity, JavaScript safety, and content completeness.',
    '- Be honest: mark Ready only when structure, navigation, styling, and content form a coherent beginner site.',
  ].join('\n');

  try {
    const res = await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Website Capstone Reviewer. Evaluate the multi-file website honestly and return structured feedback.',
      schema: {
        type: 'object',
        properties: {
          verdict: {
            type: 'string',
            enum: ['Ready', 'Almost there', 'Needs improvement'],
          },
          summary: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          improvements: { type: 'array', items: { type: 'string' } },
          readinessChecklist: { type: 'array', items: { type: 'string' } },
        },
        required: ['verdict', 'summary', 'strengths', 'improvements', 'readinessChecklist'],
      },
      validate: validateWebsiteFinalReview,
    });

    return {
      ...res,
      reviewedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function exploreSkillWithGemini(input: {
  mode: 'roadmap' | 'feedback';
  skillTrack: ExplorerSkillTrack;
  learnerGoal?: string;
  challengeSubmission?: string;
}): Promise<SkillExplorerRoadmap | SkillExplorerFeedback> {
  if (!EXPLORER_SKILL_TRACKS.includes(input.skillTrack)) {
    throw new AiServiceError('Please select one of the supported skill tracks.', 400, 'INVALID_TRACK');
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  if (input.mode === 'feedback') {
    const work = input.challengeSubmission?.trim() ?? '';
    if (work.length < 20) {
      throw new AiServiceError(
        'Please write at least 20 characters explaining or showing your challenge deliverable before requesting feedback.',
        400,
        'SUBMISSION_TOO_SHORT',
      );
    }

    const prompt = [
      `Skill Track: ${input.skillTrack}`,
      input.learnerGoal?.trim() ? `Learner Context: ${input.learnerGoal.trim().slice(0, 400)}` : '',
      '',
      'Submitted Skill Challenge Work:',
      `"""\n${work.slice(0, 6000)}\n"""`,
      '',
      'Evaluate honestly against practical beginner standards for this skill track.',
      '- Never fabricate praise or pass empty/off-topic text as Ready.',
      '- Give specific strengths, concrete improvements, and one immediate next action.',
    ].join('\n');

    try {
      return await runFastJsonInteraction({
        ai,
        input: prompt,
        systemInstruction:
          'You are PRATIBHA Pro Skill Explorer Evaluator. Give honest, constructive feedback on beginner skill challenge deliverables without income promises.',
        schema: {
          type: 'object',
          properties: {
            verdict: {
              type: 'string',
              enum: ['Ready', 'Almost there', 'Needs improvement'],
              description: 'Strictly one of: "Ready", "Almost there", or "Needs improvement".',
            },
            summary: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            nextAction: { type: 'string' },
          },
          required: ['verdict', 'summary', 'strengths', 'improvements', 'nextAction'],
        },
        validate: validateSkillExplorerFeedback,
      });
    } catch (err) {
      throw mapGeminiError(err);
    }
  }

  const goalLine = input.learnerGoal?.trim()
    ? `Learner Goal / Interest: ${input.learnerGoal.trim().slice(0, 400)}`
    : 'Beginner starting from scratch using free or accessible tools.';

  const prompt = [
    `Create a personalized practical learning roadmap for track: "${input.skillTrack}"`,
    goalLine,
    '',
    'Requirements:',
    '- Create 4 beginner-friendly, sequential lessons with real hands-on assignments and concrete deliverables.',
    '- Include 1 focused Skill Challenge with clear success criteria.',
    '- Include 1 Final Capstone Project that produces verifiable proof of ability.',
    '- NEVER promise guaranteed income, salaries, or job placement.',
  ].join('\n');

  try {
    const roadmap = await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Pro Skill Explorer Architect. Design realistic, practical beginner learning roadmaps with tangible assignments, deliverables, challenges, and a capstone project—never income guarantees.',
      schema: {
        type: 'object',
        properties: {
          overview: { type: 'string' },
          lessons: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                summary: { type: 'string' },
                assignment: { type: 'string' },
                deliverable: { type: 'string' },
              },
              required: ['title', 'summary', 'assignment', 'deliverable'],
            },
          },
          skillChallenge: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              brief: { type: 'string' },
              successCriteria: { type: 'array', items: { type: 'string' } },
            },
            required: ['title', 'brief', 'successCriteria'],
          },
          finalProject: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              description: { type: 'string' },
              portfolioOutcome: { type: 'string' },
            },
            required: ['title', 'description', 'portfolioOutcome'],
          },
        },
        required: ['overview', 'lessons', 'skillChallenge', 'finalProject'],
      },
      validate: (parsed) => validateSkillExplorerRoadmap(parsed, input.skillTrack),
    });

    return {
      ...roadmap,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function mentorPersonalProjectWithGemini(input: {
  mode: 'plan' | 'review';
  projectIdea: string;
  taskId?: string;
  taskTitle?: string;
  taskDeliverable?: string;
  workSubmission?: string;
}): Promise<ProjectMentorPlan | ProjectMentorReview> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  if (input.mode === 'review') {
    const taskId = input.taskId?.trim() || 'task-1';
    const submission = input.workSubmission?.trim() ?? '';
    if (submission.length < 15) {
      throw new AiServiceError(
        'Please write at least 15 characters describing or showing your task work before asking for a review.',
        400,
        'WORK_TOO_SHORT',
      );
    }

    const prompt = [
      `Personal Project Idea: ${input.projectIdea.trim().slice(0, 500)}`,
      `Task Being Reviewed: ${input.taskTitle?.trim() || taskId}`,
      `Expected Deliverable: ${input.taskDeliverable?.trim() || 'Task output'}`,
      '',
      'Learner Submitted Task Work:',
      `"""\n${submission.slice(0, 6000)}\n"""`,
      '',
      'Evaluate honestly: identify what works well, point out real gaps against the task deliverable, and suggest concrete improvements.',
    ].join('\n');

    try {
      const review = await runFastJsonInteraction({
        ai,
        input: prompt,
        systemInstruction:
          'You are PRATIBHA Personal AI Project Mentor. Review submitted task work honestly and help the learner improve it step by step.',
        schema: {
          type: 'object',
          properties: {
            verdict: {
              type: 'string',
              enum: ['Ready', 'Almost there', 'Needs improvement'],
              description: 'Strictly one of: "Ready", "Almost there", or "Needs improvement".',
            },
            summary: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            nextStep: { type: 'string' },
          },
          required: ['verdict', 'summary', 'strengths', 'improvements', 'nextStep'],
        },
        validate: (parsed) => validateProjectMentorReview(parsed, taskId),
      });

      return {
        ...review,
        reviewedAt: new Date().toISOString(),
      };
    } catch (err) {
      throw mapGeminiError(err);
    }
  }

  const idea = input.projectIdea.trim().slice(0, 1200);
  if (idea.length < 8) {
    throw new AiServiceError(
      'Please describe your project idea in at least 8 characters so the mentor can build your roadmap.',
      400,
      'IDEA_TOO_SHORT',
    );
  }

  const prompt = [
    `Learner Project Idea: "${idea}"`,
    '',
    'Build a clear, beginner-friendly personal project plan:',
    '- Give the project a crisp title.',
    '- Recommend 2-5 practical skills needed to build it.',
    '- Recommend 2-4 free or beginner-accessible tools needed (e.g. Canva Free, Google Docs, VS Code, CapCut, PRATIBHA Sandbox).',
    '- Summarize the step-by-step roadmap realistically (no income guarantees).',
    '- Break the project into 4-6 sequential, manageable tasks, each with a clear explanation, skillsNeeded, and tangible deliverable.',
  ].join('\n');

  try {
    const plan = await runFastJsonInteraction({
      ai,
      input: prompt,
      systemInstruction:
        'You are PRATIBHA Personal AI Project Mentor. Turn a learner idea into a realistic skill-building roadmap with recommended tools, sequential tasks, and deliverables.',
      schema: {
        type: 'object',
        properties: {
          projectTitle: { type: 'string' },
          recommendedSkills: { type: 'array', items: { type: 'string' } },
          recommendedTools: { type: 'array', items: { type: 'string' } },
          roadmapSummary: { type: 'string' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                explanation: { type: 'string' },
                skillsNeeded: { type: 'array', items: { type: 'string' } },
                deliverable: { type: 'string' },
              },
              required: ['id', 'title', 'explanation', 'skillsNeeded', 'deliverable'],
            },
          },
        },
        required: ['projectTitle', 'recommendedSkills', 'recommendedTools', 'roadmapSummary', 'tasks'],
      },
      validate: (parsed) => validateProjectMentorPlan(parsed, idea),
    });

    return {
      ...plan,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function evaluateAdvancedProofWithGemini(input: {
  projectTitle: string;
  projectBrief: string;
  submissionType: 'text' | 'image';
  textContent?: string;
  imageDataUrl?: string;
}): Promise<AdvancedProofFeedback> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const title = input.projectTitle.trim().slice(0, 150) || 'Custom Pro Project';
  const brief =
    input.projectBrief.trim().slice(0, 1500) ||
    'Evaluate clarity, accuracy, design, creativity, and completeness.';

  const rubric = [
    `Project Title: ${title}`,
    `Evaluation Brief / Goal: ${brief}`,
    '',
    'Advanced 6-Axis Critique Requirements:',
    '1. Quality: craft, polish, clarity, and execution.',
    '2. Accuracy: whether claims, details, code, or facts match the goal.',
    '3. Design: layout, hierarchy, visual balance, formatting, or readability.',
    '4. Creativity: originality, voice, and thoughtful presentation.',
    '5. Completeness: whether required sections/details are genuinely finished.',
    '6. Improvements Needed: specific, actionable fixes.',
    '',
    'Strict Honesty Rules:',
    '- Inspect ONLY what is actually in the submission (text or image).',
    '- NEVER mark verdict="Ready" or completionEligible=true if the submission is empty, off-topic, placeholder gibberish, or incomplete.',
    '- Do NOT invent numerical scores.',
  ].join('\n');

  try {
    let interactionInput: FastInteractionInput;

    if (input.submissionType === 'image') {
      if (!input.imageDataUrl) {
        throw new AiServiceError('Please upload an image deliverable first.', 400, 'MISSING_IMAGE');
      }
      const { mimeType, base64Data } = parseDataUrl(input.imageDataUrl);
      const caption = input.textContent?.trim()
        ? `\nLearner context note: "${input.textContent.trim().slice(0, 600)}"`
        : '';
      interactionInput = [
        { type: 'image', mime_type: mimeType, data: base64Data },
        { type: 'text', text: `${rubric}${caption}\n\nInspect this image carefully across all 6 axes.` },
      ];
    } else {
      const text = (input.textContent ?? '').trim();
      if (text.length < 20) {
        throw new AiServiceError(
          'Please enter at least 20 characters of real work for Advanced Proof Checker analysis.',
          400,
          'TEXT_TOO_SHORT',
        );
      }
      interactionInput = `${rubric}\n\nSubmitted Work:\n"""\n${text.slice(0, 12000)}\n"""\n\nEvaluate across all 6 axes honestly.`;
    }

    return await runFastJsonInteraction({
      ai,
      input: interactionInput,
      systemInstruction:
        'You are PRATIBHA Pro Advanced Proof Checker. Deliver concise, rigorous, honest feedback across quality, accuracy, design, creativity, completeness, and concrete improvements.',
      schema: {
        type: 'object',
        properties: {
          verdict: {
            type: 'string',
            enum: ['Ready', 'Almost there', 'Needs improvement'],
            description: 'Strictly one of: "Ready", "Almost there", or "Needs improvement".',
          },
          overallSummary: { type: 'string' },
          qualityReview: { type: 'string' },
          accuracyReview: { type: 'string' },
          designReview: { type: 'string' },
          creativityReview: { type: 'string' },
          completenessReview: { type: 'string' },
          improvementsNeeded: { type: 'array', items: { type: 'string' } },
          nextSteps: { type: 'array', items: { type: 'string' } },
          completionEligible: { type: 'boolean' },
        },
        required: [
          'verdict',
          'overallSummary',
          'qualityReview',
          'accuracyReview',
          'designReview',
          'creativityReview',
          'completenessReview',
          'improvementsNeeded',
          'nextSteps',
          'completionEligible',
        ],
      },
      validate: validateAdvancedProofFeedback,
    });
  } catch (err) {
    throw mapGeminiError(err);
  }
}
