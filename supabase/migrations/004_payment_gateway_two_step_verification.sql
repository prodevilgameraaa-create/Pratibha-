-- Additive migration: Two-step UTR verification columns & immutable payment activity logs
-- Preserves all existing payment_orders, pratibha_pay_transactions, and customer data.

ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS submitted_utr TEXT;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS actual_verified_utr TEXT;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS received_amount_paise INTEGER;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS verification_check1_passed INTEGER;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS verification_check2_passed INTEGER;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS reviewed_at TEXT;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS reversed_at TEXT;

ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS submitted_utr TEXT;
ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS actual_verified_utr TEXT;
ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS verification_check1_passed INTEGER;
ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS verification_check2_passed INTEGER;
ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS reviewed_at TEXT;
ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE pratibha_pay_transactions ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'webhook';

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

CREATE INDEX IF NOT EXISTS idx_pay_tx_submitted_utr ON pratibha_pay_transactions(submitted_utr);
CREATE INDEX IF NOT EXISTS idx_pay_tx_actual_utr ON pratibha_pay_transactions(actual_verified_utr);
CREATE INDEX IF NOT EXISTS idx_pay_orders_submitted_utr ON payment_orders(submitted_utr);
CREATE INDEX IF NOT EXISTS idx_pay_orders_actual_utr ON payment_orders(actual_verified_utr);
CREATE INDEX IF NOT EXISTS idx_pay_activity_created ON payment_activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_pay_activity_order ON payment_activity_logs(order_id);

ALTER TABLE payment_activity_logs ENABLE ROW LEVEL SECURITY;
-- Access restricted strictly to server-side service role (no public anon read/write).
