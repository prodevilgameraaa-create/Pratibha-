import type {
  OfferTier,
  OpportunityModelTag,
  SkillEarningRoadmap,
} from '../../lib/earningRoadmapRules';

export interface SkillRoadmapSeed {
  skillId: string;
  skillTitle: string;
  isFinanceEducationalOnly?: boolean;
  financeSafetyNotice?: string;
  businessModels: OpportunityModelTag[];
  summary: string;
  services: string[];
  digitalProducts: string[];
  physicalProducts?: string[];
  businessOpportunities: string[];
  beginnerOpportunities: string[];
  advancedOpportunities: string[];
  realExamples: string[];
  whoNeedsIt: string[];
  whereToFindCustomers: string[];
  platformIds: string[];
  portfolioProjects: string[];
  beforeAfterTip: string;
  serviceHeadline: string;
  tierNames: [string, string, string];
  tierDeliverables: [string[], string[], string[]];
  tierTurnarounds?: [string, string, string];
  pricingFactors: string[];
  outreachMethod: string;
  realisticScenario: string;
  beginnerProjects: string[];
  commonChallenges: string[];
  nextSteps: string[];
  simClient: string;
  simContext: string;
  simChallenge: string;
  simDeliverables: string[];
  simConstraints: string[];
  proAdvancedLessons: string[];
  /** Custom primary deliverable phrase for skill-specific communication templates */
  deliverableNoun: string;
  /** Custom sample observation for outreach template */
  sampleObservation: string;
}

export function buildRoadmapFromSeed(seed: SkillRoadmapSeed): SkillEarningRoadmap {
  const dn = seed.deliverableNoun;
  const tiers: [OfferTier, OfferTier, OfferTier] = [
    {
      level: 'Beginner',
      packageName: seed.tierNames[0],
      idealFor: `First-time ${seed.whoNeedsIt[0]?.toLowerCase() || 'buyers'} testing your work.`,
      deliverables: seed.tierDeliverables[0],
      turnaround: seed.tierTurnarounds?.[0] || '2–3 days',
      revisions: '1 minor revision round included',
      valueExplanation: `Clear, low-risk starter scope that proves your reliability with ${dn}.`,
    },
    {
      level: 'Intermediate',
      packageName: seed.tierNames[1],
      idealFor: `Growing ${seed.whoNeedsIt[1]?.toLowerCase() || 'small businesses'} ready for consistent quality.`,
      deliverables: seed.tierDeliverables[1],
      turnaround: seed.tierTurnarounds?.[1] || '4–5 days',
      revisions: '2 revision rounds included',
      valueExplanation: `Balances thorough preparation, polish, and practical business usability for ${seed.skillTitle}.`,
    },
    {
      level: 'Advanced',
      packageName: seed.tierNames[2],
      idealFor: `Established ${seed.whoNeedsIt[2]?.toLowerCase() || 'organisations'} needing strategic depth or ongoing help.`,
      deliverables: seed.tierDeliverables[2],
      turnaround: seed.tierTurnarounds?.[2] || '7–14 days',
      revisions: 'Up to 3 structured revision rounds + brief handover note',
      valueExplanation: `Includes planning, refinement, documentation, and repeatable systems tied directly to customer goals.`,
    },
  ];

  const isFin = Boolean(seed.isFinanceEducationalOnly);

  return {
    skillId: seed.skillId,
    skillTitle: seed.skillTitle,
    isFinanceEducationalOnly: isFin,
    financeSafetyNotice: seed.financeSafetyNotice,
    businessModels: seed.businessModels,
    summary: seed.summary,
    whatCanBeSold: {
      services: seed.services,
      digitalProducts: seed.digitalProducts,
      physicalProducts: seed.physicalProducts || [],
      businessOpportunities: seed.businessOpportunities,
      beginnerOpportunities: seed.beginnerOpportunities,
      advancedOpportunities: seed.advancedOpportunities,
      realExamples: seed.realExamples,
    },
    whoNeedsIt: seed.whoNeedsIt,
    whereToFindCustomers: seed.whereToFindCustomers,
    platformIds: seed.platformIds,
    portfolioIdeas: {
      recommendedProjects: seed.portfolioProjects,
      structureChecklist: [
        'One-line title naming the exact skill and fictional/real brief type.',
        '2 sentences describing the problem or audience goal.',
        'Clear visual or text output showing your actual craft (label practice work honestly).',
        'Brief note on tools used, decisions made, and what you would improve next.',
      ],
      presentationTips: [
        `Keep only your strongest 3–5 ${seed.skillTitle.toLowerCase()} samples visible—quality beats volume.`,
        'Never invent client logos, fake testimonials, or fake sales numbers.',
        'Export crisp previews readable on mobile phones first.',
      ],
      beforeAfterTip: seed.beforeAfterTip,
    },
    packaging: {
      serviceHeadline: seed.serviceHeadline,
      revisionPolicy: 'Always agree in writing on exact revision rounds before starting. Clarify that new requests outside the brief are quoted separately.',
      deliveryExpectations: 'Confirm exact file format, dimensions/length, delivery date, and communication channel before beginning work.',
      tiers,
      pricingFactors: seed.pricingFactors,
    },
    outreachApproach: {
      identificationSteps: [
        `List 10 specific prospects from "${seed.whoNeedsIt[0]}" or "${seed.whoNeedsIt[1]}" who visibly need ${dn}.`,
        'Check whether they already publish active updates, products, or inquiries.',
        'Verify legitimacy: real public details, clear business identity, no suspicious payment promises.',
      ],
      researchTips: [
        `Review their current work briefly and note 1 concrete opportunity to improve ${dn}.`,
        'Match your message to their tone—simple and friendly for local owners, concise and goal-focused for B2B.',
      ],
      approachMethod: seed.outreachMethod,
      followUpRhythm: 'Wait 4–5 business days, send 1 polite, short follow-up adding value, and stop after 2 follow-ups if there is no reply.',
      rejectionHandling: 'Thank them politely, ask optionally if timing might be better later, and log the lesson in your tracker. Silence or "no" is normal research feedback—never argue or pressure.',
      realisticScenario: seed.realisticScenario,
    },
    beginnerProjects: seed.beginnerProjects,
    commonChallenges: seed.commonChallenges,
    nextSteps: seed.nextSteps,
    communicationTemplates: {
      firstIntroduction: `Hi [Name], I'm [Your Name] — I focus on ${seed.skillTitle} (${dn}). I've been building practice projects specifically for ${seed.whoNeedsIt[0]?.toLowerCase() || 'small businesses'} and would love to share a quick sample if it's ever useful to you.`,
      outreachMessage: `Hi [Name],\n\nI noticed ${seed.sampleObservation}.\n\nI help ${seed.whoNeedsIt[0]?.toLowerCase() || 'small teams'} with ${dn}. I put together a quick sample idea showing how this could look cleaner and easier for your audience—happy to send it over with zero obligation?\n\nBest,\n[Your Name]`,
      proposalTemplate: `Proposal: ${seed.serviceHeadline}\nPrepared for: [Client Name]\n\n1. Goal\nCreate ${dn} tailored to [Client Goal].\n\n2. Deliverables (${seed.tierNames[0]})\n- ${seed.tierDeliverables[0].join('\n- ')}\n\n3. Timeline & Revisions\n- Delivery: ${tiers[0].turnaround} after receiving requirements.\n- Revisions: ${tiers[0].revisions}.\n\n4. Agreed Scope / Terms\n- Value: [Agreed Amount]\n- Payment schedule: [Agreed milestones/guardian-approved method]\n\nReply "Confirmed" or share any edits you'd like to adjust before we begin.`,
      portfolioIntroduction: `Here are 2–3 ${seed.skillTitle} pieces from my Prooffolio/practice work:\n1. [Project Title] — focused on [goal/audience]\n2. [Project Title] — focused on [goal/audience]\n\nNote: Self-initiated practice samples are clearly labeled so you can judge my real quality directly.`,
      followUpMessage: `Hi [Name], just floating this up briefly in case my earlier note about ${dn} got buried. No rush at all—if it's not a priority right now, feel free to ignore this and I won't follow up again. Wishing you a great week!\n— [Your Name]`,
      requirementQuestions: `Before I start on your ${dn}, could you quickly share:\n1. Who is the main audience for this?\n2. What is the single most important action or takeaway you want?\n3. Any existing style, colours, links, or examples you like?\n4. What is your target deadline and final delivery format?`,
      projectDelivery: `Hi [Name],\n\nYour ${dn} is ready! Here is what's included:\n- [Deliverable link/file]\n- Format / specs: [Details]\n\nPlease review and send any consolidated feedback for your included revision round within [X] days. Happy to adjust anything within the agreed brief.`,
      feedbackRequest: `Hi [Name], glad we wrapped up ${dn}! If you have 30 seconds, could you share one honest sentence on what worked well and one thing I could improve for future projects? (And only share permission if you're comfortable with me quoting you.)`,
      referralRequest: `Hi [Name], thank you again for working together on ${dn}. If you happen to know one other ${seed.whoNeedsIt[0]?.toLowerCase() || 'business owner'} who might need reliable ${seed.skillTitle.toLowerCase()} help, feel free to pass along my portfolio link—I'd really appreciate the introduction!`,
    },
    simulation: {
      title: `Practice Simulation: ${seed.simClient}`,
      fictionalClientName: `${seed.simClient} (Fictional Practice Brief)`,
      clientContext: seed.simContext,
      challenge: seed.simChallenge,
      deliverablesRequested: seed.simDeliverables,
      constraints: seed.simConstraints,
      evaluationCriteria: [
        'Directly answers the fictional client’s real problem instead of giving generic advice.',
        'Deliverable scope, structure, and communication feel clear, respectful, and realistic.',
        `Shows genuine mastery of ${seed.skillTitle} principles and practical customer focus.`,
        'Includes honest expectations (revisions, timeline, no unrealistic promises).',
      ],
      proExtensionPrompt: `Advanced PRO simulation: Handle a scope-creep message where ${seed.simClient} asks for 3 extra deliverables for free 24 hours before launch—draft a firm, polite reply proposing a clear add-on option.`,
    },
    proAdvancedLessons: seed.proAdvancedLessons,
  };
}
