import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { test } from 'node:test';
import { TechEmpireV1 } from '@1coe/shared';
import type { Pool } from 'pg';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import {
  MemoryTechEmpireRepository,
  PostgresTechEmpireRepository,
} from '../src/modules/tech-empire/tech-empire.repository.js';
import { TechEmpireService } from '../src/modules/tech-empire/tech-empire.service.js';
import { createApiServer } from '../src/server.js';

type TypedClientSocket = Socket<
  TechEmpireV1.ServerToClientEvents,
  TechEmpireV1.ClientToServerEvents
>;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)] ?? 0;
}

function connectClient(baseUrl: string, roomSessionToken: string): Promise<TypedClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = createSocketClient(baseUrl, {
      path: TechEmpireV1.socketPath,
      auth: { roomSessionToken },
      transports: ['websocket'],
      reconnection: false,
      timeout: 8000,
    }) as TypedClientSocket;

    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => {
      socket.close();
      reject(err);
    });
  });
}

function emitAction(
  socket: TypedClientSocket,
  action: TechEmpireV1.Action,
): Promise<{ ack: TechEmpireV1.Ack; latencyMs: number }> {
  const startedAt = performance.now();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for ack')), 8000);
    timer.unref();
    socket.emit('game:action', action, (ack) => {
      clearTimeout(timer);
      resolve({
        ack: TechEmpireV1.Ack.parse(ack),
        latencyMs: performance.now() - startedAt,
      });
    });
  });
}

function waitForEvent(
  socket: TypedClientSocket,
  predicate: (event: TechEmpireV1.Event) => boolean,
  timeoutMs = 8000,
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

test('/api/health and /api/health/live bypass apiLimiter while regular /api routes keep rate limiting', async (t) => {
  const runtime = createApiServer({
    techEmpireRepository: new MemoryTechEmpireRepository(),
  });
  await new Promise<void>((resolve) => runtime.httpServer.listen(0, '127.0.0.1', () => resolve()));
  t.after(() => runtime.close());

  const { port } = runtime.httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Liveness endpoint returns 200 without DB I/O.
  const liveRes = await fetch(`${baseUrl}/api/health/live`);
  assert.equal(liveRes.status, 200);
  const liveJson = (await liveRes.json()) as { success: boolean; data: { status: string } };
  assert.equal(liveJson.success, true);
  assert.equal(liveJson.data.status, 'ok');

  // Fire 150 rapid GET /api/health requests (> apiLimiter's 120 req/min limit) -> zero 429s.
  for (let i = 0; i < 150; i += 1) {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200, `Expected 200 on health request #${i + 1}, got ${res.status}`);
  }

  // Regular /api route still enforces apiLimiter (draft-7 ratelimit header present).
  const memRes = await fetch(`${baseUrl}/api/memorials`);
  assert.equal(memRes.status, 200);
  assert.ok(memRes.headers.get('ratelimit') !== null);
});

test('fast structural cloning prevents cross-player and cross-room mutation leaks', async () => {
  const runtime = createApiServer({
    techEmpireRepository: new MemoryTechEmpireRepository(),
  });
  const service = runtime.techEmpireService;

  const hostA = await service.createRoom({
    schemaVersion: 1,
    mode: 'classroom',
    maxPlayers: 4,
    turnDurationSec: 30,
    maxTurns: 3,
    profile: { displayName: 'A1', companyName: 'A1 Corp' },
  });
  const guestA = await service.joinRoom(hostA.state.room.roomCode, {
    schemaVersion: 1,
    profile: { displayName: 'A2', companyName: 'A2 Corp' },
  });
  const roomAId = hostA.state.room.roomId;
  await service.executeAction(hostA.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: roomAId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });

  const snapA1 = await service.getRoomStateByToken(roomAId, hostA.roomSessionToken);
  assert.ok('city' in snapA1);

  // Mutate returned mutable fields on Player 1's snapshot aggressively.
  snapA1.city.company.resources.money = -999999;
  snapA1.city.buildings[0]!.level = 99;
  snapA1.players[0]!.isHost = false;
  snapA1.market.prices[0]!.price = 9999;

  // Frozen static map & tech catalog must throw if mutated.
  assert.throws(() => {
    (snapA1.city.map.tiles[0] as { terrain: string }).terrain = 'hazard';
  }, TypeError);
  assert.throws(() => {
    (snapA1.city.research.catalog[0] as { cost: number }).cost = 0;
  }, TypeError);

  // Server state for Player 1 and Player 2 remains 100% intact.
  const freshA1 = await service.getRoomStateByToken(roomAId, hostA.roomSessionToken);
  const freshA2 = await service.getRoomStateByToken(roomAId, guestA.session.roomSessionToken);
  assert.ok('city' in freshA1 && 'city' in freshA2);
  assert.equal(freshA1.city.company.resources.money, 1000);
  assert.equal(freshA1.city.buildings[0]?.level, 1);
  assert.equal(freshA1.players[0]?.isHost, true);
  assert.equal(freshA1.market.prices[0]?.price, 3);
  assert.equal(freshA2.city.company.resources.money, 1000);
  assert.equal(freshA2.market.prices[0]?.price, 3);
  await runtime.close();
});

test(
  '40-player simultaneous burst preserves TechEmpireV1 contract, city privacy, 0% errors, and responsive /api/health',
  { timeout: 25000 },
  async (t) => {
    const runtime = createApiServer({
      techEmpireRepository: new MemoryTechEmpireRepository(),
    });
    await new Promise<void>((resolve) =>
      runtime.httpServer.listen(0, '127.0.0.1', () => resolve()),
    );
    t.after(() => runtime.close());

    const { port } = runtime.httpServer.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;
    const PLAYER_COUNT = 40;

    // 1) Create a 40-player classroom room and join 39 more players.
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        mode: 'classroom',
        maxPlayers: PLAYER_COUNT,
        turnDurationSec: 30,
        maxTurns: 3,
        profile: { displayName: 'Player0', companyName: 'Corp0', specialization: 'hardware' },
      }),
    });
    assert.equal(createRes.status, 201);
    const hostSession = TechEmpireV1.Session.parse(
      ((await createRes.json()) as { data: unknown }).data,
    );
    const roomId = hostSession.state.room.roomId;
    const roomCode = hostSession.state.room.roomCode;

    const sessions: TechEmpireV1.Session[] = [hostSession];
    for (let i = 1; i < PLAYER_COUNT; i += 1) {
      const joinRes = await fetch(`${baseUrl}/api/rooms/${roomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemaVersion: 1,
          profile: { displayName: `Player${i}`, companyName: `Corp${i}` },
        }),
      });
      assert.equal(joinRes.status, 200);
      const joined = TechEmpireV1.Session.parse(((await joinRes.json()) as { data: unknown }).data);
      sessions.push(joined);
    }

    // 2) Connect all 40 Socket.IO clients simultaneously.
    const sockets = await Promise.all(
      sessions.map((s) => connectClient(baseUrl, s.roomSessionToken)),
    );
    t.after(() => {
      for (const s of sockets) s.close();
    });

    const elMonitor = monitorEventLoopDelay({ resolution: 10 });
    elMonitor.enable();
    t.after(() => elMonitor.disable());

    // 3) Host starts game -> all 40 clients receive valid Turn 1 STATE_UPDATED with private city only.
    const startPromises = sockets.map((sock) =>
      waitForEvent(sock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't1'),
    );
    const startRes = await emitAction(sockets[0]!, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });
    assert.equal(startRes.ack.success, true);

    const startEvents = await Promise.all(startPromises);
    for (let i = 0; i < PLAYER_COUNT; i += 1) {
      const parsed = TechEmpireV1.Event.parse(startEvents[i]);
      assert.equal(parsed.type, 'STATE_UPDATED');
      assert.equal(parsed.payload.city.company.ownerPlayerId, sessions[i]!.state.self.playerId);
    }

    // 4) Fire 40 simultaneous BUILD actions + 20 concurrent /api/health probes.
    const healthLatencies: number[] = [];
    const healthPoller = Promise.all(
      Array.from({ length: 20 }, async () => {
        const t0 = performance.now();
        const res = await fetch(`${baseUrl}/api/health`);
        assert.equal(res.status, 200);
        healthLatencies.push(performance.now() - t0);
      }),
    );

    const buildResults = await Promise.all(
      sockets.map((sock) =>
        emitAction(sock, {
          schemaVersion: 1,
          actionId: randomUUID(),
          roomId,
          turnId: 't1',
          type: 'BUILD',
          payload: { buildingType: 'mine', x: 1, y: 0 },
        }),
      ),
    );
    await healthPoller;

    for (const res of buildResults) {
      assert.equal(res.ack.success, true);
    }

    // 5) Fire 40 simultaneous END_TURN actions -> all 40 receive Turn 2 STATE_UPDATED with strict Zod validation.
    const turn2Promises = sockets.map((sock) =>
      waitForEvent(sock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2'),
    );
    const endTurnResults = await Promise.all(
      sockets.map((sock) =>
        emitAction(sock, {
          schemaVersion: 1,
          actionId: randomUUID(),
          roomId,
          turnId: 't1',
          type: 'END_TURN',
          payload: {},
        }),
      ),
    );
    for (const res of endTurnResults) {
      assert.equal(res.ack.success, true);
    }

    const turn2Events = await Promise.all(turn2Promises);
    const firstBoard =
      turn2Events[0]!.type === 'STATE_UPDATED' ? turn2Events[0]!.payload.leaderboard : [];
    for (let i = 0; i < PLAYER_COUNT; i += 1) {
      const parsed = TechEmpireV1.Event.parse(turn2Events[i]);
      assert.equal(parsed.type, 'STATE_UPDATED');
      assert.equal(parsed.payload.turn.turnNumber, 2);
      assert.equal(parsed.payload.city.company.ownerPlayerId, sessions[i]!.state.self.playerId);
      assert.equal(parsed.payload.city.buildings.length, 2);
      assert.deepEqual(parsed.payload.leaderboard, firstBoard);
    }

    const allActionLatencies = [...buildResults, ...endTurnResults]
      .map((r) => r.latencyMs)
      .sort((a, b) => a - b);
    const sortedHealth = [...healthLatencies].sort((a, b) => a - b);
    const p95ActionMs = Math.round(percentile(allActionLatencies, 95) * 10) / 10;
    const p95HealthMs = Math.round(percentile(sortedHealth, 95) * 10) / 10;
    const p95ElDelayMs = Math.round((elMonitor.percentile(95) / 1e6) * 10) / 10;

    t.diagnostic(
      `40-player burst (80 actions): action P95=${p95ActionMs}ms, health P95=${p95HealthMs}ms, eventLoopDelay P95=${p95ElDelayMs}ms`,
    );
  },
);

test(
  '40-player 90-turn rapid burst delivers MATCH_FINISHED promptly without emit queue backlog',
  { timeout: 30000 },
  async (t) => {
    const runtime = createApiServer({
      techEmpireRepository: new MemoryTechEmpireRepository(),
    });
    await new Promise<void>((resolve) =>
      runtime.httpServer.listen(0, '127.0.0.1', () => resolve()),
    );
    t.after(() => runtime.close());

    const { port } = runtime.httpServer.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;
    const PLAYER_COUNT = 40;
    const MAX_TURNS = 90;

    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        mode: 'classroom',
        maxPlayers: PLAYER_COUNT,
        turnDurationSec: 120,
        maxTurns: MAX_TURNS,
        profile: { displayName: 'P0', companyName: 'Co0' },
      }),
    });
    assert.equal(createRes.status, 201);
    const hostSession = TechEmpireV1.Session.parse(
      ((await createRes.json()) as { data: unknown }).data,
    );
    const roomId = hostSession.state.room.roomId;
    const roomCode = hostSession.state.room.roomCode;

    const sessions: TechEmpireV1.Session[] = [hostSession];
    for (let i = 1; i < PLAYER_COUNT; i += 1) {
      const joinRes = await fetch(`${baseUrl}/api/rooms/${roomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemaVersion: 1,
          profile: { displayName: `P${i}`, companyName: `Co${i}` },
        }),
      });
      assert.equal(joinRes.status, 200);
      sessions.push(TechEmpireV1.Session.parse(((await joinRes.json()) as { data: unknown }).data));
    }

    const sockets = await Promise.all(
      sessions.map((s) => connectClient(baseUrl, s.roomSessionToken)),
    );
    t.after(() => {
      for (const s of sockets) s.close();
    });

    const finishedEvents = new Map<number, TechEmpireV1.Event>();
    const lastSequenceByPlayer = new Array<number>(PLAYER_COUNT).fill(0);
    let sequenceRegressions = 0;
    let totalEventsReceived = 0;

    sockets.forEach((sock, idx) => {
      sock.on('game:event', (evt) => {
        totalEventsReceived += 1;
        if (evt.sequence <= lastSequenceByPlayer[idx]!) {
          sequenceRegressions += 1;
        }
        lastSequenceByPlayer[idx] = evt.sequence;
        if (evt.type === 'MATCH_FINISHED') {
          finishedEvents.set(idx, evt);
        }
      });
    });

    const ackLatencies: number[] = [];
    async function sendBatch(
      list: TypedClientSocket[],
      type: TechEmpireV1.Action['type'],
      turnId: string,
      payload: Record<string, unknown> = {},
    ): Promise<void> {
      const results = await Promise.all(
        list.map((sock) =>
          emitAction(sock, {
            schemaVersion: 1,
            actionId: randomUUID(),
            roomId,
            turnId,
            type,
            payload,
          } as TechEmpireV1.Action),
        ),
      );
      for (const res of results) {
        assert.equal(res.ack.success, true);
        ackLatencies.push(res.latencyMs);
      }
    }

    const startedAt = performance.now();
    await sendBatch(sockets.slice(1), 'SET_READY', 'lobby', { ready: true });
    await sendBatch([sockets[0]!], 'START_GAME', 'lobby');
    for (let turn = 1; turn <= MAX_TURNS; turn += 1) {
      await sendBatch(sockets, 'END_TURN', `t${turn}`);
    }
    const afterLastAckAt = performance.now();
    const eventsAtLastAck = totalEventsReceived;

    while (finishedEvents.size < PLAYER_COUNT && performance.now() - afterLastAckAt < 5000) {
      await new Promise<void>((resolve) => setTimeout(resolve, 10));
    }
    const allFinishedAt = performance.now();
    const waitAfterLastAckMs = Math.round(allFinishedAt - afterLastAckAt);
    const backlogEvents = totalEventsReceived - eventsAtLastAck;

    assert.equal(ackLatencies.length, 3640);
    assert.equal(finishedEvents.size, PLAYER_COUNT);
    assert.equal(sequenceRegressions, 0);
    assert.ok(
      waitAfterLastAckMs < 2000,
      `Expected MATCH_FINISHED within 2000ms after last ACK, got ${waitAfterLastAckMs}ms (backlog=${backlogEvents})`,
    );

    const parsedFirst = TechEmpireV1.Event.parse(finishedEvents.get(0));
    assert.equal(parsedFirst.type, 'MATCH_FINISHED');
    assert.ok(parsedFirst.payload.awards.length >= 1);

    for (let i = 0; i < PLAYER_COUNT; i += 1) {
      const parsed = TechEmpireV1.Event.parse(finishedEvents.get(i));
      assert.equal(parsed.type, 'MATCH_FINISHED');
      assert.equal(parsed.payload.room.status, 'finished');
      assert.equal(parsed.payload.city.company.ownerPlayerId, sessions[i]!.state.self.playerId);
      assert.equal(parsed.payload.history.length, MAX_TURNS);
      assert.deepEqual(parsed.payload.leaderboard, parsedFirst.payload.leaderboard);
      assert.deepEqual(parsed.payload.awards, parsedFirst.payload.awards);
    }

    ackLatencies.sort((a, b) => a - b);
    const p95AckMs = Math.round(percentile(ackLatencies, 95) * 10) / 10;
    t.diagnostic(
      `40-player 90-turn (3,640 actions): totalActionMs=${Math.round(afterLastAckAt - startedAt)}ms, waitAfterLastAckMs=${waitAfterLastAckMs}ms, backlog=${backlogEvents}, totalEvents=${totalEventsReceived}, p95AckMs=${p95AckMs}ms`,
    );
  },
);

test(
  'coalescing buffer keeps monotonic sequences, consistent room:resume on sequence gaps, and never drops MATCH_FINISHED',
  { timeout: 20000 },
  async (t) => {
    const runtime = createApiServer({
      techEmpireRepository: new MemoryTechEmpireRepository(),
    });
    await new Promise<void>((resolve) =>
      runtime.httpServer.listen(0, '127.0.0.1', () => resolve()),
    );
    t.after(() => runtime.close());

    const { port } = runtime.httpServer.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;
    const PLAYER_COUNT = 20;
    const MAX_TURNS = 5;

    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        mode: 'classroom',
        maxPlayers: PLAYER_COUNT,
        turnDurationSec: 60,
        maxTurns: MAX_TURNS,
        profile: { displayName: 'R0', companyName: 'ResumeCo0' },
      }),
    });
    assert.equal(createRes.status, 201);
    const hostSession = TechEmpireV1.Session.parse(
      ((await createRes.json()) as { data: unknown }).data,
    );
    const roomId = hostSession.state.room.roomId;
    const roomCode = hostSession.state.room.roomCode;

    const sessions: TechEmpireV1.Session[] = [hostSession];
    for (let i = 1; i < PLAYER_COUNT; i += 1) {
      const joinRes = await fetch(`${baseUrl}/api/rooms/${roomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemaVersion: 1,
          profile: { displayName: `R${i}`, companyName: `ResumeCo${i}` },
        }),
      });
      assert.equal(joinRes.status, 200);
      sessions.push(TechEmpireV1.Session.parse(((await joinRes.json()) as { data: unknown }).data));
    }

    const sockets = await Promise.all(
      sessions.map((s) => connectClient(baseUrl, s.roomSessionToken)),
    );
    t.after(() => {
      for (const s of sockets) s.close();
    });

    const lastEventSeq = new Array<number>(PLAYER_COUNT).fill(0);
    const resumedStates = new Map<number, TechEmpireV1.State>();
    const finishedEvents = new Map<number, TechEmpireV1.Event>();
    let staleEventsAfterResume = 0;
    let seqRegressions = 0;

    sockets.forEach((sock, idx) => {
      sock.on('game:event', (evt) => {
        if (evt.sequence <= lastEventSeq[idx]!) {
          seqRegressions += 1;
        }
        const prevSeq = lastEventSeq[idx]!;
        lastEventSeq[idx] = evt.sequence;
        if (evt.type === 'MATCH_FINISHED') {
          finishedEvents.set(idx, evt);
        }
        // Mirror apps/web store.ts: emit room:resume automatically whenever a sequence gap is observed.
        if (prevSeq > 0 && evt.sequence > prevSeq + 1) {
          sock.emit('room:resume', {
            schemaVersion: 1,
            roomId,
            lastSequence: prevSeq,
          });
        }
        const resumed = resumedStates.get(idx);
        if (
          resumed &&
          evt.type !== 'MATCH_FINISHED' &&
          evt.sequence < resumed.lastSequence
        ) {
          staleEventsAfterResume += 1;
        }
      });

      sock.on('room:state', (rawState) => {
        const parsed = TechEmpireV1.State.parse(rawState);
        assert.equal(parsed.self.playerId, sessions[idx]!.state.self.playerId);
        if ('city' in parsed) {
          assert.equal(parsed.city.company.ownerPlayerId, sessions[idx]!.state.self.playerId);
        }
        resumedStates.set(idx, parsed);
      });
    });

    // Fire 19 parallel SET_READY -> START_GAME -> 5 turns of 20 parallel END_TURN while triggering room:resume.
    await Promise.all(
      sockets.slice(1).map((s) =>
        emitAction(s, {
          schemaVersion: 1,
          actionId: randomUUID(),
          roomId,
          turnId: 'lobby',
          type: 'SET_READY',
          payload: { ready: true },
        }),
      ),
    );
    await emitAction(sockets[0]!, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });

    for (let turn = 1; turn <= MAX_TURNS; turn += 1) {
      await Promise.all(
        sockets.map((s) =>
          emitAction(s, {
            schemaVersion: 1,
            actionId: randomUUID(),
            roomId,
            turnId: `t${turn}`,
            type: 'END_TURN',
            payload: {},
          }),
        ),
      );
      if (turn === 2 || turn === MAX_TURNS) {
        // Explicit room:resume probes mid-burst and right after final turn ACK.
        sockets[0]!.emit('room:resume', {
          schemaVersion: 1,
          roomId,
          lastSequence: Math.max(0, lastEventSeq[0]! - 1),
        });
        sockets[PLAYER_COUNT - 1]!.emit('room:resume', {
          schemaVersion: 1,
          roomId,
          lastSequence: Math.max(0, lastEventSeq[PLAYER_COUNT - 1]! - 1),
        });
      }
    }

    const waitStart = performance.now();
    while (
      (finishedEvents.size < PLAYER_COUNT || !resumedStates.has(0) || !resumedStates.has(PLAYER_COUNT - 1)) &&
      performance.now() - waitStart < 5000
    ) {
      await new Promise<void>((resolve) => setTimeout(resolve, 10));
    }

    assert.equal(seqRegressions, 0);
    assert.equal(staleEventsAfterResume, 0);
    assert.equal(finishedEvents.size, PLAYER_COUNT);
    assert.ok(resumedStates.has(0));
    assert.ok(resumedStates.has(PLAYER_COUNT - 1));

    const board0 =
      finishedEvents.get(0)?.type === 'MATCH_FINISHED'
        ? finishedEvents.get(0)!.payload.leaderboard
        : [];
    for (let i = 0; i < PLAYER_COUNT; i += 1) {
      const evt = TechEmpireV1.Event.parse(finishedEvents.get(i));
      assert.equal(evt.type, 'MATCH_FINISHED');
      assert.equal(evt.payload.city.company.ownerPlayerId, sessions[i]!.state.self.playerId);
      assert.deepEqual(evt.payload.leaderboard, board0);
    }
  },
);

test('PostgresTechEmpireRepository keeps O(1) batched SQL queries per action in a 40-player room (no N+1 loops)', async (t) => {
  type Row = Record<string, unknown>;
  const rooms = new Map<string, Row>();
  const players = new Map<string, Row>();
  const cities = new Map<string, Row>();
  const actions = new Map<string, Row>();
  const snapshots = new Map<string, Row>();

  let recordedSql: string[] = [];

  function runMockSql(sql: string, params: unknown[] = []): { rows: Row[] } {
    const normalized = sql.replace(/\s+/g, ' ').trim();
    recordedSql.push(normalized);

    if (normalized === 'BEGIN' || normalized === 'COMMIT' || normalized === 'ROLLBACK') {
      return { rows: [] };
    }

    if (normalized.startsWith('SELECT room_id FROM rooms WHERE room_code = $1')) {
      const code = String(params[0]);
      for (const r of rooms.values()) {
        if (r.room_code === code) return { rows: [{ room_id: r.room_id }] };
      }
      return { rows: [] };
    }

    if (normalized.startsWith('SELECT room_id, room_code, mode, status')) {
      const r = rooms.get(String(params[0]));
      return { rows: r ? [r] : [] };
    }

    if (normalized.startsWith('SELECT player_id, room_id, user_id, session_token_hash')) {
      const roomId = String(params[0]);
      const rows = Array.from(players.values()).filter((p) => p.room_id === roomId);
      return { rows };
    }

    if (normalized.startsWith('SELECT room_id, player_id, session_expires_at FROM room_players')) {
      const hash = String(params[0]);
      for (const p of players.values()) {
        if (p.session_token_hash === hash) {
          return {
            rows: [
              {
                room_id: p.room_id,
                player_id: p.player_id,
                session_expires_at: p.session_expires_at,
              },
            ],
          };
        }
      }
      return { rows: [] };
    }

    if (normalized.startsWith('SELECT company_id, owner_player_id, company_name')) {
      const roomId = String(params[0]);
      const onlyOwner = params[1] ? String(params[1]) : undefined;
      const rows = Array.from(cities.values()).filter(
        (c) => c.room_id === roomId && (!onlyOwner || c.owner_player_id === onlyOwner),
      );
      return { rows };
    }

    if (normalized.startsWith('SELECT id, room_id, player_id, action_id')) {
      const key = `${String(params[0])}:${String(params[1])}:${String(params[2])}`;
      const row = actions.get(key);
      return { rows: row ? [row] : [] };
    }

    if (normalized.startsWith('INSERT INTO rooms ')) {
      const roomId = String(params[0]);
      rooms.set(roomId, {
        room_id: roomId,
        room_code: params[1],
        mode: params[2],
        status: params[3],
        host_player_id: params[4],
        max_players: params[5],
        turn_duration_sec: params[6],
        max_turns: params[7],
        current_turn_id: params[8],
        current_turn_number: params[9],
        turn_phase: params[10],
        turn_ends_at: params[11] ? new Date(String(params[11])) : null,
        seed: params[12],
        market_json: JSON.parse(String(params[13])),
        active_events_json: JSON.parse(String(params[14])),
        awards_json: JSON.parse(String(params[15])),
        created_at: new Date(String(params[16])),
        updated_at: new Date(String(params[17])),
      });
      return { rows: [] };
    }

    if (normalized.startsWith('UPDATE rooms SET market_json = jsonb_set')) {
      const r = rooms.get(String(params[0]));
      if (r) {
        (r.market_json as Record<string, unknown>).nextEventSeq = Number(params[1]);
        r.updated_at = new Date(String(params[2]));
      }
      return { rows: [] };
    }

    if (normalized.startsWith('INSERT INTO room_players ')) {
      const ids = params[0] as string[];
      const roomId = String(params[1]);
      for (let i = 0; i < ids.length; i += 1) {
        const pid = ids[i]!;
        players.set(pid, {
          player_id: pid,
          room_id: roomId,
          user_id: (params[2] as Array<string | null>)[i] ?? null,
          session_token_hash: (params[3] as string[])[i],
          session_expires_at: new Date((params[4] as string[])[i]!),
          display_name: (params[5] as string[])[i],
          company_name: (params[6] as string[])[i],
          specialization: (params[7] as Array<string | null>)[i] ?? null,
          is_host: (params[8] as boolean[])[i],
          is_ready: (params[9] as boolean[])[i],
          ended_turn_number: (params[10] as number[])[i],
          connection_status: (params[11] as string[])[i],
          last_sequence: (params[12] as number[])[i],
          ap_remaining: (params[13] as number[])[i],
          ap_max: (params[14] as number[])[i],
          score_json: JSON.parse((params[15] as string[])[i]!),
          joined_at: new Date((params[16] as string[])[i]!),
          last_seen_at: new Date((params[17] as string[])[i]!),
        });
      }
      return { rows: [] };
    }

    if (normalized.startsWith('UPDATE room_players SET ')) {
      const p = players.get(String(params[0]));
      if (p) {
        p.is_ready = params[1];
        p.ended_turn_number = params[2];
        p.connection_status = params[3];
        p.last_sequence = params[4];
        p.ap_remaining = params[5];
        p.ap_max = params[6];
        p.score_json = JSON.parse(String(params[7]));
        p.last_seen_at = new Date(String(params[8]));
      }
      return { rows: [] };
    }

    if (normalized.startsWith('UPDATE room_players AS rp SET ')) {
      const ids = params[0] as string[];
      for (let i = 0; i < ids.length; i += 1) {
        const p = players.get(ids[i]!);
        if (!p) continue;
        p.is_ready = (params[1] as boolean[])[i];
        p.ended_turn_number = (params[2] as number[])[i];
        p.connection_status = (params[3] as string[])[i];
        p.last_sequence = (params[4] as number[])[i];
        p.ap_remaining = (params[5] as number[])[i];
        p.ap_max = (params[6] as number[])[i];
        p.score_json = JSON.parse((params[7] as string[])[i]!);
        p.last_seen_at = new Date((params[8] as string[])[i]!);
      }
      return { rows: [] };
    }

    if (normalized.startsWith('INSERT INTO cities ')) {
      const companyIds = params[0] as string[];
      const roomId = String(params[1]);
      const ownerIds = params[2] as string[];
      for (let i = 0; i < ownerIds.length; i += 1) {
        const ownerId = ownerIds[i]!;
        cities.set(`${roomId}:${ownerId}`, {
          company_id: companyIds[i],
          room_id: roomId,
          owner_player_id: ownerId,
          company_name: (params[3] as string[])[i],
          stage: (params[4] as string[])[i],
          resources_json: JSON.parse((params[5] as string[])[i]!),
          map_json: JSON.parse((params[6] as string[])[i]!),
          buildings_json: JSON.parse((params[7] as string[])[i]!),
          employees_json: JSON.parse((params[8] as string[])[i]!),
          research_json: JSON.parse((params[9] as string[])[i]!),
          net_income_last_turn: (params[10] as number[])[i],
          history_json: JSON.parse((params[11] as string[])[i]!),
        });
      }
      return { rows: [] };
    }

    if (normalized.startsWith('UPDATE cities SET ')) {
      const c = cities.get(`${String(params[0])}:${String(params[1])}`);
      if (c) {
        c.stage = params[2];
        c.resources_json = JSON.parse(String(params[3]));
        c.buildings_json = JSON.parse(String(params[4]));
        c.employees_json = JSON.parse(String(params[5]));
        c.research_json = JSON.parse(String(params[6]));
        c.net_income_last_turn = params[7];
        c.history_json = JSON.parse(String(params[8]));
      }
      return { rows: [] };
    }

    if (normalized.startsWith('UPDATE cities AS c SET ')) {
      const roomId = String(params[0]);
      const ownerIds = params[2] as string[];
      for (let i = 0; i < ownerIds.length; i += 1) {
        const c = cities.get(`${roomId}:${ownerIds[i]!}`);
        if (!c) continue;
        c.stage = (params[3] as string[])[i];
        c.resources_json = JSON.parse((params[4] as string[])[i]!);
        c.buildings_json = JSON.parse((params[5] as string[])[i]!);
        c.employees_json = JSON.parse((params[6] as string[])[i]!);
        c.research_json = JSON.parse((params[7] as string[])[i]!);
        c.net_income_last_turn = (params[8] as number[])[i];
        c.history_json = JSON.parse((params[9] as string[])[i]!);
      }
      return { rows: [] };
    }

    if (normalized.startsWith('INSERT INTO room_actions ')) {
      actions.set(`${String(params[1])}:${String(params[2])}:${String(params[3])}`, {
        id: params[0],
        room_id: params[1],
        player_id: params[2],
        action_id: params[3],
        turn_id: params[4],
        action_type: params[5],
        payload_hash: params[6],
        payload_json: JSON.parse(String(params[7])),
        result_sequence: params[8],
        created_at: new Date(String(params[9])),
      });
      return { rows: [] };
    }

    if (normalized.startsWith('INSERT INTO room_snapshots ')) {
      const roomId = String(params[0]);
      const pids = params[3] as string[];
      const seqs = params[4] as number[];
      const states = params[5] as string[];
      for (let i = 0; i < pids.length; i += 1) {
        snapshots.set(`${roomId}:${pids[i]!}:${seqs[i]!}`, { state_json: JSON.parse(states[i]!) });
      }
      return { rows: [] };
    }

    return { rows: [] };
  }

  const fakeClient = {
    query: async (sql: string, params?: unknown[]) => runMockSql(sql, params),
    release: () => undefined,
  };
  const fakePool = {
    query: async (sql: string, params?: unknown[]) => runMockSql(sql, params),
    connect: async () => fakeClient,
  } as unknown as Pool;

  const repo = new PostgresTechEmpireRepository(fakePool);
  const service = new TechEmpireService(repo);
  const PLAYER_COUNT = 40;

  const host = await service.createRoom({
    schemaVersion: 1,
    mode: 'classroom',
    maxPlayers: PLAYER_COUNT,
    turnDurationSec: 60,
    maxTurns: 2,
    profile: { displayName: 'PG0', companyName: 'PGCo0' },
  });
  const roomId = host.state.room.roomId;
  const roomCode = host.state.room.roomCode;

  const sessions: TechEmpireV1.Session[] = [host];
  for (let i = 1; i < PLAYER_COUNT; i += 1) {
    recordedSql = [];
    const joined = await service.joinRoom(roomCode, {
      schemaVersion: 1,
      profile: { displayName: `PG${i}`, companyName: `PGCo${i}` },
    });
    sessions.push(joined.session);
    if (i === PLAYER_COUNT - 1) {
      assert.ok(recordedSql.length <= 8, `40th joinRoom used ${recordedSql.length} queries`);
      assert.equal(recordedSql.some((q) => q.includes('FROM cities')), false);
      assert.equal(recordedSql.some((q) => q.includes('room_snapshots')), false);
    }
  }

  // SET_READY in 40-player lobby: O(1) queries, 0 cities, 0 room_snapshots, 0 token DB lookup.
  recordedSql = [];
  const readyRes = await service.executeAction(sessions[1]!.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'SET_READY',
    payload: { ready: true },
  });
  assert.equal(readyRes.ack.success, true);
  assert.ok(recordedSql.length <= 8, `SET_READY used ${recordedSql.length} queries`);
  assert.equal(recordedSql.some((q) => q.includes('WHERE session_token_hash')), false);
  assert.equal(recordedSql.some((q) => q.includes('cities')), false);
  assert.equal(recordedSql.some((q) => q.includes('room_snapshots')), false);

  // START_GAME for 40 players: O(1) batched queries (1 UNNEST cities, 1 UNNEST room_snapshots).
  recordedSql = [];
  const startRes = await service.executeAction(host.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(startRes.ack.success, true);
  assert.ok(recordedSql.length <= 10, `START_GAME used ${recordedSql.length} queries`);
  assert.equal(recordedSql.filter((q) => q.startsWith('INSERT INTO cities')).length, 1);
  assert.equal(recordedSql.filter((q) => q.startsWith('INSERT INTO room_snapshots')).length, 1);

  // BUILD by 1 player: 1 single-row city UPDATE, 0 market_orders, 0 room_snapshots.
  recordedSql = [];
  const buildRes = await service.executeAction(host.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'mine', x: 1, y: 0 },
  });
  assert.equal(buildRes.ack.success, true);
  assert.ok(recordedSql.length <= 10, `BUILD used ${recordedSql.length} queries`);
  assert.equal(recordedSql.filter((q) => q.startsWith('UPDATE cities SET')).length, 1);
  assert.equal(recordedSql.some((q) => q.includes('market_orders')), false);
  assert.equal(recordedSql.some((q) => q.includes('room_snapshots')), false);

  // END_TURN for players 1..39: loads ONLY 1 city, writes 0 cities, 1 player UPDATE, lean rooms UPDATE.
  let nonResolveEndTurnCount = 0;
  for (let i = 0; i < PLAYER_COUNT - 1; i += 1) {
    recordedSql = [];
    const endRes = await service.executeAction(sessions[i]!.roomSessionToken, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't1',
      type: 'END_TURN',
      payload: {},
    });
    assert.equal(endRes.ack.success, true);
    if (i === 0) {
      nonResolveEndTurnCount = recordedSql.length;
      assert.ok(nonResolveEndTurnCount <= 9, `END_TURN (1..39) used ${nonResolveEndTurnCount} queries`);
      assert.equal(
        recordedSql.some((q) => q.includes('WHERE room_id = $1 AND owner_player_id = $2')),
        true,
      );
      assert.equal(recordedSql.some((q) => q.startsWith('UPDATE cities')), false);
      assert.equal(recordedSql.some((q) => q.includes('jsonb_set')), true);
      assert.equal(recordedSql.some((q) => q.includes('room_snapshots')), false);
    }
  }

  // END_TURN for player 40 (Turn Resolve): ensures all 40 cities loaded, then 1 batched UNNEST per table!
  recordedSql = [];
  const resolveRes = await service.executeAction(sessions[PLAYER_COUNT - 1]!.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'END_TURN',
    payload: {},
  });
  assert.equal(resolveRes.ack.success, true);
  const resolveEndTurnCount = recordedSql.length;
  assert.ok(resolveEndTurnCount <= 12, `END_TURN (#40 resolve) used ${resolveEndTurnCount} queries`);
  assert.equal(recordedSql.filter((q) => q.startsWith('UPDATE cities AS c SET')).length, 1);
  assert.equal(recordedSql.filter((q) => q.startsWith('UPDATE room_players AS rp SET')).length, 1);
  assert.equal(recordedSql.filter((q) => q.startsWith('INSERT INTO room_snapshots')).length, 1);

  // getRoomStateByToken (resume): loads ONLY 1 city row + 0 session DB queries.
  recordedSql = [];
  const state = await service.getRoomStateByToken(roomId, host.roomSessionToken);
  assert.ok('city' in state);
  assert.equal(state.turn.turnNumber, 2);
  assert.ok(recordedSql.length <= 3, `getRoomStateByToken used ${recordedSql.length} queries`);
  assert.equal(
    recordedSql.some((q) => q.includes('WHERE room_id = $1 AND owner_player_id = $2')),
    true,
  );

  t.diagnostic(
    `40-player Postgres SQL budget: END_TURN(1..39)=${nonResolveEndTurnCount} queries, END_TURN(#40 resolve)=${resolveEndTurnCount} queries, resume=${recordedSql.length} queries`,
  );
});
