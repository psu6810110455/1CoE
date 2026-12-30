import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { URL } from 'node:url';
import { TechEmpireV1 } from '@1coe/shared';
import { Pool } from 'pg';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { hashPassword, signAuthToken } from '../src/common/middleware/auth.js';
import { initPostgresSchema } from '../src/config/database.js';
import { PostgresUserRepository } from '../src/modules/auth/auth.repository.js';
import { PostgresTechEmpireRepository } from '../src/modules/tech-empire/tech-empire.repository.js';
import { TechEmpireService } from '../src/modules/tech-empire/tech-empire.service.js';
import { createApiServer } from '../src/server.js';

// Strictly opt-in via TEST_DATABASE_URL (never reads production DATABASE_URL).
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();

const MIGRATION_UP_SQL = readFileSync(
  new URL('../sql/migrations/001_tech_empire_v1.sql', import.meta.url),
  'utf8',
);
const MIGRATION_DOWN_SQL = readFileSync(
  new URL('../sql/migrations/001_tech_empire_v1.down.sql', import.meta.url),
  'utf8',
);

type TypedClientSocket = Socket<
  TechEmpireV1.ServerToClientEvents,
  TechEmpireV1.ClientToServerEvents
>;

async function createIsolatedTestPool(connectionString: string) {
  const schemaName = `te_it_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const adminPool = new Pool({ connectionString, max: 2 });
  let pool: Pool | null = null;
  let schemaCreated = false;
  let cleanedUp = false;

  async function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    try {
      if (pool) {
        await pool.end().catch(() => undefined);
      }
      if (schemaCreated) {
        await adminPool.query(`DROP SCHEMA IF EXISTS ${schemaName} CASCADE`).catch(() => undefined);
      }
    } finally {
      await adminPool.end().catch(() => undefined);
    }
  }

  try {
    await adminPool.query(`CREATE SCHEMA ${schemaName}`);
    schemaCreated = true;

    // Strictly isolate search_path to the temporary schema only (no fallback to public).
    pool = new Pool({
      connectionString,
      max: 6,
      options: `-c search_path=${schemaName}`,
    });

    // Initialize baseline + Tech Empire tables strictly inside the temporary schema.
    await initPostgresSchema(pool);
    return { pool, schemaName, cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

function connectClient(baseUrl: string, roomSessionToken: string): Promise<TypedClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = createSocketClient(baseUrl, {
      path: TechEmpireV1.socketPath,
      auth: { roomSessionToken },
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000,
    }) as TypedClientSocket;
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => {
      socket.close();
      reject(err);
    });
  });
}

function waitForEvent(
  socket: TypedClientSocket,
  predicate: (event: TechEmpireV1.Event) => boolean,
  timeoutMs = 5000,
): Promise<TechEmpireV1.Event> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('game:event', handler);
      reject(new Error('Timed out waiting for game:event'));
    }, timeoutMs);
    timer.unref();
    const handler = (event: TechEmpireV1.Event) => {
      if (predicate(event)) {
        clearTimeout(timer);
        socket.off('game:event', handler);
        resolve(event);
      }
    };
    socket.on('game:event', handler);
  });
}

function emitAction(
  socket: TypedClientSocket,
  action: TechEmpireV1.Action,
): Promise<TechEmpireV1.Ack> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for ack')), 5000);
    timer.unref();
    socket.emit('game:action', action, (ack) => {
      clearTimeout(timer);
      resolve(TechEmpireV1.Ack.parse(ack));
    });
  });
}

test(
  'PostgreSQL integration: schema migration, auth FK + guest join, BUILD/RESEARCH idempotency, multi-room market, server-restart timer recovery, and rollback',
  {
    skip: !TEST_DATABASE_URL
      ? 'Set TEST_DATABASE_URL to run live PostgreSQL integration tests'
      : false,
  },
  async (t) => {
    const { pool, schemaName, cleanup } = await createIsolatedTestPool(TEST_DATABASE_URL!);
    t.after(() => cleanup());

    // 1) Migration 001 is idempotent when re-applied over initPostgresSchema.
    await pool.query(MIGRATION_UP_SQL);

    const tablesRes = await pool.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = $1
       ORDER BY table_name ASC`,
      [schemaName],
    );
    const tableNames = tablesRes.rows.map((r) => r.table_name);
    for (const expected of [
      'users',
      'game_saves',
      'memorials',
      'rooms',
      'room_players',
      'cities',
      'room_actions',
      'room_snapshots',
      'market_orders',
      'market_trades',
    ]) {
      assert.ok(tableNames.includes(expected), `Missing table ${expected}`);
    }

    // 2) Auth user FK + Guest join + token hash privacy + BUILD/RESEARCH/idempotency persistence.
    const userRepo = new PostgresUserRepository(pool);
    const realUser = await userRepo.create({
      studentId: '6810110571',
      displayName: 'AG2 Postgres Host',
      cohort: 'CoE#68',
      passwordHash: hashPassword('secret123'),
    });
    const authToken = signAuthToken(realUser);

    const pgRepo = new PostgresTechEmpireRepository(pool);
    const service = new TechEmpireService(pgRepo);

    const hostSession = await service.createRoom(
      {
        schemaVersion: 1,
        mode: 'classroom',
        maxPlayers: 4,
        turnDurationSec: 30,
        maxTurns: 3,
        profile: { displayName: 'May', companyName: 'May PG Corp', specialization: 'hardware' },
      },
      `Bearer ${authToken}`,
      'PG-SEED-1',
    );
    const roomId = hostSession.state.room.roomId;
    const guestJoin = await service.joinRoom(hostSession.state.room.roomCode, {
      schemaVersion: 1,
      profile: { displayName: 'Kai', companyName: 'Kai PG Cloud', specialization: 'cloud' },
    });

    // Confirm DB rows: Host bound to real user_id, Guest user_id NULL, raw tokens NOT stored.
    const playerRows = await pool.query<{
      player_id: string;
      user_id: string | null;
      session_token_hash: string;
    }>(`SELECT player_id, user_id, session_token_hash FROM room_players WHERE room_id = $1`, [
      roomId,
    ]);
    assert.equal(playerRows.rows.length, 2);
    const hostRow = playerRows.rows.find((r) => r.player_id === hostSession.state.self.playerId);
    const guestRow = playerRows.rows.find(
      (r) => r.player_id === guestJoin.session.state.self.playerId,
    );
    assert.equal(hostRow?.user_id, realUser.id);
    assert.equal(guestRow?.user_id, null);
    assert.notEqual(hostRow?.session_token_hash, hostSession.roomSessionToken);
    assert.notEqual(guestRow?.session_token_hash, guestJoin.session.roomSessionToken);

    // Start game + BUILD + idempotent retry + DUPLICATE_ACTION + RESEARCH.
    const startRes = await service.executeAction(hostSession.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });
    assert.equal(startRes.ack.success, true);

    const buildActionId = randomUUID();
    const build1 = await service.executeAction(hostSession.roomSessionToken, {
      schemaVersion: 1,
      actionId: buildActionId,
      roomId,
      turnId: 't1',
      type: 'BUILD',
      payload: { buildingType: 'mine', x: 1, y: 0 },
    });
    assert.equal(build1.ack.success, true);

    const buildRetry = await service.executeAction(hostSession.roomSessionToken, {
      schemaVersion: 1,
      actionId: buildActionId,
      roomId,
      turnId: 't1',
      type: 'BUILD',
      payload: { buildingType: 'mine', x: 1, y: 0 },
    });
    assert.equal(buildRetry.ack.success, true);
    if (build1.ack.success && buildRetry.ack.success) {
      assert.equal(buildRetry.ack.sequence, build1.ack.sequence);
    }

    const buildDupMismatch = await service.executeAction(hostSession.roomSessionToken, {
      schemaVersion: 1,
      actionId: buildActionId,
      roomId,
      turnId: 't1',
      type: 'BUILD',
      payload: { buildingType: 'office', x: 2, y: 0 },
    });
    assert.equal(buildDupMismatch.ack.success, false);
    if (!buildDupMismatch.ack.success) {
      assert.equal(buildDupMismatch.ack.error.code, 'DUPLICATE_ACTION');
    }

    const researchRes = await service.executeAction(hostSession.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't1',
      type: 'RESEARCH',
      payload: { techId: 'chip1' },
    });
    assert.equal(researchRes.ack.success, true);

    // Reload from a brand-new repository & service instance (zero in-memory state).
    const freshService = new TechEmpireService(new PostgresTechEmpireRepository(pool));
    const reloadedState = await freshService.getRoomStateByToken(
      roomId,
      hostSession.roomSessionToken,
    );
    assert.ok('city' in reloadedState);
    assert.equal(reloadedState.city.buildings.length, 2);
    assert.equal(reloadedState.city.company.resources.money, 850);
    assert.equal(reloadedState.city.research.activeResearch?.techId, 'chip1');

    // 3) Multi-room market_orders PK uniqueness + atomic market_trades persistence in PostgreSQL.
    const roomBHost = await freshService.createRoom({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 30,
      maxTurns: 3,
      profile: { displayName: 'B1', companyName: 'RoomB Host' },
    });
    const roomBId = roomBHost.state.room.roomId;
    await freshService.joinRoom(roomBHost.state.room.roomCode, {
      schemaVersion: 1,
      profile: { displayName: 'B2', companyName: 'RoomB Guest' },
    });
    await freshService.executeAction(roomBHost.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId: roomBId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });

    // Both Room A and Room B place open orders -> zero PK conflict in market_orders table.
    const orderA = await freshService.executeAction(hostSession.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't1',
      type: 'PLACE_ORDER',
      payload: { resource: 'rawMaterials', side: 'sell', quantity: 4, unitPrice: 5 },
    });
    const orderB = await freshService.executeAction(roomBHost.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId: roomBId,
      turnId: 't1',
      type: 'PLACE_ORDER',
      payload: { resource: 'rawMaterials', side: 'buy', quantity: 4, unitPrice: 5 },
    });
    assert.equal(orderA.ack.success, true);
    assert.equal(orderB.ack.success, true);

    const openOrdersBefore = await pool.query<{ order_id: string; room_id: string }>(
      `SELECT order_id, room_id FROM market_orders WHERE status = 'open' ORDER BY order_id ASC`,
    );
    assert.equal(openOrdersBefore.rows.length, 2);

    // Room A Guest matches Room A Host's sell order -> persists atomic trade row; Room B stays open.
    const fillA = await freshService.executeAction(guestJoin.session.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't1',
      type: 'PLACE_ORDER',
      payload: { resource: 'rawMaterials', side: 'buy', quantity: 4, unitPrice: 5 },
    });
    assert.equal(fillA.ack.success, true);

    const tradeRows = await pool.query<{ quantity: number; total_amount: number }>(
      `SELECT quantity, total_amount FROM market_trades WHERE room_id = $1`,
      [roomId],
    );
    assert.equal(tradeRows.rows.length, 1);
    assert.equal(tradeRows.rows[0]?.quantity, 4);
    assert.equal(tradeRows.rows[0]?.total_amount, 20);

    const roomBOpenAfter = await pool.query<{ order_id: string }>(
      `SELECT order_id FROM market_orders WHERE room_id = $1 AND status = 'open'`,
      [roomBId],
    );
    assert.equal(roomBOpenAfter.rows.length, 1);

    // 3b) Cross-room security isolation: Room A token cannot read or act on Room B in PostgreSQL.
    await assert.rejects(
      () => freshService.getRoomStateByToken(roomBId, hostSession.roomSessionToken),
      (err: unknown) => err instanceof Error && err.name === 'TechEmpireError',
    );
    const crossRoomAction = await freshService.executeAction(hostSession.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId: roomBId,
      turnId: 't1',
      type: 'BUILD',
      payload: { buildingType: 'office', x: 1, y: 0 },
    });
    assert.equal(crossRoomAction.ack.success, false);
    if (!crossRoomAction.ack.success) {
      assert.equal(crossRoomAction.ack.error.code, 'UNAUTHORIZED');
    }

    // 4) Real Server 1 -> Shut Down -> Server 2 Restart Turn Timer Recovery + Reconnect room:resume backed by PostgreSQL 16.
    const srv1 = createApiServer({
      pgPool: pool,
      techEmpireRepository: new PostgresTechEmpireRepository(pool),
      disconnectGraceMs: 200,
    });
    await new Promise<void>((resolve) => srv1.httpServer.listen(0, '127.0.0.1', () => resolve()));
    const baseUrl1 = `http://127.0.0.1:${(srv1.httpServer.address() as AddressInfo).port}`;

    const timedHostRes = await fetch(`${baseUrl1}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        mode: 'classroom',
        maxPlayers: 4,
        turnDurationSec: 1,
        maxTurns: 2,
        profile: { displayName: 'TimerA', companyName: 'TimerA Corp' },
      }),
    });
    const timedHost = TechEmpireV1.Session.parse(
      ((await timedHostRes.json()) as { data: unknown }).data,
    );
    const timedRoomId = timedHost.state.room.roomId;

    const timedGuestRes = await fetch(
      `${baseUrl1}/api/rooms/${timedHost.state.room.roomCode}/join`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemaVersion: 1,
          profile: { displayName: 'TimerB', companyName: 'TimerB Corp' },
        }),
      },
    );
    const timedGuest = TechEmpireV1.Session.parse(
      ((await timedGuestRes.json()) as { data: unknown }).data,
    );

    const sock1 = await connectClient(baseUrl1, timedHost.roomSessionToken);
    const startAck = await emitAction(sock1, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId: timedRoomId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });
    assert.equal(startAck.success, true);

    // Crash/restart Server 1 -> boot fresh Server 2 connected ONLY to PostgreSQL 16.
    sock1.close();
    await srv1.close();

    const srv2 = createApiServer({
      pgPool: pool,
      techEmpireRepository: new PostgresTechEmpireRepository(pool),
      disconnectGraceMs: 200,
    });
    t.after(() => srv2.close());
    await srv2.realtime.recoverTurnTimers();
    await new Promise<void>((resolve) => srv2.httpServer.listen(0, '127.0.0.1', () => resolve()));
    const baseUrl2 = `http://127.0.0.1:${(srv2.httpServer.address() as AddressInfo).port}`;

    const sock2 = await connectClient(baseUrl2, timedGuest.roomSessionToken);
    t.after(() => sock2.close());

    const turn2Event = await waitForEvent(
      sock2,
      (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2',
      4000,
    );
    assert.equal(turn2Event.type, 'STATE_UPDATED');
    assert.equal(turn2Event.payload.turn.turnNumber, 2);

    // Reconnect resume check on PostgreSQL: room:resume returns authoritative Turn 2 room:state for requesting player only.
    const resumedStatePromise = new Promise<TechEmpireV1.State>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for room:state')), 4000);
      timer.unref();
      sock2.once('room:state', (state) => {
        clearTimeout(timer);
        resolve(state);
      });
    });
    sock2.emit('room:resume', {
      schemaVersion: 1,
      roomId: timedRoomId,
      lastSequence: 1,
    });
    const resumedState = TechEmpireV1.Snapshot.parse(await resumedStatePromise);
    assert.equal(resumedState.turn.turnNumber, 2);
    assert.equal(resumedState.self.playerId, timedGuest.state.self.playerId);
    assert.equal(resumedState.city.company.ownerPlayerId, timedGuest.state.self.playerId);

    // 5) Reversible rollback drops ONLY Tech Empire tables while preserving legacy users/memorials data.
    await pool.query(
      `INSERT INTO memorials (id, user_id, name, age, province, net_worth, seed, ending_title, playstyle)
       VALUES ($1, $2, 'Legacy Player', 60, 'สงขลา', 1000000, 'SEED123', 'ตำนาน CoE', 'safe')`,
      [randomUUID(), realUser.id],
    );

    await pool.query(MIGRATION_DOWN_SQL);

    const remainingTablesRes = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = $1`,
      [schemaName],
    );
    const remaining = remainingTablesRes.rows.map((r) => r.table_name);
    for (const dropped of [
      'rooms',
      'room_players',
      'cities',
      'room_actions',
      'room_snapshots',
      'market_orders',
      'market_trades',
    ]) {
      assert.equal(remaining.includes(dropped), false, `Expected ${dropped} to be dropped`);
    }
    assert.ok(remaining.includes('users'));
    assert.ok(remaining.includes('game_saves'));
    assert.ok(remaining.includes('memorials'));

    const legacyUsersCount = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users`,
    );
    const legacyMemorialsCount = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM memorials`,
    );
    assert.equal(Number(legacyUsersCount.rows[0]?.count), 1);
    assert.equal(Number(legacyMemorialsCount.rows[0]?.count), 1);
  },
);

test(
  'PostgreSQL 40-player batching integration: UNNEST upserts, jsonb_set, lazy city loading, and <=12 SQL queries/action',
  {
    skip: !TEST_DATABASE_URL
      ? 'Set TEST_DATABASE_URL to run live PostgreSQL integration tests'
      : false,
    timeout: 30000,
  },
  async (t) => {
    const { pool, cleanup } = await createIsolatedTestPool(TEST_DATABASE_URL!);
    t.after(() => cleanup());

    let queryCounter = 0;
    const wrappedClients = new WeakSet<object>();
    const origPoolQuery = pool.query.bind(pool);
    const origPoolConnect = pool.connect.bind(pool);
    const instrumentedPool = new Proxy(pool, {
      get(target, prop, receiver) {
        if (prop === 'query') {
          return (...args: Parameters<typeof pool.query>) => {
            queryCounter += 1;
            return origPoolQuery(...args);
          };
        }
        if (prop === 'connect') {
          return async () => {
            const client = await origPoolConnect();
            if (!wrappedClients.has(client)) {
              wrappedClients.add(client);
              const origClientQuery = client.query.bind(client);
              client.query = ((...args: Parameters<typeof client.query>) => {
                queryCounter += 1;
                return origClientQuery(...args);
              }) as typeof client.query;
            }
            return client;
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    const repo = new PostgresTechEmpireRepository(instrumentedPool);
    const service = new TechEmpireService(repo);
    const PLAYER_COUNT = 40;

    const host = await service.createRoom({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: PLAYER_COUNT,
      turnDurationSec: 60,
      maxTurns: 2,
      profile: { displayName: 'PG40_0', companyName: 'PG40Co0', specialization: 'hardware' },
    });
    const roomId = host.state.room.roomId;
    const roomCode = host.state.room.roomCode;

    const sessions: TechEmpireV1.Session[] = [host];
    for (let i = 1; i < PLAYER_COUNT; i += 1) {
      const joined = await service.joinRoom(roomCode, {
        schemaVersion: 1,
        profile: { displayName: `PG40_${i}`, companyName: `PG40Co${i}` },
      });
      sessions.push(joined.session);
    }

    queryCounter = 0;
    const readyRes = await service.executeAction(sessions[1]!.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 'lobby',
      type: 'SET_READY',
      payload: { ready: true },
    });
    assert.equal(readyRes.ack.success, true);
    const readyQueries = queryCounter;
    assert.ok(readyQueries <= 8, `Expected <=8 queries on SET_READY, got ${readyQueries}`);

    queryCounter = 0;
    const startRes = await service.executeAction(host.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });
    assert.equal(startRes.ack.success, true);
    const startQueries = queryCounter;
    assert.ok(startQueries <= 10, `Expected <=10 queries on START_GAME, got ${startQueries}`);

    // End Turn 1 for all 40 players on real PostgreSQL 16.
    let singleEndTurnQueries = 0;
    for (let i = 0; i < PLAYER_COUNT - 1; i += 1) {
      queryCounter = 0;
      const res = await service.executeAction(sessions[i]!.roomSessionToken, {
        schemaVersion: 1,
        actionId: randomUUID(),
        roomId,
        turnId: 't1',
        type: 'END_TURN',
        payload: {},
      });
      assert.equal(res.ack.success, true);
      if (i === 0) singleEndTurnQueries = queryCounter;
    }
    assert.ok(
      singleEndTurnQueries <= 9,
      `Expected <=9 queries on END_TURN(1..39), got ${singleEndTurnQueries}`,
    );

    queryCounter = 0;
    const resolveRes = await service.executeAction(sessions[PLAYER_COUNT - 1]!.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't1',
      type: 'END_TURN',
      payload: {},
    });
    assert.equal(resolveRes.ack.success, true);
    const resolveQueries = queryCounter;
    assert.ok(resolveQueries <= 12, `Expected <=12 queries on END_TURN(#40), got ${resolveQueries}`);

    // Reload from brand-new service (cold cache) and verify Turn 2 persisted cleanly for all 40 players.
    const freshService = new TechEmpireService(new PostgresTechEmpireRepository(pool));
    const hostState = await freshService.getRoomStateByToken(roomId, host.roomSessionToken);
    assert.ok('city' in hostState);
    assert.equal(hostState.turn.turnNumber, 2);
    assert.equal(hostState.players.length, PLAYER_COUNT);
    assert.equal(hostState.leaderboard.length, PLAYER_COUNT);

    t.diagnostic(
      `Real PG16 40-player SQL count: SET_READY=${readyQueries}, START_GAME=${startQueries}, END_TURN(1..39)=${singleEndTurnQueries}, END_TURN(#40)=${resolveQueries}`,
    );
  },
);
