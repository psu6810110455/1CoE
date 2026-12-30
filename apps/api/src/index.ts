import { TechEmpireV1 } from '@1coe/shared';
import { logJson } from './common/utils/logger.js';
import {
  closePostgresPool,
  detectDbProvider,
  getPostgresPool,
  initPostgresSchema,
} from './config/database.js';
import { env } from './config/env.js';
import { createApiServer } from './server.js';

async function bootstrap(): Promise<void> {
  let pgPool;
  if (env.STORAGE_MODE === 'postgres' && env.DATABASE_URL) {
    pgPool = getPostgresPool(env.DATABASE_URL);
    await initPostgresSchema(pgPool);
  }

  const runtime = createApiServer({ pgPool });
  await runtime.ready;
  const recoveredTimers = await runtime.realtime.recoverTurnTimers();

  runtime.httpServer.listen(env.PORT, '0.0.0.0', () => {
    logJson('INFO', 'server_started', {
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
      cloudProvider: env.CLOUD_PROVIDER,
      storageMode: env.STORAGE_MODE,
      dbProvider: detectDbProvider(env.STORAGE_MODE, env.DATABASE_URL),
      realtimeClusterMode: runtime.realtime.clusterMode,
      podId: runtime.realtime.podId,
      socketPath: TechEmpireV1.socketPath,
      recoveredTurnTimers: recoveredTimers,
    });
  });

  function shutdown(signal: string): void {
    logJson('INFO', 'shutdown_initiated', { signal });
    const forceTimer = setTimeout(() => {
      logJson('ERROR', 'shutdown_forced', { signal });
      process.exit(1);
    }, 10000);
    forceTimer.unref();

    runtime
      .close()
      .then(async () => {
        clearTimeout(forceTimer);
        await closePostgresPool().catch(() => undefined);
        logJson('INFO', 'shutdown_completed', { signal });
        process.exit(0);
      })
      .catch(async () => {
        clearTimeout(forceTimer);
        await closePostgresPool().catch(() => undefined);
        logJson('ERROR', 'shutdown_error', { signal });
        process.exit(1);
      });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err: unknown) => {
  logJson('ERROR', 'bootstrap_failed', {
    message: err instanceof Error ? err.message : 'Unknown error',
  });
  process.exit(1);
});
