import type { WebsiteFile, WebsiteProjectState, WebsiteVersionSnapshot } from '../types/pratibha.ts';

export const WEBSITE_BUILDER_STEPS_15: Array<{
  stepNumber: number;
  title: string;
  phase: 'Plan' | 'Design' | 'Build' | 'Test & Ship';
  goal: string;
  recommendedFile?: string;
}> = [
  {
    stepNumber: 1,
    title: 'Choose Website Idea',
    phase: 'Plan',
    goal: 'Pick a real local problem or showcase topic worth building.',
    recommendedFile: 'sitemap.txt',
  },
  {
    stepNumber: 2,
    title: 'Define Target Audience',
    phase: 'Plan',
    goal: 'Clarify who will visit and what question they need answered in 5 seconds.',
    recommendedFile: 'sitemap.txt',
  },
  {
    stepNumber: 3,
    title: 'Plan Structure & Goals',
    phase: 'Plan',
    goal: 'Outline clear user actions and essential Phase 1 sections.',
    recommendedFile: 'sitemap.txt',
  },
  {
    stepNumber: 4,
    title: 'Create Sitemap & Pages',
    phase: 'Plan',
    goal: 'Map index.html, about.html, and section links clearly.',
    recommendedFile: 'sitemap.txt',
  },
  {
    stepNumber: 5,
    title: 'Design Direction & Wireframe',
    phase: 'Design',
    goal: 'Set typography, readable contrast, and layout rhythm.',
    recommendedFile: 'styles.css',
  },
  {
    stepNumber: 6,
    title: 'Build Homepage Structure',
    phase: 'Build',
    goal: 'Write semantic header, hero, services/projects, and footer in index.html.',
    recommendedFile: 'index.html',
  },
  {
    stepNumber: 7,
    title: 'Create Additional Pages',
    phase: 'Build',
    goal: 'Craft your About & Contact page inside about.html with shared styling.',
    recommendedFile: 'about.html',
  },
  {
    stepNumber: 8,
    title: 'Implement Navigation',
    phase: 'Build',
    goal: 'Link index.html and about.html cleanly with clear active states.',
    recommendedFile: 'index.html',
  },
  {
    stepNumber: 9,
    title: 'Responsive Layouts (Mobile & Desktop)',
    phase: 'Build',
    goal: 'Use CSS Grid/Flexbox and media queries so mobile screens stay clean.',
    recommendedFile: 'styles.css',
  },
  {
    stepNumber: 10,
    title: 'Add Interactive Logic & Explain Code',
    phase: 'Build',
    goal: 'Add clean DOM interactivity in script.js and verify you understand each line.',
    recommendedFile: 'script.js',
  },
  {
    stepNumber: 11,
    title: 'Test Website Flows & Preview',
    phase: 'Test & Ship',
    goal: 'Switch between Desktop and Mobile preview and test links & buttons.',
    recommendedFile: 'index.html',
  },
  {
    stepNumber: 12,
    title: 'Debug Runtime & Layout Errors',
    phase: 'Test & Ship',
    goal: 'Inspect the sandbox console and fix broken selectors, contrast, or script errors.',
    recommendedFile: 'script.js',
  },
  {
    stepNumber: 13,
    title: 'Improve Design & Readability',
    phase: 'Test & Ship',
    goal: 'Refine spacing, button labels, alt text, and heading hierarchy.',
    recommendedFile: 'styles.css',
  },
  {
    stepNumber: 14,
    title: 'Prepare Final Project Review',
    phase: 'Test & Ship',
    goal: 'Run the AI Final Project Review on your files and verify completeness.',
    recommendedFile: 'index.html',
  },
  {
    stepNumber: 15,
    title: 'Guide Safe Deployment & Portfolio',
    phase: 'Test & Ship',
    goal: 'Follow static hosting steps and package your project summary for Prooffolio.',
    recommendedFile: 'sitemap.txt',
  },
];

export function createDefaultWebsiteFiles(): WebsiteFile[] {
  const now = new Date().toISOString();
  return [
    {
      path: 'index.html',
      language: 'html',
      updatedAt: now,
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>My First Website</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="site-header">
    <nav class="nav-wrap">
      <a class="brand" href="index.html">Vidya Hub</a>
      <div class="nav-links">
        <a href="index.html" class="active">Home</a>
        <a href="about.html">About</a>
      </div>
    </nav>
  </header>

  <main class="container">
    <section class="hero">
      <p class="eyebrow">Student Project</p>
      <h1>Practical Learning Notes for Class 9–12</h1>
      <p class="lead">Clear chapter summaries, solved examples, and weekend practice sheets.</p>
      <button id="cta-btn" class="primary-btn" type="button">Explore Study Guides</button>
      <p id="status-msg" class="status-note" aria-live="polite"></p>
    </section>

    <section class="cards">
      <article class="card">
        <h2>Maths Practice</h2>
        <p>Step-by-step algebra and geometry drills built for quick evening revision.</p>
      </article>
      <article class="card">
        <h2>Science Diagrams</h2>
        <p>Clean labelled summaries you can review before school tests.</p>
      </article>
    </section>
  </main>

  <script src="script.js"></script>
</body>
</html>`,
    },
    {
      path: 'about.html',
      language: 'html',
      updatedAt: now,
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>About — My Website</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="site-header">
    <nav class="nav-wrap">
      <a class="brand" href="index.html">Vidya Hub</a>
      <div class="nav-links">
        <a href="index.html">Home</a>
        <a href="about.html" class="active">About</a>
      </div>
    </nav>
  </header>

  <main class="container">
    <section class="hero">
      <p class="eyebrow">About This Project</p>
      <h1>Built Step by Step</h1>
      <p class="lead">Explain why you created this website, who it helps, and what each page includes.</p>
    </section>
  </main>

  <script src="script.js"></script>
</body>
</html>`,
    },
    {
      path: 'styles.css',
      language: 'css',
      updatedAt: now,
      content: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: #070b1e;
  color: #f8fafc;
  line-height: 1.6;
}

.site-header {
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(11, 16, 36, 0.95);
}

.nav-wrap {
  max-width: 920px;
  margin: 0 auto;
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.brand {
  color: #22d3ee;
  font-weight: 700;
  text-decoration: none;
}

.nav-links {
  display: flex;
  gap: 16px;
}

.nav-links a {
  color: #cbd5e1;
  text-decoration: none;
  font-size: 14px;
}

.nav-links a.active {
  color: #ffffff;
  font-weight: 600;
}

.container {
  max-width: 920px;
  margin: 0 auto;
  padding: 28px 20px 48px;
}

.hero {
  background: #0b1024;
  border: 1px solid rgba(124, 58, 237, 0.35);
  border-radius: 16px;
  padding: 28px;
}

.eyebrow {
  margin: 0 0 8px;
  color: #22d3ee;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

h1 {
  margin: 0 0 10px;
  font-size: 28px;
  line-height: 1.25;
}

.lead {
  margin: 0 0 18px;
  color: #cbd5e1;
}

.primary-btn {
  border: none;
  border-radius: 10px;
  background: linear-gradient(90deg, #7c3aed, #0891b2);
  color: #ffffff;
  font-weight: 600;
  padding: 11px 18px;
  cursor: pointer;
}

.status-note {
  margin: 12px 0 0;
  font-size: 13px;
  color: #67e8f9;
}

.cards {
  margin-top: 22px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}

.card {
  background: #0b1024;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;
  padding: 18px;
}`,
    },
    {
      path: 'script.js',
      language: 'javascript',
      updatedAt: now,
      content: `const ctaBtn = document.getElementById('cta-btn');
const statusMsg = document.getElementById('status-msg');

if (ctaBtn && statusMsg) {
  ctaBtn.addEventListener('click', () => {
    statusMsg.textContent = 'Great! Replace these placeholder cards with your own subject sections.';
  });
}`,
    },
    {
      path: 'sitemap.txt',
      language: 'text',
      updatedAt: now,
      content: `Website Sitemap & Plan
1. index.html — Main landing page, clear value statement, study sections
2. about.html — Why the site exists and who it is built for
3. styles.css — Shared dark navy + cyan palette and responsive grid
4. script.js  — Interactive call-to-action message without page reload`,
    },
  ];
}

export function inferFileLanguage(filePath: string): WebsiteFile['language'] {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.js')) return 'javascript';
  return 'text';
}

export function normalizeFileName(raw: string): string | null {
  const clean = raw.trim().replace(/[^a-zA-Z0-9._-]/g, '');
  if (!clean || clean.startsWith('.')) return null;
  if (!/\.(html|css|js|txt)$/i.test(clean)) {
    return `${clean}.html`;
  }
  return clean.slice(0, 48);
}

/**
 * Assembles a standalone sandboxed srcDoc HTML document from project files.
 * - Replaces linked local .css files and .js files inline cleanly.
 * - Intercepts runtime errors and link clicks between local HTML pages via postMessage.
 * - Intended exclusively for <iframe sandbox="allow-scripts"> (NO allow-same-origin).
 */
export function assembleSandboxedPreviewHtml(
  files: WebsiteFile[],
  activeHtmlPath = 'index.html',
): string {
  const htmlFiles = files.filter((f) => f.language === 'html');
  const selectedHtml =
    htmlFiles.find((f) => f.path === activeHtmlPath) ??
    htmlFiles.find((f) => f.path === 'index.html') ??
    htmlFiles[0];

  const cssBundle = files
    .filter((f) => f.language === 'css')
    .map((f) => f.content)
    .join('\n\n');

  const jsBundle = files
    .filter((f) => f.language === 'javascript')
    .map((f) => f.content)
    .join('\n\n');

  const rawHtml =
    selectedHtml?.content ??
    '<!DOCTYPE html><html><body><p>Add an HTML file to preview your site.</p></body></html>';

  // Strip local stylesheet/script tags so inline bundle takes precedence cleanly without 404 console noise
  const strippedHtml = rawHtml
    .replace(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi, '')
    .replace(/<script[^>]+src=["'][^"']+["'][^>]*>\s*<\/script>/gi, '');

  const runtimeBridge = `<script>
(function(){
  function send(level, message, line) {
    try {
      window.parent.postMessage({
        source: 'pratibha-website-preview',
        level: level,
        message: String(message || 'Unknown runtime event'),
        line: typeof line === 'number' ? line : null
      }, '*');
    } catch (_) {}
  }
  window.addEventListener('error', function(e) {
    send('error', e.message || 'Runtime error', e.lineno);
  });
  window.addEventListener('unhandledrejection', function(e) {
    send('error', (e.reason && e.reason.message) || String(e.reason || 'Unhandled promise rejection'), null);
  });
  var origErr = console.error;
  console.error = function() {
    var msg = Array.prototype.slice.call(arguments).map(String).join(' ');
    send('error', msg, null);
    if (origErr) origErr.apply(console, arguments);
  };
  document.addEventListener('click', function(e) {
    var anchor = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href') || '';
    if (href && !/^https?:|^mailto:|^#/i.test(href)) {
      e.preventDefault();
      window.parent.postMessage({
        source: 'pratibha-website-preview',
        level: 'navigate',
        path: href.replace(/^\\.\\//, '')
      }, '*');
    }
  });
})();
</script>`;

  const safeCss = cssBundle.replace(/<\/style>/gi, '<\\/style>');
  const safeJs = jsBundle.replace(/<\/script>/gi, '<\\/script>');
  const styleBlock = `<style>${safeCss}</style>`;
  const scriptBlock = `${runtimeBridge}\n<script>\ntry {\n${safeJs}\n} catch (err) {\n  console.error(err && err.message ? err.message : String(err));\n}\n</script>`;

  if (/<\/head>/i.test(strippedHtml) && /<\/body>/i.test(strippedHtml)) {
    return strippedHtml
      .replace(/<\/head>/i, `${styleBlock}\n</head>`)
      .replace(/<\/body>/i, `${scriptBlock}\n</body>`);
  }
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">${styleBlock}</head><body>${strippedHtml}\n${scriptBlock}</body></html>`;
}

export function createWebsiteVersionSnapshot(
  files: WebsiteFile[],
  label: string,
): WebsiteVersionSnapshot {
  const cleanLabel = label.trim().slice(0, 60) || `Snapshot ${new Date().toLocaleTimeString()}`;
  return {
    id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: cleanLabel,
    savedAt: new Date().toISOString(),
    files: files.map((f) => ({ ...f })),
  };
}

export function normalizeWebsiteProjectState(
  raw: Partial<WebsiteProjectState> | undefined,
): WebsiteProjectState {
  const files =
    Array.isArray(raw?.files) && raw.files.length > 0
      ? raw.files
      : createDefaultWebsiteFiles();

  const activeFilePath =
    typeof raw?.activeFilePath === 'string' && files.some((f) => f.path === raw.activeFilePath)
      ? raw.activeFilePath
      : files[0].path;

  return {
    websiteIdea: typeof raw?.websiteIdea === 'string' ? raw.websiteIdea : '',
    targetAudience: typeof raw?.targetAudience === 'string' ? raw.targetAudience : '',
    designStyle: typeof raw?.designStyle === 'string' ? raw.designStyle : '',
    completedSteps: Array.isArray(raw?.completedSteps) ? raw.completedSteps : [],
    stepNotes: raw?.stepNotes ?? {},
    stepGuides: raw?.stepGuides ?? {},
    files,
    activeFilePath,
    versions: Array.isArray(raw?.versions) ? raw.versions.slice(0, 20) : [],
    finalReview: raw?.finalReview ?? null,
    certificateIssuedAt: raw?.certificateIssuedAt ?? null,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : new Date(0).toISOString(),
  };
}
