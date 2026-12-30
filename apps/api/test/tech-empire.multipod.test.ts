import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { TechEmpireV1 } from '@1coe/shared';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Server } from 'socket.io';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import type {
  ClusterControlMessage,
  TechEmpireClusterCoordinator,
} from '../src/modules/tech-empire/tech-empire.cluster.js';
import { MemoryTechEmpireRepository } from '../src/modules/tech-empire/tech-empire.repository.js';
import { createApiServer, type ApiServerRuntime } from '../src/server.js';

type TypedClientSocket = Socket<
  TechEmpireV1.ServerToClientEvents,
  TechEmpireV1.ClientToServerEvents
>;

type RedisPubSubListener = (message: Buffer | string, channel: Buffer | string) => void;

/**
 * In-memory Redis v4-compatible Pub/Sub + Lock broker that drives the REAL
 * `@socket.io/redis-adapter` across multiple `createApiServer` instances in unit tests
 * without requiring an external Redis daemon.
 */
class InMemoryRedisBroker {
  private readonly channelSubs = new Map<
    string,
    Set<{ listener: RedisPubSubListener; returnBuffers: boolean }>
  >();
  private readonly patternSubs = new Map<
    string,
    Set<{ listener: RedisPubSubListener; returnBuffers: boolean }>
  >();
  private readonly locks = new Map<string, { owner: string; expiresAt: number }>();

  private matchPattern(pattern: string, channel: string): boolean {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`).test(channel);
  }

  private deliver(channel: string, rawPayload: Buffer | string): void {
    const buf = Buffer.isBuffer(rawPayload) ? rawPayload : Buffer.from(rawPayload);
    const str = Buffer.isBuffer(rawPayload) ? rawPayload.toString('utf8') : rawPayload;
    const chBuf = Buffer.from(channel);

    // Deliver asynchronously to mirror real Redis TCP Pub/Sub hops.
    queueMicrotask(() => {
      const exact = this.channelSubs.get(channel);
      if (exact) {
        for (const sub of [...exact]) {
          sub.listener(sub.returnBuffers ? buf : str, sub.returnBuffers ? chBuf : channel);
        }
      }
      for (const [pattern, subs] of this.patternSubs.entries()) {
        if (!this.matchPattern(pattern, channel)) continue;
        for (const sub of [...subs]) {
          sub.listener(sub.returnBuffers ? buf : str, sub.returnBuffers ? chBuf : channel);
        }
      }
    });
  }

  createRedisAdapterClient() {
    const emitter = new EventEmitter();
    const ownedChannelSubs: Array<{
      channel: string;
      entry: { listener: RedisPubSubListener; returnBuffers: boolean };
    }> = [];
    const ownedPatternSubs: Array<{
      pattern: string;
      entry: { listener: RedisPubSubListener; returnBuffers: boolean };
    }> = [];

    return Object.assign(emitter, {
      // Presence of sSubscribe / pSubscribe signals node-redis v4+ API to @socket.io/redis-adapter.
      sSubscribe: async () => undefined,
      pSubscribe: async (
        patterns: string | string[],
        listener: RedisPubSubListener,
        returnBuffers = false,
      ) => {
        const list = Array.isArray(patterns) ? patterns : [patterns];
        for (const pattern of list) {
          let set = this.patternSubs.get(pattern);
          if (!set) {
            set = new Set();
            this.patternSubs.set(pattern, set);
          }
          const entry = { listener, returnBuffers };
          set.add(entry);
          ownedPatternSubs.push({ pattern, entry });
        }
      },
      pUnsubscribe: async (patterns: string | string[], listener?: RedisPubSubListener) => {
        const list = Array.isArray(patterns) ? patterns : [patterns];
        for (const pattern of list) {
          const set = this.patternSubs.get(pattern);
          if (!set) continue;
          for (const entry of [...set]) {
            if (!listener || entry.listener === listener) {
              set.delete(entry);
            }
          }
          if (set.size === 0) this.patternSubs.delete(pattern);
        }
      },
      subscribe: async (
        channels: string | string[],
        listener: RedisPubSubListener,
        returnBuffers = false,
      ) => {
        const list = Array.isArray(channels) ? channels : [channels];
        for (const channel of list) {
          let set = this.channelSubs.get(channel);
          if (!set) {
            set = new Set();
            this.channelSubs.set(channel, set);
          }
          const entry = { listener, returnBuffers };
          set.add(entry);
          ownedChannelSubs.push({ channel, entry });
        }
      },
      unsubscribe: async (channels: string | string[], listener?: RedisPubSubListener) => {
        const list = Array.isArray(channels) ? channels : [channels];
        for (const channel of list) {
          const set = this.channelSubs.get(channel);
          if (!set) continue;
          for (const entry of [...set]) {
            if (!listener || entry.listener === listener) {
              set.delete(entry);
            }
          }
          if (set.size === 0) this.channelSubs.delete(channel);
        }
      },
      publish: async (channel: string, message: Buffer | string) => {
        this.deliver(channel, message);
        return 1;
      },
      sendCommand: async (args: string[]) => {
        if (args[0] === 'PUBSUB' && args[1] === 'NUMSUB' && args[2]) {
          const count = this.channelSubs.get(args[2])?.size ?? 0;
          return [args[2], String(count)];
        }
        return [];
      },
      cleanup: () => {
        for (const { channel, entry } of ownedChannelSubs) {
          this.channelSubs.get(channel)?.delete(entry);
        }
        for (const { pattern, entry } of ownedPatternSubs) {
          this.patternSubs.get(pattern)?.delete(entry);
        }
      },
    });
  }

  acquireLock(key: string, owner: string, ttlMs: number): boolean {
    const nowMs = Date.now();
    const existing = this.locks.get(key);
    if (existing && existing.expiresAt > nowMs) {
      return false;
    }
    this.locks.set(key, { owner, expiresAt: nowMs + ttlMs });
    return true;
  }

  releaseLock(key: string, owner: string): void {
    const existing = this.locks.get(key);
    if (existing && existing.owner === owner) {
      this.locks.delete(key);
    }
  }

  createCoordinator(podId: string, keyPrefix = 'te1_test'): TechEmpireClusterCoordinator {
    const pubClient = this.createRedisAdapterClient();
    const subClient = this.createRedisAdapterClient();
    const controlChannel = `${keyPrefix}:ctrl`;
    const handlers = new Set<(message: ClusterControlMessage) => void>();
    let ready = false;
    let closed = false;

    const onControlMsg: RedisPubSubListener = (raw) => {
      const parsed = JSON.parse(raw.toString()) as ClusterControlMessage;
      for (const h of handlers) h(parsed);
    };

    return {
      mode: 'custom',
      podId,
      isReady: () => ready && !closed,
      async connectAndAttach(io: Server): Promise<void> {
        io.adapter(createAdapter(pubClient, subClient, { key: `${keyPrefix}:sio` }));
        await subClient.subscribe(controlChannel, onControlMsg, false);
        ready = true;
      },
      async publishControl(message: ClusterControlMessage): Promise<void> {
        if (!ready || closed) return;
        await pubClient.publish(controlChannel, JSON.stringify(message));
      },
      onControl(handler: (message: ClusterControlMessage) => void): () => void {
        handlers.add(handler);
        return () => handlers.delete(handler);
      },
      async acquireTurnLock(roomId: string, turnId: string, ttlMs: number): Promise<boolean> {
        return this.acquireLock(`${keyPrefix}:turnlock:${roomId}:${turnId}`, podId, ttlMs);
      },
      async releaseTurnLock(roomId: string, turnId: string): Promise<void> {
        this.releaseLock(`${keyPrefix}:turnlock:${roomId}:${turnId}`, podId);
      },
      async close(): Promise<void> {
        closed = true;
        ready = false;
        handlers.clear();
        await subClient.unsubscribe(controlChannel, onControlMsg);
        subClient.cleanup();
        pubClient.cleanup();
      },
    };
  }
}

interface PodHandle {
  runtime: ApiServerRuntime;
  baseUrl: string;
  close(): Promise<void>;
}

async function startPod(options: {
  repo: MemoryTechEmpireRepository;
  cluster?: TechEmpireClusterCoordinator;
  disconnectGraceMs?: number;
  turnSweepIntervalMs?: number;
}): Promise<PodHandle> {
  const runtime = createApiServer({
    techEmpireRepository: options.repo,
    cluster: options.cluster,
    disconnectGraceMs: options.disconnectGraceMs ?? 180,
    turnSweepIntervalMs: options.turnSweepIntervalMs ?? 250,
  });
  await runtime.ready;
  await new Promise<void>((resolve) => {
    runtime.httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const { port } = runtime.httpServer.address() as AddressInfo;
  return {
    runtime,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => runtime.close(),
  };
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

test('multi-pod realtime via @socket.io/redis-adapter: cross-pod join, gameplay, city privacy, market, and MATCH_FINISHED', async (t) => {
  const sharedRepo = new MemoryTechEmpireRepository();
  const broker = new InMemoryRedisBroker();

  const podA = await startPod({ repo: sharedRepo, cluster: broker.createCoordinator('pod-a') });
  const podB = await startPod({ repo: sharedRepo, cluster: broker.createCoordinator('pod-b') });
  t.after(async () => {
    await podA.close();
    await podB.close();
  });

  // /api/health reports connected redisStatus when cluster coordinator is ready.
  const healthRes = await fetch(`${podA.baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as {
    data: { status: string; hybridCloud: { redisStatus: string } };
  };
  assert.equal(healthJson.data.status, 'ok');
  assert.equal(healthJson.data.hybridCloud.redisStatus, 'connected');

  // Host creates room on Pod A and connects Socket.IO to Pod A.
  const createRes = await fetch(`${podA.baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 30,
      maxTurns: 2,
      profile: { displayName: 'HostA', companyName: 'PodA Corp' },
    }),
  });
  assert.equal(createRes.status, 201);
  const hostSession = TechEmpireV1.Session.parse(
    ((await createRes.json()) as { data: unknown }).data,
  );
  const roomId = hostSession.state.room.roomId;
  const roomCode = hostSession.state.room.roomCode;
  const hostId = hostSession.state.self.playerId;

  const hostSock = await connectClient(podA.baseUrl, hostSession.roomSessionToken);
  t.after(() => hostSock.close());

  // Guest joins via Pod B REST -> Host on Pod A receives live LOBBY_UPDATED across pods!
  const hostSeesJoin = waitForEvent(
    hostSock,
    (e) => e.type === 'LOBBY_UPDATED' && e.payload.players.length === 2,
  );
  const joinRes = await fetch(`${podB.baseUrl}/api/rooms/${roomCode}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      profile: { displayName: 'GuestB', companyName: 'PodB Corp' },
    }),
  });
  assert.equal(joinRes.status, 200);
  const guestSession = TechEmpireV1.Session.parse(
    ((await joinRes.json()) as { data: unknown }).data,
  );
  const guestId = guestSession.state.self.playerId;
  await hostSeesJoin;

  const guestSock = await connectClient(podB.baseUrl, guestSession.roomSessionToken);
  t.after(() => guestSock.close());

  // Guest marks ready on Pod B -> Host on Pod A sees isReady=true.
  const hostSeesReady = waitForEvent(
    hostSock,
    (e) =>
      e.type === 'LOBBY_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.isReady),
  );
  const readyAck = await emitAction(guestSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'SET_READY',
    payload: { ready: true },
  });
  assert.equal(readyAck.success, true);
  await hostSeesReady;

  // Host starts game on Pod A -> both Pod A and Pod B clients receive strictly private cities.
  const bothStarted = Promise.all([
    waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't1'),
    waitForEvent(guestSock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't1'),
  ]);
  const startAck = await emitAction(hostSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(startAck.success, true);
  const [hostStart, guestStart] = await bothStarted;
  assert.equal(hostStart.type, 'STATE_UPDATED');
  assert.equal(guestStart.type, 'STATE_UPDATED');
  assert.equal(hostStart.payload.city.company.ownerPlayerId, hostId);
  assert.equal(guestStart.payload.city.company.ownerPlayerId, guestId);

  // Private BUILD on Pod A must NOT leak any event to Guest on Pod B.
  const leakedToGuest: TechEmpireV1.Event[] = [];
  const collectGuest = (e: TechEmpireV1.Event) => leakedToGuest.push(e);
  guestSock.on('game:event', collectGuest);

  const hostBuildDone = waitForEvent(
    hostSock,
    (e) => e.type === 'STATE_UPDATED' && e.payload.city.buildings.length === 2,
  );
  const buildAck = await emitAction(hostSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'mine', x: 1, y: 0 },
  });
  assert.equal(buildAck.success, true);
  await hostBuildDone;
  await new Promise((r) => setTimeout(r, 40));
  guestSock.off('game:event', collectGuest);
  assert.equal(leakedToGuest.length, 0);

  // Shared Market across pods: Host sells on Pod A, Guest buys on Pod B.
  const guestSeesOrder = waitForEvent(
    guestSock,
    (e) => e.type === 'STATE_UPDATED' && e.payload.market.openOrders.length === 1,
  );
  await emitAction(hostSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'sell', quantity: 3, unitPrice: 5 },
  });
  await guestSeesOrder;

  const bothFilled = Promise.all([
    waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED' && e.payload.market.openOrders.length === 0),
    waitForEvent(guestSock, (e) => e.type === 'STATE_UPDATED' && e.payload.market.openOrders.length === 0),
  ]);
  await emitAction(guestSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'buy', quantity: 3, unitPrice: 5 },
  });
  await bothFilled;

  // Finish both turns across Pod A & Pod B -> both receive identical MATCH_FINISHED leaderboard & awards.
  const bothFinished = Promise.all([
    waitForEvent(hostSock, (e) => e.type === 'MATCH_FINISHED'),
    waitForEvent(guestSock, (e) => e.type === 'MATCH_FINISHED'),
  ]);
  for (const turnId of ['t1', 't2']) {
    await emitAction(hostSock, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId,
      type: 'END_TURN',
      payload: {},
    });
    await emitAction(guestSock, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId,
      type: 'END_TURN',
      payload: {},
    });
  }
  const [hostFinish, guestFinish] = await bothFinished;
  assert.equal(hostFinish.type, 'MATCH_FINISHED');
  assert.equal(guestFinish.type, 'MATCH_FINISHED');
  assert.deepEqual(hostFinish.payload.leaderboard, guestFinish.payload.leaderboard);
  assert.deepEqual(hostFinish.payload.awards, guestFinish.payload.awards);
  assert.equal(hostFinish.payload.city.company.ownerPlayerId, hostId);
  assert.equal(guestFinish.payload.city.company.ownerPlayerId, guestId);
});

test('multi-pod presence & reconnect: disconnecting from Pod B and reconnecting to Pod A cancels Pod B offline grace timer', async (t) => {
  const sharedRepo = new MemoryTechEmpireRepository();
  const broker = new InMemoryRedisBroker();

  const podA = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-a'),
    disconnectGraceMs: 180,
  });
  const podB = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-b'),
    disconnectGraceMs: 180,
  });
  t.after(async () => {
    await podA.close();
    await podB.close();
  });

  const createRes = await fetch(`${podA.baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 30,
      maxTurns: 2,
      profile: { displayName: 'HostA', companyName: 'PodA Corp' },
    }),
  });
  const hostSession = TechEmpireV1.Session.parse(
    ((await createRes.json()) as { data: unknown }).data,
  );
  const roomId = hostSession.state.room.roomId;

  const joinRes = await fetch(`${podB.baseUrl}/api/rooms/${hostSession.state.room.roomCode}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      profile: { displayName: 'GuestB', companyName: 'PodB Corp' },
    }),
  });
  const guestSession = TechEmpireV1.Session.parse(
    ((await joinRes.json()) as { data: unknown }).data,
  );
  const guestId = guestSession.state.self.playerId;

  const hostSock = await connectClient(podA.baseUrl, hostSession.roomSessionToken);
  const guestSockOnB = await connectClient(podB.baseUrl, guestSession.roomSessionToken);
  t.after(() => hostSock.close());

  const started = Promise.all([
    waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED'),
    waitForEvent(guestSockOnB, (e) => e.type === 'STATE_UPDATED'),
  ]);
  await emitAction(hostSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  const [, guestStart] = await started;

  // Guest drops from Pod B -> Host sees reconnecting.
  const hostSeesReconnecting = waitForEvent(
    hostSock,
    (e) =>
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'reconnecting'),
  );
  guestSockOnB.close();
  await hostSeesReconnecting;

  // Track if Pod B erroneously flips Guest to offline after Guest reconnects on Pod A!
  let wrongOfflineObserved = false;
  const watchOffline = (e: TechEmpireV1.Event) => {
    if (
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'offline')
    ) {
      wrongOfflineObserved = true;
    }
  };
  hostSock.on('game:event', watchOffline);

  // Guest reconnects to Pod A well before Pod B's 180ms grace timer expires, and calls room:resume.
  const hostSeesOnline = waitForEvent(
    hostSock,
    (e) =>
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'online'),
  );
  const guestSockOnA = await connectClient(podA.baseUrl, guestSession.roomSessionToken);
  t.after(() => guestSockOnA.close());
  await hostSeesOnline;

  const resumedPromise = waitForRoomState(guestSockOnA);
  guestSockOnA.emit('room:resume', {
    schemaVersion: 1,
    roomId,
    lastSequence: guestStart.sequence,
  });
  const resumed = TechEmpireV1.Snapshot.parse(await resumedPromise);
  assert.equal(resumed.self.playerId, guestId);
  assert.equal(resumed.city.company.ownerPlayerId, guestId);

  // Wait past Pod B's 180ms grace window -> Guest MUST remain online!
  await new Promise((r) => setTimeout(r, 320));
  hostSock.off('game:event', watchOffline);
  assert.equal(wrongOfflineObserved, false);

  const stateAfterGrace = await podA.runtime.techEmpireService.getRoomStateByToken(
    roomId,
    hostSession.roomSessionToken,
  );
  const guestEntry = stateAfterGrace.players.find((p) => p.playerId === guestId);
  assert.equal(guestEntry?.connectionStatus, 'online');

  // Now Guest truly disconnects from Pod A -> transitions to offline after grace window.
  const hostSeesTrueOffline = waitForEvent(
    hostSock,
    (e) =>
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'offline'),
  );
  guestSockOnA.close();
  await hostSeesTrueOffline;
});

test('multi-pod turn timer: 3 racing pods resolve Turn 1 exactly once, and Pod B fails over if Pod A crashes mid-turn', async (t) => {
  const sharedRepo = new MemoryTechEmpireRepository();
  const broker = new InMemoryRedisBroker();

  const podA = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-a'),
    turnSweepIntervalMs: 120,
  });
  const podB = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-b'),
    turnSweepIntervalMs: 120,
  });
  const podC = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-c'),
    turnSweepIntervalMs: 120,
  });
  let podAClosed = false;
  t.after(async () => {
    if (!podAClosed) await podA.close();
    await podB.close();
    await podC.close();
  });

  const createRes = await fetch(`${podA.baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 1,
      maxTurns: 3,
      profile: { displayName: 'HostA', companyName: 'PodA Corp' },
    }),
  });
  const hostSession = TechEmpireV1.Session.parse(
    ((await createRes.json()) as { data: unknown }).data,
  );
  const roomId = hostSession.state.room.roomId;

  const joinRes = await fetch(`${podB.baseUrl}/api/rooms/${hostSession.state.room.roomCode}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      profile: { displayName: 'GuestB', companyName: 'PodB Corp' },
    }),
  });
  const guestSession = TechEmpireV1.Session.parse(
    ((await joinRes.json()) as { data: unknown }).data,
  );

  const hostSock = await connectClient(podA.baseUrl, hostSession.roomSessionToken);
  const guestSock = await connectClient(podB.baseUrl, guestSession.roomSessionToken);
  t.after(() => hostSock.close());
  t.after(() => guestSock.close());

  const turn2SeenOnGuest: TechEmpireV1.Event[] = [];
  guestSock.on('game:event', (e) => {
    if (e.type === 'STATE_UPDATED' && e.turnId === 't2') {
      turn2SeenOnGuest.push(e);
    }
  });

  const turn2Both = Promise.all([
    waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
    waitForEvent(guestSock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
  ]);
  await emitAction(hostSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });

  // All 3 pods (A, B, C) armed Turn 1 timer via turn:sync -> must resolve ONCE to Turn 2 (no double-advance).
  const [hostT2, guestT2] = await turn2Both;
  assert.equal(hostT2.type, 'STATE_UPDATED');
  assert.equal(guestT2.type, 'STATE_UPDATED');
  assert.equal(hostT2.payload.turn.turnNumber, 2);
  assert.equal(guestT2.payload.turn.turnNumber, 2);
  assert.equal(turn2SeenOnGuest.length, 1);

  // Now simulate Pod A crashing mid-Turn 2 -> Pod B/C must automatically resolve Turn 2 -> Turn 3!
  const guestT3Promise = waitForEvent(
    guestSock,
    (e) => e.type === 'STATE_UPDATED' && e.turnId === 't3',
    4000,
  );
  hostSock.close();
  podAClosed = true;
  await podA.close();

  const guestT3 = await guestT3Promise;
  assert.equal(guestT3.type, 'STATE_UPDATED');
  assert.equal(guestT3.payload.turn.turnNumber, 3);
});

test('single-pod fallback without REDIS_URL keeps memory mode and reports redisStatus not_applicable', async (t) => {
  const pod = await startPod({ repo: new MemoryTechEmpireRepository() });
  t.after(() => pod.close());

  assert.equal(pod.runtime.realtime.clusterMode, 'memory');
  assert.equal(pod.runtime.realtime.isClusterReady(), true);

  const healthRes = await fetch(`${pod.baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as {
    data: { status: string; hybridCloud: { redisStatus: string } };
  };
  assert.equal(healthJson.data.status, 'ok');
  assert.equal(healthJson.data.hybridCloud.redisStatus, 'not_applicable');
});

test('multi-pod presence fail-safe: fetchSockets() failure during Redis outage never marks an online player offline', async (t) => {
  const sharedRepo = new MemoryTechEmpireRepository();
  const broker = new InMemoryRedisBroker();

  const podA = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-a'),
    disconnectGraceMs: 80,
  });
  const podB = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-b'),
    disconnectGraceMs: 80,
  });
  t.after(async () => {
    await podA.close();
    await podB.close();
  });

  const createRes = await fetch(`${podA.baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 30,
      maxTurns: 2,
      profile: { displayName: 'HostA', companyName: 'PodA Corp' },
    }),
  });
  const hostSession = TechEmpireV1.Session.parse(
    ((await createRes.json()) as { data: unknown }).data,
  );
  const roomId = hostSession.state.room.roomId;

  const joinRes = await fetch(`${podB.baseUrl}/api/rooms/${hostSession.state.room.roomCode}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      profile: { displayName: 'GuestB', companyName: 'PodB Corp' },
    }),
  });
  const guestSession = TechEmpireV1.Session.parse(
    ((await joinRes.json()) as { data: unknown }).data,
  );
  const guestId = guestSession.state.self.playerId;

  // Guest holds an active socket on Pod A AND an older socket on Pod B.
  const hostSock = await connectClient(podA.baseUrl, hostSession.roomSessionToken);
  const guestSockOnA = await connectClient(podA.baseUrl, guestSession.roomSessionToken);
  const guestSockOnB = await connectClient(podB.baseUrl, guestSession.roomSessionToken);
  t.after(() => hostSock.close());
  t.after(() => guestSockOnA.close());

  const started = Promise.all([
    waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED'),
    waitForEvent(guestSockOnA, (e) => e.type === 'STATE_UPDATED'),
  ]);
  await emitAction(hostSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  await started;

  // Simulate Redis fetchSockets() failing on Pod B (e.g. Redis timeout/outage).
  let fetchFailureCount = 0;
  const origIn = podB.runtime.realtime.io.in.bind(podB.runtime.realtime.io);
  podB.runtime.realtime.io.in = ((room: string) => {
    const broadcastOp = origIn(room);
    broadcastOp.fetchSockets = async () => {
      fetchFailureCount += 1;
      throw new Error('SIMULATED_REDIS_FETCH_TIMEOUT');
    };
    return broadcastOp;
  }) as typeof podB.runtime.realtime.io.in;

  let badStatusEvent = false;
  const watchStatus = (e: TechEmpireV1.Event) => {
    if (
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some(
        (p) => p.playerId === guestId && p.connectionStatus !== 'online',
      )
    ) {
      badStatusEvent = true;
    }
  };
  hostSock.on('game:event', watchStatus);

  // Close Guest's old socket on Pod B while Guest remains online on Pod A.
  guestSockOnB.close();

  // Wait past grace window + all bounded retries (80ms * 4 = 320ms).
  await new Promise((r) => setTimeout(r, 380));
  hostSock.off('game:event', watchStatus);

  assert.ok(fetchFailureCount >= 2, `Expected fetchSockets retries, got ${fetchFailureCount}`);
  assert.equal(badStatusEvent, false, 'Online player must never be flipped to reconnecting/offline when fetchSockets fails');

  const state = await podA.runtime.techEmpireService.getRoomStateByToken(
    roomId,
    hostSession.roomSessionToken,
  );
  const guestEntry = state.players.find((p) => p.playerId === guestId);
  assert.equal(guestEntry?.connectionStatus, 'online');
});

test('multi-pod presence recovery: transient fetchSockets() outage retries and marks genuinely disconnected player offline once Redis recovers', async (t) => {
  const sharedRepo = new MemoryTechEmpireRepository();
  const broker = new InMemoryRedisBroker();

  const podA = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-a'),
    disconnectGraceMs: 80,
  });
  const podB = await startPod({
    repo: sharedRepo,
    cluster: broker.createCoordinator('pod-b'),
    disconnectGraceMs: 80,
  });
  t.after(async () => {
    await podA.close();
    await podB.close();
  });

  const createRes = await fetch(`${podA.baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 30,
      maxTurns: 2,
      profile: { displayName: 'HostA', companyName: 'PodA Corp' },
    }),
  });
  const hostSession = TechEmpireV1.Session.parse(
    ((await createRes.json()) as { data: unknown }).data,
  );
  const roomId = hostSession.state.room.roomId;

  const joinRes = await fetch(`${podB.baseUrl}/api/rooms/${hostSession.state.room.roomCode}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1,
      profile: { displayName: 'GuestB', companyName: 'PodB Corp' },
    }),
  });
  const guestSession = TechEmpireV1.Session.parse(
    ((await joinRes.json()) as { data: unknown }).data,
  );
  const guestId = guestSession.state.self.playerId;

  const hostSock = await connectClient(podA.baseUrl, hostSession.roomSessionToken);
  const guestSockOnB = await connectClient(podB.baseUrl, guestSession.roomSessionToken);
  t.after(() => hostSock.close());

  const started = Promise.all([
    waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED'),
    waitForEvent(guestSockOnB, (e) => e.type === 'STATE_UPDATED'),
  ]);
  await emitAction(hostSock, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  await started;

  // Fail the first 2 fetchSockets() calls on Pod B (initial disconnect + first grace check), then recover!
  let fetchCalls = 0;
  const origIn = podB.runtime.realtime.io.in.bind(podB.runtime.realtime.io);
  podB.runtime.realtime.io.in = ((room: string) => {
    const broadcastOp = origIn(room);
    const origFetch = broadcastOp.fetchSockets.bind(broadcastOp);
    broadcastOp.fetchSockets = async () => {
      fetchCalls += 1;
      if (fetchCalls <= 2) {
        throw new Error('TRANSIENT_REDIS_GLITCH');
      }
      return origFetch();
    };
    return broadcastOp;
  }) as typeof podB.runtime.realtime.io.in;

  const hostSeesOfflineAfterRecovery = waitForEvent(
    hostSock,
    (e) =>
      e.type === 'STATE_UPDATED' &&
      e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'offline'),
    3000,
  );

  // Guest truly disconnects from Pod B (no sockets left on any pod).
  guestSockOnB.close();

  await hostSeesOfflineAfterRecovery;
  assert.ok(fetchCalls >= 3, `Expected recovery on 3rd fetchSockets attempt, got ${fetchCalls}`);
});
