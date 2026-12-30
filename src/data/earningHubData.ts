import type {
  ClientCommScenario,
  ClientCommTone,
  OpportunityListing,
  WorkshopCategory,
  WorkshopSession,
} from '../types/pratibha.ts';

export interface JourneyStepDefinition {
  stepNumber: number;
  title: string;
  stage: 'LEARN' | 'PRACTICE' | 'BUILD' | 'SHOWCASE' | 'DISCOVER' | 'WORK' | 'EARN' | 'GROW';
  summary: string;
  route: string;
}

export const EARNING_JOURNEY_STEPS: JourneyStepDefinition[] = [
  {
    stepNumber: 1,
    title: 'Discover Skill DNA',
    stage: 'LEARN',
    summary: 'Identify your realistic starting skill path based on device, interests, and daily time.',
    route: '/onboarding',
  },
  {
    stepNumber: 2,
    title: 'Complete Practice Missions',
    stage: 'PRACTICE',
    summary: 'Submit real work and earn AI Proof Checker verification.',
    route: '/missions',
  },
  {
    stepNumber: 3,
    title: 'Master Core Skills',
    stage: 'BUILD',
    summary: 'Use Pro Studio Skill Explorer or Missions to strengthen hands-on execution.',
    route: '/pro-workspace',
  },
  {
    stepNumber: 4,
    title: 'Build Real Proof Projects',
    stage: 'BUILD',
    summary: 'Complete end-to-end sample briefs that solve real problems.',
    route: '/missions',
  },
  {
    stepNumber: 5,
    title: 'Publish Verified Prooffolio',
    stage: 'SHOWCASE',
    summary: 'Curate completed deliverables and mark safe, anonymized items Preview-Ready.',
    route: '/prooffolio',
  },
  {
    stepNumber: 6,
    title: 'Complete Freelancing Academy',
    stage: 'LEARN',
    summary: 'Learn scope clarity, revisions, ethical conduct, and safe client workflows.',
    route: '/earning-hub?tab=academy',
  },
  {
    stepNumber: 7,
    title: 'Package Service or Product',
    stage: 'BUILD',
    summary: 'Define deliverables, inclusions, exclusions, and realistic pricing using our tools.',
    route: '/earning-hub?tab=services',
  },
  {
    stepNumber: 8,
    title: 'Explore Matched Opportunities',
    stage: 'DISCOVER',
    summary: 'Check honest eligibility matches and learn safe, legitimate discovery channels.',
    route: '/earning-hub?tab=opportunities',
  },
  {
    stepNumber: 9,
    title: 'Send Clear Proposals',
    stage: 'WORK',
    summary: 'Prepare respectful client communication and structured proposals from your real work.',
    route: '/earning-hub?tab=proposals',
  },
  {
    stepNumber: 10,
    title: 'Deliver with Project CRM',
    stage: 'WORK',
    summary: 'Track deadlines, tasks, revisions, and client delivery safely and professionally.',
    route: '/earning-hub?tab=projects',
  },
  {
    stepNumber: 11,
    title: 'Log Real Earnings & Profit',
    stage: 'EARN',
    summary: 'Record confirmed income, pending invoices, expenses, and net profit honestly.',
    route: '/earnings',
  },
  {
    stepNumber: 12,
    title: 'Review & Grow Sustainably',
    stage: 'GROW',
    summary: 'Refine offerings, learn from feedback, and join PRATIBHA LIVE workshops.',
    route: '/earning-hub?tab=growth',
  },
];

export const FREE_VS_PRO_EARNING_MATRIX = [
  {
    feature: 'Start Your Earning Journey + AI Earning Roadmap',
    free: 'Included (Free)',
    pro: 'Included + Priority limits',
  },
  {
    feature: 'Freelancing Academy (All 12 Lessons + Exercises)',
    free: 'Full Free Access',
    pro: 'Full Access',
  },
  {
    feature: 'Service Business Builder & AI Service Packaging',
    free: 'Templates + AI Service Builder',
    pro: 'Saved library + Growth diagnosis',
  },
  {
    feature: 'Digital Product Studio Guide + Checklist',
    free: 'Full 10-Step Guide',
    pro: 'AI Digital Product Mentor',
  },
  {
    feature: 'Opportunity Discovery, Eligibility Match & Scam Guide',
    free: 'Full Free Access',
    pro: 'AI Opportunity Mentor Q&A',
  },
  {
    feature: 'Client Communication Studio & Basic Proposal Builder',
    free: 'Full Free Access',
    pro: 'Advanced Proposal + AI Portfolio Assistant',
  },
  {
    feature: 'Smart Pricing Calculator, Project CRM & Earnings Ledger',
    free: 'Full Free Access',
    pro: 'Full Access',
  },
  {
    feature: 'Business Growth Mentor & AI Business Idea Validator',
    free: 'Preview / Upgrade Prompt',
    pro: 'Full Unlimited Mentor Access (₹299/mo)',
  },
  {
    feature: 'PRATIBHA LIVE Educational Workshops',
    free: 'Open Registration & Q&A',
    pro: 'Open Registration & Q&A',
  },
];

export const SCAM_AND_SAFETY_GUIDELINES = [
  {
    title: 'Zero Registration or Deposit Fees',
    detail:
      'Legitimate clients and platforms never ask beginners to pay a "registration fee", "ID card fee", or "security deposit" to start work.',
  },
  {
    title: 'Never Accept Advance Check / Overpayment Traps',
    detail:
      'Beware of buyers offering a huge advance and asking you to refund part of it via UPI/QR. Never scan unknown UPI collect requests to "receive" money.',
  },
  {
    title: 'Protect Minors & Personal Privacy',
    detail:
      'If you are under 18, involve a parent or legal guardian before agreeing to work, sharing bank/UPI details, or meeting local clients.',
  },
  {
    title: 'Verify Real Identities & Avoid Phishing',
    detail:
      'Keep files inside standard channels, avoid downloading suspicious `.exe`/`.apk` briefs, and never share OTPs, Aadhaar copies, or passwords.',
  },
  {
    title: 'Original Work Only (No Copyright Violation)',
    detail:
      'Do not resell third-party Canva templates as-is, copied articles, or watermarked stock media as original work.',
  },
];

export interface AcademyLesson {
  id: string;
  number: number;
  title: string;
  durationLabel: string;
  summary: string;
  keyPoints: string[];
  practicalExercise: string;
  sampleProjectBrief: string;
}

export const FREELANCING_ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: 'fa-1',
    number: 1,
    title: 'Understanding Freelancing Honestly',
    durationLabel: '8 min read',
    summary:
      'Freelancing means trading solved problems and reliable deliverables for agreed payment—not selling hours passively or chasing overnight money.',
    keyPoints: [
      'Clients pay for clarity, reliability, and solving a specific problem.',
      'Beginners earn trust through completed sample proof before asking for high rates.',
      'Reputation compounds slowly through consistent on-time delivery.',
    ],
    practicalExercise:
      'Write down 3 everyday problems small businesses in your neighbourhood face that your skill can improve.',
    sampleProjectBrief:
      'Brief: A local tuition teacher needs a clear WhatsApp flyer listing batch timings and subjects without clutter.',
  },
  {
    id: 'fa-2',
    number: 2,
    title: 'Choosing One Focused Service First',
    durationLabel: '10 min read',
    summary:
      'Saying "I do everything" confuses buyers. Picking one clear starter service makes your portfolio memorable and easier to trust.',
    keyPoints: [
      'Start with one high-clarity deliverable (e.g., 1-page offer flyer or 300-word product caption pack).',
      'Check what tools you already master on your current phone or laptop.',
      'Expand into adjacent services only after completing 3 solid samples.',
    ],
    practicalExercise:
      'Pick 1 skill from your Skill DNA and write a 1-sentence service headline stating who it helps and what they get.',
    sampleProjectBrief:
      'Service Example: "Clean mobile-ready event posters for college clubs and workshops delivered within 72 hours."',
  },
  {
    id: 'fa-3',
    number: 3,
    title: 'Identifying a Specific Target Audience',
    durationLabel: '10 min read',
    summary:
      'Different buyers value different outcomes. Understanding a bakery owner versus a student club completely changes your design and copy.',
    keyPoints: [
      'Define buyer size, decision maker, and what outcome matters most to them.',
      'Look at how they currently share information (WhatsApp status, Instagram, printed notices).',
      'Avoid pitching unrelated businesses just to raise message count.',
    ],
    practicalExercise:
      'Profile 2 potential local audiences (e.g., coaching classes vs home bakers) and list 3 visual or writing needs for each.',
    sampleProjectBrief:
      'Audience Brief: Home bakery launching festive gift hampers needs price-clear menu cards.',
  },
  {
    id: 'fa-4',
    number: 4,
    title: 'Building Proof Before Paid Clients',
    durationLabel: '12 min read',
    summary:
      'Every freelancer starts with zero clients—you build trust through self-initiated spec projects and verified PRATIBHA missions.',
    keyPoints: [
      'Create 3 realistic sample projects showing before-and-after clarity.',
      'Explain the goal, your choices, and final deliverable—never pretend a sample was a paid client.',
      'Always mark only polished, PII-free work Preview-Ready in Prooffolio.',
    ],
    practicalExercise:
      'Select your best completed PRATIBHA mission and write a 3-sentence case explanation for why you laid it out that way.',
    sampleProjectBrief:
      'Self-Initiated Brief: Redesign a cluttered notice board announcement into a crisp 3-level hierarchy poster.',
  },
  {
    id: 'fa-5',
    number: 5,
    title: 'Understanding Client Requirements Properly',
    durationLabel: '10 min read',
    summary:
      'Most failed projects start from vague instructions. Asking 4–5 calm clarifying questions saves hours of rework later.',
    keyPoints: [
      'Confirm target audience, exact text/data to include, dimensions/format, and deadline.',
      'Identify who gives final approval and how feedback will be shared.',
      'Summarize the brief in writing before designing or writing.',
    ],
    practicalExercise:
      'Draft 5 clarifying questions for a client who just said "Make me a nice logo and poster fast."',
    sampleProjectBrief:
      'Clarification Practice: Client wants a gym offer post—ask about discount percentage, validity dates, and contact handle.',
  },
  {
    id: 'fa-6',
    number: 6,
    title: 'Preparing Clear, Honest Proposals',
    durationLabel: '12 min read',
    summary:
      'A good proposal is short, respectful, and specific: it mirrors the client problem, lists exact deliverables, timeline, and transparent cost.',
    keyPoints: [
      'Never copy-paste generic walls of text.',
      'Show 1–2 relevant portfolio proofs instead of 10 unrelated links.',
      'State clearly what is included AND excluded so expectations stay aligned.',
    ],
    practicalExercise:
      'Use the Proposal Builder tab to draft a 1-page proposal for a sample community book drive poster.',
    sampleProjectBrief:
      'Proposal Brief: 2 posters (Portrait print + Square social) with 2 revision rounds in 4 days.',
  },
  {
    id: 'fa-7',
    number: 7,
    title: 'Estimating Time & Project Costs Fairly',
    durationLabel: '10 min read',
    summary:
      'Underpricing burns you out; arbitrary overpricing scares clients away. Base fees on hours, revisions, software costs, and value delivered.',
    keyPoints: [
      'Track how many hours a task actually takes before quoting fixed fees.',
      'Always include buffer time for client communication and revisions.',
      'Use the Smart Pricing Calculator to find your break-even floor.',
    ],
    practicalExercise:
      'Time yourself creating one sample social post from scratch and compute your floor price in the Pricing Calculator.',
    sampleProjectBrief:
      'Costing Exercise: 5 hours design + ₹100 stock/font export + 2 revisions.',
  },
  {
    id: 'fa-8',
    number: 8,
    title: 'Handling Feedback & Revisions Calmly',
    durationLabel: '9 min read',
    summary:
      'Feedback is normal collaboration—not personal criticism. Separating revision rounds from new out-of-scope requests keeps work healthy.',
    keyPoints: [
      'Acknowledge feedback politely and group all edits into a structured revision round.',
      'Ask "why" behind vague feedback like "make it pop".',
      'Explain kindly when an extra request goes outside the agreed scope and quote separately.',
    ],
    practicalExercise:
      'Write a calm response to a client asking for a completely new colour theme after approving the first draft.',
    sampleProjectBrief:
      'Revision Scenario: Client wants 3 extra pages added on Day 4 of a 1-page flyer scope.',
  },
  {
    id: 'fa-9',
    number: 9,
    title: 'Delivering Clean Final Files',
    durationLabel: '8 min read',
    summary:
      'Professional handoff means cleanly named folders, correct print/web formats, readable fonts, and polite closing notes.',
    keyPoints: [
      'Name files clearly: `client-project-print-v1.pdf`, `client-project-whatsapp.png`.',
      'Check spelling, margins, contrast, and broken links before sending.',
      'Keep private backup copies organized by project name.',
    ],
    practicalExercise:
      'Create a 5-point final delivery checklist you run before sending any project.',
    sampleProjectBrief:
      'Delivery Pack: PNG (1080x1080), PDF print-ready, and plain-text caption file.',
  },
  {
    id: 'fa-10',
    number: 10,
    title: 'Managing Client Expectations & Deadlines',
    durationLabel: '9 min read',
    summary:
      'Proactive updates build far more trust than silence. If something takes longer, notify early with a realistic new date.',
    keyPoints: [
      'Send a brief milestone update halfway through the project.',
      'Never vanish for days when stuck—ask questions early.',
      'Use Project Management CRM to track every due date.',
    ],
    practicalExercise:
      'Write a 3-sentence proactive mid-project status message using Client Communication Studio.',
    sampleProjectBrief:
      'Status Practice: Draft layout ready for check before typography polish.',
  },
  {
    id: 'fa-11',
    number: 11,
    title: 'Understanding Safe Payments & Invoices',
    durationLabel: '10 min read',
    summary:
      'Clear payment terms protect both sides. Beginners and minors must always involve a parent/guardian for banking, UPI, and tax compliance.',
    keyPoints: [
      'Never start large projects without written milestone/payment agreement.',
      'Understand 50% advance / 50% on final preview vs escrow platforms.',
      'Never pay fees or accept unknown UPI collect requests to get paid.',
    ],
    practicalExercise:
      'Write down the 4 details every clean payment receipt/invoice needs (date, scope, amount, status).',
    sampleProjectBrief:
      'Invoice Check: Distinguish Pending invoice vs Received payment inside Earnings Tracker.',
  },
  {
    id: 'fa-12',
    number: 12,
    title: 'Building Long-Term Professional Relationships',
    durationLabel: '8 min read',
    summary:
      'A single respectful, reliable delivery often leads to repeat seasonal updates and honest referrals without pushy marketing.',
    keyPoints: [
      'Follow up politely 1–2 weeks after launch to ask how the asset performed.',
      'Ask for permission before adding completed work to your portfolio.',
      'Never burn bridges; decline unavailable requests politely.',
    ],
    practicalExercise:
      'Write a polite permission request asking if you may showcase a completed sample cleanly without confidential business data.',
    sampleProjectBrief:
      'Follow-up Scenario: Check in 10 days after delivering a workshop poster pack.',
  },
];

export interface ServiceTemplate {
  serviceType: string;
  problemSolved: string;
  targetAudience: string;
  deliverable: string;
  includedItems: string[];
  excludedItems: string[];
  deliveryTimeline: string;
  pricingFactors: string;
  requiredTools: string[];
}

export const SERVICE_TEMPLATES: ServiceTemplate[] = [
  {
    serviceType: 'Website Creation',
    problemSolved: 'Local businesses lose inquiries when customers cannot verify timings, services, or location clearly online.',
    targetAudience: 'Tuition centres, neighbourhood clinics, bakeries, and community initiatives.',
    deliverable: 'Responsive 1–3 page static HTML/CSS/JS informational site ready to host.',
    includedItems: ['Mobile-friendly layout', 'Clear service & timing sections', '2 revision rounds', 'Clean source zip'],
    excludedItems: ['Paid domain/hosting purchase', 'Payment gateway integration', 'Custom backend database'],
    deliveryTimeline: '5–7 days',
    pricingFactors: 'Number of sections/pages, custom illustrations, and copywriting requirements.',
    requiredTools: ['VS Code / PRATIBHA Web Editor', 'Modern Browser DevTools'],
  },
  {
    serviceType: 'Graphic Design',
    problemSolved: 'Cluttered flyers and poorly contrasted event posters fail to communicate date, offer, and call to action.',
    targetAudience: 'School clubs, local workshops, seasonal retailers, and coaching classes.',
    deliverable: 'Print-ready PDF + social-sized PNG graphic pack.',
    includedItems: ['Primary poster design', 'Square social adaptation', '2 text/layout revisions'],
    excludedItems: ['Printing/shipping costs', 'Paid stock photography licensing', 'Complex 3D packaging'],
    deliveryTimeline: '2–3 days',
    pricingFactors: 'Asset count, bilingual text formatting, and turnaround urgency.',
    requiredTools: ['Canva', 'Color contrast checker'],
  },
  {
    serviceType: 'Video Editing',
    problemSolved: 'Raw phone clips lose viewer attention due to slow pacing, uneven audio, and missing captions.',
    targetAudience: 'Educators, student creators, and small craft brands.',
    deliverable: 'Cleanly cut 60–90 second vertical or landscape MP4 video with legible captions.',
    includedItems: ['Pacing cuts', 'Basic audio leveling', 'On-screen title & captions', '1 revision round'],
    excludedItems: ['On-site filming', 'Licensed commercial music purchase', 'Heavy VFX compositing'],
    deliveryTimeline: '3–4 days',
    pricingFactors: 'Raw footage length, subtitle density, and motion graphics complexity.',
    requiredTools: ['CapCut / DaVinci Resolve / Clipchamp'],
  },
  {
    serviceType: 'Presentation Design',
    problemSolved: 'Text-heavy slides bore audiences and hide key takeaways during school or pitch talks.',
    targetAudience: 'Teachers, student founders, NGOs, and community event speakers.',
    deliverable: '10–15 slide cohesive deck with clear visual hierarchy in PPTX and PDF.',
    includedItems: ['Consistent typography & colour system', 'Clean chart/bullet restructuring', 'Speaker handout PDF'],
    excludedItems: ['Deep primary market research', 'Writing speech scripts from scratch'],
    deliveryTimeline: '3–5 days',
    pricingFactors: 'Slide count, custom diagrams, and state of raw notes.',
    requiredTools: ['Canva Presentations / Google Slides / PowerPoint'],
  },
  {
    serviceType: 'Content Writing',
    problemSolved: 'Unclear captions, grammar mistakes, and flat product descriptions fail to explain value to readers.',
    targetAudience: 'Handmade brands, student blogs, coaching institutes, and local service owners.',
    deliverable: 'Polished structured copy delivered in Google Docs/Markdown with headline options.',
    includedItems: ['3 headline hooks', 'Structured body copy', 'Grammar & readability check', '2 revision rounds'],
    excludedItems: ['Publishing on client social accounts', 'Paid ad campaign management'],
    deliveryTimeline: '2–3 days',
    pricingFactors: 'Word count, interview/research time, and number of variations.',
    requiredTools: ['Google Docs / Markdown Editor', 'PRATIBHA Writing Assistant'],
  },
  {
    serviceType: 'UI/UX Design',
    problemSolved: 'Confusing screen layouts cause users to drop off before finding core actions.',
    targetAudience: 'Student app projects, hackathon teams, and early-stage builders.',
    deliverable: 'Clean Figma wireframe + 4–6 core screen mockups with spacing notes.',
    includedItems: ['User flow outline', 'Desktop/mobile layout frames', 'Basic UI component consistency'],
    excludedItems: ['Full frontend coding', 'Backend API development'],
    deliveryTimeline: '4–6 days',
    pricingFactors: 'Screen count, design system depth, and responsive breakpoints.',
    requiredTools: ['Figma (Free tier)'],
  },
  {
    serviceType: 'Business Automation',
    problemSolved: 'Manual copy-pasting between inquiry forms and spreadsheets wastes hours every week.',
    targetAudience: 'Workshop organizers, small tutors, and community clubs.',
    deliverable: 'Documented form-to-sheet workflow diagram and validation checklist.',
    includedItems: ['Clean intake form fields', 'Structured spreadsheet columns', 'Setup walkthrough guide'],
    excludedItems: ['Paid third-party SaaS subscriptions', 'Sensitive financial/medical data storage'],
    deliveryTimeline: '2–4 days',
    pricingFactors: 'Number of steps, conditional rules, and testing scenarios.',
    requiredTools: ['Google Forms / Sheets', 'Basic Apps Script or no-code tools'],
  },
  {
    serviceType: 'Basic Software Development',
    problemSolved: 'Repetitive calculators or interactive classroom tools are often done manually on paper.',
    targetAudience: 'Schools, clubs, and small utility needs.',
    deliverable: 'Clean TypeScript/JavaScript web utility with documentation and unit tests.',
    includedItems: ['Responsive web interface', 'Input validation', 'Readable code & readme'],
    excludedItems: ['Enterprise cloud infrastructure', 'Ongoing 24/7 DevOps support'],
    deliveryTimeline: '5–10 days',
    pricingFactors: 'Feature count, offline/storage complexity, and browser testing scope.',
    requiredTools: ['VS Code', 'Git / Browser DevTools'],
  },
];

export const DIGITAL_PRODUCT_TYPES = [
  'Study Guides',
  'Design Templates',
  'Website Templates',
  'Prompt Packs',
  'Checklists',
  'Workbooks',
  'Digital Planners',
  'Resource Libraries',
  'Educational Toolkits',
] as const;

export const DIGITAL_PRODUCT_STEPS_10 = [
  { id: 'dp-1', title: '1. Identify a Real Recurring Problem', detail: 'Pick a specific hassle learners or creators face repeatedly rather than a vague topic.' },
  { id: 'dp-2', title: '2. Define Your Exact Buyer', detail: 'Clarify skill level, language, and device your buyer uses (e.g., phone-first students).' },
  { id: 'dp-3', title: '3. Design an Original Outline', detail: 'Structure chapters, templates, or worksheets with zero copied third-party material.' },
  { id: 'dp-4', title: '4. Build Clean Usable Assets', detail: 'Keep layouts legible, printable, or easy to duplicate cleanly.' },
  { id: 'dp-5', title: '5. Verify Originality & Copyright Safety', detail: 'Confirm every font, icon, and example is your own work or genuinely free for commercial templates.' },
  { id: 'dp-6', title: '6. Test on Mobile & Desktop', detail: 'Open every PDF, sheet, or link on a real phone to catch broken formatting.' },
  { id: 'dp-7', title: '7. Write Clear Usage Instructions', detail: 'Add a short "Start Here" page so first-time buyers never feel lost.' },
  { id: 'dp-8', title: '8. Check Platform Policies & Fees', detail: 'Read marketplace rules on refunds, taxes, payout thresholds, and age requirements (guardian if <18).' },
  { id: 'dp-9', title: '9. Gather Honest Test Feedback', detail: 'Let 2–3 peers or teachers test your draft and fix confusing sections.' },
  { id: 'dp-10', title: '10. Publish & Maintain Updates', detail: 'Version your product clearly (`v1.0`) and track actual sales vs expenses honestly.' },
];

export const OPPORTUNITY_CHANNELS = [
  {
    name: 'Local Businesses',
    howItWorks: 'Neighbourhood shops, clinics, tutors, and bakeries often need clean menus, flyers, and simple websites.',
    beginnerTip: 'Bring 2 printed or tablet sample mockups tailored cleanly—respect their time and involve a guardian if under 18.',
    redFlag: 'Walk away if anyone asks you to pay an "agency onboarding fee" or share OTPs.',
  },
  {
    name: 'Startups & Student Teams',
    howItWorks: 'Early teams building apps or campus initiatives often need UI wireframes, landing pages, or clear documentation.',
    beginnerTip: 'Demonstrate 1 solved micro-problem or clean Prooffolio case study before pitching.',
    redFlag: 'Avoid vague "work free for 6 months for future equity" promises without clear written learning agreements.',
  },
  {
    name: 'Creators & Educators',
    howItWorks: 'YouTube teachers, podcasters, and newsletter writers need thumbnails, slide decks, captions, and edit cuts.',
    beginnerTip: 'Study their current tone and offer 1 sample slide/thumbnail layout.',
    redFlag: 'Beware of fake impersonator accounts DMing from newly created profiles.',
  },
  {
    name: 'Organizations & Nonprofits',
    howItWorks: 'Local NGOs, libraries, and community drives need clear awareness posters, event recaps, and volunteer forms.',
    beginnerTip: 'Great for building verifiable real-world impact samples cleanly with organizational permission.',
    redFlag: 'Verify official website or institutional email before doing outreach.',
  },
  {
    name: 'Internships',
    howItWorks: 'Structured beginner internships offer mentorship and real deliverables; check school/college approval guidelines.',
    beginnerTip: 'Tailor your Prooffolio to the exact role requirements listed.',
    redFlag: 'Real internships NEVER ask the candidate to pay a "certificate or training security deposit".',
  },
  {
    name: 'Competitions & Hackathons',
    howItWorks: 'Design sprints, writing contests, and hackathons build deadlines, teamwork, and verifiable awards.',
    beginnerTip: 'Read judging rubrics closely and focus on clarity over complex unfinished scope.',
    redFlag: 'Verify official event organizers; avoid pay-to-win sketchy contests.',
  },
  {
    name: 'Freelance Platforms (18+)',
    howItWorks: 'Global marketplaces connect buyers and freelancers via escrow—strictly requires legal age (18+) and KYC verification.',
    beginnerTip: 'Prepare verified portfolio samples and practice clear scope writing before applying.',
    redFlag: 'Never take platform conversations onto Telegram/WhatsApp to dodge escrow protections.',
  },
  {
    name: 'Open-Source & Community Projects',
    howItWorks: 'Contributing documentation, UI fixes, or accessible tutorials to public open-source repos builds verifiable public proof.',
    beginnerTip: 'Start with `good-first-issue` documentation or responsive CSS improvements.',
    redFlag: 'Never paste secret keys or private user data into public repositories.',
  },
];

export const OPPORTUNITY_CATALOG: OpportunityListing[] = [
  {
    id: 'opp-ex-1',
    listingType: 'educational-example',
    title: 'Sample Brief: Neighbourhood Workshop Event Flyer Pack',
    channel: 'Local Businesses',
    requiredSkillIds: ['canva-poster-design'],
    minCompletedMissions: 1,
    minPortfolioCount: 1,
    minExperience: 'complete-beginner',
    recommendedHoursPerDay: 1,
    deviceRequirement: 'any',
    summary:
      'Educational Example: Design a crisp 1-page weekend workshop poster plus WhatsApp-friendly square graphic with clear time, venue, and fee details.',
    deliverableExample: '1 print PDF (A4) + 1 square PNG (1080×1080)',
    typicalBeginnerRangeInr: '₹300 – ₹800 (educational benchmark)',
    safetyNote: 'Practice template only—never fabricated as an open paid listing. Involve a guardian for real local work.',
  },
  {
    id: 'opp-ex-2',
    listingType: 'educational-example',
    title: 'Sample Brief: Handmade Brand Product Description & Social Copy Pack',
    channel: 'Creators & Educators',
    requiredSkillIds: ['content-writing'],
    minCompletedMissions: 1,
    minPortfolioCount: 1,
    minExperience: 'complete-beginner',
    recommendedHoursPerDay: 1,
    deviceRequirement: 'any',
    summary:
      'Educational Example: Write 5 clear, honest product descriptions and matching launch captions tailored to everyday buyers without hype.',
    deliverableExample: '5 structured product writeups (100–140 words each)',
    typicalBeginnerRangeInr: '₹400 – ₹1,000 (educational benchmark)',
    safetyNote: 'Educational practice brief designed to test clarity and client communication.',
  },
  {
    id: 'opp-ver-1',
    listingType: 'verified-opportunity',
    title: 'Community Literacy Club — Print & Digital Event Poster Readiness Track',
    channel: 'Organizations & Nonprofits',
    requiredSkillIds: ['canva-poster-design'],
    minCompletedMissions: 3,
    minPortfolioCount: 2,
    minExperience: 'tried-a-little',
    recommendedHoursPerDay: 1.5,
    deviceRequirement: 'any',
    summary:
      'Verified PRATIBHA Readiness Brief: Community clubs regularly need bilingual-ready reading camp announcements demonstrating 3-level visual hierarchy and strong contrast.',
    deliverableExample: 'Poster + readability checklist + revision plan',
    typicalBeginnerRangeInr: 'Skill-building / Honorarium ₹500 – ₹1,500',
    safetyNote: 'Requires guardian oversight for minors; apply only after checking readiness in your Prooffolio.',
  },
  {
    id: 'opp-ver-2',
    listingType: 'verified-opportunity',
    title: 'Educator Newsletter & Course Overview Copywriting Readiness Track',
    channel: 'Creators & Educators',
    requiredSkillIds: ['content-writing'],
    minCompletedMissions: 3,
    minPortfolioCount: 2,
    minExperience: 'tried-a-little',
    recommendedHoursPerDay: 1.5,
    deviceRequirement: 'any',
    summary:
      'Verified PRATIBHA Readiness Brief: Independent tutors need concise curriculum summaries, parent FAQs, and clear student onboarding guides.',
    deliverableExample: 'Structured course guide + 3 headline hooks + FAQ block',
    typicalBeginnerRangeInr: 'Skill-building / Honorarium ₹600 – ₹1,800',
    safetyNote: 'No guaranteed placement; demonstrates how to align verified writing missions with real educator needs.',
  },
  {
    id: 'opp-ver-3',
    listingType: 'verified-opportunity',
    title: 'Small Business Mobile Web Presence Readiness Track (Web + Copy)',
    channel: 'Startups & Student Teams',
    requiredSkillIds: ['content-writing', 'canva-poster-design'],
    minCompletedMissions: 5,
    minPortfolioCount: 3,
    minExperience: 'tried-a-little',
    recommendedHoursPerDay: 2,
    deviceRequirement: 'laptop',
    summary:
      'Verified PRATIBHA Readiness Brief: Combine clean visual layout + crisp copywriting to prepare a 1-page informational web showcase.',
    deliverableExample: 'Mobile-friendly HTML/CSS site + brand copy sheet',
    typicalBeginnerRangeInr: 'Project benchmark ₹1,500 – ₹4,000',
    safetyNote: 'Use the 15-Day Web Masterclass, AI Software Builder Masterclass, or a local code editor; always agree on scope before starting.',
  },
];

export const CLIENT_COMM_SCENARIOS: ClientCommScenario[] = [
  'First introduction message',
  'Asking clarifying questions',
  'Sending a project proposal',
  'Explaining pricing clearly',
  'Sending work updates',
  'Handling feedback and revisions',
  'Delivering final files',
  'Polite follow-up',
];

export const CLIENT_COMM_TONES: ClientCommTone[] = [
  'Professional',
  'Friendly',
  'Short and direct',
  'Formal',
];

export const WORKSHOP_CATEGORIES: WorkshopCategory[] = [
  'Freelancing fundamentals',
  'Portfolio building',
  'Client communication',
  'Digital product creation',
  'Pricing basics',
  'Real project walkthroughs',
  'Ethical monetization',
];

export const PRATIBHA_LIVE_SESSIONS: WorkshopSession[] = [
  {
    id: 'live-ws-1',
    title: 'From First Mission to Honest Prooffolio Case Study',
    category: 'Portfolio building',
    hostRole: 'PRATIBHA Curriculum Mentor',
    scheduledAtLabel: 'Saturday · 5:00 PM IST',
    durationMinutes: 45,
    level: 'Beginner',
    learningOutcomes: [
      'Turn completed missions into clear 3-line client-ready explanations',
      'Redact private notes safely before showing samples',
      'Avoid exaggerating self-initiated spec work',
    ],
    description:
      'A practical walkthrough showing how beginners organize verified deliverables into trustworthy portfolio entries.',
  },
  {
    id: 'live-ws-2',
    title: 'Scoping, Pricing Floor & Revision Boundaries Without Stress',
    category: 'Pricing basics',
    hostRole: 'PRATIBHA Freelancing Mentor',
    scheduledAtLabel: 'Sunday · 11:00 AM IST',
    durationMinutes: 50,
    level: 'Beginner',
    learningOutcomes: [
      'Estimate hours and direct costs realistically',
      'State included vs excluded deliverables clearly in writing',
      'Respond calmly when extra scope is requested',
    ],
    description:
      'Learn how to calculate fair minimum rates and communicate boundaries respectfully.',
  },
  {
    id: 'live-ws-3',
    title: 'Spotting Job Scams, Fake Fee Traps & Staying Safe Online',
    category: 'Ethical monetization',
    hostRole: 'PRATIBHA Youth Safety & Mentor Team',
    scheduledAtLabel: 'Wednesday · 6:00 PM IST',
    durationMinutes: 40,
    level: 'All Levels',
    learningOutcomes: [
      'Spot advance-fee, UPI collect, and phishing scams in seconds',
      'Practice guardian-involved invoicing workflows for students',
      'Protect personal privacy when collaborating online',
    ],
    description:
      'Essential safety session covering scam red flags, copyright rules, and student protection.',
  },
  {
    id: 'live-ws-4',
    title: 'Building Original Digital Checklists & Study Toolkits',
    category: 'Digital product creation',
    hostRole: 'PRATIBHA Product Craft Mentor',
    scheduledAtLabel: 'Friday · 5:30 PM IST',
    durationMinutes: 45,
    level: 'Beginner',
    learningOutcomes: [
      'Validate whether people genuinely need a checklist before building',
      'Format mobile-friendly PDFs and Notion templates from scratch',
      'Check licensing rules so every asset stays original',
    ],
    description:
      'Step-by-step guide to designing clean, practical digital products without copyright issues.',
  },
];
