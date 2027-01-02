import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ACCOUNT_ID_ALPHABET } from '../../src/lib/authAndSyncRules.ts';
import { SEEDED_COUPONS } from '../../src/lib/pricingAndCouponRules.ts';
import { SEEDED_MARKETPLACE_CATEGORIES } from '../../src/lib/marketplaceRules.ts';

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), '.pratibha-data');
const configuredDbPath = process.env.SQLITE_DB_PATH?.trim();
const DB_FILE = configuredDbPath ? path.resolve(configuredDbPath) : path.join(DEFAULT_DATA_DIR, 'pratibha.db');
const DATA_DIR = path.dirname(DB_FILE);
const LEGACY_SUB_JSON = path.join(DEFAULT_DATA_DIR, 'subscriptions.json');

export function getResolvedDbPaths(): { dataDir: string; dbFile: string; customPath: boolean } {
  return { dataDir: DATA_DIR, dbFile: DB_FILE, customPath: Boolean(configuredDbPath) };
}

let dbInstance: DatabaseSync | null = null;
let dbExistedOnBoot: boolean | null = null;

export interface DbStartupDiagnostics {
  dbEngine: 'sqlite';
  customSqlitePath: boolean;
  dbExistedOnBoot: boolean;
  backupCount: number;
  latestBackupAt: string | null;
}

export function getDbStartupDiagnostics(): DbStartupDiagnostics {
  const backupDir = path.join(DATA_DIR, 'backups');
  let backupFiles: Array<{ mtimeMs: number; mtimeIso: string }> = [];
  if (fs.existsSync(backupDir)) {
    try {
      backupFiles = fs
        .readdirSync(backupDir)
        .filter((name) => name.endsWith('.db'))
        .map((name) => {
          const stat = fs.statSync(path.join(backupDir, name));
          return { mtimeMs: stat.mtimeMs, mtimeIso: stat.mtime.toISOString() };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);
    } catch {
      backupFiles = [];
    }
  }
  return {
    dbEngine: 'sqlite',
    customSqlitePath: Boolean(configuredDbPath),
    dbExistedOnBoot: dbExistedOnBoot ?? fs.existsSync(DB_FILE),
    backupCount: backupFiles.length,
    latestBackupAt: backupFiles[0]?.mtimeIso ?? null,
  };
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'student',
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      recovery_salt TEXT NOT NULL,
      recovery_hash TEXT NOT NULL,
      subscriber_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      used_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recovery_challenges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      recovery_version INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recovery_attempts (
      id TEXT PRIMARY KEY,
      scope_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL DEFAULT '',
      selected_skill_id TEXT,
      onboarding_answers_json TEXT,
      recommendation_json TEXT,
      preferences_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mission_drafts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mission_id TEXT NOT NULL,
      text_content TEXT NOT NULL DEFAULT '',
      asset_id TEXT,
      file_name TEXT,
      mime_type TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, mission_id)
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mission_id TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      submission_type TEXT NOT NULL,
      content TEXT NOT NULL,
      asset_id TEXT,
      file_name TEXT,
      mime_type TEXT,
      version INTEGER NOT NULL,
      verdict TEXT NOT NULL,
      feedback_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      project_key TEXT NOT NULL,
      title TEXT NOT NULL,
      plan_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, project_key)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      achievement_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      unlocked_at TEXT,
      UNIQUE(user_id, achievement_id)
    );

    CREATE TABLE IF NOT EXISTS portfolio_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS earnings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS focus_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mission_id TEXT NOT NULL,
      mission_title TEXT NOT NULL,
      planned_minutes INTEGER NOT NULL,
      completed_minutes INTEGER NOT NULL,
      completed INTEGER NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pro_workspaces (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      website_project_json TEXT NOT NULL,
      explorer_roadmaps_json TEXT NOT NULL,
      explorer_feedback_json TEXT NOT NULL,
      explorer_progress_json TEXT NOT NULL,
      project_reviews_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      subscriber_id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      plan TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'free',
      mode TEXT NOT NULL DEFAULT 'test',
      is_live_subscription INTEGER NOT NULL DEFAULT 0,
      provider TEXT NOT NULL DEFAULT 'razorpay',
      provider_subscription_id TEXT,
      next_billing_at TEXT,
      current_period_start TEXT,
      current_period_end TEXT,
      cancel_at_cycle_end INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      pending_checkout_id TEXT,
      pending_checkout_created_at TEXT,
      processed_payment_ids_json TEXT NOT NULL DEFAULT '[]',
      pending_upi_proof_json TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_records (
      id TEXT PRIMARY KEY,
      subscriber_id TEXT NOT NULL REFERENCES subscriptions(subscriber_id) ON DELETE CASCADE,
      provider_payment_id TEXT NOT NULL,
      provider_subscription_id TEXT NOT NULL,
      amount_inr REAL NOT NULL,
      status TEXT NOT NULL,
      mode TEXT NOT NULL,
      description TEXT NOT NULL,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS upi_proofs (
      id TEXT PRIMARY KEY,
      subscriber_id TEXT NOT NULL,
      utr TEXT NOT NULL,
      payer_app TEXT NOT NULL,
      payer_name TEXT NOT NULL,
      amount_inr REAL NOT NULL,
      status TEXT NOT NULL,
      submitted_at TEXT NOT NULL,
      reviewed_at TEXT,
      rejection_reason TEXT
    );

    CREATE TABLE IF NOT EXISTS owner_credentials (
      id TEXT PRIMARY KEY,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      version INTEGER NOT NULL,
      claimed_at TEXT NOT NULL,
      owner_email TEXT
    );

    CREATE TABLE IF NOT EXISTS owner_sessions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      owner_email TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS owner_audit_logs (
      id TEXT PRIMARY KEY,
      actor_email TEXT NOT NULL,
      action_type TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details_summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS live_sessions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      topic TEXT NOT NULL,
      category TEXT NOT NULL,
      host_name TEXT NOT NULL DEFAULT 'PRATIBHA Owner Host',
      scheduled_date TEXT NOT NULL,
      scheduled_time TEXT NOT NULL,
      scheduled_at_label TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      rules_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      livekit_room_name TEXT NOT NULL,
      started_at TEXT,
      paused_at TEXT,
      ended_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS live_announcements (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS live_session_participants (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
      actor_key TEXT NOT NULL,
      display_name TEXT NOT NULL DEFAULT 'Learner',
      opt_in_reminder INTEGER NOT NULL DEFAULT 0,
      muted_until TEXT,
      removed_at TEXT,
      muted_reason TEXT,
      registered_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      UNIQUE(session_id, actor_key)
    );

    CREATE TABLE IF NOT EXISTS live_questions (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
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
      owner_override INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_answered INTEGER NOT NULL DEFAULT 0,
      host_answer_text TEXT,
      upvotes_count INTEGER NOT NULL DEFAULT 0,
      report_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS question_upvotes (
      question_id TEXT NOT NULL REFERENCES live_questions(id) ON DELETE CASCADE,
      actor_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (question_id, actor_key)
    );

    CREATE TABLE IF NOT EXISTS question_reports (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL REFERENCES live_questions(id) ON DELETE CASCADE,
      session_id TEXT NOT NULL,
      actor_key TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(question_id, actor_key)
    );

    CREATE TABLE IF NOT EXISTS moderation_history (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL REFERENCES live_questions(id) ON DELETE CASCADE,
      session_id TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      previous_status TEXT NOT NULL,
      new_status TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS prooffolio_case_studies (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_key TEXT NOT NULL,
      creator_label TEXT NOT NULL,
      session_id TEXT,
      mission_id TEXT NOT NULL,
      mission_title TEXT NOT NULL,
      project_title TEXT NOT NULL,
      wanted_to_build TEXT NOT NULL,
      skills_used_json TEXT NOT NULL,
      problems_faced TEXT NOT NULL,
      how_solved TEXT NOT NULL,
      actually_created TEXT NOT NULL,
      what_learned TEXT NOT NULL,
      improve_next TEXT NOT NULL,
      supporting_evidence TEXT NOT NULL,
      creator_public_permission INTEGER NOT NULL DEFAULT 0,
      ai_completeness_status TEXT NOT NULL,
      ai_feedback_summary TEXT NOT NULL,
      ai_supported_by_project INTEGER NOT NULL DEFAULT 0,
      owner_status TEXT NOT NULL DEFAULT 'private',
      owner_review_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS testing_feedback (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      tester_name TEXT NOT NULL,
      tester_role TEXT NOT NULL,
      worked_well TEXT NOT NULL,
      felt_confusing TEXT NOT NULL,
      bugs_encountered TEXT NOT NULL,
      ai_feedback_helpful TEXT NOT NULL,
      students_would_use TEXT NOT NULL,
      schools_would_adopt TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS earning_hub_workspaces (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workshop_registrations (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      actor_key TEXT NOT NULL,
      opt_in_reminder INTEGER NOT NULL DEFAULT 0,
      registered_at TEXT NOT NULL,
      UNIQUE(session_id, actor_key)
    );

    CREATE TABLE IF NOT EXISTS workshop_questions (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      author_label TEXT NOT NULL,
      question_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'accepted',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workshop_feedback (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      actor_key TEXT NOT NULL,
      clarity_rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS masterclass_progress (
      actor_key TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      subscriber_id TEXT,
      current_day INTEGER NOT NULL DEFAULT 1,
      completed_days_json TEXT NOT NULL DEFAULT '[]',
      completed_steps_json TEXT NOT NULL DEFAULT '{}',
      completed_tasks_json TEXT NOT NULL DEFAULT '[]',
      quiz_results_json TEXT NOT NULL DEFAULT '{}',
      testing_checklist_json TEXT NOT NULL DEFAULT '{}',
      client_feedback_json TEXT NOT NULL DEFAULT '{}',
      saved_prompts_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS masterclass_support_tickets (
      id TEXT PRIMARY KEY,
      actor_key TEXT NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      learner_label TEXT NOT NULL,
      learner_email TEXT NOT NULL DEFAULT '',
      day_number INTEGER NOT NULL,
      lesson_title TEXT NOT NULL,
      question TEXT NOT NULL,
      ai_attempted_answer TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'waiting_for_owner',
      owner_reply TEXT,
      replied_by_email TEXT,
      replied_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS masterclass_final_projects (
      actor_key TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      payload_json TEXT NOT NULL,
      ai_evaluation_json TEXT,
      case_study_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS live_classroom_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
      sender_actor_key TEXT NOT NULL,
      sender_participant_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL DEFAULT 'participant',
      message_text TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'chat',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      deleted_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS live_classroom_message_reports (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
      message_id TEXT NOT NULL REFERENCES live_classroom_messages(id) ON DELETE CASCADE,
      reporter_actor_key TEXT NOT NULL,
      reporter_name TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      UNIQUE(message_id, reporter_actor_key)
    );

    CREATE TABLE IF NOT EXISTS live_classroom_moderation_logs (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
      moderator_actor_key TEXT NOT NULL,
      moderator_name TEXT NOT NULL,
      moderator_role TEXT NOT NULL DEFAULT 'host',
      action TEXT NOT NULL,
      target_actor_key TEXT,
      target_name TEXT,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_skill_categories (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      short_label TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      accent TEXT NOT NULL DEFAULT 'cyan',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_skill_paths (
      id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      access_level TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'draft',
      is_builtin_override INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_path_progress (
      actor_key TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      is_started INTEGER NOT NULL DEFAULT 0,
      is_saved INTEGER NOT NULL DEFAULT 0,
      completed_lessons_json TEXT NOT NULL DEFAULT '[]',
      completed_missions_json TEXT NOT NULL DEFAULT '[]',
      quiz_score INTEGER,
      quiz_total INTEGER,
      evidence_json TEXT NOT NULL DEFAULT '[]',
      added_to_prooffolio INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (actor_key, skill_id)
    );

    CREATE TABLE IF NOT EXISTS skill_path_feedback (
      id TEXT PRIMARY KEY,
      skill_id TEXT NOT NULL,
      actor_key TEXT NOT NULL,
      learner_label TEXT NOT NULL DEFAULT 'Learner',
      rating INTEGER NOT NULL DEFAULT 5,
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS business_learning_progress (
      actor_key TEXT PRIMARY KEY,
      user_id TEXT,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS investment_mentor_history (
      actor_key TEXT PRIMARY KEY,
      user_id TEXT,
      messages_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS earning_roadmap_progress (
      actor_key TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      completed_stages_json TEXT NOT NULL DEFAULT '[]',
      comms_practiced_count INTEGER NOT NULL DEFAULT 0,
      opportunities_researched_count INTEGER NOT NULL DEFAULT 0,
      proposals_prepared_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (actor_key, skill_id)
    );

    CREATE TABLE IF NOT EXISTS earning_opportunities (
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
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS earning_simulation_submissions (
      id TEXT PRIMARY KEY,
      actor_key TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      scenario_title TEXT NOT NULL,
      submission_text TEXT NOT NULL,
      is_practice INTEGER NOT NULL DEFAULT 1,
      ai_verdict TEXT NOT NULL,
      ai_score INTEGER NOT NULL DEFAULT 0,
      ai_feedback_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      discount_percent REAL NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      eligible_plans_json TEXT NOT NULL DEFAULT '["monthly","annual"]',
      starts_at TEXT,
      ends_at TEXT,
      max_total_uses INTEGER,
      per_user_limit INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupon_redemptions (
      id TEXT PRIMARY KEY,
      coupon_id TEXT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
      coupon_code TEXT NOT NULL,
      subscriber_id TEXT NOT NULL,
      user_id TEXT,
      billing_cycle TEXT NOT NULL,
      original_amount_inr REAL NOT NULL,
      discount_percent REAL NOT NULL,
      discount_amount_inr REAL NOT NULL,
      final_amount_inr REAL NOT NULL,
      payment_reference TEXT NOT NULL UNIQUE,
      payment_provider TEXT NOT NULL,
      redeemed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_orders (
      id TEXT PRIMARY KEY,
      provider_order_id TEXT UNIQUE,
      provider_payment_id TEXT,
      subscriber_id TEXT NOT NULL,
      user_id TEXT,
      billing_cycle TEXT NOT NULL,
      original_amount_paise INTEGER NOT NULL,
      coupon_id TEXT,
      coupon_code TEXT,
      discount_percent REAL NOT NULL DEFAULT 0,
      discount_amount_paise INTEGER NOT NULL DEFAULT 0,
      final_amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'created',
      failure_reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_webhook_events (
      event_id TEXT PRIMARY KEY,
      event_name TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'razorpay',
      payload_hash TEXT NOT NULL,
      received_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS merchant_accounts (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      provider TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'test',
      masked_account_id TEXT NOT NULL,
      merchant_upi_id TEXT,
      env_key_ref TEXT,
      connection_status TEXT NOT NULL DEFAULT 'NOT_CONNECTED',
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
      is_default INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      capabilities_json TEXT NOT NULL DEFAULT '[]',
      connected_at TEXT,
      last_verified_at TEXT,
      last_webhook_at TEXT,
      last_reconciled_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pratibha_pay_transactions (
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
      signature_valid INTEGER NOT NULL DEFAULT 0,
      coupon_code TEXT,
      reconciled_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_pay_tx_order_id ON pratibha_pay_transactions(order_id);
    CREATE INDEX IF NOT EXISTS idx_pay_tx_status ON pratibha_pay_transactions(status);
    CREATE INDEX IF NOT EXISTS idx_pay_tx_created_at ON pratibha_pay_transactions(created_at);
    CREATE INDEX IF NOT EXISTS idx_merchant_accounts_provider ON merchant_accounts(provider, enabled);

    CREATE TABLE IF NOT EXISTS payment_activity_logs (
      id TEXT PRIMARY KEY,
      order_id TEXT,
      transaction_id TEXT,
      event_type TEXT NOT NULL,
      actor TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT,
      details TEXT NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_pay_activity_created ON payment_activity_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_pay_activity_order ON payment_activity_logs(order_id);

    CREATE TABLE IF NOT EXISTS payment_qr_settings (
      id TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      image_base64 TEXT NOT NULL,
      file_name TEXT,
      byte_size INTEGER NOT NULL,
      upi_id TEXT,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    );



    CREATE TABLE IF NOT EXISTS pulse_preferences (
      recipient_key TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      subscriber_id TEXT,
      email TEXT,
      reminders_enabled INTEGER NOT NULL DEFAULT 1,
      reminder_frequency TEXT NOT NULL DEFAULT 'smart',
      in_app_enabled INTEGER NOT NULL DEFAULT 1,
      push_enabled INTEGER NOT NULL DEFAULT 0,
      email_enabled INTEGER NOT NULL DEFAULT 0,
      learning_enabled INTEGER NOT NULL DEFAULT 1,
      achievement_enabled INTEGER NOT NULL DEFAULT 1,
      promotional_enabled INTEGER NOT NULL DEFAULT 1,
      subscription_enabled INTEGER NOT NULL DEFAULT 1,
      quiet_hours_enabled INTEGER NOT NULL DEFAULT 1,
      quiet_start TEXT NOT NULL DEFAULT '22:00',
      quiet_end TEXT NOT NULL DEFAULT '07:00',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      unsubscribed_email INTEGER NOT NULL DEFAULT 0,
      last_meaningful_activity_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pulse_notifications (
      id TEXT PRIMARY KEY,
      recipient_key TEXT NOT NULL,
      user_id TEXT,
      subscriber_id TEXT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      target_url TEXT,
      dedupe_key TEXT NOT NULL UNIQUE,
      metadata_json TEXT,
      read_at TEXT,
      clicked_at TEXT,
      deleted_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pulse_push_subscriptions (
      id TEXT PRIMARY KEY,
      recipient_key TEXT NOT NULL,
      user_id TEXT,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT,
      created_at TEXT NOT NULL,
      revoked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS pulse_delivery_logs (
      id TEXT PRIMARY KEY,
      notification_id TEXT,
      recipient_key TEXT NOT NULL,
      channel TEXT NOT NULL,
      status TEXT NOT NULL,
      error_code TEXT,
      error_message TEXT,
      provider_message_id TEXT,
      campaign_id TEXT,
      sent_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pulse_campaigns (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL,
      target_url TEXT,
      audience TEXT NOT NULL,
      send_push INTEGER NOT NULL DEFAULT 0,
      send_email INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'sent',
      created_by TEXT NOT NULL,
      total_targeted INTEGER NOT NULL DEFAULT 0,
      total_sent INTEGER NOT NULL DEFAULT 0,
      total_failed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_submissions_user_id ON submissions(user_id);
    CREATE INDEX IF NOT EXISTS idx_portfolio_user_id ON portfolio_entries(user_id);
    CREATE INDEX IF NOT EXISTS idx_earnings_user_id ON earnings(user_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_status_period_end ON subscriptions(status, current_period_end);
    CREATE INDEX IF NOT EXISTS idx_upi_proofs_utr ON upi_proofs(utr);
    CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
    CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id, redeemed_at);
    CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_sub ON coupon_redemptions(subscriber_id, coupon_id);
    CREATE INDEX IF NOT EXISTS idx_payment_orders_sub ON payment_orders(subscriber_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_pulse_prefs_user ON pulse_preferences(user_id);
    CREATE INDEX IF NOT EXISTS idx_pulse_prefs_activity ON pulse_preferences(last_meaningful_activity_at);
    CREATE INDEX IF NOT EXISTS idx_pulse_notif_recipient ON pulse_notifications(recipient_key, created_at);
    CREATE INDEX IF NOT EXISTS idx_pulse_push_recipient ON pulse_push_subscriptions(recipient_key);
    CREATE INDEX IF NOT EXISTS idx_pulse_logs_sent ON pulse_delivery_logs(sent_at);
    CREATE INDEX IF NOT EXISTS idx_pulse_logs_campaign ON pulse_delivery_logs(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_workshop_questions_session ON workshop_questions(session_id);
    CREATE INDEX IF NOT EXISTS idx_live_questions_session ON live_questions(session_id);
    CREATE INDEX IF NOT EXISTS idx_live_participants_session ON live_session_participants(session_id);
    CREATE INDEX IF NOT EXISTS idx_case_studies_owner_status ON prooffolio_case_studies(owner_status);
    CREATE INDEX IF NOT EXISTS idx_masterclass_support_status ON masterclass_support_tickets(status);
    CREATE INDEX IF NOT EXISTS idx_masterclass_support_actor ON masterclass_support_tickets(actor_key);
    CREATE INDEX IF NOT EXISTS idx_classroom_messages_session ON live_classroom_messages(session_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_classroom_reports_session ON live_classroom_message_reports(session_id, status);
    CREATE INDEX IF NOT EXISTS idx_classroom_modlogs_session ON live_classroom_moderation_logs(session_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_skill_feedback_skill ON skill_path_feedback(skill_id);
    CREATE INDEX IF NOT EXISTS idx_earning_opps_actor ON earning_opportunities(actor_key, skill_id);
    CREATE INDEX IF NOT EXISTS idx_earning_sims_actor ON earning_simulation_submissions(actor_key, skill_id);
    CREATE INDEX IF NOT EXISTS idx_recovery_challenges_user ON recovery_challenges(user_id);
    CREATE INDEX IF NOT EXISTS idx_recovery_attempts_scope ON recovery_attempts(scope_hash, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_single_owner_user ON users(role) WHERE role = 'owner';

    -- Privacy-first anonymous website visitor analytics (separate from billing/payments)
    CREATE TABLE IF NOT EXISTS visitor_sessions (
      session_id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      first_seen_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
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

    CREATE TABLE IF NOT EXISTS visitor_page_views (
      id TEXT PRIMARY KEY,
      event_key TEXT NOT NULL UNIQUE,
      session_id TEXT NOT NULL REFERENCES visitor_sessions(session_id) ON DELETE CASCADE,
      visitor_id TEXT NOT NULL,
      path TEXT NOT NULL,
      traffic_source TEXT NOT NULL DEFAULT 'direct',
      device_category TEXT NOT NULL DEFAULT 'desktop',
      country_code TEXT,
      viewed_at TEXT NOT NULL,
      ist_date_key TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_visitor_sessions_last_seen ON visitor_sessions(last_seen_at);
    CREATE INDEX IF NOT EXISTS idx_visitor_sessions_date ON visitor_sessions(ist_date_key);
    CREATE INDEX IF NOT EXISTS idx_visitor_sessions_visitor ON visitor_sessions(visitor_id);
    CREATE INDEX IF NOT EXISTS idx_visitor_pv_date ON visitor_page_views(ist_date_key);
    CREATE INDEX IF NOT EXISTS idx_visitor_pv_path ON visitor_page_views(path);
    CREATE INDEX IF NOT EXISTS idx_visitor_pv_session ON visitor_page_views(session_id);

    CREATE TABLE IF NOT EXISTS web_editor_projects (
      id TEXT PRIMARY KEY,
      owner_actor_key TEXT NOT NULL,
      owner_user_id TEXT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      published_slug TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'draft',
      document_json TEXT NOT NULL,
      published_document_json TEXT,
      versions_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published_at TEXT
    );

    CREATE TABLE IF NOT EXISTS uploaded_assets (
      id TEXT PRIMARY KEY,
      owner_actor_key TEXT NOT NULL,
      owner_user_id TEXT,
      purpose TEXT NOT NULL DEFAULT 'website-image',
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      public_url TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      model TEXT NOT NULL,
      status TEXT NOT NULL,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      actor_key TEXT,
      user_role TEXT,
      error_code TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_web_editor_owner ON web_editor_projects(owner_actor_key, updated_at);
    CREATE INDEX IF NOT EXISTS idx_web_editor_user ON web_editor_projects(owner_user_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_web_editor_published ON web_editor_projects(status, published_slug);
    CREATE INDEX IF NOT EXISTS idx_uploaded_assets_owner ON uploaded_assets(owner_actor_key, created_at);
    CREATE INDEX IF NOT EXISTS idx_uploaded_assets_purpose ON uploaded_assets(purpose, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_usage_action ON ai_usage_logs(action, status);

    CREATE TABLE IF NOT EXISTS seo_articles (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      meta_title TEXT,
      meta_description TEXT,
      category TEXT NOT NULL DEFAULT 'Digital Skills',
      excerpt TEXT NOT NULL DEFAULT '',
      body_markdown TEXT NOT NULL DEFAULT '',
      related_skill_ids_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'draft',
      author_name TEXT NOT NULL DEFAULT 'PRATIBHA Team',
      reading_time_minutes INTEGER NOT NULL DEFAULT 4,
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seo_indexed_pages (
      url_path TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'pending',
      last_checked_at TEXT,
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seo_audit_checks (
      check_key TEXT PRIMARY KEY,
      completed INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_seo_articles_status ON seo_articles(status, published_at);

    -- PRATIBHA SHOP MARKETPLACE TABLES
    CREATE TABLE IF NOT EXISTS marketplace_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon_key TEXT NOT NULL DEFAULT 'box',
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS creator_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      handle TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      avatar_url TEXT,
      bio TEXT NOT NULL DEFAULT '',
      skills_json TEXT NOT NULL DEFAULT '[]',
      portfolio_projects_json TEXT NOT NULL DEFAULT '[]',
      is_verified INTEGER NOT NULL DEFAULT 0,
      verified_at TEXT,
      seller_status TEXT NOT NULL DEFAULT 'active',
      age_group TEXT NOT NULL DEFAULT '18_plus',
      guardian_name TEXT,
      guardian_email TEXT,
      guardian_consent_confirmed INTEGER NOT NULL DEFAULT 0,
      guardian_consent_at TEXT,
      guardian_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_listings (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      seller_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES marketplace_categories(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      product_type TEXT NOT NULL DEFAULT 'digital_download',
      price_inr INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      preview_images_json TEXT NOT NULL DEFAULT '[]',
      deliverable_summary TEXT NOT NULL DEFAULT '',
      availability_status TEXT NOT NULL DEFAULT 'available',
      review_status TEXT NOT NULL DEFAULT 'pending_review',
      review_note TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_listing_reviews (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      reviewer_email TEXT NOT NULL,
      action TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_wishlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, listing_id)
    );

    CREATE TABLE IF NOT EXISTS marketplace_carts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, listing_id)
    );

    CREATE TABLE IF NOT EXISTS marketplace_enquiries (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      buyer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seller_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      seller_reply TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      replied_at TEXT
    );

    CREATE TABLE IF NOT EXISTS marketplace_orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      buyer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      buyer_note TEXT NOT NULL DEFAULT '',
      subtotal_paise INTEGER NOT NULL DEFAULT 0,
      total_paise INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'enquiry_requested',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      payment_provider TEXT NOT NULL DEFAULT 'none_enquiry',
      provider_order_id TEXT UNIQUE,
      provider_payment_id TEXT,
      paid_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
      listing_id TEXT REFERENCES marketplace_listings(id) ON DELETE SET NULL,
      seller_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title_snapshot TEXT NOT NULL,
      product_type_snapshot TEXT NOT NULL,
      unit_price_inr INTEGER NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL DEFAULT 1,
      line_total_paise INTEGER NOT NULL DEFAULT 0,
      fulfillment_status TEXT NOT NULL DEFAULT 'pending',
      seller_note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_reports (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      reporter_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      resolution_note TEXT,
      reviewed_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_mkt_listings_status ON marketplace_listings(review_status, availability_status, published_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_listings_category ON marketplace_listings(category_id, review_status);
    CREATE INDEX IF NOT EXISTS idx_mkt_listings_seller ON marketplace_listings(seller_user_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_listings_featured ON marketplace_listings(is_featured, review_status);
    CREATE INDEX IF NOT EXISTS idx_mkt_reviews_listing ON marketplace_listing_reviews(listing_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_wishlist_user ON marketplace_wishlists(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_cart_user ON marketplace_carts(user_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_enquiries_buyer ON marketplace_enquiries(buyer_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_enquiries_seller ON marketplace_enquiries(seller_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_orders_buyer ON marketplace_orders(buyer_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_orders_status ON marketplace_orders(status, payment_status, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_order_items_order ON marketplace_order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_mkt_order_items_seller ON marketplace_order_items(seller_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_reports_status ON marketplace_reports(status, created_at);

    CREATE TABLE IF NOT EXISTS marketplace_conversations (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      buyer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seller_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agreed_price_inr INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      buyer_acknowledged_at TEXT,
      seller_acknowledged_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(listing_id, buyer_user_id, seller_user_id)
    );

    CREATE TABLE IF NOT EXISTS marketplace_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES marketplace_conversations(id) ON DELETE CASCADE,
      sender_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      sender_role TEXT NOT NULL DEFAULT 'buyer',
      kind TEXT NOT NULL DEFAULT 'text',
      body TEXT NOT NULL,
      contact_warning TEXT,
      delivery_id TEXT,
      evidence_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_deliveries (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES marketplace_conversations(id) ON DELETE CASCADE,
      listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      seller_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      buyer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL DEFAULT 1,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'submitted',
      buyer_response_note TEXT,
      buyer_responded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_delivery_files (
      id TEXT PRIMARY KEY,
      delivery_id TEXT REFERENCES marketplace_deliveries(id) ON DELETE SET NULL,
      conversation_id TEXT NOT NULL REFERENCES marketplace_conversations(id) ON DELETE CASCADE,
      uploader_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL DEFAULT 'final_delivery',
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      extension TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      scan_status TEXT NOT NULL DEFAULT 'scan_unavailable',
      scan_engine TEXT NOT NULL DEFAULT 'none',
      scan_detail TEXT NOT NULL DEFAULT '',
      is_quarantined INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_payment_evidence (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES marketplace_conversations(id) ON DELETE CASCADE,
      uploader_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      uploader_role TEXT NOT NULL,
      file_id TEXT REFERENCES marketplace_delivery_files(id) ON DELETE SET NULL,
      note TEXT NOT NULL DEFAULT '',
      verification_label TEXT NOT NULL DEFAULT 'UNVERIFIED',
      advisory_flags_json TEXT NOT NULL DEFAULT '[]',
      flagged_for_human_review INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      conversation_id TEXT,
      listing_slug TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_blocks (
      id TEXT PRIMARY KEY,
      blocker_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(blocker_user_id, blocked_user_id)
    );

    CREATE TABLE IF NOT EXISTS marketplace_moderation_reports (
      id TEXT PRIMARY KEY,
      target_type TEXT NOT NULL,
      listing_id TEXT REFERENCES marketplace_listings(id) ON DELETE SET NULL,
      conversation_id TEXT REFERENCES marketplace_conversations(id) ON DELETE SET NULL,
      message_id TEXT,
      reported_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      file_id TEXT REFERENCES marketplace_delivery_files(id) ON DELETE SET NULL,
      reporter_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      resolution_note TEXT,
      reviewed_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_user_warnings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      issued_by TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_audit_logs (
      id TEXT PRIMARY KEY,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_mkt_conv_buyer ON marketplace_conversations(buyer_user_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_conv_seller ON marketplace_conversations(seller_user_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_msg_conv ON marketplace_messages(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_msg_unread ON marketplace_messages(conversation_id, is_read, sender_user_id);
    CREATE INDEX IF NOT EXISTS idx_mkt_deliv_conv ON marketplace_deliveries(conversation_id, version_number);
    CREATE INDEX IF NOT EXISTS idx_mkt_deliv_seller ON marketplace_deliveries(seller_user_id, status);
    CREATE INDEX IF NOT EXISTS idx_mkt_files_conv ON marketplace_delivery_files(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_files_sha ON marketplace_delivery_files(sha256);
    CREATE INDEX IF NOT EXISTS idx_mkt_files_quar ON marketplace_delivery_files(is_quarantined, scan_status);
    CREATE INDEX IF NOT EXISTS idx_mkt_evidence_conv ON marketplace_payment_evidence(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_notif_user ON marketplace_notifications(user_id, is_read, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_blocks_pair ON marketplace_blocks(blocker_user_id, blocked_user_id);
    CREATE INDEX IF NOT EXISTS idx_mkt_modrep_status ON marketplace_moderation_reports(status, target_type, created_at);
    CREATE INDEX IF NOT EXISTS idx_mkt_audit_time ON marketplace_audit_logs(created_at);
  `);

  // Idempotently seed the 10 official PRATIBHA SHOP categories
  const seedCategoryNow = new Date().toISOString();
  const seedCatStmt = db.prepare(`
    INSERT OR IGNORE INTO marketplace_categories (
      id, slug, name, description, icon_key, display_order, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  for (const cat of SEEDED_MARKETPLACE_CATEGORIES) {
    seedCatStmt.run(
      cat.id,
      cat.slug,
      cat.name,
      cat.description,
      cat.iconKey,
      cat.displayOrder,
      seedCategoryNow,
      seedCategoryNow,
    );
  }

  // Safe idempotent column migrations for Account ID & single-use recovery code tracking
  const usersCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const usersColSet = new Set(usersCols.map((c) => c.name));
  if (!usersColSet.has('account_id')) {
    db.exec(`ALTER TABLE users ADD COLUMN account_id TEXT;`);
  }
  if (!usersColSet.has('recovery_status')) {
    db.exec(`ALTER TABLE users ADD COLUMN recovery_status TEXT NOT NULL DEFAULT 'active';`);
  }
  if (!usersColSet.has('recovery_generated_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN recovery_generated_at TEXT;`);
  }
  if (!usersColSet.has('recovery_used_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN recovery_used_at TEXT;`);
  }
  if (!usersColSet.has('recovery_version')) {
    db.exec(`ALTER TABLE users ADD COLUMN recovery_version INTEGER NOT NULL DEFAULT 1;`);
  }

  db.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_account_id ON users(account_id) WHERE account_id IS NOT NULL;`,
  );

  // Backfill unique permanent PRA-XXXX-XXXX Account IDs for any existing users without one
  const usersMissingId = db
    .prepare(`SELECT id, created_at, recovery_generated_at FROM users WHERE account_id IS NULL OR TRIM(account_id) = ''`)
    .all() as Array<{ id: string; created_at: string; recovery_generated_at: string | null }>;
  if (usersMissingId.length > 0) {
    const checkExisting = db.prepare(`SELECT 1 FROM users WHERE account_id = ? LIMIT 1`);
    const updateUser = db.prepare(
      `UPDATE users SET account_id = ?, recovery_generated_at = COALESCE(recovery_generated_at, ?) WHERE id = ?`,
    );
    const makeId = () => {
      let part1 = '';
      let part2 = '';
      for (let i = 0; i < 4; i++) {
        part1 += ACCOUNT_ID_ALPHABET[crypto.randomInt(ACCOUNT_ID_ALPHABET.length)];
        part2 += ACCOUNT_ID_ALPHABET[crypto.randomInt(ACCOUNT_ID_ALPHABET.length)];
      }
      return `PRA-${part1}-${part2}`;
    };
    for (const u of usersMissingId) {
      let candidate = makeId();
      while (checkExisting.get(candidate)) {
        candidate = makeId();
      }
      updateUser.run(candidate, u.created_at, u.id);
    }
  }

  // Safe idempotent column migrations for password_resets audit log (no secrets ever stored)
  const resetCols = db.prepare('PRAGMA table_info(password_resets)').all() as Array<{ name: string }>;
  const resetColSet = new Set(resetCols.map((c) => c.name));
  if (!resetColSet.has('event_type')) {
    db.exec(`ALTER TABLE password_resets ADD COLUMN event_type TEXT NOT NULL DEFAULT 'password_reset';`);
  }
  if (!resetColSet.has('outcome')) {
    db.exec(`ALTER TABLE password_resets ADD COLUMN outcome TEXT NOT NULL DEFAULT 'success';`);
  }
  if (!resetColSet.has('method')) {
    db.exec(`ALTER TABLE password_resets ADD COLUMN method TEXT NOT NULL DEFAULT 'recovery_code';`);
  }
  if (!resetColSet.has('account_id_masked')) {
    db.exec(`ALTER TABLE password_resets ADD COLUMN account_id_masked TEXT;`);
  }

  // Safe idempotent column migrations
  const ownerCredCols = db.prepare('PRAGMA table_info(owner_credentials)').all() as Array<{ name: string }>;
  const ownerCredSet = new Set(ownerCredCols.map((c) => c.name));
  if (!ownerCredSet.has('owner_email')) {
    db.exec(`ALTER TABLE owner_credentials ADD COLUMN owner_email TEXT;`);
  }

  const earningsCols = db.prepare('PRAGMA table_info(earnings)').all() as Array<{ name: string }>;
  const colSet = new Set(earningsCols.map((c) => c.name));
  if (!colSet.has('entry_type')) {
    db.exec(`ALTER TABLE earnings ADD COLUMN entry_type TEXT NOT NULL DEFAULT 'income';`);
  }
  if (!colSet.has('revenue_source')) {
    db.exec(`ALTER TABLE earnings ADD COLUMN revenue_source TEXT NOT NULL DEFAULT 'service';`);
  }
  if (!colSet.has('project_id')) {
    db.exec(`ALTER TABLE earnings ADD COLUMN project_id TEXT;`);
  }
  if (!colSet.has('project_name')) {
    db.exec(`ALTER TABLE earnings ADD COLUMN project_name TEXT;`);
  }

  const liveSessionCols = db.prepare('PRAGMA table_info(live_sessions)').all() as Array<{ name: string }>;
  const liveSessSet = new Set(liveSessionCols.map((c) => c.name));
  if (!liveSessSet.has('waiting_room_enabled')) {
    db.exec(`ALTER TABLE live_sessions ADD COLUMN waiting_room_enabled INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!liveSessSet.has('allow_self_unmute')) {
    db.exec(`ALTER TABLE live_sessions ADD COLUMN allow_self_unmute INTEGER NOT NULL DEFAULT 1;`);
  }
  if (!liveSessSet.has('allow_participant_camera')) {
    db.exec(`ALTER TABLE live_sessions ADD COLUMN allow_participant_camera INTEGER NOT NULL DEFAULT 1;`);
  }
  if (!liveSessSet.has('chat_mode')) {
    db.exec(`ALTER TABLE live_sessions ADD COLUMN chat_mode TEXT NOT NULL DEFAULT 'everyone';`);
  }
  if (!liveSessSet.has('recording_notice')) {
    db.exec(`ALTER TABLE live_sessions ADD COLUMN recording_notice TEXT NOT NULL DEFAULT 'Unrecorded interactive classroom — private DMs are disabled for participant safety.';`);
  }
  if (!liveSessSet.has('peak_concurrent_count')) {
    db.exec(`ALTER TABLE live_sessions ADD COLUMN peak_concurrent_count INTEGER NOT NULL DEFAULT 0;`);
  }

  const partCols = db.prepare('PRAGMA table_info(live_session_participants)').all() as Array<{ name: string }>;
  const partSet = new Set(partCols.map((c) => c.name));
  if (!partSet.has('user_id')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN user_id TEXT;`);
  }
  if (!partSet.has('role')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN role TEXT NOT NULL DEFAULT 'participant';`);
  }
  if (!partSet.has('admitted_status')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN admitted_status TEXT NOT NULL DEFAULT 'admitted';`);
  }
  if (!partSet.has('mic_muted_by_host')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN mic_muted_by_host INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!partSet.has('can_speak_override')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN can_speak_override INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!partSet.has('camera_restricted')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN camera_restricted INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!partSet.has('chat_muted_until')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN chat_muted_until TEXT;`);
  }
  if (!partSet.has('chat_muted_permanently')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN chat_muted_permanently INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!partSet.has('joined_at')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN joined_at TEXT;`);
  }
  if (!partSet.has('left_at')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN left_at TEXT;`);
  }
  if (!partSet.has('attendance_seconds')) {
    db.exec(`ALTER TABLE live_session_participants ADD COLUMN attendance_seconds INTEGER NOT NULL DEFAULT 0;`);
  }

  // Safe idempotent column migrations for Annual/Monthly plans and Coupon tracking
  const subCols = db.prepare('PRAGMA table_info(subscriptions)').all() as Array<{ name: string }>;
  const subSet = new Set(subCols.map((c) => c.name));
  if (!subSet.has('billing_cycle')) {
    db.exec(`ALTER TABLE subscriptions ADD COLUMN billing_cycle TEXT;`);
  }
  if (!subSet.has('last_coupon_code')) {
    db.exec(`ALTER TABLE subscriptions ADD COLUMN last_coupon_code TEXT;`);
  }
  if (!subSet.has('current_period_start')) {
    db.exec(`ALTER TABLE subscriptions ADD COLUMN current_period_start TEXT;`);
  }

  const upiCols = db.prepare('PRAGMA table_info(upi_proofs)').all() as Array<{ name: string }>;
  const upiSet = new Set(upiCols.map((c) => c.name));
  if (!upiSet.has('billing_cycle')) {
    db.exec(`ALTER TABLE upi_proofs ADD COLUMN billing_cycle TEXT NOT NULL DEFAULT 'monthly';`);
  }
  if (!upiSet.has('original_amount_inr')) {
    db.exec(`ALTER TABLE upi_proofs ADD COLUMN original_amount_inr REAL;`);
  }
  if (!upiSet.has('coupon_code')) {
    db.exec(`ALTER TABLE upi_proofs ADD COLUMN coupon_code TEXT;`);
  }
  if (!upiSet.has('discount_percent')) {
    db.exec(`ALTER TABLE upi_proofs ADD COLUMN discount_percent REAL NOT NULL DEFAULT 0;`);
  }
  if (!upiSet.has('discount_amount_inr')) {
    db.exec(`ALTER TABLE upi_proofs ADD COLUMN discount_amount_inr REAL NOT NULL DEFAULT 0;`);
  }

  const payCols = db.prepare('PRAGMA table_info(payment_records)').all() as Array<{ name: string }>;
  const paySet = new Set(payCols.map((c) => c.name));
  if (!paySet.has('billing_cycle')) {
    db.exec(`ALTER TABLE payment_records ADD COLUMN billing_cycle TEXT;`);
  }
  if (!paySet.has('original_amount_inr')) {
    db.exec(`ALTER TABLE payment_records ADD COLUMN original_amount_inr REAL;`);
  }
  if (!paySet.has('coupon_code')) {
    db.exec(`ALTER TABLE payment_records ADD COLUMN coupon_code TEXT;`);
  }
  if (!paySet.has('discount_percent')) {
    db.exec(`ALTER TABLE payment_records ADD COLUMN discount_percent REAL;`);
  }
  if (!paySet.has('discount_amount_inr')) {
    db.exec(`ALTER TABLE payment_records ADD COLUMN discount_amount_inr REAL;`);
  }

  // Safe idempotent column migrations for PRATIBHA PAY orders
  const poCols = db.prepare('PRAGMA table_info(payment_orders)').all() as Array<{ name: string }>;
  const poSet = new Set(poCols.map((c) => c.name));
  if (!poSet.has('merchant_account_id')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN merchant_account_id TEXT;`);
  }
  if (!poSet.has('payment_method')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'upi';`);
  }
  if (!poSet.has('mode')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN mode TEXT NOT NULL DEFAULT 'test';`);
  }
  if (!poSet.has('transaction_reference')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN transaction_reference TEXT;`);
  }
  if (!poSet.has('verification_status')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'PENDING';`);
  }
  if (!poSet.has('verification_result')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN verification_result TEXT;`);
  }
  if (!poSet.has('expires_at')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN expires_at TEXT;`);
  }
  if (!poSet.has('verified_at')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN verified_at TEXT;`);
  }
  if (!poSet.has('refunded_at')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN refunded_at TEXT;`);
  }
  if (!poSet.has('customer_email')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN customer_email TEXT;`);
  }
  if (!poSet.has('customer_name')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN customer_name TEXT;`);
  }
  if (!poSet.has('submitted_utr')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN submitted_utr TEXT;`);
  }
  if (!poSet.has('actual_verified_utr')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN actual_verified_utr TEXT;`);
  }
  if (!poSet.has('received_amount_paise')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN received_amount_paise INTEGER;`);
  }
  if (!poSet.has('verification_check1_passed')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN verification_check1_passed INTEGER;`);
  }
  if (!poSet.has('verification_check2_passed')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN verification_check2_passed INTEGER;`);
  }
  if (!poSet.has('reviewed_by')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN reviewed_by TEXT;`);
  }
  if (!poSet.has('reviewed_at')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN reviewed_at TEXT;`);
  }
  if (!poSet.has('review_note')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN review_note TEXT;`);
  }
  if (!poSet.has('reversed_at')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN reversed_at TEXT;`);
  }

  // Safe idempotent column migrations for pratibha_pay_transactions
  const ptxCols = db.prepare('PRAGMA table_info(pratibha_pay_transactions)').all() as Array<{ name: string }>;
  const ptxSet = new Set(ptxCols.map((c) => c.name));
  if (!ptxSet.has('submitted_utr')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN submitted_utr TEXT;`);
  }
  if (!ptxSet.has('actual_verified_utr')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN actual_verified_utr TEXT;`);
  }
  if (!ptxSet.has('verification_check1_passed')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN verification_check1_passed INTEGER;`);
  }
  if (!ptxSet.has('verification_check2_passed')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN verification_check2_passed INTEGER;`);
  }
  if (!ptxSet.has('reviewed_by')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN reviewed_by TEXT;`);
  }
  if (!ptxSet.has('reviewed_at')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN reviewed_at TEXT;`);
  }
  if (!ptxSet.has('review_note')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN review_note TEXT;`);
  }
  if (!ptxSet.has('source')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN source TEXT NOT NULL DEFAULT 'webhook';`);
  }
  if (!poSet.has('payer_display_name')) {
    db.exec(`ALTER TABLE payment_orders ADD COLUMN payer_display_name TEXT;`);
  }
  if (!ptxSet.has('payer_display_name')) {
    db.exec(`ALTER TABLE pratibha_pay_transactions ADD COLUMN payer_display_name TEXT;`);
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_pay_tx_submitted_utr ON pratibha_pay_transactions(submitted_utr);
    CREATE INDEX IF NOT EXISTS idx_pay_tx_actual_utr ON pratibha_pay_transactions(actual_verified_utr);
    CREATE INDEX IF NOT EXISTS idx_pay_orders_submitted_utr ON payment_orders(submitted_utr);
    CREATE INDEX IF NOT EXISTS idx_pay_orders_actual_utr ON payment_orders(actual_verified_utr);
  `);


  // Idempotently seed RAGHAV, PALIWAL, and 25/12/26 coupons (owner edits remain preserved)
  const seedNow = new Date().toISOString();
  const insertCoupon = db.prepare(`
    INSERT OR IGNORE INTO coupons (
      id, code, discount_percent, description, enabled, eligible_plans_json,
      starts_at, ends_at, max_total_uses, per_user_limit, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of SEEDED_COUPONS) {
    insertCoupon.run(
      c.id,
      c.code,
      c.discountPercent,
      c.description,
      c.enabled ? 1 : 0,
      JSON.stringify(c.eligiblePlans),
      c.startsAt,
      c.endsAt,
      c.maxTotalUses,
      c.perUserLimit,
      seedNow,
      seedNow,
    );
  }

  // Track one-time seed markers so intentionally cleared live_sessions stay empty on restart
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_flags (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  const liveSeededFlag = db
    .prepare('SELECT value FROM app_flags WHERE key = ? LIMIT 1')
    .get('live_sessions_seeded_v1') as { value?: string } | undefined;

  // Seed default live_sessions idempotently only once on brand-new databases
  const liveSessionCount = db.prepare('SELECT COUNT(*) as cnt FROM live_sessions').get() as { cnt?: number } | undefined;
  if (!liveSeededFlag && (liveSessionCount?.cnt ?? 0) === 0) {
    const now = new Date().toISOString();
    const seedSessions = [
      {
        id: 'live-ws-1',
        title: 'From First Mission to Honest Prooffolio Case Study',
        description:
          'A practical live walkthrough showing how beginners organize verified deliverables into trustworthy Prooffolio case studies without exaggerating experience.',
        topic: 'Honest Prooffolio Case Studies & First Client Proof',
        category: 'Portfolio building',
        scheduledDate: '2026-12-20',
        scheduledTime: '17:00',
        scheduledAtLabel: 'Saturday · 5:00 PM IST',
        durationMinutes: 45,
        rulesText:
          'Ask topic-focused questions. Never share phone numbers, emails, or external ad links. Respect beginners at every stage.',
      },
      {
        id: 'live-ws-2',
        title: 'Scoping, Pricing Floor & Revision Boundaries Without Stress',
        description:
          'Learn how to calculate fair minimum rates and communicate revision boundaries respectfully.',
        topic: 'Beginner Pricing Floor & Scope Boundaries',
        category: 'Pricing basics',
        scheduledDate: '2026-12-21',
        scheduledTime: '11:00',
        scheduledAtLabel: 'Sunday · 11:00 AM IST',
        durationMinutes: 50,
        rulesText:
          'Keep questions grounded in realistic project scopes. No exaggerated rate promises or spam links.',
      },
      {
        id: 'live-ws-3',
        title: 'Building Original Canva Templates & Guides Ethically',
        description:
          'How to verify originality, write honest buyer notes, and avoid copyright traps in digital products.',
        topic: 'Original Digital Products & Copyright Safety',
        category: 'Digital product creation',
        scheduledDate: '2026-12-23',
        scheduledTime: '18:00',
        scheduledAtLabel: 'Wednesday · 6:00 PM IST',
        durationMinutes: 45,
        rulesText:
          'Discuss original workflows and licensing safety. Do not paste copyrighted links or promotional URLs.',
      },
      {
        id: 'live-ws-4',
        title: 'Spotting Client Scams & Writing Polite Intro Messages',
        description:
          'Practical checklist covering zero registration fee rules, UPI collect traps, and clear project questions.',
        topic: 'Scam Prevention & Respectful Client Communication',
        category: 'Ethical monetization',
        scheduledDate: '2026-12-26',
        scheduledTime: '16:30',
        scheduledAtLabel: 'Friday · 4:30 PM IST',
        durationMinutes: 40,
        rulesText:
          'Safety-first session for students and parents. Never post personal UPI IDs or phone numbers in Q&A.',
      },
    ];

    const insertSession = db.prepare(`
      INSERT OR IGNORE INTO live_sessions (
        id, title, description, topic, category, host_name,
        scheduled_date, scheduled_time, scheduled_at_label, duration_minutes,
        rules_text, status, livekit_room_name, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'PRATIBHA Owner Host', ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)
    `);
    for (const s of seedSessions) {
      insertSession.run(
        s.id,
        s.title,
        s.description,
        s.topic,
        s.category,
        s.scheduledDate,
        s.scheduledTime,
        s.scheduledAtLabel,
        s.durationMinutes,
        s.rulesText,
        `pratibha-${s.id}`,
        now,
        now,
      );
    }

    // One-time migration of prior workshop_questions & workshop_registrations into unified tables
    const priorQuestions = db
      .prepare('SELECT id, session_id, author_label, question_text, created_at FROM workshop_questions')
      .all() as Array<{
      id: string;
      session_id: string;
      author_label: string;
      question_text: string;
      created_at: string;
    }>;
    const insertQ = db.prepare(`
      INSERT OR IGNORE INTO live_questions (
        id, session_id, parent_question_id, actor_key, author_label, question_text,
        ai_classification, ai_relevance_score, ai_reason_category, ai_private_notes,
        final_status, created_at, updated_at
      ) VALUES (?, ?, NULL, 'legacy', ?, ?, 'APPROVED', 90, 'relevant_question', 'Migrated verified question.', 'approved', ?, ?)
    `);
    for (const q of priorQuestions) {
      insertQ.run(q.id, q.session_id, q.author_label, q.question_text, q.created_at, q.created_at);
    }

    const priorRegs = db
      .prepare('SELECT id, session_id, actor_key, opt_in_reminder, registered_at FROM workshop_registrations')
      .all() as Array<{
      id: string;
      session_id: string;
      actor_key: string;
      opt_in_reminder: number;
      registered_at: string;
    }>;
    const insertP = db.prepare(`
      INSERT OR IGNORE INTO live_session_participants (
        id, session_id, actor_key, display_name, opt_in_reminder, registered_at, last_seen_at
      ) VALUES (?, ?, ?, 'Learner', ?, ?, ?)
    `);
    for (const r of priorRegs) {
      insertP.run(r.id, r.session_id, r.actor_key, r.opt_in_reminder, r.registered_at, r.registered_at);
    }

    db.prepare(
      'INSERT OR REPLACE INTO app_flags (key, value, updated_at) VALUES (?, ?, ?)',
    ).run('live_sessions_seeded_v1', '1', now);
  }
}

function migrateLegacySubscriptionJsonIfNeeded(db: DatabaseSync): void {
  try {
    if (!fs.existsSync(LEGACY_SUB_JSON)) return;
    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM subscriptions').get() as
      | { cnt?: number }
      | undefined;
    const ownerRow = db.prepare('SELECT COUNT(*) as cnt FROM owner_credentials').get() as
      | { cnt?: number }
      | undefined;
    if ((countRow?.cnt ?? 0) > 0 || (ownerRow?.cnt ?? 0) > 0) {
      return;
    }

    const raw = fs.readFileSync(LEGACY_SUB_JSON, 'utf8');
    const parsed = JSON.parse(raw) as {
      subscribers?: Record<
        string,
        {
          subscriberId: string;
          plan: string;
          status: string;
          mode: string;
          isLiveSubscription: boolean;
          provider: string;
          providerSubscriptionId: string | null;
          nextBillingAt: string | null;
          currentPeriodEnd: string | null;
          cancelAtCycleEnd: boolean;
          lastError: string | null;
          pendingCheckoutId: string | null;
          pendingCheckoutCreatedAt: string | null;
          processedPaymentIds?: string[];
          pendingUpiProof?: unknown;
          paymentHistory?: Array<{
            id: string;
            providerPaymentId: string;
            providerSubscriptionId: string;
            amountInr: number;
            status: string;
            mode: string;
            description: string;
            recordedAt: string;
          }>;
          updatedAt: string;
        }
      >;
      upiProofs?: Array<{
        id: string;
        subscriberId: string;
        utr: string;
        payerApp: string;
        payerName: string;
        amountInr: number;
        status: string;
        submittedAt: string;
        reviewedAt: string | null;
        rejectionReason: string | null;
      }>;
      ownerCredential?: {
        salt: string;
        passwordHash: string;
        version: number;
        claimedAt: string;
      } | null;
    };

    const insertSub = db.prepare(`
      INSERT OR IGNORE INTO subscriptions (
        subscriber_id, user_id, plan, status, mode, is_live_subscription,
        provider, provider_subscription_id, next_billing_at, current_period_end,
        cancel_at_cycle_end, last_error, pending_checkout_id, pending_checkout_created_at,
        processed_payment_ids_json, pending_upi_proof_json, updated_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPayment = db.prepare(`
      INSERT OR IGNORE INTO payment_records (
        id, subscriber_id, provider_payment_id, provider_subscription_id,
        amount_inr, status, mode, description, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const sub of Object.values(parsed.subscribers ?? {})) {
      insertSub.run(
        sub.subscriberId,
        sub.plan ?? 'free',
        sub.status ?? 'free',
        sub.mode ?? 'test',
        sub.isLiveSubscription ? 1 : 0,
        sub.provider ?? 'razorpay',
        sub.providerSubscriptionId ?? null,
        sub.nextBillingAt ?? null,
        sub.currentPeriodEnd ?? null,
        sub.cancelAtCycleEnd ? 1 : 0,
        sub.lastError ?? null,
        sub.pendingCheckoutId ?? null,
        sub.pendingCheckoutCreatedAt ?? null,
        JSON.stringify(sub.processedPaymentIds ?? []),
        sub.pendingUpiProof ? JSON.stringify(sub.pendingUpiProof) : null,
        sub.updatedAt ?? new Date().toISOString(),
      );
      for (const p of sub.paymentHistory ?? []) {
        insertPayment.run(
          p.id,
          sub.subscriberId,
          p.providerPaymentId,
          p.providerSubscriptionId,
          p.amountInr,
          p.status,
          p.mode,
          p.description,
          p.recordedAt,
        );
      }
    }

    const insertUpi = db.prepare(`
      INSERT OR IGNORE INTO upi_proofs (
        id, subscriber_id, utr, payer_app, payer_name, amount_inr,
        status, submitted_at, reviewed_at, rejection_reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const proof of parsed.upiProofs ?? []) {
      insertUpi.run(
        proof.id,
        proof.subscriberId,
        proof.utr,
        proof.payerApp,
        proof.payerName,
        proof.amountInr,
        proof.status,
        proof.submittedAt,
        proof.reviewedAt ?? null,
        proof.rejectionReason ?? null,
      );
    }

    if (parsed.ownerCredential?.salt && parsed.ownerCredential?.passwordHash) {
      db.prepare(`
        INSERT OR IGNORE INTO owner_credentials (id, salt, password_hash, version, claimed_at)
        VALUES ('primary', ?, ?, ?, ?)
      `).run(
        parsed.ownerCredential.salt,
        parsed.ownerCredential.passwordHash,
        parsed.ownerCredential.version ?? 1,
        parsed.ownerCredential.claimedAt ?? new Date().toISOString(),
      );
    }
  } catch (err) {
    console.warn('Legacy subscription JSON migration skipped:', err);
  }
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    dbExistedOnBoot = fs.existsSync(DB_FILE);
    if (!dbExistedOnBoot) {
      const diag = getDbStartupDiagnostics();
      if (diag.backupCount > 0) {
        console.warn(
          `[PRATIBHA DB WARNING] Database file was missing and is being initialized empty, but ${diag.backupCount} backup file(s) exist (latest: ${diag.latestBackupAt}). Restore a backup before accepting writes if this was unintentional.`,
        );
      } else if (!configuredDbPath) {
        console.warn(
          '[PRATIBHA DB WARNING] Initializing SQLite at default local path without SQLITE_DB_PATH or Supabase. Set SQLITE_DB_PATH to a persistent disk or configure Supabase for production.',
        );
      }
    }
    dbInstance = new DatabaseSync(DB_FILE);
    initSchema(dbInstance);
    migrateLegacySubscriptionJsonIfNeeded(dbInstance);
  }
  return dbInstance;
}

export function isSupabaseEnvConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim();
  return Boolean(url && key);
}
