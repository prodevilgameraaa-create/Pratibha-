import crypto from 'node:crypto';
import {
  buildIntegrationReadinessReport,
  evaluateProductionOwnerConfig,
  evaluateSessionSigningSecret,
  type IntegrationItemStatus,
} from '../../src/lib/runtimeConfigRules.ts';

let ephemeralDevSecret: string | null = null;
let warningLogged = false;

export function getSessionSigningSecret(): string {
  const evaluation = evaluateSessionSigningSecret({
    secretValue: process.env.SESSION_SIGNING_SECRET,
    nodeEnv: process.env.NODE_ENV,
  });

  if (evaluation.fatalError) {
    throw new Error(evaluation.fatalError);
  }

  if (evaluation.configured && evaluation.strong) {
    return process.env.SESSION_SIGNING_SECRET!.trim();
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  if (!warningLogged && evaluation.warning) {
    warningLogged = true;
    console.warn(`[PRATIBHA config] ${evaluation.warning}`);
  }
  return ephemeralDevSecret;
}

export function validateProductionBootConfig(): {
  ok: boolean;
  warnings: string[];
} {
  const sessionEval = evaluateSessionSigningSecret({
    secretValue: process.env.SESSION_SIGNING_SECRET,
    nodeEnv: process.env.NODE_ENV,
  });
  if (sessionEval.fatalError) {
    throw new Error(sessionEval.fatalError);
  }

  const ownerEval = evaluateProductionOwnerConfig({
    ownerEmail: process.env.OWNER_EMAIL,
    ownerPasscode: process.env.OWNER_PASSCODE,
    merchantAdminKey: process.env.MERCHANT_ADMIN_KEY,
    nodeEnv: process.env.NODE_ENV,
  });
  if (ownerEval.fatalError) {
    throw new Error(ownerEval.fatalError);
  }

  const warnings: string[] = [];
  if (sessionEval.warning) {
    warnings.push(sessionEval.warning);
  }
  if (ownerEval.warning) {
    warnings.push(ownerEval.warning);
  }
  return { ok: true, warnings };
}

export function getServerIntegrationReadiness(ownerInitializedInDb: boolean): {
  readyForPublicLaunch: boolean;
  blockers: string[];
  items: IntegrationItemStatus[];
  summaryMap: Record<string, boolean>;
} {
  const report = buildIntegrationReadinessReport({
    env: process.env,
    ownerInitializedInDb,
    dbEngine: 'sqlite',
  });
  const summaryMap: Record<string, boolean> = {};
  for (const item of report.items) {
    summaryMap[item.id] = item.configured;
  }
  return { ...report, summaryMap };
}
