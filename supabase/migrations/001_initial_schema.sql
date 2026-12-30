-- PRATIBHA Production PostgreSQL Schema (Supabase-compatible)
-- Run in Supabase SQL Editor on a fresh project before migrating data from SQLite.
-- NOTE: Server routes using SUPABASE_SERVICE_ROLE_KEY bypass RLS; direct browser
-- access with SUPABASE_ANON_KEY is strictly restricted by the RLS policies below.

CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'educator', 'owner')),
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  recovery_salt TEXT NOT NULL,
  recovery_hash TEXT NOT NULL,
  subscriber_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  selected_skill_id TEXT,
  onboarding_answers_json JSONB,
  recommendation_json JSONB,
  preferences_json JSONB NOT NULL DEFAULT '{"theme":"dark","reducedMotion":false,"prefer2DConstellation":false}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  subscriber_id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'free',
  mode TEXT NOT NULL DEFAULT 'test',
  is_live_subscription BOOLEAN NOT NULL DEFAULT FALSE,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  provider_subscription_id TEXT,
  next_billing_at TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_cycle_end BOOLEAN NOT NULL DEFAULT FALSE,
  last_error TEXT,
  pending_checkout_id TEXT,
  pending_checkout_created_at TIMESTAMPTZ,
  processed_payment_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  pending_upi_proof_json JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_records (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL REFERENCES public.subscriptions(subscriber_id) ON DELETE CASCADE,
  provider_payment_id TEXT,
  provider_subscription_id TEXT,
  amount_inr INTEGER NOT NULL,
  status TEXT NOT NULL,
  mode TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.skill_path_progress (
  actor_key TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  is_started BOOLEAN NOT NULL DEFAULT FALSE,
  is_saved BOOLEAN NOT NULL DEFAULT FALSE,
  completed_lessons_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_missions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_score INTEGER,
  quiz_total INTEGER,
  evidence_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  added_to_prooffolio BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (actor_key, skill_id)
);

CREATE TABLE IF NOT EXISTS public.masterclass_progress (
  actor_key TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  current_day INTEGER NOT NULL DEFAULT 1,
  completed_days_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_steps_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_tasks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_results_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  testing_checklist_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  client_feedback_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.software_masterclass_progress (
  actor_key TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.business_learning_progress (
  actor_key TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.investment_mentor_history (
  actor_key TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  messages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.live_sessions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  host_name TEXT NOT NULL DEFAULT '',
  scheduled_date TEXT NOT NULL DEFAULT '',
  scheduled_time TEXT NOT NULL DEFAULT '',
  scheduled_at_label TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  rules_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  livekit_room_name TEXT NOT NULL,
  started_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast account lookups and billing audits
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_records_subscriber ON public.payment_records(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_business_learning_user ON public.business_learning_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_software_mc_user ON public.software_masterclass_progress(user_id);

-- Strict Row-Level Security (deny direct browser access by default; server uses service role)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_path_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.masterclass_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.software_masterclass_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investment_mentor_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
