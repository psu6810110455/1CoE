import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { TechEmpireV1 } from '@1coe/shared';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { signAuthToken } from '../src/common/middleware/auth.js';
import { MemoryTechEmpireRepository } from '../src/modules/tech-empire/tech-empire.repository.js';
import { createApiServer, type ApiServerRuntime } from '../src/server.js';

type TypedClientSocket = Socket<
  TechEmpireV1.ServerToClientEvents,
  TechEmpireV1.ClientToServerEvents
>;

interface TestServerHandle {
  runtime: ApiServerRuntime;
  baseUrl: string;
  close(): Promise<void>;
}

async function startTestServer(options?: {
  disconnectGraceMs?: number;
  repo?: MemoryTechEmpireRepository;
  now?: () => Date;
}): Promise<TestServerHandle> {
  const runtime = createApiServer({
    techEmpireRepository: options?.repo ?? new MemoryTechEmpireRepository(),
    disconnectGraceMs: options?.disconnectGraceMs ?? 200,
    now: options?.now,
  });

  await new Promise<void>((resolve) => {
    runtime.httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const { port } = runtime.httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    runtime,
    baseUrl,
    close: () => runtime.close(),
  };
}

function connectClient(baseUrl: string, auth: Record<string, unknown>): Promise<TypedClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = createSocketClient(baseUrl, {
      path: TechEmpireV1.socketPath,
      auth,
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000,
    }) as TypedClientSocket;

    const cleanup = () => {
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
    };
    const onConnect = () => {
      cleanup();
      resolve(socket);
    };
    const onError = (err: Error) => {
      cleanup();
      socket.close();
      reject(err);
    };

    socket.once('connect', onConnect);
    socket.once('connect_error', onError);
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

function waitForRoomState(
  socket: TypedClientSocket,
  timeoutMs = 5000,
): Promise<TechEmpireV1.State> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('room:state', handler);
      reject(new Error('Timed out waiting for room:state'));
    }, timeoutMs);
    timer.unref();

    const handler = (state: TechEmpireV1.State) => {
      clearTimeout(timer);
      socket.off('room:state', handler);
      resolve(state);
    };
    socket.on('room:state', handler);
  });
}

function waitForGameError(
  socket: TypedClientSocket,
  timeoutMs = 5000,
): Promise<TechEmpireV1.Failure> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('game:error', handler);
      reject(new Error('Timed out waiting for game:error'));
    }, timeoutMs);
    timer.unref();

    const handler = (failure: TechEmpireV1.Failure) => {
      clearTimeout(timer);
      socket.off('game:error', handler);
      resolve(failure);
    };
    socket.on('game:error', handler);
  });
}

function emitAction(
  socket: TypedClientSocket,
  action: TechEmpireV1.Action,
): Promise<TechEmpireV1.Ack> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for action ack')), 5000);
    timer.unref();
    socket.emit('game:action', action, (ack) => {
      clearTimeout(timer);
      resolve(TechEmpireV1.Ack.parse(ack));
    });
  });
}

async function createRoomHttp(
  baseUrl: string,
  overrides?: Partial<TechEmpireV1.CreateRoom>,
): Promise<TechEmpireV1.Session> {
  const res = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 30,
      maxTurns: 2,
      profile: {
        displayName: 'May',
        companyName: 'May Tech',
        specialization: 'hardware',
      },
      ...overrides,
    }),
  });
  assert.equal(res.status, 201);
  const json = (await res.json()) as { success: true; data: unknown };
  return TechEmpireV1.Session.parse(json.data);
}

async function joinRoomHttp(
  baseUrl: string,
  roomCode: string,
  displayName = 'Kai',
  companyName = 'Kai Cloud',
): Promise<TechEmpireV1.Session> {
  const res = await fetch(`${baseUrl}/api/rooms/${roomCode}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      profile: {
        displayName,
        companyName,
        specialization: 'cloud',
      },
    }),
  });
  assert.equal(res.status, 200);
  const json = (await res.json()) as { success: true; data: unknown };
  return TechEmpireV1.Session.parse(json.data);
}

test('Socket.IO handshake rejects missing, invalid, and account auth tokens; accepts valid roomSessionToken', async (t) => {
  const srv = await startTestServer();
  t.after(() => srv.close());

  const hostSession = await createRoomHttp(srv.baseUrl);
  const accountToken = signAuthToken({
    id: randomUUID(),
    studentId: '6810110571',
    displayName: 'Account User',
    cohort: 'CoE#68',
  });

  // 1) Missing auth
  await assert.rejects(() => connectClient(srv.baseUrl, {}));
  // 2) Wrong key name (authToken instead of roomSessionToken)
  await assert.rejects(() =>
    connectClient(srv.baseUrl, { authToken: hostSession.roomSessionToken }),
  );
  // 3) Account /api/auth token passed as roomSessionToken
  await assert.rejects(() => connectClient(srv.baseUrl, { roomSessionToken: accountToken }));
  // 4) Unknown roomSessionToken
  await assert.rejects(() => connectClient(srv.baseUrl, { roomSessionToken: 'te1_nonexistent' }));

  // 5) Valid roomSessionToken connects cleanly
  const socket = await connectClient(srv.baseUrl, {
    roomSessionToken: hostSession.roomSessionToken,
  });
  t.after(() => socket.close());
  assert.equal(socket.connected, true);
});

test('two-client realtime flow: REST join broadcast, lobby ready, non-host start block, private city BUILD, idempotency, and shared market', async (t) => {
  const srv = await startTestServer();
  t.after(() => srv.close());

  const hostSession = await createRoomHttp(srv.baseUrl);
  const roomId = hostSession.state.room.roomId;
  const hostId = hostSession.state.self.playerId;

  const hostSocket = await connectClient(srv.baseUrl, {
    roomSessionToken: hostSession.roomSessionToken,
  });
  t.after(() => hostSocket.close());

  // When Player 2 joins via REST, Host receives live LOBBY_UPDATED via Socket.IO.
  const hostJoinLobbyPromise = waitForEvent(
    hostSocket,
    (e) => e.type === 'LOBBY_UPDATED' && e.payload.players.length === 2,
  );
  const guestSession = await joinRoomHttp(srv.baseUrl, hostSession.state.room.roomCode);
  const guestId = guestSession.state.self.playerId;

  const lobbyAfterJoin = TechEmpireV1.Event.parse(await hostJoinLobbyPromise);
  assert.equal(lobbyAfterJoin.payload.players.length, 2);

  const guestSocket = await connectClient(srv.baseUrl, {
    roomSessionToken: guestSession.roomSessionToken,
  });
  t.after(() => guestSocket.close());

  // Guest sends SET_READY via game:action -> both receive LOBBY_UPDATED.
  const hostReadyEvtPromise = waitForEvent(
    hostSocket,
    (e) =>
      e.type === 'LOBBY_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.isReady),
  );
  const readyAck = await emitAction(guestSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'SET_READY',
    payload: { ready: true },
  });
  assert.equal(readyAck.success, true);
  await hostReadyEvtPromise;

  // Non-host START_GAME must be rejected with NOT_HOST.
  const nonHostStartAck = await emitAction(guestSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(nonHostStartAck.success, false);
  if (!nonHostStartAck.success) {
    assert.equal(nonHostStartAck.error.code, 'NOT_HOST');
  }

  // Host starts game -> both receive individualized STATE_UPDATED with ONLY their own private city.
  const hostStartEvtPromise = waitForEvent(hostSocket, (e) => e.type === 'STATE_UPDATED');
  const guestStartEvtPromise = waitForEvent(guestSocket, (e) => e.type === 'STATE_UPDATED');
  const startAck = await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(startAck.success, true);

  const [hostStartEvt, guestStartEvt] = await Promise.all([
    hostStartEvtPromise,
    guestStartEvtPromise,
  ]);
  assert.equal(hostStartEvt.type, 'STATE_UPDATED');
  assert.equal(guestStartEvt.type, 'STATE_UPDATED');
  assert.equal(hostStartEvt.payload.city.company.ownerPlayerId, hostId);
  assert.equal(guestStartEvt.payload.city.company.ownerPlayerId, guestId);
  assert.notEqual(
    hostStartEvt.payload.city.company.companyId,
    guestStartEvt.payload.city.company.companyId,
  );
  // Starter NPC roles align with frontend spriteManifest.ts.
  const roles = hostStartEvt.payload.city.employees.map((e) => e.role);
  assert.deepEqual(roles, ['software_engineer', 'factory_technician', 'hardware_researcher']);

  // Track any events Guest receives while Host performs private BUILD.
  const guestEventsDuringHostBuild: TechEmpireV1.Event[] = [];
  const collectGuestEvt = (evt: TechEmpireV1.Event) => guestEventsDuringHostBuild.push(evt);
  guestSocket.on('game:event', collectGuestEvt);

  const buildActionId = randomUUID();
  const hostBuildEvtPromise = waitForEvent(
    hostSocket,
    (e) => e.type === 'STATE_UPDATED' && e.payload.city.buildings.length === 2,
  );
  const buildAck = await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: buildActionId,
    roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'mine', x: 1, y: 0 },
  });
  assert.equal(buildAck.success, true);
  const hostBuildEvt = await hostBuildEvtPromise;
  assert.equal(hostBuildEvt.type, 'STATE_UPDATED');
  const moneyAfterBuild = hostBuildEvt.payload.city.company.resources.money;

  // Retry exact same actionId -> identical Ack.sequence, no second deduction.
  const retryAck = await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: buildActionId,
    roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'mine', x: 1, y: 0 },
  });
  assert.equal(retryAck.success, true);
  if (buildAck.success && retryAck.success) {
    assert.equal(retryAck.sequence, buildAck.sequence);
  }

  // Same actionId with different payload -> DUPLICATE_ACTION.
  const dupAck = await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: buildActionId,
    roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'office', x: 2, y: 0 },
  });
  assert.equal(dupAck.success, false);
  if (!dupAck.success) {
    assert.equal(dupAck.error.code, 'DUPLICATE_ACTION');
  }

  guestSocket.off('game:event', collectGuestEvt);
  assert.equal(guestEventsDuringHostBuild.length, 0);

  // Market trade over Socket.IO: Host sells 4 rawMaterials @ 5, Guest buys 4 rawMaterials @ 5.
  const guestSeesOpenOrder = waitForEvent(
    guestSocket,
    (e) => e.type === 'STATE_UPDATED' && e.payload.market.openOrders.length === 1,
  );
  const sellAck = await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'sell', quantity: 4, unitPrice: 5 },
  });
  assert.equal(sellAck.success, true);
  await guestSeesOpenOrder;

  const hostFilledPromise = waitForEvent(
    hostSocket,
    (e) => e.type === 'STATE_UPDATED' && e.payload.market.openOrders.length === 0,
  );
  const guestFilledPromise = waitForEvent(
    guestSocket,
    (e) => e.type === 'STATE_UPDATED' && e.payload.market.openOrders.length === 0,
  );
  const buyAck = await emitAction(guestSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'buy', quantity: 4, unitPrice: 5 },
  });
  assert.equal(buyAck.success, true);

  const [hostFilledEvt, guestFilledEvt] = await Promise.all([
    hostFilledPromise,
    guestFilledPromise,
  ]);
  assert.equal(hostFilledEvt.type, 'STATE_UPDATED');
  assert.equal(guestFilledEvt.type, 'STATE_UPDATED');
  assert.deepEqual(hostFilledEvt.payload.market, guestFilledEvt.payload.market);
  assert.equal(hostFilledEvt.payload.city.company.resources.money, moneyAfterBuild + 20);
  assert.equal(
    guestFilledEvt.payload.city.company.resources.rawMaterials,
    guestStartEvt.payload.city.company.resources.rawMaterials + 4,
  );
  // Private cities remain isolated after shared market broadcast.
  assert.equal(hostFilledEvt.payload.city.company.ownerPlayerId, hostId);
  assert.equal(guestFilledEvt.payload.city.company.ownerPlayerId, guestId);
});

test('disconnect status, reconnect room:resume -> room:state, game:error, and MATCH_FINISHED', async (t) => {
  const srv = await startTestServer({ disconnectGraceMs: 120 });
  t.after(() => srv.close());

  const hostSession = await createRoomHttp(srv.baseUrl, { maxTurns: 2 });
  const roomId = hostSession.state.room.roomId;
  const guestSession = await joinRoomHttp(srv.baseUrl, hostSession.state.room.roomCode);
  const guestId = guestSession.state.self.playerId;

  const hostSocket = await connectClient(srv.baseUrl, {
    roomSessionToken: hostSession.roomSessionToken,
  });
  const guestSocket = await connectClient(srv.baseUrl, {
    roomSessionToken: guestSession.roomSessionToken,
  });
  t.after(() => hostSocket.close());
  t.after(() => guestSocket.close());

  const bothStarted = Promise.all([
    waitForEvent(hostSocket, (e) => e.type === 'STATE_UPDATED'),
    waitForEvent(guestSocket, (e) => e.type === 'STATE_UPDATED'),
  ]);
  await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  const [, guestStartEvt] = await bothStarted;
  const guestLastSeqBeforeDrop = guestStartEvt.sequence;

  // Guest disconnects -> Host sees reconnecting, then offline after grace period.
  const hostSeesReconnecting = waitForEvent(
    hostSocket,
    (e) =>
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some(
        (p) => p.playerId === guestId && p.connectionStatus === 'reconnecting',
      ),
  );
  const hostSeesOffline = waitForEvent(
    hostSocket,
    (e) =>
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'offline'),
  );
  guestSocket.close();

  await hostSeesReconnecting;
  await hostSeesOffline;

  // Host plays and ends Turn 1 while Guest is offline.
  await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'office', x: 1, y: 0 },
  });
  await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'END_TURN',
    payload: {},
  });

  // Guest reconnects with same roomSessionToken -> Host sees online again.
  const hostSeesOnline = waitForEvent(
    hostSocket,
    (e) =>
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'online'),
  );
  const guestReconnected = await connectClient(srv.baseUrl, {
    roomSessionToken: guestSession.roomSessionToken,
  });
  t.after(() => guestReconnected.close());
  await hostSeesOnline;

  // Guest calls room:resume -> receives full latest room:state.
  const resumedStatePromise = waitForRoomState(guestReconnected);
  guestReconnected.emit('room:resume', {
    schemaVersion: 1,
    roomId,
    lastSequence: guestLastSeqBeforeDrop,
  });
  const resumedState = TechEmpireV1.Snapshot.parse(await resumedStatePromise);
  assert.equal(resumedState.self.playerId, guestId);
  assert.equal(resumedState.city.company.ownerPlayerId, guestId);
  assert.ok(resumedState.lastSequence > guestLastSeqBeforeDrop);

  // Invalid room:resume (wrong schemaVersion) emits game:error with VERSION_MISMATCH.
  const errorPromise = waitForGameError(guestReconnected);
  guestReconnected.emit('room:resume', {
    schemaVersion: 2 as unknown as 1,
    roomId,
    lastSequence: resumedState.lastSequence,
  });
  const failure = TechEmpireV1.Failure.parse(await errorPromise);
  assert.equal(failure.code, 'VERSION_MISMATCH');

  // Guest ends Turn 1 -> Turn 2 begins for both players.
  const turn2Promises = Promise.all([
    waitForEvent(hostSocket, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2'),
    waitForEvent(guestReconnected, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2'),
  ]);
  await emitAction(guestReconnected, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'END_TURN',
    payload: {},
  });
  await turn2Promises;

  // Both end Turn 2 (maxTurns = 2) -> both receive MATCH_FINISHED with matching leaderboard & awards.
  const finishPromises = Promise.all([
    waitForEvent(hostSocket, (e) => e.type === 'MATCH_FINISHED'),
    waitForEvent(guestReconnected, (e) => e.type === 'MATCH_FINISHED'),
  ]);
  await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't2',
    type: 'END_TURN',
    payload: {},
  });
  await emitAction(guestReconnected, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't2',
    type: 'END_TURN',
    payload: {},
  });
  const [hostFinish, guestFinish] = await finishPromises;
  TechEmpireV1.Event.parse(hostFinish);
  TechEmpireV1.Event.parse(guestFinish);
  assert.equal(hostFinish.type, 'MATCH_FINISHED');
  assert.equal(guestFinish.type, 'MATCH_FINISHED');
  assert.deepEqual(hostFinish.payload.leaderboard, guestFinish.payload.leaderboard);
  assert.deepEqual(hostFinish.payload.awards, guestFinish.payload.awards);
  assert.ok(hostFinish.payload.awards.length >= 1);
});

test('turn deadline timer automatically resolves turn and broadcasts Turn 2 to connected players', async (t) => {
  const srv = await startTestServer();
  t.after(() => srv.close());

  const hostSession = await createRoomHttp(srv.baseUrl, {
    turnDurationSec: 1,
    maxTurns: 2,
  });
  const roomId = hostSession.state.room.roomId;
  const guestSession = await joinRoomHttp(srv.baseUrl, hostSession.state.room.roomCode);

  const hostSocket = await connectClient(srv.baseUrl, {
    roomSessionToken: hostSession.roomSessionToken,
  });
  const guestSocket = await connectClient(srv.baseUrl, {
    roomSessionToken: guestSession.roomSessionToken,
  });
  t.after(() => hostSocket.close());
  t.after(() => guestSocket.close());

  const turn2Promises = Promise.all([
    waitForEvent(hostSocket, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
    waitForEvent(guestSocket, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
  ]);

  const startAck = await emitAction(hostSocket, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(startAck.success, true);

  // Neither player calls END_TURN; server turn timer resolves Turn 1 -> Turn 2 automatically.
  const [hostTurn2, guestTurn2] = await turn2Promises;
  assert.equal(hostTurn2.type, 'STATE_UPDATED');
  assert.equal(guestTurn2.type, 'STATE_UPDATED');
  assert.equal(hostTurn2.payload.turn.turnNumber, 2);
  assert.equal(guestTurn2.payload.turn.turnNumber, 2);
});

test('server restart recovers durable turn timer from persisted turnEndsAt and resolves Turn 1 -> Turn 2', async (t) => {
  const durableRepo = new MemoryTechEmpireRepository();

  // 1) Boot Server 1 and start a timed multiplayer match.
  const srv1 = await startTestServer({ repo: durableRepo });
  const hostSession = await createRoomHttp(srv1.baseUrl, {
    turnDurationSec: 1,
    maxTurns: 2,
  });
  const roomId = hostSession.state.room.roomId;
  const guestSession = await joinRoomHttp(srv1.baseUrl, hostSession.state.room.roomCode);

  const hostSock1 = await connectClient(srv1.baseUrl, {
    roomSessionToken: hostSession.roomSessionToken,
  });
  const guestSock1 = await connectClient(srv1.baseUrl, {
    roomSessionToken: guestSession.roomSessionToken,
  });

  const started1 = Promise.all([
    waitForEvent(hostSock1, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't1'),
    waitForEvent(guestSock1, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't1'),
  ]);
  const startAck = await emitAction(hostSock1, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(startAck.success, true);
  await started1;

  // 2) Simulate server crash/restart: disconnect clients and shut down Server 1 (wiping all in-memory timers).
  hostSock1.close();
  guestSock1.close();
  await srv1.close();

  // 3) Boot fresh Server 2 connected to the SAME durable repository; recoverTurnTimers re-arms Turn 1 automatically.
  const srv2 = await startTestServer({ repo: durableRepo });
  t.after(() => srv2.close());

  const hostSock2 = await connectClient(srv2.baseUrl, {
    roomSessionToken: hostSession.roomSessionToken,
  });
  const guestSock2 = await connectClient(srv2.baseUrl, {
    roomSessionToken: guestSession.roomSessionToken,
  });
  t.after(() => hostSock2.close());
  t.after(() => guestSock2.close());

  const turn2Promises = Promise.all([
    waitForEvent(hostSock2, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
    waitForEvent(guestSock2, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
  ]);

  const [hostTurn2, guestTurn2] = await turn2Promises;
  assert.equal(hostTurn2.type, 'STATE_UPDATED');
  assert.equal(guestTurn2.type, 'STATE_UPDATED');
  assert.equal(hostTurn2.payload.turn.turnNumber, 2);
  assert.equal(guestTurn2.payload.turn.turnNumber, 2);
});

test('server restart resolves overdue turn whose deadline already passed while offline', async (t) => {
  const durableRepo = new MemoryTechEmpireRepository();
  let nowMs = Date.parse('2026-12-30T12:00:00.000Z');
  const clock = () => new Date(nowMs);

  const srv1 = await startTestServer({ repo: durableRepo, now: clock });
  const hostSession = await createRoomHttp(srv1.baseUrl, {
    turnDurationSec: 5,
    maxTurns: 2,
  });
  const roomId = hostSession.state.room.roomId;
  const guestSession = await joinRoomHttp(srv1.baseUrl, hostSession.state.room.roomCode);

  const hostSock1 = await connectClient(srv1.baseUrl, {
    roomSessionToken: hostSession.roomSessionToken,
  });
  await emitAction(hostSock1, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  hostSock1.close();
  await srv1.close();

  // Simulate 10s outage (past 5s turn deadline) before Server 2 boots.
  nowMs += 10_000;
  const srv2 = await startTestServer({ repo: durableRepo, now: clock });
  t.after(() => srv2.close());

  const recoveredCount = await srv2.runtime.realtime.recoverTurnTimers();
  assert.equal(recoveredCount, 1);

  // Wait briefly for the immediate overdue timer (25ms) to settle Turn 1 -> Turn 2.
  await new Promise((resolve) => setTimeout(resolve, 100));

  const guestSock2 = await connectClient(srv2.baseUrl, {
    roomSessionToken: guestSession.roomSessionToken,
  });
  t.after(() => guestSock2.close());

  const resumedPromise = waitForRoomState(guestSock2);
  guestSock2.emit('room:resume', {
    schemaVersion: 1,
    roomId,
    lastSequence: 1,
  });
  const resumed = TechEmpireV1.Snapshot.parse(await resumedPromise);
  assert.equal(resumed.turn.turnNumber, 2);
  assert.equal(resumed.turn.turnId, 't2');
});
