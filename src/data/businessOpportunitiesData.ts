export interface AcademyLesson {
  id: string;
  title: string;
  duration: string;
  summary: string;
  keyPoints: string[];
  example: string;
}

export interface AcademyMission {
  id: string;
  title: string;
  deliverable: string;
  steps: string[];
}

export interface AcademyQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface BusinessAcademyCategory {
  id: string;
  title: string;
  shortTitle: string;
  tagline: string;
  difficulty: 'Beginner' | 'Beginner–Intermediate';
  safetyNotice: string;
  simulatorHint?: 'affiliate' | 'dropshipping' | 'reselling' | 'digital' | 'expenses';
  ideas?: string[];
  lessons: AcademyLesson[];
  missions: AcademyMission[];
  quiz: AcademyQuizQuestion[];
}

export interface ServiceRoadmapTrack {
  id: string;
  title: string;
  summary: string;
  difficulty: 'Beginner' | 'Beginner–Intermediate';
  tools: string[];
  roadmap: string[];
  practiceMissions: string[];
  portfolioDeliverable: string;
}

export const BUSINESS_ACADEMIES: BusinessAcademyCategory[] = [
  {
    id: 'affiliate-marketing',
    title: 'Affiliate Marketing Academy',
    shortTitle: 'Affiliate Marketing',
    tagline: 'Learn honest product education, comparisons, commission math, and scam spotting.',
    difficulty: 'Beginner',
    safetyNotice:
      'Joining affiliate programmes and receiving payouts typically require being 18+ with valid tax/bank eligibility. Minors should learn the skill now and involve a parent or guardian for any real account or payout.',
    simulatorHint: 'affiliate',
    lessons: [
      {
        id: 'aff-l1',
        title: 'What Affiliate Marketing Is & How Commissions Work',
        duration: '8 min',
        summary:
          'Earn a commission when someone genuinely buys a product through a unique referral link you shared while helping them decide.',
        keyPoints: [
          'Affiliate programs provide unique tracking links and cookie windows (for example 24 hours to 30 days).',
          'Commission is usually a small percentage of the completed sale—after returns or cancellations.',
          'Always disclose affiliate relationships honestly ("I may earn a commission at no extra cost to you").',
        ],
        example:
          'A student blog explains how to choose a beginner drawing tablet priced at ₹4,000. If a reader buys through the disclosed link at a 4% commission rate, the recorded commission is ₹160—unless the order is returned.',
      },
      {
        id: 'aff-l2',
        title: 'Choosing Suitable Products & Reading Commission Structures',
        duration: '10 min',
        summary:
          'Focus on products you actually understand and compare fixed-fee, percentage, and recurring commission models.',
        keyPoints: [
          'Check refund policies, shipping reliability, and customer reviews before recommending anything.',
          'High commission % does not always mean a good product—bad products destroy audience trust.',
          'Read program rules on self-purchases, paid ads, and allowed promotion channels.',
        ],
        example:
          'A ₹300 stationery kit with 10% commission yields ₹30/sale, while a ₹2,500 coding course with 8% commission yields ₹200/sale. Choose what genuinely fits your readers.',
      },
      {
        id: 'aff-l3',
        title: 'Honest Product Reviews & Educational Comparisons',
        duration: '12 min',
        summary:
          'Great affiliate content saves readers time by clearly showing both pros AND honest cons.',
        keyPoints: [
          'Structure comparisons with clear criteria: price, durability, who it suits, and who should skip it.',
          'Never invent fake personal experiences for products you have never tested.',
          'Pair written breakdowns with clean comparison charts or posters.',
        ],
        example:
          'Instead of saying "BUY NOW BEST EVER!", write "Notebook A has thicker 100 GSM pages for fountain pens; Notebook B is lighter and cheaper for daily rough notes."',
      },
      {
        id: 'aff-l4',
        title: 'Clicks, Conversions, Tracking & Spotting Affiliate Scams',
        duration: '10 min',
        summary:
          'Understand realistic conversion math and avoid pyramid schemes disguised as "affiliate programs".',
        keyPoints: [
          'Conversion rate = (completed orders ÷ link clicks) × 100. Typical beginner rates are often 0.5% to 3%.',
          'Track which educational topics actually answer questions—do not spam links in random groups.',
          'Red flags: charging big "joining fees" to recruit others, promising fixed daily income, or hiding the actual product.',
        ],
        example:
          'If 500 readers click a helpful comparison link and 1% buy (5 orders), that is a realistic baseline—not the "100 sales overnight" claim made by scams.',
      },
    ],
    missions: [
      {
        id: 'aff-m1',
        title: 'Research an Affiliate Programme',
        deliverable: '1-page comparison note of 2 legitimate affiliate programmes',
        steps: [
          'Pick a safe educational niche (books, stationery, design tools, or coding resources).',
          'Note commission %, cookie duration, payout threshold, and age/eligibility rules.',
          'Write down 1 rule that prohibits spam or misleading claims.',
        ],
      },
      {
        id: 'aff-m2',
        title: 'Compare Two Products Honestly',
        deliverable: 'Side-by-side comparison table with 5 criteria',
        steps: [
          'Select two real or fictional competing products students actually use.',
          'Compare price, durability/features, best-for audience, drawbacks, and warranty/support.',
          'Include a clear "Who should skip both?" note.',
        ],
      },
      {
        id: 'aff-m3',
        title: 'Write an Honest Product Review',
        deliverable: '250–400 word educational review draft with disclosure line',
        steps: [
          'Open with the problem the product tries to solve.',
          'List 3 clear strengths and at least 2 honest limitations.',
          'Add an affiliate disclosure line at the top.',
        ],
      },
      {
        id: 'aff-m4',
        title: 'Design a Promotional Poster',
        deliverable: 'Clean visual summary graphic (Canva or poster draft)',
        steps: [
          'Highlight the educational comparison takeaway instead of hype words.',
          'Keep readable typography, high contrast, and honest labeling.',
          'Avoid fake countdown timers or "limited stock" claims.',
        ],
      },
      {
        id: 'aff-m5',
        title: 'Build a Sample Affiliate Campaign Plan',
        deliverable: '7-day content & tracking plan sheet',
        steps: [
          'Plan 3 educational posts, 1 comparison guide, and 1 FAQ post.',
          'Define what clicks and conversion metrics you will measure.',
          'Run sample numbers inside the Affiliate Commission Calculator.',
        ],
      },
    ],
    quiz: [
      {
        id: 'aff-q1',
        question: 'Which statement best signals a potential affiliate SCAM?',
        options: [
          'It clearly lists a 4% commission and 7-day cookie window.',
          'It charges a large joining fee and pays mainly for recruiting new members.',
          'It prohibits misleading claims and spam links.',
        ],
        correctIndex: 1,
        explanation: 'Paying to join and profiting primarily from recruiting others is a pyramid-scheme red flag, not legitimate affiliate marketing.',
      },
      {
        id: 'aff-q2',
        question: 'Why should honest affiliate reviews include cons or limitations?',
        options: [
          'It helps readers make the right decision and builds long-term trust.',
          'It guarantees higher commission percentages.',
          'It removes the need for disclosures.',
        ],
        correctIndex: 0,
        explanation: 'Balanced, honest pros and cons protect your credibility and reduce refunds.',
      },
      {
        id: 'aff-q3',
        question: 'If 400 clicks produce 4 valid orders, what is the conversion rate?',
        options: ['10%', '1%', '0.1%'],
        correctIndex: 1,
        explanation: '(4 ÷ 400) × 100 = 1% conversion rate.',
      },
    ],
  },
  {
    id: 'dropshipping',
    title: 'Dropshipping Academy',
    shortTitle: 'Dropshipping',
    tagline: 'Understand supplier fulfillment, realistic store costs, refunds, and why margins can turn negative.',
    difficulty: 'Beginner–Intermediate',
    safetyNotice:
      'Dropshipping is NOT guaranteed income—stores routinely lose money on ads, returns, and supplier delays. Starting any real store requires adult/guardian involvement, legal/business eligibility, and consumer-protection compliance.',
    simulatorHint: 'dropshipping',
    lessons: [
      {
        id: 'drop-l1',
        title: 'How Dropshipping Works (And Common Myths)',
        duration: '9 min',
        summary:
          'You market a store and take customer orders; a third-party supplier packs and ships directly to the buyer.',
        keyPoints: [
          'Not keeping bulk inventory lowers upfront storage risk—but lowers your control over quality and delivery.',
          'Typical net margins after ads and returns are often tight (sometimes 0% to 15%, or negative).',
          'Customers hold YOU responsible for late or damaged orders, not the supplier.',
        ],
        example:
          'If a customer pays ₹999 for a desk lamp, and supplier + shipping cost ₹520, payment fees ₹25, and ads ₹350 per order, your real profit is ₹104—before any refunds!',
      },
      {
        id: 'drop-l2',
        title: 'Supplier Relationships, Shipping & Customer Service',
        duration: '10 min',
        summary:
          'Always verify supplier response speed, dispatch times, packaging quality, and written refund terms.',
        keyPoints: [
          'Order a test sample before ever listing a product publicly.',
          'Be transparent about shipping windows—never hide 15-day delivery times.',
          'Keep a calm, respectful customer service script for delays, defects, and refund requests.',
        ],
        example:
          'A supplier claiming "2-day dispatch" who takes 6 days creates angry messages, chargebacks, and platform suspensions.',
      },
      {
        id: 'drop-l3',
        title: 'Full Cost Math: Ads, Returns, Refunds & Mistakes',
        duration: '12 min',
        summary:
          'New learners often compare retail price minus supplier price and forget marketing, fees, and RTO returns.',
        keyPoints: [
          'Calculate ALL costs: supplier cost, shipping, payment gateway fee, platform fee, ad spend, and refund loss.',
          'Cash-on-delivery Return-to-Origin (RTO) can quietly erase profits in Indian e-commerce.',
          'Avoid copyrighted characters, unsafe electronics, and exaggerated health/beauty claims.',
        ],
        example:
          'Use the Dropshipping Profit Calculator to see how jumping refund rate from 5% to 20% can flip a profitable store into a loss.',
      },
    ],
    missions: [
      {
        id: 'drop-m1',
        title: 'Run a Fictional Store Profit & Loss Simulation',
        deliverable: 'Two scenarios (normal vs high-refund) compared',
        steps: [
          'Open the Business Simulators tab and select Dropshipping Profit Calculator.',
          'Test 40 orders at ₹899 with ₹380 supplier cost, ₹80 shipping, and ₹12,000 ad spend.',
          'Increase refund rate to 20% and note how profit/loss and break-even orders shift.',
        ],
      },
      {
        id: 'drop-m2',
        title: 'Write a Transparent Refund & Shipping Policy Draft',
        deliverable: 'Plain-English 1-page store policy (fictional brand)',
        steps: [
          'Clearly state estimated dispatch and delivery windows.',
          'Outline how damaged items and returns are handled respectfully.',
          'Include realistic support response hours (no fake "24/7" promises).',
        ],
      },
    ],
    quiz: [
      {
        id: 'drop-q1',
        question: 'Which hidden cost most often surprises beginner dropshippers?',
        options: [
          'Advertising costs, payment fees, and refund/return losses.',
          'Having too much leftover office rent.',
          'Suppliers sending free extra products.',
        ],
        correctIndex: 0,
        explanation: 'Ignoring ad spend, gateway fees, and refunds makes gross margin look far higher than real net profit.',
      },
      {
        id: 'drop-q2',
        question: 'Who is responsible to the customer if a dropshipped package arrives broken?',
        options: [
          'Nobody—the customer must call the factory overseas.',
          'The store that sold the product to the customer.',
          'The payment gateway.',
        ],
        correctIndex: 1,
        explanation: 'The seller who took the order is responsible for customer support, refunds, and resolving the issue with the supplier.',
      },
    ],
  },
  {
    id: 'reselling',
    title: 'Reselling Academy',
    shortTitle: 'Reselling',
    tagline: 'Master wholesale sourcing, retail pricing, quality checks, packaging, and margin math.',
    difficulty: 'Beginner',
    safetyNotice:
      'Wholesale buying, online marketplaces, and customer payments involve real financial risk and unsold inventory. Involve a parent or guardian for any supplier orders, storage, or payments.',
    simulatorHint: 'reselling',
    lessons: [
      {
        id: 'res-l1',
        title: 'Wholesale vs Retail & Calculating Real Margins',
        duration: '9 min',
        summary:
          'Buy quality goods in small batches at wholesale rates and resell them transparently at retail prices.',
        keyPoints: [
          'Markup % = (Retail − Wholesale) ÷ Wholesale × 100.',
          'Profit Margin % = (Retail − Total unit costs) ÷ Retail × 100.',
          'Unsold inventory ties up cash—never spend money you cannot afford to have stuck on a shelf.',
        ],
        example:
          'Buying 20 desk organizers at ₹150 wholesale (₹3,000 total) and selling 15 at ₹280 with ₹20 packaging each yields ₹4,200 sales vs ₹3,300+ spent—remember 5 units remain unsold!',
      },
      {
        id: 'res-l2',
        title: 'Quality Checking, Packaging & Customer Trust',
        duration: '10 min',
        summary:
          'Inspect every unit before dispatch and use neat, protective packaging so customers come back happily.',
        keyPoints: [
          'Check seams, print alignment, working zippers/parts, and cleanliness before packing.',
          'Always describe condition honestly (new, open-box, minor cosmetic defect).',
          'Keep a polite receipt/tracking log for every order and return.',
        ],
        example:
          'A clean thank-you note and sturdy cardboard sleeve prevent broken corners and earn honest word-of-mouth referrals.',
      },
    ],
    missions: [
      {
        id: 'res-m1',
        title: 'Run a Fictional Reselling Batch Simulation',
        deliverable: 'Batch profit & unsold inventory analysis',
        steps: [
          'Open the Reselling Margin Calculator simulator.',
          'Enter 30 units bought, 24 sold, 2 returns, wholesale ₹180, retail ₹340, packaging ₹25.',
          'Explain what you would do differently if only 12 units sold.',
        ],
      },
      {
        id: 'res-m2',
        title: 'Create a 5-Point Quality Check Checklist',
        deliverable: 'Printable pre-dispatch inspection list',
        steps: [
          'Pick a product type (stationery, bags, bottles, or art kits).',
          'List 5 concrete defects to inspect before shipping.',
          'Define a fair rule for replacing or refunding defective units.',
        ],
      },
    ],
    quiz: [
      {
        id: 'res-q1',
        question: 'If you buy 20 items at ₹100 each and sell 10 of them at ₹180 each, what happened?',
        options: [
          'You made ₹800 net cash profit already.',
          'You received ₹1,800 against ₹2,000 spent, with 10 unsold items remaining.',
          'You cannot track inventory until next year.',
        ],
        correctIndex: 1,
        explanation: 'Cash profit stays negative until total sales surpass total inventory, packaging, and shipping costs.',
      },
    ],
  },
  {
    id: 'student-micro-business',
    title: 'Student Micro-Business Academy',
    shortTitle: 'Student Micro-Business',
    tagline: 'Age-appropriate, permission-first small project ideas students can explore safely with adult supervision.',
    difficulty: 'Beginner',
    safetyNotice:
      'IMPORTANT: Always follow your school rules and get school permission before selling anything on campus. Never disrupt classes or pressure classmates. Parent/guardian involvement is required for payments, supplier arrangements, and customer commitments. Do NOT collect classmates\' personal information.',
    simulatorHint: 'expenses',
    ideas: [
      'Handmade bookmarks',
      'Handmade greeting cards',
      'Customised notebooks',
      'Handmade gift items',
      'School stationery bundles',
      'Personalised art & craft products',
      'Digital study planners',
      'Printable revision resources',
      'Custom poster design services',
      'Presentation design services',
    ],
    lessons: [
      {
        id: 'smb-l1',
        title: 'Finding a Useful, School-Safe Idea',
        duration: '8 min',
        summary:
          'Start with something small, genuinely helpful, and low-cost that you can craft well with adult approval.',
        keyPoints: [
          'Talk to 3–5 family members or teachers about whether the item is actually useful.',
          'Never copy copyrighted cartoon/movie characters onto handmade products.',
          'Confirm permission rules BEFORE making a large batch.',
        ],
        example:
          'A handmade exam-week revision checklist bookmark costs ₹10 in materials and solves a real need without clutter or pressure.',
      },
      {
        id: 'smb-l2',
        title: 'Cost Calculation, Fair Pricing & Expense Tracking',
        duration: '10 min',
        summary:
          'Track every rupee spent on paper, glue, ribbon, ink, and packaging so you understand real effort and cost.',
        keyPoints: [
          'Unit cost = (materials + ink/printing + packaging) ÷ number of items made.',
          'Charge a fair, honest price that covers materials and your time—without overcharging.',
          'Log every expense honestly inside the Small Business Expense Tracker.',
        ],
        example:
          'If cardstock (₹120), markers (₹60), and sleeves (₹40) make 20 greeting cards, your material cost is ₹11 per card before time.',
      },
    ],
    missions: [
      {
        id: 'smb-m1',
        title: 'Unit Cost Sheet for 1 Micro-Business Idea',
        deliverable: 'Breakdown of materials, packaging, quantity, and fair price',
        steps: [
          'Choose one idea from the 10 age-appropriate examples above.',
          'List every supply needed and record its cost in the Expense Tracker.',
          'Calculate the material cost per item and ask an adult to review the plan.',
        ],
      },
      {
        id: 'smb-m2',
        title: 'Create 1 Prototype & Gather Honest Feedback',
        deliverable: 'Photo or description of sample + 3 feedback improvements',
        steps: [
          'Build just 1 sample item before buying bulk supplies.',
          'Ask a parent, guardian, or teacher what works and what could look neater.',
          'Write down 3 concrete quality improvements for version 2.',
        ],
      },
    ],
    quiz: [
      {
        id: 'smb-q1',
        question: 'Before offering any handmade item at school, what must a student do first?',
        options: [
          'Bring a big box and ask every classmate between periods.',
          'Obtain parent/guardian involvement and school permission following school rules.',
          'Collect classmates\' phone numbers in a notebook.',
        ],
        correctIndex: 1,
        explanation: 'School permission, adult supervision for payments/commitments, and protecting classmates\' privacy are mandatory.',
      },
    ],
  },
  {
    id: 'digital-products',
    title: 'Digital Product Business Academy',
    shortTitle: 'Digital Products',
    tagline: 'Design, validate, license, brand, and price original digital templates & educational resources.',
    difficulty: 'Beginner',
    safetyNotice:
      'Use only original artwork, properly licensed fonts, and content you have rights to distribute. Parent/guardian involvement is required for setting up real marketplace accounts or receiving payments.',
    simulatorHint: 'digital',
    ideas: [
      'E-books & mini-guides',
      'Study planners',
      'Printable worksheets',
      'Canva templates',
      'Presentation templates',
      'Notion templates',
      'Digital journals',
      'Educational resources',
      'Website templates',
    ],
    lessons: [
      {
        id: 'dig-l1',
        title: 'Idea Validation, Creation & Quality Checking',
        duration: '10 min',
        summary:
          'Create digital resources once and refine them carefully—bad formatting or typos destroy reviews fast.',
        keyPoints: [
          'Pick one specific user problem (e.g., "Weekly revision planner for Class 10 board prep").',
          'Test print or duplicate-link flows yourself on both phone and laptop before sharing.',
          'Include a short "How to Use This File" page so beginners never get confused.',
        ],
        example:
          'A clean 6-page PDF revision tracker with clear fonts beats a cluttered 80-page template filled with unnecessary boxes.',
      },
      {
        id: 'dig-l2',
        title: 'Branding, Descriptions, Licensing & Pricing',
        duration: '12 min',
        summary:
          'Protect your originality, respect copyright rules, and price honestly based on clarity and usefulness.',
        keyPoints: [
          'State licensing clearly (e.g., "For personal/educational use; do not resell unchanged files").',
          'Never redistribute paid Canva Pro elements or copyrighted textbook pages.',
          'Factor in marketplace/payment fees using the Digital Product Pricing Calculator.',
        ],
        example:
          'A ₹199 study planner on a platform with a 10% fee leaves ₹179 before taxes or tools—always run the real net math.',
      },
    ],
    missions: [
      {
        id: 'dig-m1',
        title: 'Draft a Complete Digital Product Brief',
        deliverable: 'Saved project inside the Digital Product Creator Workspace',
        steps: [
          'Open the Digital Product Studio tab in Business Opportunities.',
          'Define product type, target learner, problem solved, and 5-section outline.',
          'Add a clear personal-use licensing statement and price check.',
        ],
      },
      {
        id: 'dig-m2',
        title: 'Verify File Quality & Copyright',
        deliverable: 'Completed 5-point licensing & QA checklist',
        steps: [
          'Verify all images, icons, and fonts are original or licensed for commercial use.',
          'Proofread headings, spelling, margins, and mobile readability.',
          'Write an honest 3-sentence product description explaining what IS and IS NOT included.',
        ],
      },
    ],
    quiz: [
      {
        id: 'dig-q1',
        question: 'Can you legally copy pages from a school textbook and sell them as your own PDF?',
        options: [
          'Yes, if you change the cover color.',
          'No—that violates copyright. Create your own original notes and layouts.',
          'Yes, if it is priced under ₹100.',
        ],
        correctIndex: 1,
        explanation: 'Copyright protects original textbooks and graphics; always author original educational resources.',
      },
    ],
  },
  {
    id: 'service-business',
    title: 'Service Business Academy',
    shortTitle: 'Service Businesses',
    tagline: 'Explore 9 practical skill-based service paths beyond Canva Poster Design and Content Writing.',
    difficulty: 'Beginner–Intermediate',
    safetyNotice:
      'Keep client work honest, properly scoped, and age-appropriate. Existing Canva Poster Design and Content Writing skill paths remain fully preserved in your Missions workspace.',
    lessons: [
      {
        id: 'srv-l1',
        title: 'How to Turn a Practical Skill into a Clear Service Offer',
        duration: '8 min',
        summary:
          'Clients understand simple, concrete deliverables ("5-slide pitch deck") better than vague promises ("I do design").',
        keyPoints: [
          'Every offer should state: Deliverable, Timeline, Included Revisions, and What is NOT Included.',
          'Build 2–3 fictional portfolio samples before approaching anyone.',
          'Never promise sales/virality results you cannot directly control.',
        ],
        example:
          'Instead of "I help businesses grow", say "I format a clean 10-slide presentation deck with consistent colors, charts, and speaker notes."',
      },
    ],
    missions: [
      {
        id: 'srv-m1',
        title: 'Pick 1 Service Track & Build Its Sample Deliverable',
        deliverable: 'Portfolio sample matching one of the 9 tracks below',
        steps: [
          'Review all 9 service roadmaps below (Canva & Content Writing remain in your main Missions tab).',
          'Complete the first practice mission for your chosen track.',
          'Save your finished sample inside Prooffolio or your Digital Product Workspace.',
        ],
      },
    ],
    quiz: [
      {
        id: 'srv-q1',
        question: 'What makes a beginner service offer clear and trustworthy?',
        options: [
          'Vague promises of guaranteed huge profits.',
          'Specific deliverables, realistic timeline, and clear revision limits.',
          'Hiding what is included until after payment.',
        ],
        correctIndex: 1,
        explanation: 'Clear scope protects both the learner and the client from misunderstandings.',
      },
    ],
  },
];

export const SERVICE_BUSINESS_TRACKS: ServiceRoadmapTrack[] = [
  {
    id: 'srv-web-dev',
    title: 'Website Development',
    summary: 'Build fast, responsive landing pages and portfolio websites for local organizations and creators.',
    difficulty: 'Beginner–Intermediate',
    tools: ['HTML/CSS/React', 'VS Code / AI Studio', 'GitHub Pages / Render'],
    roadmap: ['HTML & responsive layout basics', 'Design a 1-page portfolio', 'Add clear contact & mobile checks', 'Deploy live & document case study'],
    practiceMissions: ['Build a fictional bakery homepage', 'Audit mobile spacing on 390px screen'],
    portfolioDeliverable: '1 live responsive sample business website with mobile screenshots',
  },
  {
    id: 'srv-nocode-automation',
    title: 'Basic No-Code Automation',
    summary: 'Connect forms, spreadsheets, and reminders so small teams reduce repetitive manual copy-pasting.',
    difficulty: 'Beginner–Intermediate',
    tools: ['Google Forms & Sheets', 'Notion', 'Beginner workflow builders'],
    roadmap: ['Map a repetitive manual workflow', 'Create structured input form + sheet', 'Build safe notification/sorting rule', 'Test failure & edge cases'],
    practiceMissions: ['Automate an inquiry tracker sheet', 'Write a simple 1-page handover guide'],
    portfolioDeliverable: 'Workflow diagram + tested sample form-to-sheet tracker',
  },
  {
    id: 'srv-video-editing',
    title: 'Video Editing',
    summary: 'Edit clean short educational reels, captions, pacing cuts, and YouTube explainers.',
    difficulty: 'Beginner',
    tools: ['CapCut / DaVinci Resolve', 'Subtitles', 'Royalty-free audio'],
    roadmap: ['Clean cuts & jump-cut pacing', 'Readable captions & safe margins', 'Audio leveling & noise cleanup', 'Export vertical 1080p & landscape'],
    practiceMissions: ['Edit a 45-second explainer clip', 'Create a clean title & caption style sheet'],
    portfolioDeliverable: '2 before/after edited clips with royalty-free audio credits',
  },
  {
    id: 'srv-presentation-design',
    title: 'Presentation Design',
    summary: 'Turn dense text notes into crisp, visual slide decks for educators, students, and founders.',
    difficulty: 'Beginner',
    tools: ['Canva', 'PowerPoint / Google Slides', 'Simple charts'],
    roadmap: ['Visual hierarchy on slides', 'Simplify walls of text into scannable bullets', 'Build consistent color & font master slides', 'Add simple data visuals'],
    practiceMissions: ['Redesign 5 cluttered slides', 'Build a 10-slide educational deck'],
    portfolioDeliverable: '10-slide before/after presentation case study PDF',
  },
  {
    id: 'srv-social-content',
    title: 'Social Media Content Creation',
    summary: 'Plan educational carousels, captions, and monthly calendars for small brands and clubs.',
    difficulty: 'Beginner',
    tools: ['Canva', 'Sheets calendar', 'Writing checklist'],
    roadmap: ['Define content pillars (teach, proof, FAQ)', 'Draft a 2-week balanced calendar', 'Design a 5-slide carousel', 'Write clear non-spammy captions'],
    practiceMissions: ['Create a 7-day calendar for a fictional bookstore', 'Design 1 educational carousel'],
    portfolioDeliverable: '2-week sample content calendar + 1 carousel pack',
  },
  {
    id: 'srv-graphic-design',
    title: 'Basic Graphic Design',
    summary: 'Design flyers, event banners, menus, thumbnails, and cohesive brand starter kits.',
    difficulty: 'Beginner',
    tools: ['Canva / Figma', 'Contrast checker', 'PNG/PDF export'],
    roadmap: ['Contrast, alignment & whitespace', 'Font pairing basics (max 2 fonts)', 'Cohesive 3-color palette kit', 'Export print vs digital formats'],
    practiceMissions: ['Design a fictional cafe menu card', 'Build a mini 3-asset brand starter pack'],
    portfolioDeliverable: 'Mini brand kit (palette, font pair, banner, flyer)',
  },
  {
    id: 'srv-edu-resources',
    title: 'Educational Resource Creation',
    summary: 'Structure worksheets, revision notes, flashcards, and visual study guides for learners.',
    difficulty: 'Beginner',
    tools: ['Google Docs / Canva', 'PDF export', 'Original diagrams'],
    roadmap: ['Pick a learning objective', 'Break complex concept into steps', 'Add practice prompts + answer key', 'Check readability & print margins'],
    practiceMissions: ['Create a 2-page science summary sheet', 'Build a 10-question revision quiz PDF'],
    portfolioDeliverable: 'Print-ready original worksheet pack with answer key',
  },
  {
    id: 'srv-ui-ux',
    title: 'UI/UX Design',
    summary: 'Wireframe clean app screens, simplify user flows, and improve mobile usability.',
    difficulty: 'Beginner–Intermediate',
    tools: ['Figma', 'Pen & paper wireframes', 'Accessibility contrast'],
    roadmap: ['User journey sketching', 'Low-fidelity wireframes', 'Component spacing & visual polish', 'Clickable prototype + usability check'],
    practiceMissions: ['Wireframe a library borrowing app flow', 'Redesign 1 confusing signup form'],
    portfolioDeliverable: '3-screen mobile prototype case study showing problem → solution',
  },
  {
    id: 'srv-ai-productivity',
    title: 'AI-Assisted Productivity Services',
    summary: 'Help teams set up ethical prompt templates, note-summary workflows, and research checklists.',
    difficulty: 'Beginner',
    tools: ['Prompt templates', 'Docs/Sheets', 'Fact-checking checklist'],
    roadmap: ['Write clear structured prompts', 'Create human verification rules', 'Build repeatable SOP templates', 'Never share private customer data with AI'],
    practiceMissions: ['Design 5 reusable study/work prompt templates', 'Write a privacy-safe AI usage checklist'],
    portfolioDeliverable: 'Template kit of 5 tested prompt SOPs with accuracy checks',
  },
];
