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

const { io } = createRequire(new URL('../apps/web/package.json', import.meta.url))(
  'socket.io-client',
);

import { execFileSync } from 'node:child_process';
test(
  'local Pod A starts, B survives, C resumes after A is removed',
  { timeout: 65000 },
  async (t) => {
    const [ns, pod] = process.argv.slice(2);
    assert.match(ns, /^coe-db-[a-f0-9]{10}$/);
    assert.match(pod, /^arena-[a-z0-9]+-[a-z0-9]+$/);
    const urls = [19501, 19502, 19503].map((port) => 'http://127.0.0.1:' + port);
    for (const u of urls) {
      const health = (await (await globalThis.fetch(u + '/api/health')).json()).data.hybridCloud;
      assert.equal(health.redisStatus, 'connected');
      assert.equal(health.dbStatus, 'connected');
    }
    t.diagnostic('3 endpoints connected to both PostgreSQL and Redis');
    const clients = [],
      stats = { actionAttempts: 0, actionErrors: 0, ackMs: [] };
    t.after(() => clients.forEach((c) => c.close()));
    let url = urls[0];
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
      turnDurationSec: 10,
      maxTurns: 2,
    });
    const { roomId, roomCode } = a.state.room;
    url = urls[1];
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
    url = urls[0];
    let host = await connect(a);
    url = urls[1];
    let guest = await connect(b);
    await action(host, 'START_GAME', 'lobby');
    const before = await resume(guest, b, b.state.lastSequence);
    assert.equal(before.turn.turnNumber, 1);

    const closed = once(host, 'disconnect', { signal: globalThis.AbortSignal.timeout(12000) });
    execFileSync('kubectl', [
      '--context=docker-desktop',
      '-n',
      ns,
      'delete',
      'pod',
      pod,
      '--wait=false',
      '--grace-period=1',
    ]);
    await closed;
    url = urls[2];
    host = await connect(a);
    await resume(host, a, a.state.lastSequence);
    await sleep(Math.max(0, Date.parse(before.turn.endsAt) - Date.now()) + 2400);
    const next = await resume(guest, b, before.lastSequence);
    assert.equal(next.turn.turnNumber, 2);
    t.diagnostic('Turn 1 deadline recovered across Pods');
    const finish = [host, guest].map(
      (s) =>
        new Promise((resolve) =>
          s.on('game:event', (e) => {
            if (e.type === 'MATCH_FINISHED') resolve(e);
          }),
        ),
    );
    for (const turn of ['t2']) {
      await action(host, 'END_TURN', turn);
      await action(guest, 'END_TURN', turn);
    }
    const [left, right] = (await Promise.all(finish)).map((e) => v.Event.parse(e));
    assert.equal(left.payload.city.company.ownerPlayerId, a.state.self.playerId);
    assert.equal(right.payload.city.company.ownerPlayerId, b.state.self.playerId);
    assert.deepEqual(left.payload.leaderboard, right.payload.leaderboard);
    assert.deepEqual(left.payload.awards, right.payload.awards);

    t.diagnostic(JSON.stringify(stats));
  },
);
