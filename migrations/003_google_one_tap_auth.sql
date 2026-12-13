-- THE ARCANA V5 — One-Tap Google Authentication PostgreSQL Migration (003)
-- Enforces Google Subject ID (`google_sub`) as the authoritative identity key for
-- consumer accounts — NEVER uses email as unique identity key or auto-merges by email.
-- Supports 30-day rotatable server sessions with explicit revocation.

BEGIN;

-- 1. Extend users table for Google Identity Services (basic identity claims only)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'google',
  ADD COLUMN IF NOT EXISTS google_sub TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- Drop legacy UNIQUE constraint on email so two distinct Google subject IDs
-- never collide or auto-merge purely on email address (§3).
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub
  ON users (google_sub)
  WHERE google_sub IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_admin_email
  ON users (email)
  WHERE auth_provider = 'admin_local';

-- 2. Extend auth_sessions for explicit revocation & 30-day session rotation (§6)
ALTER TABLE auth_sessions
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS device_label TEXT;

CREATE INDEX IF NOT EXISTS idx_auth_sessions_active_user
  ON auth_sessions (user_id, expires_at)
  WHERE revoked_at IS NULL;

COMMIT;
