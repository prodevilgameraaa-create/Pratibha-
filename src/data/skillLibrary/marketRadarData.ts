export interface MarketRadarItem {
  id: string;
  opportunityName: string;
  radarGroup:
    | 'Emerging Digital Skills'
    | 'Growing Technology'
    | 'New Business Models'
    | 'Customer Demand Shift'
    | 'AI Opportunity'
    | 'Declining / Saturated'
    | 'New Tool Worth Learning';
  whatIsChanging: string;
  whyItMatters: string;
  skillsRequired: string[];
  difficulty: 'Beginner' | 'Beginner–Intermediate' | 'Intermediate';
  possibleRisks: string[];
  source: string;
  lastVerifiedDate: string;
  dataConfidence: 'educational-background' | 'verified-live';
  relatedSkillIds: string[];
}

/**
 * NOTE: Static baseline entries are strictly labeled as `educational-background`
 * without fabricated demand numbers, income figures, or growth statistics.
 */
export const MARKET_OPPORTUNITY_RADAR: MarketRadarItem[] = [
  {
    id: 'rad-ai-workflows',
    opportunityName: 'Practical AI Workflow & Automation Setup',
    radarGroup: 'AI Opportunity',
    whatIsChanging:
      'Small teams are moving from one-off chat prompts to repeatable form → spreadsheet → summary workflows with human review.',
    whyItMatters:
      'People value reliable time-saving systems over raw prompts—beginners who combine clear writing, spreadsheets, and verification stand out.',
    skillsRequired: ['AI Automation', 'Business Workflow Automation', 'Spreadsheet Automation'],
    difficulty: 'Beginner–Intermediate',
    possibleRisks: [
      'Privacy mistakes if confidential client or student data is pasted into public tools.',
      'Over-trusting automated outputs without human fact-checking.',
    ],
    source: 'Educational background — OECD & industry digital-skills guidance on human-in-the-loop AI adoption',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['ai-automation', 'business-workflow-automation', 'spreadsheet-automation'],
  },
  {
    id: 'rad-short-edu-video',
    opportunityName: 'Clear Educational Short-Form Video & Explainers',
    radarGroup: 'Customer Demand Shift',
    whatIsChanging:
      'Audiences increasingly expect fast, captioned, distraction-free vertical explanations rather than noisy over-edited clips.',
    whyItMatters:
      'Script clarity, accurate captions, and audio leveling matter more than expensive camera gear for learning creators and small shops.',
    skillsRequired: ['Short-Form Video Creation', 'Script Writing', 'Video Editing'],
    difficulty: 'Beginner',
    possibleRisks: [
      'Platform algorithm shifts can change reach unpredictably.',
      'Using copyrighted music or unverified claims damages trust.',
    ],
    source: 'Educational background — general creator-media literacy principles (no live stats claimed)',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['short-form-video-creation', 'script-writing', 'video-editing'],
  },
  {
    id: 'rad-nocode-sites',
    opportunityName: 'Local Business Web Presence & Fast Mobile Landing Pages',
    radarGroup: 'Growing Technology',
    whatIsChanging:
      'AI-assisted builders and no-code tools lower the coding barrier, shifting buyer focus toward clear copy, accurate contact info, and mobile usability.',
    whyItMatters:
      'A neighbourhood business rarely needs complex custom code—it needs a fast, honest, readable website that works smoothly on phones.',
    skillsRequired: ['Website Development', 'No-Code Website Building', 'Website Design', 'Copywriting'],
    difficulty: 'Beginner–Intermediate',
    possibleRisks: [
      'Shipping broken forms or unverified placeholder content.',
      'Failing to clarify ongoing hosting and maintenance expectations.',
    ],
    source: 'Educational background — standard web accessibility & responsive design fundamentals',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['website-development', 'no-code-website-building', 'local-business-digital-services'],
  },
  {
    id: 'rad-niche-digital-products',
    opportunityName: 'Narrow, High-Clarity Digital Templates & Study Kits',
    radarGroup: 'New Business Models',
    whatIsChanging:
      'Generic blank planners face heavy crowding, while specific task-focused kits (revision checklists, small-shop trackers) solve clearer problems.',
    whyItMatters:
      'Specificity, originality, and clean instructions help beginners learn product quality, licensing, and honest pricing without inventory risk.',
    skillsRequired: ['Digital Product Selling', 'Template Selling', 'Educational Content Creation'],
    difficulty: 'Beginner',
    possibleRisks: [
      'Low discoverability without an existing helpful audience.',
      'Copyright violations if paid assets or textbook pages are reused.',
    ],
    source: 'Educational background — digital publishing & copyright safety best practices',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['digital-product-selling', 'template-selling', 'ebook-creation-publishing'],
  },
  {
    id: 'rad-generic-dropship',
    opportunityName: 'Generic Unbranded Commodity Dropshipping',
    radarGroup: 'Declining / Saturated',
    whatIsChanging:
      'Identical mass-listed gadgets with slow shipping and heavy paid-ad competition frequently suffer high refund rates and thin or negative margins.',
    whyItMatters:
      'Learners should understand unit economics, supplier reliability, and return risks BEFORE risking real money on generic stores.',
    skillsRequired: ['Product Research', 'Dropshipping', 'Business Accounting Basics'],
    difficulty: 'Beginner–Intermediate',
    possibleRisks: [
      'Losing money on ad spend and Return-to-Origin (RTO) returns.',
      'Customer complaints over delayed or damaged third-party shipments.',
    ],
    source: 'Educational background — e-commerce unit-economics & consumer risk fundamentals',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['dropshipping', 'product-research', 'business-accounting-basics'],
  },
  {
    id: 'rad-generic-ai-text',
    opportunityName: 'Unedited Mass-Generated Generic Blog Articles',
    radarGroup: 'Declining / Saturated',
    whatIsChanging:
      'Search platforms and readers increasingly filter out repetitive, unverified, thin articles copied straight from AI generators.',
    whyItMatters:
      'Original research, clear human editing, real examples, and honest structure remain far more valuable than high-volume filler.',
    skillsRequired: ['Research-Based Content Creation', 'Content Writing', 'SEO and Content Marketing'],
    difficulty: 'Beginner',
    possibleRisks: [
      'Factual hallucinations and loss of reader credibility.',
      'Plagiarism or unoriginal content rejection by publications.',
    ],
    source: 'Educational background — search quality & editorial accuracy standards',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['content-writing', 'research-based-content-creation', 'seo-content-marketing'],
  },
  {
    id: 'rad-dashboards-sheets',
    opportunityName: 'Lightweight Business Dashboards & Spreadsheet Systems',
    radarGroup: 'Emerging Digital Skills',
    whatIsChanging:
      'Small operations increasingly track expenses, inventory, and inquiries using clean shared spreadsheets and visual summary dashboards.',
    whyItMatters:
      'Combines practical math, clarity, and organization—useful for both personal finance literacy and local business services.',
    skillsRequired: ['Business Dashboard Creation', 'Spreadsheet Automation', 'Business Accounting Basics'],
    difficulty: 'Beginner–Intermediate',
    possibleRisks: [
      'Formula errors causing inaccurate expense or profit summaries.',
      'Sharing sensitive spreadsheet links without proper access controls.',
    ],
    source: 'Educational background — small-business operations literacy',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['business-dashboard-creation', 'spreadsheet-automation', 'business-accounting-basics'],
  },
  {
    id: 'rad-figma-canva-system',
    opportunityName: 'Reusable Brand & Presentation Template Systems',
    radarGroup: 'New Tool Worth Learning',
    whatIsChanging:
      'Teams increasingly request consistent reusable slide decks, poster systems, and UI kits instead of isolated one-off graphics.',
    whyItMatters:
      'Upgrading from single posters to cohesive systems multiplies value across Presentation Design, Brand Identity, and UI/UX.',
    skillsRequired: ['Canva Poster Designing', 'Presentation Designing', 'Brand Identity Design', 'UI/UX Design'],
    difficulty: 'Beginner–Intermediate',
    possibleRisks: [
      'Inconsistent typography or poor mobile contrast across exported assets.',
      'Redistributing licensed elements outside permitted terms.',
    ],
    source: 'Educational background — design-system fundamentals',
    lastVerifiedDate: '2026-12-19',
    dataConfidence: 'educational-background',
    relatedSkillIds: ['canva-poster-design', 'presentation-designing', 'brand-identity-design', 'ui-ux-design'],
  },
];
