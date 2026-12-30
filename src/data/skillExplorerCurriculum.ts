import type { ExplorerSkillTrack } from '../types/pratibha.ts';

export type CurriculumDifficulty = 'Foundation' | 'Applied' | 'Capstone';

export interface ExplorerLessonBlueprint {
  id: string;
  title: string;
  difficulty: CurriculumDifficulty;
  durationLabel: string;
  explanation: string;
  assignment: string;
  deliverable: string;
}

export interface ExplorerTrackCurriculum {
  track: ExplorerSkillTrack;
  tagline: string;
  beginnerFit: string;
  tools: string[];
  lessons: ExplorerLessonBlueprint[];
  practiceChallenge: string;
  finalProjectBrief: string;
}

export const SKILL_EXPLORER_CURRICULUM: Record<ExplorerSkillTrack, ExplorerTrackCurriculum> = {
  'Website development': {
    track: 'Website development',
    tagline: 'Build clean, mobile-friendly pages with semantic HTML, CSS Grid, and JavaScript.',
    beginnerFit: 'Ideal if you want to create school sites, local business pages, or personal portfolios.',
    tools: ['HTML5', 'CSS Flexbox & Grid', 'Vanilla JavaScript'],
    lessons: [
      {
        id: 'web-1',
        title: 'Semantic Page Anatomy & Clear Hierarchy',
        difficulty: 'Foundation',
        durationLabel: '35 min',
        explanation:
          'Understand why using <header>, <main>, <section>, and ordered <h1>-<h3> tags makes sites readable for humans, mobile screens, and screen readers.',
        assignment: 'Structure a 1-page study group showcase with a hero section, 3 subject cards, and footer.',
        deliverable: 'Semantic index.html file with zero skipped heading levels.',
      },
      {
        id: 'web-2',
        title: 'Responsive Layouts Without Horizontal Overflow',
        difficulty: 'Applied',
        durationLabel: '45 min',
        explanation:
          'Use CSS Grid auto-fit columns, max-width containers, and rem spacing so cards stack cleanly on a ₹10k smartphone and expand cleanly on laptops.',
        assignment: 'Style the navigation bar and subject grid to pass a 375px mobile preview check.',
        deliverable: 'styles.css with readable contrast and zero horizontal scrollbar.',
      },
      {
        id: 'web-3',
        title: 'DOM Events & Interactive Validation',
        difficulty: 'Capstone',
        durationLabel: '50 min',
        explanation:
          'Attach safe event listeners to buttons and forms so visitors get instant feedback when filtering topics or checking quiz answers.',
        assignment: 'Add a working interactive subject filter or inquiry confirmation state.',
        deliverable: '2-page responsive website ready for your Prooffolio.',
      },
    ],
    practiceChallenge:
      'Write the HTML structure and CSS rules for a local neighbourhood library page with opening hours, book request note, and responsive 2-column cards.',
    finalProjectBrief:
      'Ship a complete 2-page static website (Home + About) for a real school club or community initiative.',
  },
  'Graphic design': {
    track: 'Graphic design',
    tagline: 'Design crisp posters, event flyers, and social cards with strong visual hierarchy.',
    beginnerFit: 'Great on both phones and laptops using Canva, Figma, or Penpot.',
    tools: ['Canva', 'Typography Pairing', 'Grid Alignment'],
    lessons: [
      {
        id: 'gfx-1',
        title: '3-Second Focal Point & Typographic Hierarchy',
        difficulty: 'Foundation',
        durationLabel: '30 min',
        explanation:
          'A viewer looks at headline size, contrast, and whitespace first. Limit posters to 2 font families and establish a 3x size ratio between headline and body.',
        assignment: 'Redesign a cluttered school notice into a clean 3-tier hierarchy layout.',
        deliverable: 'Annotated layout sketch or draft poster.',
      },
      {
        id: 'gfx-2',
        title: 'Accessible Colour Palettes & Safe Margins',
        difficulty: 'Applied',
        durationLabel: '40 min',
        explanation:
          'Use 60-30-10 colour balance and leave generous edge padding so WhatsApp or Instagram crops never slice off your phone number or date.',
        assignment: 'Build a coaching batch or workshop announcement graphic with high-contrast text.',
        deliverable: 'Exported PNG graphic + colour/font notes.',
      },
      {
        id: 'gfx-3',
        title: 'Multi-Format Brand Kit Mini System',
        difficulty: 'Capstone',
        durationLabel: '45 min',
        explanation:
          'Keep consistent logo placement, accent colours, and tone across both a square social post and a vertical WhatsApp status banner.',
        assignment: 'Create a matching 2-piece promotional set for an Indian handmade brand or school fest.',
        deliverable: 'Cohesive square post + vertical flyer pair.',
      },
    ],
    practiceChallenge:
      'Plan and describe the headline, subheadline, colour palette (hex or descriptive), spacing grid, and CTA for a Science Exhibition poster.',
    finalProjectBrief:
      'Deliver a matching 3-asset poster pack for a real local club, tuition teacher, or community drive.',
  },
  'UI/UX design': {
    track: 'UI/UX design',
    tagline: 'Map clear user flows, wireframes, and accessible app screens before writing code.',
    beginnerFit: 'Best if you notice confusing apps and want to design calmer user journeys.',
    tools: ['Pen & Paper Wireframes', 'Figma / Penpot', 'Usability Heuristics'],
    lessons: [
      {
        id: 'ux-1',
        title: 'Task Flows & Paper Wireframing',
        difficulty: 'Foundation',
        durationLabel: '35 min',
        explanation:
          'Before picking colours, map the 4 screens a student taps through to finish one real goal—like borrowing a book or booking a slot.',
        assignment: 'Sketch a 4-screen mobile task flow with clear button labels and back navigation.',
        deliverable: 'Annotated 4-step user flow description.',
      },
      {
        id: 'ux-2',
        title: 'Thumb Zones, Touch Targets & Error States',
        difficulty: 'Applied',
        durationLabel: '40 min',
        explanation:
          'Keep primary buttons at least 44px tall, avoid jargon errors, and show helpful empty/loading states so first-time users never feel stuck.',
        assignment: 'Audit an Indian transit, library, or form flow and rewrite 3 confusing screens.',
        deliverable: 'Usability audit + improved screen copy.',
      },
      {
        id: 'ux-3',
        title: 'Interactive Prototype Spec & Design Rationale',
        difficulty: 'Capstone',
        durationLabel: '50 min',
        explanation:
          'Present your component rules, spacing scale, and why each screen decision reduces mistakes for real users.',
        assignment: 'Compile a mini UX case study for a student attendance or homework planner app.',
        deliverable: 'Complete UX wireframe spec ready for developers.',
      },
    ],
    practiceChallenge:
      'Design a 3-screen mobile flow for students ordering affordable second-hand textbooks, listing every button, field, and error message.',
    finalProjectBrief:
      'Produce a 5-screen low-to-mid-fidelity UI/UX flow with explicit accessibility and mobile touch-target notes.',
  },
  'Video editing': {
    track: 'Video editing',
    tagline: 'Tell tight, engaging 60-second stories with clean cuts, pacing, and captions.',
    beginnerFit: 'Works seamlessly on smartphones (CapCut / VN) or laptops (DaVinci Resolve).',
    tools: ['VN / CapCut / Resolve', 'A-Roll & B-Roll Pacing', 'Clean Subtitles'],
    lessons: [
      {
        id: 'vid-1',
        title: 'The 3-Second Hook & Story Arc',
        difficulty: 'Foundation',
        durationLabel: '30 min',
        explanation:
          'Viewers decide in 3 seconds whether to keep watching. Open with the outcome or key question, deliver 3 crisp beats, and end with one clear takeaway.',
        assignment: 'Script and shot-list a 45-second explainer on a school science or craft tip.',
        deliverable: 'Time-coded 45-second storyboard script.',
      },
      {
        id: 'vid-2',
        title: 'Clean J-Cuts, Audio Levels & Readable Captions',
        difficulty: 'Applied',
        durationLabel: '45 min',
        explanation:
          'Clear voice matters more than flashy transitions. Keep background music 18–22 dB below speech and place high-contrast captions away from app UI edges.',
        assignment: 'Create an edit plan marking A-roll, B-roll cutaways, audio ducking, and caption timestamps.',
        deliverable: 'Cutlist + caption timing plan.',
      },
      {
        id: 'vid-3',
        title: 'Short-Form Educational Series Package',
        difficulty: 'Capstone',
        durationLabel: '50 min',
        explanation:
          'Design a repeatable intro/outro cadence and thumbnail frame so every episode looks consistent without distracting viewers.',
        assignment: 'Produce a complete 60-second educational reel plan with visual & sound cues.',
        deliverable: 'Complete shot-by-shot edit blueprint.',
      },
    ],
    practiceChallenge:
      'Write a timestamped 0:00–0:45 edit sheet (Hook, A-roll, B-roll, Audio level, On-screen text) explaining how to organize exam revision.',
    finalProjectBrief:
      'Plan and assemble a clean 60-second documentary or tutorial mini-video with verified captions and balanced audio.',
  },
  'Content writing': {
    track: 'Content writing',
    tagline: 'Write crisp headlines, persuasive local copy, and readable educational explainers.',
    beginnerFit: 'Requires zero paid software and builds transferable clarity across every career.',
    tools: ['Structured Outlines', 'Plain-Language Editing', 'Headline Hooks'],
    lessons: [
      {
        id: 'cw-1',
        title: 'Reader-First Hooks & Specific Benefits',
        difficulty: 'Foundation',
        durationLabel: '30 min',
        explanation:
          'Replace vague hype like "Best product ever" with concrete who-what-outcome headlines tailored to what the reader actually cares about.',
        assignment: 'Write 5 distinct headlines for an eco-friendly stationery kit.',
        deliverable: '5 ranked headlines with target reader notes.',
      },
      {
        id: 'cw-2',
        title: 'Scannable Structure & Active Voice',
        difficulty: 'Applied',
        durationLabel: '40 min',
        explanation:
          'Short paragraphs, clear subheadings, and active verbs cut reading friction in half—essential for phone readers.',
        assignment: 'Draft a 250-word informative guide for parents choosing after-school coding workshops.',
        deliverable: 'Formatted 250-word article draft.',
      },
      {
        id: 'cw-3',
        title: 'Multi-Channel Copy Pack (Web + WhatsApp + Social)',
        difficulty: 'Capstone',
        durationLabel: '45 min',
        explanation:
          'Adapt one core message cleanly across a website hero, a concise WhatsApp broadcast, and an Instagram caption without losing facts.',
        assignment: 'Create a 3-format launch copy kit for a community reading club.',
        deliverable: 'Complete copy kit ready for client review.',
      },
    ],
    practiceChallenge:
      'Write a clear 150-word landing section + 3 bullet benefits + honest FAQ answer for a local bicycle repair service.',
    finalProjectBrief:
      'Deliver a polished 3-piece copy portfolio sample (Landing Copy, Explainer Post, Email/WhatsApp Update).',
  },
  'Digital marketing': {
    track: 'Digital marketing',
    tagline: 'Reach real audiences ethically with audience research, content calendars, and honest metrics.',
    beginnerFit: 'Helps neighbourhood shops, creators, and school events grow without spam.',
    tools: ['Audience Personas', 'Content Calendars', 'Conversion Funnels'],
    lessons: [
      {
        id: 'dm-1',
        title: 'Customer Pain Points & Channel Selection',
        difficulty: 'Foundation',
        durationLabel: '35 min',
        explanation:
          'Not every business needs every app. A neighbourhood bakery thrives on Google Business Profile & WhatsApp Updates; a teen stationery brand suits Reels.',
        assignment: 'Map 2 realistic customer personas and their top channels for a local business.',
        deliverable: 'Audience & channel brief.',
      },
      {
        id: 'dm-2',
        title: '7-Day Balanced Content Calendar',
        difficulty: 'Applied',
        durationLabel: '45 min',
        explanation:
          'Rotate Educational, Behind-the-Scenes, Proof/Review, and Clear Offer posts instead of posting repeated discounts every day.',
        assignment: 'Build a 7-day campaign plan with hooks, formats, and single-action CTAs.',
        deliverable: '7-day structured campaign table.',
      },
      {
        id: 'dm-3',
        title: 'Honest Funnel Metrics & Iteration Plan',
        difficulty: 'Capstone',
        durationLabel: '45 min',
        explanation:
          'Distinguish vanity likes from real outcomes (clicks, WhatsApp inquiries, sign-ups) and plan small A/B headline tests.',
        assignment: 'Write a 1-page campaign launch & weekly review checklist.',
        deliverable: 'Measurable campaign plan.',
      },
    ],
    practiceChallenge:
      'Draft a 5-day WhatsApp & Instagram awareness campaign for a free weekend Science & Robotics Workshop in your town.',
    finalProjectBrief:
      'Create a complete 2-week ethical marketing plan with buyer persona, 6 post briefs, and real inquiry tracking metrics.',
  },
  'Basic app development': {
    track: 'Basic app development',
    tagline: 'Turn everyday student utilities into structured logic, state models, and interactive web apps.',
    beginnerFit: 'Great next step once you know basic HTML/CSS and want apps that remember inputs.',
    tools: ['State & Arrays', 'localStorage Persistence', 'Component Thinking'],
    lessons: [
      {
        id: 'app-1',
        title: 'Data Models, Inputs & State Updates',
        difficulty: 'Foundation',
        durationLabel: '40 min',
        explanation:
          'Every useful app boils down to structured data (like an array of homework tasks), user actions (add/toggle/delete), and clean screen rendering.',
        assignment: 'Design the JSON data shape and user actions for a daily revision checklist app.',
        deliverable: 'Data schema + state flow outline.',
      },
      {
        id: 'app-2',
        title: 'Validation, Edge Cases & Local Persistence',
        difficulty: 'Applied',
        durationLabel: '45 min',
        explanation:
          'Prevent empty entries, handle JSON parse errors safely, and persist user lists so refreshing the browser keeps progress intact.',
        assignment: 'Write JavaScript helper functions to validate inputs and save/load records safely.',
        deliverable: 'Tested JS logic module plan.',
      },
      {
        id: 'app-3',
        title: 'Mini Utility App Architecture',
        difficulty: 'Capstone',
        durationLabel: '55 min',
        explanation:
          'Combine clean UI states (empty, active, error), keyboard accessibility, and summary counters into a real browser tool.',
        assignment: 'Spec out and implement a working Pomodoro Study Tracker or Expense Splitter.',
        deliverable: 'Interactive utility app specification & code.',
      },
    ],
    practiceChallenge:
      'Describe the data schema, 4 core functions, and empty/error edge cases for a Student Pocket Money & Book Expense Tracker.',
    finalProjectBrief:
      'Build a working single-purpose interactive browser utility (Flashcards, Study Timer, or Habit Tracker) with local persistence.',
  },
  'AI productivity': {
    track: 'AI productivity',
    tagline: 'Use AI responsibly to summarize notes, brainstorm options, and verify facts instead of blind copy-paste.',
    beginnerFit: 'Teaches critical prompting, fact-checking, and study/work workflows.',
    tools: ['Structured Prompting', 'Fact Verification', 'Study Workflows'],
    lessons: [
      {
        id: 'aip-1',
        title: 'Context-Role-Constraints Prompt Pattern',
        difficulty: 'Foundation',
        durationLabel: '30 min',
        explanation:
          'Vague prompts give generic fluff. Specify audience, format, constraints, and ask the model to list assumptions or gaps.',
        assignment: 'Rewrite 3 weak prompts into crisp structured prompts for exam revision.',
        deliverable: 'Before/after prompt library.',
      },
      {
        id: 'aip-2',
        title: 'Verification, Citations & Hallucination Checks',
        difficulty: 'Applied',
        durationLabel: '35 min',
        explanation:
          'AI models can invent dates, quotes, or math steps smoothly. Always cross-check numerical claims and textbooks before submitting.',
        assignment: 'Document a 4-step verification checklist for checking an AI-generated study summary.',
        deliverable: 'Verification rubric + sample audit.',
      },
      {
        id: 'aip-3',
        title: 'Ethical Personal Study & Writing Workflow',
        difficulty: 'Capstone',
        durationLabel: '40 min',
        explanation:
          'Use AI as a critique coach and quiz partner while ensuring final essays, posters, and code reflect your own genuine understanding.',
        assignment: 'Build a reusable weekly revision workflow using practice quizzes and self-review.',
        deliverable: 'Personal AI workflow playbook.',
      },
    ],
    practiceChallenge:
      'Write a 4-part structured prompt that turns a noisy history chapter outline into active-recall quiz questions WITHOUT giving away answers first.',
    finalProjectBrief:
      'Assemble a verified 5-prompt Student Study & Project Review Kit with explicit accuracy checks.',
  },
  Automation: {
    track: 'Automation',
    tagline: 'Connect triggers, forms, spreadsheets, and checklists to eliminate repetitive manual busywork.',
    beginnerFit: 'Ideal for organizing club sign-ups, class reminders, or small business order logs.',
    tools: ['Trigger-Action Flows', 'Spreadsheet Rules', 'Error Handling'],
    lessons: [
      {
        id: 'auto-1',
        title: 'Trigger, Condition & Action Thinking',
        difficulty: 'Foundation',
        durationLabel: '35 min',
        explanation:
          'Every automation follows When X happens -> Check condition Y -> Perform safe action Z. Mapping this prevents broken or spammy loops.',
        assignment: 'Map 3 repetitive school or club tasks into Trigger-Condition-Action diagrams.',
        deliverable: '3 automation workflow blueprints.',
      },
      {
        id: 'auto-2',
        title: 'Clean Data Validation & Duplicate Prevention',
        difficulty: 'Applied',
        durationLabel: '45 min',
        explanation:
          'Before writing to a sheet or sending an alert, normalize emails/phones, deduplicate submissions, and log errors cleanly.',
        assignment: 'Design validation rules for a workshop registration -> spreadsheet -> confirmation flow.',
        deliverable: 'Input validation & error-handling spec.',
      },
      {
        id: 'auto-3',
        title: 'Human-in-the-Loop Safe Workflow',
        difficulty: 'Capstone',
        durationLabel: '50 min',
        explanation:
          'Never auto-send unreviewed messages to large groups. Keep an approval checkpoint for sensitive notifications or financial logs.',
        assignment: 'Design an end-to-end event organizer automation with human approval checkpoints.',
        deliverable: 'Production-safe workflow architecture.',
      },
    ],
    practiceChallenge:
      'Design a safe Trigger-Condition-Action automation for collecting school Coding Club sign-ups, preventing duplicates, and queuing weekly reminders.',
    finalProjectBrief:
      'Document a complete 4-step workflow specification with sample inputs, edge-case handling, and human approval guardrails.',
  },
};
