import { Router } from 'express';
import type { Request, Response } from 'express';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  AiServiceError,
  assistDesignWithGemini,
  assistMissionWithGemini,
  assistWritingWithGemini,
  evaluateSubmissionWithGemini,
  recommendSkillWithGemini,
} from '../services/geminiService.ts';
import {
  assistWebsiteBuilderWithGemini,
  evaluateAdvancedProofWithGemini,
  exploreSkillWithGemini,
  mentorPersonalProjectWithGemini,
  reviewFinalWebsiteProjectWithGemini,
} from '../services/proGeminiService.ts';
import {
  assistPortfolioShowcaseWithGemini,
  buildProposalWithGemini,
  buildServicePackageWithGemini,
  draftClientCommunicationWithGemini,
  generateEarningRoadmapWithGemini,
  mentorBusinessGrowthWithGemini,
  mentorDigitalProductWithGemini,
  mentorOpportunityReadinessWithGemini,
  validateBusinessIdeaWithGemini,
} from '../services/earningGeminiService.ts';
import {
  chatInvestmentMentorWithGemini,
  exploreBusinessIdeaWithGemini,
  generateInvestmentCaseStudyWithGemini,
  runAdvancedBusinessSimulationWithGemini,
} from '../services/businessInvestmentGeminiService.ts';
import { verifyProAccessForRequest } from '../services/subscriptionStore.ts';
import type {
  ClientCommScenario,
  ClientCommTone,
  EarningPreferenceMode,
  ExplorerSkillTrack,
  OnboardingAnswers,
  WebsiteFile,
} from '../../src/types/pratibha.ts';

export const aiRouter = Router();

const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
});

const proAiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
});

const PRO_ACTIONS = new Set([
  'website_mentor',
  'skill_explorer',
  'project_mentor',
  'advanced_proof_checker',
  'digital_product_mentor',
  'business_growth_mentor',
  'business_idea_validator',
  'opportunity_mentor',
  'portfolio_assistant',
  'advanced_business_explorer',
  'advanced_business_simulation',
  'advanced_investment_case_study',
  'advanced_financial_literacy_mentor',
]);

function validateOnboardingPayload(raw: unknown): OnboardingAnswers | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const device = obj.device === 'phone' || obj.device === 'laptop' ? obj.device : null;
  const workPref =
    obj.preferredWorkType === 'visual-design' ||
    obj.preferredWorkType === 'writing-storytelling' ||
    obj.preferredWorkType === 'both'
      ? obj.preferredWorkType
      : null;
  const exp =
    obj.experienceLevel === 'complete-beginner' ||
    obj.experienceLevel === 'tried-a-little' ||
    obj.experienceLevel === 'some-practice'
      ? obj.experienceLevel
      : 'complete-beginner';

  const hours = typeof obj.hoursPerDay === 'number' && obj.hoursPerDay > 0 && obj.hoursPerDay <= 12
    ? obj.hoursPerDay
    : null;

  if (!device || !workPref || hours === null) return null;

  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val)
      ? val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).slice(0, 12)
      : [];

  return {
    displayName: typeof obj.displayName === 'string' ? obj.displayName.trim().slice(0, 60) : '',
    interests: toStringArray(obj.interests),
    existingAbilities: toStringArray(obj.existingAbilities),
    learningGoal: typeof obj.learningGoal === 'string' ? obj.learningGoal.trim().slice(0, 240) : '',
    hoursPerDay: hours,
    device,
    preferredWorkType: workPref,
    experienceLevel: exp,
  };
}

aiRouter.post('/ai', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Request body must be JSON.' });
      return;
    }

    const action = body.action;

    if (action === 'recommend_skill') {
      const answers = validateOnboardingPayload(body.answers);
      if (!answers) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_ONBOARDING',
          error: 'Please complete your device, daily hours, and work preference before continuing.',
        });
        return;
      }
      const recommendation = await recommendSkillWithGemini(answers);
      res.json({ ok: true, action: 'recommend_skill', data: recommendation });
      return;
    }

    if (action === 'evaluate_submission') {
      const missionId = typeof body.missionId === 'string' ? body.missionId.trim() : '';
      const submissionType =
        body.submissionType === 'image' || body.submissionType === 'text' ? body.submissionType : null;

      if (!missionId || !submissionType) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_SUBMISSION',
          error: 'Missing missionId or submissionType ("text" or "image").',
        });
        return;
      }

      const textContent = typeof body.textContent === 'string' ? body.textContent : undefined;
      const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : undefined;
      const projectDescription =
        typeof body.projectDescription === 'string' ? body.projectDescription : undefined;
      const supportingFileName =
        typeof body.supportingFileName === 'string' ? body.supportingFileName : undefined;
      const supportingFileContent =
        typeof body.supportingFileContent === 'string' ? body.supportingFileContent : undefined;

      const feedback = await evaluateSubmissionWithGemini({
        missionId,
        submissionType,
        textContent,
        imageDataUrl,
        projectDescription,
        supportingFileName,
        supportingFileContent,
      });

      res.json({ ok: true, action: 'evaluate_submission', data: feedback });
      return;
    }

    if (action === 'mission_assistant') {
      const missionId = typeof body.missionId === 'string' ? body.missionId.trim() : '';
      const question = typeof body.question === 'string' ? body.question : '';
      const draftExcerpt = typeof body.draftExcerpt === 'string' ? body.draftExcerpt : undefined;

      if (!missionId || !question.trim()) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_ASSISTANT_REQUEST',
          error: 'Please select a mission and enter a question for the AI Mission Assistant.',
        });
        return;
      }

      const data = await assistMissionWithGemini({
        missionId,
        question,
        draftExcerpt,
      });
      res.json({ ok: true, action: 'mission_assistant', data });
      return;
    }

    if (action === 'writing_assistant') {
      const missionId = typeof body.missionId === 'string' ? body.missionId.trim() : '';
      const draftText = typeof body.draftText === 'string' ? body.draftText : '';

      if (!missionId || !draftText.trim()) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_WRITING_REQUEST',
          error: 'Please enter draft text for the AI Writing Assistant to review.',
        });
        return;
      }

      const data = await assistWritingWithGemini({
        missionId,
        draftText,
      });
      res.json({ ok: true, action: 'writing_assistant', data });
      return;
    }

    if (action === 'design_assistant') {
      const missionId = typeof body.missionId === 'string' ? body.missionId.trim() : '';
      const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
      const designNotes = typeof body.designNotes === 'string' ? body.designNotes : undefined;

      if (!missionId || !imageDataUrl) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_DESIGN_REQUEST',
          error: 'Please upload your poster image before asking the AI Design Assistant.',
        });
        return;
      }

      const data = await assistDesignWithGemini({
        missionId,
        imageDataUrl,
        designNotes,
      });
      res.json({ ok: true, action: 'design_assistant', data });
      return;
    }

    if (action === 'earning_roadmap') {
      const skills = typeof body.skills === 'string' ? body.skills.trim() : '';
      const enjoyCreating = typeof body.enjoyCreating === 'string' ? body.enjoyCreating.trim() : '';
      const experienceLevel =
        typeof body.experienceLevel === 'string' ? body.experienceLevel.trim() : 'Beginner';
      const goalToBuild = typeof body.goalToBuild === 'string' ? body.goalToBuild.trim() : '';
      const weeklyHours =
        typeof body.weeklyHours === 'number' && body.weeklyHours > 0 && body.weeklyHours <= 60
          ? body.weeklyHours
          : 5;
      const pref = body.preferenceMode;
      const preferenceMode: EarningPreferenceMode =
        pref === 'digital-products' || pref === 'services' || pref === 'business-building'
          ? pref
          : 'freelancing';

      if (skills.length < 2 || goalToBuild.length < 3) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_ROADMAP_INPUT',
          error: 'Please enter your current skill(s) and what you want to build.',
        });
        return;
      }
      const data = await generateEarningRoadmapWithGemini({
        skills,
        enjoyCreating: enjoyCreating || skills,
        experienceLevel,
        goalToBuild,
        weeklyHours,
        preferenceMode,
      });
      res.json({ ok: true, action: 'earning_roadmap', data });
      return;
    }

    if (action === 'service_builder') {
      const serviceType = typeof body.serviceType === 'string' ? body.serviceType.trim() : '';
      const userSkillSummary =
        typeof body.userSkillSummary === 'string' ? body.userSkillSummary.trim() : '';
      const targetAudienceHint =
        typeof body.targetAudienceHint === 'string' ? body.targetAudienceHint.trim() : undefined;

      if (!serviceType || userSkillSummary.length < 8) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_SERVICE_INPUT',
          error: 'Please choose a service type and describe your skill background (8+ chars).',
        });
        return;
      }
      const data = await buildServicePackageWithGemini({
        serviceType,
        userSkillSummary,
        targetAudienceHint,
      });
      res.json({ ok: true, action: 'service_builder', data });
      return;
    }

    if (action === 'client_communication') {
      const scenario = typeof body.scenario === 'string' ? (body.scenario as ClientCommScenario) : '';
      const tone = typeof body.tone === 'string' ? (body.tone as ClientCommTone) : 'Professional';
      const projectContext = typeof body.projectContext === 'string' ? body.projectContext.trim() : '';
      const skillTitle = typeof body.skillTitle === 'string' ? body.skillTitle.trim() : undefined;

      if (!scenario || projectContext.length < 8) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_COMM_INPUT',
          error: 'Please describe your project context (8+ chars) to draft a helpful message.',
        });
        return;
      }
      const data = await draftClientCommunicationWithGemini({
        scenario: scenario as ClientCommScenario,
        tone,
        projectContext,
        skillTitle,
      });
      res.json({ ok: true, action: 'client_communication', data });
      return;
    }

    if (action === 'proposal_builder') {
      const projectTitle = typeof body.projectTitle === 'string' ? body.projectTitle.trim() : '';
      const clientType = typeof body.clientType === 'string' ? body.clientType.trim() : '';
      const requirementsSummary =
        typeof body.requirementsSummary === 'string' ? body.requirementsSummary.trim() : '';
      const deliverablesList = Array.isArray(body.deliverablesList)
        ? body.deliverablesList.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        : [];
      const timelineText = typeof body.timelineText === 'string' ? body.timelineText.trim() : '5 days';
      const quotedPriceInr = Number(body.quotedPriceInr) || 0;
      const selectedPortfolioSummaries = Array.isArray(body.selectedPortfolioSummaries)
        ? body.selectedPortfolioSummaries.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : [];

      if (projectTitle.length < 3 || requirementsSummary.length < 10) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_PROPOSAL_INPUT',
          error: 'Please enter project title and client requirements summary (10+ chars).',
        });
        return;
      }
      const data = await buildProposalWithGemini({
        projectTitle,
        clientType: clientType || 'Small business / creator',
        requirementsSummary,
        deliverablesList: deliverablesList.length > 0 ? deliverablesList : ['Final project deliverable'],
        timelineText,
        quotedPriceInr,
        selectedPortfolioSummaries,
      });
      res.json({ ok: true, action: 'proposal_builder', data });
      return;
    }

    if (action === 'business_idea_explorer') {
      const interests = typeof body.interests === 'string' ? body.interests.trim() : '';
      const skills = typeof body.skills === 'string' ? body.skills.trim() : '';
      const learningGoals = typeof body.learningGoals === 'string' ? body.learningGoals.trim() : '';
      if (interests.length < 3 || skills.length < 2) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_EXPLORER_INPUT',
          error: 'Please enter your interests and current skills to explore beginner business ideas.',
        });
        return;
      }
      const data = await exploreBusinessIdeaWithGemini({
        interests,
        skills,
        experienceLevel: typeof body.experienceLevel === 'string' ? body.experienceLevel : 'Complete Beginner',
        availableTime: typeof body.availableTime === 'string' ? body.availableTime : '3-5 hours/week',
        startingBudget: typeof body.startingBudget === 'string' ? body.startingBudget : '₹0 - ₹1,000',
        preferredModel: typeof body.preferredModel === 'string' ? body.preferredModel : 'Flexible',
        learningGoals: learningGoals || 'Learn practical business fundamentals safely.',
        advanced: false,
      });
      res.json({ ok: true, action: 'business_idea_explorer', data });
      return;
    }

    if (action === 'investment_mentor') {
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      if (question.length < 4) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_INVESTMENT_QUESTION',
          error: 'Please enter an educational financial literacy question (4+ characters).',
        });
        return;
      }
      const history = Array.isArray(body.history)
        ? body.history
            .filter(
              (m): m is { role: 'user' | 'assistant'; text: string } =>
                Boolean(m && typeof m === 'object' && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'),
            )
            .slice(-6)
        : [];
      const data = await chatInvestmentMentorWithGemini({ question, history, advancedMode: false });
      res.json({ ok: true, action: 'investment_mentor', data });
      return;
    }

    if (typeof action === 'string' && PRO_ACTIONS.has(action)) {
      const access = await verifyProAccessForRequest(req);
      if (!access.allowed) {
        res.status(403).json({
          ok: false,
          code: 'PRO_SUBSCRIPTION_REQUIRED',
          error: 'An active PRATIBHA PRO subscription is required for this Pro Studio feature.',
        });
        return;
      }

      let rateLimited = false;
      proAiRateLimiter(req, res, () => {
        rateLimited = false;
      });
      if (res.headersSent) {
        rateLimited = true;
      }
      if (rateLimited) return;

      if (action === 'website_mentor') {
        const mode = body.mode === 'final_review' ? 'final_review' : 'step_guide';
        const websiteIdea = typeof body.websiteIdea === 'string' ? body.websiteIdea : '';
        const targetAudience = typeof body.targetAudience === 'string' ? body.targetAudience : '';

        if (mode === 'final_review') {
          const files = Array.isArray(body.files) ? (body.files as WebsiteFile[]) : [];
          const data = await reviewFinalWebsiteProjectWithGemini({
            websiteIdea,
            targetAudience,
            files,
          });
          res.json({ ok: true, action: 'website_mentor', data });
          return;
        }

        const stepNumber = typeof body.stepNumber === 'number' ? body.stepNumber : Number(body.stepNumber);
        const designStyle = typeof body.designStyle === 'string' ? body.designStyle : '';
        const userCodeOrDraft = typeof body.userCodeOrDraft === 'string' ? body.userCodeOrDraft : undefined;
        const errorOrQuestion = typeof body.errorOrQuestion === 'string' ? body.errorOrQuestion : undefined;
        const activeFilePath = typeof body.activeFilePath === 'string' ? body.activeFilePath : undefined;

        const data = await assistWebsiteBuilderWithGemini({
          stepNumber,
          websiteIdea,
          targetAudience,
          designStyle,
          userCodeOrDraft,
          errorOrQuestion,
          activeFilePath,
        });
        res.json({ ok: true, action: 'website_mentor', data });
        return;
      }

      if (action === 'skill_explorer') {
        const mode = body.mode === 'feedback' ? 'feedback' : 'roadmap';
        const skillTrack = typeof body.skillTrack === 'string' ? (body.skillTrack as ExplorerSkillTrack) : ('' as ExplorerSkillTrack);
        const learnerGoal = typeof body.learnerGoal === 'string' ? body.learnerGoal : undefined;
        const challengeSubmission =
          typeof body.challengeSubmission === 'string' ? body.challengeSubmission : undefined;

        const data = await exploreSkillWithGemini({
          mode,
          skillTrack,
          learnerGoal,
          challengeSubmission,
        });
        res.json({ ok: true, action: 'skill_explorer', data });
        return;
      }

      if (action === 'project_mentor') {
        const mode = body.mode === 'review' ? 'review' : 'plan';
        const projectIdea = typeof body.projectIdea === 'string' ? body.projectIdea : '';
        const taskId = typeof body.taskId === 'string' ? body.taskId : undefined;
        const taskTitle = typeof body.taskTitle === 'string' ? body.taskTitle : undefined;
        const taskDeliverable = typeof body.taskDeliverable === 'string' ? body.taskDeliverable : undefined;
        const workSubmission = typeof body.workSubmission === 'string' ? body.workSubmission : undefined;

        const data = await mentorPersonalProjectWithGemini({
          mode,
          projectIdea,
          taskId,
          taskTitle,
          taskDeliverable,
          workSubmission,
        });
        res.json({ ok: true, action: 'project_mentor', data });
        return;
      }

      if (action === 'advanced_proof_checker') {
        const projectTitle = typeof body.projectTitle === 'string' ? body.projectTitle : '';
        const projectBrief = typeof body.projectBrief === 'string' ? body.projectBrief : '';
        const submissionType = body.submissionType === 'image' ? 'image' : 'text';
        const textContent = typeof body.textContent === 'string' ? body.textContent : undefined;
        const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : undefined;

        const data = await evaluateAdvancedProofWithGemini({
          projectTitle,
          projectBrief,
          submissionType,
          textContent,
          imageDataUrl,
        });
        res.json({ ok: true, action: 'advanced_proof_checker', data });
        return;
      }

      if (action === 'digital_product_mentor') {
        const productType = typeof body.productType === 'string' ? body.productType.trim() : '';
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const targetBuyer = typeof body.targetBuyer === 'string' ? body.targetBuyer.trim() : '';
        const problemSolved = typeof body.problemSolved === 'string' ? body.problemSolved.trim() : '';
        const draftOutline = typeof body.draftOutline === 'string' ? body.draftOutline.trim() : '';

        if (title.length < 3 || problemSolved.length < 8) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_PRODUCT_INPUT',
            error: 'Please enter your product title and problem solved.',
          });
          return;
        }
        const data = await mentorDigitalProductWithGemini({
          productType: productType || 'Digital Toolkit',
          title,
          targetBuyer: targetBuyer || 'Students and beginners',
          problemSolved,
          draftOutline: draftOutline || problemSolved,
        });
        res.json({ ok: true, action: 'digital_product_mentor', data });
        return;
      }

      if (action === 'business_idea_validator') {
        const ideaTitle = typeof body.ideaTitle === 'string' ? body.ideaTitle.trim() : '';
        const ideaPitch = typeof body.ideaPitch === 'string' ? body.ideaPitch.trim() : '';
        const targetAudienceHint =
          typeof body.targetAudienceHint === 'string' ? body.targetAudienceHint.trim() : undefined;

        if (ideaTitle.length < 3 || ideaPitch.length < 15) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_IDEA_INPUT',
            error: 'Please describe your business or product idea (15+ characters).',
          });
          return;
        }
        const data = await validateBusinessIdeaWithGemini({
          ideaTitle,
          ideaPitch,
          targetAudienceHint,
        });
        res.json({ ok: true, action: 'business_idea_validator', data });
        return;
      }

      if (action === 'business_growth_mentor') {
        const focusArea = typeof body.focusArea === 'string' ? body.focusArea.trim() : 'Service & Portfolio';
        const currentServiceOrProduct =
          typeof body.currentServiceOrProduct === 'string' ? body.currentServiceOrProduct.trim() : '';
        const portfolioSummary =
          typeof body.portfolioSummary === 'string' ? body.portfolioSummary.trim() : '';
        const recentFeedbackOrChallenge =
          typeof body.recentFeedbackOrChallenge === 'string' ? body.recentFeedbackOrChallenge.trim() : '';

        if (currentServiceOrProduct.length < 10) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_GROWTH_INPUT',
            error: 'Please describe your current service, product, or project (10+ characters).',
          });
          return;
        }
        const data = await mentorBusinessGrowthWithGemini({
          focusArea,
          currentServiceOrProduct,
          portfolioSummary: portfolioSummary || 'Beginner building initial samples.',
          recentFeedbackOrChallenge: recentFeedbackOrChallenge || 'Looking to refine quality and clarity.',
        });
        res.json({ ok: true, action: 'business_growth_mentor', data });
        return;
      }

      if (action === 'opportunity_mentor') {
        const question = typeof body.question === 'string' ? body.question.trim() : '';
        const skillSummary = typeof body.skillSummary === 'string' ? body.skillSummary.trim() : '';
        const completedMissionsCount = Number(body.completedMissionsCount) || 0;
        const portfolioCount = Number(body.portfolioCount) || 0;

        if (question.length < 6) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_OPPORTUNITY_QUESTION',
            error: 'Please enter a specific question (6+ characters).',
          });
          return;
        }
        const data = await mentorOpportunityReadinessWithGemini({
          question,
          skillSummary: skillSummary || 'Beginner exploring digital skills',
          completedMissionsCount,
          portfolioCount,
        });
        res.json({ ok: true, action: 'opportunity_mentor', data });
        return;
      }

      if (action === 'portfolio_assistant') {
        const targetRoleHint =
          typeof body.targetRoleHint === 'string' ? body.targetRoleHint.trim() : 'Beginner digital creator';
        const projects = Array.isArray(body.projects)
          ? (body.projects as Array<{
              id: string;
              title: string;
              skillTitle: string;
              projectDescription: string;
            }>)
          : [];

        if (projects.length === 0) {
          res.status(400).json({
            ok: false,
            code: 'NO_PORTFOLIO_PROJECTS',
            error: 'Complete at least one mission project first before polishing your showcase.',
          });
          return;
        }
        const data = await assistPortfolioShowcaseWithGemini({
          targetRoleHint,
          projects,
        });
        res.json({ ok: true, action: 'portfolio_assistant', data });
        return;
      }

      if (action === 'advanced_business_explorer') {
        const interests = typeof body.interests === 'string' ? body.interests.trim() : '';
        const skills = typeof body.skills === 'string' ? body.skills.trim() : '';
        if (interests.length < 3 || skills.length < 2) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_EXPLORER_INPUT',
            error: 'Please enter your interests and current skills.',
          });
          return;
        }
        const data = await exploreBusinessIdeaWithGemini({
          interests,
          skills,
          experienceLevel: typeof body.experienceLevel === 'string' ? body.experienceLevel : 'Beginner',
          availableTime: typeof body.availableTime === 'string' ? body.availableTime : '5-8 hours/week',
          startingBudget: typeof body.startingBudget === 'string' ? body.startingBudget : '₹0 - ₹2,000',
          preferredModel: typeof body.preferredModel === 'string' ? body.preferredModel : 'Flexible',
          learningGoals: typeof body.learningGoals === 'string' ? body.learningGoals : 'Build and validate a practical project.',
          advanced: true,
        });
        res.json({ ok: true, action: 'advanced_business_explorer', data });
        return;
      }

      if (action === 'advanced_business_simulation') {
        const businessType = typeof body.businessType === 'string' ? body.businessType.trim() : '';
        const scenario = typeof body.scenario === 'string' ? body.scenario.trim() : '';
        const numbersSummary = typeof body.numbersSummary === 'string' ? body.numbersSummary.trim() : '';
        if (!businessType || scenario.length < 8) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_SIMULATION_INPUT',
            error: 'Please specify a business model and stress-test scenario (8+ characters).',
          });
          return;
        }
        const data = await runAdvancedBusinessSimulationWithGemini({
          businessType,
          scenario,
          numbersSummary: numbersSummary || 'Sample beginner baseline numbers.',
        });
        res.json({ ok: true, action: 'advanced_business_simulation', data });
        return;
      }

      if (action === 'advanced_investment_case_study') {
        const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
        const difficulty = typeof body.difficulty === 'string' ? body.difficulty.trim() : 'Beginner';
        if (topic.length < 4) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_CASE_STUDY_TOPIC',
            error: 'Please choose or enter a financial literacy case study topic.',
          });
          return;
        }
        const data = await generateInvestmentCaseStudyWithGemini({ topic, difficulty });
        res.json({ ok: true, action: 'advanced_investment_case_study', data });
        return;
      }

      if (action === 'advanced_financial_literacy_mentor') {
        const question = typeof body.question === 'string' ? body.question.trim() : '';
        if (question.length < 4) {
          res.status(400).json({
            ok: false,
            code: 'INVALID_INVESTMENT_QUESTION',
            error: 'Please enter an educational question (4+ characters).',
          });
          return;
        }
        const history = Array.isArray(body.history)
          ? body.history
              .filter(
                (m): m is { role: 'user' | 'assistant'; text: string } =>
                  Boolean(m && typeof m === 'object' && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'),
              )
              .slice(-6)
          : [];
        const data = await chatInvestmentMentorWithGemini({ question, history, advancedMode: true });
        res.json({ ok: true, action: 'advanced_financial_literacy_mentor', data });
        return;
      }
    }

    res.status(400).json({
      ok: false,
      code: 'UNKNOWN_ACTION',
      error: 'Unsupported AI action.',
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.status).json({
        ok: false,
        code: err.code,
        error: err.message,
      });
      return;
    }
    res.status(500).json({
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Unexpected server error while processing AI request.',
    });
  }
});
