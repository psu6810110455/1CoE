import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { TechEmpireV1 } from '@1coe/shared';
import { createClient } from 'redis';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { MemoryTechEmpireRepository } from '../src/modules/tech-empire/tech-empire.repository.js';
import { createApiServer, type ApiServerRuntime } from '../src/server.js';

// Strictly opt-in via TEST_REDIS_URL (never reads production REDIS_URL).
const TEST_REDIS_URL = process.env.TEST_REDIS_URL?.trim();

type TypedClientSocket = Socket<
  TechEmpireV1.ServerToClientEvents,
  TechEmpireV1.ClientToServerEvents
>;

interface RedisPodHandle {
  runtime: ApiServerRuntime;
  baseUrl: string;
  close(): Promise<void>;
}

async function startRedisPod(options: {
  redisUrl: string;
  redisKeyPrefix: string;
  repo: MemoryTechEmpireRepository;
  disconnectGraceMs?: number;
}): Promise<RedisPodHandle> {
  const runtime = createApiServer({
    techEmpireRepository: options.repo,
    redisUrl: options.redisUrl,
    redisKeyPrefix: options.redisKeyPrefix,
    disconnectGraceMs: options.disconnectGraceMs ?? 200,
    turnSweepIntervalMs: 250,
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

async function cleanupPrefixKeys(redisUrl: string, keyPrefix: string): Promise<void> {
  const client = createClient({ url: redisUrl });
  client.on('error', () => undefined);
  try {
    await client.connect();
    const keys = await client.keys(`${keyPrefix}:*`);
    if (keys.length > 0) {
      await client.del(keys);
    }
  } finally {
    if (client.isOpen) {
      await client.quit().catch(() => client.destroy());
    }
  }
}

test(
  'Real Redis Multi-Pod Integration: cross-pod broadcast, cross-pod reconnect grace timer, and turn timer failover',
  { skip: !TEST_REDIS_URL, timeout: 25000 },
  async (t) => {
    const redisUrl = TEST_REDIS_URL!;
    const keyPrefix = `te1_it_${randomUUID().replace(/-/g, '').slice(0, 10)}`;
    const sharedRepo = new MemoryTechEmpireRepository();

    const podA = await startRedisPod({ redisUrl, redisKeyPrefix: keyPrefix, repo: sharedRepo });
    const podB = await startRedisPod({ redisUrl, redisKeyPrefix: keyPrefix, repo: sharedRepo });
    let podAClosed = false;

    t.after(async () => {
      if (!podAClosed) await podA.close();
      await podB.close();
      await cleanupPrefixKeys(redisUrl, keyPrefix);
    });

    assert.equal(podA.runtime.realtime.clusterMode, 'redis');
    assert.equal(podB.runtime.realtime.clusterMode, 'redis');

    const healthA = (await (await fetch(`${podA.baseUrl}/api/health`)).json()) as {
      data: { hybridCloud: { redisStatus: string } };
    };
    assert.equal(healthA.data.hybridCloud.redisStatus, 'connected');

    // 1) Host creates room on Pod A, Guest joins via Pod B -> Host receives live LOBBY_UPDATED over real Redis.
    const createRes = await fetch(`${podA.baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        mode: 'classroom',
        maxPlayers: 4,
        turnDurationSec: 1,
        maxTurns: 3,
        profile: { displayName: 'RedisHost', companyName: 'RedisA' },
      }),
    });
    assert.equal(createRes.status, 201);
    const hostSession = TechEmpireV1.Session.parse(
      ((await createRes.json()) as { data: unknown }).data,
    );
    const roomId = hostSession.state.room.roomId;

    const hostSock = await connectClient(podA.baseUrl, hostSession.roomSessionToken);
    t.after(() => hostSock.close());

    const hostSeesJoin = waitForEvent(
      hostSock,
      (e) => e.type === 'LOBBY_UPDATED' && e.payload.players.length === 2,
    );
    const joinRes = await fetch(
      `${podB.baseUrl}/api/rooms/${hostSession.state.room.roomCode}/join`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemaVersion: 1,
          profile: { displayName: 'RedisGuest', companyName: 'RedisB' },
        }),
      },
    );
    assert.equal(joinRes.status, 200);
    const guestSession = TechEmpireV1.Session.parse(
      ((await joinRes.json()) as { data: unknown }).data,
    );
    const guestId = guestSession.state.self.playerId;
    await hostSeesJoin;

    const guestSockB = await connectClient(podB.baseUrl, guestSession.roomSessionToken);

    // 2) Start match on Pod A -> both receive private cities & Turn 1 timer syncs to Pod B.
    const bothT1 = Promise.all([
      waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't1'),
      waitForEvent(guestSockB, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't1'),
    ]);
    await emitAction(hostSock, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });
    await bothT1;

    // 3) Guest drops from Pod B and reconnects on Pod A before grace timer expires -> stays online!
    const hostSeesReconnecting = waitForEvent(
      hostSock,
      (e) =>
        e.type === 'STATE_UPDATED' &&
        e.payload.players.some(
          (p) => p.playerId === guestId && p.connectionStatus === 'reconnecting',
        ),
    );
    guestSockB.close();
    await hostSeesReconnecting;

    const hostSeesOnline = waitForEvent(
      hostSock,
      (e) =>
        e.type === 'STATE_UPDATED' &&
        e.payload.players.some((p) => p.playerId === guestId && p.connectionStatus === 'online'),
    );
    const guestSockA = await connectClient(podA.baseUrl, guestSession.roomSessionToken);
    t.after(() => guestSockA.close());
    await hostSeesOnline;

    // 4) Turn 1 timer resolves exactly once to Turn 2 across real Redis lock + Postgres/Repo guard.
    const turn2Both = Promise.all([
      waitForEvent(hostSock, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
      waitForEvent(guestSockA, (e) => e.type === 'STATE_UPDATED' && e.turnId === 't2', 4000),
    ]);
    const [hostT2, guestT2] = await turn2Both;
    assert.equal(hostT2.type, 'STATE_UPDATED');
    assert.equal(guestT2.type, 'STATE_UPDATED');
    assert.equal(hostT2.payload.turn.turnNumber, 2);
    assert.equal(guestT2.payload.turn.turnNumber, 2);

    // Confirm Pod B's stale grace timer did NOT mark Guest offline.
    const guestPlayer = hostT2.payload.players.find((p) => p.playerId === guestId);
    assert.equal(guestPlayer?.connectionStatus, 'online');

    // 5) Move Guest back to Pod B and crash Pod A -> Pod B fails over and resolves Turn 2 -> Turn 3!
    const guestSockB2 = await connectClient(podB.baseUrl, guestSession.roomSessionToken);
    t.after(() => guestSockB2.close());
    const guestT3Promise = waitForEvent(
      guestSockB2,
      (e) => e.type === 'STATE_UPDATED' && e.turnId === 't3',
      4000,
    );
    hostSock.close();
    guestSockA.close();
    podAClosed = true;
    await podA.close();

    const guestT3 = await guestT3Promise;
    assert.equal(guestT3.type, 'STATE_UPDATED');
    assert.equal(guestT3.payload.turn.turnNumber, 3);
  },
);
