import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getResolvedDbPaths } from '../server/services/db.ts';

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  const str = String(val).replace(/\0/g, '');
  return `'${str.replace(/'/g, "''")}'`;
}

function sqlJsonb(raw: unknown): string {
  if (raw === null || raw === undefined) return 'NULL';
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
  try {
    JSON.parse(text);
    return `${sqlLiteral(text)}::jsonb`;
  } catch {
    return 'NULL';
  }
}

function sqlBool(val: unknown): string {
  return Number(val) === 1 || val === true ? 'TRUE' : 'FALSE';
}

type ColumnKind = 'text' | 'int' | 'num' | 'bool' | 'jsonb' | 'ts';

interface ExportTablePlan {
  table: string;
  conflictCols: string;
  columns: Array<{ name: string; kind: ColumnKind }>;
}

const EXPORT_PLAN: ExportTablePlan[] = [
  {
    table: 'users',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'account_id', kind: 'text' },
      { name: 'email', kind: 'text' },
      { name: 'display_name', kind: 'text' },
      { name: 'role', kind: 'text' },
      { name: 'password_salt', kind: 'text' },
      { name: 'password_hash', kind: 'text' },
      { name: 'recovery_salt', kind: 'text' },
      { name: 'recovery_hash', kind: 'text' },
      { name: 'recovery_status', kind: 'text' },
      { name: 'recovery_generated_at', kind: 'ts' },
      { name: 'recovery_used_at', kind: 'ts' },
      { name: 'recovery_version', kind: 'int' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'created_at', kind: 'ts' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'owner_credentials',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'salt', kind: 'text' },
      { name: 'password_hash', kind: 'text' },
      { name: 'version', kind: 'int' },
      { name: 'claimed_at', kind: 'ts' },
      { name: 'owner_email', kind: 'text' },
    ],
  },
  {
    table: 'owner_audit_logs',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'actor_email', kind: 'text' },
      { name: 'action_type', kind: 'text' },
      { name: 'target_type', kind: 'text' },
      { name: 'target_id', kind: 'text' },
      { name: 'details_summary', kind: 'text' },
      { name: 'created_at', kind: 'ts' },
    ],
  },
  {
    table: 'profiles',
    conflictCols: 'user_id',
    columns: [
      { name: 'user_id', kind: 'text' },
      { name: 'display_name', kind: 'text' },
      { name: 'selected_skill_id', kind: 'text' },
      { name: 'onboarding_answers_json', kind: 'jsonb' },
      { name: 'recommendation_json', kind: 'jsonb' },
      { name: 'preferences_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'subscriptions',
    conflictCols: 'subscriber_id',
    columns: [
      { name: 'subscriber_id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'plan', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'mode', kind: 'text' },
      { name: 'is_live_subscription', kind: 'bool' },
      { name: 'provider', kind: 'text' },
      { name: 'provider_subscription_id', kind: 'text' },
      { name: 'billing_cycle', kind: 'text' },
      { name: 'last_coupon_code', kind: 'text' },
      { name: 'current_period_start', kind: 'ts' },
      { name: 'next_billing_at', kind: 'ts' },
      { name: 'current_period_end', kind: 'ts' },
      { name: 'cancel_at_cycle_end', kind: 'bool' },
      { name: 'last_error', kind: 'text' },
      { name: 'pending_checkout_id', kind: 'text' },
      { name: 'pending_checkout_created_at', kind: 'ts' },
      { name: 'processed_payment_ids_json', kind: 'jsonb' },
      { name: 'pending_upi_proof_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'coupons',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'code', kind: 'text' },
      { name: 'discount_percent', kind: 'num' },
      { name: 'description', kind: 'text' },
      { name: 'enabled', kind: 'bool' },
      { name: 'eligible_plans_json', kind: 'jsonb' },
      { name: 'starts_at', kind: 'ts' },
      { name: 'ends_at', kind: 'ts' },
      { name: 'max_total_uses', kind: 'int' },
      { name: 'per_user_limit', kind: 'int' },
      { name: 'created_at', kind: 'ts' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'coupon_redemptions',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'coupon_id', kind: 'text' },
      { name: 'coupon_code', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'billing_cycle', kind: 'text' },
      { name: 'original_amount_inr', kind: 'num' },
      { name: 'discount_percent', kind: 'num' },
      { name: 'discount_amount_inr', kind: 'num' },
      { name: 'final_amount_inr', kind: 'num' },
      { name: 'payment_reference', kind: 'text' },
      { name: 'payment_provider', kind: 'text' },
      { name: 'redeemed_at', kind: 'ts' },
    ],
  },
  {
    table: 'payment_records',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'provider_payment_id', kind: 'text' },
      { name: 'provider_subscription_id', kind: 'text' },
      { name: 'amount_inr', kind: 'int' },
      { name: 'billing_cycle', kind: 'text' },
      { name: 'original_amount_inr', kind: 'num' },
      { name: 'coupon_code', kind: 'text' },
      { name: 'discount_percent', kind: 'num' },
      { name: 'discount_amount_inr', kind: 'num' },
      { name: 'status', kind: 'text' },
      { name: 'mode', kind: 'text' },
      { name: 'description', kind: 'text' },
      { name: 'recorded_at', kind: 'ts' },
    ],
  },
  {
    table: 'upi_proofs',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'utr', kind: 'text' },
      { name: 'payer_app', kind: 'text' },
      { name: 'payer_name', kind: 'text' },
      { name: 'amount_inr', kind: 'num' },
      { name: 'billing_cycle', kind: 'text' },
      { name: 'original_amount_inr', kind: 'num' },
      { name: 'coupon_code', kind: 'text' },
      { name: 'discount_percent', kind: 'num' },
      { name: 'discount_amount_inr', kind: 'num' },
      { name: 'status', kind: 'text' },
      { name: 'submitted_at', kind: 'ts' },
      { name: 'reviewed_at', kind: 'ts' },
      { name: 'rejection_reason', kind: 'text' },
    ],
  },
  {
    table: 'merchant_accounts',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'display_name', kind: 'text' },
      { name: 'provider', kind: 'text' },
      { name: 'mode', kind: 'text' },
      { name: 'masked_account_id', kind: 'text' },
      { name: 'merchant_upi_id', kind: 'text' },
      { name: 'env_key_ref', kind: 'text' },
      { name: 'connection_status', kind: 'text' },
      { name: 'verification_status', kind: 'text' },
      { name: 'is_default', kind: 'bool' },
      { name: 'enabled', kind: 'bool' },
      { name: 'capabilities_json', kind: 'jsonb' },
      { name: 'connected_at', kind: 'ts' },
      { name: 'last_verified_at', kind: 'ts' },
      { name: 'last_webhook_at', kind: 'ts' },
      { name: 'last_reconciled_at', kind: 'ts' },
      { name: 'last_error', kind: 'text' },
      { name: 'created_at', kind: 'ts' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'payment_orders',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'provider_order_id', kind: 'text' },
      { name: 'provider_payment_id', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'billing_cycle', kind: 'text' },
      { name: 'original_amount_paise', kind: 'int' },
      { name: 'coupon_id', kind: 'text' },
      { name: 'coupon_code', kind: 'text' },
      { name: 'discount_percent', kind: 'num' },
      { name: 'discount_amount_paise', kind: 'int' },
      { name: 'final_amount_paise', kind: 'int' },
      { name: 'currency', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'failure_reason', kind: 'text' },
      { name: 'merchant_account_id', kind: 'text' },
      { name: 'payment_method', kind: 'text' },
      { name: 'mode', kind: 'text' },
      { name: 'transaction_reference', kind: 'text' },
      { name: 'verification_status', kind: 'text' },
      { name: 'verification_result', kind: 'text' },
      { name: 'expires_at', kind: 'ts' },
      { name: 'verified_at', kind: 'ts' },
      { name: 'refunded_at', kind: 'ts' },
      { name: 'customer_email', kind: 'text' },
      { name: 'customer_name', kind: 'text' },
      { name: 'created_at', kind: 'ts' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'pratibha_pay_transactions',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'order_id', kind: 'text' },
      { name: 'provider_event_id', kind: 'text' },
      { name: 'transaction_reference', kind: 'text' },
      { name: 'merchant_account_id', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'customer_email', kind: 'text' },
      { name: 'customer_name', kind: 'text' },
      { name: 'billing_cycle', kind: 'text' },
      { name: 'expected_amount_paise', kind: 'int' },
      { name: 'received_amount_paise', kind: 'int' },
      { name: 'currency', kind: 'text' },
      { name: 'payment_method', kind: 'text' },
      { name: 'mode', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'verification_result', kind: 'text' },
      { name: 'signature_valid', kind: 'bool' },
      { name: 'coupon_code', kind: 'text' },
      { name: 'reconciled_at', kind: 'ts' },
      { name: 'created_at', kind: 'ts' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'payment_webhook_events',
    conflictCols: 'event_id',
    columns: [
      { name: 'event_id', kind: 'text' },
      { name: 'event_name', kind: 'text' },
      { name: 'provider', kind: 'text' },
      { name: 'payload_hash', kind: 'text' },
      { name: 'received_at', kind: 'ts' },
    ],
  },
  {
    table: 'mission_drafts',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'mission_id', kind: 'text' },
      { name: 'text_content', kind: 'text' },
      { name: 'asset_id', kind: 'text' },
      { name: 'file_name', kind: 'text' },
      { name: 'mime_type', kind: 'text' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'submissions',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'mission_id', kind: 'text' },
      { name: 'skill_id', kind: 'text' },
      { name: 'submission_type', kind: 'text' },
      { name: 'content', kind: 'text' },
      { name: 'asset_id', kind: 'text' },
      { name: 'file_name', kind: 'text' },
      { name: 'mime_type', kind: 'text' },
      { name: 'version', kind: 'int' },
      { name: 'verdict', kind: 'text' },
      { name: 'feedback_json', kind: 'jsonb' },
      { name: 'created_at', kind: 'ts' },
    ],
  },
  {
    table: 'projects',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'project_key', kind: 'text' },
      { name: 'title', kind: 'text' },
      { name: 'plan_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'achievements',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'achievement_id', kind: 'text' },
      { name: 'title', kind: 'text' },
      { name: 'description', kind: 'text' },
      { name: 'unlocked_at', kind: 'ts' },
    ],
  },
  {
    table: 'portfolio_entries',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'mission_id', kind: 'text' },
      { name: 'submission_id', kind: 'text' },
      { name: 'title', kind: 'text' },
      { name: 'skill_id', kind: 'text' },
      { name: 'skill_title', kind: 'text' },
      { name: 'project_description', kind: 'text' },
      { name: 'ai_feedback_summary', kind: 'text' },
      { name: 'submission_type', kind: 'text' },
      { name: 'text_content', kind: 'text' },
      { name: 'asset_id', kind: 'text' },
      { name: 'completion_date', kind: 'text' },
      { name: 'visibility', kind: 'text' },
    ],
  },
  {
    table: 'earnings',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'amount', kind: 'num' },
      { name: 'category', kind: 'text' },
      { name: 'date', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'description', kind: 'text' },
      { name: 'entry_type', kind: 'text' },
      { name: 'revenue_source', kind: 'text' },
      { name: 'project_id', kind: 'text' },
      { name: 'project_name', kind: 'text' },
      { name: 'created_at', kind: 'ts' },
    ],
  },
  {
    table: 'pro_workspaces',
    conflictCols: 'user_id',
    columns: [
      { name: 'user_id', kind: 'text' },
      { name: 'website_project_json', kind: 'jsonb' },
      { name: 'explorer_roadmaps_json', kind: 'jsonb' },
      { name: 'explorer_feedback_json', kind: 'jsonb' },
      { name: 'explorer_progress_json', kind: 'jsonb' },
      { name: 'project_reviews_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'earning_hub_workspaces',
    conflictCols: 'user_id',
    columns: [
      { name: 'user_id', kind: 'text' },
      { name: 'payload_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'custom_skill_categories',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'label', kind: 'text' },
      { name: 'short_label', kind: 'text' },
      { name: 'description', kind: 'text' },
      { name: 'accent', kind: 'text' },
      { name: 'created_at', kind: 'ts' },
    ],
  },
  {
    table: 'custom_skill_paths',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'payload_json', kind: 'jsonb' },
      { name: 'access_level', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'is_builtin_override', kind: 'bool' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'skill_path_progress',
    conflictCols: 'actor_key, skill_id',
    columns: [
      { name: 'actor_key', kind: 'text' },
      { name: 'skill_id', kind: 'text' },
      { name: 'is_started', kind: 'bool' },
      { name: 'is_saved', kind: 'bool' },
      { name: 'completed_lessons_json', kind: 'jsonb' },
      { name: 'completed_missions_json', kind: 'jsonb' },
      { name: 'quiz_score', kind: 'int' },
      { name: 'quiz_total', kind: 'int' },
      { name: 'evidence_json', kind: 'jsonb' },
      { name: 'added_to_prooffolio', kind: 'bool' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'masterclass_progress',
    conflictCols: 'actor_key',
    columns: [
      { name: 'actor_key', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'current_day', kind: 'int' },
      { name: 'completed_days_json', kind: 'jsonb' },
      { name: 'completed_steps_json', kind: 'jsonb' },
      { name: 'completed_tasks_json', kind: 'jsonb' },
      { name: 'quiz_results_json', kind: 'jsonb' },
      { name: 'testing_checklist_json', kind: 'jsonb' },
      { name: 'client_feedback_json', kind: 'jsonb' },
      { name: 'saved_prompts_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'software_masterclass_progress',
    conflictCols: 'actor_key',
    columns: [
      { name: 'actor_key', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'state_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'business_learning_progress',
    conflictCols: 'actor_key',
    columns: [
      { name: 'actor_key', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'state_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'investment_mentor_history',
    conflictCols: 'actor_key',
    columns: [
      { name: 'actor_key', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'messages_json', kind: 'jsonb' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'live_sessions',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'title', kind: 'text' },
      { name: 'description', kind: 'text' },
      { name: 'topic', kind: 'text' },
      { name: 'category', kind: 'text' },
      { name: 'host_name', kind: 'text' },
      { name: 'scheduled_date', kind: 'text' },
      { name: 'scheduled_time', kind: 'text' },
      { name: 'scheduled_at_label', kind: 'text' },
      { name: 'duration_minutes', kind: 'int' },
      { name: 'rules_text', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'livekit_room_name', kind: 'text' },
      { name: 'waiting_room_enabled', kind: 'bool' },
      { name: 'allow_self_unmute', kind: 'bool' },
      { name: 'allow_participant_camera', kind: 'bool' },
      { name: 'chat_mode', kind: 'text' },
      { name: 'recording_notice', kind: 'text' },
      { name: 'peak_concurrent_count', kind: 'int' },
      { name: 'started_at', kind: 'ts' },
      { name: 'paused_at', kind: 'ts' },
      { name: 'ended_at', kind: 'ts' },
      { name: 'created_at', kind: 'ts' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'pulse_preferences',
    conflictCols: 'recipient_key',
    columns: [
      { name: 'recipient_key', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'email', kind: 'text' },
      { name: 'reminders_enabled', kind: 'bool' },
      { name: 'reminder_frequency', kind: 'text' },
      { name: 'in_app_enabled', kind: 'bool' },
      { name: 'push_enabled', kind: 'bool' },
      { name: 'email_enabled', kind: 'bool' },
      { name: 'learning_enabled', kind: 'bool' },
      { name: 'achievement_enabled', kind: 'bool' },
      { name: 'promotional_enabled', kind: 'bool' },
      { name: 'subscription_enabled', kind: 'bool' },
      { name: 'quiet_hours_enabled', kind: 'bool' },
      { name: 'quiet_start', kind: 'text' },
      { name: 'quiet_end', kind: 'text' },
      { name: 'timezone', kind: 'text' },
      { name: 'unsubscribed_email', kind: 'bool' },
      { name: 'last_meaningful_activity_at', kind: 'ts' },
      { name: 'updated_at', kind: 'ts' },
    ],
  },
  {
    table: 'pulse_notifications',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'recipient_key', kind: 'text' },
      { name: 'user_id', kind: 'text' },
      { name: 'subscriber_id', kind: 'text' },
      { name: 'category', kind: 'text' },
      { name: 'title', kind: 'text' },
      { name: 'body', kind: 'text' },
      { name: 'target_url', kind: 'text' },
      { name: 'dedupe_key', kind: 'text' },
      { name: 'metadata_json', kind: 'jsonb' },
      { name: 'read_at', kind: 'ts' },
      { name: 'clicked_at', kind: 'ts' },
      { name: 'deleted_at', kind: 'ts' },
      { name: 'created_at', kind: 'ts' },
    ],
  },
  {
    table: 'pulse_delivery_logs',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'notification_id', kind: 'text' },
      { name: 'recipient_key', kind: 'text' },
      { name: 'channel', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'error_code', kind: 'text' },
      { name: 'error_message', kind: 'text' },
      { name: 'provider_message_id', kind: 'text' },
      { name: 'campaign_id', kind: 'text' },
      { name: 'sent_at', kind: 'ts' },
    ],
  },
  {
    table: 'visitor_sessions',
    conflictCols: 'session_id',
    columns: [
      { name: 'session_id', kind: 'text' },
      { name: 'visitor_id', kind: 'text' },
      { name: 'first_seen_at', kind: 'ts' },
      { name: 'last_seen_at', kind: 'ts' },
      { name: 'entry_path', kind: 'text' },
      { name: 'last_path', kind: 'text' },
      { name: 'traffic_source', kind: 'text' },
      { name: 'referrer_host', kind: 'text' },
      { name: 'device_category', kind: 'text' },
      { name: 'country_code', kind: 'text' },
      { name: 'page_views_count', kind: 'int' },
      { name: 'duration_seconds', kind: 'int' },
      { name: 'ist_date_key', kind: 'text' },
    ],
  },
  {
    table: 'visitor_page_views',
    conflictCols: 'id',
    columns: [
      { name: 'id', kind: 'text' },
      { name: 'event_key', kind: 'text' },
      { name: 'session_id', kind: 'text' },
      { name: 'visitor_id', kind: 'text' },
      { name: 'path', kind: 'text' },
      { name: 'traffic_source', kind: 'text' },
      { name: 'device_category', kind: 'text' },
      { name: 'country_code', kind: 'text' },
      { name: 'viewed_at', kind: 'ts' },
      { name: 'ist_date_key', kind: 'text' },
    ],
  },
];

const argDir = process.argv[2];
const { dataDir, dbFile } = getResolvedDbPaths();
if (!fs.existsSync(dbFile)) {
  console.error(`SQLite database not found at: ${dbFile}`);
  process.exit(1);
}

const outDir = argDir ? path.resolve(argDir) : path.join(dataDir, 'exports');
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outFile = path.join(outDir, `supabase-data-${stamp}.sql`);

const db = new DatabaseSync(dbFile, { readOnly: true });
const lines: string[] = [
  '-- PRATIBHA SQLite -> Supabase PostgreSQL Idempotent Export',
  `-- Generated: ${new Date().toISOString()}`,
  '-- Requires supabase/migrations/001_initial_schema.sql AND 002_complete_production_schema.sql.',
  '-- WARNING: Contains password hashes and user records. Keep private; never commit to Git.',
  'BEGIN;',
  '',
];

const counts: Record<string, number> = {};
try {
  const existingTables = new Set(
    (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(
      (r) => r.name,
    ),
  );

  for (const plan of EXPORT_PLAN) {
    if (!existingTables.has(plan.table)) {
      counts[plan.table] = 0;
      continue;
    }
    const tableCols = new Set(
      (db.prepare(`PRAGMA table_info("${plan.table}")`).all() as Array<{ name: string }>).map(
        (c) => c.name,
      ),
    );
    const activeColumns = plan.columns.filter((c) => tableCols.has(c.name));
    if (activeColumns.length === 0) {
      counts[plan.table] = 0;
      continue;
    }

    const colNames = activeColumns.map((c) => c.name);
    const rows = db.prepare(`SELECT ${colNames.join(', ')} FROM "${plan.table}"`).all() as Array<
      Record<string, unknown>
    >;
    counts[plan.table] = rows.length;
    if (rows.length === 0) continue;

    lines.push(`-- Table: public.${plan.table} (${rows.length} rows)`);
    for (const row of rows) {
      const values = activeColumns.map((col) => {
        const raw = row[col.name];
        if (col.kind === 'bool') return sqlBool(raw);
        if (col.kind === 'jsonb') return sqlJsonb(raw);
        if (col.kind === 'int') {
          return raw === null || raw === undefined ? 'NULL' : String(Math.round(Number(raw) || 0));
        }
        if (col.kind === 'num') {
          const n = Number(raw);
          return raw === null || raw === undefined || !Number.isFinite(n) ? 'NULL' : String(n);
        }
        return sqlLiteral(raw);
      });
      lines.push(
        `INSERT INTO public.${plan.table} (${colNames.join(', ')}) VALUES (${values.join(', ')}) ON CONFLICT (${plan.conflictCols}) DO NOTHING;`,
      );
    }
    lines.push('');
  }

  lines.push('COMMIT;');
  fs.writeFileSync(outFile, `${lines.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });
  console.log(JSON.stringify({ ok: true, exportFile: outFile, tableCount: EXPORT_PLAN.length, rowCounts: counts }, null, 2));
} finally {
  db.close();
}
