import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

function endpoint(value) {
  const u = new globalThis.URL(value);
  if (
    u.username ||
    u.password ||
    !(
      u.protocol === 'https:' ||
      (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))
    )
  )
    throw Error('Use HTTPS or HTTP loopback');
  return u;
}
export async function probe(url, timeout = 5000) {
  const target = endpoint(url);
  const start = performance.now();
  let reason = 'network';
  let http = 0;
  try {
    const response = await globalThis.fetch(target, {
      redirect: 'error',
      signal: globalThis.AbortSignal.timeout(timeout),
    });
    http = response.status;
    if (!response.ok) reason = 'http';
    else {
      reason = 'invalid';
      const { success, data } = await response.json();
      const { dbStatus, redisStatus } = data?.hybridCloud ?? {};
      const valid = (s) => ['connected', 'not_applicable'].includes(s);
      if (dbStatus === 'degraded' || redisStatus === 'degraded' || data?.status === 'degraded')
        reason = 'degraded';
      else if (success === true && data?.status === 'ok' && valid(dbStatus) && valid(redisStatus))
        reason = 'ok';
    }
  } catch (e) {
    if (e.name === 'TimeoutError') reason = 'timeout';
  }
  return { ok: reason === 'ok', reason, http, ms: Math.round(performance.now() - start) };
}
export function budget(spent, limit) {
  if (!Number.isFinite(spent) || spent < 0 || !Number.isFinite(limit) || limit <= 0)
    throw Error('Set SPEND_THB >= 0 and BUDGET_THB > 0');
  const pct = (100 * spent) / limit;
  return {
    ok: pct < 80,
    reason: pct >= 100 ? 'budget-exceeded' : pct >= 80 ? 'budget-warning' : 'within-budget',
    spent,
    limit,
  };
}
export async function notify(url, content) {
  if (!url) return;
  const response = await globalThis.fetch(endpoint(url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content }),
    redirect: 'error',
    signal: globalThis.AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error('Webhook failed');
}
export function watcher(send) {
  let failures = 0,
    alerted = false;
  return async (sample, threshold = 3) => {
    failures = sample.ok ? 0 : failures + 1;
    if (!alerted && failures >= threshold) {
      await send('Tech Empire ALERT: ' + sample.reason);
      alerted = true;
    } else if (alerted && sample.ok) {
      await send('Tech Empire RECOVERED');
      alerted = false;
    }
  };
}
async function main() {
  const mode = process.argv[2] ?? 'check';
  const env = process.env;
  const watch = mode === 'watch';
  if (!['check', 'watch', 'budget'].includes(mode)) throw Error('Invalid mode');
  const handle = watcher(async (content) => {
    console.error(content);
    await notify(env.ALERT_WEBHOOK_URL, content);
  });
  do {
    const sample =
      mode === 'budget'
        ? budget(env.SPEND_THB?.trim() ? Number(env.SPEND_THB) : NaN, Number(env.BUDGET_THB))
        : await probe(env.HEALTH_URL ?? 'http://127.0.0.1:4000/api/health');
    console.log(JSON.stringify({ time: new Date().toISOString(), ...sample }));
    try {
      await handle(sample, watch ? 3 : 1);
    } catch {
      console.error('Webhook delivery failed');
      if (!watch) return 2;
    }
    if (!watch) return sample.ok ? 0 : 1;
    await sleep(15000);
  } while (watch);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await main();
  } catch {
    console.error('Check mode, HEALTH_URL or SPEND_THB / BUDGET_THB configuration');
    process.exitCode = 2;
  }
}
