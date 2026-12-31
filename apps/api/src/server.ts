import { createServer, type Server as HttpServer } from 'node:http';
import type { Express } from 'express';
import type { Pool } from 'pg';
import { allowedOrigins, createApp } from './app.js';
import { getPostgresPool } from './config/database.js';
import { env } from './config/env.js';
import {
  createRedisClusterCoordinator,
  type TechEmpireClusterCoordinator,
} from './modules/tech-empire/tech-empire.cluster.js';
import {
  createTechEmpireRepository,
  type TechEmpireRepository,
} from './modules/tech-empire/tech-empire.repository.js';
import { TechEmpireService } from './modules/tech-empire/tech-empire.service.js';
import {
  attachTechEmpireSocket,
  type TechEmpireRealtimeGateway,
} from './modules/tech-empire/tech-empire.socket.js';

export interface CreateApiServerOptions {
  pgPool?: Pool;
  techEmpireRepository?: TechEmpireRepository;
  disconnectGraceMs?: number;
  now?: () => Date;
  redisUrl?: string;
  redisKeyPrefix?: string;
  cluster?: TechEmpireClusterCoordinator;
  turnSweepIntervalMs?: number;
}

export interface ApiServerRuntime {
  app: Express;
  httpServer: HttpServer;
  realtime: TechEmpireRealtimeGateway;
  techEmpireService: TechEmpireService;
  ready: Promise<void>;
  close(): Promise<void>;
}

export function createApiServer(options?: CreateApiServerOptions): ApiServerRuntime {
  const pgPool =
    options?.pgPool ??
    (env.STORAGE_MODE === 'postgres' && env.DATABASE_URL
      ? getPostgresPool(env.DATABASE_URL)
      : undefined);

  const techEmpireRepo =
    options?.techEmpireRepository ?? createTechEmpireRepository(env.STORAGE_MODE, pgPool);
  const techEmpireService = new TechEmpireService(techEmpireRepo, { now: options?.now });

  // Auto-enable Redis Adapter from env.REDIS_URL in normal server mode;
  // explicit injected in-memory repos stay single-pod unless redisUrl or cluster is provided.
  const effectiveRedisUrl =
    options && 'redisUrl' in options
      ? options.redisUrl
      : options?.techEmpireRepository
        ? undefined
        : env.REDIS_URL;

  const cluster =
    options?.cluster ??
    (effectiveRedisUrl
      ? createRedisClusterCoordinator({
          redisUrl: effectiveRedisUrl,
          keyPrefix: options?.redisKeyPrefix,
        })
      : undefined);

  const app = createApp(pgPool, {
    techEmpireService,
    getRedisStatus: () => {
      if (!cluster) return 'not_applicable';
      return cluster.isReady() ? 'connected' : 'degraded';
    },
  });
  const httpServer = createServer(app);
  const realtime = attachTechEmpireSocket(httpServer, techEmpireService, {
    allowedOrigins,
    disconnectGraceMs: options?.disconnectGraceMs,
    now: options?.now,
    cluster,
    turnSweepIntervalMs: options?.turnSweepIntervalMs,
  });

  async function close(): Promise<void> {
    await realtime.close();
    if (httpServer.listening) {
      await new Promise<void>((resolve, reject) => {
        httpServer.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }
  }

  return {
    app,
    httpServer,
    realtime,
    techEmpireService,
    ready: realtime.ready(),
    close,
  };
}
