// Local instrumentation only. No request contents or credentials are logged.
const { monitorEventLoopDelay } = globalThis.process.getBuiltinModule('node:perf_hooks');
const { readFileSync } = globalThis.process.getBuiltinModule('node:fs');

const loop = monitorEventLoopDelay({ resolution: 20 });
loop.enable();
function counters() {
  const raw = readFileSync('/sys/fs/cgroup/cpu.stat', 'utf8');
  return Object.fromEntries(
    raw
      .trim()
      .split('\n')
      .map((line) => line.split(' ')),
  );
}
let last = counters();
globalThis
  .setInterval(() => {
    const next = counters();
    globalThis.console.log(
      JSON.stringify({
        loopMaxMs: Math.round(loop.max / 1e6),
        periods: next.nr_periods - last.nr_periods,
        throttled: next.nr_throttled - last.nr_throttled,
      }),
    );
    loop.reset();
    last = next;
  }, 3000)
  .unref();
