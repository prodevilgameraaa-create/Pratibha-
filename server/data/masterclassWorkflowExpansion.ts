export type WorkflowPhaseId = 'setup' | 'build' | 'publish' | 'client' | 'handover';

export interface MasterclassWorkflowStage {
  id: string;
  order: number;
  label: string;
  shortLabel: string;
  phase: WorkflowPhaseId;
  phaseLabel: string;
  mappedDay: number;
  toolName: string;
  summary: string;
  instructions: string[];
  exampleMessage?: string;
  diagramLabel: string;
  diagramSteps: string[];
  commonMistakes: string[];
  troubleshootingTip: string;
  practicalTask: string;
}

export interface MasterclassSetupStep {
  stepNumber: number;
  part: 'PART 1 — Setup: Getting Ready' | 'PART 2 — Publishing the Website' | 'PART 3 — Customer Presentation & Delivery';
  title: string;
  mappedDay: number;
  toolName: string;
  summary: string;
  checklist: string[];
  exampleBlock?: { label: string; content: string };
  importantNotes: string[];
  ifSomethingGoesWrong: string;
}

export interface MasterclassPromptItem {
  id: string;
  number: number;
  title: string;
  category: 'Build & Design' | 'Features & Backend' | 'Quality & Launch' | 'Client Delivery';
  whenToUse: string;
  editableTemplate: string;
}

export interface MasterclassPracticalProject {
  id: 'project-1-dash' | 'project-2-publish-dash' | 'project-3-customer-sim';
  number: number;
  title: string;
  subtitle: string;
  goal: string;
  customerBrief?: {
    businessName: string;
    businessType: string;
    city: string;
    goals: string[];
    requiredPages: string[];
    mustHaveFeatures: string[];
    brandStyle: string;
    limitationsToNote: string[];
  };
  deliverables: string[];
  evaluationCriteria: string[];
  fields: Array<{
    key: string;
    label: string;
    placeholder: string;
    multiline?: boolean;
    minChars: number;
  }>;
}

export interface MasterclassTroubleshootingItem {
  id: string;
  area: 'Google AI Studio' | 'ChatGPT Prompts' | 'GitHub' | 'Render Hosting' | 'Mobile & UI';
  problem: string;
  likelyCause: string;
  stepByStepFix: string[];
}

export interface MasterclassChecklistDoc {
  id: string;
  title: string;
  filename: string;
  description: string;
  items: string[];
}

export const MASTERCLASS_PUBLIC_WORKFLOW_PREVIEW: Array<{
  id: string;
  order: number;
  label: string;
  shortLabel: string;
  phase: WorkflowPhaseId;
  phaseLabel: string;
  mappedDay: number;
}> = [
  { id: 'wf-01', order: 1, label: 'OPEN GOOGLE AI STUDIO', shortLabel: 'AI Studio', phase: 'setup', phaseLabel: 'Setup & Tools', mappedDay: 2 },
  { id: 'wf-02', order: 2, label: 'SIGN IN AND OPEN BUILD MODE', shortLabel: 'Build Mode', phase: 'setup', phaseLabel: 'Setup & Tools', mappedDay: 2 },
  { id: 'wf-03', order: 3, label: 'ASK CHATGPT FOR A WEBSITE PROMPT', shortLabel: 'ChatGPT Prompt', phase: 'setup', phaseLabel: 'Setup & Tools', mappedDay: 3 },
  { id: 'wf-04', order: 4, label: 'PASTE PROMPT INTO GOOGLE AI STUDIO', shortLabel: 'Paste Prompt', phase: 'build', phaseLabel: 'Build & Iterate', mappedDay: 4 },
  { id: 'wf-05', order: 5, label: 'GENERATE WEBSITE', shortLabel: 'Generate v1', phase: 'build', phaseLabel: 'Build & Iterate', mappedDay: 4 },
  { id: 'wf-06', order: 6, label: 'RETURN TO CHATGPT FOR IMPROVEMENTS', shortLabel: 'Refine Prompt', phase: 'build', phaseLabel: 'Build & Iterate', mappedDay: 5 },
  { id: 'wf-07', order: 7, label: 'REPEAT UNTIL FINAL', shortLabel: 'Polish & Audit', phase: 'build', phaseLabel: 'Build & Iterate', mappedDay: 9 },
  { id: 'wf-08', order: 8, label: 'PUBLISH PROJECT TO GITHUB', shortLabel: 'Push GitHub', phase: 'publish', phaseLabel: 'Publish Live', mappedDay: 10 },
  { id: 'wf-09', order: 9, label: 'CONNECT GITHUB TO RENDER', shortLabel: 'Connect Render', phase: 'publish', phaseLabel: 'Publish Live', mappedDay: 11 },
  { id: 'wf-10', order: 10, label: 'DEPLOY WEBSITE', shortLabel: 'Deploy Build', phase: 'publish', phaseLabel: 'Publish Live', mappedDay: 11 },
  { id: 'wf-11', order: 11, label: 'GET LIVE WEBSITE URL', shortLabel: 'Live URL', phase: 'publish', phaseLabel: 'Publish Live', mappedDay: 11 },
  { id: 'wf-12', order: 12, label: 'PREPARE CUSTOMER DEMO', shortLabel: 'Prep Demo', phase: 'client', phaseLabel: 'Customer Demo', mappedDay: 12 },
  { id: 'wf-13', order: 13, label: 'UNDERSTAND CUSTOMER REQUIREMENTS', shortLabel: 'Requirements', phase: 'client', phaseLabel: 'Customer Demo', mappedDay: 12 },
  { id: 'wf-14', order: 14, label: 'GENERATE CUSTOMER-SPECIFIC PROMPT', shortLabel: 'Client Prompt', phase: 'client', phaseLabel: 'Customer Demo', mappedDay: 13 },
  { id: 'wf-15', order: 15, label: 'BUILD AND TEST CUSTOMER WEBSITE', shortLabel: 'Build Client Site', phase: 'client', phaseLabel: 'Customer Demo', mappedDay: 13 },
  { id: 'wf-16', order: 16, label: 'PRESENT DEMO AND COLLECT FEEDBACK', shortLabel: 'Collect Feedback', phase: 'handover', phaseLabel: 'Approve & Handover', mappedDay: 14 },
  { id: 'wf-17', order: 17, label: 'MAKE APPROVED REVISIONS', shortLabel: 'Apply Revisions', phase: 'handover', phaseLabel: 'Approve & Handover', mappedDay: 14 },
  { id: 'wf-18', order: 18, label: 'FINAL PUBLISHING AND HANDOVER', shortLabel: 'Final Handover', phase: 'handover', phaseLabel: 'Approve & Handover', mappedDay: 15 },
];

export const MASTERCLASS_WORKFLOW_STAGES: MasterclassWorkflowStage[] = [
  {
    id: 'wf-01',
    order: 1,
    label: 'OPEN GOOGLE AI STUDIO',
    shortLabel: 'AI Studio',
    phase: 'setup',
    phaseLabel: 'Setup & Tools',
    mappedDay: 2,
    toolName: 'Browser + Google AI Studio',
    summary: 'Open your web browser, locate the official Google AI Studio site, and verify the domain before signing in.',
    instructions: [
      'Open Google Chrome (or Edge/Safari/Firefox) on your laptop or computer.',
      'Click the address bar and search for "Google AI Studio", or type https://aistudio.google.com directly.',
      'Check that the URL shows aistudio.google.com with a secure HTTPS padlock—avoid lookalike ad links.',
      'Bookmark the page so you can reopen it quickly across the 15-day course.',
    ],
    diagramLabel: 'Illustrative flow — Opening official tool safely (not a live screenshot)',
    diagramSteps: ['Open Browser', 'Visit aistudio.google.com', 'Verify HTTPS Padlock', 'Bookmark Workspace'],
    commonMistakes: [
      'Clicking sponsored search ads instead of the official aistudio.google.com domain.',
      'Trying to enter your Google password inside third-party chat sites or PRATIBHA.',
    ],
    troubleshootingTip: 'If Google AI Studio asks you to confirm region or terms, read the notice carefully. If you are under 18, complete account access with a parent or guardian.',
    practicalTask: 'Bookmark Google AI Studio and confirm the official URL loads in Tab 1.',
  },
  {
    id: 'wf-02',
    order: 2,
    label: 'SIGN IN AND OPEN BUILD MODE',
    shortLabel: 'Build Mode',
    phase: 'setup',
    phaseLabel: 'Setup & Tools',
    mappedDay: 2,
    toolName: 'Google AI Studio Build Mode',
    summary: 'Sign in with your Google account, open Build Mode, and identify the prompt input, code explorer, and live preview pane.',
    instructions: [
      'Click "Sign in" and choose your Google account.',
      'Complete any initial account setup prompts or terms confirmation.',
      'In the left navigation sidebar, locate "Build" (or "Build apps" depending on interface updates).',
      'Click "Create new app" / "Start building" to open a fresh workspace.',
      'Take 60 seconds to locate 3 areas: (a) Prompt Box, (b) Files/Code tab, (c) Live Preview panel.',
    ],
    diagramLabel: 'Illustrative layout — Build Mode 3-panel workspace',
    diagramSteps: ['Left: Prompt & Chat', 'Center: Project Files', 'Right: Live Website Preview', 'Top: Save / Export / GitHub'],
    commonMistakes: [
      'Opening the standard Chat prompt screen instead of Build Mode and wondering why no website preview appears.',
      'Forgetting to save versions or starting multiple ideas inside one messy project.',
    ],
    troubleshootingTip: 'If the menu wording looks slightly different after an AI Studio UI update, look for the option that mentions building web apps with a live preview.',
    practicalTask: 'Open a fresh Build Mode workspace and note down where the prompt input and preview toggle live.',
  },
  {
    id: 'wf-03',
    order: 3,
    label: 'ASK CHATGPT FOR A WEBSITE PROMPT',
    shortLabel: 'ChatGPT Prompt',
    phase: 'setup',
    phaseLabel: 'Setup & Tools',
    mappedDay: 3,
    toolName: 'ChatGPT (Planning Tab)',
    summary: 'Use ChatGPT in a second tab as your website planning architect—never as a place to paste passwords or API keys.',
    instructions: [
      'Open a second browser tab and visit https://chatgpt.com (sign in or create a free account).',
      'Describe 9 details clearly: website name, purpose, target audience, desired design, pages, features, animations, colour scheme, and mobile experience.',
      'Ask ChatGPT to produce a single complete, structured prompt formatted for Google AI Studio Build Mode.',
      'Read the generated prompt and remove any fake statistics or unnecessary complex features.',
    ],
    exampleMessage:
      'Hey ChatGPT, I want to create a professional website named DASH. It should have a modern design, premium animations, a beautiful homepage, a responsive layout and useful features. I want it to look unique and professional, not like a basic template. Give me a complete, detailed prompt that I can paste into Google AI Studio Build Mode to create this website.',
    diagramLabel: 'Illustrative role split — ChatGPT vs Google AI Studio',
    diagramSteps: ['Your Idea (9 Details)', 'ChatGPT Plans Structure', 'Detailed Prompt Output', 'Ready for Build Mode'],
    commonMistakes: [
      'Sending vague one-liners like "Make a cool website".',
      'Sharing passwords, personal IDs, OTPs, or secret API keys inside ChatGPT.',
    ],
    troubleshootingTip: 'If ChatGPT gives a short generic prompt, reply: "Ask me 5 clarifying questions first, then rewrite the prompt with exact section-by-section details."',
    practicalTask: 'Generate a complete structured DASH planning prompt using ChatGPT or the Course Prompt Generator.',
  },
  {
    id: 'wf-04',
    order: 4,
    label: 'PASTE PROMPT INTO GOOGLE AI STUDIO',
    shortLabel: 'Paste Prompt',
    phase: 'build',
    phaseLabel: 'Build & Iterate',
    mappedDay: 4,
    toolName: 'Google AI Studio Build Mode',
    summary: 'Copy the complete reviewed prompt from Tab 2 (ChatGPT) and paste it cleanly into Tab 1 (Build Mode).',
    instructions: [
      'Highlight and copy the entire prompt block produced by ChatGPT.',
      'Switch back to your Google AI Studio Build Mode tab.',
      'Click inside the prompt box at the bottom/side of your new project.',
      'Paste the prompt and quickly scan for leftover bracket placeholders like [INSERT BUSINESS NAME].',
    ],
    diagramLabel: 'Illustrative transfer flow — Tab 2 to Tab 1',
    diagramSteps: ['Copy Full Prompt', 'Verify No Secrets', 'Fill Any [Brackets]', 'Paste in Build Mode'],
    commonMistakes: [
      'Copying only half of the prompt or leaving raw chat commentary like "Sure! Here is your prompt:".',
      'Pasting placeholders without replacing them with real names.',
    ],
    troubleshootingTip: 'If your prompt is very long and gets truncated, split visual/layout instructions into Follow-Up #1 after the core skeleton generates.',
    practicalTask: 'Paste your cleaned DASH prompt into a fresh Google AI Studio Build Mode project.',
  },
  {
    id: 'wf-05',
    order: 5,
    label: 'GENERATE WEBSITE',
    shortLabel: 'Generate v1',
    phase: 'build',
    phaseLabel: 'Build & Iterate',
    mappedDay: 4,
    toolName: 'Google AI Studio Build Mode',
    summary: 'Run generation, wait patiently for the live preview, then inspect every visible page, link, and button.',
    instructions: [
      'Click the Run / Send / Generate button and wait while Build Mode creates the files.',
      'Once the live preview loads, click EVERY navigation link and visible button.',
      'Switch to mobile width (or resize browser) to check if cards stack cleanly.',
      'Write a simple bullet list of 3 things that work well and 3 things missing or looking basic.',
    ],
    diagramLabel: 'Illustrative testing cycle — First generation v1',
    diagramSteps: ['Generate v1', 'Open Every Page', 'Click Every Button', 'List Issues Clearly'],
    commonMistakes: [
      'Stopping after Version 1 and assuming the first generation is client-ready.',
      'Not checking the browser preview on smaller phone widths.',
    ],
    troubleshootingTip: 'If generation stops with a build error, copy the exact red error message (without secrets) so ChatGPT or Build Mode can fix it directly.',
    practicalTask: 'Test every link and button on your DASH v1 preview and record at least 3 improvement notes.',
  },
  {
    id: 'wf-06',
    order: 6,
    label: 'RETURN TO CHATGPT FOR IMPROVEMENTS',
    shortLabel: 'Refine Prompt',
    phase: 'build',
    phaseLabel: 'Build & Iterate',
    mappedDay: 5,
    toolName: 'ChatGPT + Google AI Studio',
    summary: 'Use the iterative improvement loop—fix ONE focused group of issues at a time rather than scrambling the whole site.',
    instructions: [
      'Return to your ChatGPT tab and describe exactly what looks basic or broken in v1.',
      'Ask for a focused improvement prompt that PRESERVES working sections.',
      'Copy the improvement prompt and paste it into your existing Build Mode project.',
      'Wait for edits, test the changed section, and save a project checkpoint.',
    ],
    exampleMessage:
      'ChatGPT, I have generated my DASH website, but the homepage looks too basic. I want a more premium design, smoother animations, better navigation, a more impressive hero section and a proper mobile layout. Give me a detailed improvement prompt for Google AI Studio.',
    diagramLabel: 'Illustrative loop — One focused improvement per pass',
    diagramSteps: ['Spot Weak Area', 'Write Targeted Fix', 'Apply in AI Studio', 'Re-test & Save'],
    commonMistakes: [
      'Asking to redesign 10 things at once without checking what broke.',
      'Forgetting to specify "Do NOT remove or break existing working pages."',
    ],
    troubleshootingTip: 'If a new edit accidentally breaks something working, revert/undo to the last working version inside AI Studio immediately.',
    practicalTask: 'Run at least 2 focused improvement prompts on DASH (1 visual/hero upgrade, 1 mobile layout fix).',
  },
  {
    id: 'wf-07',
    order: 7,
    label: 'REPEAT UNTIL FINAL',
    shortLabel: 'Polish & Audit',
    phase: 'build',
    phaseLabel: 'Build & Iterate',
    mappedDay: 9,
    toolName: 'Final Audit Checklist',
    summary: 'Perform a full 11-point pre-publish audit checking links, forms, images, mobile layout, security, and placeholder text.',
    instructions: [
      'Verify all pages open correctly with zero blank screens or 404s.',
      'Click every button and test every form with both empty/wrong input and valid input.',
      'Check desktop (1440px) and mobile (375–390px) for sideways scrolling or clipped text.',
      'Remove all Lorem Ipsum, dummy phone numbers, fake reviews, and copied branding.',
      'Ask ChatGPT for a Final Website Audit Prompt and fix every real issue reported.',
    ],
    diagramLabel: 'Illustrative gate — Pre-publish quality audit',
    diagramSteps: ['Functionality Check', 'Mobile & Images', 'Zero Secrets Check', 'Ready for GitHub'],
    commonMistakes: [
      'Leaving API keys or placeholder "Lorem ipsum" copy inside the final project.',
      'Assuming a nice desktop screenshot means mobile works cleanly.',
    ],
    troubleshootingTip: 'Open Browser DevTools (F12 → Console) and fix any red JavaScript errors before attempting deployment.',
    practicalTask: 'Complete the 11-point pre-publish audit checklist and download your copy.',
  },
  {
    id: 'wf-08',
    order: 8,
    label: 'PUBLISH PROJECT TO GITHUB',
    shortLabel: 'Push GitHub',
    phase: 'publish',
    phaseLabel: 'Publish Live',
    mappedDay: 10,
    toolName: 'GitHub',
    summary: 'Create a GitHub repository, exclude secrets via .gitignore, understand public vs private repos, and push your verified code.',
    instructions: [
      'Open https://github.com and sign up or sign in (email does not have to match AI Studio).',
      'Click "+" → "New repository", give it a clean lowercase name like "dash-website", and choose Public or Private.',
      'Double-check that .env files, API keys, passwords, and node_modules/ are listed in .gitignore.',
      'Use AI Studio’s GitHub export/sync option (or upload/git push locally) to send project files.',
      'Refresh your GitHub repo page and confirm index.html, package.json, and src/ files appear—and NO .env file appears!',
    ],
    diagramLabel: 'Illustrative flow — Safe repository publishing',
    diagramSteps: ['Verify .gitignore', 'Create GitHub Repo', 'Push/Upload Code', 'Confirm No Secrets'],
    commonMistakes: [
      'Accidentally uploading a .env file containing private API keys to a public repo.',
      'Uploading only a single ZIP file instead of the actual folder structure Render needs.',
    ],
    troubleshootingTip: 'If you ever accidentally commit a secret key, revoke/rotate that key IMMEDIATELY on the provider dashboard—deleting the file later does not erase Git history.',
    practicalTask: 'Publish your DASH project to a clean GitHub repository and verify zero secret files exist.',
  },
  {
    id: 'wf-09',
    order: 9,
    label: 'CONNECT GITHUB TO RENDER',
    shortLabel: 'Connect Render',
    phase: 'publish',
    phaseLabel: 'Publish Live',
    mappedDay: 11,
    toolName: 'Render',
    summary: 'Create a Render account, authorize GitHub access, pick the right branch, and match build/start commands to your ACTUAL framework.',
    instructions: [
      'Open https://render.com and sign up or log in (choosing "Sign in with GitHub" makes setup smoother).',
      'Authorize Render to read your selected repository (all repos or only the specific project repo).',
      'Click "New +" → choose "Static Site" (frontend-only HTML/React/Vite) OR "Web Service" (if you have an Express/Node backend server).',
      'Pick the right branch (usually "main") and inspect package.json BEFORE typing Build/Start commands.',
      'Add any required secret environment variables inside Render → Environment (never inside source code).',
    ],
    diagramLabel: 'Illustrative decision — Static Site vs Web Service',
    diagramSteps: ['HTML/Vite Only → Static Site', 'Node/Express API → Web Service', 'Check package.json Scripts', 'Add Env Vars Securely'],
    commonMistakes: [
      'Using one universal build command for every framework (e.g., forgetting whether output folder is dist/ or build/).',
      'Hardcoding API keys into code instead of Render’s Environment Variables panel.',
    ],
    troubleshootingTip: 'Check package.json "scripts": for Vite React frontends, Build is usually "npm install && npm run build" with Publish Dir "dist". For Express + Node servers, Start matches "npm start".',
    practicalTask: 'Connect your GitHub repository to Render and verify every setting against package.json.',
  },
  {
    id: 'wf-10',
    order: 10,
    label: 'DEPLOY WEBSITE',
    shortLabel: 'Deploy Build',
    phase: 'publish',
    phaseLabel: 'Publish Live',
    mappedDay: 11,
    toolName: 'Render Build Logs',
    summary: 'Trigger deployment, read live build logs calmly, fix any error reported, and redeploy until status reports Live.',
    instructions: [
      'Click "Create Web Service" or "Create Static Site" to start your first deployment.',
      'Keep the Logs panel open and watch each step (install dependencies → build → start server).',
      'If a build fails, scroll to the FIRST red error line, copy it (no secrets!), and ask ChatGPT to diagnose it.',
      'Apply the fix in AI Studio / GitHub—Render automatically rebuilds when new commits arrive.',
    ],
    diagramLabel: 'Illustrative cycle — Reading deployment logs',
    diagramSteps: ['Start Deploy', 'Watch Build Logs', 'Fix First Red Error', 'Wait for Live Badge'],
    commonMistakes: [
      'Panicking at yellow warning lines instead of reading the actual red error line.',
      'Forgetting to push the fix to the connected branch on GitHub.',
    ],
    troubleshootingTip: 'Case-sensitive filenames matter on Linux servers (Render): "Header.tsx" and "header.tsx" are treated as DIFFERENT files.',
    practicalTask: 'Read your Render deployment log and confirm the build finishes with a Live status.',
  },
  {
    id: 'wf-11',
    order: 11,
    label: 'GET LIVE WEBSITE URL',
    shortLabel: 'Live URL',
    phase: 'publish',
    phaseLabel: 'Publish Live',
    mappedDay: 11,
    toolName: 'Live Browser Check',
    summary: 'Open your generated Render subdomain (example: https://ekagra-by-paliwa.onrender.com), test on phone & desktop, and know free-tier limits.',
    instructions: [
      'Copy the generated https://*.onrender.com URL shown at the top of your Render service.',
      'Note that URLs like https://ekagra-by-paliwa.onrender.com are Render subdomains, NOT paid custom domains (.com/.in).',
      'Open the live URL on both your laptop and a real mobile phone.',
      'Test every route, button, and form again on the live deployed site.',
    ],
    diagramLabel: 'Illustrative note — Free Render Hosting Caveats',
    diagramSteps: ['Subdomain: *.onrender.com', 'Free Tier May Sleep (~15m)', 'Paid Plans Remove Sleep', 'Custom Domain Bought Separately'],
    commonMistakes: [
      'Promising clients "guaranteed 24/7 instant uptime" on a free sleeping tier.',
      'Forgetting to test the live site on a real phone outside your laptop.',
    ],
    troubleshootingTip: 'If a free Render Web Service feels slow on the very first visit, wait 30–60 seconds for it to wake up from sleep.',
    practicalTask: 'Open your live URL on phone and desktop and verify zero broken links.',
  },
  {
    id: 'wf-12',
    order: 12,
    label: 'PREPARE CUSTOMER DEMO',
    shortLabel: 'Prep Demo',
    phase: 'client',
    phaseLabel: 'Customer Demo',
    mappedDay: 12,
    toolName: 'Demo Kit',
    summary: 'Prepare an honest presentation kit: live URL, screenshots, feature summary, what is included, and what is still a prototype.',
    instructions: [
      'Prepare your working demo URL (open and warmed up beforehand if on free tier).',
      'Take clean screenshots of key pages (Homepage, Key Feature, Mobile View) as backup.',
      'Write 3 honest bullets: (1) What works right now, (2) What still needs content/backend, (3) How it helps their goal.',
      'Be honest about your workflow—never pretend AI tools were not used; focus on planning, customization, and testing.',
    ],
    diagramLabel: 'Illustrative kit — Live Demo vs Screenshot Deck',
    diagramSteps: ['Method A: Live URL Walkthrough', 'Method B: Organized Screenshots', 'Include Honest Limitations', 'Let Customer Test Features'],
    commonMistakes: [
      'Claiming a static screenshot proves a feature actually works.',
      'Hiding unfinished prototype buttons or pretending mock forms send real emails.',
    ],
    troubleshootingTip: 'Warm up your Render link 1 minute before a live call so it opens immediately.',
    practicalTask: 'Prepare a 5-minute demo outline for DASH noting tested features and prototype limits.',
  },
  {
    id: 'wf-13',
    order: 13,
    label: 'UNDERSTAND CUSTOMER REQUIREMENTS',
    shortLabel: 'Requirements',
    phase: 'client',
    phaseLabel: 'Customer Demo',
    mappedDay: 12,
    toolName: 'Discovery Notes',
    summary: 'Ask all 10 structured customer discovery questions and write down every answer BEFORE generating a single line of code.',
    instructions: [
      'Ask what the business/project is, its main purpose, and who will use it.',
      'Confirm required pages, specific features, brand colors, logo, and existing images.',
      'Ask explicitly about backend needs: contact forms, database, login system, or payment integration.',
      'Confirm domain ownership and expected delivery timeline—record answers in writing.',
    ],
    diagramLabel: 'Illustrative checklist — Before Coding Begins',
    diagramSteps: ['Business & Purpose', 'Pages & Features', 'Assets & Backend Needs', 'Timeline Written Down'],
    commonMistakes: [
      'Jumping straight into generating a website before confirming what the customer actually needs.',
      'Under-18 learners agreeing to contracts or payment terms without a parent/guardian.',
    ],
    troubleshootingTip: 'If a customer says "Just make it look nice", share 2–3 clear example layouts and confirm their exact page list first.',
    practicalTask: 'Write out a complete 10-question discovery brief for a fictional local business.',
  },
  {
    id: 'wf-14',
    order: 14,
    label: 'GENERATE CUSTOMER-SPECIFIC PROMPT',
    shortLabel: 'Client Prompt',
    phase: 'client',
    phaseLabel: 'Customer Demo',
    mappedDay: 13,
    toolName: 'ChatGPT (Requirements Analysis)',
    summary: 'Paste the written customer brief into ChatGPT to flag backend requirements and build an honest, scoped AI Studio prompt.',
    instructions: [
      'Return to ChatGPT and paste the customer’s exact written requirements.',
      'Ask ChatGPT to separate frontend-only features from features needing a real backend/API/database.',
      'Review the generated prompt line by line against the customer brief.',
      'Remove unnecessary extra features and confirm the exact scope with the customer.',
    ],
    exampleMessage:
      'ChatGPT, I have received requirements for a website called DASH. The customer wants a modern homepage, product pages, contact section, responsive design and an admin dashboard. Here are the full requirements: [PASTE CUSTOMER REQUIREMENTS]. Analyse these requirements and create a complete professional Google AI Studio Build Mode prompt. Include all pages, features, design instructions, functionality, validation and responsive behaviour. Identify anything that needs a backend or external service. Do not pretend unsupported features are functional.',
    diagramLabel: 'Illustrative step — Brief to Scoped Prompt',
    diagramSteps: ['Paste Written Brief', 'Flag Backend Needs', 'Trim Extra Scope', 'Approve Final Prompt'],
    commonMistakes: [
      'Accepting fake "admin dashboards" or mock login screens that aren’t actually secured.',
      'Adding unrequested features that bloat timeline and break scope.',
    ],
    troubleshootingTip: 'Always tell ChatGPT: "Do NOT pretend unsupported features like email sending or payments are functional—flag them clearly."',
    practicalTask: 'Convert your written discovery brief into a verified customer prompt.',
  },
  {
    id: 'wf-15',
    order: 15,
    label: 'BUILD AND TEST CUSTOMER WEBSITE',
    shortLabel: 'Build Client Site',
    phase: 'client',
    phaseLabel: 'Customer Demo',
    mappedDay: 13,
    toolName: 'Google AI Studio Build Mode',
    summary: 'Repeat the proven build → inspect → ChatGPT improve → test loop, checking every page directly against the customer brief.',
    instructions: [
      'Create a brand-new project in Google AI Studio for the customer website.',
      'Paste the approved customer prompt and generate Version 1.',
      'Compare every generated page against the customer’s written requirements checklist.',
      'Run focused ChatGPT improvement passes, test all buttons/forms on mobile & desktop, and prepare the demo.',
    ],
    diagramLabel: 'Illustrative loop — Customer Build v1 to Demo',
    diagramSteps: ['Build Approved Prompt', 'Compare vs Brief', 'Refine & Bug-Fix', 'Ready for Demo'],
    commonMistakes: [
      'Building the customer site inside your personal DASH test workspace.',
      'Forgetting to swap out sample images, brand names, or dummy contact details.',
    ],
    troubleshootingTip: 'Keep a simple table: Requirement | Built? | Tested on Mobile? | Notes.',
    practicalTask: 'Build and test a complete customer simulation website against its brief.',
  },
  {
    id: 'wf-16',
    order: 16,
    label: 'PRESENT DEMO AND COLLECT FEEDBACK',
    shortLabel: 'Collect Feedback',
    phase: 'handover',
    phaseLabel: 'Approve & Handover',
    mappedDay: 14,
    toolName: 'Live Demo / Notes',
    summary: 'Walk the customer through the live demo, let them test interactively, and separate included revisions from new feature requests.',
    instructions: [
      'Open the working demo URL and walk through Homepage → Key Pages → Working Features → Mobile View.',
      'Let the customer click around and test the important flows themselves.',
      'Write down every requested change cleanly.',
      'Sort feedback into two lists: (A) Included fixes/revisions, (B) New out-of-scope features.',
    ],
    diagramLabel: 'Illustrative triage — Collecting clear feedback',
    diagramSteps: ['Customer Tests Demo', 'Log All Requests', 'Included Revisions', 'New Scope / Future'],
    commonMistakes: [
      'Promising "unlimited revisions" or verbal unclear promises.',
      'Taking feedback casually without writing it down.',
    ],
    troubleshootingTip: 'Reply politely when new features appear: "Happy to add that! Since it wasn’t in our original list, let’s confirm it separately as a Phase 2 item."',
    practicalTask: 'Document a sample feedback log separating must-fix bugs from future ideas.',
  },
  {
    id: 'wf-17',
    order: 17,
    label: 'MAKE APPROVED REVISIONS',
    shortLabel: 'Apply Revisions',
    phase: 'handover',
    phaseLabel: 'Approve & Handover',
    mappedDay: 14,
    toolName: 'ChatGPT + Google AI Studio',
    summary: 'Turn the approved revision list into clean targeted prompts, re-test everything, and get written approval before final handover.',
    instructions: [
      'Send the approved revision list to ChatGPT to generate ONE targeted revision prompt.',
      'Apply the updates inside Google AI Studio without breaking previously working pages.',
      'Re-test every updated page plus desktop and mobile views.',
      'Share the revised demo link and confirm written approval of the final scope.',
    ],
    diagramLabel: 'Illustrative cycle — Scoped Revisions',
    diagramSteps: ['Approved Fix List', 'ChatGPT Edit Prompt', 'AI Studio Update + Test', 'Written Approval'],
    commonMistakes: [
      'Re-deploying revisions without re-testing existing buttons or forms.',
      'Skipping written confirmation before final delivery.',
    ],
    troubleshootingTip: 'Send a concise summary message listing exactly what changed so the customer can verify quickly.',
    practicalTask: 'Draft a polite revision summary and final approval message.',
  },
  {
    id: 'wf-18',
    order: 18,
    label: 'FINAL PUBLISHING AND HANDOVER',
    shortLabel: 'Final Handover',
    phase: 'handover',
    phaseLabel: 'Approve & Handover',
    mappedDay: 15,
    toolName: 'GitHub + Render + Handover Doc',
    summary: 'Deploy the approved version, explain hosting/domain ownership and ongoing costs honestly, and deliver a secure handover document.',
    instructions: [
      'Perform one final security & functionality pass (zero exposed API keys, valid forms, clean links).',
      'Publish the approved code to GitHub and deploy cleanly to Render (or agreed host).',
      'Verify the live URL on desktop and mobile.',
      'Prepare a clear Handover Document covering repo URL, live URL, domain ownership, hosting plan limits/costs, how to update content, and maintenance boundaries.',
      'Transfer account/repository access securely (use collaborator invites—never email raw passwords!).',
    ],
    diagramLabel: 'Illustrative handover — Secure & Honest Closure',
    diagramSteps: ['Final Security Pass', 'Live URL Verified', 'Handover Document', 'Parent/Guardian Review (<18)'],
    commonMistakes: [
      'Sharing account passwords over plain text/WhatsApp instead of proper collaborator invites.',
      'Under-18 learners handling contracts, billing, or payments without a parent or guardian.',
    ],
    troubleshootingTip: 'Always list hosting renewal costs, free-tier sleep limits, and what counts as paid future maintenance in writing.',
    practicalTask: 'Complete a clean professional Handover Document inside Project 3.',
  },
];

export const MASTERCLASS_SETUP_STEPS: MasterclassSetupStep[] = [
  // PART 1 — SETUP (Steps 1-5)
  {
    stepNumber: 1,
    part: 'PART 1 — Setup: Getting Ready',
    title: 'Open Google AI Studio',
    mappedDay: 2,
    toolName: 'Google AI Studio',
    summary: 'Launch your browser, open the official Google AI Studio site, sign in, and tour Build Mode.',
    checklist: [
      'Open Google Chrome or another modern browser.',
      'Search for Google AI Studio and open the official site (https://aistudio.google.com).',
      'Sign in using your Google account and complete any required account setup.',
      'Open Build Mode ("Build" / "Build apps") from the navigation.',
      'Identify where prompts are entered, where files appear, and where the preview loads.',
      'Start a brand-new website project.',
    ],
    importantNotes: [
      'NEVER share your Google password with PRATIBHA, ChatGPT, or anyone else.',
      'PRATIBHA guides you step by step—it cannot directly open or operate your Google AI Studio account for you.',
    ],
    ifSomethingGoesWrong: 'If the interface label changes slightly, look for any option referring to building interactive web apps with live preview, and verify you are logged in on the official aistudio.google.com domain.',
  },
  {
    stepNumber: 2,
    part: 'PART 1 — Setup: Getting Ready',
    title: 'Understand how ChatGPT helps build websites',
    mappedDay: 3,
    toolName: 'ChatGPT',
    summary: 'ChatGPT creates, improves, and refines prompts; Google AI Studio generates and edits the website.',
    checklist: [
      'Open ChatGPT in a separate browser tab (https://chatgpt.com).',
      'Describe all 9 essentials: Website name, Purpose, Target audience, Desired design, Pages, Features, Animations, Colour scheme, and Mobile experience.',
      'Ask ChatGPT to turn your requirements into one complete Google AI Studio Build Mode prompt.',
    ],
    exampleBlock: {
      label: 'Example message to ChatGPT',
      content:
        'Hey ChatGPT, I want to create a professional website named DASH. It should have a modern design, premium animations, a beautiful homepage, a responsive layout and useful features. I want it to look unique and professional, not like a basic template. Give me a complete, detailed prompt that I can paste into Google AI Studio Build Mode to create this website.',
    },
    importantNotes: ['Never paste API keys, OTPs, bank details, or private passwords into ChatGPT.'],
    ifSomethingGoesWrong: 'If the prompt feels too short, ask ChatGPT: "Make this more detailed with exact page sections, color hex codes, responsive mobile layout rules, and interactive button states."',
  },
  {
    stepNumber: 3,
    part: 'PART 1 — Setup: Getting Ready',
    title: 'Generate the first website',
    mappedDay: 4,
    toolName: 'Google AI Studio Build Mode',
    summary: 'Turn your structured prompt into Version 1 and inspect every visible feature.',
    checklist: [
      'Copy the full prompt from ChatGPT.',
      'Return to Google AI Studio Build Mode and paste it into the prompt box.',
      'Start generation and wait for the live website preview.',
      'Explore every page and test visible navigation, buttons, and forms.',
      'Write down missing, basic, or broken functionality.',
    ],
    importantNotes: ['Version 1 is ONLY a starting point—professional websites always require multiple focused refinements.'],
    ifSomethingGoesWrong: 'If generation stops or fails with an error, copy the exact red error message and ask ChatGPT how to fix that specific issue.',
  },
  {
    stepNumber: 4,
    part: 'PART 1 — Setup: Getting Ready',
    title: 'Improve the website using ChatGPT',
    mappedDay: 5,
    toolName: 'ChatGPT + Google AI Studio',
    summary: 'Use an iterative one-group-at-a-time improvement loop.',
    checklist: [
      'Return to ChatGPT and explain specifically what needs improvement.',
      'Copy the focused improvement prompt.',
      'Paste it into your EXISTING Google AI Studio project.',
      'Wait for changes, preview the result, and test thoroughly.',
      'Repeat one focused group at a time until complete.',
    ],
    exampleBlock: {
      label: 'Example improvement request to ChatGPT',
      content:
        'ChatGPT, I have generated my DASH website, but the homepage looks too basic. I want a more premium design, smoother animations, better navigation, a more impressive hero section and a proper mobile layout. Give me a detailed improvement prompt for Google AI Studio.',
    },
    importantNotes: ['Avoid changing everything simultaneously without testing each update first.'],
    ifSomethingGoesWrong: 'If an update breaks a working feature, use AI Studio’s version history/undo and apply a smaller prompt targeting one section at a time.',
  },
  {
    stepNumber: 5,
    part: 'PART 1 — Setup: Getting Ready',
    title: 'Finalise the website',
    mappedDay: 9,
    toolName: 'Audit Checklist',
    summary: 'Complete the 11-point pre-publish verification before creating your GitHub repo.',
    checklist: [
      'All pages open correctly.',
      'Buttons perform their intended actions.',
      'Navigation works cleanly on desktop and mobile.',
      'Forms validate and respond correctly.',
      'Mobile and desktop layouts have zero sideways overflow.',
      'Images load properly.',
      'No placeholder text (Lorem ipsum) remains.',
      'No exposed API keys or passwords.',
      'No broken links.',
      'No false claims or copied branding.',
      'Ask ChatGPT for a Final Website Audit Prompt and apply fixes in AI Studio.',
    ],
    importantNotes: ['Only move to publishing AFTER manual testing passes cleanly.'],
    ifSomethingGoesWrong: 'Press F12 → Console tab in Chrome to spot red JavaScript errors and paste them (without secrets) into ChatGPT for diagnosis.',
  },
  // PART 2 — PUBLISHING (Steps 6-10)
  {
    stepNumber: 6,
    part: 'PART 2 — Publishing the Website',
    title: 'Create a GitHub account',
    mappedDay: 10,
    toolName: 'GitHub',
    summary: 'Set up your online code vault and learn what a repository does.',
    checklist: [
      'Open the official GitHub website (https://github.com).',
      'Sign up or sign in and verify your email if requested.',
      'Understand that a repository ("repo") is your project’s safe online folder with version history.',
      'Create a new repository (or connect directly through AI Studio’s export/GitHub flow).',
    ],
    importantNotes: ['Your GitHub email CAN match your Google account for convenience, but it does not have to.'],
    ifSomethingGoesWrong: 'If a repository name is already taken on your account, add a short suffix like "-v1" or "-web".',
  },
  {
    stepNumber: 7,
    part: 'PART 2 — Publishing the Website',
    title: 'Publish the project to GitHub',
    mappedDay: 10,
    toolName: 'GitHub + .gitignore',
    summary: 'Push clean project files while keeping secrets safely excluded.',
    checklist: [
      'Confirm .env files, API keys, passwords, and secrets are EXCLUDED.',
      'Create/verify a .gitignore file listing .env, .env.local, node_modules/, and local database files.',
      'Understand Public (anyone can view code) vs Private (only you and invited collaborators view code).',
      'Connect or upload your project files, commit, and push.',
      'Refresh the GitHub repo and confirm all code files appear and zero secret files appear.',
    ],
    importantNotes: ['NEVER upload secret credentials to GitHub—even in a private repo when avoidable.'],
    ifSomethingGoesWrong: 'If you accidentally commit a key, rotate/revoke that key immediately in the provider console and remove it properly.',
  },
  {
    stepNumber: 8,
    part: 'PART 2 — Publishing the Website',
    title: 'Create an account on Render',
    mappedDay: 11,
    toolName: 'Render',
    summary: 'Create a hosting account on Render and link your GitHub safely.',
    checklist: [
      'Open the official Render website (https://render.com).',
      'Sign up or log in—choosing "GitHub" sign-in simplifies connecting repositories.',
      'Authorize Render to access your selected GitHub repository.',
      'Locate "New +" inside the Render Dashboard to create a Static Site or Web Service.',
    ],
    importantNotes: ['Your Render email does not technically have to match GitHub, though using the same identity makes management easier.'],
    ifSomethingGoesWrong: 'If your repository doesn’t appear in Render, open GitHub Settings → Applications → Render and grant access to that specific repository.',
  },
  {
    stepNumber: 9,
    part: 'PART 2 — Publishing the Website',
    title: 'Connect GitHub to Render',
    mappedDay: 11,
    toolName: 'Render Deployment Settings',
    summary: 'Match build and start commands to your ACTUAL project framework—never guess blindly.',
    checklist: [
      'Select your GitHub repository and correct branch (commonly "main").',
      'Choose Static Site (frontend-only HTML/Vite/React) OR Web Service (backend Node/Express API).',
      'Check package.json scripts to enter the EXACT build command and start command (no single universal command exists for all frameworks!).',
      'Enter required environment variable names/values securely inside Render → Environment.',
      'Start deployment and monitor live Deployment Logs.',
    ],
    importantNotes: ['Static HTML needs no build step; Vite React typically builds into "dist"; Next.js uses its own build/start scripts; Express backends require a start script. Always check your project’s package.json!'],
    ifSomethingGoesWrong: 'When a build fails, copy the FIRST red error message from Render Logs and use Prompt #13 (Deployment Troubleshooting Request) inside ChatGPT.',
  },
  {
    stepNumber: 10,
    part: 'PART 2 — Publishing the Website',
    title: 'Make the website live',
    mappedDay: 11,
    toolName: 'Live Render URL',
    summary: 'Open your generated Render subdomain, test across devices, and understand free hosting limits.',
    checklist: [
      'Wait for Render to report "Live" / successful deployment.',
      'Open the generated Render URL (realistic example: https://ekagra-by-paliwa.onrender.com).',
      'Understand that *.onrender.com is a Render-provided subdomain, NOT a custom domain like .com or .in.',
      'Test all pages, buttons, and forms on BOTH a phone and a computer.',
      'Fix any problems in code, push to GitHub, and verify redeploy.',
    ],
    importantNotes: [
      'Free hosting limitations: A free Render service may sleep after inactivity or become temporarily slow/unavailable depending on the provider’s current plan. Do NOT promise guaranteed 24/7 uptime on a free plan.',
      'Paid hosting plans (always-on) and custom domains are purchased and configured separately.',
    ],
    ifSomethingGoesWrong: 'If a page returns 404 when refreshing a React route on a Static Site, add a Render Rewrite rule: /* → /index.html.',
  },
  // PART 3 — CUSTOMER PRESENTATION & DELIVERY (Steps 11-17)
  {
    stepNumber: 11,
    part: 'PART 3 — Customer Presentation & Delivery',
    title: 'Understand the customer presentation',
    mappedDay: 12,
    toolName: 'Presentation Kit',
    summary: 'Present finished work honestly—never hide AI assistance or exaggerate what works.',
    checklist: [
      'Working live demo URL.',
      'Clean presentation outline & screenshots of key pages.',
      'Short plain-English feature explanation.',
      'Clear list of what IS included vs what is still a prototype or not yet functional.',
    ],
    importantNotes: ['Do NOT pretend Google AI Studio, ChatGPT, or other tools were not used. Focus honestly on the finished result, customization, testing, and problem-solving.'],
    ifSomethingGoesWrong: 'If something is unfinished, label it honestly as "Prototype / Planned Next Step" rather than pretending it works.',
  },
  {
    stepNumber: 12,
    part: 'PART 3 — Customer Presentation & Delivery',
    title: 'Demonstrate the website',
    mappedDay: 12,
    toolName: 'Live Demo / Screenshots',
    summary: 'Master both Method A (Live Demonstration) and Method B (Screenshot Presentation).',
    checklist: [
      'Method A — Live Demo: Open URL → full-screen → show homepage → navigate pages → demo working features → explain customer value.',
      'Method B — Screenshot Presentation: Capture key pages → organize clearly → send via appropriate channel → offer a live demo link to test.',
    ],
    importantNotes: ['NEVER claim a screenshot proves a feature works. Always let the customer test important functionality interactively.'],
    ifSomethingGoesWrong: 'If your internet slows down during a live call, switch calmly to your backup screenshot slides and share the live link for them to try directly.',
  },
  {
    stepNumber: 13,
    part: 'PART 3 — Customer Presentation & Delivery',
    title: 'Understand customer requirements',
    mappedDay: 12,
    toolName: 'Discovery Checklist',
    summary: 'Ask 10 clear questions and record written answers before generating any code.',
    checklist: [
      'What is your business or project?',
      'What is the main purpose of the website?',
      'Who will use it?',
      'Which pages do you need?',
      'What features do you require?',
      'Do you have a logo, images, and brand colours?',
      'Do you need a contact form?',
      'Do you need a database, login system, or payment integration?',
      'Do you already have a domain?',
      'What is your expected delivery timeline?',
    ],
    importantNotes: ['Write down every answer and confirm it back to the customer before starting development.'],
    ifSomethingGoesWrong: 'If the customer changes requirements mid-build, pause and note them separately as scope additions rather than silently overworking.',
  },
  {
    stepNumber: 14,
    part: 'PART 3 — Customer Presentation & Delivery',
    title: 'Turn customer requirements into a website prompt',
    mappedDay: 13,
    toolName: 'ChatGPT',
    summary: 'Convert written customer notes into a verified, backend-aware Google AI Studio prompt.',
    checklist: [
      'Paste the written requirements into ChatGPT.',
      'Identify backend/external-service requirements honestly.',
      'Review the generated prompt against the customer’s exact brief.',
      'Remove unnecessary extra features and confirm scope.',
      'Paste the finalized prompt into Google AI Studio.',
    ],
    exampleBlock: {
      label: 'Example customer requirement analysis prompt',
      content:
        'ChatGPT, I have received requirements for a website called DASH. The customer wants a modern homepage, product pages, contact section, responsive design and an admin dashboard. Here are the full requirements: [PASTE CUSTOMER REQUIREMENTS]. Analyse these requirements and create a complete professional Google AI Studio Build Mode prompt. Include all pages, features, design instructions, functionality, validation and responsive behaviour. Identify anything that needs a backend or external service. Do not pretend unsupported features are functional.',
    },
    importantNotes: ['Always verify that unsupported backend features are flagged clearly before quoting timelines.'],
    ifSomethingGoesWrong: 'If ChatGPT adds features the customer never asked for, tell it: "Remove all features not listed in the customer brief."',
  },
  {
    stepNumber: 15,
    part: 'PART 3 — Customer Presentation & Delivery',
    title: 'Build the customer website',
    mappedDay: 13,
    toolName: 'Google AI Studio Build Mode',
    summary: 'Apply the same iterative build-improve-test cycle to the approved customer brief.',
    checklist: [
      'Create a new isolated project using the approved prompt.',
      'Generate v1 and inspect every page.',
      'Return to ChatGPT for focused improvements.',
      'Apply edits in AI Studio, test every feature, and fix bugs.',
      'Compare finished pages directly against the customer requirements before scheduling the demo.',
    ],
    importantNotes: ['Keep customer projects separate from practice projects so code and assets stay clean.'],
    ifSomethingGoesWrong: 'If a customer hasn’t supplied photos yet, use clean labelled placeholders until authentic images arrive.',
  },
  {
    stepNumber: 16,
    part: 'PART 3 — Customer Presentation & Delivery',
    title: 'Customer approval and revisions',
    mappedDay: 14,
    toolName: 'Revision Log',
    summary: 'Collect structured feedback, separate included fixes from new features, and obtain written approval.',
    checklist: [
      'Present working demo and let the customer inspect it.',
      'Collect and write down requested changes.',
      'Separate included revisions from new out-of-scope features.',
      'Generate targeted revision prompts via ChatGPT → apply in AI Studio → re-test.',
      'Present the revised version and get written approval of final scope.',
    ],
    importantNotes: ['Never promise unlimited revisions or agree verbally to unclear requirements.'],
    ifSomethingGoesWrong: 'If feedback feels vague ("make it pop"), ask for one specific example website or section they want improved.',
  },
  {
    stepNumber: 17,
    part: 'PART 3 — Customer Presentation & Delivery',
    title: 'Final publishing and handover',
    mappedDay: 15,
    toolName: 'GitHub + Render + Handover Doc',
    summary: 'Launch the approved build, hand over access securely, and document costs & maintenance.',
    checklist: [
      'Final security & functionality audit.',
      'Publish approved code through GitHub & Render (or agreed host) and verify live URL.',
      'Explain domain ownership, hosting responsibilities, free-tier limits, and recurring costs.',
      'Hand over agreed files, repo collaborator access, and handover doc securely.',
      'Explain maintenance and future change process clearly.',
    ],
    importantNotes: [
      'NEVER transfer accounts or credentials insecurely over plain chat messages.',
      'For learners under 18: customer communication, payment collection, contracts, supplier arrangements, and business commitments MUST involve a parent or guardian.',
    ],
    ifSomethingGoesWrong: 'If the customer wants to own the repository directly, use GitHub’s official Transfer Repository flow or add them as an Owner/Collaborator.',
  },
];

export const MASTERCLASS_PROMPT_LIBRARY_14: MasterclassPromptItem[] = [
  {
    id: 'mp-1',
    number: 1,
    title: 'Generating a complete website',
    category: 'Build & Design',
    whenToUse: 'Starting a fresh website project in Google AI Studio Build Mode.',
    editableTemplate: `Build a modern, interactive website called [DASH].
Purpose: [DESCRIBE WHAT THE WEBSITE DOES].
Target Audience: [WHO WILL USE IT].
Pages & Navigation: [Home, Features/Dashboard, About, Contact].
Visual Design: [Unique modern dark navy or crisp light editorial identity, balanced typography, cohesive color palette, clean spacing—avoid generic templates].
Animations & Interaction: [Smooth scroll reveals, subtle hover states, accessible reduced-motion support].
Responsive Design: [Works cleanly on 375px mobile through 1440px desktop with zero sideways scrolling].
Honesty Rule: Do NOT invent fake customer reviews, fake stats, or hardcoded passwords.`,
  },
  {
    id: 'mp-2',
    number: 2,
    title: 'Improving the homepage',
    category: 'Build & Design',
    whenToUse: 'Your first homepage generation feels too plain or generic.',
    editableTemplate: `Upgrade ONLY the homepage visual design and layout hierarchy of [DASH] while keeping all working pages, routes, and buttons intact.
Improve:
1. Hero section with a clear headline, 1-sentence value proposition, crisp CTA button, and clean visual focal point.
2. Section spacing, typography scale, and accessible contrast.
3. Stronger navigation clarity on both desktop and mobile.
Do NOT remove existing working features or add decorative clutter.`,
  },
  {
    id: 'mp-3',
    number: 3,
    title: 'Creating premium animations',
    category: 'Build & Design',
    whenToUse: 'Adding refined, lag-free micro-interactions and transitions.',
    editableTemplate: `Add refined, performance-friendly animations and transitions to [DASH]:
- Smooth hover & active press states on buttons, links, and cards.
- Subtle entrance fade/slide transitions on major page sections.
- Clear keyboard focus-visible rings.
- Respect "@media (prefers-reduced-motion: reduce)" so motion turns off automatically when requested.
Keep animations lightweight so mobile devices stay fast.`,
  },
  {
    id: 'mp-4',
    number: 4,
    title: 'Improving mobile responsiveness',
    category: 'Build & Design',
    whenToUse: 'Fixing cramped cards, cut-off text, or sideways scroll on phones.',
    editableTemplate: `Audit and fix mobile responsiveness across every page of [DASH] down to 375px width:
- Eliminate all horizontal page overflow.
- Stack multi-column grids cleanly into 1 column on small screens.
- Ensure navigation collapses cleanly into a working mobile menu and buttons stay at least 44px tall for touch.
- Keep desktop layout polished and unchanged.`,
  },
  {
    id: 'mp-5',
    number: 5,
    title: 'Building a working contact form',
    category: 'Features & Backend',
    whenToUse: 'Adding an inquiry form with proper validation and honest submission feedback.',
    editableTemplate: `Build a clean Contact / Inquiry form on [DASH] with fields: [Name, Email/Phone, Message].
Requirements:
- Validate required fields and email format inline with helpful error messages.
- Show loading, success, and error states clearly.
- IMPORTANT: If no backend email/API service is connected yet, state honestly in the UI that it is a demo/local submission rather than pretending an email was sent.
- If a backend exists, connect via POST /api/contact with server-side validation.`,
  },
  {
    id: 'mp-6',
    number: 6,
    title: 'Adding a secure login system',
    category: 'Features & Backend',
    whenToUse: 'Adding real user accounts instead of insecure client-side password checks.',
    editableTemplate: `Implement a secure authentication flow for [DASH] on the backend (NEVER store plaintext passwords in frontend code or localStorage):
- Hash passwords on the server using scrypt/argon2/bcrypt with per-user salts.
- Issue signed HTTP-only session cookies with SameSite and Secure flags in production.
- Add register, login, logout, and protected-route middleware returning 401 when unauthenticated.
- Validate all inputs on the server and limit login attempts to prevent brute force.`,
  },
  {
    id: 'mp-7',
    number: 7,
    title: 'Connecting a database',
    category: 'Features & Backend',
    whenToUse: 'Storing real records across refreshes and server restarts.',
    editableTemplate: `Connect persistent server-side database storage for [ENTITY_NAME] inside [DASH]:
- Design clean tables/collections with primary keys and created_at / updated_at timestamps.
- Use parameterized SQL queries or safe ORM methods (never string concatenation).
- Validate input lengths/types on the server before writing.
- Enforce authorization so users can only access their own records.`,
  },
  {
    id: 'mp-8',
    number: 8,
    title: 'Debugging errors',
    category: 'Quality & Launch',
    whenToUse: 'Fixing a runtime crash, broken button, or red console error.',
    editableTemplate: `Help me diagnose and fix this exact error in [DASH] without rewriting unrelated working code:
Error message (no secrets included):
"""
[PASTE EXACT RED ERROR MESSAGE]
"""
Steps to reproduce: I opened [PAGE_NAME] and clicked [ACTION].
Explain the root cause in 2 simple sentences, then apply the smallest clean fix.`,
  },
  {
    id: 'mp-9',
    number: 9,
    title: 'Reviewing website security',
    category: 'Quality & Launch',
    whenToUse: 'Checking for exposed secrets, unsafe HTML, or weak backend rules before publishing.',
    editableTemplate: `Perform a beginner-friendly security review of [DASH]:
1. Check for hardcoded API keys, passwords, tokens, or .env values inside frontend code.
2. Check that .gitignore excludes .env, .env.local, node_modules/, and local database files.
3. Check for unsafe raw HTML injection (dangerouslySetInnerHTML / innerHTML with user input).
4. Check backend routes for missing input validation or missing auth/role checks.
List every real issue found with exact fix steps.`,
  },
  {
    id: 'mp-10',
    number: 10,
    title: 'Preparing a customer-specific website',
    category: 'Client Delivery',
    whenToUse: 'Turning written customer requirements into an approved Build Mode prompt.',
    editableTemplate: `ChatGPT, I have received requirements for a website called [WEBSITE_NAME].
Here are the written customer requirements:
[PASTE CUSTOMER REQUIREMENTS]

Analyse these requirements and produce a complete, professional Google AI Studio Build Mode prompt including:
- Required pages, features, design direction, and mobile responsiveness.
- Form validation and clear empty/error states.
- Explicit identification of anything requiring a backend, database, login, email, or payment integration.
Do NOT invent fake reviews or pretend unsupported features are functional.`,
  },
  {
    id: 'mp-11',
    number: 11,
    title: 'Performing a final website audit',
    category: 'Quality & Launch',
    whenToUse: 'Doing your complete 11-point pre-launch check before GitHub & Render.',
    editableTemplate: `Run a final pre-launch audit on [WEBSITE_NAME] and list pass/fix items for:
- All pages open cleanly and every button works.
- Navigation and forms work smoothly with validation.
- Desktop (1440px) and mobile (375px) layouts have zero overflow.
- All images load, zero Lorem ipsum remains, zero broken links.
- Zero exposed API keys or passwords, and no false claims/copied branding.
Give me a prioritized fix list starting with critical launch blockers.`,
  },
  {
    id: 'mp-12',
    number: 12,
    title: 'Preparing a customer demo',
    category: 'Client Delivery',
    whenToUse: 'Structuring an honest, persuasive live walkthrough or screenshot presentation.',
    editableTemplate: `Create a clear 5-minute customer presentation script for [WEBSITE_NAME]:
Completed & Tested Features: [LIST VERIFIED FEATURES]
Prototype / Pending Items: [LIST HONEST LIMITATIONS]
Include:
1. Exact page-by-page walkthrough order (Live Demo Method A).
2. Key screenshots to capture as backup (Screenshot Method B).
3. An honest note explaining how AI tools assisted planning/building while I handled customization, testing, and deployment.
4. Clear feedback questions to ask the customer.`,
  },
  {
    id: 'mp-13',
    number: 13,
    title: 'Creating a deployment troubleshooting request',
    category: 'Quality & Launch',
    whenToUse: 'A Render deployment failed and you need ChatGPT to decode the build log.',
    editableTemplate: `My deployment on Render failed for [WEBSITE_NAME].
Framework / package.json scripts: [PASTE ONLY "scripts" AND "dependencies" — NO SECRETS]
Service Type Selected: [Static Site / Web Service]
Build Command Used: [COMMAND]
Start Command / Publish Dir: [VALUE]
First Red Error From Render Logs:
"""
[PASTE FIRST ERROR LINES]
"""
Explain what caused this failure in plain English and give exact step-by-step fixes.`,
  },
  {
    id: 'mp-14',
    number: 14,
    title: 'Preparing a professional handover document',
    category: 'Client Delivery',
    whenToUse: 'Wrapping up an approved customer website safely and professionally.',
    editableTemplate: `Draft a concise, professional Website Handover Document for [CLIENT_BUSINESS_NAME]:
- Live Website URL: [https://...]
- GitHub Repository URL: [https://github.com/...]
- Included Pages & Tested Features: [LIST]
- Hosting Plan & Domain Notes: [Explain free-tier sleep limits if applicable, paid always-on option, and domain ownership]
- Secure Access Transfer Instructions: [Collaborator invites—never plain passwords]
- Maintenance & Future Changes Boundary: [What counts as a paid future update]
Add a reminder that under-18 learners require parent/guardian involvement for formal agreements or payments.`,
  },
];

export const MASTERCLASS_PRACTICAL_PROJECTS: MasterclassPracticalProject[] = [
  {
    id: 'project-1-dash',
    number: 1,
    title: 'Project 1: DASH',
    subtitle: 'Build a modern fictional website from scratch using ChatGPT + Google AI Studio',
    goal: 'Apply the Setup & Iteration workflow (Steps 1–5) to plan, generate, refine, and audit your own DASH website.',
    deliverables: [
      'Original planning prompt generated with ChatGPT covering all 9 details.',
      'At least one focused improvement prompt you ran after inspecting v1.',
      'Summary of what you personally tested (pages, buttons, mobile view) and fixed.',
    ],
    evaluationCriteria: [
      'Prompt specifies audience, pages, design, mobile layout, and features (not vague one-liners).',
      'Shows genuine iteration (v1 problem spotted -> targeted improvement prompt -> tested result).',
      'Zero placeholder/fake-claim shortcuts and honest description of limitations.',
    ],
    fields: [
      { key: 'planningPrompt', label: 'Your ChatGPT / AI Studio Planning Prompt for DASH', placeholder: 'Paste the full structured prompt you used to build DASH v1...', multiline: true, minChars: 60 },
      { key: 'improvementPrompt', label: 'Focused Improvement Prompt(s) You Applied', placeholder: 'What looked basic in v1 and what targeted prompt did you run to improve it?', multiline: true, minChars: 40 },
      { key: 'testingNotes', label: 'What You Tested & Fixed (Desktop + Mobile)', placeholder: 'List exact pages, buttons, navigation, forms, and mobile checks you ran...', multiline: true, minChars: 35 },
      { key: 'limitations', label: 'Honest Remaining Limitations / Next Steps', placeholder: 'Note anything still static/prototype or planned for later...', multiline: true, minChars: 15 },
    ],
  },
  {
    id: 'project-2-publish-dash',
    number: 2,
    title: 'Project 2: Publish DASH',
    subtitle: 'Push cleanly to GitHub, deploy through Render, and verify the live URL',
    goal: 'Complete Steps 6–10 safely—protect secrets with .gitignore, match Render commands to your framework, and verify the deployed site.',
    deliverables: [
      'Real GitHub repository URL with zero exposed .env files or keys.',
      'Live deployed URL (e.g., https://ekagra-by-paliwa.onrender.com format).',
      'Exact framework build/start commands verified from package.json.',
      'Honest note on free hosting limitations and mobile verification.',
    ],
    evaluationCriteria: [
      'Valid https://github.com/user/repo URL format and https:// live deployment URL.',
      'Clear confirmation that .env/secrets are ignored and repo contains clean source files.',
      'Correct explanation of Static Site vs Web Service and free-tier sleep/availability caveat.',
    ],
    fields: [
      { key: 'githubRepoUrl', label: 'GitHub Repository URL', placeholder: 'https://github.com/your-username/dash-website', minChars: 20 },
      { key: 'liveUrl', label: 'Live Deployed Website URL (Render or host)', placeholder: 'https://your-dash-site.onrender.com', minChars: 15 },
      { key: 'buildConfig', label: 'Framework, Service Type & Build/Start Commands Used', placeholder: 'e.g. Vite + React · Static Site · Build: npm run build · Publish Dir: dist (checked in package.json)', multiline: true, minChars: 25 },
      { key: 'securityAndMobileCheck', label: 'Security (.gitignore/.env) & Live Phone Test Notes', placeholder: 'Confirm no .env uploaded, how you checked on phone, and any free-tier sleep behavior observed...', multiline: true, minChars: 35 },
    ],
  },
  {
    id: 'project-3-customer-sim',
    number: 3,
    title: 'Project 3: Customer Simulation',
    subtitle: 'Analyse a fictional client brief, build & test the site, present it, and prepare handover',
    goal: 'Execute Steps 11–17 end to end for a fictional small business customer honestly and professionally.',
    customerBrief: {
      businessName: 'Kala Paper Studio',
      businessType: 'Local handmade stationery & notebook workshop',
      city: 'Jaipur (fictional demo brief)',
      goals: [
        'Show handmade notebooks, bookmarks, and custom gift sets clearly on mobile phones.',
        'Allow local customers to send an inquiry about bulk school/event orders.',
        'Look warm, trustworthy, and crafted—not like a cluttered dropshipping store.',
      ],
      requiredPages: ['Home', 'Products / Catalog', 'About Our Craft', 'Contact / Inquiry'],
      mustHaveFeatures: [
        'Clean product category filter (Notebooks, Bookmarks, Gift Sets).',
        'Validated inquiry form (honestly labelled if backend email isn’t connected yet).',
        'Responsive 375px mobile navigation.',
      ],
      brandStyle: 'Warm paper cream/charcoal or deep refined slate with clean typography and zero fake reviews.',
      limitationsToNote: [
        'Online payment gateway is NOT included in Phase 1.',
        'No user login/admin panel required unless scoped as Phase 2.',
        'Product photography should use honest placeholders until real workshop photos arrive.',
      ],
    },
    deliverables: [
      'Requirements analysis identifying frontend vs backend/external needs.',
      'Scoped customer-specific Google AI Studio prompt.',
      'Honest demo presentation summary + revision handling plan.',
      'Complete professional Handover Document (including hosting limits & guardian reminder if <18).',
    ],
    evaluationCriteria: [
      'Correctly identifies payment/email backend boundaries without pretending unsupported features work.',
      'Prompt strictly matches Kala Paper Studio’s scope (no bloated unrequested features).',
      'Handover doc covers live URL/repo transfer, hosting costs/limits, and future maintenance clearly.',
    ],
    fields: [
      { key: 'requirementsAnalysis', label: 'Customer Requirements Analysis (Frontend vs Backend)', placeholder: 'List what works on frontend vs what requires backend/email/payment services...', multiline: true, minChars: 50 },
      { key: 'customerPrompt', label: 'Your Scoped Customer-Specific Build Prompt', placeholder: 'Paste the exact Google AI Studio prompt you wrote for Kala Paper Studio...', multiline: true, minChars: 60 },
      { key: 'demoAndRevisions', label: 'Demo Walkthrough & Feedback/Revision Plan', placeholder: 'How will you present honestly and separate included fixes from Phase 2 requests?', multiline: true, minChars: 40 },
      { key: 'handoverDoc', label: 'Professional Handover Document', placeholder: 'Include repo/URL access transfer, domain/hosting cost notes, maintenance scope, and guardian involvement if under 18...', multiline: true, minChars: 60 },
    ],
  },
];

export const MASTERCLASS_TROUBLESHOOTING_GUIDE: MasterclassTroubleshootingItem[] = [
  {
    id: 'tr-1',
    area: 'Google AI Studio',
    problem: 'I entered my prompt, but only got a text reply instead of a live website preview.',
    likelyCause: 'You are in standard Chat mode instead of Build Mode.',
    stepByStepFix: [
      'Look at the left sidebar in Google AI Studio and select "Build" / "Build apps".',
      'Click "Create new app" / "Start building" to open a project with file explorer + preview pane.',
      'Paste your prompt inside that Build Mode workspace.',
    ],
  },
  {
    id: 'tr-2',
    area: 'ChatGPT Prompts',
    problem: 'My website looks generic and empty after Generation v1.',
    likelyCause: 'The initial prompt lacked concrete page sections, audience, color/typography mood, and mobile rules.',
    stepByStepFix: [
      'Return to ChatGPT and describe specifically what feels basic.',
      'Use Prompt #2 (Improving the homepage) and Prompt #3 (Animations) one at a time.',
      'Add real copy and honest section outlines instead of leaving generic headers.',
    ],
  },
  {
    id: 'tr-3',
    area: 'GitHub',
    problem: 'I accidentally uploaded a .env file or secret API key to GitHub.',
    likelyCause: '.gitignore was missing or didn’t list .env before committing.',
    stepByStepFix: [
      'IMMEDIATELY go to the API provider dashboard and revoke/rotate the leaked key.',
      'Add .env, .env.local, and *.env to your .gitignore file.',
      'Remove the tracked .env file from the repository and generate a brand-new key strictly for Render Environment Variables.',
    ],
  },
  {
    id: 'tr-4',
    area: 'Render Hosting',
    problem: 'Deployment fails with "Build command failed" or "Cannot find module".',
    likelyCause: 'Wrong build/start command for the framework, or a filename casing mismatch on Linux.',
    stepByStepFix: [
      'Open package.json and confirm exact "scripts" (build, start) and framework dependencies.',
      'Scroll to the FIRST red error in Render Logs (ignore harmless yellow warnings).',
      'Check exact file capitalization (e.g., Header.tsx vs header.tsx).',
      'Use Prompt #13 inside ChatGPT with the first red error lines.',
    ],
  },
  {
    id: 'tr-5',
    area: 'Render Hosting',
    problem: 'My free Render site takes 30–60 seconds to open or shows 404 on refresh.',
    likelyCause: 'Free Render Web Services sleep after inactivity; Static Sites need SPA rewrite rules for client routes.',
    stepByStepFix: [
      'Wait 30–60 seconds on the first wake-up visit—always tell demo viewers honestly.',
      'For React/Vite Static Sites, add a Render Rewrite Rule: Source "/*" → Destination "/index.html" (Action: Rewrite).',
      'Upgrade to a paid always-on instance only if a real customer requires 24/7 instant uptime.',
    ],
  },
  {
    id: 'tr-6',
    area: 'Mobile & UI',
    problem: 'The website scrolls sideways or text gets cut off on phones.',
    likelyCause: 'Fixed pixel widths, wide tables, or oversized unwrapping headings.',
    stepByStepFix: [
      'Test in Chrome DevTools → Toggle Device Toolbar (375px–390px width).',
      'Run Prompt #4 (Improving mobile responsiveness) in AI Studio.',
      'Ensure images use max-width: 100% and tables sit inside overflow-x-auto containers.',
    ],
  },
];

export const MASTERCLASS_DOWNLOADABLE_CHECKLISTS: MasterclassChecklistDoc[] = [
  {
    id: 'chk-setup',
    title: 'Setup & Pre-Publish Audit Checklist',
    filename: 'pratibha-setup-and-audit-checklist.md',
    description: 'Check off Steps 1–5 and all 11 pre-launch checks before pushing to GitHub.',
    items: [
      'Official Google AI Studio URL verified (aistudio.google.com) & bookmarked',
      'Build Mode open with prompt box, files, and live preview understood',
      'ChatGPT open in separate tab — ZERO passwords or API keys shared',
      'All 9 website brief details included in initial prompt',
      'Every page opens cleanly with zero blank screens',
      'Every button performs its intended action',
      'Navigation works smoothly on desktop & mobile',
      'Forms validate invalid/empty inputs and show honest responses',
      'Zero horizontal overflow on 375px–390px phone width',
      'All images load properly & zero Lorem ipsum text remains',
      'Zero exposed API keys, passwords, or .env files anywhere in code',
      'No broken links, false claims, or copied branding',
    ],
  },
  {
    id: 'chk-publish',
    title: 'GitHub & Render Deployment Checklist',
    filename: 'pratibha-github-render-checklist.md',
    description: 'Safe publishing guide for Steps 6–10 covering secrets, scripts, and live testing.',
    items: [
      'GitHub repository created (Public vs Private reviewed intentionally)',
      '.gitignore verified to exclude .env, .env.local, node_modules/, local DB files',
      'Project files verified inside GitHub repo (no secret files visible)',
      'Render account connected & authorized to the correct repository + branch',
      'Static Site vs Web Service selected correctly for your framework',
      'Build Command & Start Command matched strictly to package.json',
      'Environment variable secrets entered ONLY inside Render Environment tab',
      'Deployment log reached Live status cleanly',
      'Live *.onrender.com URL tested on both laptop and real phone',
      'Free-tier sleep limitation & custom domain distinction documented honestly',
    ],
  },
  {
    id: 'chk-client',
    title: 'Customer Discovery Questions',
    filename: 'pratibha-customer-discovery-questions.md',
    description: 'Ask and record all 10 answers before generating any customer website.',
    items: [
      'What is your business or project?',
      'What is the main purpose of the website?',
      'Who will use it?',
      'Which pages do you need?',
      'What features do you require?',
      'Do you have a logo, images, and brand colours?',
      'Do you need a contact form?',
      'Do you need a database, login system, or payment integration?',
      'Do you already have a domain?',
      'What is your expected delivery timeline?',
    ],
  },
  {
    id: 'chk-handover',
    title: 'Professional Handover & Safety Checklist',
    filename: 'pratibha-final-handover-checklist.md',
    description: 'Final checklist for Steps 16–17 including ownership, costs, and guardian supervision.',
    items: [
      'All approved revisions applied and re-tested on desktop & mobile',
      'Written customer approval of final scope received',
      'AI assistance honestly disclosed during presentation',
      'Final security pass completed (zero exposed keys/credentials)',
      'Live URL verified after final deployment',
      'Domain ownership & hosting plan costs/limits clearly explained',
      'Repository access transferred securely (collaborator invite, never raw passwords)',
      'Maintenance boundaries & future revision policy documented',
      'Under-18 learners: parent or guardian reviewed communication, agreements, and payments',
    ],
  },
];
