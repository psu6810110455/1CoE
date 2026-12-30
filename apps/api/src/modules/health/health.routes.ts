import { Router } from 'express';
import type { Pool } from 'pg';
import { ok } from '../../common/utils/response.js';
import { detectDbProvider } from '../../config/database.js';
import { env } from '../../config/env.js';

export function createHealthRouter(pgPool?: Pool): Router {
  const router = Router();

  // Lightweight liveness probe (zero DB I/O) for Kubernetes / container orchestrators.
  router.get('/live', (_req, res) => {
    res.status(200).json(
      ok({
        status: 'ok',
        service: 'coe-life-api',
        uptimeSeconds: Math.floor(process.uptime()),
      }),
    );
  });

  router.get('/', async (_req, res) => {
    let dbStatus: 'connected' | 'not_applicable' | 'degraded' = 'not_applicable';

    if (pgPool) {
      try {
        await pgPool.query('SELECT 1');
        dbStatus = 'connected';
      } catch {
        dbStatus = 'degraded';
      }
    }

    res.status(200).json(
      ok({
        status: dbStatus === 'degraded' ? 'degraded' : 'ok',
        service: 'coe-life-api',
        hybridCloud: {
          apiProvider: env.CLOUD_PROVIDER,
          dbProvider: detectDbProvider(env.STORAGE_MODE, env.DATABASE_URL),
          storageMode: env.STORAGE_MODE,
          dbStatus,
        },
        uptimeSeconds: Math.floor(process.uptime()),
      }),
    );
  });

  return router;
}
