-- Optional Supabase / PostgreSQL Relational Schema with Row-Level Security
-- PRATIBHA runs on local relational SQLite (.pratibha-data/pratibha.db) by default.
-- Apply this schema when provisioning an external Supabase/PostgreSQL project.

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student',
  subscriber_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  selected_skill_id TEXT,
  onboarding_answers_json JSONB,
  recommendation_json JSONB,
  preferences_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mission_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  text_content TEXT NOT NULL DEFAULT '',
  asset_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, mission_id)
);

CREATE TABLE IF NOT EXISTS submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  submission_type TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER NOT NULL,
  verdict TEXT NOT NULL,
  feedback_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_key TEXT NOT NULL,
  title TEXT NOT NULL,
  plan_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS portfolio_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  title TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  project_description TEXT NOT NULL,
  ai_feedback_summary TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'private',
  completion_date TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  category TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  subscriber_id TEXT PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'free',
  mode TEXT NOT NULL DEFAULT 'test',
  is_live_subscription BOOLEAN NOT NULL DEFAULT false,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  provider_subscription_id TEXT,
  next_billing_at TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_cycle_end BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscriber_id TEXT NOT NULL REFERENCES subscriptions(subscriber_id) ON DELETE CASCADE,
  provider_payment_id TEXT NOT NULL,
  amount_inr NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL,
  mode TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS testing_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  tester_name TEXT NOT NULL,
  tester_role TEXT NOT NULL,
  worked_well TEXT NOT NULL,
  felt_confusing TEXT NOT NULL,
  bugs_encountered TEXT NOT NULL,
  ai_feedback_helpful TEXT NOT NULL,
  students_would_use TEXT NOT NULL,
  schools_would_adopt TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row-Level Security on all user tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE mission_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolio_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_self_access ON users FOR ALL USING (auth.uid() = id);
CREATE POLICY profiles_owner_access ON profiles FOR ALL USING (auth.uid() = user_id);
CREATE POLICY drafts_owner_access ON mission_drafts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY submissions_owner_access ON submissions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY projects_owner_access ON projects FOR ALL USING (auth.uid() = user_id);
CREATE POLICY portfolio_owner_access ON portfolio_entries FOR ALL USING (auth.uid() = user_id);
CREATE POLICY earnings_owner_access ON earnings FOR ALL USING (auth.uid() = user_id);
CREATE POLICY subscriptions_owner_read ON subscriptions FOR SELECT USING (auth.uid() = user_id);
