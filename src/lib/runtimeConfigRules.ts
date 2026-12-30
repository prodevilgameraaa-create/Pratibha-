export interface SessionSecretEvaluation {
  configured: boolean;
  strong: boolean;
  length: number;
  allowFallback: boolean;
  fatalError: string | null;
  warning: string | null;
}

export interface IntegrationItemStatus {
  id:
    | 'gemini'
    | 'sessionSigning'
    | 'ownerAuth'
    | 'manualUpi'
    | 'googlePay'
    | 'razorpay'
    | 'livekit'
    | 'supabase'
    | 'smtp'
    | 'webPush';
  label: string;
  category: 'Core AI' | 'Security' | 'Payments' | 'Live Media' | 'Database' | 'Email' | 'Notifications';
  configured: boolean;
  requiredForPublicLaunch: boolean;
  externalApprovalRequired: boolean;
  missingEnvVars: string[];
  summary: string;
  setupSteps: string[];
}

export const MIN_PRODUCTION_SIGNING_SECRET_LENGTH = 32;
export const MIN_PRODUCTION_OWNER_PASSCODE_LENGTH = 10;

export interface OwnerConfigEvaluation {
  configured: boolean;
  emailConfigured: boolean;
  passcodeConfigured: boolean;
  passcodeStrong: boolean;
  missingEnvVars: string[];
  fatalError: string | null;
  warning: string | null;
}

export function evaluateProductionOwnerConfig(params: {
  ownerEmail?: string | null;
  ownerPasscode?: string | null;
  merchantAdminKey?: string | null;
  nodeEnv?: string | null;
  ownerInitializedInDb?: boolean;
}): OwnerConfigEvaluation {
  const isProduction = (params.nodeEnv ?? '').trim() === 'production';
  const emailClean = (params.ownerEmail ?? '').trim();
  const emailConfigured = isValidEmailAddress(emailClean);
  const passcodeClean = (params.ownerPasscode ?? '').trim();
  const legacyKeyClean = (params.merchantAdminKey ?? '').trim();

  // In production, OWNER_PASSCODE is strictly required (no legacy MERCHANT_ADMIN_KEY bypass).
  const effectivePasscode = isProduction ? passcodeClean : passcodeClean || legacyKeyClean;
  const passcodeConfigured = Boolean(effectivePasscode);
  const passcodeStrong = effectivePasscode.length >= MIN_PRODUCTION_OWNER_PASSCODE_LENGTH;

  const missingEnvVars: string[] = [];
  if (!emailConfigured) missingEnvVars.push('OWNER_EMAIL');
  if (isProduction) {
    if (!passcodeConfigured) {
      missingEnvVars.push(`OWNER_PASSCODE (min ${MIN_PRODUCTION_OWNER_PASSCODE_LENGTH} characters)`);
    } else if (!passcodeStrong) {
      missingEnvVars.push(`OWNER_PASSCODE (min ${MIN_PRODUCTION_OWNER_PASSCODE_LENGTH} characters)`);
    }
  } else if (!passcodeConfigured && !params.ownerInitializedInDb) {
    missingEnvVars.push('OWNER_PASSCODE');
  }

  if (isProduction && missingEnvVars.length > 0) {
    return {
      configured: false,
      emailConfigured,
      passcodeConfigured,
      passcodeStrong,
      missingEnvVars,
      fatalError: `Production owner authentication misconfigured. Required: ${missingEnvVars.join(', ')}.`,
      warning: null,
    };
  }

  const warning =
    !isProduction && missingEnvVars.length > 0
      ? `Owner environment configuration incomplete (${missingEnvVars.join(', ')}). Required before production launch.`
      : !isProduction && !passcodeConfigured && params.ownerInitializedInDb
        ? 'OWNER_PASSCODE is not set in env; using database-claimed owner credential for local development.'
        : null;

  return {
    configured: missingEnvVars.length === 0,
    emailConfigured,
    passcodeConfigured,
    passcodeStrong,
    missingEnvVars,
    fatalError: null,
    warning,
  };
}

export function evaluateSessionSigningSecret(params: {
  secretValue?: string | null;
  nodeEnv?: string | null;
}): SessionSecretEvaluation {
  const clean = (params.secretValue ?? '').trim();
  const isProduction = (params.nodeEnv ?? '').trim() === 'production';
  const length = clean.length;
  const configured = length > 0;
  const strong = length >= MIN_PRODUCTION_SIGNING_SECRET_LENGTH;

  if (configured && strong) {
    return {
      configured: true,
      strong: true,
      length,
      allowFallback: false,
      fatalError: null,
      warning: null,
    };
  }

  if (isProduction) {
    return {
      configured,
      strong: false,
      length,
      allowFallback: false,
      fatalError: configured
        ? `SESSION_SIGNING_SECRET must be at least ${MIN_PRODUCTION_SIGNING_SECRET_LENGTH} characters in production (received ${length}).`
        : 'SESSION_SIGNING_SECRET is required in production. Refusing to start with an ephemeral fallback secret.',
      warning: null,
    };
  }

  return {
    configured,
    strong: false,
    length,
    allowFallback: true,
    fatalError: null,
    warning: configured
      ? `SESSION_SIGNING_SECRET is shorter than ${MIN_PRODUCTION_SIGNING_SECRET_LENGTH} characters. Use a stronger secret before production deployment.`
      : 'SESSION_SIGNING_SECRET is not set. Using an in-memory ephemeral secret for local development only (sessions reset on restart).',
  };
}

export function collectMissingEnvVars(
  env: Record<string, string | undefined>,
  keys: string[],
): string[] {
  return keys.filter((k) => !(env[k] ?? '').trim());
}

export function isValidHttpOrHttpsUrl(raw?: string | null): boolean {
  const clean = (raw ?? '').trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidWebSocketUrl(raw?: string | null): boolean {
  const clean = (raw ?? '').trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'wss:' || parsed.protocol === 'ws:';
  } catch {
    return false;
  }
}

export function isValidEmailAddress(raw?: string | null): boolean {
  const clean = (raw ?? '').trim();
  return Boolean(clean && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean));
}

export function buildIntegrationReadinessReport(params: {
  env: Record<string, string | undefined>;
  ownerInitializedInDb: boolean;
  dbEngine: 'sqlite';
}): {
  readyForPublicLaunch: boolean;
  blockers: string[];
  items: IntegrationItemStatus[];
} {
  const { env } = params;

  const geminiMissing = collectMissingEnvVars(env, ['GEMINI_API_KEY']);
  const secretEval = evaluateSessionSigningSecret({
    secretValue: env.SESSION_SIGNING_SECRET,
    nodeEnv: env.NODE_ENV,
  });
  const ownerEval = evaluateProductionOwnerConfig({
    ownerEmail: env.OWNER_EMAIL,
    ownerPasscode: env.OWNER_PASSCODE,
    merchantAdminKey: env.MERCHANT_ADMIN_KEY,
    nodeEnv: env.NODE_ENV,
    ownerInitializedInDb: params.ownerInitializedInDb,
  });
  const ownerMissing = ownerEval.missingEnvVars;

  const googlePayMissing = collectMissingEnvVars(env, [
    'GOOGLE_PAY_MERCHANT_ID',
    'GOOGLE_PAY_MERCHANT_UPI_ID',
    'GOOGLE_PAY_MCC',
    'GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN',
    'GOOGLE_PAY_WEBHOOK_SECRET',
  ]);
  const upiMissing = collectMissingEnvVars(env, ['MERCHANT_UPI_ID', 'MERCHANT_PAYMENT_PHONE']);
  const razorpayMissing = collectMissingEnvVars(env, [
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'RAZORPAY_PLAN_ID',
    'RAZORPAY_ANNUAL_PLAN_ID',
    'RAZORPAY_WEBHOOK_SECRET',
  ]);
  const livekitMissing = collectMissingEnvVars(env, [
    'LIVEKIT_URL',
    'LIVEKIT_API_KEY',
    'LIVEKIT_API_SECRET',
  ]);
  if (env.LIVEKIT_URL?.trim() && !isValidWebSocketUrl(env.LIVEKIT_URL)) {
    livekitMissing.push('LIVEKIT_URL (must start with wss:// or ws://)');
  }

  const supabaseMissing = collectMissingEnvVars(env, [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_ANON_KEY',
  ]);
  if (env.SUPABASE_URL?.trim() && !isValidHttpOrHttpsUrl(env.SUPABASE_URL)) {
    supabaseMissing.push('SUPABASE_URL (must start with https://)');
  }

  const smtpMissing = collectMissingEnvVars(env, ['SMTP_HOST', 'SMTP_PORT', 'EMAIL_FROM']);
  const hasSmtpUser = Boolean(env.SMTP_USER?.trim());
  const hasSmtpPass = Boolean(env.SMTP_PASS?.trim());
  if (hasSmtpUser && !hasSmtpPass) smtpMissing.push('SMTP_PASS');
  if (!hasSmtpUser && hasSmtpPass) smtpMissing.push('SMTP_USER');
  if (env.EMAIL_FROM?.trim() && !isValidEmailAddress(env.EMAIL_FROM)) {
    smtpMissing.push('EMAIL_FROM (valid email required)');
  }

  const vapidMissing = collectMissingEnvVars(env, [
    'VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'VAPID_SUBJECT',
  ]);
  const vapidSubject = (env.VAPID_SUBJECT ?? '').trim();
  if (vapidSubject && !vapidSubject.startsWith('mailto:') && !vapidSubject.startsWith('https://')) {
    vapidMissing.push('VAPID_SUBJECT (must start with mailto: or https://)');
  }
  const hasCustomSqlitePath = Boolean((env.SQLITE_DB_PATH ?? '').trim());

  const items: IntegrationItemStatus[] = [
    {
      id: 'gemini',
      label: 'Gemini AI Mentors & Tools',
      category: 'Core AI',
      configured: geminiMissing.length === 0,
      requiredForPublicLaunch: true,
      externalApprovalRequired: false,
      missingEnvVars: geminiMissing,
      summary:
        geminiMissing.length === 0
          ? 'Server-side Gemini API key is configured.'
          : 'AI mentors, Skill Discovery, Prompt Generator, and Proof Checker are unavailable.',
      setupSteps: ['Set GEMINI_API_KEY in server environment secrets (never prefix with VITE_).'],
    },
    {
      id: 'sessionSigning',
      label: 'Persistent Session Signing',
      category: 'Security',
      configured: secretEval.configured && secretEval.strong,
      requiredForPublicLaunch: true,
      externalApprovalRequired: false,
      missingEnvVars:
        secretEval.configured && secretEval.strong
          ? []
          : ['SESSION_SIGNING_SECRET (min 32 random characters)'],
      summary:
        secretEval.configured && secretEval.strong
          ? 'Strong signing secret is active for session cookies and live tokens.'
          : 'Production server refuses to start without a 32+ character SESSION_SIGNING_SECRET.',
      setupSteps: [
        'Generate a random secret with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
        'Store it in server Secrets as SESSION_SIGNING_SECRET.',
      ],
    },
    {
      id: 'ownerAuth',
      label: 'Exclusive Owner Protection',
      category: 'Security',
      configured: ownerMissing.length === 0,
      requiredForPublicLaunch: true,
      externalApprovalRequired: false,
      missingEnvVars: ownerMissing,
      summary:
        ownerMissing.length === 0
          ? 'OWNER_EMAIL and owner verification credentials are active on the backend.'
          : params.ownerInitializedInDb
            ? 'Owner account exists in DB, but OWNER_EMAIL and OWNER_PASSCODE must be set for production.'
            : 'Owner account requires OWNER_EMAIL and OWNER_PASSCODE (min 10 chars in production).',
      setupSteps: [
        'Set OWNER_EMAIL to your verified owner email address in server Secrets.',
        'Set OWNER_PASSCODE to a strong unique passcode (at least 10 characters) in server Secrets.',
      ],
    },
    {
      id: 'supabase',
      label: 'Supabase PostgreSQL Storage',
      category: 'Database',
      configured: supabaseMissing.length === 0,
      requiredForPublicLaunch: true,
      externalApprovalRequired: true,
      missingEnvVars: supabaseMissing,
      summary:
        supabaseMissing.length === 0
          ? 'Supabase environment variables are configured (run migrations 001 + 002 before cutover).'
          : hasCustomSqlitePath
            ? `Running on configured SQLITE_DB_PATH (${params.dbEngine}). Verify the path points to a persistent disk volume.`
            : `Running on default local SQLite (${params.dbEngine}). Ephemeral container disks reset on restart; set SQLITE_DB_PATH to a persistent volume or migrate to Supabase.`,
      setupSteps: [
        'Create a Supabase project and run supabase/migrations/001_initial_schema.sql followed by 002_complete_production_schema.sql.',
        'Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to server Secrets (or mount a persistent disk and set SQLITE_DB_PATH).',
        'Run scripts/backup-sqlite.ts and scripts/export-to-supabase.ts, then verify row counts before cutover.',
      ],
    },
    {
      id: 'googlePay',
      label: 'Direct Google Pay Merchant (Preferred)',
      category: 'Payments',
      configured: googlePayMissing.length === 0,
      requiredForPublicLaunch: false,
      externalApprovalRequired: true,
      missingEnvVars: googlePayMissing,
      summary:
        googlePayMissing.length === 0
          ? 'Google Pay India merchant environment variables are present (run live verification test before launch).'
          : 'Automatic Google Pay verification is inactive. Missing official merchant/PSP credentials; manual UPI proof review remains available.',
      setupSteps: [
        'Complete official Google Pay India Business / Omnichannel merchant onboarding and bank/PSP API approval.',
        'Set GOOGLE_PAY_MERCHANT_ID, GOOGLE_PAY_MERCHANT_UPI_ID, GOOGLE_PAY_MCC, GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN, and GOOGLE_PAY_WEBHOOK_SECRET on the server.',
        'Point merchant webhook callbacks to POST /api/pay/webhook/google_pay_provider.',
      ],
    },
    {
      id: 'razorpay',
      label: 'Razorpay Gateway (Optional)',
      category: 'Payments',
      configured: razorpayMissing.length === 0,
      requiredForPublicLaunch: false,
      externalApprovalRequired: true,
      missingEnvVars: razorpayMissing,
      summary:
        razorpayMissing.length === 0
          ? 'Optional Razorpay checkout and webhook verification are configured.'
          : 'Optional gateway not configured. PRATIBHA does not require Razorpay or redirect users to it by default.',
      setupSteps: [
        'Only if you want optional Razorpay billing: complete KYC and create Monthly (₹299) and Annual (₹2,499) plans.',
        'Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_PLAN_ID, RAZORPAY_ANNUAL_PLAN_ID, and RAZORPAY_WEBHOOK_SECRET.',
        'Point Razorpay webhook to POST /api/subscription/webhook.',
      ],
    },
    {
      id: 'manualUpi',
      label: 'Manual UPI Verification',
      category: 'Payments',
      configured: upiMissing.length === 0,
      requiredForPublicLaunch: false,
      externalApprovalRequired: false,
      missingEnvVars: upiMissing,
      summary:
        upiMissing.length === 0
          ? 'Scannable UPI QR and owner UTR verification are active.'
          : 'Set MERCHANT_UPI_ID to enable scannable UPI QR codes and app deep links.',
      setupSteps: [
        'Set MERCHANT_UPI_ID (valid VPA such as name@ybl) and MERCHANT_PAYMENT_PHONE.',
      ],
    },
    {
      id: 'livekit',
      label: 'LiveKit Multi-Device Video/Audio',
      category: 'Live Media',
      configured: livekitMissing.length === 0,
      requiredForPublicLaunch: true,
      externalApprovalRequired: true,
      missingEnvVars: livekitMissing,
      summary:
        livekitMissing.length === 0
          ? 'LiveKit WebRTC server credentials are configured for multi-device classrooms.'
          : 'Local camera/mic preview & room chat work, but cross-device live broadcast requires LiveKit credentials.',
      setupSteps: [
        'Create a LiveKit Cloud project (or self-hosted LiveKit instance).',
        'Set LIVEKIT_URL (wss://...), LIVEKIT_API_KEY, and LIVEKIT_API_SECRET on the server.',
      ],
    },
    {
      id: 'smtp',
      label: 'SMTP Transactional Email',
      category: 'Email',
      configured: smtpMissing.length === 0,
      requiredForPublicLaunch: false,
      externalApprovalRequired: true,
      missingEnvVars: smtpMissing,
      summary:
        smtpMissing.length === 0
          ? 'SMTP transport is configured for real transactional email delivery.'
          : 'Password recovery uses in-app Recovery Codes until SMTP credentials are configured.',
      setupSteps: [
        'Create an account with a transactional email provider (Resend, Brevo, SendGrid, or custom SMTP) and verify your sender domain.',
        'Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, and optional EMAIL_REPLY_TO (defaults to "PRATIBHA Team" <prodevilgamer.aaa@gmail.com>) on the server.',
      ],
    },
    {
      id: 'webPush',
      label: 'Browser Web Push (VAPID)',
      category: 'Notifications',
      configured: vapidMissing.length === 0,
      requiredForPublicLaunch: false,
      externalApprovalRequired: false,
      missingEnvVars: vapidMissing,
      summary:
        vapidMissing.length === 0
          ? 'VAPID keys are configured for PRATIBHA PULSE browser push delivery (requires user permission).'
          : 'In-app notifications are active; browser push stays disabled until VAPID keys are configured.',
      setupSteps: [
        'Generate keys with: npx web-push generate-vapid-keys',
        'Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT (mailto:... or https://...) on the server.',
      ],
    },
  ];

  const blockers = items
    .filter((i) => i.requiredForPublicLaunch && !i.configured)
    .map((i) => `${i.label}: missing ${i.missingEnvVars.join(', ')}`);

  return {
    readyForPublicLaunch: blockers.length === 0,
    blockers,
    items,
  };
}
