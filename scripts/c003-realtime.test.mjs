import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import process from 'node:process';
import { createRequire } from 'node:module';
import { URL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { TechEmpireV1 as v } from '@1coe/shared';

process.env.STORAGE_MODE = 'memory';
const { io } = createRequire(new URL('../apps/web/package.json', import.meta.url))(
  'socket.io-client',
);
const { createApiServer } = await import('../apps/api/src/server.ts');
const { MemoryTechEmpireRepository } =
  await import('../apps/api/src/modules/tech-empire/tech-empire.repository.ts');

async function scenario(t, restart) {
  const repo = new MemoryTechEmpireRepository();
  const clients = [];
  const stats = { ackMs: [], actionAttempts: 0, actionErrors: 0, reconnects: 0 };
  let server, url;
  t.after(async () => {
    for (const s of clients) s.close();
    await server?.close();
    t.diagnostic(JSON.stringify(stats));
  });
  async function start() {
    server = createApiServer({ techEmpireRepository: repo });
    server.httpServer.listen(0, '127.0.0.1');
    await once(server.httpServer, 'listening');
    url = 'http://127.0.0.1:' + server.httpServer.address().port;
  }
  await start();
  async function post(path, displayName, options = {}) {
    const response = await globalThis.fetch(url + '/api/rooms' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        profile: { displayName, companyName: displayName + ' Corp' },
        ...options,
      }),
    });
    assert.ok(response.ok, 'HTTP ' + response.status);
    return v.Session.parse((await response.json()).data);
  }
  const a = await post('', 'Host', {
    mode: 'classroom',
    maxPlayers: 2,
    turnDurationSec: restart ? 2 : 30,
    maxTurns: 2,
  });
  const { roomId, roomCode } = a.state.room;
  const b = await post('/' + roomCode + '/join', 'Guest');
  async function connect(session) {
    const s = io(url, {
      path: v.socketPath,
      auth: { roomSessionToken: session.roomSessionToken },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      autoConnect: false,
    });
    clients.push(s);
    await new Promise((resolve, reject) => {
      s.once('connect', resolve);
      s.once('connect_error', reject);
      s.connect();
    });
    return s;
  }
  async function action(s, type, turnId) {
    const actionId = randomUUID();
    stats.actionAttempts++;
    const start = performance.now();
    try {
      const ack = v.Ack.parse(
        await s.timeout(3000).emitWithAck('game:action', {
          schemaVersion: 1,
          roomId,
          actionId,
          type,
          turnId,
          payload: {},
        }),
      );
      assert.ok(ack.success, ack.error?.code);
      assert.equal(ack.actionId, actionId);
      stats.ackMs.push(Math.round(performance.now() - start));
    } catch (error) {
      stats.actionErrors++;
      throw error;
    }
  }
  async function resume(s, session, lastSequence) {
    const next = once(s, 'room:state', { signal: globalThis.AbortSignal.timeout(3000) });
    s.emit('room:resume', { schemaVersion: 1, roomId, lastSequence });
    const state = v.Snapshot.parse((await next)[0]);
    assert.equal(state.city.company.ownerPlayerId, session.state.self.playerId);
    assert.ok(state.lastSequence >= lastSequence);
    return state;
  }
  let host = await connect(a);
  let guest = await connect(b);
  await action(host, 'START_GAME', 'lobby');
  const before = await resume(guest, b, b.state.lastSequence);
  assert.equal(before.turn.turnNumber, 1);
  if (restart) {
    // Recreate the gateway and service, keeping only the repository alive.
    await server.close();
    await start();
    host = await connect(a);
    guest = await connect(b);
    await resume(guest, b, before.lastSequence);
    await sleep(Math.max(0, Date.parse(before.turn.endsAt) - Date.now()) + 600);
    const after = await resume(host, a, a.state.lastSequence);
    assert.equal(
      after.turn.turnNumber,
      2,
      'Deadline elapsed after gateway restart but room stayed on turn 1',
    );
    return;
  }
  guest.disconnect();
  const startTime = performance.now();
  guest = await connect(b);
  const recovered = await resume(guest, b, before.lastSequence);
  stats.reconnects++;
  stats.reconnectMs = Math.round(performance.now() - startTime);
  assert.equal(recovered.turn.turnId, before.turn.turnId);
  const finish = [host, guest].map(
    (s) =>
      new Promise((resolve) =>
        s.on('game:event', (e) => {
          if (e.type === 'MATCH_FINISHED') resolve(e);
        }),
      ),
  );
  for (const turn of ['t1', 't2']) {
    await action(host, 'END_TURN', turn);
    await action(guest, 'END_TURN', turn);
  }
  const [left, right] = (await Promise.all(finish)).map((e) => v.Event.parse(e));
  assert.equal(left.payload.city.company.ownerPlayerId, a.state.self.playerId);
  assert.equal(right.payload.city.company.ownerPlayerId, b.state.self.playerId);
  assert.deepEqual(left.payload.leaderboard, right.payload.leaderboard);
  assert.deepEqual(left.payload.awards, right.payload.awards);
}
test('C-003 two players reconnect and finish together', { timeout: 15000 }, (t) =>
  scenario(t, false),
);
test('C-003 recover deadline after gateway restart', { timeout: 15000 }, (t) => scenario(t, true));
