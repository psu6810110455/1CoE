import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { URL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Pool } from 'pg';
import { hashPassword, signAuthToken } from '../src/common/middleware/auth.js';
import { initPostgresSchema } from '../src/config/database.js';
import { PostgresUserRepository } from '../src/modules/auth/auth.repository.js';
import {
  BACKUP_SCHEMA_VERSION,
  BACKUP_TABLES,
  BackupIntegrityError,
  assertSafeSchemaName,
  exportLogicalBackup,
  readBackupBundle,
  restoreLogicalBackup,
  sha256Hex,
  verifyBackupIntegrity,
  writeBackupBundle,
  type BackupManifest,
  type LogicalBackupPayload,
} from '../src/modules/backup/db-backup.js';
import { PostgresTechEmpireRepository } from '../src/modules/tech-empire/tech-empire.repository.js';
import { TechEmpireService } from '../src/modules/tech-empire/tech-empire.service.js';

// Strictly opt-in via TEST_DATABASE_URL (never touches production DATABASE_URL).
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();

const LEAST_PRIVILEGE_SQL = readFileSync(
  new URL('../sql/iam/least-privilege-roles.sql', import.meta.url),
  'utf8',
);

function buildSyntheticBackup(): { archiveBuffer: Buffer; manifest: BackupManifest } {
  const tables: Record<string, Array<Record<string, unknown>>> = {};
  const rowCounts: Record<string, number> = {};
  for (const spec of BACKUP_TABLES) {
    tables[spec.name] = [];
    rowCounts[spec.name] = 0;
  }
  tables.users = [
    {
      id: randomUUID(),
      student_id: '6810110571',
      display_name: 'Security Tester',
      cohort: 'CoE35',
      password_hash: 'salt:hash',
      last_active_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    },
  ];
  rowCounts.users = 1;

  const payload: LogicalBackupPayload = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    sourceSchema: 'public',
    rowCounts,
    tables,
  };
  const payloadJson = Buffer.from(JSON.stringify(payload), 'utf8');
  const archiveBuffer = gzipSync(payloadJson, { level: 9 });
  const manifest: BackupManifest = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: payload.createdAt,
    sourceSchema: payload.sourceSchema,
    archiveBytes: archiveBuffer.byteLength,
    payloadBytes: payloadJson.byteLength,
    archiveSha256: sha256Hex(archiveBuffer),
    payloadSha256: sha256Hex(payloadJson),
    rowCounts,
    totalRows: 1,
  };
  return { archiveBuffer, manifest };
}

test('backup integrity: verifies valid gzip+SHA256 bundle and rejects 1-byte archive or manifest tampering', async () => {
  const { archiveBuffer, manifest } = buildSyntheticBackup();

  const tempDir = await mkdtemp(path.join(os.tmpdir(), '1coe-backup-test-'));
  try {
    const { archivePath, manifestPath } = await writeBackupBundle(tempDir, 'unit-sample', {
      archiveBuffer,
      manifest,
    });
    const loaded = await readBackupBundle(archivePath, manifestPath);
    const verified = verifyBackupIntegrity(loaded.archiveBuffer, loaded.manifest);
    assert.equal(verified.rowCounts.users, 1);
    assert.equal(verified.tables.users.length, 1);

    // 1) Flip a single bit in the compressed archive -> MUST reject with CHECKSUM_MISMATCH
    const tamperedArchive = Buffer.from(loaded.archiveBuffer);
    tamperedArchive[Math.floor(tamperedArchive.length / 2)] ^= 0x01;
    assert.throws(
      () => verifyBackupIntegrity(tamperedArchive, loaded.manifest),
      (err: unknown) => err instanceof BackupIntegrityError && err.code === 'CHECKSUM_MISMATCH',
    );

    // 2) Tamper row count in manifest while keeping valid archive -> MUST reject with ROW_COUNT_MISMATCH
    const tamperedManifest: BackupManifest = {
      ...loaded.manifest,
      rowCounts: { ...loaded.manifest.rowCounts, users: 99 },
      totalRows: 99,
    };
    assert.throws(
      () => verifyBackupIntegrity(loaded.archiveBuffer, tamperedManifest),
      (err: unknown) => err instanceof BackupIntegrityError && err.code === 'ROW_COUNT_MISMATCH',
    );

    // 3) Corrupt non-gzip payload matching a forged archive hash -> MUST reject with INVALID_ARCHIVE
    const garbage = Buffer.from('not-a-valid-gzip-archive', 'utf8');
    const forgedManifest: BackupManifest = {
      ...loaded.manifest,
      archiveSha256: sha256Hex(garbage),
    };
    assert.throws(
      () => verifyBackupIntegrity(garbage, forgedManifest),
      (err: unknown) => err instanceof BackupIntegrityError && err.code === 'INVALID_ARCHIVE',
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('backup safety guards: rejects unsafe schema identifiers and unconfirmed restore calls before touching DB', async () => {
  assert.equal(assertSafeSchemaName('te_restore_01'), 'te_restore_01');
  for (const unsafe of [
    '',
    'public; DROP TABLE rooms;--',
    'PublicUpper',
    'schema.with.dot',
    '1starts_with_digit',
    'space name',
  ]) {
    assert.throws(
      () => assertSafeSchemaName(unsafe),
      (err: unknown) => err instanceof BackupIntegrityError && err.code === 'INVALID_SCHEMA_NAME',
    );
  }

  const { archiveBuffer, manifest } = buildSyntheticBackup();
  const neverConnectPool = {
    connect() {
      throw new Error('Pool.connect must NOT be called when restore guard fails');
    },
  } as unknown as Pool;

  await assert.rejects(
    () =>
      restoreLogicalBackup(neverConnectPool, archiveBuffer, manifest, {
        allowRestore: false,
      }),
    (err: unknown) => err instanceof BackupIntegrityError && err.code === 'RESTORE_NOT_CONFIRMED',
  );

  // Tampered archive must also be rejected BEFORE touching pool.connect()
  const tampered = Buffer.from(archiveBuffer);
  tampered[0] ^= 0xff;
  await assert.rejects(
    () =>
      restoreLogicalBackup(neverConnectPool, tampered, manifest, {
        allowRestore: true,
        targetSchema: 'te_safe_schema',
      }),
    (err: unknown) => err instanceof BackupIntegrityError && err.code === 'CHECKSUM_MISMATCH',
  );
});

test('IAM policy audit: least-privilege-roles.sql hardens public schema and enforces DML-only runtime + SELECT-only backup', () => {
  assert.match(LEAST_PRIVILEGE_SQL, /REVOKE CREATE ON SCHEMA public FROM PUBLIC/i);
  assert.match(LEAST_PRIVILEGE_SQL, /CREATE ROLE coe_api_runtime NOLOGIN NOSUPERUSER/i);
  assert.match(LEAST_PRIVILEGE_SQL, /CREATE ROLE coe_backup_reader NOLOGIN NOSUPERUSER/i);
  assert.match(LEAST_PRIVILEGE_SQL, /CREATE ROLE coe_migrator NOLOGIN NOSUPERUSER/i);

  // Must NEVER grant ALL PRIVILEGES or TRUNCATE to runtime/backup roles
  assert.doesNotMatch(LEAST_PRIVILEGE_SQL, /GRANT ALL/i);
  assert.doesNotMatch(LEAST_PRIVILEGE_SQL, /GRANT [^;]*TRUNCATE/i);

  // Extract runtime and backup GRANT blocks and confirm every one of the 10 tables is covered
  const runtimeGrantMatch = LEAST_PRIVILEGE_SQL.match(
    /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE([\s\S]*?)TO coe_api_runtime;/i,
  );
  assert.ok(runtimeGrantMatch, 'Expected explicit DML-only GRANT block for coe_api_runtime');

  const backupGrantMatch = LEAST_PRIVILEGE_SQL.match(
    /GRANT SELECT ON TABLE([\s\S]*?)TO coe_backup_reader;/i,
  );
  assert.ok(backupGrantMatch, 'Expected strict SELECT-only GRANT block for coe_backup_reader');

  for (const spec of BACKUP_TABLES) {
    assert.ok(
      runtimeGrantMatch[1].includes(`public.${spec.name}`),
      `coe_api_runtime must explicitly list public.${spec.name}`,
    );
    assert.ok(
      backupGrantMatch[1].includes(`public.${spec.name}`),
      `coe_backup_reader must explicitly list public.${spec.name}`,
    );
  }
});

async function createIsolatedSchemaPool(connectionString: string, prefix: string) {
  const schemaName = `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 10)}`;
  const adminPool = new Pool({ connectionString, max: 2 });
  let pool: Pool | null = null;
  let created = false;
  let closed = false;

  async function cleanup() {
    if (closed) return;
    closed = true;
    try {
      if (pool) {
        await pool.end().catch(() => undefined);
      }
      if (created) {
        await adminPool.query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`).catch(() => undefined);
      }
    } finally {
      await adminPool.end().catch(() => undefined);
    }
  }

  try {
    await adminPool.query(`CREATE SCHEMA "${schemaName}"`);
    created = true;
    pool = new Pool({
      connectionString,
      max: 4,
      options: `-c search_path=${schemaName}`,
    });
    await initPostgresSchema(pool);
    return { pool, adminPool, schemaName, cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

test(
  'PostgreSQL 16 Disaster Recovery drill: export -> tamper reject -> atomic restore into clean schema -> resume & finish match',
  { skip: !TEST_DATABASE_URL },
  async () => {
    const src = await createIsolatedSchemaPool(TEST_DATABASE_URL!, 'te_dr_src');
    const dst = await createIsolatedSchemaPool(TEST_DATABASE_URL!, 'te_dr_dst');
    const tempDir = await mkdtemp(path.join(os.tmpdir(), '1coe-dr-drill-'));

    try {
      // 1) Seed legacy tables + active 2-player Tech Empire match in source schema
      const userRepo = new PostgresUserRepository(src.pool);
      const createdUser = await userRepo.create({
        studentId: '6810110571',
        displayName: 'DR Host',
        cohort: 'CoE35',
        passwordHash: hashPassword('DrStrongPass123!'),
      });
      const authToken = signAuthToken(createdUser);

      await src.pool.query(
        `INSERT INTO game_saves (id, user_id, slot_name, seed, province, age, turn, net_worth, is_ended, state_json)
         VALUES ($1, $2, 'dr_slot', 'SEED-DR', 'Songkhla', 20, 4, 15000, FALSE, $3::jsonb)`,
        [randomUUID(), createdUser.id, JSON.stringify({ hp: 100, cash: 15000 })],
      );
      await src.pool.query(
        `INSERT INTO memorials (id, user_id, name, age, province, net_worth, seed, ending_title, playstyle)
         VALUES ($1, $2, 'DR Alumni', 65, 'Songkhla', 990000, 'SEED-DR', 'Cloud Architect', 'balanced')`,
        [randomUUID(), createdUser.id],
      );

      const srcService = new TechEmpireService(new PostgresTechEmpireRepository(src.pool));
      const hostSession = await srcService.createRoom(
        {
          schemaVersion: 1,
          mode: 'classroom',
          maxPlayers: 4,
          turnDurationSec: 60,
          maxTurns: 2,
          profile: {
            displayName: 'DR Host',
            companyName: 'Alpha Cloud',
            specialization: 'cloud',
          },
        },
        `Bearer ${authToken}`,
        'DR-SEED-1',
      );
      const guestJoin = await srcService.joinRoom(hostSession.state.room.roomCode, {
        schemaVersion: 1,
        profile: {
          displayName: 'DR Guest',
          companyName: 'Beta Cyber',
          specialization: 'software',
        },
      });
      const guestToken = guestJoin.session.roomSessionToken;

      const roomId = hostSession.state.room.roomId;
      const readyRes = await srcService.executeAction(guestToken, {
        schemaVersion: 1,
        roomId,
        actionId: randomUUID(),
        turnId: 'lobby',
        type: 'SET_READY',
        payload: { ready: true },
      });
      assert.equal(readyRes.ack.success, true);

      const startRes = await srcService.executeAction(hostSession.roomSessionToken, {
        schemaVersion: 1,
        roomId,
        actionId: randomUUID(),
        turnId: 'lobby',
        type: 'START_GAME',
        payload: {},
      });
      assert.equal(startRes.ack.success, true);

      const buildRes = await srcService.executeAction(hostSession.roomSessionToken, {
        schemaVersion: 1,
        roomId,
        actionId: randomUUID(),
        turnId: 't1',
        type: 'BUILD',
        payload: { buildingType: 'mine', x: 1, y: 0 },
      });
      assert.equal(buildRes.ack.success, true);

      const sellRes = await srcService.executeAction(hostSession.roomSessionToken, {
        schemaVersion: 1,
        roomId,
        actionId: randomUUID(),
        turnId: 't1',
        type: 'PLACE_ORDER',
        payload: { resource: 'rawMaterials', side: 'sell', quantity: 2, unitPrice: 5 },
      });
      assert.equal(sellRes.ack.success, true);

      const buyRes = await srcService.executeAction(guestToken, {
        schemaVersion: 1,
        roomId,
        actionId: randomUUID(),
        turnId: 't1',
        type: 'PLACE_ORDER',
        payload: { resource: 'rawMaterials', side: 'buy', quantity: 2, unitPrice: 5 },
      });
      assert.equal(buyRes.ack.success, true);

      const hostEndRes = await srcService.executeAction(hostSession.roomSessionToken, {
        schemaVersion: 1,
        roomId,
        actionId: randomUUID(),
        turnId: 't1',
        type: 'END_TURN',
        payload: {},
      });
      assert.equal(hostEndRes.ack.success, true);

      // 2) Take consistent REPEATABLE READ READ ONLY backup & persist bundle
      const exported = await exportLogicalBackup(src.pool, { sourceSchema: src.schemaName });
      assert.equal(exported.manifest.rowCounts.users, 1);
      assert.equal(exported.manifest.rowCounts.game_saves, 1);
      assert.equal(exported.manifest.rowCounts.memorials, 1);
      assert.equal(exported.manifest.rowCounts.rooms, 1);
      assert.equal(exported.manifest.rowCounts.room_players, 2);
      assert.equal(exported.manifest.rowCounts.cities, 2);
      assert.ok(exported.manifest.rowCounts.room_actions >= 6);
      assert.ok(exported.manifest.rowCounts.market_orders >= 1);
      assert.equal(exported.manifest.rowCounts.market_trades, 1);

      const { archivePath, manifestPath } = await writeBackupBundle(tempDir, 'dr-live', exported);
      const bundle = await readBackupBundle(archivePath, manifestPath);

      // 3) Confirm tampered archive is rejected BEFORE touching target schema
      const tampered = Buffer.from(bundle.archiveBuffer);
      tampered[tampered.length - 1] ^= 0x01;
      await assert.rejects(
        () =>
          restoreLogicalBackup(dst.pool, tampered, bundle.manifest, {
            allowRestore: true,
            targetSchema: dst.schemaName,
          }),
        (err: unknown) => err instanceof BackupIntegrityError && err.code === 'CHECKSUM_MISMATCH',
      );
      const dstRoomsBefore = await dst.pool.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM rooms');
      assert.equal(dstRoomsBefore.rows[0]?.cnt, '0');

      // 4) Restore verified backup atomically into fresh target schema
      const restored = await restoreLogicalBackup(dst.pool, bundle.archiveBuffer, bundle.manifest, {
        allowRestore: true,
        targetSchema: dst.schemaName,
      });
      assert.deepEqual(restored.restoredRowCounts, exported.manifest.rowCounts);
      assert.equal(restored.totalRows, exported.manifest.totalRows);

      // 5) Prove gameplay resumes & completes cleanly on restored database
      const dstService = new TechEmpireService(new PostgresTechEmpireRepository(dst.pool));
      const resumedHost = await dstService.resumeRoom(hostSession.roomSessionToken, {
        schemaVersion: 1,
        roomId,
        lastSequence: 0,
      });
      assert.equal(resumedHost.room.status, 'playing');
      assert.ok('turn' in resumedHost && 'city' in resumedHost);
      assert.equal(resumedHost.turn.turnId, 't1');
      assert.equal(resumedHost.city.company.name, 'Alpha Cloud');

      // Guest finishes Turn 1 on the restored database -> advances to Turn 2
      const guestEndT1 = await dstService.executeAction(guestToken, {
        schemaVersion: 1,
        roomId,
        actionId: randomUUID(),
        turnId: 't1',
        type: 'END_TURN',
        payload: {},
      });
      assert.equal(guestEndT1.ack.success, true);

      const hostAfterT1 = await dstService.getRoomStateByToken(roomId, hostSession.roomSessionToken);
      assert.equal(hostAfterT1.room.status, 'playing');
      assert.ok('turn' in hostAfterT1);
      assert.equal(hostAfterT1.turn.turnId, 't2');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
      await src.cleanup();
      await dst.cleanup();
    }
  },
);

test(
  'PostgreSQL 16 IAM enforcement: runtime role blocks DROP/TRUNCATE and backup role blocks INSERT/UPDATE/DELETE',
  { skip: !TEST_DATABASE_URL },
  async () => {
    const env = await createIsolatedSchemaPool(TEST_DATABASE_URL!, 'te_iam');
    const suffix = randomUUID().replace(/-/g, '').slice(0, 10);
    const runtimeRole = `te_iam_rt_${suffix}`;
    const backupRole = `te_iam_ro_${suffix}`;
    let rolesCreated = false;

    try {
      await env.adminPool.query(
        `CREATE ROLE "${runtimeRole}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`,
      );
      await env.adminPool.query(
        `CREATE ROLE "${backupRole}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`,
      );
      rolesCreated = true;

      await env.adminPool.query(`GRANT USAGE ON SCHEMA "${env.schemaName}" TO "${runtimeRole}"`);
      await env.adminPool.query(`GRANT USAGE ON SCHEMA "${env.schemaName}" TO "${backupRole}"`);

      const qualifiedTables = BACKUP_TABLES.map((t) => `"${env.schemaName}"."${t.name}"`).join(', ');
      await env.adminPool.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE ${qualifiedTables} TO "${runtimeRole}"`,
      );
      await env.adminPool.query(`GRANT SELECT ON TABLE ${qualifiedTables} TO "${backupRole}"`);

      // Seed 1 user row as schema owner
      const seededUserId = randomUUID();
      await env.pool.query(
        `INSERT INTO users (id, student_id, display_name, cohort, password_hash)
         VALUES ($1, '6810110571', 'IAM Owner Row', 'CoE35', 'salt:hash')`,
        [seededUserId],
      );

      // 1) Verify runtimeRole: DML works, but TRUNCATE and DROP TABLE are DENIED (SQLSTATE 42501)
      const rtClient = await env.pool.connect();
      try {
        await rtClient.query('BEGIN');
        await rtClient.query(`SET LOCAL ROLE "${runtimeRole}"`);

        const readRes = await rtClient.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM users');
        assert.equal(readRes.rows[0]?.cnt, '1');

        const insertId = randomUUID();
        await rtClient.query(
          `INSERT INTO users (id, student_id, display_name, cohort, password_hash)
           VALUES ($1, '6810110496', 'Runtime Insert', 'CoE35', 'salt:hash')`,
          [insertId],
        );

        await rtClient.query('SAVEPOINT sp_truncate');
        await assert.rejects(
          () => rtClient.query('TRUNCATE TABLE users CASCADE'),
          (err: unknown) =>
            typeof err === 'object' && err !== null && (err as { code?: string }).code === '42501',
        );
        await rtClient.query('ROLLBACK TO SAVEPOINT sp_truncate');

        await rtClient.query('SAVEPOINT sp_drop');
        await assert.rejects(
          () => rtClient.query('DROP TABLE rooms'),
          (err: unknown) =>
            typeof err === 'object' && err !== null && (err as { code?: string }).code === '42501',
        );
        await rtClient.query('ROLLBACK TO SAVEPOINT sp_drop');

        await rtClient.query('ROLLBACK');
      } finally {
        rtClient.release();
      }

      // 2) Verify backupRole: SELECT works, but INSERT, UPDATE, DELETE, DROP are ALL DENIED (42501)
      const roClient = await env.pool.connect();
      try {
        await roClient.query('BEGIN');
        await roClient.query(`SET LOCAL ROLE "${backupRole}"`);

        const readRes = await roClient.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM users');
        assert.equal(readRes.rows[0]?.cnt, '1');

        for (const [label, sql] of [
          [
            'insert',
            `INSERT INTO users (id, student_id, display_name, cohort, password_hash) VALUES ('${randomUUID()}', '6810110455', 'Blocked', 'CoE35', 's:h')`,
          ],
          ['update', `UPDATE users SET display_name = 'Hacked' WHERE id = '${seededUserId}'`],
          ['delete', `DELETE FROM users WHERE id = '${seededUserId}'`],
          ['drop', 'DROP TABLE users'],
        ] as const) {
          await roClient.query(`SAVEPOINT sp_${label}`);
          await assert.rejects(
            () => roClient.query(sql),
            (err: unknown) =>
              typeof err === 'object' && err !== null && (err as { code?: string }).code === '42501',
          );
          await roClient.query(`ROLLBACK TO SAVEPOINT sp_${label}`);
        }

        await roClient.query('ROLLBACK');
      } finally {
        roClient.release();
      }
    } finally {
      // Drop isolated schema first (removes schema-scoped grants), then drop ephemeral roles.
      if (rolesCreated) {
        await env.adminPool
          .query(`DROP SCHEMA IF EXISTS "${env.schemaName}" CASCADE`)
          .catch(() => undefined);
        await env.adminPool
          .query(`DROP ROLE IF EXISTS "${runtimeRole}", "${backupRole}"`)
          .catch(() => undefined);
      }
      await env.cleanup();
    }
  },
);
