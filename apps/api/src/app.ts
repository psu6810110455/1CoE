import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './common/middleware/error-handler.js';
import { fail } from './common/utils/response.js';
import { env } from './config/env.js';
import { healthRouter } from './modules/health/health.routes.js';
import { createMemorialRepository } from './modules/memorial/memorial.repository.js';
import { createMemorialRouter } from './modules/memorial/memorial.routes.js';

const allowedOrigins = env.ALLOWED_ORIGIN.split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json(fail('RATE_LIMITED', 'Too many requests, please try again shortly'));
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

export function createApp() {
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
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );
  app.use(express.json({ limit: '16kb' }));
  app.use('/api', apiLimiter);

  const memorialRepository = createMemorialRepository(env.STORAGE_MODE, env.GCP_PROJECT_ID);
  const memorialRouter = createMemorialRouter(memorialRepository);

  app.use('/api/health', healthRouter);
  app.post('/api/memorials', memorialWriteLimiter);
  app.use('/api/memorials', memorialRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
