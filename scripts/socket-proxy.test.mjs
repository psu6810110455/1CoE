import { URL } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import process from 'node:process';
import { createRequire } from 'node:module';

const api = createRequire(new URL('../apps/api/package.json', import.meta.url));
const web = createRequire(new URL('../apps/web/package.json', import.meta.url));
const { Server } = api('socket.io');
const { io } = web('socket.io-client');
const { createServer: createVite } = await import('vite');

test(
  'Vite forwards REST and two Socket.IO clients on the same port',
  { timeout: 20000 },
  async (t) => {
    const host = '127.0.0.1';
    const http = createServer((req, res) => res.end(req.url));
    const path = '/api/socket.io';
    const sockets = new Server(http, { path });
    sockets.on('connection', (s) => s.emit('probe', s.handshake.auth.roomSessionToken));
    http.listen(0, host);
    await once(http, 'listening');
    t.after(() => sockets.close());
    process.env.VITE_API_PROXY_TARGET = 'http://' + host + ':' + http.address().port;
    const vite = await createVite({
      root: 'apps/web',
      configFile: 'apps/web/vite.config.ts',
      server: { host, port: 0, open: false, hmr: false },
      optimizeDeps: { noDiscovery: true },
    });
    const clients = [];
    t.after(async () => {
      for (const client of clients) client.close();
      await vite.close();
    });
    await vite.listen();
    const url = 'http://' + host + ':' + vite.httpServer.address().port;
    const { fetch } = globalThis;
    assert.equal(await (await fetch(url + '/api/health')).text(), '/api/health');
    for (const transport of ['polling', 'websocket']) {
      const roomSessionToken = 'fixture-' + transport;
      const client = io(url, {
        path,
        auth: { roomSessionToken },
        transports: [transport],
        reconnection: false,
        autoConnect: false,
        timeout: 5000,
      });
      clients.push(client);
      const result = new Promise((resolve, reject) => {
        client.once('probe', resolve);
        client.once('connect_error', reject);
      });
      client.connect();
      assert.equal(await result, roomSessionToken);
    }
    assert.equal(sockets.engine.clientsCount, 2);
  },
);
