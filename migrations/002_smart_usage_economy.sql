-- THE ARCANA 5.0 — Smart Usage Economy PostgreSQL Migration (002)
-- Replaces fixed-turn billing with Token-Based AI Usage Points, Dual Limits
-- (5-Hour Rolling Session + Monday 00:00 Asia/Ho_Chi_Minh Weekly), 30-Day
-- Non-Recurring Plans, Server-Trimmed Welcome Preview & Zero-Cost Unlock,
-- and Privacy-Safe Admin Revenue & Cost Control.

BEGIN;

-- 1. Extend orders table with snapshot of purchased plan terms (non-retroactive guarantee)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS duration_days INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS five_hour_limit_snapshot INTEGER NOT NULL DEFAULT 400,
  ADD COLUMN IF NOT EXISTS weekly_limit_snapshot INTEGER NOT NULL DEFAULT 1000;

-- 2. Admin-configurable runtime economy settings & plan catalog overrides (single row)
CREATE TABLE IF NOT EXISTS economy_runtime_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  formula_version TEXT NOT NULL DEFAULT 'v2.0-deepseek-economy',
  output_weight NUMERIC(6, 2) NOT NULL DEFAULT 4.00 CHECK (output_weight > 0),
  divisor NUMERIC(8, 2) NOT NULL DEFAULT 60.00 CHECK (divisor > 0),
  reasoning_included_in_output BOOLEAN NOT NULL DEFAULT TRUE,
  input_usd_per_1m NUMERIC(10, 4) NOT NULL DEFAULT 0.2700,
  output_usd_per_1m NUMERIC(10, 4) NOT NULL DEFAULT 1.1000,
  plan_overrides_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  welcome_reading_paused BOOLEAN NOT NULL DEFAULT FALSE,
  free_cloud_ai_paused BOOLEAN NOT NULL DEFAULT FALSE,
  welcome_daily_budget_usd NUMERIC(10, 4) NOT NULL DEFAULT 2.0000,
  welcome_daily_max_requests INTEGER NOT NULL DEFAULT 200,
  estimated_payment_fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 1.50,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Active 30-day user plan entitlements (non-recurring; auto-reverts to FREE on expiry)
CREATE TABLE IF NOT EXISTS user_subscriptions (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL DEFAULT 'arcana_free',
  duration_days INTEGER,
  five_hour_limit INTEGER NOT NULL DEFAULT 150 CHECK (five_hour_limit > 0),
  weekly_limit INTEGER NOT NULL DEFAULT 200 CHECK (weekly_limit >= five_hour_limit),
  activated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  welcome_claimed BOOLEAN NOT NULL DEFAULT FALSE,
  welcome_claimed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Dual Usage Limit windows per account (non-negative enforced at DB level)
CREATE TABLE IF NOT EXISTS user_usage_windows (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  five_hour_window_start_at TIMESTAMPTZ,
  five_hour_window_end_at TIMESTAMPTZ,
  five_hour_used INTEGER NOT NULL DEFAULT 0 CHECK (five_hour_used >= 0),
  five_hour_reserved INTEGER NOT NULL DEFAULT 0 CHECK (five_hour_reserved >= 0),
  weekly_key TEXT NOT NULL,
  weekly_reset_at TIMESTAMPTZ NOT NULL,
  weekly_used INTEGER NOT NULL DEFAULT 0 CHECK (weekly_used >= 0),
  weekly_reserved INTEGER NOT NULL DEFAULT 0 CHECK (weekly_reserved >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Atomic Quota Reservations & Settlement Ledger (idempotent & crash-recoverable)
CREATE TABLE IF NOT EXISTS quota_reservations (
  id UUID PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('READING', 'FOLLOWUP')),
  budget_mode TEXT NOT NULL CHECK (budget_mode IN ('fast', 'standard', 'deep')),
  plan_id TEXT NOT NULL,
  reserved_points INTEGER NOT NULL CHECK (reserved_points >= 0),
  actual_points INTEGER NOT NULL DEFAULT 0 CHECK (actual_points >= 0),
  status TEXT NOT NULL CHECK (status IN ('RESERVED', 'SETTLED', 'REFUNDED')),
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  billable_reasoning_tokens INTEGER NOT NULL DEFAULT 0,
  weighted_tokens INTEGER NOT NULL DEFAULT 0,
  usage_source TEXT NOT NULL DEFAULT 'estimated' CHECK (usage_source IN ('provider', 'estimated')),
  formula_version TEXT NOT NULL DEFAULT 'v2.0-deepseek-economy',
  estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0,
  provider_model TEXT,
  error_code TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quota_reservations_user ON quota_reservations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quota_reservations_status ON quota_reservations (status, expires_at);

-- 6. Signed Guest Sessions (HttpOnly cookie bound, short TTL, no invasive fingerprinting)
CREATE TABLE IF NOT EXISTS guest_sessions (
  id UUID PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  ip_hash TEXT NOT NULL,
  welcome_used BOOLEAN NOT NULL DEFAULT FALSE,
  welcome_reading_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guest_sessions_expires ON guest_sessions (expires_at);

-- 7. Server-Side Welcome Readings (Full result stored privately server-side, 60-min guest TTL)
CREATE TABLE IF NOT EXISTS welcome_readings (
  id UUID PRIMARY KEY,
  guest_session_id UUID NOT NULL REFERENCES guest_sessions(id) ON DELETE CASCADE,
  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  question TEXT NOT NULL,
  spread_type TEXT NOT NULL,
  cards_json JSONB NOT NULL,
  full_response_json JSONB NOT NULL,
  preview_json JSONB NOT NULL,
  provider_mode TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('LOCKED', 'UNLOCKED', 'EXPIRED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  unlocked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_welcome_readings_guest ON welcome_readings (guest_session_id);
CREATE INDEX IF NOT EXISTS idx_welcome_readings_owner ON welcome_readings (owner_user_id);

-- 8. Privacy-Safe Operational AI Cost & Token Telemetry (NEVER stores personal question content)
CREATE TABLE IF NOT EXISTS ai_cost_events (
  id UUID PRIMARY KEY,
  group_key TEXT NOT NULL CHECK (group_key IN ('welcome', 'arcana_free', 'arcana_mini', 'arcana_plus', 'arcana_premium')),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE SET NULL,
  budget_mode TEXT NOT NULL,
  succeeded BOOLEAN NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  billable_reasoning_tokens INTEGER NOT NULL DEFAULT 0,
  usage_points INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0,
  usage_source TEXT NOT NULL DEFAULT 'estimated',
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_cost_events_created ON ai_cost_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_cost_events_group ON ai_cost_events (group_key, created_at DESC);

-- 9. Privacy-Safe Aggregate Funnel Counters
CREATE TABLE IF NOT EXISTS analytics_counters (
  metric_key TEXT PRIMARY KEY,
  metric_value BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
