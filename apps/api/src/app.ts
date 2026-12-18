import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './common/middleware/error-handler.js';
import { fail } from './common/utils/response.js';
import { env } from './config/env.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { financeRouter } from './modules/finance/finance.routes.js';
import { gameEngineRouter } from './modules/game-engine/game-engine.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { memorialRouter } from './modules/memorial/memorial.routes.js';
import { southernCodexRouter } from './modules/southern-codex/southern-codex.routes.js';
import { timelineRouter } from './modules/timeline/timeline.routes.js';

const allowedOrigins = env.CORS_ORIGIN.split(',')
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

const memorialWriteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json(fail('RATE_LIMITED', 'Too many memorial submissions, slow down'));
  },
});

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', apiLimiter);

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/game-engine', gameEngineRouter);
  app.use('/api/finance', financeRouter);
  app.use('/api/timeline', timelineRouter);
  app.use('/api/southern-codex', southernCodexRouter);
  app.post('/api/memorials', memorialWriteLimiter);
  app.use('/api/memorials', memorialRouter);
  app.use('/api/memorial', memorialRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
