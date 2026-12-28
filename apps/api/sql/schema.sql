-- 1CoE Hybrid Cloud Schema (PostgreSQL / Neon Serverless Postgres)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  student_id VARCHAR(10) UNIQUE NOT NULL,
  display_name VARCHAR(40) NOT NULL,
  cohort VARCHAR(16) NOT NULL,
  password_hash TEXT NOT NULL,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS game_saves (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot_name VARCHAR(40) NOT NULL DEFAULT 'main',
  seed VARCHAR(32) NOT NULL,
  province VARCHAR(40) NOT NULL,
  age INTEGER NOT NULL,
  turn INTEGER NOT NULL,
  net_worth DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_ended BOOLEAN NOT NULL DEFAULT FALSE,
  state_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slot_name)
);

CREATE TABLE IF NOT EXISTS memorials (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(40) NOT NULL,
  age INTEGER NOT NULL,
  province VARCHAR(40) NOT NULL,
  net_worth DOUBLE PRECISION NOT NULL,
  seed VARCHAR(32) NOT NULL,
  ending_title VARCHAR(80) NOT NULL,
  playstyle VARCHAR(24) NOT NULL DEFAULT 'safe',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memorials_created_at ON memorials (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_saves_user_id ON game_saves (user_id);
CREATE INDEX IF NOT EXISTS idx_users_last_active ON users (last_active_at DESC);
