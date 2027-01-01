import process from 'node:process';
import { createRequire } from 'node:module';
import { URL, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { Manager } = createRequire(new URL('../apps/web/package.json', import.meta.url))(
  'socket.io-client',
);

function parse(value, path) {
  const u = new URL(value);
  assert(
    !u.username && !u.password && !u.search && !u.hash && u.pathname.replace(/\/$/, '') === path,
  );
  assert(
    u.protocol === 'https:' ||
      (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)),
  );
  return u.origin;
}
export async function check(web, base, { local = false } = {}) {
  let stage = 'WEB_ORIGIN and VITE_API_BASE_URL (include /api)';
  try {
    const origin = parse(web, '');
    const api = parse(base, '/api');
    if (local) assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(api).hostname));
    const request = async (path, method = 'GET', extra = {}) => {
      const res = await globalThis.fetch(api + '/api/' + path, {
        method,
        redirect: 'error',
        headers: { Origin: origin, ...extra },
        signal: globalThis.AbortSignal.timeout(8000),
      });
      assert(res.ok);
      if (api !== origin) assert.equal(res.headers.get('access-control-allow-origin'), origin);
      return res;
    };
    stage = 'REST CORS preflight for POST /api/rooms';
    if (api !== origin) {
      const pre = await request('rooms', 'OPTIONS', {
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      });
      const tokens = (h) =>
        (pre.headers.get('access-control-allow-' + h) ?? '').toLowerCase().split(/,\s*/);
      assert(tokens('methods').includes('post'));
      for (const h of ['authorization', 'content-type']) assert(tokens('headers').includes(h));
    }
    stage = 'health response (JSON, status=ok)';
    const result = await (await request('health')).json();
    assert(result.success === true && result.data.status === 'ok');
    const cloud = result.data.hybridCloud;
    stage = 'PostgreSQL and Redis readiness';
    if (!local)
      assert(
        cloud.storageMode === 'postgres' &&
          cloud.dbStatus === 'connected' &&
          cloud.redisStatus === 'connected',
      );
    else
      assert(
        cloud.storageMode === 'memory' &&
          cloud.dbStatus === 'not_applicable' &&
          cloud.redisStatus === 'not_applicable',
      );
    for (const transport of ['polling', 'websocket']) {
      stage = 'Socket.IO ' + transport + ' handshake';
      const client = new Manager(api, {
        path: '/api/socket.io',
        extraHeaders: { Origin: origin },
        transports: [transport],
        upgrade: false,
        autoConnect: false,
        reconnection: false,
        timeout: 8000,
      });
      try {
        await new Promise((resolve, reject) =>
          client.open((err) => (err ? reject(err) : resolve())),
        );
        assert.equal(client.engine.transport.name, transport);
      } finally {
        client.engine?.close();
      }
    }
    return { mode: cloud.storageMode, ready: true };
  } catch {
    throw Error('Check failed: ' + stage);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(await check(process.env.WEB_ORIGIN, process.env.VITE_API_BASE_URL));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
