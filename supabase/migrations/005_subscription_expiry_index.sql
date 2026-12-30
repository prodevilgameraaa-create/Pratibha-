-- Index to accelerate authoritative server-side subscription expiry sweeps
-- and status checks on (status, current_period_end).
ALTER TABLE IF EXISTS subscriptions
  ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_subscriptions_status_period_end
  ON subscriptions (status, current_period_end);
