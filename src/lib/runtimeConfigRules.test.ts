import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildIntegrationReadinessReport,
  evaluateProductionOwnerConfig,
  evaluateSessionSigningSecret,
  isValidWebSocketUrl,
} from './runtimeConfigRules.ts';

test('evaluateSessionSigningSecret fails closed in production when missing or weak', () => {
  const missingProd = evaluateSessionSigningSecret({ secretValue: '', nodeEnv: 'production' });
  assert.equal(missingProd.allowFallback, false);
  assert.equal(missingProd.strong, false);
  assert.ok(missingProd.fatalError?.includes('required in production'));

  const shortProd = evaluateSessionSigningSecret({ secretValue: 'too-short', nodeEnv: 'production' });
  assert.equal(shortProd.allowFallback, false);
  assert.equal(shortProd.strong, false);
  assert.ok(shortProd.fatalError?.includes('at least 32 characters'));

  const strongProd = evaluateSessionSigningSecret({
    secretValue: 'a'.repeat(64),
    nodeEnv: 'production',
  });
  assert.equal(strongProd.fatalError, null);
  assert.equal(strongProd.strong, true);
  assert.equal(strongProd.allowFallback, false);

  const devFallback = evaluateSessionSigningSecret({ secretValue: '', nodeEnv: 'development' });
  assert.equal(devFallback.fatalError, null);
  assert.equal(devFallback.allowFallback, true);
  assert.ok(devFallback.warning);
});

test('evaluateProductionOwnerConfig requires OWNER_EMAIL and strong OWNER_PASSCODE in production', () => {
  const missingProd = evaluateProductionOwnerConfig({
    ownerEmail: '',
    ownerPasscode: '',
    merchantAdminKey: 'legacy-key-should-not-bypass-prod',
    nodeEnv: 'production',
    ownerInitializedInDb: true,
  });
  assert.equal(missingProd.configured, false);
  assert.ok(missingProd.fatalError?.includes('OWNER_EMAIL'));
  assert.ok(missingProd.fatalError?.includes('OWNER_PASSCODE'));

  const shortPassProd = evaluateProductionOwnerConfig({
    ownerEmail: 'owner@example.com',
    ownerPasscode: 'short',
    nodeEnv: 'production',
    ownerInitializedInDb: true,
  });
  assert.equal(shortPassProd.configured, false);
  assert.ok(shortPassProd.fatalError?.includes('OWNER_PASSCODE'));

  const validProd = evaluateProductionOwnerConfig({
    ownerEmail: 'owner@example.com',
    ownerPasscode: 'a-strong-owner-passcode',
    nodeEnv: 'production',
    ownerInitializedInDb: true,
  });
  assert.equal(validProd.configured, true);
  assert.equal(validProd.fatalError, null);
});

test('buildIntegrationReadinessReport flags missing launch blockers honestly without leaking secrets', () => {
  const report = buildIntegrationReadinessReport({
    env: {
      GEMINI_API_KEY: 'super-secret-value-never-returned',
      NODE_ENV: 'production',
    },
    ownerInitializedInDb: true,
    dbEngine: 'sqlite',
  });

  assert.equal(report.readyForPublicLaunch, false);
  assert.ok(report.blockers.some((b) => b.includes('Persistent Session Signing')));
  assert.ok(report.blockers.some((b) => b.includes('Exclusive Owner Protection')));
  assert.ok(report.blockers.some((b) => b.includes('Supabase')));
  assert.ok(report.blockers.some((b) => b.includes('LiveKit')));

  const googlePay = report.items.find((i) => i.id === 'googlePay');
  assert.equal(googlePay?.configured, false);
  assert.equal(googlePay?.requiredForPublicLaunch, false);
  assert.equal(googlePay?.externalApprovalRequired, true);
  assert.equal(googlePay?.missingEnvVars.length, 5);

  const razorpay = report.items.find((i) => i.id === 'razorpay');
  assert.equal(razorpay?.requiredForPublicLaunch, false);

  const serialized = JSON.stringify(report);
  assert.equal(serialized.includes('super-secret-value-never-returned'), false);
  assert.equal(isValidWebSocketUrl('wss://example.livekit.cloud'), true);
  assert.equal(isValidWebSocketUrl('https://example.livekit.cloud'), false);
});

test('buildIntegrationReadinessReport passes launch blockers only when all required integrations are configured', () => {
  const report = buildIntegrationReadinessReport({
    env: {
      GEMINI_API_KEY: 'configured',
      SESSION_SIGNING_SECRET: 'x'.repeat(48),
      OWNER_EMAIL: 'owner@example.com',
      OWNER_PASSCODE: 'strong-passcode',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_ANON_KEY: 'anon',
      SUPABASE_SERVICE_ROLE_KEY: 'service',
      LIVEKIT_URL: 'wss://proj.livekit.cloud',
      LIVEKIT_API_KEY: 'lk-key',
      LIVEKIT_API_SECRET: 'lk-secret',
    },
    ownerInitializedInDb: true,
    dbEngine: 'sqlite',
  });
  assert.equal(report.readyForPublicLaunch, true);
  assert.equal(report.blockers.length, 0);

  const razorpay = report.items.find((i) => i.id === 'razorpay');
  assert.ok(razorpay?.missingEnvVars.includes('RAZORPAY_ANNUAL_PLAN_ID'));
  const webPush = report.items.find((i) => i.id === 'webPush');
  assert.equal(webPush?.configured, false);
  assert.ok(webPush?.missingEnvVars.includes('VAPID_PUBLIC_KEY'));
});

test('buildIntegrationReadinessReport validates VAPID subject scheme for webPush', () => {
  const invalid = buildIntegrationReadinessReport({
    env: {
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
      VAPID_SUBJECT: 'admin@example.com',
    },
    ownerInitializedInDb: false,
    dbEngine: 'sqlite',
  });
  const webPushBad = invalid.items.find((i) => i.id === 'webPush');
  assert.equal(webPushBad?.configured, false);

  const valid = buildIntegrationReadinessReport({
    env: {
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
      VAPID_SUBJECT: 'mailto:admin@example.com',
    },
    ownerInitializedInDb: false,
    dbEngine: 'sqlite',
  });
  const webPushGood = valid.items.find((i) => i.id === 'webPush');
  assert.equal(webPushGood?.configured, true);
});
