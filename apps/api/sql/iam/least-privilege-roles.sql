-- =============================================================================
-- 1CoE: Tech Empire — Database IAM Least-Privilege Role Template (571 / AG-2)
-- =============================================================================
-- Defense-in-Depth PostgreSQL RBAC separating:
--   1) coe_api_runtime   : Live API Pods (SELECT/INSERT/UPDATE/DELETE only; NO DDL/DROP/TRUNCATE)
--   2) coe_backup_reader : Backup jobs   (READ-ONLY SELECT only; cannot mutate or delete data)
--   3) coe_migrator      : Schema owner  (DDL migrations during deploy only; NEVER used by live Pods)
--
-- Security Notes:
--   - Does NOT contain any passwords or secrets (create LOGIN users via Secret Manager / CLI).
--   - Run as a privileged DB admin/owner once when provisioning a target PostgreSQL/Neon database.
--   - Replace "public" with a dedicated schema name if deploying into a non-public schema.
-- =============================================================================

-- 1) Harden default schema: block arbitrary table creation by unprivileged roles.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- 2) Create non-login RBAC group roles (idempotent).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'coe_api_runtime') THEN
    CREATE ROLE coe_api_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'coe_backup_reader') THEN
    CREATE ROLE coe_backup_reader NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'coe_migrator') THEN
    CREATE ROLE coe_migrator NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END
$$;

-- 3) Schema-level grants (minimal usage for runtime & backup; create only for migrator).
GRANT USAGE ON SCHEMA public TO coe_api_runtime;
GRANT USAGE ON SCHEMA public TO coe_backup_reader;
GRANT USAGE, CREATE ON SCHEMA public TO coe_migrator;

-- 4) Runtime API Role (Least Privilege: DML only on the 10 application tables).
--    Explicitly excludes TRUNCATE, REFERENCES, TRIGGER, DROP, ALTER, and CREATE.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.users,
  public.game_saves,
  public.memorials,
  public.rooms,
  public.room_players,
  public.cities,
  public.room_actions,
  public.room_snapshots,
  public.market_orders,
  public.market_trades
TO coe_api_runtime;

-- 5) Backup Reader Role (Strict READ-ONLY: SELECT only on the 10 application tables).
--    Even if backup credentials are compromised, an attacker cannot mutate or drop game data.
GRANT SELECT ON TABLE
  public.users,
  public.game_saves,
  public.memorials,
  public.rooms,
  public.room_players,
  public.cities,
  public.room_actions,
  public.room_snapshots,
  public.market_orders,
  public.market_trades
TO coe_backup_reader;

-- 6) Ensure future tables created by coe_migrator inherit the same least-privilege grants.
ALTER DEFAULT PRIVILEGES FOR ROLE coe_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO coe_api_runtime;

ALTER DEFAULT PRIVILEGES FOR ROLE coe_migrator IN SCHEMA public
  GRANT SELECT ON TABLES TO coe_backup_reader;

-- 7) Example binding (run manually with strong passwords stored in GCP Secret Manager):
--    CREATE ROLE coe_api_svc LOGIN PASSWORD '<from-secret-manager>' IN ROLE coe_api_runtime;
--    CREATE ROLE coe_backup_svc LOGIN PASSWORD '<from-secret-manager>' IN ROLE coe_backup_reader;
--    ALTER ROLE coe_api_svc SET statement_timeout = '15s';
--    ALTER ROLE coe_backup_svc SET default_transaction_read_only = on;
