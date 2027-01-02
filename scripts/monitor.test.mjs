import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { probe, watcher, budget, notify } from './monitor.mjs';

test('health and webhook round trip stay on loopback', async (t) => {
  const messages = [];
  const server = createServer(async (req, res) => {
    if (req.url === '/slow') return;
    if (req.url === '/fail') {
      res.writeHead(503);
      res.end();
      return;
    }
    if (req.url === '/hook') {
      let body = '';
      for await (const chunk of req) body += chunk;
      messages.push(JSON.parse(body).content);
      res.end();
      return;
    }
    if (req.url === '/html') {
      res.end('<html>');
      return;
    }
    res.end(
      JSON.stringify({
        success: true,
        data: {
          status: 'ok',
          hybridCloud: {
            dbStatus: 'connected',
            redisStatus: req.url === '/redis' ? 'degraded' : 'not_applicable',
          },
        },
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  const good = await probe(url),
    bad = await probe(url + '/redis');
  assert.equal(good.ok, true);
  assert.equal(bad.ok, false);
  assert.equal(bad.http, 200);
  assert.equal((await probe(url + '/slow', 50)).reason, 'timeout');
  assert.equal((await probe(url + '/html')).reason, 'invalid');
  assert.equal((await probe(url + '/fail')).reason, 'http');
  await assert.rejects(notify(url + '/fail', 'test'));
  const step = watcher((msg) => notify(url + '/hook', msg));
  for (const sample of [bad, bad, good, bad, bad]) await step(sample);
  assert.deepEqual(messages, []);
  for (const sample of [bad, bad, good, good]) await step(sample);
  assert.deepEqual(messages, ['Tech Empire ALERT: degraded', 'Tech Empire RECOVERED']);
});
test('retry failed delivery on next sample', async () => {
  let count = 0;
  const step = watcher(async () => {
    if (++count === 1) throw Error('down');
  });
  await assert.rejects(step({ ok: false }, 1));
  await step({ ok: false }, 1);
  assert.equal(count, 2);
});
test('manual budget boundaries', () => {
  assert.equal(budget(79, 100).ok, true);
  assert.equal(budget(80, 100).reason, 'budget-warning');
  assert.equal(budget(100, 100).reason, 'budget-exceeded');
  assert.throws(() => budget(-1, 1));
  assert.throws(() => budget(0, 0));
});
