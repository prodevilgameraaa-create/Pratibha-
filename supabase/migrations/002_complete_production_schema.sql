-- PRATIBHA Complete Production PostgreSQL Schema (Additive Migration 002)
-- Run in Supabase SQL Editor AFTER 001_initial_schema.sql.
-- Safe & idempotent: never drops tables or deletes existing data.
-- Server routes using SUPABASE_SERVICE_ROLE_KEY bypass RLS; direct browser
-- access with SUPABASE_ANON_KEY is denied by default on all tables below.

-- 1. Additive columns on existing 001 tables
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS account_id TEXT,
  ADD COLUMN IF NOT EXISTS recovery_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS recovery_generated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recovery_used_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recovery_version INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_account_id
  ON public.users(account_id)
  WHERE account_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_single_owner_user
  ON public.users(role)
  WHERE role = 'owner';

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS billing_cycle TEXT,
  ADD COLUMN IF NOT EXISTS last_coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ;

ALTER TABLE public.payment_records
  ADD COLUMN IF NOT EXISTS billing_cycle TEXT,
  ADD COLUMN IF NOT EXISTS original_amount_inr NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(5, 2),
  ADD COLUMN IF NOT EXISTS discount_amount_inr NUMERIC(12, 2);

ALTER TABLE public.masterclass_progress
  ADD COLUMN IF NOT EXISTS subscriber_id TEXT,
  ADD COLUMN IF NOT EXISTS saved_prompts_json JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.live_sessions
  ADD COLUMN IF NOT EXISTS waiting_room_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allow_self_unmute BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS allow_participant_camera BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS chat_mode TEXT NOT NULL DEFAULT 'everyone',
  ADD COLUMN IF NOT EXISTS recording_notice TEXT NOT NULL DEFAULT 'Unrecorded interactive classroom — private DMs are disabled for participant safety.',
  ADD COLUMN IF NOT EXISTS peak_concurrent_count INTEGER NOT NULL DEFAULT 0;

-- 2. Auth recovery & owner security tables
CREATE TABLE IF NOT EXISTS public.password_resets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_type TEXT NOT NULL DEFAULT 'password_reset',
  outcome TEXT NOT NULL DEFAULT 'success',
  method TEXT NOT NULL DEFAULT 'recovery_code',
  account_id_masked TEXT
);

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  recovery_version INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_attempts (
  id TEXT PRIMARY KEY,
  scope_hash TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.owner_credentials (
  id TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  version INTEGER NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  owner_email TEXT
);

CREATE TABLE IF NOT EXISTS public.owner_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  owner_email TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.owner_audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Core learning, projects, portfolio & earning workspace tables
CREATE TABLE IF NOT EXISTS public.mission_drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  text_content TEXT NOT NULL DEFAULT '',
  asset_id TEXT,
  file_name TEXT,
  mime_type TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, mission_id)
);

CREATE TABLE IF NOT EXISTS public.submissions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  submission_type TEXT NOT NULL,
  content TEXT NOT NULL,
  asset_id TEXT,
  file_name TEXT,
  mime_type TEXT,
  version INTEGER NOT NULL,
  verdict TEXT NOT NULL,
  feedback_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  project_key TEXT NOT NULL,
  title TEXT NOT NULL,
  plan_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, project_key)
);

CREATE TABLE IF NOT EXISTS public.achievements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ,
  UNIQUE(user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS public.portfolio_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  submission_id TEXT NOT NULL,
  title TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  skill_title TEXT NOT NULL,
  project_description TEXT NOT NULL,
  ai_feedback_summary TEXT NOT NULL,
  submission_type TEXT NOT NULL,
  text_content TEXT,
  asset_id TEXT,
  completion_date TEXT NOT NULL,
  visibility TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.earnings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL,
  category TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL,
  description TEXT NOT NULL,
  entry_type TEXT NOT NULL DEFAULT 'income',
  revenue_source TEXT NOT NULL DEFAULT 'service',
  project_id TEXT,
  project_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  mission_title TEXT NOT NULL,
  planned_minutes INTEGER NOT NULL,
  completed_minutes INTEGER NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS public.pro_workspaces (
  user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  website_project_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  explorer_roadmaps_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  explorer_feedback_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  explorer_progress_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  project_reviews_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.earning_hub_workspaces (
  user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.custom_skill_categories (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  short_label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  accent TEXT NOT NULL DEFAULT 'cyan',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.custom_skill_paths (
  id TEXT PRIMARY KEY,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  access_level TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'draft',
  is_builtin_override BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.skill_path_feedback (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL,
  actor_key TEXT NOT NULL,
  learner_label TEXT NOT NULL DEFAULT 'Learner',
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.earning_roadmap_progress (
  actor_key TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  completed_stages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  comms_practiced_count INTEGER NOT NULL DEFAULT 0,
  opportunities_researched_count INTEGER NOT NULL DEFAULT 0,
  proposals_prepared_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (actor_key, skill_id)
);

CREATE TABLE IF NOT EXISTS public.earning_opportunities (
  id TEXT PRIMARY KEY,
  actor_key TEXT NOT NULL,
  user_id TEXT,
  skill_id TEXT NOT NULL,
  skill_title TEXT NOT NULL,
  record_kind TEXT NOT NULL DEFAULT 'potential',
  customer_name TEXT NOT NULL,
  opportunity_type TEXT NOT NULL DEFAULT 'Service',
  channel TEXT NOT NULL DEFAULT 'Direct Outreach',
  contact_status TEXT NOT NULL DEFAULT 'researched',
  proposal_status TEXT NOT NULL DEFAULT 'none',
  follow_up_date TEXT NOT NULL DEFAULT '',
  project_status TEXT NOT NULL DEFAULT 'not-started',
  agreed_value_inr INTEGER NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'none',
  received_amount_inr INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.earning_simulation_submissions (
  id TEXT PRIMARY KEY,
  actor_key TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  scenario_title TEXT NOT NULL,
  submission_text TEXT NOT NULL,
  is_practice BOOLEAN NOT NULL DEFAULT TRUE,
  ai_verdict TEXT NOT NULL,
  ai_score INTEGER NOT NULL DEFAULT 0,
  ai_feedback_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.masterclass_support_tickets (
  id TEXT PRIMARY KEY,
  actor_key TEXT NOT NULL,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  learner_label TEXT NOT NULL,
  learner_email TEXT NOT NULL DEFAULT '',
  day_number INTEGER NOT NULL,
  lesson_title TEXT NOT NULL,
  question TEXT NOT NULL,
  ai_attempted_answer TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting_for_owner',
  owner_reply TEXT,
  replied_by_email TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.masterclass_final_projects (
  actor_key TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_evaluation_json JSONB,
  case_study_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.prooffolio_case_studies (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  actor_key TEXT NOT NULL,
  creator_label TEXT NOT NULL,
  session_id TEXT,
  mission_id TEXT NOT NULL,
  mission_title TEXT NOT NULL,
  project_title TEXT NOT NULL,
  wanted_to_build TEXT NOT NULL,
  skills_used_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  problems_faced TEXT NOT NULL,
  how_solved TEXT NOT NULL,
  actually_created TEXT NOT NULL,
  what_learned TEXT NOT NULL,
  improve_next TEXT NOT NULL,
  supporting_evidence TEXT NOT NULL,
  creator_public_permission BOOLEAN NOT NULL DEFAULT FALSE,
  ai_completeness_status TEXT NOT NULL,
  ai_feedback_summary TEXT NOT NULL,
  ai_supported_by_project BOOLEAN NOT NULL DEFAULT FALSE,
  owner_status TEXT NOT NULL DEFAULT 'private',
  owner_review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.testing_feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  tester_name TEXT NOT NULL,
  tester_role TEXT NOT NULL,
  worked_well TEXT NOT NULL,
  felt_confusing TEXT NOT NULL,
  bugs_encountered TEXT NOT NULL,
  ai_feedback_helpful TEXT NOT NULL,
  students_would_use TEXT NOT NULL,
  schools_would_adopt TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. PRATIBHA PAY, manual UPI, coupons & webhook audit tables
CREATE TABLE IF NOT EXISTS public.upi_proofs (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL,
  utr TEXT NOT NULL,
  payer_app TEXT NOT NULL,
  payer_name TEXT NOT NULL,
  amount_inr NUMERIC(12, 2) NOT NULL,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  original_amount_inr NUMERIC(12, 2),
  coupon_code TEXT,
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  discount_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  discount_percent NUMERIC(5, 2) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  eligible_plans_json JSONB NOT NULL DEFAULT '["monthly","annual"]'::jsonb,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  max_total_uses INTEGER,
  per_user_limit INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id TEXT PRIMARY KEY,
  coupon_id TEXT NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  coupon_code TEXT NOT NULL,
  subscriber_id TEXT NOT NULL,
  user_id TEXT,
  billing_cycle TEXT NOT NULL,
  original_amount_inr NUMERIC(12, 2) NOT NULL,
  discount_percent NUMERIC(5, 2) NOT NULL,
  discount_amount_inr NUMERIC(12, 2) NOT NULL,
  final_amount_inr NUMERIC(12, 2) NOT NULL,
  payment_reference TEXT NOT NULL UNIQUE,
  payment_provider TEXT NOT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_orders (
  id TEXT PRIMARY KEY,
  provider_order_id TEXT UNIQUE,
  provider_payment_id TEXT,
  subscriber_id TEXT NOT NULL,
  user_id TEXT,
  billing_cycle TEXT NOT NULL,
  original_amount_paise INTEGER NOT NULL,
  coupon_id TEXT,
  coupon_code TEXT,
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  discount_amount_paise INTEGER NOT NULL DEFAULT 0,
  final_amount_paise INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created',
  failure_reason TEXT,
  merchant_account_id TEXT,
  payment_method TEXT NOT NULL DEFAULT 'gpay_upi',
  mode TEXT NOT NULL DEFAULT 'test',
  transaction_reference TEXT,
  verification_status TEXT NOT NULL DEFAULT 'PENDING',
  verification_result TEXT,
  expires_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  refunded_at TIMESTAMPTZ,
  customer_email TEXT,
  customer_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'google_pay_provider',
  payload_hash TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.merchant_accounts (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  provider TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'test',
  masked_account_id TEXT NOT NULL,
  merchant_upi_id TEXT,
  env_key_ref TEXT,
  connection_status TEXT NOT NULL DEFAULT 'NOT_CONNECTED',
  verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  capabilities_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  connected_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  last_webhook_at TIMESTAMPTZ,
  last_reconciled_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pratibha_pay_transactions (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  provider_event_id TEXT UNIQUE,
  transaction_reference TEXT,
  merchant_account_id TEXT,
  subscriber_id TEXT NOT NULL,
  user_id TEXT,
  customer_email TEXT,
  customer_name TEXT,
  billing_cycle TEXT NOT NULL,
  expected_amount_paise INTEGER NOT NULL,
  received_amount_paise INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_method TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'test',
  status TEXT NOT NULL,
  verification_result TEXT NOT NULL,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  coupon_code TEXT,
  reconciled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Live classroom & workshop tables
CREATE TABLE IF NOT EXISTS public.live_announcements (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.live_session_participants (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  actor_key TEXT NOT NULL,
  user_id TEXT,
  display_name TEXT NOT NULL DEFAULT 'Learner',
  role TEXT NOT NULL DEFAULT 'participant',
  admitted_status TEXT NOT NULL DEFAULT 'admitted',
  opt_in_reminder BOOLEAN NOT NULL DEFAULT FALSE,
  muted_until TIMESTAMPTZ,
  removed_at TIMESTAMPTZ,
  muted_reason TEXT,
  mic_muted_by_host BOOLEAN NOT NULL DEFAULT FALSE,
  can_speak_override BOOLEAN NOT NULL DEFAULT FALSE,
  camera_restricted BOOLEAN NOT NULL DEFAULT FALSE,
  chat_muted_until TIMESTAMPTZ,
  chat_muted_permanently BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ,
  left_at TIMESTAMPTZ,
  attendance_seconds INTEGER NOT NULL DEFAULT 0,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, actor_key)
);

CREATE TABLE IF NOT EXISTS public.live_questions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  parent_question_id TEXT,
  actor_key TEXT NOT NULL,
  author_label TEXT NOT NULL,
  question_text TEXT NOT NULL,
  ai_classification TEXT NOT NULL DEFAULT 'APPROVED',
  ai_relevance_score INTEGER NOT NULL DEFAULT 80,
  ai_reason_category TEXT NOT NULL DEFAULT 'relevant_question',
  ai_private_notes TEXT NOT NULL DEFAULT '',
  user_explanation TEXT,
  final_status TEXT NOT NULL DEFAULT 'approved',
  owner_override BOOLEAN NOT NULL DEFAULT FALSE,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_answered BOOLEAN NOT NULL DEFAULT FALSE,
  host_answer_text TEXT,
  upvotes_count INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.question_upvotes (
  question_id TEXT NOT NULL REFERENCES public.live_questions(id) ON DELETE CASCADE,
  actor_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (question_id, actor_key)
);

CREATE TABLE IF NOT EXISTS public.question_reports (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES public.live_questions(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  actor_key TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(question_id, actor_key)
);

CREATE TABLE IF NOT EXISTS public.moderation_history (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES public.live_questions(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workshop_registrations (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  actor_key TEXT NOT NULL,
  opt_in_reminder BOOLEAN NOT NULL DEFAULT FALSE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, actor_key)
);

CREATE TABLE IF NOT EXISTS public.workshop_questions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  author_label TEXT NOT NULL,
  question_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'accepted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workshop_feedback (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  actor_key TEXT NOT NULL,
  clarity_rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.live_classroom_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  sender_actor_key TEXT NOT NULL,
  sender_participant_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL DEFAULT 'participant',
  message_text TEXT NOT NULL,
  message_type TEXT NOT NULL DEFAULT 'chat',
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.live_classroom_message_reports (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL REFERENCES public.live_classroom_messages(id) ON DELETE CASCADE,
  reporter_actor_key TEXT NOT NULL,
  reporter_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(message_id, reporter_actor_key)
);

CREATE TABLE IF NOT EXISTS public.live_classroom_moderation_logs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  moderator_actor_key TEXT NOT NULL,
  moderator_name TEXT NOT NULL,
  moderator_role TEXT NOT NULL DEFAULT 'host',
  action TEXT NOT NULL,
  target_actor_key TEXT,
  target_name TEXT,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Notifications (PRATIBHA PULSE) & Web Push tables
CREATE TABLE IF NOT EXISTS public.pulse_preferences (
  recipient_key TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  subscriber_id TEXT,
  email TEXT,
  reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_frequency TEXT NOT NULL DEFAULT 'smart',
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  email_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  learning_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  achievement_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  promotional_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  subscription_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  quiet_hours_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  quiet_start TEXT NOT NULL DEFAULT '22:00',
  quiet_end TEXT NOT NULL DEFAULT '07:00',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  unsubscribed_email BOOLEAN NOT NULL DEFAULT FALSE,
  last_meaningful_activity_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pulse_notifications (
  id TEXT PRIMARY KEY,
  recipient_key TEXT NOT NULL,
  user_id TEXT,
  subscriber_id TEXT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_url TEXT,
  dedupe_key TEXT NOT NULL UNIQUE,
  metadata_json JSONB,
  read_at TIMESTAMPTZ,
  clicked_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pulse_push_subscriptions (
  id TEXT PRIMARY KEY,
  recipient_key TEXT NOT NULL,
  user_id TEXT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.pulse_delivery_logs (
  id TEXT PRIMARY KEY,
  notification_id TEXT,
  recipient_key TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  error_code TEXT,
  error_message TEXT,
  provider_message_id TEXT,
  campaign_id TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pulse_campaigns (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  target_url TEXT,
  audience TEXT NOT NULL,
  send_push BOOLEAN NOT NULL DEFAULT FALSE,
  send_email BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'sent',
  created_by TEXT NOT NULL,
  total_targeted INTEGER NOT NULL DEFAULT 0,
  total_sent INTEGER NOT NULL DEFAULT 0,
  total_failed INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Privacy-first visitor analytics tables
CREATE TABLE IF NOT EXISTS public.visitor_sessions (
  session_id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  first_seen_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL,
  entry_path TEXT NOT NULL DEFAULT '/',
  last_path TEXT NOT NULL DEFAULT '/',
  traffic_source TEXT NOT NULL DEFAULT 'direct',
  referrer_host TEXT,
  device_category TEXT NOT NULL DEFAULT 'desktop',
  country_code TEXT,
  page_views_count INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  ist_date_key TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.visitor_page_views (
  id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  session_id TEXT NOT NULL REFERENCES public.visitor_sessions(session_id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  path TEXT NOT NULL,
  traffic_source TEXT NOT NULL DEFAULT 'direct',
  device_category TEXT NOT NULL DEFAULT 'desktop',
  country_code TEXT,
  viewed_at TIMESTAMPTZ NOT NULL,
  ist_date_key TEXT NOT NULL
);

-- 8. Performance & lookup indexes
CREATE INDEX IF NOT EXISTS idx_submissions_user_id ON public.submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_user_id ON public.portfolio_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_earnings_user_id ON public.earnings(user_id);
CREATE INDEX IF NOT EXISTS idx_upi_proofs_utr ON public.upi_proofs(utr);
CREATE INDEX IF NOT EXISTS idx_coupons_code ON public.coupons(code);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON public.coupon_redemptions(coupon_id, redeemed_at);
CREATE INDEX IF NOT EXISTS idx_payment_orders_sub ON public.payment_orders(subscriber_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pay_tx_order_id ON public.pratibha_pay_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_pay_tx_status ON public.pratibha_pay_transactions(status);
CREATE INDEX IF NOT EXISTS idx_pay_tx_created_at ON public.pratibha_pay_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_merchant_accounts_provider ON public.merchant_accounts(provider, enabled);
CREATE INDEX IF NOT EXISTS idx_pulse_notif_recipient ON public.pulse_notifications(recipient_key, created_at);
CREATE INDEX IF NOT EXISTS idx_pulse_push_recipient ON public.pulse_push_subscriptions(recipient_key);
CREATE INDEX IF NOT EXISTS idx_pulse_logs_sent ON public.pulse_delivery_logs(sent_at);
CREATE INDEX IF NOT EXISTS idx_live_questions_session ON public.live_questions(session_id);
CREATE INDEX IF NOT EXISTS idx_classroom_messages_session ON public.live_classroom_messages(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_visitor_sessions_date ON public.visitor_sessions(ist_date_key);
CREATE INDEX IF NOT EXISTS idx_visitor_pv_date ON public.visitor_page_views(ist_date_key);

-- 9. Strict Row-Level Security on every new table
ALTER TABLE public.password_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earning_hub_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_skill_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_skill_paths ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_path_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earning_roadmap_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earning_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earning_simulation_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.masterclass_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.masterclass_final_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prooffolio_case_studies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upi_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pratibha_pay_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_session_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_upvotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_classroom_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_classroom_message_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_classroom_moderation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_page_views ENABLE ROW LEVEL SECURITY;
