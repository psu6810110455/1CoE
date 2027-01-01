import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import process from 'node:process';
import { check } from './deployment-check.mjs';

test('cross-origin API preflight, health and both Socket.IO transports', async (t) => {
  const origin = 'http://127.0.0.1:16496';
  process.env.ALLOWED_ORIGIN = origin;
  process.env.STORAGE_MODE = 'memory';
  delete process.env.REDIS_URL;
  delete process.env.DATABASE_URL;
  process.env.NODE_ENV = 'test';
  const { createApiServer } = await import('../apps/api/dist/server.js');
  const api = createApiServer({ redisUrl: '' });
  t.after(() => api.close());
  api.httpServer.listen(0, '127.0.0.1');
  await once(api.httpServer, 'listening');
  const base = 'http://127.0.0.1:' + api.httpServer.address().port + '/api';
  assert.equal((await check(origin, base, { local: true })).ready, true);
  await assert.rejects(check(origin, base), /PostgreSQL/);
  await assert.rejects(check(origin, base.replace('/api', '')), /VITE_API_BASE_URL/);
  await assert.rejects(check('http://127.0.0.1:16495', base, { local: true }), /preflight/);
});
