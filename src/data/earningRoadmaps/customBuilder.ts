import type {
  OpportunityModelTag,
  SkillEarningRoadmap,
} from '../../lib/earningRoadmapRules';
import { buildRoadmapFromSeed } from './builder.ts';

export interface CustomSkillEarningInput {
  skillId: string;
  skillTitle: string;
  category?: string;
  modelType?: string;
  summary?: string;
  deliverable?: string;
  tools?: string[];
  whoNeedsIt?: string[];
  services?: string[];
  digitalProducts?: string[];
  lessons?: string[];
}

function inferPlatformsAndModels(input: CustomSkillEarningInput): {
  models: OpportunityModelTag[];
  platformIds: string[];
  isFinance: boolean;
} {
  const hay = `${input.skillTitle} ${input.category || ''} ${input.modelType || ''} ${input.summary || ''}`.toLowerCase();
  const isFinance = /invest|stock|crypto|trad|mutual|tax|budget|accounting|finance/.test(hay);

  if (isFinance) {
    return {
      models: ['finance-education', 'digital-product'],
      platformIds: ['education-orgs', 'gumroad', 'etsy'],
      isFinance: true,
    };
  }
  if (/handmade|craft|gift|notebook|bookmark|print|merch|physical|stationery/.test(hay)) {
    return {
      models: ['physical-product', 'ecommerce', 'local-service'],
      platformIds: ['referrals-events', 'etsy', 'local-businesses', 'ecommerce-marketplaces'],
      isFinance: false,
    };
  }
  if (/ebook|book|publish|novel|guide|workbook|template|digital product/.test(hay)) {
    return {
      models: ['digital-product', 'publishing', 'freelancing'],
      platformIds: ['gumroad', 'etsy', 'kdp', 'fiverr'],
      isFinance: false,
    };
  }
  if (/code|software|app|web|ai |agent|automation|bot|data|dashboard|sql|python|react/.test(hay)) {
    return {
      models: ['freelancing', 'b2b-service', 'software-product', 'employment-internship'],
      platformIds: ['portfolio-showcase', 'linkedin-networking', 'upwork', 'fiverr', 'direct-outreach'],
      isFinance: false,
    };
  }
  if (/video|reel|short|youtube|thumb|script|podcast|creator|edit/.test(hay)) {
    return {
      models: ['freelancing', 'b2b-service', 'digital-product'],
      platformIds: ['creator-communities', 'fiverr', 'portfolio-showcase', 'direct-outreach'],
      isFinance: false,
    };
  }
  if (/local|shop|cafe|salon|coaching|tutor|event|photo/.test(hay)) {
    return {
      models: ['local-service', 'freelancing', 'b2b-service'],
      platformIds: ['local-businesses', 'referrals-events', 'fiverr', 'direct-outreach'],
      isFinance: false,
    };
  }
  return {
    models: ['freelancing', 'b2b-service', 'digital-product'],
    platformIds: ['fiverr', 'local-businesses', 'direct-outreach', 'gumroad', 'linkedin-networking'],
    isFinance: false,
  };
}

/**
 * Generates a tailored, safe, honest 8-stage Earning Roadmap for any custom
 * skill created through AI Skill Creator or Owner Custom Skill Builder.
 */
export function buildCustomSkillEarningRoadmap(input: CustomSkillEarningInput): SkillEarningRoadmap {
  const title = (input.skillTitle || 'Custom Skill').trim();
  const deliverable = (input.deliverable || `${title.toLowerCase()} starter deliverable`).trim();
  const inferred = inferPlatformsAndModels(input);
  const toolsList = (input.tools || []).filter(Boolean).slice(0, 4);
  const toolNote = toolsList.length > 0 ? ` using ${toolsList.join(', ')}` : '';
  const audience = input.whoNeedsIt && input.whoNeedsIt.length >= 3
    ? input.whoNeedsIt
    : ['Local small businesses & clinics', 'Independent creators & educators', 'Growing online brands & startups'];

  const services = input.services && input.services.length > 0
    ? input.services
    : [
        `Custom beginner ${title} starter deliverable`,
        `Audit or cleanup of existing ${title.toLowerCase()} work`,
        `Repeatable monthly ${title.toLowerCase()} support pack`,
      ];

  const digitalProducts = input.digitalProducts && input.digitalProducts.length > 0
    ? input.digitalProducts
    : [
        `Original ${title} checklist or quick-start template PDF`,
        `Reusable starter framework built during your lessons`,
      ];

  const roadmap = buildRoadmapFromSeed({
    skillId: input.skillId || `custom-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    skillTitle: title,
    isFinanceEducationalOnly: inferred.isFinance,
    financeSafetyNotice: inferred.isFinance
      ? 'Educational Only: This custom finance-related roadmap covers learning concepts, templates, and literacy—never speculative trading, investment advice, or minor investing.'
      : undefined,
    businessModels: inferred.models,
    summary: input.summary || `Practical roadmap turning ${title} into real-world offers, proof-of-work samples, and ethical customer opportunities.`,
    services,
    digitalProducts,
    physicalProducts: inferred.models.includes('physical-product')
      ? [`Small-batch personalised ${title.toLowerCase()} item (validated via pre-orders first)`]
      : [],
    businessOpportunities: [
      `Focused micro-service helping ${audience[0].toLowerCase()} with ${deliverable}`,
      `Original educational template or resource kit related to ${title}`,
    ],
    beginnerOpportunities: [
      `1 cleanly scoped ${title.toLowerCase()} sample project offered as a low-risk starter`,
      `Helping 1 school club, family business, or creator with an honest feedback swap`,
    ],
    advancedOpportunities: [
      `End-to-end retainer or multi-deliverable system built around ${title}`,
    ],
    realExamples: [
      `Self-initiated ${title} sample case study showing problem → process → deliverable${toolNote}`,
      `Starter checklist or template solving 1 common beginner bottleneck in ${title}`,
    ],
    whoNeedsIt: audience,
    whereToFindCustomers: [
      `Direct respectful outreach to ${audience[0].toLowerCase()}`,
      'Verified freelance or digital marketplaces matched to your age/guardian rules',
      'Local communities, referrals, and educational organisations',
    ],
    platformIds: inferred.platformIds,
    portfolioProjects: [
      `1 core fictional ${title} project matching "${deliverable}"`,
      `1 before/after improvement teardown explaining your decisions`,
      `1 concise checklist/template demonstrating structured process${toolNote}`,
    ],
    beforeAfterTip: `Show a messy beginner attempt beside your structured ${title} deliverable and highlight 2 specific decisions that improved clarity.`,
    serviceHeadline: `Practical ${title} Services & Clear Starter Deliverables`,
    tierNames: [`${title} Starter`, `${title} Core Pack`, `${title} Ongoing Partner`],
    tierDeliverables: [
      [`1 focused ${deliverable}`, 'Clear brief confirmation + tidy export'],
      [`Expanded ${title} deliverable + documentation`, 'Checklist & quality check'],
      [`Ongoing monthly ${title} support`, 'Review summary & priority revisions'],
    ],
    pricingFactors: [
      'Scope, complexity & turnaround urgency',
      'Original research or custom assets needed',
      'Platform commissions, materials & guardian-approved payment handling',
    ],
    outreachMethod: `Start with 1 concrete observation relevant to the prospect's real need for ${title}, attach 1 clearly labeled practice sample, and ask a calm low-pressure question.`,
    realisticScenario: `A prospect from "${audience[0]}" struggles with outdated or inconsistent ${title.toLowerCase()}. You share a clean 1-sample preview (clearly labeled practice work) and propose a small low-risk starter package.`,
    beginnerProjects: [
      `Complete 1 end-to-end practice deliverable${toolNote}`,
      'Document every step clearly so non-experts grasp the value immediately',
    ],
    commonChallenges: [
      'Pitching vague claims instead of showing 1 crisp finished example',
      'Underpricing labour time or skipping revision boundaries',
      'Ignoring platform age/guardian rules or public safety boundaries',
    ],
    nextSteps: [
      `Finish 1 genuine ${title} project and save it to Prooffolio`,
      'Verify official age & fee policies for your chosen channel before listing',
      'Log 5 researched practice/potential prospects inside Stage 8 Tracker',
    ],
    simClient: `${audience[0].split('&')[0].trim()} — Sample Brief`,
    simContext: `A small fictional organisation discovering they need practical help with ${title} (${deliverable}).`,
    simChallenge: `Outline your approach, exact starter deliverables, realistic timeline, revision limit, and 1 safety/honesty expectation tailored to ${title}.`,
    simDeliverables: [
      `Step-by-step ${title} plan`,
      'Clear starter scope, timeline & revision boundary',
      'Short polite client message proposing next steps',
    ],
    simConstraints: [
      'Label practice work honestly; never invent fake reviews or guaranteed earnings',
      'Protect personal privacy and follow guardian rules if under 18',
    ],
    proAdvancedLessons: [
      `Productising ${title} into repeatable high-clarity packages`,
      'Value-based pricing & ethical scope-creep handling',
      `Transitioning single ${title} orders into monthly retainers`,
    ],
    deliverableNoun: `${title.toLowerCase()} deliverables`,
    sampleObservation: `improving your ${title.toLowerCase()} clarity with a neat focused deliverable could make things much smoother for your audience`,
  });

  roadmap.isCustomSkill = true;
  return roadmap;
}
