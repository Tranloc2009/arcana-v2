-- THE ARCANA V5 — P1 Persistent Smart Usage Economy Migration (004)
-- Safely creates TEXT-keyed PostgreSQL tables matching users(id TEXT) from migration 001.
-- Strictly idempotent (CREATE TABLE IF NOT EXISTS). Never drops or alters existing production data.
-- Persists across restarts: 5H & Weekly windows, 30-day subscriptions, atomic quota reservations,
-- settlement & idempotency, guest sessions & Welcome Readings, AI cost events, and Global API budgets.

BEGIN;

-- 1. Admin-configurable runtime economy settings & dynamic plan overrides (single row)
CREATE TABLE IF NOT EXISTS arcana_economy_config (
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

-- 2. Active 30-day user subscriptions (non-recurring; auto-reverts to FREE on expiry)
CREATE TABLE IF NOT EXISTS arcana_user_subscriptions (
  user_id TEXT PRIMARY KEY,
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

-- 3. Dual usage windows (5H rolling + Weekly Monday 00:00 Asia/Ho_Chi_Minh, non-negative enforced)
CREATE TABLE IF NOT EXISTS arcana_user_usage_windows (
  user_id TEXT PRIMARY KEY,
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

-- 4. Atomic Quota Reservations, Settlement & Idempotency Ledger (crash-recoverable)
CREATE TABLE IF NOT EXISTS arcana_quota_reservations (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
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

CREATE INDEX IF NOT EXISTS idx_arcana_quota_res_user
  ON arcana_quota_reservations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_arcana_quota_res_stale
  ON arcana_quota_reservations (status, expires_at)
  WHERE status = 'RESERVED';

-- 5. Signed Guest Sessions (HttpOnly cookie bound, short TTL)
CREATE TABLE IF NOT EXISTS arcana_guest_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  ip_hash TEXT NOT NULL,
  welcome_used BOOLEAN NOT NULL DEFAULT FALSE,
  welcome_reading_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arcana_guest_sessions_expires
  ON arcana_guest_sessions (expires_at);

-- 6. Server-Side Welcome Readings (Full result stored privately server-side, 60-min TTL)
CREATE TABLE IF NOT EXISTS arcana_welcome_readings (
  id TEXT PRIMARY KEY,
  guest_session_id TEXT NOT NULL REFERENCES arcana_guest_sessions(id) ON DELETE CASCADE,
  idempotency_key TEXT UNIQUE,
  owner_user_id TEXT,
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

CREATE INDEX IF NOT EXISTS idx_arcana_welcome_guest
  ON arcana_welcome_readings (guest_session_id);
CREATE INDEX IF NOT EXISTS idx_arcana_welcome_owner
  ON arcana_welcome_readings (owner_user_id);

-- 7. Operational AI Cost & Token Telemetry (privacy-safe: NEVER stores user question text)
CREATE TABLE IF NOT EXISTS arcana_ai_cost_events (
  id TEXT PRIMARY KEY,
  group_key TEXT NOT NULL CHECK (group_key IN ('welcome', 'arcana_free', 'arcana_mini', 'arcana_plus', 'arcana_premium')),
  user_id TEXT,
  guest_session_id TEXT,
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

CREATE INDEX IF NOT EXISTS idx_arcana_cost_events_created
  ON arcana_ai_cost_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_arcana_cost_events_group
  ON arcana_ai_cost_events (group_key, created_at DESC);

-- 8. Persistent Global API Budget & Welcome Daily Budget Periods
CREATE TABLE IF NOT EXISTS arcana_global_budget_periods (
  period_key TEXT PRIMARY KEY,
  period_kind TEXT NOT NULL CHECK (period_kind IN ('daily', 'monthly', 'welcome_daily')),
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  spent_usd NUMERIC(12, 6) NOT NULL DEFAULT 0 CHECK (spent_usd >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Privacy-Safe Aggregate Funnel Counters
CREATE TABLE IF NOT EXISTS arcana_analytics_counters (
  metric_key TEXT PRIMARY KEY,
  metric_value BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
