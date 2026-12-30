import { Pool } from 'pg';
import { logJson } from '../common/utils/logger.js';

let pool: Pool | null = null;

export function getPostgresPool(databaseUrl: string): Pool {
  if (!pool) {
    const isNeonOrSsl =
      databaseUrl.includes('neon.tech') ||
      databaseUrl.includes('sslmode=require') ||
      databaseUrl.includes('render.com');

    const parsedPoolMax = Number.parseInt(process.env.PG_POOL_MAX ?? '', 10);
    const poolMax =
      Number.isFinite(parsedPoolMax) && parsedPoolMax >= 2 && parsedPoolMax <= 50
        ? parsedPoolMax
        : 10;

    pool = new Pool({
      connectionString: databaseUrl,
      max: poolMax,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: isNeonOrSsl ? { rejectUnauthorized: false } : undefined,
    });

    pool.on('error', (err) => {
      logJson('ERROR', 'postgres_pool_error', { message: err.message });
    });
  }
  return pool;
}

export async function initPostgresSchema(db: Pool): Promise<void> {
  await db.query(`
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

    CREATE TABLE IF NOT EXISTS rooms (
      room_id TEXT PRIMARY KEY,
      room_code VARCHAR(6) UNIQUE NOT NULL,
      mode VARCHAR(20) NOT NULL CHECK (mode IN ('singleplayer', 'classroom', 'quick_match')),
      status VARCHAR(16) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'finished')),
      host_player_id TEXT NOT NULL,
      max_players SMALLINT NOT NULL CHECK (max_players BETWEEN 1 AND 40),
      turn_duration_sec INTEGER NOT NULL CHECK (turn_duration_sec >= 1),
      max_turns SMALLINT NOT NULL CHECK (max_turns >= 1),
      current_turn_id TEXT NOT NULL DEFAULT 'lobby',
      current_turn_number SMALLINT NOT NULL DEFAULT 0,
      turn_phase VARCHAR(16) NOT NULL DEFAULT 'planning' CHECK (turn_phase IN ('planning', 'resolving', 'event', 'finished')),
      turn_ends_at TIMESTAMPTZ,
      seed TEXT NOT NULL,
      market_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      active_events_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      awards_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS room_players (
      player_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      session_token_hash TEXT UNIQUE NOT NULL,
      session_expires_at TIMESTAMPTZ NOT NULL,
      display_name VARCHAR(80) NOT NULL,
      company_name VARCHAR(80) NOT NULL,
      specialization VARCHAR(20) CHECK (specialization IS NULL OR specialization IN ('hardware', 'software', 'cloud', 'resources')),
      is_host BOOLEAN NOT NULL DEFAULT FALSE,
      is_ready BOOLEAN NOT NULL DEFAULT FALSE,
      ended_turn_number SMALLINT NOT NULL DEFAULT 0,
      connection_status VARCHAR(16) NOT NULL DEFAULT 'online' CHECK (connection_status IN ('online', 'reconnecting', 'offline')),
      last_sequence INTEGER NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
      ap_remaining SMALLINT NOT NULL DEFAULT 0 CHECK (ap_remaining >= 0),
      ap_max SMALLINT NOT NULL DEFAULT 3 CHECK (ap_max >= 1),
      score_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS cities (
      company_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      owner_player_id TEXT NOT NULL REFERENCES room_players(player_id) ON DELETE CASCADE,
      company_name VARCHAR(80) NOT NULL,
      stage VARCHAR(24) NOT NULL DEFAULT 'startup' CHECK (stage IN ('startup', 'small_business', 'tech_corporation', 'global_enterprise', 'superpower')),
      resources_json JSONB NOT NULL,
      map_json JSONB NOT NULL,
      buildings_json JSONB NOT NULL,
      employees_json JSONB NOT NULL,
      research_json JSONB NOT NULL,
      net_income_last_turn DOUBLE PRECISION NOT NULL DEFAULT 0,
      history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (room_id, owner_player_id)
    );

    CREATE TABLE IF NOT EXISTS room_actions (
      id UUID PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      player_id TEXT NOT NULL REFERENCES room_players(player_id) ON DELETE CASCADE,
      action_id UUID NOT NULL,
      turn_id TEXT NOT NULL,
      action_type VARCHAR(24) NOT NULL,
      payload_hash TEXT NOT NULL,
      payload_json JSONB NOT NULL,
      result_sequence INTEGER NOT NULL CHECK (result_sequence >= 0),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (room_id, player_id, action_id)
    );

    CREATE TABLE IF NOT EXISTS room_snapshots (
      id UUID PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      player_id TEXT NOT NULL REFERENCES room_players(player_id) ON DELETE CASCADE,
      turn_number SMALLINT NOT NULL DEFAULT 0,
      sequence INTEGER NOT NULL CHECK (sequence >= 0),
      state_json JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (room_id, player_id, sequence)
    );

    CREATE TABLE IF NOT EXISTS market_orders (
      order_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      player_id TEXT NOT NULL REFERENCES room_players(player_id) ON DELETE CASCADE,
      resource VARCHAR(24) NOT NULL CHECK (resource IN ('rawMaterials', 'components', 'data')),
      side VARCHAR(8) NOT NULL CHECK (side IN ('buy', 'sell')),
      unit_price INTEGER NOT NULL CHECK (unit_price >= 1),
      quantity_total INTEGER NOT NULL CHECK (quantity_total >= 1),
      quantity_remaining INTEGER NOT NULL CHECK (quantity_remaining >= 0),
      status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'filled', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS market_trades (
      trade_id UUID PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      buy_order_id TEXT REFERENCES market_orders(order_id) ON DELETE SET NULL,
      sell_order_id TEXT REFERENCES market_orders(order_id) ON DELETE SET NULL,
      buyer_player_id TEXT NOT NULL REFERENCES room_players(player_id) ON DELETE CASCADE,
      seller_player_id TEXT NOT NULL REFERENCES room_players(player_id) ON DELETE CASCADE,
      resource VARCHAR(24) NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity >= 1),
      unit_price INTEGER NOT NULL CHECK (unit_price >= 1),
      total_amount INTEGER NOT NULL CHECK (total_amount >= 1),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_rooms_status_created ON rooms (status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_room_players_room_id ON room_players (room_id, joined_at ASC);
    CREATE INDEX IF NOT EXISTS idx_room_players_user_id ON room_players (user_id) WHERE user_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_cities_room_id ON cities (room_id);
    CREATE INDEX IF NOT EXISTS idx_room_actions_room_player ON room_actions (room_id, player_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_room_snapshots_latest ON room_snapshots (room_id, player_id, sequence DESC);
    CREATE INDEX IF NOT EXISTS idx_market_orders_match ON market_orders (room_id, resource, side, unit_price, created_at ASC) WHERE status = 'open';
    CREATE INDEX IF NOT EXISTS idx_market_trades_room ON market_trades (room_id, created_at DESC);
  `);
  logJson('INFO', 'postgres_schema_ready');
}

export async function closePostgresPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export function detectDbProvider(storageMode: string, databaseUrl?: string): string {
  if (storageMode === 'firestore') return 'gcp-firestore';
  if (storageMode === 'postgres') {
    if (databaseUrl?.includes('neon.tech')) return 'neon-serverless-postgres';
    return 'postgresql';
  }
  return 'in-memory';
}
