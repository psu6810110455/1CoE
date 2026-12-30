import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import process from 'node:process';
import { URL } from 'node:url';
import { createRequire } from 'node:module';
import { TechEmpireV1 as v } from '@1coe/shared';
const { io } = createRequire(new URL('../apps/web/package.json', import.meta.url))(
  'socket.io-client',
);
const host = '127.0.0.1';
const round = (x) => Math.round(x * 100) / 100;
async function run(n) {
  const multi = process.argv.includes('--multi-pod');
  const pod = multi || process.argv.includes('--local-pod');
  const spacingMs = process.argv.includes('--stagger') ? 40 : 0;
  const turns = pod && !multi ? (process.argv.includes('--service-test') ? 30 : 90) : 3;
  const server = pod
    ? null
    : fork(new URL('./load-server.mjs', import.meta.url), [], {
        env: { ...process.env, STORAGE_MODE: 'memory', NODE_ENV: 'test' },
      });
  const sockets = [],
    sessions = [],
    times = [],
    finish = new Map();
  let attempts = 0,
    errors = 0;
  try {
    const [port] = pod
      ? [19496]
      : await once(server, 'message', { signal: globalThis.AbortSignal.timeout(15000) });
    const url = (i) => 'http://' + host + ':' + (multi ? 19501 + (i % 3) : port);
    for (let i = 0; i < n; i++) {
      const create = i === 0;
      const body = {
        schemaVersion: 1,
        profile: { displayName: 'P' + i, companyName: 'Co' + i },
        ...(create
          ? { mode: 'classroom', maxPlayers: n, turnDurationSec: 120, maxTurns: turns }
          : {}),
      };
      const r = await globalThis.fetch(
        url(i) + '/api/rooms' + (create ? '' : '/' + sessions[0].state.room.roomCode + '/join'),
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          signal: globalThis.AbortSignal.timeout(15000),
        },
      );
      assert.ok(r.ok, 'Room setup HTTP ' + r.status);
      sessions.push(v.Session.parse((await r.json()).data));
    }
    const roomId = sessions[0].state.room.roomId;
    await Promise.all(
      sessions.map(async ({ roomSessionToken }, i) => {
        const s = io(url(i), {
          path: v.socketPath,
          transports: ['websocket'],
          auth: { roomSessionToken },
          autoConnect: false,
          reconnection: false,
          timeout: 10000,
        });
        sockets[i] = s;
        s.on('game:event', (e) => {
          if (e.type === 'MATCH_FINISHED') finish.set(i, e);
        });
        await new Promise((resolve, reject) => {
          s.once('connect', resolve);
          s.once('connect_error', reject);
          s.connect();
        });
      }),
    );
    async function send(s, type, turnId, payload = {}) {
      const actionId = randomUUID();
      const t = performance.now();
      attempts++;
      try {
        const ack = v.Ack.parse(
          await s.timeout(15000).emitWithAck('game:action', {
            actionId,
            schemaVersion: 1,
            roomId,
            turnId,
            type,
            payload,
          }),
        );
        assert.ok(ack.success, ack.error?.code);
        assert.equal(ack.actionId, actionId);
        times.push(performance.now() - t);
      } catch (e) {
        errors++;
        throw e;
      }
    }
    const start = performance.now();
    async function batch(list, type, turn, payload) {
      const results = await Promise.allSettled(
        list.map(async (s, i) => {
          if (spacingMs) await sleep(i * spacingMs);
          return send(s, type, turn, payload);
        }),
      );
      const bad = results.find((r) => r.status === 'rejected');
      if (bad) throw bad.reason;
    }
    await batch(sockets.slice(1), 'SET_READY', 'lobby', { ready: true });
    await send(sockets[0], 'START_GAME', 'lobby');
    for (let i = 1; i <= turns; i++) await batch(sockets, 'END_TURN', 't' + i);
    const elapsed = performance.now() - start;
    for (let k = 0; k < 100 && finish.size < n; k++) await sleep(50);
    assert.equal(finish.size, n);
    for (const [i, event] of finish) {
      const state = v.Event.parse(event).payload;
      assert.equal(state.room.roomId, roomId);
      assert.equal(state.city.company.ownerPlayerId, sessions[i].state.self.playerId);
      assert.deepEqual(state.leaderboard, finish.get(0).payload.leaderboard);
    }
    times.sort((a, b) => a - b);
    const q = (p) => round(times[Math.ceil(times.length * p) - 1]);
    console.log(
      JSON.stringify({
        players: n,
        turns,
        spacingMs,
        attempts,
        errors,
        errorPct: round((100 * errors) / attempts),
        p50Ms: q(0.5),
        overWebTimeout: times.filter((ms) => ms >= 8000).length,
        p95Ms: q(0.95),
        maxMs: q(1),
        seconds: round(elapsed / 1000),
        acksPerSec: round((times.length * 1000) / elapsed),
        finished: finish.size,
      }),
    );
  } catch (e) {
    console.error({ players: n, turns, attempts, errors, finished: finish.size });
    throw e;
  } finally {
    for (const s of sockets) s?.close();
    if (server?.exitCode === null) server.kill();
  }
}
for (const n of process.argv.includes('--local-pod') ? [20] : [10, 20, 40]) await run(n);
