import type {
  GoogleAiStudioWorkflowStep,
  PublicSoftwareOverview,
  SoftwareProjectSpec,
  SoftwareRoadmapStageClient,
  SoftwareRoadmapStageServer,
} from '../../src/lib/softwareMasterclassRules.ts';

export const SOFTWARE_ROADMAP_STAGES: SoftwareRoadmapStageServer[] = [
  {
    id: 'idea',
    order: 1,
    shortLabel: 'IDEA',
    title: 'Software Thinking & Real Problem Discovery',
    summary:
      'Understand how real software applications work under the hood and choose a genuine, solvable problem before writing a single prompt.',
    modules: [
      {
        moduleNumber: 1,
        title: 'Understanding software and how applications work',
        keyTakeaway:
          'Every web app combines three layers: a user interface (UI), application logic/API routes, and persistent data storage.',
      },
      {
        moduleNumber: 2,
        title: 'Finding a real problem worth solving',
        keyTakeaway:
          'Great beginner software removes a repetitive manual task (paper registers, messy WhatsApp orders, missed bookings) for a specific group.',
      },
    ],
    fullLesson: [
      'A website mostly shares information (home, about, contact). Software actually manages work: users enter data, search records, track statuses, calculate totals, sign in with roles, and return later to find their saved state.',
      'Modern web software connects three parts: (1) the frontend screen users click and type into, (2) the backend server that validates rules, protects secrets, and enforces permissions, and (3) a database like Supabase or Firebase that stores records permanently.',
      'Before choosing a tool, observe one concrete workflow around you—a local stationery shop tracking stock on paper, a coaching center tracking attendance, or a clinic losing appointment notes. Interview 2–3 people about what wastes the most time today.',
    ],
    practicalExplanation:
      'Separate "nice-to-have" ideas from painful problems. Write down the exact person using your software, the 1–2 repetitive tasks they hate doing manually, and how you will know the app actually helped.',
    exampleTitle: 'Example: Neighborhood Tailoring & Alteration Shop',
    exampleBody:
      'Problem: Orders are scribbled on loose slips; customers call repeatedly asking if clothes are ready. Software fit: A simple Order & Status Tracker storing customer name, garment measurements, due date, balance due, and status (Received → Stitching → Ready → Delivered).',
    prompts: [
      {
        id: 'idea-p1',
        tool: 'ChatGPT',
        label: 'Problem Discovery & Scope Check Prompt',
        prompt:
          'Act as a practical software mentor for a beginner. I noticed this problem: [describe the manual task]. Who is the main user? List the 3 biggest risks of building something too complicated, then suggest the smallest working version (MVP) of a web application I can build using Google AI Studio.',
      },
      {
        id: 'idea-p2',
        tool: 'ChatGPT',
        label: 'Compare Website vs Software Fit',
        prompt:
          'My idea is: [idea name and short description]. Explain clearly whether this should be a simple informational website or full software with forms, roles, and a database. Break down the frontend screens, backend rules, and database records needed.',
      },
    ],
    assignment: {
      title: 'One-Page Problem Brief',
      instructions: [
        'Pick one real workflow at home, school, or a local small business (no invented hype).',
        'Write down the primary user role, current manual process, and top 3 frustrations.',
        'Define 3 core actions your software must perform on Day 1.',
      ],
      deliverable: 'Short problem brief pasted into your stage notes below.',
    },
    quiz: [
      {
        id: 'idea-q1',
        question: 'What mainly distinguishes software from a basic informational website?',
        options: [
          'Software must use neon animations and 3D backgrounds',
          'Software manages structured user actions, logic, and persistent data',
          'Software can only run without an internet browser',
          'Websites cannot contain any text or buttons',
        ],
        correctIndex: 1,
        explanation:
          'Software focuses on workflows—entering, updating, tracking, calculating, and persisting records securely.',
      },
      {
        id: 'idea-q2',
        question: 'Which layer should enforce permissions and hold private API keys?',
        options: [
          'Inside client-side browser buttons',
          'Inside the backend server',
          'Inside CSS stylesheets',
          'Inside a public README file',
        ],
        correctIndex: 1,
        explanation:
          'The backend server enforces access control and stores private credentials securely out of browser bundles.',
      },
      {
        id: 'idea-q3',
        question: 'What is the best scope for your first version (MVP) built with AI?',
        options: [
          '15 unrelated modules plus a custom social network',
          'The smallest set of core features solving one real task reliably',
          'Only a landing page with no working forms',
          'Copying a giant enterprise ERP feature-for-feature',
        ],
        correctIndex: 1,
        explanation:
          'Starting with a focused MVP lets you generate, test, fix, and deploy a working tool faster.',
      },
    ],
    completionRequirements: [
      'Mark both Modules 1 and 2 reviewed',
      'Draft your one-page problem brief in the assignment notes',
      'Pass the knowledge quiz (2/3 or higher)',
    ],
  },
  {
    id: 'planning',
    order: 2,
    shortLabel: 'PLANNING',
    title: 'Software Requirement Documents & Architecture',
    summary:
      'Turn fuzzy ideas into structured Software Requirement Documents (SRDs) and clear architecture plans before opening Google AI Studio.',
    modules: [
      {
        moduleNumber: 3,
        title: 'Turning an idea into a clear software requirement document',
        keyTakeaway:
          'An SRD lists user roles, screens, exact data fields, status workflows, and what is explicitly out of scope.',
      },
      {
        moduleNumber: 4,
        title: 'Using ChatGPT to plan software architecture and generate detailed prompts',
        keyTakeaway:
          'Use ChatGPT as your architect to catch missing edge cases before asking Google AI Studio to write code.',
      },
    ],
    fullLesson: [
      'Vague prompts produce messy software. When you say "build me an app for my shop," AI guesses your columns, roles, currency, and error handling—often inconsistently.',
      'A crisp Software Requirement Document (SRD) has 6 short sections: (1) Goal & Users, (2) Pages/Screens, (3) Core Data Entities & Fields, (4) User Roles & Permissions, (5) Key Workflows & Edge Cases, and (6) Out-of-Scope items for v1.',
      'Always use ChatGPT to stress-test your SRD first: ask "What edge cases am I missing? What happens on empty states, duplicate entries, invalid inputs, or unauthorized roles?" Then turn the approved SRD into a structured Build Mode prompt.',
    ],
    practicalExplanation:
      'Planning takes 15–20 minutes and saves hours of prompt backtracking later. Keep every table/entity name consistent across your SRD, prompt, and test checklist.',
    exampleTitle: 'Example: SRD Snippet for a Coaching Center Tracker',
    exampleBody:
      'Roles: Admin (manage batches, students, fees) and Teacher (mark attendance, view own batch). Core entities: batches(id, name, timing), students(id, name, batch_id, parent_phone), attendance(id, student_id, date, status). Edge case: prevent marking the same student twice for the same date.',
    prompts: [
      {
        id: 'plan-p1',
        tool: 'ChatGPT',
        label: 'Draft a Complete SRD',
        prompt:
          'Help me write a clean Software Requirement Document (SRD) for [app name], which solves [problem] for [target users]. Include: 1) User roles and permissions, 2) Exact pages/routes, 3) Data entities with field names and types, 4) Main user flows and edge cases (empty states, validation, duplicates), 5) Out-of-scope items for version 1. Keep language beginner-friendly.',
      },
      {
        id: 'plan-p2',
        tool: 'ChatGPT',
        label: 'Stress-Test Edge Cases Before Building',
        prompt:
          'Review this draft SRD for logical gaps, security oversights, missing fields, or confusing screens before I build it in Google AI Studio:\n\n[paste your SRD]',
      },
    ],
    assignment: {
      title: 'Draft Your Version-1 SRD',
      instructions: [
        'Run the Draft SRD prompt with your own app idea.',
        'Trim at least 2 unnecessary features into an "Out of Scope for v1" list.',
        'Define at least 2 data entities with exact field names.',
      ],
      deliverable: 'Your trimmed v1 SRD saved in stage notes.',
    },
    quiz: [
      {
        id: 'plan-q1',
        question: 'Why should an SRD include an "Out of Scope" section?',
        options: [
          'To stop AI from inventing unnecessary features that complicate v1',
          'To make the document longer',
          'To hide bugs from users',
          'Because databases require it',
        ],
        correctIndex: 0,
        explanation:
          'Explicit boundaries prevent scope creep and keep generated apps focused and testable.',
      },
      {
        id: 'plan-q2',
        question: 'Which pair of roles works best for basic business software?',
        options: [
          'Guest and Visitor only',
          'Admin (full management) and Staff/User (scoped daily actions)',
          'One shared anonymous password for everyone',
          'No role checks at all',
        ],
        correctIndex: 1,
        explanation:
          'Separating Admin and Staff permissions protects sensitive actions like pricing, deletes, and reports.',
      },
      {
        id: 'plan-q3',
        question: 'How should you divide work between ChatGPT and Google AI Studio?',
        options: [
          'Use ChatGPT to plan architecture & sharpen prompts; use Google AI Studio to generate and iterate on the app',
          'Only use one random prompt in Google AI Studio without planning',
          'Paste your passwords into ChatGPT for safekeeping',
          'Skip planning and go straight to deployment',
        ],
        correctIndex: 0,
        explanation:
          'Planning and prompt refinement in ChatGPT keeps your Google AI Studio Build Mode iterations clean and predictable.',
      },
    ],
    completionRequirements: [
      'Mark Modules 3 and 4 complete',
      'Save your trimmed v1 SRD in stage notes',
      'Pass the planning quiz (2/3 or higher)',
    ],
  },
  {
    id: 'prompting',
    order: 3,
    shortLabel: 'PROMPTING',
    title: 'Google AI Studio Build Mode & Precision Prompting',
    summary:
      'Master the Google AI Studio Build Mode interface and write structured engineering prompts that produce clean, maintainable software.',
    modules: [
      {
        moduleNumber: 5,
        title: 'Understanding Google AI Studio Build Mode',
        keyTakeaway:
          'Know where the prompt box, live preview, file explorer, console logs, and version history live inside Build Mode.',
      },
    ],
    fullLesson: [
      'Open your browser, navigate to the official Google AI Studio site, sign in with your Google account, and switch to Build Mode. (Never share your Google account password with PRATIBHA or any third party.)',
      'Inside Build Mode, learn four key zones: the prompt input for instructions, the live preview panel to test interactions immediately, the file tree showing generated frontend/backend modules, and the terminal/build output for spotting errors.',
      'High-performing Build Mode prompts specify: (1) App purpose & user roles, (2) Design system (colors, font tone, responsive layout), (3) Pages & navigation, (4) Exact CRUD workflows & validation rules, (5) Empty/loading/error states, and (6) Backend vs storage expectations.',
    ],
    practicalExplanation:
      'External interfaces like Google AI Studio update frequently. Look for equivalent labels like "Build", "Preview", "Files", and "Console/Logs" even if button positions shift.',
    exampleTitle: 'Example: Prompt Structure Template',
    exampleBody:
      'Header: App name & purpose → Roles → Pages & nav → Data model (exact fields) → Workflows & validation → Visual design & accessibility → Explicit constraint ("Do not invent fake stats; include empty and error states").',
    prompts: [
      {
        id: 'prompt-p1',
        tool: 'ChatGPT',
        label: 'Convert SRD into a Master Build Mode Prompt',
        prompt:
          'Turn this Software Requirement Document into one detailed, unambiguous prompt I can paste directly into Google AI Studio Build Mode. Include layout direction, color palette, navigation, exact form fields, validation rules, error/empty states, mobile responsiveness, and strict separation of client UI and backend logic:\n\n[paste your SRD]',
      },
      {
        id: 'prompt-p2',
        tool: 'Google AI Studio',
        label: 'Safe Incremental Feature Update Prompt',
        prompt:
          'Keep all existing working pages, styles, and data untouched. Only add [specific single feature] with: 1) Input validation and clear inline error messages, 2) Loading and empty states, 3) Mobile responsiveness at 375px width. List which files you changed when finished.',
      },
    ],
    assignment: {
      title: 'Write Your Build Mode Prompt',
      instructions: [
        'Use ChatGPT to convert your SRD into a master Build Mode prompt.',
        'Check that it explicitly asks for responsive layouts, validation, and empty states.',
        'Save one follow-up incremental prompt for your second feature.',
      ],
      deliverable: 'Master prompt + one incremental prompt saved in notes.',
    },
    quiz: [
      {
        id: 'prompt-q1',
        question: 'What is the safest way to ask Google AI Studio to add features after generation?',
        options: [
          'Ask for 10 unrelated rewrites in one giant sentence',
          'Request one focused change at a time while instructing AI to preserve working code',
          'Delete the whole project every time a button looks slightly off',
          'Remove all validation to make errors disappear',
        ],
        correctIndex: 1,
        explanation:
          'Small, scoped edits dramatically reduce regressions and make testing straightforward.',
      },
      {
        id: 'prompt-q2',
        question: 'Why should prompts specify empty, loading, and error states?',
        options: [
          'So users always get clear feedback instead of blank screens or crashes',
          'To slow down the app',
          'Only for decoration',
          'Because HTML fails without them',
        ],
        correctIndex: 0,
        explanation:
          'Real software handles zero records, slow networks, and invalid user inputs gracefully.',
      },
    ],
    completionRequirements: [
      'Mark Module 5 complete',
      'Save your master Build Mode prompt in stage notes',
      'Pass the prompting quiz (2/2 or higher)',
    ],
  },
  {
    id: 'building',
    order: 4,
    shortLabel: 'BUILDING',
    title: 'Multi-Page Apps, Dashboards & Core Business Workflows',
    summary:
      'Generate complete multi-page software with clean navigation, dashboards, admin panels, data entry systems, inventory/billing, and bookings.',
    modules: [
      {
        moduleNumber: 6,
        title: 'Creating a complete application using Google AI Studio',
        keyTakeaway: 'Generate a working vertical slice first, then expand page-by-page.',
      },
      {
        moduleNumber: 7,
        title: 'Building multi-page applications and navigation',
        keyTakeaway: 'Keep navigation predictable across desktop sidebars and mobile drawers with clean routes.',
      },
      {
        moduleNumber: 8,
        title: 'Creating dashboards and admin panels',
        keyTakeaway: 'Compute real metrics from actual records—never display fake placeholder numbers.',
      },
      {
        moduleNumber: 11,
        title: 'Creating forms, data entry and management systems',
        keyTakeaway: 'Every form needs clear labels, validation, inline feedback, and edit/delete confirmation.',
      },
      {
        moduleNumber: 12,
        title: 'Building inventory and billing software',
        keyTakeaway: 'Calculate subtotals, tax, discounts, and stock deductions consistently from one source of truth.',
      },
      {
        moduleNumber: 13,
        title: 'Building appointment and booking systems',
        keyTakeaway: 'Prevent double-booking by checking slot availability before saving a confirmed appointment.',
      },
    ],
    fullLesson: [
      'Once Build Mode generates your first application shell, review navigation first: can a new user reach Dashboard, Records, Forms, and Settings without guessing? Check both wide desktop (1440px) and mobile (375px) views.',
      'For Dashboards and Admin Panels, require every summary card and chart to derive directly from stored rows (e.g., total unpaid invoices = sum of invoices where status === "unpaid"). Never leave hardcoded demo metrics labeled as live revenue.',
      'For Forms & Data Systems (Inventory, Billing, Bookings), enforce strict rules: prevent negative stock quantities, round currency properly (e.g., INR ₹ to 2 decimals), check overlapping booking time slots, and ask for in-app confirmation before destructive deletes.',
    ],
    practicalExplanation:
      'Build one complete CRUD flow (Create → Read → Update → Delete) end-to-end before adding secondary pages. If creating a customer works cleanly, duplicating that pattern for products or bookings is fast and reliable.',
    exampleTitle: 'Example: Inventory & Billing Arithmetic Rule',
    exampleBody:
      'Invoice Line Total = qty × unitPrice. Subtotal = sum of line totals. Tax = subtotal × taxRate. Grand Total = subtotal + tax - discount. Deduct stock ONLY after invoice status confirms saved—never on a cancelled draft.',
    prompts: [
      {
        id: 'build-p1',
        tool: 'Google AI Studio',
        label: 'Multi-Page Dashboard & Sidebar Prompt',
        prompt:
          'Add clean multi-page navigation with routes for Dashboard, Records, Billing/Orders, and Settings. On desktop show a collapsible or fixed left sidebar; on mobile show a hamburger drawer with large touch targets. Calculate every Dashboard KPI card dynamically from actual stored records (show 0 and helpful empty state when empty).',
      },
      {
        id: 'build-p2',
        tool: 'Google AI Studio',
        label: 'Safe Forms & CRUD Verification Prompt',
        prompt:
          'Build the Create/Edit form for [entity name] with fields [list fields]. Add inline validation messages (no browser alert popups), prevent negative numbers where invalid, show a confirmation dialog inside the app before deleting a record, and provide search + status filter controls on the list view.',
      },
    ],
    assignment: {
      title: 'Verify One Full CRUD Cycle',
      instructions: [
        'In your Google AI Studio app, create a new record, edit it, filter/search for it, and delete it via confirmation modal.',
        'Record any layout overflow or missing validation message.',
      ],
      deliverable: 'Short log of the CRUD test and any fixes made.',
    },
    quiz: [
      {
        id: 'build-q1',
        question: 'Where should invoice totals and stock deductions be calculated reliably?',
        options: [
          'Hardcoded as static text in the Dashboard',
          'Calculated from actual line items and persisted atomically on confirmation',
          'Estimated visually by the user',
          'Only inside a browser alert',
        ],
        correctIndex: 1,
        explanation:
          'Single-source-of-truth calculations prevent mismatched bills and phantom inventory counts.',
      },
      {
        id: 'build-q2',
        question: 'What prevents double-booking in an appointment system?',
        options: [
          'Using a brighter button color',
          'Checking existing confirmed appointments for overlapping time slots before saving',
          'Allowing unlimited overlapping entries',
          'Hiding the calendar view',
        ],
        correctIndex: 1,
        explanation:
          'Validating time slot conflicts before confirming protects both staff and customers.',
      },
      {
        id: 'build-q3',
        question: 'What should replace browser window.confirm() for deleting records?',
        options: [
          'Deleting instantly without warning',
          'A clear in-app confirmation modal naming the record being deleted',
          'Crashing the form intentionally',
          'Reloading the tab',
        ],
        correctIndex: 1,
        explanation:
          'In-app confirmation modals work consistently in embedded previews and clearly explain consequences.',
      },
    ],
    completionRequirements: [
      'Review Modules 6, 7, 8, 11, 12, and 13',
      'Document one tested Create → Read → Update → Delete flow',
      'Pass the building quiz (2/3 or higher)',
    ],
  },
  {
    id: 'database',
    order: 5,
    shortLabel: 'DATABASE',
    title: 'Login Systems & Persistent Databases (Supabase / Firebase)',
    summary:
      'Add real user registration, role-based login, and persistent relational or document databases so data survives refreshes and devices.',
    modules: [
      {
        moduleNumber: 9,
        title: 'Building login and registration systems',
        keyTakeaway:
          'Hash passwords on the server (or use managed Auth), validate sessions server-side, and never allow public self-signup as Admin/Owner.',
      },
      {
        moduleNumber: 10,
        title: 'Connecting databases using Supabase or Firebase',
        keyTakeaway:
          'Choose Supabase (PostgreSQL tables & foreign keys) for relational apps like billing/inventory, or Firebase Firestore for real-time document collections.',
      },
    ],
    fullLesson: [
      'Browser localStorage is fine for drafts or offline UI settings, NOT for shared accounts, real businesses, or multi-device apps. Clearing browser data erases localStorage completely.',
      'Two beginner-friendly hosted database options: **Supabase** (PostgreSQL SQL tables—great for invoices, orders, customer-to-order relations, and strict constraints) and **Firebase Firestore** (document database with real-time listeners and Firebase Authentication). Both offer free starter tiers, though limits and pricing change over time and require your own account setup.',
      'Authentication rules: NEVER store plaintext passwords, never let a registration request assign `role: "admin"` or `"owner"`, and configure Row-Level Security (Supabase) or Security Rules (Firebase) so User A can never read or modify User B’s private records.',
    ],
    practicalExplanation:
      'Always map your tables/collections on paper first: IDs, relationships (e.g., `orders.customer_id → customers.id`), created timestamps, and `owner_id`/`user_id` ownership columns before connecting credentials.',
    exampleTitle: 'Example: Relational Schema for Appointment Software',
    exampleBody:
      'Table `users` (id, email, role). Table `services` (id, name, duration_min, price_inr). Table `appointments` (id, customer_id, service_id, staff_id, starts_at, ends_at, status, notes). Constraint: every query filters by user ownership unless caller is verified admin.',
    prompts: [
      {
        id: 'db-p1',
        tool: 'ChatGPT',
        label: 'Design Database Schema + Access Rules',
        prompt:
          'Design a beginner-friendly database schema for [app description] using [Supabase PostgreSQL / Firebase Firestore]. Include exact table/collection names, columns/fields, relationships, and clear access rules explaining who can read, create, update, or delete each record.',
      },
      {
        id: 'db-p2',
        tool: 'Google AI Studio',
        label: 'Connect Auth & Role Protection Safely',
        prompt:
          'Add login and registration using [chosen auth provider] with environment variables stored strictly server-side where private. Force all new public signups to role "user". Protect admin routes and mutations on the backend so unauthorized requests return HTTP 401/403.',
      },
    ],
    assignment: {
      title: 'Sketch Your Schema & Permission Matrix',
      instructions: [
        'List 3 tables or collections your software needs.',
        'For each, write who can Create, Read, Update, and Delete records (Guest vs User vs Admin).',
        'Note which external account/credentials are required (without pasting real secrets).',
      ],
      deliverable: 'Schema & permission matrix in stage notes.',
    },
    quiz: [
      {
        id: 'db-q1',
        question: 'Why should real multi-user apps avoid relying only on localStorage?',
        options: [
          'localStorage only lives in one browser, is easily cleared, and cannot enforce shared permissions',
          'localStorage is too expensive',
          'Browsers forbid saving strings in localStorage',
          'Databases cannot store text',
        ],
        correctIndex: 0,
        explanation:
          'Hosted databases provide persistence across devices, backups, and server-side access rules.',
      },
      {
        id: 'db-q2',
        question: 'What is a critical security flaw in public registration endpoints?',
        options: [
          'Requiring a valid email format',
          'Trusting a client-sent role field like role: "admin" or "owner"',
          'Hashing passwords with strong algorithms',
          'Returning 401 for unauthenticated private requests',
        ],
        correctIndex: 1,
        explanation:
          'Public signups must always assign the lowest-privilege role on the server.',
      },
    ],
    completionRequirements: [
      'Review Modules 9 and 10',
      'Save your 3-entity schema and permission matrix',
      'Pass the database quiz (2/2 or higher)',
    ],
  },
  {
    id: 'ai-integration',
    order: 6,
    shortLabel: 'AI INTEGRATION',
    title: 'Gemini AI Features, Chatbots, APIs & Automated Workflows',
    summary:
      'Connect external APIs securely through a backend server, add real Gemini-powered assistants, and build reliable automated workflows.',
    modules: [
      {
        moduleNumber: 14,
        title: 'Building AI-powered chatbots and assistants',
        keyTakeaway:
          'Ground chatbots in your app’s real knowledge base and always provide human escalation for uncertain or sensitive cases.',
      },
      {
        moduleNumber: 15,
        title: 'Connecting APIs securely',
        keyTakeaway:
          'Never embed private API keys in frontend JavaScript—proxy calls through backend endpoints with validation and rate limits.',
      },
      {
        moduleNumber: 16,
        title: 'Adding AI features using Gemini',
        keyTakeaway:
          'Use structured JSON outputs and honest error states when integrating the server-side Gemini SDK.',
      },
      {
        moduleNumber: 17,
        title: 'Building automated workflows',
        keyTakeaway:
          'Combine triggers (new order, overdue invoice, low stock) with clear actions, logs, and human approval checkpoints.',
      },
    ],
    fullLesson: [
      'Calling Gemini or any paid third-party API directly from browser JavaScript exposes your key to anyone opening DevTools. Instead, route every call through your backend (`/api/...`), read keys from `process.env`, validate request size and inputs, and return clear HTTP error codes if a key is missing or rate-limited.',
      'For **AI Chatbots & Assistants** (like customer support), supply a clear system instruction defining allowed scope, attach relevant knowledge-base snippets, cap conversation history length, and build a real "Escalate to Human" ticket button rather than letting AI fabricate refunds or guarantees.',
      'For **Automated Workflows**, keep actions idempotent and transparent: when stock falls below a threshold or an appointment is booked, create a real database notification/task row—and clearly label any external email/WhatsApp integration as requiring verified provider credentials.',
    ],
    practicalExplanation:
      'Never mask a failed API call with fake canned AI responses! Show a transparent message like "AI mentor unavailable — check server configuration or retry shortly" so debugging stays honest.',
    exampleTitle: 'Example: Safe Gemini Backend Flow',
    exampleBody:
      'User submits message → Frontend POST `/api/support-chat` → Server checks auth/PRO access & input length → Server loads FAQ snippet + calls Gemini `ai.interactions.create()` → Server validates response & returns `{ reply, shouldEscalate }` to UI.',
    prompts: [
      {
        id: 'ai-p1',
        tool: 'Google AI Studio',
        label: 'Add Server-Side Gemini Route Prompt',
        prompt:
          'Create a backend Express route POST /api/[feature-name] using the @google/genai SDK (never expose GEMINI_API_KEY in client code). Validate input length, enforce auth/role checks, pass system_instruction and store: false, propagate real error codes to the client without fake fallback AI answers, and return structured JSON.',
      },
      {
        id: 'ai-p2',
        tool: 'ChatGPT',
        label: 'Design an Honest Support Escalation Flow',
        prompt:
          'Design a customer support chatbot workflow for [business type]. List 5 questions the AI can answer directly from our FAQ document, 5 situations requiring mandatory human escalation (refunds, billing disputes, legal/safety), and the database fields needed for conversation history and escalation tickets.',
      },
    ],
    assignment: {
      title: 'Map Your API & Escalation Flow',
      instructions: [
        'Choose one AI feature or automated workflow for your software.',
        'Trace the exact hop: Browser → Backend Route → External API / Gemini → Validation → UI.',
        'List required environment variable names (do NOT enter secret key values).',
      ],
      deliverable: 'API & workflow diagram description in notes.',
    },
    quiz: [
      {
        id: 'ai-q1',
        question: 'Where must GEMINI_API_KEY and other private API keys be stored?',
        options: [
          'Inside server-side environment variables only',
          'Inside React component files',
          'Inside URL query parameters',
          'Hardcoded in GitHub public commits',
        ],
        correctIndex: 0,
        explanation:
          'Server-side environment variables keep credentials out of browser bundles and public repositories.',
      },
      {
        id: 'ai-q2',
        question: 'How should an app respond if a live AI API call fails or hits quota?',
        options: [
          'Show an honest error state and let the user retry or use a non-AI fallback path clearly labeled',
          'Return a fake hardcoded AI response pretending it came from Gemini',
          'Freeze the entire browser tab silently',
          'Delete the user’s input without warning',
        ],
        correctIndex: 0,
        explanation:
          'Honest error propagation builds trust and lets operators fix missing keys or quota limits quickly.',
      },
    ],
    completionRequirements: [
      'Review Modules 14, 15, 16, and 17',
      'Map one safe backend API + AI flow',
      'Pass the AI integration quiz (2/2 or higher)',
    ],
  },
  {
    id: 'testing',
    order: 7,
    shortLabel: 'TESTING',
    title: 'Systematic Testing, Bug Hunting & UI/UX Polish',
    summary:
      'Test every real workflow like an adversarial user, diagnose errors accurately, and polish visual hierarchy, responsiveness, and motion.',
    modules: [
      {
        moduleNumber: 18,
        title: 'Testing applications and finding bugs',
        keyTakeaway:
          'Test happy paths, empty states, bad inputs, mobile viewports, page reloads, and unauthorized requests.',
      },
      {
        moduleNumber: 19,
        title: 'Improving UI, UX, responsiveness and animations',
        keyTakeaway:
          'Fix alignment, contrast, touch target size (40px+), loading feedback, and smooth subtle transitions before adding extra effects.',
      },
    ],
    fullLesson: [
      'Generated code often looks great on the first screenshot while hiding subtle bugs: buttons with no handler, totals that break with zero items, forms allowing blank submissions, or tables overflowing horizontally on phones.',
      'Follow a 5-pass test routine: (1) **Functional pass** — click every button, tab, search, and form; (2) **Edge-case pass** — submit empty text, huge numbers, duplicate names, and weird characters; (3) **Persistence pass** — refresh the page and check data survived; (4) **Access pass** — verify logged-out/free users cannot open restricted routes or APIs; (5) **Responsive pass** — inspect at 375px phone, 768px tablet, and 1440px desktop.',
      'When polishing UI/UX, prioritize clarity over gimmicks: crisp typography hierarchy, WCAG AA contrast, restrained 200ms transitions using `transform`/`opacity`, clear active states, and respecting reduced-motion preferences.',
    ],
    practicalExplanation:
      'When an error appears, copy the EXACT error line, the file/line number, and the 2 steps you took before it happened. Give that to the AI Software Mentor or Google AI Studio instead of writing "it is broken."',
    exampleTitle: 'Example: Good vs Bad Bug Report Prompt',
    exampleBody:
      'Bad: "Save button doesn’t work." Good: "When I click Save Invoice on /invoices with quantity = 0, the console shows TypeError: Cannot read properties of undefined (reading total) in BillingForm.tsx:142. Expected: show inline error saying Quantity must be at least 1."',
    prompts: [
      {
        id: 'test-p1',
        tool: 'Testing / Security',
        label: 'Generate a Complete QA Test Plan',
        prompt:
          'Create a practical QA testing checklist for [app name] covering: happy paths, empty states, invalid inputs, duplicate entries, browser refresh persistence, unauthorized role checks, and 375px mobile layout issues.',
      },
      {
        id: 'test-p2',
        tool: 'Google AI Studio',
        label: 'Surgical Bug Fix Prompt',
        prompt:
          'Fix this exact bug without changing unrelated pages or styles:\n- Steps to reproduce: [steps]\n- Error message: [exact message]\n- Expected behavior: [expected]\nAfter fixing, tell me the root cause and how to verify it.',
      },
    ],
    assignment: {
      title: 'Run a 5-Pass Bug Hunt',
      instructions: [
        'Test your project across desktop and 375px mobile.',
        'Try breaking 2 forms with blank or extreme values.',
        'Log at least 3 concrete improvements or bugs you discovered and fixed.',
      ],
      deliverable: 'Bug hunt log saved in stage notes.',
    },
    quiz: [
      {
        id: 'test-q1',
        question: 'What information helps AI diagnose a software bug fastest?',
        options: [
          'Writing only "fix it please"',
          'Exact error message, steps to reproduce, and expected vs actual behavior',
          'Sending a blurry joke screenshot',
          'Deleting the console logs',
        ],
        correctIndex: 1,
        explanation:
          'Concrete reproduction steps and exact stack/error text pinpoint the root cause immediately.',
      },
      {
        id: 'test-q2',
        question: 'Why should you test mobile viewports (~375px) before handover?',
        options: [
          'Many real customers open software on phones where tables, sidebars, and buttons easily overflow',
          'Mobile screens only support dark mode',
          'Desktop browsers ignore CSS',
          'Google requires 10 animations on mobile',
        ],
        correctIndex: 0,
        explanation:
          'Checking small screens early prevents broken navigation, tiny touch targets, and horizontal clipping.',
      },
    ],
    completionRequirements: [
      'Review Modules 18 and 19',
      'Save a 3-item bug hunt & polish log',
      'Pass the testing quiz (2/2 or higher)',
    ],
  },
  {
    id: 'security',
    order: 8,
    shortLabel: 'SECURITY',
    title: 'Application Security & User Data Protection',
    summary:
      'Protect user privacy, secrets, API routes, and business records using practical security habits built for beginner AI-assisted developers.',
    modules: [
      {
        moduleNumber: 20,
        title: 'Securing applications and protecting user data',
        keyTakeaway:
          'Verify auth and permissions on every backend route, validate inputs, escape untrusted output, and never commit secrets to Git.',
      },
    ],
    fullLesson: [
      'AI makes building fast, which means security checks must never be skipped. Think of 5 essentials: (1) **Secrets** — keep API keys, database URLs, and webhook secrets strictly in server environment variables and `.gitignore` your `.env` file. (2) **Backend Auth & RBAC** — hiding a button in React does NOT protect data; check authentication and role permissions on every `/api/...` route.',
      '(3) **Input Validation** — validate types, min/max lengths, and enums on the server and use parameterized SQL queries to prevent injection. (4) **Safe Rendering** — avoid raw HTML injection (`dangerouslySetInnerHTML`) on user-supplied text and verify uploaded file types/sizes.',
      '(5) **Data Minimization** — collect only the fields your software genuinely needs, especially when students or minors may use the tool, and clearly document backups and deletion.',
    ],
    practicalExplanation:
      'Before deploying any app, try calling your private API endpoint using curl or an incognito tab without logging in. It should return HTTP `401` or `403`, never private data.',
    exampleTitle: 'Example: Pre-Launch Security Spot Check',
    exampleBody:
      'Check: Are `.env` files excluded from Git? Do unauthenticated requests to `/api/admin/*` return 401/403? Are passwords hashed with salt (never plaintext)? Are raw errors stripped of database credentials?',
    prompts: [
      {
        id: 'sec-p1',
        tool: 'Testing / Security',
        label: 'Beginner Security Review Prompt',
        prompt:
          'Audit this backend route/snippet for beginner security issues: hardcoded secrets, missing server-side auth/role checks, unvalidated inputs, SQL injection, unsafe HTML rendering, or leaking private fields to other users. Explain each finding in plain language and suggest the smallest safe fix:\n\n[paste snippet with secrets removed]',
      },
    ],
    assignment: {
      title: 'Complete a 6-Point Security Checklist',
      instructions: [
        'Verify no real keys/passwords appear inside client code or commits.',
        'Test one private endpoint while logged out and confirm it returns 401/403.',
        'Document what personal data your app stores and why.',
      ],
      deliverable: 'Short security check summary in notes.',
    },
    quiz: [
      {
        id: 'sec-q1',
        question: 'If you hide an "Admin Panel" link from free users in React, is the admin data secure?',
        options: [
          'Yes, hiding a link blocks hackers automatically',
          'No — anyone can call the backend URL directly unless the server verifies auth & role',
          'Yes, if the link is colored dark grey',
          'Only on desktop Chrome',
        ],
        correctIndex: 1,
        explanation:
          'True security always enforces authorization inside backend endpoints and database rules.',
      },
      {
        id: 'sec-q2',
        question: 'What should you do if you accidentally commit an API key to a public GitHub repo?',
        options: [
          'Just ignore it',
          'Revoke/rotate the key immediately, remove it from code, and load the new key via env variables',
          'Change the font color',
          'Rename the variable slightly',
        ],
        correctIndex: 1,
        explanation:
          'Exposed keys can be scraped within seconds; rotating/revoking immediately is essential.',
      },
    ],
    completionRequirements: [
      'Review Module 20',
      'Save your 6-point security check summary',
      'Pass the security quiz (2/2 or higher)',
    ],
  },
  {
    id: 'deployment',
    order: 9,
    shortLabel: 'DEPLOYMENT',
    title: 'GitHub, Render Deployment & Live Verification',
    summary:
      'Prepare your production build, push cleanly to GitHub, deploy to Render or a suitable platform, and test the live environment thoroughly.',
    modules: [
      {
        moduleNumber: 21,
        title: 'Publishing projects using GitHub and Render or suitable alternatives',
        keyTakeaway:
          'Connect a clean GitHub repository, configure production build/start commands and environment variables, and verify the live URL end-to-end.',
      },
    ],
    fullLesson: [
      'Local preview ≠ deployed production software. Before publishing, verify `npm run build` succeeds locally with zero TypeScript errors, confirm `.env` and local database files are listed in `.gitignore`, and write a clean `.env.example` documenting required variable names (never real secret values).',
      'Common beginner deployment workflow: (1) Push code to a **GitHub** repository (private if containing business logic). (2) On **Render** (or alternatives like Railway, Fly.io, Vercel for frontend-only/serverless apps), connect your GitHub repo. (3) Set Build Command (`npm run build`), Start Command (`npm start`), and add real environment variables (`GEMINI_API_KEY`, database URL, etc.) in the platform dashboard.',
      'Important transparency: Hosting platforms change free-tier limits, sleep behavior, and persistent disk rules regularly. SQLite files on ephemeral containers reset on restart—use hosted PostgreSQL (e.g., Supabase or Render Postgres) or Firestore for production data that must persist across deploys!',
    ],
    practicalExplanation:
      'Never tell a client a project is "live and ready" just because deployment started. Open the live URL in an incognito window on both desktop and phone, sign up, create a record, refresh, and confirm persistence.',
    exampleTitle: 'Example: Production Pre-Flight Env Checklist',
    exampleBody:
      '`.env.example`: `PORT=3000`, `NODE_ENV=production`, `DATABASE_URL=`, `GEMINI_API_KEY=`, `SESSION_SECRET=`. Never commit actual values—enter them directly inside Render Environment Settings.',
    prompts: [
      {
        id: 'dep-p1',
        tool: 'ChatGPT',
        label: 'Prepare Deployment Checklist for My Stack',
        prompt:
          'Give me a beginner-friendly deployment checklist to publish a [React + Express / Next.js] app using GitHub and Render. Include build command, start command, environment variable names to configure, persistent database advice, and 5 checks to run on the live URL afterward.',
      },
    ],
    assignment: {
      title: 'Deployment Readiness Plan',
      instructions: [
        'Write your exact Build Command, Start Command, and `.env.example` variable names.',
        'List whether your app uses ephemeral storage or a persistent hosted database.',
        'Note any external accounts or billing limits that must be verified before launch.',
      ],
      deliverable: 'Deployment readiness plan saved in notes.',
    },
    quiz: [
      {
        id: 'dep-q1',
        question: 'Why should `.env` files with real secrets NOT be pushed to GitHub?',
        options: [
          'They expose API keys and database passwords to anyone with repo access',
          'GitHub cannot store text files',
          'They break CSS styling',
          'Render ignores environment settings',
        ],
        correctIndex: 0,
        explanation:
          'Always commit `.env.example` with blank placeholders and enter real values in the host’s secret manager.',
      },
      {
        id: 'dep-q2',
        question: 'Why is a local SQLite file risky on ephemeral free-tier cloud servers?',
        options: [
          'Local disk storage can reset during redeploys or restarts unless backed by a persistent disk or hosted DB',
          'SQLite cannot hold integers',
          'SQLite only works on Tuesdays',
          'Browsers block SQLite servers',
        ],
        correctIndex: 0,
        explanation:
          'Production multi-user apps should use managed persistent databases like Supabase PostgreSQL or Firestore.',
      },
    ],
    completionRequirements: [
      'Review Module 21',
      'Save your deployment readiness plan',
      'Pass the deployment quiz (2/2 or higher)',
    ],
  },
  {
    id: 'final-project',
    order: 10,
    shortLabel: 'FINAL PROJECT',
    title: 'Demonstration, Documentation & Project Handover',
    summary:
      'Deliver a trustworthy live demo, write plain-language user documentation, and hand over accounts and code responsibly.',
    modules: [
      {
        moduleNumber: 22,
        title: 'Preparing a demonstration and handing over a completed project',
        keyTakeaway:
          'Great handover pairs a 3-minute workflow demo, honest limitations list, admin credentials transfer guide, and maintenance plan.',
      },
    ],
    fullLesson: [
      'Building software is only 80% of the job. Stakeholders trust builders who demonstrate real flows calmly, explain limitations honestly, and deliver maintainable documentation.',
      'Structure your **3-minute live demo**: (1) State the original problem in 20 seconds, (2) Walk through the primary happy path (create → track → update → report), (3) Show role separation & validation working cleanly, (4) Show the mobile view, and (5) Share known limitations or next-version ideas honestly.',
      'Include a **Handover Packet**: live URL (only if genuinely deployed!), GitHub repo ownership guide, list of required third-party accounts (hosting, database, API billing), environment variable checklist, basic troubleshooting steps, and data backup schedule. Never promise "100% bug-free forever" or hold a client’s accounts hostage under your personal password.',
    ],
    practicalExplanation:
      'Before any client handover, rotate temporary test passwords, delete dummy test records carefully (never in front of live customer data), and confirm an adult/guardian is involved for minors handling real client agreements or payments.',
    exampleTitle: 'Example: Clean Handover Summary',
    exampleBody:
      'Includes: Project Scope Delivered • Known v1 Limits • Required External Services & Free-Tier Notes • How to Add/Disable Staff Accounts • How to Export/Backup Data • 30-Day Support Scope.',
    prompts: [
      {
        id: 'fin-p1',
        tool: 'ChatGPT',
        label: 'Draft Demo Script & Client Handover Doc',
        prompt:
          'Help me write a clear 3-minute demonstration script and a plain-language handover checklist for my software project [name + main features]. Include: what to show in order, required external accounts/keys to transfer, honest v1 limitations, and a short FAQ for non-technical users.',
      },
    ],
    assignment: {
      title: 'Prepare Your Final Handover Packet',
      instructions: [
        'Choose one of Projects A–E below as your capstone software build.',
        'Draft your 3-minute demo flow and honest limitations list.',
        'Record whether the app is local prototype or deployed live (never claim deployed unless verified).',
      ],
      deliverable: 'Capstone handover packet saved in stage notes.',
    },
    quiz: [
      {
        id: 'fin-q1',
        question: 'What belongs in an honest project handover document?',
        options: [
          'Delivered features, required external accounts, honest v1 limitations, and basic maintenance steps',
          'A guarantee that the software can never have any bugs or downtime',
          'Your personal Google account password',
          'Claims that fake integrations are live',
        ],
        correctIndex: 0,
        explanation:
          'Clear scope, ownership instructions, and honest limitations build long-term trust.',
      },
      {
        id: 'fin-q2',
        question: 'Who should handle real-world business agreements or payment setup if the student is a minor?',
        options: [
          'A parent, guardian, or authorized adult',
          'An anonymous stranger online',
          'Nobody — ignore eligibility rules',
          'A chatbot automatically',
        ],
        correctIndex: 0,
        explanation:
          'Real-world contracts, billing accounts, and commercial launches require appropriate adult involvement.',
      },
    ],
    completionRequirements: [
      'Review Module 22',
      'Save your final handover packet notes',
      'Pass the final quiz (2/2 or higher)',
    ],
  },
];

export const SOFTWARE_PROJECTS_A_TO_E: SoftwareProjectSpec[] = [
  {
    id: 'project-a',
    code: 'Project A',
    title: 'Business Management Software',
    subtitle: 'Customers, inventory, billing, sales reports & role-based staff panel',
    difficulty: 'Intermediate',
    estimatedHours: '10–14 hrs',
    imageKey: 'business',
    coreFeatures: [
      'Dashboard calculated dynamically from live records',
      'Customer records with search & history',
      'Inventory tracking with low-stock warnings',
      'Invoice/billing generator with tax & discount math',
      'Sales reports (daily/monthly summary & CSV export)',
      'Admin and staff role separation',
    ],
    externalSetup: [
      'Google AI Studio account (Build Mode)',
      'Hosted database recommended for multi-device use (Supabase PostgreSQL or Firebase Firestore)',
      'GitHub + Render account for deployment',
    ],
    architectureSummary:
      'Relational schema connecting customers, products, invoices, invoice_items, and users (roles: admin | staff). Staff can create invoices and look up customers; only admin can edit product pricing, adjust stock manually, or delete invoices.',
    buildSteps: [
      'Draft SRD in ChatGPT defining INR currency formatting, stock deduction rules, and Admin vs Staff permissions.',
      'Generate the base dashboard + navigation + empty states in Google AI Studio Build Mode.',
      'Add Customers & Inventory CRUD with validation (no negative prices/stock).',
      'Add Billing/Invoices page that computes subtotal, tax, discount, and grand total from real line items.',
      'Connect backend database + authentication with role-based route protection.',
      'Build Sales Report filters and safe CSV export, then run the 5-pass test checklist.',
    ],
    starterPrompt:
      'Build a Business Management Software web app called "LedgerDesk". Use a clean dark-navy and cyan/violet dashboard UI. Include Admin and Staff roles (server-verified). Pages: Dashboard (real computed KPIs only), Customers, Inventory (low-stock flags, no negative qty), Billing/Invoices (line items, subtotal, tax, discount, status: Paid/Unpaid), Sales Reports (date filter + CSV export), and Settings. Include form validation, empty states, in-app delete confirmations, and mobile-responsive sidebar.',
    testingChecklist: [
      'Creating an invoice deducts product stock accurately',
      'Cancelling or deleting an invoice follows your stock restore rule',
      'Staff role cannot delete historical invoices or access admin settings',
      'Sales report totals match the sum of Paid invoices exactly',
      '375px mobile tables scroll cleanly without breaking layout',
    ],
    handoverNote:
      'Clearly document that GST/tax calculation presets are educational/configurable templates and should be verified with a qualified accountant for real commercial billing.',
  },
  {
    id: 'project-b',
    code: 'Project B',
    title: 'AI Customer Support System',
    subtitle: 'Knowledge-base chatbot, escalation workflow & conversation history',
    difficulty: 'Intermediate',
    estimatedHours: '8–12 hrs',
    imageKey: 'support',
    coreFeatures: [
      'AI chatbot grounded in your editable knowledge base',
      'Knowledge base manager (FAQs, policies, product guides)',
      'Customer question submission & topic tagging',
      'Human support escalation ticket queue',
      'Full conversation history per ticket',
    ],
    externalSetup: [
      'Google AI Studio account (Build Mode)',
      'Server-side GEMINI_API_KEY configured via environment variable',
      'Database for tickets, knowledge articles, and chat logs',
    ],
    architectureSummary:
      'Backend chat route receives user message, fetches matching FAQ entries from the knowledge base, calls Gemini with strict grounding instructions, logs both messages to conversation_history, and triggers a real escalation flag when confidence is low or user asks for a human.',
    buildSteps: [
      'Create a realistic FAQ/policy dataset for one fictional business (e.g., campus print shop or gadget repair center).',
      'Build the Knowledge Base CRUD page where admins add/edit/remove articles.',
      'Build the Customer Chat UI with a visible "Talk to Human Support" button.',
      'Implement a backend `/api/support/chat` route calling Gemini using ONLY retrieved FAQ text.',
      'Add an Admin Ticket Queue showing escalated conversations, status (Open → In Review → Resolved), and reply notes.',
    ],
    starterPrompt:
      'Build an AI Customer Support System web app with: 1) Customer Chat window with a visible "Escalate to Human" button, 2) Admin Knowledge Base editor (title, category, answer text), 3) Escalated Tickets queue (status: Open, In Review, Resolved), 4) Conversation history view. Put the Gemini AI call strictly on a backend POST /api/support/chat route using GEMINI_API_KEY from process.env. If the answer is not in the knowledge base or the API fails, honestly inform the user and offer human escalation (no fabricated replies).',
    testingChecklist: [
      'Questions covered by the knowledge base get accurate grounded answers',
      'Out-of-scope questions trigger honest uncertainty + escalation suggestion',
      'Clicking "Escalate to Human" creates a visible ticket in Admin Queue',
      'Conversation history persists across refreshes',
      'Missing API key displays an honest error without exposing secrets',
    ],
    handoverNote:
      'Remind users that automated email/SMS notifications to support staff require external provider credentials (e.g., SMTP/Resend/Twilio) and should be labeled clearly if not connected.',
  },
  {
    id: 'project-c',
    code: 'Project C',
    title: 'Appointment Management Software',
    subtitle: 'Customer bookings, slot calendar, status tracking & admin dashboard',
    difficulty: 'Intermediate',
    estimatedHours: '8–10 hrs',
    imageKey: 'booking',
    coreFeatures: [
      'Public/customer appointment booking form',
      'Customer contact & service selection details',
      'Interactive calendar / daily agenda view',
      'Status tracking (Pending → Confirmed → Completed → Cancelled)',
      'Admin dashboard with double-booking prevention',
    ],
    externalSetup: [
      'Google AI Studio account (Build Mode)',
      'Persistent database (Supabase or Firebase) for bookings & staff hours',
      'Optional external email/calendar integration (requires separate OAuth/API setup)',
    ],
    architectureSummary:
      'Stores services (duration, price), working_hours, and appointments (start_time, end_time, status). Server-side validation checks overlapping non-cancelled bookings before inserting or rescheduling any slot.',
    buildSteps: [
      'Define services, durations (e.g., 30m, 45m), and working days in ChatGPT.',
      'Build the booking form with dynamic available time slots.',
      'Add server-side conflict detection preventing two confirmed bookings on the same slot.',
      'Build the Calendar/Agenda view and Admin Status controls.',
      'Add customer search and cancellation reason logging.',
    ],
    starterPrompt:
      'Build an Appointment Management Software app for a small clinic or studio. Features: 1) Booking form (customer name, phone/email, service, date, available time slot), 2) Services manager (name, duration in minutes, price), 3) Calendar/daily schedule view, 4) Status workflow (Pending, Confirmed, Completed, Cancelled), 5) Admin dashboard with today’s count and conflict-free slot validation on the backend so double-booking is impossible. Include mobile layout and empty states.',
    testingChecklist: [
      'Attempting to book an already confirmed slot is rejected cleanly',
      'Cancelling a booking frees that time slot for new requests',
      'Date/timezone formatting stays consistent across refresh',
      'Past dates cannot be newly booked',
      'Status transitions update dashboard counters immediately',
    ],
    handoverNote:
      'Automated WhatsApp/SMS reminders are NOT built-in unless connected to a verified messaging provider account.',
  },
  {
    id: 'project-d',
    code: 'Project D',
    title: 'Student Learning Management System',
    subtitle: 'Student dashboard, structured courses, progress tracking, quizzes & admin panel',
    difficulty: 'Intermediate–Advanced',
    estimatedHours: '12–16 hrs',
    imageKey: 'lms',
    coreFeatures: [
      'Student dashboard showing enrolled courses & next lesson',
      'Course and ordered lesson modules',
      'Persistent lesson completion & progress bars',
      'Server-graded quizzes with explanations',
      'Admin controls to create/publish courses and inspect quiz results',
    ],
    externalSetup: [
      'Google AI Studio account (Build Mode)',
      'Hosted database + Auth (separate Student & Admin roles)',
      'GitHub + Render for deployment',
    ],
    architectureSummary:
      'Tables: users (role: student | admin), courses, lessons, quiz_questions (correct_index kept server-side), lesson_progress, and quiz_attempts. Server grades quizzes before returning explanations.',
    buildSteps: [
      'Design course → lesson → quiz relationships with student ownership keys.',
      'Build the Student Dashboard computing progress purely from completed lessons/total lessons.',
      'Build the Lesson Viewer with Mark Complete toggle and Prev/Next controls.',
      'Add server-graded Quiz runner hiding correct answers until submission.',
      'Build the Admin Panel to create/edit/publish courses safely (no public admin signup).',
    ],
    starterPrompt:
      'Build a Student Learning Management System (LMS) with separate Student and Admin roles enforced on the backend. Student views: Dashboard (real progress % from completed lessons), Course Catalog, Lesson Viewer (Mark Complete), and Quiz runner (graded on the server — never send correctIndex before submission). Admin views: Create/Edit/Publish Courses & Lessons, manage Quiz questions, and view learner completion table. Include dark-navy responsive design, inline validation, and empty states.',
    testingChecklist: [
      'Students cannot access Admin course-editing APIs (returns 403)',
      'Quiz answers are not visible in network payload before submitting',
      'Progress percentages match exact completed / total lessons',
      'Draft courses stay hidden from Student catalog',
      'Data survives full logout/login cycle',
    ],
    handoverNote:
      'If video hosting is added later, use a dedicated video host/storage bucket rather than committing large video files into Git.',
  },
  {
    id: 'project-e',
    code: 'Project E',
    title: 'Custom AI Application (Capstone)',
    subtitle: 'Pick your own problem, plan, build with Google AI Studio, test & deploy',
    difficulty: 'Capstone',
    estimatedHours: '12–20 hrs',
    imageKey: 'custom',
    coreFeatures: [
      'Real user problem chosen and validated by you',
      'Complete SRD + database schema + security plan',
      'Full working app built iteratively in Google AI Studio',
      'Genuine backend AI integration (Gemini) with error states',
      'Tested live deployment + honest 3-minute handover demo',
    ],
    externalSetup: [
      'Google AI Studio account + Gemini API key on server',
      'Database & Auth provider suited to your app',
      'GitHub + Render (or equivalent) deployment account',
    ],
    architectureSummary:
      'Custom architecture planned by the student with feedback from the AI Software Development Mentor. Must include clear user roles, input validation, persistent data, honest AI error handling, and documented external dependencies.',
    buildSteps: [
      'Identify a real local problem and draft a 1-page problem brief.',
      'Use the AI Software Development Mentor to review your SRD and database schema.',
      'Generate your MVP in Google AI Studio and iterate one feature at a time.',
      'Integrate Gemini on a protected backend route with real error handling.',
      'Run the 5-pass test routine and 6-point security check.',
      'Push to GitHub, deploy to Render (if ready), verify the live URL, and record your demo handover.',
    ],
    starterPrompt:
      'Use my approved SRD below to build [Your Custom App Name] in Google AI Studio Build Mode. Include: clean responsive navigation, persistent data workflow, server-side validation, one Gemini AI backend route using process.env.GEMINI_API_KEY (never in client code), loading/empty/error states, and zero fake telemetry or fabricated stats:\n\n[paste your approved SRD]',
    testingChecklist: [
      'Solves a real problem cleanly from start to finish',
      'Zero broken buttons, dead tabs, or placeholder lorem ipsum',
      'No secrets exposed in client code or Git repository',
      'All incomplete/external integrations are honestly labeled',
      'Handover packet clearly states whether running locally or deployed live',
    ],
    handoverNote:
      'Only claim your project is live after testing the deployed public URL in an incognito browser across both desktop and mobile.',
  },
];

export const GOOGLE_AI_STUDIO_WORKFLOW_15: GoogleAiStudioWorkflowStep[] = [
  {
    stepNumber: 1,
    title: 'Open Google AI Studio',
    action: 'Open your browser and visit the official Google AI Studio website.',
    whatToCheck: 'Verify the official domain before signing in. Never share your password with anyone.',
  },
  {
    stepNumber: 2,
    title: 'Sign in and open Build Mode',
    action: 'Sign in with your Google account, complete any required onboarding prompts, and switch to Build Mode.',
    whatToCheck: 'Confirm you are starting a fresh project unless intentionally editing an existing build.',
    externalNote: 'Google AI Studio UI labels and free-tier quotas may change over time.',
  },
  {
    stepNumber: 3,
    title: 'Understand the project interface',
    action: 'Locate the prompt box, live app preview, file tree explorer, and console/build output logs.',
    whatToCheck: 'Knowing where logs appear lets you copy exact errors instead of guessing.',
  },
  {
    stepNumber: 4,
    title: 'Use ChatGPT to prepare a detailed prompt',
    action: 'Feed your problem brief and SRD into ChatGPT to generate one structured Build Mode prompt.',
    whatToCheck: 'Confirm it lists roles, pages, exact fields, validation rules, and mobile responsiveness.',
  },
  {
    stepNumber: 5,
    title: 'Paste the prompt into Google AI Studio',
    action: 'Copy the refined prompt cleanly into Build Mode and review it once for missing constraints.',
    whatToCheck: 'Do not paste real passwords, private customer data, or secret API keys into prompts.',
  },
  {
    stepNumber: 6,
    title: 'Generate the initial application',
    action: 'Start generation and wait for the initial project files and preview build to finish.',
    whatToCheck: 'Let generation complete before clicking around or sending follow-up edits.',
  },
  {
    stepNumber: 7,
    title: 'Review the generated result',
    action: 'Click every nav link, open every page, inspect mobile layout, and note missing logic or visual bugs.',
    whatToCheck: 'Check whether numbers/charts are wired to real state or just static placeholders.',
  },
  {
    stepNumber: 8,
    title: 'Ask AI to add or improve specific features',
    action: 'Send small, scoped prompts—one feature or fix per turn—while preserving working pages.',
    whatToCheck: 'Review the summary of modified files after each update.',
  },
  {
    stepNumber: 9,
    title: 'Test every important function',
    action: 'Test Create, Read, Update, Delete, search, filters, role restrictions, empty states, and invalid inputs.',
    whatToCheck: 'Verify page refresh keeps data if connected to persistent storage.',
  },
  {
    stepNumber: 10,
    title: 'Fix errors and repeat testing',
    action: 'Copy exact console/build error messages into the AI Software Mentor or Build Mode to diagnose and fix root causes.',
    whatToCheck: 'Re-test both the fixed action and neighboring features after every patch.',
  },
  {
    stepNumber: 11,
    title: 'Connect a database or API when needed',
    action: 'Create your Supabase/Firebase project or server-side API credentials and configure environment variables.',
    whatToCheck: 'Keep private keys strictly on the backend server—never in frontend JavaScript.',
    externalNote: 'External providers require their own accounts and may have usage/billing limits.',
  },
  {
    stepNumber: 12,
    title: 'Prepare the project for deployment',
    action: 'Run production build checks, add `.env.example`, confirm `.env` is ignored by Git, and check start scripts.',
    whatToCheck: 'Zero TypeScript/build errors before pushing.',
  },
  {
    stepNumber: 13,
    title: 'Publish through GitHub and Render (or alternative)',
    action: 'Push your code to GitHub, connect the repo on Render/Railway/Fly.io/Vercel, set build/start commands and env vars.',
    whatToCheck: 'Ensure production storage uses a persistent database instead of ephemeral container files.',
    externalNote: 'Hosting plans, build steps, and dashboard layouts vary by provider and evolve regularly.',
  },
  {
    stepNumber: 14,
    title: 'Test the deployed application',
    action: 'Open the live URL in an incognito browser on desktop and phone and verify end-to-end flows.',
    whatToCheck: 'Verify auth routes reject unauthenticated requests with 401/403.',
  },
  {
    stepNumber: 15,
    title: 'Prepare final demonstration and project handover',
    action: 'Write a 3-minute demo script, document required accounts, known v1 limits, and backup steps.',
    whatToCheck: 'Only mark integrations/deployments "live" after genuinely verifying them.',
  },
];

export const PUBLIC_SOFTWARE_OVERVIEW: PublicSoftwareOverview = {
  courseId: 'ai-software-builder-masterclass',
  title: 'AI Software Builder Masterclass',
  subtitle: 'From Idea to Working Software — Powered by Google AI Studio',
  description:
    'A practical, project-based PRO software engineering academy that teaches you how to plan, prompt, build, connect databases & Gemini AI, test, secure, deploy, and hand over real software applications.',
  duration: '22 Practical Modules · 10 Guided Stages · 5 Real Projects',
  level: 'Beginner to Applied Software Builder',
  moduleCount: 22,
  projectCount: 5,
  stageCount: SOFTWARE_ROADMAP_STAGES.length,
  previewImageUrl: '/src/assets/images/software_masterclass_hero_1797759041247.jpg',
  learningOutcomes: [
    'Turn real-world problems into structured Software Requirement Documents (SRDs)',
    'Use ChatGPT + Google AI Studio Build Mode to generate and iterate on multi-page apps',
    'Build dashboards, login/role systems, billing/inventory, bookings, and LMS tools',
    'Connect Supabase/Firebase databases and server-side Gemini AI safely',
    'Run 5-pass QA testing, security checks, GitHub/Render deployment, and client handover',
  ],
  roadmapPreview: SOFTWARE_ROADMAP_STAGES.map((s) => ({
    id: s.id,
    order: s.order,
    shortLabel: s.shortLabel,
    title: s.title,
  })),
  projectPreviews: SOFTWARE_PROJECTS_A_TO_E.map((p) => ({
    id: p.id,
    code: p.code,
    title: p.title,
    subtitle: p.subtitle,
  })),
  externalDisclaimer:
    'Google AI Studio, ChatGPT, Supabase, Firebase, GitHub, and Render are external services whose interfaces, free tiers, and account requirements may change. Required accounts, credentials, and incomplete integrations are clearly labeled.',
};

export function sanitizeStageForClient(stage: SoftwareRoadmapStageServer): SoftwareRoadmapStageClient {
  return {
    ...stage,
    quiz: stage.quiz.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options,
    })),
  };
}
