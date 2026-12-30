import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { Pool } from 'pg';
import { errorHandler, notFoundHandler } from './common/middleware/error-handler.js';
import { fail } from './common/utils/response.js';
import { getPostgresPool } from './config/database.js';
import { env } from './config/env.js';
import { createUserRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createHealthRouter, type RedisHealthStatus } from './modules/health/health.routes.js';
import { createMemorialRepository } from './modules/memorial/memorial.repository.js';
import { createMemorialRouter } from './modules/memorial/memorial.routes.js';
import { createSaveRepository } from './modules/saves/saves.repository.js';
import { createSavesRouter } from './modules/saves/saves.routes.js';
import { createTechEmpireRepository } from './modules/tech-empire/tech-empire.repository.js';
import { createTechEmpireRouter } from './modules/tech-empire/tech-empire.routes.js';
import { TechEmpireService } from './modules/tech-empire/tech-empire.service.js';

export const allowedOrigins = env.ALLOWED_ORIGIN.split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json(fail('RATE_LIMITED', 'Too many requests, please try again shortly'));
  },
});

const roomsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json(fail('RATE_LIMITED', 'Too many room requests, please try again shortly'));
  },
});

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json(fail('RATE_LIMITED', 'Too many auth attempts, please wait'));
  },
});

const memorialWriteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json(fail('RATE_LIMITED', 'Too many memorial submissions, please wait'));
  },
});

export interface CreateAppOptions {
  techEmpireService?: TechEmpireService;
  getRedisStatus?: () => RedisHealthStatus;
}

export function createApp(existingPool?: Pool, options?: CreateAppOptions) {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(express.json({ limit: '256kb' }));

  const pgPool =
    existingPool ??
    (env.STORAGE_MODE === 'postgres' && env.DATABASE_URL
      ? getPostgresPool(env.DATABASE_URL)
      : undefined);

  // Mount health endpoints BEFORE rate limiters so Kubernetes/Render probes are never throttled.
  app.use('/api/health', createHealthRouter(pgPool, { getRedisStatus: options?.getRedisStatus }));

  app.use('/api/rooms', roomsLimiter);
  app.use('/api', (req, res, next) => {
    if (
      req.path === '/health' ||
      req.path.startsWith('/health/') ||
      req.path.startsWith('/rooms')
    ) {
      next();
      return;
    }
    apiLimiter(req, res, next);
  });

  const memorialRepository = createMemorialRepository(env.STORAGE_MODE, {
    gcpProjectId: env.GCP_PROJECT_ID,
    pgPool,
  });
  const userRepository = createUserRepository(env.STORAGE_MODE, pgPool);
  const saveRepository = createSaveRepository(env.STORAGE_MODE, pgPool);
  const techEmpireService =
    options?.techEmpireService ??
    new TechEmpireService(createTechEmpireRepository(env.STORAGE_MODE, pgPool));

  app.use('/api/auth', authLimiter, createAuthRouter(userRepository));
  app.use('/api/saves', createSavesRouter(saveRepository));
  app.use('/api/rooms', createTechEmpireRouter(techEmpireService));
  app.post('/api/memorials', memorialWriteLimiter);
  app.use('/api/memorials', createMemorialRouter(memorialRepository));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
