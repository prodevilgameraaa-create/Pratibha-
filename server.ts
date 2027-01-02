import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sameOriginMutationGuard } from './server/middleware/csrf.ts';
import { aiRouter } from './server/routes/ai.ts';
import { authRouter } from './server/routes/auth.ts';
import { businessLearningRouter } from './server/routes/businessLearning.ts';
import { liveClassroomRouter } from './server/routes/liveClassroom.ts';
import { masterclassRouter } from './server/routes/masterclass.ts';
import { softwareMasterclassRouter } from './server/routes/softwareMasterclass.ts';
import { ownerRouter } from './server/routes/owner.ts';
import { couponsRouter } from './server/routes/coupons.ts';
import { pulseRouter } from './server/routes/pulse.ts';
import { skillLibraryRouter } from './server/routes/skillLibrary.ts';
import { earningRoadmapRouter } from './server/routes/earningRoadmap.ts';
import {
  handleRazorpayWebhook,
  subscriptionRouter,
} from './server/routes/subscription.ts';
import { testingRouter } from './server/routes/testing.ts';
import {
  handlePratibhaPayWebhook,
  pratibhaPayRouter,
} from './server/routes/pratibhaPay.ts';
import { visitorAnalyticsRouter } from './server/routes/visitorAnalytics.ts';
import { workshopsRouter } from './server/routes/workshops.ts';
import { assetsRouter } from './server/routes/assets.ts';
import { webEditorRouter } from './server/routes/webEditor.ts';
import { ownerOpsRouter } from './server/routes/ownerOps.ts';
import { seoApiRouter, seoPublicRouter } from './server/routes/seo.ts';
import { marketplaceRouter } from './server/routes/marketplace.ts';
import {
  ensureEnvConfiguredOwnerAccount,
  hasExclusiveOwnerAccount,
} from './server/services/authService.ts';
import { getDb, getDbStartupDiagnostics, isSupabaseEnvConfigured } from './server/services/db.ts';
import { attachLiveClassroomWebSocket } from './server/services/liveClassroomService.ts';
import { startPulseScheduler } from './server/services/pulseService.ts';
import { startSubscriptionExpiryScheduler } from './server/services/subscriptionStore.ts';
import {
  getEffectiveSeoSiteOrigin,
  renderSeoHtmlForRoute,
} from './server/services/seoService.ts';
import { isPrivateNoindexPath } from './src/lib/seoConfig.ts';
import {
  getServerIntegrationReadiness,
  validateProductionBootConfig,
} from './server/services/runtimeConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  // Enforce required production signing secret policy before opening sockets
  const boot = validateProductionBootConfig();
  for (const w of boot.warnings) {
    console.warn(`[PRATIBHA config] ${w}`);
  }

  // Initialize SQLite relational database on boot
  getDb();

  // Idempotently ensure the configured OWNER_EMAIL account exists without overwriting existing credentials
  const ownerInit = ensureEnvConfiguredOwnerAccount();
  if (ownerInit.status === 'created') {
    console.info('[PRATIBHA config] Initialized owner account from OWNER_EMAIL environment configuration.');
  } else if (
    ownerInit.status === 'conflict_other_owner' ||
    ownerInit.status === 'email_conflict' ||
    ownerInit.status === 'invalid_config'
  ) {
    console.warn(`[PRATIBHA config] ${ownerInit.message}`);
  }

  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Baseline security headers (avoid X-Frame-Options so embedded preview works; allow self camera/mic for PRATIBHA LIVE)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    next();
  });

  // Raw body parser exclusively for Razorpay webhook HMAC verification before express.json()
  app.post(
    '/api/subscription/webhook',
    express.raw({ type: 'application/json', limit: '2mb' }),
    handleRazorpayWebhook,
  );
  // Raw body parser exclusively for PRATIBHA PAY incoming payment webhooks
  app.post(
    '/api/pay/webhook/:provider',
    express.raw({ type: 'application/json', limit: '2mb' }),
    handlePratibhaPayWebhook,
  );
  // PRATIBHA Shop is a direct buyer-to-seller marketplace (no payment webhooks)

  // Strict request body size limit (8 MB accommodates 5 MB base64 image uploads safely)
  // Skip on /final delivery & evidence routes so their dedicated 28 MB route-level parser runs
  const defaultJsonParser = express.json({ limit: '8mb' });
  app.use((req, res, next) => {
    if (
      req.method === 'POST' &&
      /^\/api\/shop\/conversations\/[^/]+\/(deliveries|evidence)\/?$/.test(req.path)
    ) {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    const ownerReady = Boolean(hasExclusiveOwnerAccount());
    const readiness = getServerIntegrationReadiness(ownerReady);
    res.json({
      ok: true,
      service: 'pratibha-api',
      dbEngine: 'sqlite',
      supabaseConfigured: isSupabaseEnvConfigured(),
      persistence: getDbStartupDiagnostics(),
      readyForPublicLaunch: readiness.readyForPublicLaunch,
      integrations: readiness.summaryMap,
    });
  });

  // Public crawler endpoints (/sitemap.xml, /robots.txt) — accessible without login
  app.use(seoPublicRouter);

  // Prevent search engines from indexing JSON API endpoints
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  // Block cross-origin browser mutations across all API routes (webhook verified by HMAC above)
  app.use('/api', sameOriginMutationGuard);

  app.use('/api', authRouter);
  app.use('/api', businessLearningRouter);
  app.use('/api', aiRouter);
  app.use('/api', subscriptionRouter);
  app.use('/api', ownerRouter);
  app.use('/api', couponsRouter);
  app.use('/api', pulseRouter);
  app.use('/api', testingRouter);
  app.use('/api', workshopsRouter);
  app.use('/api', liveClassroomRouter);
  app.use('/api', masterclassRouter);
  app.use('/api', softwareMasterclassRouter);
  app.use('/api', skillLibraryRouter);
  app.use('/api', earningRoadmapRouter);
  app.use('/api', pratibhaPayRouter);
  app.use('/api', visitorAnalyticsRouter);
  app.use('/api', assetsRouter);
  app.use('/api', webEditorRouter);
  app.use('/api', ownerOpsRouter);
  app.use('/api', seoApiRouter);
  app.use('/api', marketplaceRouter);

  // Handle malformed JSON payloads cleanly
  app.use(
    (
      err: Error & { status?: number; type?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err.type === 'entity.too.large') {
        res.status(413).json({
          ok: false,
          code: 'PAYLOAD_TOO_LARGE',
          error: 'Upload is too large. Keep images under 5 MB and delivery files under 15 MB each.',
        });
        return;
      }
      if (err instanceof SyntaxError && err.status === 400) {
        res.status(400).json({
          ok: false,
          code: 'MALFORMED_JSON',
          error: 'Invalid JSON request payload.',
        });
        return;
      }
      next(err);
    },
  );

  // Return JSON 404 for unknown API routes in both dev and production (prevents SPA HTML fallthrough)
  app.all('/api/*', (_req, res) => {
    res.status(404).json({
      ok: false,
      code: 'API_NOT_FOUND',
      error: 'API endpoint not found.',
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      if (isPrivateNoindexPath(req.path)) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        const forwardedProto = req.headers['x-forwarded-proto'];
        const protocol =
          typeof forwardedProto === 'string' && forwardedProto.trim()
            ? forwardedProto.split(',')[0].trim()
            : req.protocol;
        const forwardedHost = req.headers['x-forwarded-host'];
        const host =
          (typeof forwardedHost === 'string' && forwardedHost.split(',')[0].trim()) ||
          req.get('host') ||
          '';
        const origin = getEffectiveSeoSiteOrigin(host, protocol);
        const rawHtml = fs.readFileSync(indexFile, 'utf8');
        const seoHtml = renderSeoHtmlForRoute(rawHtml, origin, req.path);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        res.send(seoHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const httpServer = http.createServer(app);
  attachLiveClassroomWebSocket(httpServer);

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`PRATIBHA server listening on http://localhost:${port}`);
    startPulseScheduler();
    startSubscriptionExpiryScheduler();
  });
}

startServer();
