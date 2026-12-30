import type {
  MasterclassDayLesson,
  PromptMyWebsiteTemplate,
} from '../../src/types/pratibha.ts';
import { PRO_MONTHLY_PRICE_INR } from '../../src/lib/subscriptionRules.ts';

/**
 * STRICTLY PUBLIC METADATA ONLY.
 * Never place protected lessons, quizzes, prompts, or mentor instructions here.
 */
export const PUBLIC_MASTERCLASS_OVERVIEW = {
  courseTitle: '15-Day AI Website Building to Client Project Masterclass',
  tagline: 'Zero-to-Live Practical Course · Build, Test, Deploy on GitHub & Render, and Deliver Real Projects',
  summary:
    'A complete beginner-friendly 15-day practical journey explaining every click—from planning prompts with ChatGPT and building in Google AI Studio Build Mode to publishing code on GitHub, deploying live on Render, running client discovery, and preparing honest Prooffolio case studies.',
  durationDays: 15,
  monthlyPriceInr: PRO_MONTHLY_PRICE_INR,
  outcomes: [
    'Build interactive multi-page websites using ChatGPT planning prompts + Google AI Studio Build Mode',
    'Test buttons, mobile layouts, forms, and runtime errors systematically before launch',
    'Publish repositories safely to GitHub (protecting API keys & passwords) and deploy live with Render',
    'Run honest client discovery, present AI-assisted prototypes clearly, manage revisions & agreements, and document real work in Prooffolio',
  ],
};

export interface ServerQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ServerMasterclassDay extends Omit<MasterclassDayLesson, 'quiz'> {
  quiz: ServerQuizQuestion[];
}

export const MASTERCLASS_DAYS_SERVER: ServerMasterclassDay[] = [
  {
    dayNumber: 1,
    phase: 'Foundations',
    title: 'Understanding AI Website Development',
    subtitle: 'How websites work and how ChatGPT, Google AI Studio, GitHub, and Render connect.',
    estimatedMinutes: 35,
    summary:
      'Learn what a website actually is, the difference between frontend and backend, what domain and hosting mean, and how four free tools work together from idea to live link.',
    whatYouNeed: ['Notebook or PRATIBHA notes', 'Desktop or phone browser'],
    diagramSteps: [
      {
        stage: '1. ChatGPT (Planning)',
        role: 'Architect',
        detail: 'Turns your plain-English website idea into a structured Google AI Studio building prompt.',
      },
      {
        stage: '2. Google AI Studio Build Mode',
        role: 'Builder',
        detail: 'Generates live HTML, CSS, JavaScript/React files and lets you preview & test immediately.',
      },
      {
        stage: '3. GitHub',
        role: 'Code Vault & Version History',
        detail: 'Stores all project files safely online with version snapshots (never secrets or passwords).',
      },
      {
        stage: '4. Render',
        role: 'Live Hosting Server',
        detail: 'Reads your GitHub repository and publishes a real shareable https:// website link.',
      },
    ],
    steps: [
      {
        id: 'd1-s1',
        stepNumber: 1,
        toolName: 'Concept Map',
        actionTitle: 'Understand Frontend vs Backend & Hosting',
        exactClicks: 'Review the 4-stage diagram above and match each tool to its single clear job.',
        expectedResult:
          'Frontend = pages, buttons, and layout visitors see in the browser. Backend = server logic, database storage, and secret API keys. Hosting = the computer keeping your site online; Domain = its custom web address.',
      },
      {
        id: 'd1-s2',
        stepNumber: 2,
        toolName: 'AI Roles',
        actionTitle: 'Separate Planning AI from Building AI',
        exactClicks: 'Compare ChatGPT (planning & explaining errors) vs Google AI Studio Build Mode (creating & editing files).',
        expectedResult:
          'You understand why jumping straight into vague one-line prompts produces weak results compared to structured planning first.',
      },
      {
        id: 'd1-s3',
        stepNumber: 3,
        toolName: 'Code & Launch',
        actionTitle: 'Trace GitHub -> Render Publishing Flow',
        exactClicks: 'Trace how pushing changes to GitHub triggers Render to rebuild and update your live website.',
        expectedResult:
          'You know why GitHub acts as your safe backup and why Render needs clean build commands to host online.',
      },
    ],
    securityWarnings: [
      'AI-generated websites are starting drafts—every button, form, and mobile screen still needs your own manual testing.',
    ],
    practicalTask: {
      title: 'Pick Your Practice Website Concept',
      instructions:
        'Decide on one simple real-world website you will build across Days 1–11 (for example: a local library guide, tutoring batch schedule, home bakery menu, or personal showcase).',
      deliverableHint: 'Keep the scope to 2–3 clear pages so you can finish and test every detail.',
    },
    quiz: [
      {
        id: 'd1-q1',
        question: 'Which part of a website handles buttons, colors, and layout directly inside the visitor browser?',
        options: ['Frontend', 'Database engine', 'Registrar DNS', 'Server secret vault'],
        correctIndex: 0,
        explanation: 'The frontend renders the visual pages, text, buttons, and styles that visitors interact with.',
      },
      {
        id: 'd1-q2',
        question: 'Which platform stores your project code versions safely so Render can deploy it?',
        options: ['ChatGPT', 'GitHub', 'WhatsApp', 'Local browser cache'],
        correctIndex: 1,
        explanation: 'GitHub stores your versioned code repository, which Render connects to for deployment.',
      },
      {
        id: 'd1-q3',
        question: 'Where should secret API keys and database passwords NEVER live?',
        options: ['Server environment variables', 'Private hosting dashboard', 'Public frontend code or public chats', 'Encrypted server store'],
        correctIndex: 2,
        explanation: 'Frontend files and public repos are visible to anyone—secrets belong strictly on the server.',
      },
    ],
  },
  {
    dayNumber: 2,
    phase: 'Foundations',
    title: 'Set Up Your Development Tools',
    subtitle: 'Open Google AI Studio Build Mode, open ChatGPT in a second tab, and learn version discipline.',
    estimatedMinutes: 40,
    summary:
      'Set up Google AI Studio and ChatGPT side by side without exposing sensitive credentials, start your first clean project workspace, and learn how to save versions before big edits.',
    whatYouNeed: ['Google Account', 'ChatGPT Account', 'Modern browser (Chrome, Edge, or Safari)'],
    steps: [
      {
        id: 'd2-s1',
        stepNumber: 1,
        toolName: 'Google AI Studio',
        actionTitle: 'Open Google AI Studio & Sign In',
        exactClicks: 'Open a new browser tab, go to https://aistudio.google.com, click "Sign in", and sign in with your Google account.',
        expectedResult: 'You land on the Google AI Studio home screen with your profile icon visible at the top right.',
      },
      {
        id: 'd2-s2',
        stepNumber: 2,
        toolName: 'Google AI Studio',
        actionTitle: 'Open Build Mode & Tour the Workspace',
        exactClicks: 'Click "Build" (or "Build apps") in the left sidebar, then click "Create new app" / "Start building" to open a clean Build Mode project.',
        expectedResult: 'You see the prompt input area, the code/file viewer, and the live app preview pane side by side.',
      },
      {
        id: 'd2-s3',
        stepNumber: 3,
        toolName: 'ChatGPT',
        actionTitle: 'Open ChatGPT in a Second Tab & Practice Prompt Handoff',
        exactClicks: 'Open https://chatgpt.com in tab #2. Keep AI Studio in tab #1 and ChatGPT in tab #2 so you can copy planned prompts cleanly between them.',
        expectedResult: 'Both tools are ready: ChatGPT acts as planner/debugger, AI Studio Build Mode applies edits to real code files.',
      },
      {
        id: 'd2-s4',
        stepNumber: 4,
        toolName: 'Version Discipline',
        actionTitle: 'Save Checkpoints Before Big Edits',
        exactClicks: 'Locate the Version History / Checkpoint or Download/GitHub export option in your workspace and note how to snapshot working states.',
        expectedResult: 'If a future AI edit breaks something, you can restore your last working version in seconds.',
      },
    ],
    securityWarnings: [
      'CRITICAL SECURITY RULE: NEVER paste passwords, bank/UPI details, Razorpay secrets, or Gemini/private API keys into ChatGPT or public prompts.',
    ],
    practicalTask: {
      title: 'Verify Both Workspace Tabs Ready',
      instructions:
        'Open Google AI Studio Build Mode in Tab 1, ChatGPT in Tab 2, and create a blank starter project named after your concept.',
      deliverableHint: 'Confirm you can switch smoothly between both tabs and see the Preview pane.',
    },
    quiz: [
      {
        id: 'd2-q1',
        question: 'Which mode in Google AI Studio builds multi-file interactive websites with a live preview?',
        options: ['Build Mode', 'Billing Ledger', 'Spreadsheet Export', 'Audio Only'],
        correctIndex: 0,
        explanation: 'Build Mode generates project files and gives an interactive preview alongside code.',
      },
      {
        id: 'd2-q2',
        question: 'What should you NEVER paste into ChatGPT prompts when asking for help?',
        options: ['Page titles', 'Real passwords, UPI pins, or secret API keys', 'Color palette ideas', 'Layout feedback'],
        correctIndex: 1,
        explanation: 'Never share private passwords or API keys with external chat tools or prompts.',
      },
      {
        id: 'd2-q3',
        question: 'Why should you save a working project version before asking AI for large changes?',
        options: ['To delete older pages', 'So you can safely roll back if an edit breaks working features', 'To disable mobile styles', 'To skip testing'],
        correctIndex: 1,
        explanation: 'Checkpoints let you recover immediately if a new prompt introduces bugs.',
      },
    ],
  },
  {
    dayNumber: 3,
    phase: 'Foundations',
    title: 'Use ChatGPT as Your Website Planning Assistant',
    subtitle: 'Turn raw ideas into structured Google AI Studio prompts using the DASH example & AI Prompt Generator.',
    estimatedMinutes: 45,
    summary:
      'Discover how asking ChatGPT to design your pages, sections, navigation, features, and visual direction creates a crystal-clear build prompt that Google AI Studio executes cleanly.',
    whatYouNeed: ['ChatGPT tab', 'Your Day 1 website concept', 'PRATIBHA AI Prompt Generator below'],
    examplePromptBlock: {
      label: 'Example Planning Prompt (DASH)',
      promptText:
        'Hey ChatGPT, I want to build a premium website called DASH. It should be a modern, interactive website with a unique identity. Help me create a complete Google AI Studio prompt including the homepage, dashboard, features, navigation, visual style, typography, color palette, mobile responsiveness, interactive states, and clean beginner-friendly file structure.',
    },
    steps: [
      {
        id: 'd3-s1',
        stepNumber: 1,
        toolName: 'PRATIBHA Prompt Generator',
        actionTitle: 'Define Core Site Specs',
        exactClicks: 'Fill in Website Name, Purpose, Target Audience, Required Features, Preferred Design Style, and Special Requirements in the tool below.',
        expectedResult: 'Structured requirements ready for prompt generation.',
      },
      {
        id: 'd3-s2',
        stepNumber: 2,
        toolName: 'ChatGPT',
        actionTitle: 'Paste the Planning Request & Review Output',
        exactClicks: 'Copy the generated planning prompt (or customize the DASH example above), open ChatGPT, paste into the message box, and click Send.',
        expectedResult: 'ChatGPT outputs a full structured prompt listing sections, pages, colors, and interactive features.',
      },
      {
        id: 'd3-s3',
        stepNumber: 3,
        toolName: 'Self-Check',
        actionTitle: 'Trim Over-Complicated Scope Before Building',
        exactClicks: 'Read ChatGPT’s prompt carefully and remove any fake claims, unnecessary login walls, or features you do not need yet.',
        expectedResult: 'A realistic, focused prompt ready for Google AI Studio Build Mode on Day 4.',
      },
    ],
    securityWarnings: [
      'Keep your planning prompt realistic—avoid promising payments, live user tracking, or external APIs unless you genuinely build and configure them.',
    ],
    practicalTask: {
      title: 'Generate & Save Your Full Build Prompt',
      instructions:
        'Run the AI Prompt Generator below for your website idea, save the prompt in your notes, and refine the audience and pages list.',
      deliverableHint: 'Make sure the prompt names exact navigation links and real content sections.',
    },
    interactiveToolId: 'day3_prompt_gen',
    quiz: [
      {
        id: 'd3-q1',
        question: 'Which details make a Google AI Studio website prompt dramatically better?',
        options: [
          'Only saying "Make a cool site"',
          'Website name, purpose, target audience, required pages/features, and visual style',
          'Pasting random passwords',
          'Omitting navigation requirements',
        ],
        correctIndex: 1,
        explanation: 'Clear audience, pages, features, and visual direction prevent generic layouts.',
      },
      {
        id: 'd3-q2',
        question: 'In the DASH example, why did we specify mobile responsiveness and interactive states upfront?',
        options: [
          'So the first generated build already adapts cleanly to phones and user clicks',
          'To block desktop browsers',
          'To hide buttons',
          'To avoid testing',
        ],
        correctIndex: 0,
        explanation: 'Planning responsive layout and feedback states early avoids messy rewrites later.',
      },
      {
        id: 'd3-q3',
        question: 'What should you do if ChatGPT suggests features you cannot verify or configure yet?',
        options: [
          'Leave fake placeholder claims on the site',
          'Remove unbuilt features from the prompt so the site stays honest and functional',
          'Upload fake payment confirmations',
          'Hide the footer',
        ],
        correctIndex: 1,
        explanation: 'Real, working core pages beat broken placeholder promises.',
      },
    ],
  },
  {
    dayNumber: 4,
    phase: 'Build & Refine',
    title: 'Generate Your First Website Using Google AI Studio',
    subtitle: 'Paste your planned prompt into Build Mode, run it, and inspect every screen carefully.',
    estimatedMinutes: 45,
    summary:
      'Execute your complete Day 3 prompt inside Google AI Studio Build Mode, wait for files to compile, preview desktop and mobile frames, and log anything broken for Day 5 fixes.',
    whatYouNeed: ['Your saved Day 3 prompt', 'Google AI Studio Build Mode open'],
    steps: [
      {
        id: 'd4-s1',
        stepNumber: 1,
        toolName: 'Google AI Studio',
        actionTitle: 'Open Your Build Mode Project Prompt Box',
        exactClicks: 'Switch to your Google AI Studio Build Mode tab and click inside the bottom/side prompt input box.',
        expectedResult: 'Cursor blinks inside the AI Studio prompt field.',
      },
      {
        id: 'd4-s2',
        stepNumber: 2,
        toolName: 'Google AI Studio',
        actionTitle: 'Paste Planned Prompt & Click Run / Send',
        exactClicks: 'Paste your Day 3 structured prompt (Ctrl+V / Cmd+V), review for accuracy, and click the Send / Run arrow button.',
        expectedResult: 'AI Studio generates HTML/CSS/React/TypeScript files and starts rendering the live preview.',
      },
      {
        id: 'd4-s3',
        stepNumber: 3,
        toolName: 'Google AI Studio Preview',
        actionTitle: 'Click Every Navigation Link & Button',
        exactClicks: 'Wait until compilation finishes cleanly, then click every menu link, button, tab, and form inside the live preview pane.',
        expectedResult: 'You verify which flows actually work and write down any missing pages, clipped text, or console errors.',
      },
      {
        id: 'd4-s4',
        stepNumber: 4,
        toolName: 'Version Checkpoint',
        actionTitle: 'Save Version 1 ("Initial Working Build")',
        exactClicks: 'Save or export a snapshot right after the first clean render.',
        expectedResult: 'Baseline v1 saved safely before polishing on Day 5.',
      },
    ],
    securityWarnings: [
      'Honest Engineering Reminder: AI-generated code often contains subtle bugs, dead buttons, or responsive overflow. Never assume the first build is finished without testing.',
    ],
    practicalTask: {
      title: 'Compile Build v1 & Log 3 Observations',
      instructions:
        'Generate your first version in AI Studio Build Mode and note 2 things that look good plus at least 1 real flaw to improve tomorrow.',
      deliverableHint: 'Keep your Day 4 observation list specific (e.g., "Submit button shows no message" or "Card text overlaps on narrow screen").',
    },
    quiz: [
      {
        id: 'd4-q1',
        question: 'Right after Google AI Studio finishes generating Version 1, what is your immediate next job?',
        options: [
          'Publish immediately without clicking anything',
          'Test every link, button, and screen size inside Preview and write down real bugs',
          'Delete styles.css',
          'Skip Version saving',
        ],
        correctIndex: 1,
        explanation: 'First builds frequently have subtle layout or interaction gaps that must be tested directly.',
      },
      {
        id: 'd4-q2',
        question: 'Why should you avoid blindly trusting AI-generated code output?',
        options: [
          'AI can generate plausible-looking buttons that are unconnected or contain runtime errors',
          'AI never outputs HTML',
          'Browsers refuse AI CSS',
          'GitHub bans AI websites',
        ],
        correctIndex: 0,
        explanation: 'Only clicking and testing confirms whether handlers, routes, and layouts actually function.',
      },
      {
        id: 'd4-q3',
        question: 'What is a smart label for your first saved snapshot?',
        options: ['final_final_v99', 'v1-initial-generated-build', 'unknown', 'delete-later'],
        correctIndex: 1,
        explanation: 'Descriptive version labels help you locate clean milestones quickly.',
      },
    ],
  },
  {
    dayNumber: 5,
    phase: 'Build & Refine',
    title: 'Improve the Website Using ChatGPT',
    subtitle: 'Master the ChatGPT -> AI Studio iteration loop without breaking working code.',
    estimatedMinutes: 40,
    summary:
      'Use ChatGPT to critique what you observed in Version 1 and write targeted upgrade instructions so Google AI Studio improves one focused layer at a time.',
    whatYouNeed: ['Your Version 1 notes', 'ChatGPT tab', 'Google AI Studio Build Mode tab'],
    examplePromptBlock: {
      label: 'Example Improvement Prompt (DASH)',
      promptText:
        'Hey ChatGPT, here is what I see in my DASH website right now: [describe layout, text, or button issues]. Write a focused Google AI Studio update prompt to fix ONLY these spacing, contrast, and button-feedback issues without redesigning the working homepage or removing existing sections.',
    },
    steps: [
      {
        id: 'd5-s1',
        stepNumber: 1,
        toolName: 'ChatGPT',
        actionTitle: 'Describe 1 Focused Problem Area',
        exactClicks: 'Open ChatGPT, paste your specific Version 1 observations (not "fix everything"), and ask for a targeted AI Studio refinement prompt.',
        expectedResult: 'ChatGPT produces a focused, scoped update instruction.',
      },
      {
        id: 'd5-s2',
        stepNumber: 2,
        toolName: 'Google AI Studio',
        actionTitle: 'Apply One Meaningful Change Set at a Time',
        exactClicks: 'Copy ChatGPT’s refinement prompt -> paste into Google AI Studio Build Mode -> click Run -> re-test the modified section immediately.',
        expectedResult: 'Specific issues improve cleanly without accidentally wiping earlier pages.',
      },
      {
        id: 'd5-s3',
        stepNumber: 3,
        toolName: 'Google AI Studio',
        actionTitle: 'Confirm Zero Regression & Save v2',
        exactClicks: 'Re-click your earlier homepage links to confirm nothing broke, then save v2.',
        expectedResult: 'Verified v2 build with measurable visual and flow improvements.',
      },
    ],
    securityWarnings: [
      'Avoid asking for 10 huge changes in a single prompt—large unfocused rewrites often break working parts.',
    ],
    practicalTask: {
      title: 'Run 2 Clean Iteration Cycles',
      instructions:
        'Improve one content/layout area in Cycle 1 and one interactive button/navigation behavior in Cycle 2.',
      deliverableHint: 'Verify both cycles in Preview before moving to Day 6.',
    },
    quiz: [
      {
        id: 'd5-q1',
        question: 'Why is applying one focused change set at a time safer than requesting ten unrelated changes at once?',
        options: [
          'It makes debugging straightforward and prevents accidental regressions across working pages',
          'It stops CSS from loading',
          'It forces public repo creation',
          'It hides console errors',
        ],
        correctIndex: 0,
        explanation: 'Small, scoped iterations let you verify each improvement cleanly.',
      },
      {
        id: 'd5-q2',
        question: 'What should every refinement prompt explicitly tell Google AI Studio to preserve?',
        options: [
          'Existing working routes, branding, and functional sections',
          'Broken links',
          'Lorem ipsum placeholders',
          'Debug passwords',
        ],
        correctIndex: 0,
        explanation: 'Telling the builder what to preserve keeps prior progress intact.',
      },
      {
        id: 'd5-q3',
        question: 'When should you re-check your existing homepage buttons after an edit?',
        options: [
          'Only next month',
          'Right after every refinement cycle',
          'Never',
          'Only before paying for a domain',
        ],
        correctIndex: 1,
        explanation: 'Immediate smoke testing catches regressions while the change is fresh.',
      },
    ],
  },
  {
    dayNumber: 6,
    phase: 'Build & Refine',
    title: 'Make the Website Look & Feel Professional',
    subtitle: 'Master typography, contrast, responsive polish, animations, accessibility & AI Design Reviewer.',
    estimatedMinutes: 50,
    summary:
      'Upgrade spacing, typography hierarchy, color contrast, mobile navigation, button states, subtle animations, loading/error feedback, and consistent brand identity—then run the AI Design Reviewer.',
    whatYouNeed: ['Your v2 website notes/HTML/CSS', 'PRATIBHA AI Design Reviewer below'],
    steps: [
      {
        id: 'd6-s1',
        stepNumber: 1,
        toolName: 'Visual Polish Checklist',
        actionTitle: 'Inspect Typography, Contrast & Alignment',
        exactClicks: 'Check all 10 pillars: layout grid, heading hierarchy, color contrast, navbar clarity, mobile stacking, button hover/focus states, gentle motion, keyboard focus accessibility, loading/error states, and brand consistency.',
        expectedResult: 'Concrete list of visual weak spots (e.g., low contrast caption text or cramped card padding).',
      },
      {
        id: 'd6-s2',
        stepNumber: 2,
        toolName: 'PRATIBHA AI Design Reviewer',
        actionTitle: 'Run Real AI Critique on Your Layout & Copy',
        exactClicks: 'Paste your homepage HTML/CSS or detailed description into the AI Design Reviewer below and click "Run AI Design Review".',
        expectedResult: 'Honest structured review across typography, spacing, responsiveness, accessibility, and concrete CSS improvements.',
      },
      {
        id: 'd6-s3',
        stepNumber: 3,
        toolName: 'Google AI Studio',
        actionTitle: 'Apply Highest-Impact Design Fixes',
        exactClicks: 'Send the AI Design Reviewer’s top 2–3 recommendations to Google AI Studio Build Mode and verify the result.',
        expectedResult: 'Website looks cohesive, readable, and calm on both phone and laptop screens.',
      },
    ],
    securityWarnings: [
      'Avoid flashy blinking animations or low-contrast neon text over busy photos—clarity and readability make websites look trustworthy.',
    ],
    practicalTask: {
      title: 'Complete an AI Design Review & Apply 2 Upgrades',
      instructions:
        'Submit your site description or HTML/CSS to the AI Design Reviewer below and apply at least 2 improvements.',
      deliverableHint: 'Verify button labels are clear and readable in dark/light contrast.',
    },
    interactiveToolId: 'day6_design_review',
    quiz: [
      {
        id: 'd6-q1',
        question: 'Which design flaw hurts visitor trust fastest on beginner websites?',
        options: [
          'Clear 16px body text',
          'Low contrast text, inconsistent fonts, cramped spacing, and broken mobile menus',
          'Consistent brand palette',
          'Visible loading states',
        ],
        correctIndex: 1,
        explanation: 'Readable contrast, consistent typography, and clean alignment signal professionalism immediately.',
      },
      {
        id: 'd6-q2',
        question: 'Why must buttons have visible loading, success, and error states?',
        options: [
          'Visitors always know whether an action worked or failed instead of clicking repeatedly in confusion',
          'To slow down page loads',
          'To hide server errors',
          'Only for desktop users',
        ],
        correctIndex: 0,
        explanation: 'Clear UI states prevent confusion and duplicate submissions.',
      },
      {
        id: 'd6-q3',
        question: 'What does accessibility polish include?',
        options: [
          'Keyboard focus states, descriptive labels, readable font sizes, and alt text',
          'Removing all labels',
          'Tiny 9px gray text',
          'Auto-playing loud audio',
        ],
        correctIndex: 0,
        explanation: 'Accessible labels, focus rings, and readable contrast help every visitor navigate cleanly.',
      },
    ],
  },
  {
    dayNumber: 7,
    phase: 'Build & Refine',
    title: 'Add Real Functionality (Frontend & Backend Clarity)',
    subtitle: 'Implement working navigation, contact/inquiry forms, search filters, validation, and backend APIs.',
    estimatedMinutes: 50,
    summary:
      'Turn static sections into genuinely functional user flows: multi-page navigation, interactive search/filters, form input validation, safe backend API calls, database awareness, and clear error handling.',
    whatYouNeed: ['Google AI Studio Build Mode', 'Clear list of 2 interactive features your users need'],
    steps: [
      {
        id: 'd7-s1',
        stepNumber: 1,
        toolName: 'Architecture Decision',
        actionTitle: 'Separate Client-Side Logic from Server-Side Logic',
        exactClicks: 'Decide which features run in browser JS (tabs, filters, search, client form validation) vs backend Express/DB routes (storing accounts, saving form records, secret API keys).',
        expectedResult: 'Clear mental model preventing you from putting database secrets or fake "saved!" alerts in frontend code.',
      },
      {
        id: 'd7-s2',
        stepNumber: 2,
        toolName: 'Google AI Studio',
        actionTitle: 'Implement Working Search/Filter & Validated Contact Form',
        exactClicks: 'Ask Build Mode to wire real input validation (required email format, empty checks, clear inline errors) plus interactive filtering or category tabs.',
        expectedResult: 'Submitting empty forms displays helpful validation errors; valid submissions show honest confirmation.',
      },
      {
        id: 'd7-s3',
        stepNumber: 3,
        toolName: 'Honesty Check',
        actionTitle: 'Verify Backend Persistence When Forms Claim to Save',
        exactClicks: 'Check whether your form genuinely posts to a backend API/database or clearly states local demo/mailto behavior.',
        expectedResult: 'No fake "Message Sent!" alerts if nothing was actually transmitted or stored.',
      },
    ],
    securityWarnings: [
      'Never pretend a button saved data to a database if there is only a frontend state alert. Always validate inputs on both client AND server when using backend endpoints.',
    ],
    practicalTask: {
      title: 'Wire 2 Real Interactive User Flows',
      instructions:
        'Add working search/filter or category switching plus a properly validated contact/request form to your project.',
      deliverableHint: 'Test invalid inputs (blank email, 2-letter message) to verify validation triggers cleanly.',
    },
    quiz: [
      {
        id: 'd7-q1',
        question: 'Which task MUST happen on the backend server rather than purely in frontend JavaScript?',
        options: [
          'Toggling a dark/light CSS class',
          'Verifying user logins, writing shared database records, and protecting secret API keys',
          'Filtering an already-loaded product list',
          'Highlighting the active navigation link',
        ],
        correctIndex: 1,
        explanation: 'Authentication, database security, and private API keys require server enforcement.',
      },
      {
        id: 'd7-q2',
        question: 'What happens if you add client-side form validation without server-side validation on an API route?',
        options: [
          'Requests sent directly to the API can bypass browser checks and corrupt data',
          'CSS stops working',
          'GitHub deletes the repo',
          'Render upgrades your plan automatically',
        ],
        correctIndex: 0,
        explanation: 'Server routes must validate all payloads independently of browser form checks.',
      },
      {
        id: 'd7-q3',
        question: 'If a contact form does not yet have a connected email/backend service, what is the honest UX?',
        options: [
          'Fake a "Delivered to team!" toast',
          'Provide a clear status/mailto action or wire a real Express backend route',
          'Disable the entire page',
          'Charge the user first',
        ],
        correctIndex: 1,
        explanation: 'Honest UX accurately reflects what actually happened.',
      },
    ],
  },
  {
    dayNumber: 8,
    phase: 'Testing & Publishing',
    title: 'Testing and Debugging Systematically',
    subtitle: 'Check every button, page, link, mobile screen, browser DevTools console, and ChatGPT error loop.',
    estimatedMinutes: 45,
    summary:
      'Replace guesswork with a repeatable testing routine: click every control, check responsive widths at 390px, open browser Console/Network tabs to read exact errors, explain them with ChatGPT, and apply targeted fixes.',
    whatYouNeed: ['Your website preview', 'Browser DevTools (F12 / Inspect)', 'Interactive Testing Checklist below'],
    steps: [
      {
        id: 'd8-s1',
        stepNumber: 1,
        toolName: 'Browser DevTools',
        actionTitle: 'Open Console & Device Toolbar',
        exactClicks: 'Right-click inside preview -> click "Inspect" -> click "Console" tab to view red errors, and click the Phone/Tablet toggle icon to test at 390px width.',
        expectedResult: 'You can see hidden runtime errors and horizontal overflow issues on mobile.',
      },
      {
        id: 'd8-s2',
        stepNumber: 2,
        toolName: 'PRATIBHA Testing Checklist',
        actionTitle: 'Run All 6 Core QA Checks',
        exactClicks: 'Work through buttons, multi-page flows, links, mobile layout, forms, and zero-console-errors in the interactive checklist below.',
        expectedResult: 'Tracked verification saved to your cloud progress.',
      },
      {
        id: 'd8-s3',
        stepNumber: 3,
        toolName: 'ChatGPT + AI Studio',
        actionTitle: 'Translate Cryptic Errors Into Targeted Fixes',
        exactClicks: 'Copy any red Console error line -> paste into ChatGPT ("Explain this error in plain English and write a targeted Google AI Studio fix prompt") -> paste fix into AI Studio -> re-test.',
        expectedResult: 'Console errors eliminated and broken flows repaired cleanly.',
      },
    ],
    securityWarnings: [
      'Always copy error messages carefully without including private user emails, cookies, or secret tokens when pasting into ChatGPT.',
    ],
    practicalTask: {
      title: 'Complete the 6-Point Website Testing Checklist',
      instructions:
        'Test every item in the interactive Website Testing Checklist below on your real project and fix any failing item before checking it off.',
      deliverableHint: 'Do not check off "Console errors cleared" while red runtime errors still appear.',
    },
    interactiveToolId: 'day8_testing_checklist',
    quiz: [
      {
        id: 'd8-q1',
        question: 'Where do JavaScript runtime crashes and failed network requests appear inside your browser?',
        options: [
          'Bookmarks bar',
          'Browser DevTools Console & Network tabs',
          'Printer settings',
          'Desktop wallpaper',
        ],
        correctIndex: 1,
        explanation: 'DevTools Console and Network tabs show exact error lines and HTTP failure codes.',
      },
      {
        id: 'd8-q2',
        question: 'Which screen width should you always inspect for mobile layout testing?',
        options: ['375px–390px phone width', '4000px TV only', '120px width', 'Only fullscreen'],
        correctIndex: 0,
        explanation: '375px–390px matches common smartphones and catches overflow/clipping quickly.',
      },
      {
        id: 'd8-q3',
        question: 'When pasting an error into ChatGPT to debug, what should you strip out first?',
        options: [
          'Line numbers',
          'API keys, auth cookies, or personal user data if present',
          'The error message',
          'Component name',
        ],
        correctIndex: 1,
        explanation: 'Keep secrets and personal data out of third-party prompts.',
      },
    ],
  },
  {
    dayNumber: 9,
    phase: 'Testing & Publishing',
    title: 'Finalise Your Website Before Publishing',
    subtitle: 'Clean placeholders, verify privacy/security, confirm backups, and run AI Final Website Reviewer.',
    estimatedMinutes: 40,
    summary:
      'Perform a pre-launch sweep: remove leftover placeholder copy, verify privacy & security hygiene, inspect mobile readiness, save a clean backup snapshot, and let the AI Final Website Reviewer separate tested features from untested gaps.',
    whatYouNeed: ['Your tested project files/summary', 'PRATIBHA AI Final Website Reviewer below'],
    steps: [
      {
        id: 'd9-s1',
        stepNumber: 1,
        toolName: 'Content & Placeholder Audit',
        actionTitle: 'Remove Every Lorem Ipsum, Dummy Phone, or Fake Testimonial',
        exactClicks: 'Read every heading, card, footer copyright, and email link in your app to confirm all copy is real and accurate.',
        expectedResult: 'Zero leftover template text or fabricated metrics.',
      },
      {
        id: 'd9-s2',
        stepNumber: 2,
        toolName: 'PRATIBHA AI Final Reviewer',
        actionTitle: 'Run Honest Readiness & Tested vs Untested Audit',
        exactClicks: 'Enter your built pages, what you personally tested, and your HTML/code summary in the AI Final Website Reviewer below.',
        expectedResult: 'Reviewer clearly separates verified working features from incomplete or untested areas.',
      },
      {
        id: 'd9-s3',
        stepNumber: 3,
        toolName: 'Backup Export',
        actionTitle: 'Download or Save Pre-GitHub Backup',
        exactClicks: 'Export/download your project ZIP or confirm latest version checkpoint is saved.',
        expectedResult: 'Clean launch-ready codebase ready for GitHub on Day 10.',
      },
    ],
    securityWarnings: [
      'Pre-Publish Privacy Check: Make sure no personal home address, personal phone number, `.env` file, or API key is sitting inside your website files.',
    ],
    practicalTask: {
      title: 'Pass the AI Final Website Readiness Review',
      instructions:
        'Submit your real project summary and tested features to the AI Final Website Reviewer below and fix any flagged incomplete items.',
      deliverableHint: 'Be honest about any features you have not tested yet so the reviewer gives accurate guidance.',
    },
    interactiveToolId: 'day9_final_review',
    quiz: [
      {
        id: 'd9-q1',
        question: 'Why does the AI Final Website Reviewer explicitly separate Tested features from Untested features?',
        options: [
          'Honest distinction prevents shipping broken flows or claiming reliability you have not verified',
          'To hide bugs from clients',
          'To make descriptions longer',
          'To skip mobile checks',
        ],
        correctIndex: 0,
        explanation: 'Clear separation builds engineering integrity and catches unverified risk.',
      },
      {
        id: 'd9-q2',
        question: 'Which item must ALWAYS be removed before publishing your website online?',
        options: [
          'Responsive CSS media queries',
          'Placeholder Lorem Ipsum text, fake stats, and hardcoded secrets',
          'Semantic headings',
          'Navigation links',
        ],
        correctIndex: 1,
        explanation: 'Real content and clean security hygiene are mandatory before launch.',
      },
      {
        id: 'd9-q3',
        question: 'Why export/save a local backup before pushing to GitHub?',
        options: [
          'In case you misconfigure your first git commit or file upload',
          'GitHub deletes local files automatically',
          'To avoid writing a README',
          'Render requires two ZIP uploads',
        ],
        correctIndex: 0,
        explanation: 'A local backup protects against first-time Git mistakes.',
      },
    ],
  },
  {
    dayNumber: 10,
    phase: 'Testing & Publishing',
    title: 'Publish Your Code to GitHub Safely',
    subtitle: '9 exact steps to create a GitHub repository, protect secrets with .gitignore, and push clean code.',
    estimatedMinutes: 45,
    summary:
      'Create or sign in to GitHub (using any valid email—it does not need to match Google AI Studio), understand public vs private repositories, verify `.gitignore`, and upload/push your code cleanly without leaking keys.',
    whatYouNeed: ['Finalized project files from Day 9', 'Email address for GitHub'],
    steps: [
      {
        id: 'd10-s1',
        stepNumber: 1,
        toolName: 'GitHub',
        actionTitle: 'Create or Sign In to GitHub',
        exactClicks: 'Open https://github.com -> click "Sign up" (or "Sign in"). You may use a different email address from your Google AI Studio account if you prefer.',
        expectedResult: 'Logged in to your GitHub home dashboard.',
      },
      {
        id: 'd10-s2',
        stepNumber: 2,
        toolName: 'GitHub',
        actionTitle: 'Create a New Repository',
        exactClicks: 'Click the green "New" button (or "+" -> "New repository"). Enter a lowercase name (e.g. dash-student-website), choose Public (for open portfolio) or Private (for client drafts), and click "Create repository".',
        expectedResult: 'Empty GitHub repository created with setup commands shown.',
      },
      {
        id: 'd10-s3',
        stepNumber: 3,
        toolName: 'Security & .gitignore',
        actionTitle: 'Inspect .gitignore Before Uploading Any File',
        exactClicks: 'Verify a file named `.gitignore` exists and lists `.env`, `.env.local`, `node_modules/`, and `.pratibha-data/`. Confirm NO file contains real API keys or passwords.',
        expectedResult: 'Sensitive `.env` files and heavy `node_modules` folder will never leak to GitHub.',
      },
      {
        id: 'd10-s4',
        stepNumber: 4,
        toolName: 'GitHub Upload / Push',
        actionTitle: 'Push Code via AI Studio GitHub Sync or GitHub Web Upload / Git CLI',
        exactClicks: 'Either connect GitHub directly from your AI Studio export/repo integration, or click "uploading an existing file" in GitHub (excluding `.env` and `node_modules`), enter commit message "Initial website v1", and click "Commit changes".',
        expectedResult: 'All clean source files (`package.json`, `index.html`, `src/`, `server.ts` if any) appear in your GitHub repository.',
      },
    ],
    securityWarnings: [
      'NEVER upload `.env`, `GEMINI_API_KEY`, Razorpay keys, or passwords to GitHub—even in a private repo. Bots scan public commits within seconds.',
      'Your GitHub account email CAN be different from your Google AI Studio email; Render connects via GitHub authorization.',
    ],
    practicalTask: {
      title: 'Verify Clean GitHub Repo & Copy URL',
      instructions:
        'Open your GitHub repository page in the browser, verify zero `.env` or secret files exist, and save your `https://github.com/username/repo` link for Day 11 & Day 15.',
      deliverableHint: 'Double-check `package.json` is visible in the root folder if building a Vite/Node app.',
    },
    quiz: [
      {
        id: 'd10-q1',
        question: 'Which files must NEVER be committed or uploaded to GitHub?',
        options: [
          'index.html and styles.css',
          '.env files, private API keys, passwords, and node_modules',
          'README.md',
          'package.json',
        ],
        correctIndex: 1,
        explanation: 'Secrets and .env files must stay out of Git repositories permanently.',
      },
      {
        id: 'd10-q2',
        question: 'Does your GitHub account have to use the exact same email as Google AI Studio?',
        options: [
          'No—you can safely use a different email for GitHub',
          'Yes, otherwise HTML breaks',
          'Yes, otherwise CSS turns gray',
          'Only on Sundays',
        ],
        correctIndex: 0,
        explanation: 'You can use whichever valid email you prefer for GitHub.',
      },
      {
        id: 'd10-q3',
        question: 'When should you choose a Private GitHub repository vs Public?',
        options: [
          'Private for private client drafts or works-in-progress; Public when sharing verified open portfolio showcases',
          'Public specifically to store API passwords',
          'Never use Private repos',
          'Always delete repos after deploy',
        ],
        correctIndex: 0,
        explanation: 'Private repos keep unready client drafts confidential until approved.',
      },
    ],
  },
  {
    dayNumber: 11,
    phase: 'Testing & Publishing',
    title: 'Deploy Your Website Live Using Render',
    subtitle: '12-step deployment walkthrough covering Static vs Web Service, Env Vars, Build Logs & Free-Tier Limits.',
    estimatedMinutes: 55,
    summary:
      'Connect your GitHub repository to Render, choose Static Site vs Web Service accurately, configure environment variables securely, read live build logs, understand custom domains, and know Render’s honest free-tier sleeping caveats.',
    whatYouNeed: ['Clean GitHub repository from Day 10', 'Account on https://render.com'],
    steps: [
      {
        id: 'd11-s1',
        stepNumber: 1,
        toolName: 'Render',
        actionTitle: 'Open Render & Connect GitHub',
        exactClicks: 'Go to https://render.com -> Click "Get Started" / "Sign In" -> choose "Sign in with GitHub" and grant repository read access to your project repo.',
        expectedResult: 'Render dashboard opens with your GitHub account linked.',
      },
      {
        id: 'd11-s2',
        stepNumber: 2,
        toolName: 'Render',
        actionTitle: 'Pick Static Site vs Web Service',
        exactClicks: 'Click "+ New": choose "Static Site" if your site is pure HTML/CSS/Vite frontend (`npm run build`, Publish Directory: `dist`). Choose "Web Service" if your project has an Express backend (`npm install && npm run build`, Start Command: `npm start` or `npx tsx server.ts`).',
        expectedResult: 'Correct hosting service type selected for your architecture.',
      },
      {
        id: 'd11-s3',
        stepNumber: 3,
        toolName: 'Render Environment Vars',
        actionTitle: 'Add Secret Env Vars Inside Render Dashboard (Never in Code)',
        exactClicks: 'Click "Environment" -> "Add Environment Variable" -> enter keys like `GEMINI_API_KEY` or `NODE_ENV=production` safely inside Render.',
        expectedResult: 'Secrets stay encrypted on Render’s server without ever touching GitHub.',
      },
      {
        id: 'd11-s4',
        stepNumber: 4,
        toolName: 'Render Build Logs',
        actionTitle: 'Deploy, Watch Logs & Verify Live URL',
        exactClicks: 'Click "Create Web Service" / "Create Static Site" -> watch the live Logs tab until "Your service is live" appears -> click your `https://your-site.onrender.com` URL -> test every page live.',
        expectedResult: 'Your website is live on the public internet with HTTPS.',
      },
    ],
    securityWarnings: [
      'Honest Render Free-Tier Note: Free Render Web Services automatically sleep after ~15 minutes of inactivity and may take 30–60 seconds to wake up on the next request. Paid plans remove sleep delays. Custom domains also require configuring DNS CNAME/A records cleanly.',
    ],
    practicalTask: {
      title: 'Deploy & Test Your Live Render URL',
      instructions:
        'Deploy your GitHub repo on Render (or prepare the exact Build Command, Start Command, and Env Var list if deploying a static demo) and inspect the live build logs.',
      deliverableHint: 'Copy your live `.onrender.com` URL for your Day 15 Final Project submission.',
    },
    quiz: [
      {
        id: 'd11-q1',
        question: 'When deploying a pure Vite/HTML/CSS frontend without a Node backend on Render, which option fits best?',
        options: ['Static Site', 'PostgreSQL Server', 'Cron Job', 'Private Docker Registry'],
        correctIndex: 0,
        explanation: 'Static Sites serve built HTML/CSS/JS bundles quickly without needing a running Node process.',
      },
      {
        id: 'd11-q2',
        question: 'Where should `GEMINI_API_KEY` be entered for a Render Web Service?',
        options: [
          'Hardcoded in src/App.tsx',
          'Render Dashboard -> Environment -> Add Environment Variable',
          'GitHub README.md',
          'index.html title tag',
        ],
        correctIndex: 1,
        explanation: 'Render Environment Variables keep API keys server-side and encrypted.',
      },
      {
        id: 'd11-q3',
        question: 'What happens honestly on Render’s free Web Service tier when no one visits for 15+ minutes?',
        options: [
          'The service sleeps and takes ~30–60 seconds to wake up on the next request',
          'Your GitHub repository is erased',
          'Render emails your clients for money',
          'CSS stops working permanently',
        ],
        correctIndex: 0,
        explanation: 'Knowing free-tier sleep limits helps you set realistic expectations with clients.',
      },
    ],
  },
  {
    dayNumber: 12,
    phase: 'Client Delivery',
    title: 'Understanding the Client & Requirements',
    subtitle: 'Run realistic client discovery, clarify vague requests, and build a structured Project Brief with AI.',
    estimatedMinutes: 45,
    summary:
      'Practice moving from a vague client message ("I need a website for my shop") to a crystal-clear written Project Brief covering target audience, exact pages, features, timeline, and limits using our AI Client Requirement Assistant.',
    whatYouNeed: ['Client simulation prompt', 'PRATIBHA AI Client Requirement Assistant below'],
    steps: [
      {
        id: 'd12-s1',
        stepNumber: 1,
        toolName: 'Discovery Method',
        actionTitle: 'Ask 5 Clear Questions Before Touching Code',
        exactClicks: 'Clarify: (1) Who visits the site, (2) Main goal (calls, bookings, showcase), (3) Required pages, (4) Brand colors/photos available, (5) Realistic launch date & free/paid tool costs.',
        expectedResult: 'Prevents endless guessing and late surprise changes.',
      },
      {
        id: 'd12-s2',
        stepNumber: 2,
        toolName: 'PRATIBHA Client Requirement Assistant',
        actionTitle: 'Generate a Structured Client Project Brief',
        exactClicks: 'Pick or write a client scenario (e.g., neighborhood dental clinic, dance academy, tuition mentor) in the AI tool below and generate your structured brief.',
        expectedResult: 'Organized Scope, Included vs Excluded list, Clarifying Questions, and Build Plan.',
      },
    ],
    securityWarnings: [
      'Always agree on exact pages and features in writing before starting—and never collect sensitive client customer data without proper privacy/backend design.',
    ],
    practicalTask: {
      title: 'Generate & Review 1 Structured Client Brief',
      instructions:
        'Use the AI Client Requirement Assistant below to turn a realistic local client request into a written Project Brief.',
      deliverableHint: 'Notice the "Out of Scope / Exclusions" section—this protects beginners from unpaid extra work.',
    },
    interactiveToolId: 'day12_client_brief',
    quiz: [
      {
        id: 'd12-q1',
        question: 'Why must you write a Project Brief before opening Google AI Studio for a client?',
        options: [
          'So both you and the client agree on exact pages, features, timeline, and boundaries upfront',
          'To skip building navigation',
          'To avoid showing a demo',
          'To charge hidden fees later',
        ],
        correctIndex: 0,
        explanation: 'Clear briefs eliminate misunderstandings and scope creep.',
      },
      {
        id: 'd12-q2',
        question: 'If a client says "I just need a nice website", what should you do first?',
        options: [
          'Guess random features and deploy blindly',
          'Ask clarifying questions about their customers, pages, branding, and main goal',
          'Promise e-commerce payments in 1 hour',
          'Upload their phone password',
        ],
        correctIndex: 1,
        explanation: 'Discovery turns vague ideas into actionable specifications.',
      },
      {
        id: 'd12-q3',
        question: 'What does an "Exclusions / Out of Scope" line prevent?',
        options: [
          'Responsive CSS',
          'Unplanned endless extra requests being added for free after agreement',
          'GitHub commits',
          'Footer copyrights',
        ],
        correctIndex: 1,
        explanation: 'Defining what is not included keeps timelines realistic and fair.',
      },
    ],
  },
  {
    dayNumber: 13,
    phase: 'Client Delivery',
    title: 'Build a Custom Website for a Client',
    subtitle: '9-step end-to-end client build workflow using your Day 12 Project Brief & DASH customization patterns.',
    estimatedMinutes: 55,
    summary:
      'Execute a complete client build workflow: convert your Day 12 Project Brief into a custom planning prompt, brand it accurately for the client, wire working forms/flows, verify mobile usability, and prepare a demo build.',
    whatYouNeed: ['Your Day 12 Project Brief', 'ChatGPT + Google AI Studio + GitHub + Render'],
    examplePromptBlock: {
      label: 'Client Customization Example (DASH Local Business Adaptation)',
      promptText:
        'Adapt our clean DASH web architecture for a real client: [Client Name], serving [Target Audience]. Use their authentic brand colors, verified phone/location info (never invent fake testimonials), clear service cards, a validated inquiry section, mobile-friendly header, and fast loading layout.',
    },
    steps: [
      {
        id: 'd13-s1',
        stepNumber: 1,
        toolName: 'ChatGPT -> AI Studio',
        actionTitle: 'Convert Client Brief into Custom Brand Prompt',
        exactClicks: 'Feed your Day 12 Project Brief into ChatGPT -> ask for a clean client-branded Google AI Studio prompt -> paste into a NEW AI Studio project.',
        expectedResult: 'Version 1 reflects the client’s actual business, services, and audience—never generic templates.',
      },
      {
        id: 'd13-s2',
        stepNumber: 2,
        toolName: 'Honesty & Accuracy Check',
        actionTitle: 'Verify Real Business Details & Zero Fake Reviews',
        exactClicks: 'Check every testimonial, stat ("5000+ customers"), address, and service price. Replace unverified claims with honest placeholder slots marked "[To be confirmed with client]".',
        expectedResult: 'You never publish fabricated claims or fake client numbers.',
      },
      {
        id: 'd13-s3',
        stepNumber: 3,
        toolName: 'GitHub + Render Preview',
        actionTitle: 'Stage a Clean Preview Link for Client Demo',
        exactClicks: 'Test on mobile, push clean code to GitHub (private repo if client prefers), and deploy preview link on Render.',
        expectedResult: 'Shareable preview ready for Day 14 Client Presentation.',
      },
    ],
    securityWarnings: [
      'CRITICAL INTEGRITY RULE: Never invent fake 5-star reviews, fake client counts, or stolen stock team photos on a client website.',
    ],
    practicalTask: {
      title: 'Build & Preview Your Custom Client Prototype',
      instructions:
        'Follow the 9-step workflow from your Day 12 brief to assemble either your client demo site or custom upgraded sandbox project.',
      deliverableHint: 'Keep a clear note of which content still awaits confirmation from the client.',
    },
    quiz: [
      {
        id: 'd13-q1',
        question: 'If the client has not sent real customer testimonials yet, what should you put on the site?',
        options: [
          'Invent 3 fake 5-star reviews with random names',
          'Omit testimonials or clearly ask the client for genuine quotes before launch',
          'Copy reviews from a competitor',
          'Hide the section behind a password',
        ],
        correctIndex: 1,
        explanation: 'Authentic websites never publish fabricated testimonials or statistics.',
      },
      {
        id: 'd13-q2',
        question: 'Why start a fresh repository/project for each client instead of overwriting an earlier client’s folder?',
        options: [
          'Keeps branding, version history, and code cleanly isolated per client',
          'Forces slow speeds',
          'Deletes CSS files',
          'Prevents Git commits',
        ],
        correctIndex: 0,
        explanation: 'Isolated repos protect client privacy and clean history.',
      },
      {
        id: 'd13-q3',
        question: 'What must be verified before sending a preview URL to a client?',
        options: [
          'Navigation, forms, mobile layout, spelling, and zero console crashes',
          'Only desktop font size',
          'Only favicon color',
          'Nothing—clients love testing broken pages',
        ],
        correctIndex: 0,
        explanation: 'Testing before the demo builds strong trust.',
      },
    ],
  },
  {
    dayNumber: 14,
    phase: 'Client Delivery',
    title: 'Present the Website & Collect Honest Feedback',
    subtitle: 'Walk through your live site, record screenshots, explain AI-assisted work honestly, and log client feedback.',
    estimatedMinutes: 40,
    summary:
      'Learn how to run a calm, clear website walkthrough: share screenshots or screen recordings, communicate clearly how you planned, built, and tested the AI-assisted site, state remaining limitations honestly, and capture structured client feedback.',
    whatYouNeed: ['Preview link or screenshots', 'Interactive Client Feedback Form below'],
    steps: [
      {
        id: 'd14-s1',
        stepNumber: 1,
        toolName: 'Demo Preparation',
        actionTitle: 'Prepare Walkthrough Flow & Desktop/Mobile Screenshots',
        exactClicks: 'Capture 2–3 crisp screenshots (or a 60-second screen recording) showing homepage, main user action, and mobile layout.',
        expectedResult: 'Clear visual proof ready even if internet is slow during call.',
      },
      {
        id: 'd14-s2',
        stepNumber: 2,
        toolName: 'Honest Communication',
        actionTitle: 'Explain AI-Assisted Creation & Limitations Transparently',
        exactClicks: 'Present what works today, how you used AI tools responsibly + tested every screen yourself, and honestly list any pending items (e.g. Render free-tier wake delay or awaited client photos).',
        expectedResult: 'Clients trust honest clarity far more than exaggerated claims.',
      },
      {
        id: 'd14-s3',
        stepNumber: 3,
        toolName: 'PRATIBHA Client Feedback Form',
        actionTitle: 'Log Feedback & Generate Structured Action Plan',
        exactClicks: 'Record client praise, requested edits, must-fix items, and nice-to-have ideas in the Client Feedback Form below and run AI Action Organizer.',
        expectedResult: 'Prioritized revision plan ready for Day 15 handover.',
      },
    ],
    securityWarnings: [
      'Never tell a client you hand-coded everything from scratch for years if you used AI assistance—explain honestly that you engineered, directed, tested, and verified the solution using modern AI tools.',
    ],
    practicalTask: {
      title: 'Practice Demo Walkthrough & Complete Client Feedback Form',
      instructions:
        'Use the interactive Client Feedback Form below (with real peer/family feedback or simulated client review) and organize your revision priorities.',
      deliverableHint: 'Separate "Must fix before launch" from "Future phase-2 ideas".',
    },
    interactiveToolId: 'day14_client_feedback',
    quiz: [
      {
        id: 'd14-q1',
        question: 'How should you explain AI assistance when presenting a website to a client?',
        options: [
          'Pretend AI was never used',
          'Honestly explain your planning, prompting, testing, customization, and verification role using AI tools',
          'Say the website runs on magic',
          'Refuse to answer questions',
        ],
        correctIndex: 1,
        explanation: 'Transparency about tooling paired with strong testing proof builds long-term credibility.',
      },
      {
        id: 'd14-q2',
        question: 'Why divide client feedback into "Must-fix before launch" vs "Future enhancements"?',
        options: [
          'Keeps launch milestones focused and avoids endless unpaid scope drift',
          'Ignores client bugs',
          'Deletes the repository',
          'Removes navigation',
        ],
        correctIndex: 0,
        explanation: 'Prioritizing keeps delivery predictable for both sides.',
      },
      {
        id: 'd14-q3',
        question: 'What visual artifacts should accompany every live client demo?',
        options: [
          'Blank screen',
          'Clean desktop + mobile screenshots or a short walkthrough recording',
          'Raw server logs only',
          'Password lists',
        ],
        correctIndex: 1,
        explanation: 'Visual backups ensure smooth review even on weak connections.',
      },
    ],
  },
  {
    dayNumber: 15,
    phase: 'Client Delivery',
    title: 'Revisions, Delivery, Agreements & Prooffolio Handover',
    subtitle: 'Apply final revisions, re-deploy on GitHub/Render, hand over accounts safely, and publish your honest Prooffolio case study.',
    estimatedMinutes: 60,
    summary:
      'Complete the 12-step final delivery workflow: update code via AI Studio -> GitHub -> Render, clarify written agreements, milestones, account ownership, and maintenance boundaries, protect minors with parent/guardian supervision, and submit your Final Project for honest AI evaluation and Prooffolio.',
    whatYouNeed: ['Completed website & GitHub/Render links', 'Final Project Submission section below'],
    steps: [
      {
        id: 'd15-s1',
        stepNumber: 1,
        toolName: 'Revision & Redeploy',
        actionTitle: 'Apply Priority Fixes -> Push to GitHub -> Verify Render Redeploy',
        exactClicks: 'Apply Day 14 must-fix edits in Google AI Studio -> test mobile & desktop -> push update to GitHub -> confirm Render finishes green live redeploy.',
        expectedResult: 'Live production URL reflects all final verified revisions.',
      },
      {
        id: 'd15-s2',
        stepNumber: 2,
        toolName: 'Professional Handover',
        actionTitle: 'Clarify Ownership, Hosting Billing & Maintenance Terms',
        exactClicks: 'Document in writing: (1) Written scope & included revisions count, (2) Milestone delivery status, (3) Who owns the GitHub repo, Render hosting account & custom domain (never trap clients inside your personal billing!), (4) Ongoing monthly/hourly maintenance expectations.',
        expectedResult: 'Clean, ethical project handover with zero billing surprises.',
      },
      {
        id: 'd15-s3',
        stepNumber: 3,
        toolName: 'Safety & Guardian Check',
        actionTitle: 'Follow Age & Payment Safety Guidelines',
        exactClicks: 'If you are under 18, involve a parent or legal guardian before signing client agreements, accepting payments, or creating commercial hosting accounts.',
        expectedResult: 'Safe, ethical launch protecting students and clients alike.',
      },
      {
        id: 'd15-s4',
        stepNumber: 4,
        toolName: 'PRATIBHA Final Project',
        actionTitle: 'Submit Final Project for Honest AI Review & Prooffolio Case Study',
        exactClicks: 'Complete the 9-field Final Real-World Project Submission below -> click "Run Honest AI Project Evaluation" -> export to Prooffolio.',
        expectedResult: 'Honest, evidence-backed Prooffolio case study added to your PRATIBHA portfolio.',
      },
    ],
    securityWarnings: [
      'Student Safety Rule: Learners under 18 must work with parent/guardian supervision for client contracts, domain billing, and payments.',
      'Honesty Rule: Only claim features you actually built, tested, and verified in your Prooffolio case study.',
    ],
    practicalTask: {
      title: 'Submit Final Project & Generate Prooffolio Case Study',
      instructions:
        'Complete the Final Real-World Project Submission in the Final Project tab (or below), pass the AI evaluation, and save your honest Prooffolio case study.',
      deliverableHint: 'Include your GitHub URL, optional Render URL, prompts used, and tested functionality notes.',
    },
    interactiveToolId: 'day15_final_project',
    quiz: [
      {
        id: 'd15-q1',
        question: 'Who should ideally own the final live hosting account, domain, and repository access upon full client handover?',
        options: [
          'Hidden personal account forever',
          'Clear documented transfer/ownership to the client with agreed maintenance terms',
          'Public paste bin',
          'Nobody',
        ],
        correctIndex: 1,
        explanation: 'Clients should hold transparent ownership of their live domain and hosting accounts.',
      },
      {
        id: 'd15-q2',
        question: 'If a learner under 18 gets a real website opportunity or payment discussion, what must happen?',
        options: [
          'Involve a parent or guardian for agreements, hosting, and payments',
          'Share family bank PINs online',
          'Hide agreements from guardians',
          'Skip written terms',
        ],
        correctIndex: 0,
        explanation: 'Parent/guardian supervision keeps minor learners safe financially and legally.',
      },
      {
        id: 'd15-q3',
        question: 'What makes a Prooffolio case study trustworthy?',
        options: [
          'Exaggerated revenue claims',
          'Honest project brief, real prompts, tested features, real repo/live links, and honest limitations',
          'Fake awards',
          'Missing screenshots',
        ],
        correctIndex: 1,
        explanation: 'Real, verifiable proof beats inflated claims every time.',
      },
    ],
  },
];

export const PROMPT_MY_WEBSITE_TEMPLATES: PromptMyWebsiteTemplate[] = [
  {
    id: 'pmw-1',
    categoryNumber: 1,
    categoryTitle: 'Generate a complete website',
    whenToUse: 'Starting a brand-new project in Google AI Studio Build Mode from scratch.',
    requiredInfo: [
      'Website name & core purpose',
      'Exact target audience',
      'List of pages & core sections',
      'Visual aesthetic (colors, dark/light, typography mood)',
    ],
    editableTemplate: `Build a complete, clean, beginner-friendly multi-page website named [WEBSITE_NAME].
Purpose: [DESCRIBE WHAT THIS SITE DOES IN 2 SENTENCES].
Target Audience: [WHO WILL VISIT AND USE IT].
Required Pages & Navigation: [Home, About, Services/Features, Contact].
Visual Direction: [Clean navy/slate background or bright editorial light theme, legible sans-serif typography, crisp spacing, zero clutter].
Interactive Requirements:
- Working top navigation on desktop and mobile hamburger menu on small screens.
- Properly validated Contact/Inquiry form with clear inline error and honest confirmation messages.
- Clean responsive Grid/Flexbox cards that never overflow horizontally at 375px width.
Do NOT invent fake reviews, fake metrics, or hardcoded passwords.`,
  },
  {
    id: 'pmw-2',
    categoryNumber: 2,
    categoryTitle: 'Improve existing design',
    whenToUse: 'Your website works functionally, but spacing, contrast, fonts, or hierarchy feel amateur.',
    requiredInfo: [
      'Specific weak visual areas',
      'Preferred mood & contrast requirements',
      'Working features that MUST NOT break',
    ],
    editableTemplate: `Improve ONLY the visual hierarchy, spacing, typography, and color contrast of my existing [WEBSITE_NAME] website while preserving every working route, button handler, and form.
Focus Improvements On:
1. Clear heading scale and scannable body text (minimum 14–16px).
2. Clean consistent padding/margins across cards and sections.
3. Stronger accessible contrast on buttons, links, and helper labels.
4. Keep the interface calm and uncluttered—avoid unnecessary badges or decorative noise.`,
  },
  {
    id: 'pmw-3',
    categoryNumber: 3,
    categoryTitle: 'Add a new feature or functionality',
    whenToUse: 'Adding a focused tool, filter, FAQ accordion, search bar, or calculator to an existing site.',
    requiredInfo: [
      'Exact feature behavior step by step',
      'Where it appears on the page',
      'Edge cases (empty search results, invalid input)',
    ],
    editableTemplate: `Add ONE focused new feature to [WEBSITE_NAME]: [DESCRIBE FEATURE, e.g., live service search & category filter on the Catalog section].
Exact Behavior:
- Users can [type search text / click category buttons] and see matching cards immediately.
- If no items match, show a clear empty-state message with a "Reset Filter" button.
Preserve all existing pages, navigation, and styling.`,
  },
  {
    id: 'pmw-4',
    categoryNumber: 4,
    categoryTitle: 'Fix code errors',
    whenToUse: 'A button stopped working, the preview won’t compile, or DevTools Console shows a red error.',
    requiredInfo: [
      'Exact red error message from Console/Build logs',
      'File name (if shown)',
      'What button or page you clicked right before it broke',
    ],
    editableTemplate: `Fix the following runtime/build error in my website without rewriting unrelated working pages:
Exact Error Message:
"""
[PASTE EXACT CONSOLE OR BUILD ERROR HERE — NO SECRETS]
"""
Steps to Reproduce: When I open [PAGE_NAME] and click [BUTTON_NAME], [DESCRIBE WHAT HAPPENS].
Explain in 2 short sentences why this error happened, then apply the minimal clean fix.`,
  },
  {
    id: 'pmw-5',
    categoryNumber: 5,
    categoryTitle: 'Improve mobile responsiveness',
    whenToUse: 'Text clips off the edge, buttons wrap awkwardly, or cards squish on 375px–390px phone screens.',
    requiredInfo: [
      'Which section breaks on phone width',
      'Whether horizontal scrolling appears',
    ],
    editableTemplate: `Audit and fix mobile responsiveness across every page of [WEBSITE_NAME] down to 375px width:
- Eliminate any horizontal overflow (no sideways page scrolling).
- Replace cramped multi-column desktop rows with single-column stacks on small screens.
- Ensure navigation collapses cleanly into a readable mobile menu and buttons stay at least 44px tall for easy tapping.
- Preserve existing desktop layout cleanly.`,
  },
  {
    id: 'pmw-6',
    categoryNumber: 6,
    categoryTitle: 'Add animations and polish',
    whenToUse: 'Adding subtle, tasteful hover transitions, focus feedback, and reduced-motion-safe reveals.',
    requiredInfo: [
      'Interactive controls needing feedback',
      'Accessibility requirement (prefers-reduced-motion)',
    ],
    editableTemplate: `Add subtle, performance-friendly UI polish and micro-interactions to [WEBSITE_NAME]:
- Smooth hover & active press transitions on primary buttons and navigation links.
- Clean focus-visible outlines for keyboard users.
- Respect "@media (prefers-reduced-motion: reduce)" so motion disables automatically for sensitive users.
Keep animations understated—no spinning logos or distracting flashing text.`,
  },
  {
    id: 'pmw-7',
    categoryNumber: 7,
    categoryTitle: 'Create backend features',
    whenToUse: 'Moving from pure static pages to real Express API endpoints (form submission, validation, AI proxy).',
    requiredInfo: [
      'Exact endpoint paths & fields needed',
      'Server-side validation & error responses',
    ],
    editableTemplate: `Create a secure Express + TypeScript backend route in server.ts / server/routes/ for [FEATURE_NAME]:
- Endpoint: POST /api/[ROUTE_NAME] accepting JSON fields: [LIST FIELDS].
- Validate every input strictly on the server and return clear 400 JSON errors when invalid.
- Never trust client flags, never return stack traces, and keep all API keys strictly inside process.env on the server.
- Connect the frontend submit button with loading, error, and success states.`,
  },
  {
    id: 'pmw-8',
    categoryNumber: 8,
    categoryTitle: 'Connect a database',
    whenToUse: 'Persisting real submissions, bookings, or user notes reliably across server restarts.',
    requiredInfo: [
      'Tables/entities to store',
      'Privacy & access control boundaries',
    ],
    editableTemplate: `Add clean persistent database storage for [ENTITY_NAME] on the server:
- Define schema columns cleanly with created_at / updated_at timestamps and unique/foreign keys.
- Use parameterized SQL queries (never string concatenation) to prevent SQL injection.
- Add input length limits and ensure users only read/edit records they are authorized to access.`,
  },
  {
    id: 'pmw-9',
    categoryNumber: 9,
    categoryTitle: 'Prepare project for deployment',
    whenToUse: 'Getting your repo clean right before pushing to GitHub and deploying on Render.',
    requiredInfo: [
      'Build & Start scripts in package.json',
      'Required environment variable names',
    ],
    editableTemplate: `Audit [WEBSITE_NAME] for GitHub + Render deployment readiness:
1. Verify "npm run build" succeeds cleanly with zero TypeScript or bundler errors.
2. Verify ".gitignore" ignores ".env", ".env.local", "node_modules/", and local DB/build folders.
3. Verify zero hardcoded secrets, localhost URLs, or dummy Lorem Ipsum copy remain.
4. Provide a concise ".env.example" listing only variable NAMES (never actual secret values) and exact Render Build/Start commands.`,
  },
  {
    id: 'pmw-10',
    categoryNumber: 10,
    categoryTitle: 'Build a website for a specific client',
    whenToUse: 'Translating a Day 12 Client Project Brief into a custom tailored website build.',
    requiredInfo: [
      'Client business name & city/location',
      'Authentic services/offerings',
      'Verified contact method & brand preferences',
    ],
    editableTemplate: `Build a custom, authentic website for [CLIENT_BUSINESS_NAME], a [BUSINESS_TYPE] serving [AUDIENCE_AND_LOCATION].
Pages Required: [Home, Services, About, Contact].
Authentic Business Info to Include:
- Offerings: [LIST REAL SERVICES]
- Contact / Hours: [REAL HOURS OR CLEAR "[Client to confirm]" PLACEHOLDER]
Design Direction: [Brand mood, warm/editorial/professional].
Strict Rule: Include ONLY verified details—never fabricate awards, fake client counts, or invented testimonials.`,
  },
  {
    id: 'pmw-11',
    categoryNumber: 11,
    categoryTitle: 'Prepare a website presentation for a client',
    whenToUse: 'Writing a clear walkthrough script & summary covering what works, how it was built, and limitations.',
    requiredInfo: [
      'Pages completed and tested',
      'Remaining limitations or awaited client assets',
    ],
    editableTemplate: `Help me organize a concise, honest 5-minute client presentation script for [CLIENT_WEBSITE_NAME]:
- Completed & Verified Pages: [LIST WHAT YOU TESTED]
- Pending Client Content or Future Enhancements: [LIST ITEMS NEEDED]
Include:
1. Simple step-by-step live demo order.
2. Plain-English explanation of how we planned, AI-assisted, customized, and tested the site.
3. Clear questions to ask for feedback without overwhelming them.`,
  },
  {
    id: 'pmw-12',
    categoryNumber: 12,
    categoryTitle: 'Apply requested client revisions',
    whenToUse: 'Turning Day 14 client feedback notes cleanly into scoped code updates without breaking live pages.',
    requiredInfo: [
      'Exact must-fix revision list from client',
      'Separate out-of-scope items politely',
    ],
    editableTemplate: `Apply ONLY these approved client revisions to [CLIENT_WEBSITE_NAME]:
1. [REVISION_ITEM_1]
2. [REVISION_ITEM_2]
3. [REVISION_ITEM_3]
Preserve every existing working page, form validation, and mobile responsiveness. After completing these edits, summarize exactly which files changed so I can re-test on Desktop & Mobile before pushing to GitHub and Render.`,
  },
];

/**
 * Approved PRATIBHA course knowledge base used by Part 4 Support Triage
 * so AI attempts answers strictly from verified course material before escalating to Owner.
 */
export const APPROVED_COURSE_KNOWLEDGE_BASE = `
PRATIBHA 15-Day AI Website Building to Client Project Masterclass Documentation:
1. Workflow: Day 1 explains 4 tools (ChatGPT = plan/debug, Google AI Studio Build Mode = build/preview files, GitHub = version vault, Render = hosting). Day 2 opens AI Studio Build Mode + ChatGPT in separate tabs + warns NEVER share passwords/API keys with ChatGPT.
2. Iterative Build Loop (Days 3-5): Use DASH-style structured planning prompts, test every button on Build v1, save checkpoints, apply 1 focused change set at a time.
3. Design & Functionality (Days 6-7): Check 10 polish criteria (typography, contrast, spacing, mobile nav, accessibility, loading/error states). Keep secrets/auth/DB on Express backend, interactive filters/UI on frontend.
4. Testing & Final Review (Days 8-9): Inspect DevTools Console (F12) & 390px mobile viewport, fix errors via ChatGPT explanation -> AI Studio edit, strip Lorem Ipsum/dummy data, separate Tested vs Untested features.
5. GitHub & Render (Days 10-11): Any valid email works for GitHub (doesn't need to match Google). Verify .gitignore excludes .env, node_modules, and local DBs. Choose Render Static Site for HTML/Vite frontend (npm run build, publish dist) or Web Service for Express backend (npm start / npx tsx server.ts). Add GEMINI_API_KEY inside Render Environment Variables. Free Render Web Services sleep after ~15m inactivity (~30-60s cold wake).
6. Client Delivery & Safety (Days 12-15): Write Project Brief with exclusions before building; never invent fake reviews; present AI-assisted work honestly; document written scope, milestones, client account ownership, and maintenance boundaries; under-18 learners MUST involve parent/guardian supervision for contracts/billing/payments.
7. Subscription/Billing/Account/Platform Bugs: AI CANNOT access private billing ledgers, approve UPI UTR payments, inspect learner screenshots directly, or modify account roles—escalate those to PRATIBHA Owner with learner permission.
`;

export function sanitizeDayLessonForClient(day: ServerMasterclassDay): MasterclassDayLesson {
  return {
    dayNumber: day.dayNumber,
    phase: day.phase,
    title: day.title,
    subtitle: day.subtitle,
    estimatedMinutes: day.estimatedMinutes,
    summary: day.summary,
    whatYouNeed: day.whatYouNeed,
    diagramSteps: day.diagramSteps,
    steps: day.steps,
    examplePromptBlock: day.examplePromptBlock,
    securityWarnings: day.securityWarnings,
    practicalTask: day.practicalTask,
    interactiveToolId: day.interactiveToolId,
    quiz: day.quiz.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options,
    })),
  };
}
