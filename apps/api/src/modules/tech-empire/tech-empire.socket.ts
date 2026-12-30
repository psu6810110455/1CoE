import type { Server as HttpServer } from 'node:http';
import { TechEmpireV1 } from '@1coe/shared';
import { Server, type Socket } from 'socket.io';
import { logJson } from '../../common/utils/logger.js';
import { TechEmpireError } from './tech-empire.errors.js';
import type { TechEmpireService } from './tech-empire.service.js';

interface SocketSessionData {
  roomId: string;
  playerId: string;
  roomSessionToken: string;
}

type TechEmpireSocketServer = Server<
  TechEmpireV1.ClientToServerEvents,
  TechEmpireV1.ServerToClientEvents,
  Record<string, never>,
  SocketSessionData
>;

type TechEmpireSocket = Socket<
  TechEmpireV1.ClientToServerEvents,
  TechEmpireV1.ServerToClientEvents,
  Record<string, never>,
  SocketSessionData
>;

export interface TechEmpireSocketOptions {
  allowedOrigins: string[];
  disconnectGraceMs?: number;
  now?: () => Date;
}

export interface TechEmpireRealtimeGateway {
  io: TechEmpireSocketServer;
  emitRoomEvents(roomId: string, eventsByPlayer: Map<string, TechEmpireV1.Event>): void;
  recoverTurnTimers(): Promise<number>;
  close(): Promise<void>;
}

function playerChannel(roomId: string, playerId: string): string {
  return `player:${roomId}:${playerId}`;
}

function roomChannel(roomId: string): string {
  return `room:${roomId}`;
}

function memberKey(roomId: string, playerId: string): string {
  return `${roomId}:${playerId}`;
}

export function attachTechEmpireSocket(
  httpServer: HttpServer,
  service: TechEmpireService,
  options: TechEmpireSocketOptions,
): TechEmpireRealtimeGateway {
  const disconnectGraceMs = options.disconnectGraceMs ?? 15_000;
  const now = options.now ?? (() => new Date());

  const activeSocketsByMember = new Map<string, Set<string>>();
  const disconnectTimers = new Map<string, NodeJS.Timeout>();
  const turnTimers = new Map<string, { turnId: string; timer: NodeJS.Timeout }>();
  const emitChainByRoom = new Map<string, Promise<void>>();
  const BROADCAST_CHUNK_SIZE = 10;
  let closing = false;

  const io: TechEmpireSocketServer = new Server(httpServer, {
    path: TechEmpireV1.socketPath,
    cors: {
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (options.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  function clearTurnTimer(roomId: string): void {
    const existing = turnTimers.get(roomId);
    if (existing) {
      clearTimeout(existing.timer);
      turnTimers.delete(roomId);
    }
  }

  function scheduleTurnTimer(roomId: string, turnId: string, endsAtIso: string): void {
    if (closing) return;
    const existing = turnTimers.get(roomId);
    if (existing && existing.turnId === turnId) {
      return;
    }
    clearTurnTimer(roomId);

    const delayMs = Math.max(25, Date.parse(endsAtIso) - now().getTime());
    const scheduledTurnId = turnId;
    const timer = setTimeout(() => {
      turnTimers.delete(roomId);
      if (closing) return;
      void service.forceResolveTurn(roomId, scheduledTurnId).catch((err: unknown) => {
        if (err instanceof TechEmpireError && err.code === 'INVALID_ACTION') {
          return;
        }
        logJson('ERROR', 'turn_timer_resolve_failed', {
          roomId,
          turnId: scheduledTurnId,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      });
    }, delayMs);
    timer.unref();
    turnTimers.set(roomId, { turnId: scheduledTurnId, timer });
  }

  async function ensureRoomTurnTimer(roomId: string): Promise<void> {
    if (closing || turnTimers.has(roomId)) return;
    const info = await service.getRoomTurnTimer(roomId);
    if (!info || closing) return;
    scheduleTurnTimer(info.roomId, info.currentTurnId, info.turnEndsAt);
  }

  async function recoverTurnTimers(): Promise<number> {
    if (closing) return 0;
    const activeRooms = await service.listActiveTimedRooms();
    for (const room of activeRooms) {
      scheduleTurnTimer(room.roomId, room.currentTurnId, room.turnEndsAt);
    }
    return activeRooms.length;
  }

  function syncTurnTimerFromEvents(
    roomId: string,
    eventsByPlayer: Map<string, TechEmpireV1.Event>,
  ): void {
    if (closing) return;
    const sample = eventsByPlayer.values().next().value as TechEmpireV1.Event | undefined;
    if (!sample) return;

    if (sample.type === 'MATCH_FINISHED' || sample.payload.room.status !== 'playing') {
      clearTurnTimer(roomId);
      return;
    }

    if (!('turn' in sample.payload)) return;
    const { turn } = sample.payload;
    if (!turn.endsAt || turn.phase !== 'planning') {
      clearTurnTimer(roomId);
      return;
    }

    scheduleTurnTimer(roomId, turn.turnId, turn.endsAt);
  }

  function emitRoomEvents(roomId: string, eventsByPlayer: Map<string, TechEmpireV1.Event>): void {
    syncTurnTimerFromEvents(roomId, eventsByPlayer);
    if (eventsByPlayer.size === 0 || closing) return;

    const entries = Array.from(eventsByPlayer.entries());
    const existingChain = emitChainByRoom.get(roomId);

    // Fast path for small rooms when no chunked broadcast is currently queued.
    if (!existingChain && entries.length <= BROADCAST_CHUNK_SIZE) {
      for (const [playerId, event] of entries) {
        io.to(playerChannel(roomId, playerId)).emit('game:event', event);
      }
      return;
    }

    // Preserve strict per-room FIFO ordering while yielding event loop between chunks for 20-40 player broadcasts.
    const nextChain = (existingChain ?? Promise.resolve()).then(async () => {
      for (let i = 0; i < entries.length; i += BROADCAST_CHUNK_SIZE) {
        if (closing) return;
        const end = Math.min(i + BROADCAST_CHUNK_SIZE, entries.length);
        for (let j = i; j < end; j += 1) {
          const [playerId, event] = entries[j]!;
          io.to(playerChannel(roomId, playerId)).emit('game:event', event);
        }
        if (end < entries.length) {
          await new Promise<void>((resolve) => setImmediate(resolve));
        }
      }
    });
    emitChainByRoom.set(roomId, nextChain);
    void nextChain.finally(() => {
      if (emitChainByRoom.get(roomId) === nextChain) {
        emitChainByRoom.delete(roomId);
      }
    });
  }

  const unsubscribeService = service.subscribeEvents((roomId, eventsByPlayer) => {
    emitRoomEvents(roomId, eventsByPlayer);
  });

  // Handshake middleware: validate SocketAuth strictly without leaking tokens in logs/URLs.
  io.use(async (socket, next) => {
    const parsedAuth = TechEmpireV1.SocketAuth.safeParse(socket.handshake.auth);
    if (!parsedAuth.success) {
      const err = new Error('UNAUTHORIZED') as Error & { data?: TechEmpireV1.Failure };
      err.data = {
        code: 'UNAUTHORIZED',
        message: 'Missing or invalid roomSessionToken in socket auth',
      };
      next(err);
      return;
    }

    try {
      const verified = await service.verifyRoomSessionToken(parsedAuth.data.roomSessionToken);
      socket.data.roomId = verified.roomId;
      socket.data.playerId = verified.playerId;
      socket.data.roomSessionToken = parsedAuth.data.roomSessionToken;
      next();
    } catch (err) {
      const failure: TechEmpireV1.Failure =
        err instanceof TechEmpireError
          ? err.toFailure()
          : { code: 'UNAUTHORIZED', message: 'Socket session verification failed' };
      const authError = new Error(failure.code) as Error & { data?: TechEmpireV1.Failure };
      authError.data = failure;
      next(authError);
    }
  });

  io.on('connection', (socket: TechEmpireSocket) => {
    const { roomId, playerId, roomSessionToken } = socket.data;
    const key = memberKey(roomId, playerId);

    void socket.join(roomChannel(roomId));
    void socket.join(playerChannel(roomId, playerId));

    const pendingOffline = disconnectTimers.get(key);
    if (pendingOffline) {
      clearTimeout(pendingOffline);
      disconnectTimers.delete(key);
    }

    let memberSockets = activeSocketsByMember.get(key);
    if (!memberSockets) {
      memberSockets = new Set<string>();
      activeSocketsByMember.set(key, memberSockets);
    }
    memberSockets.add(socket.id);

    void service.setPlayerConnectionStatus(roomId, playerId, 'online').catch((err: unknown) => {
      logJson('WARNING', 'socket_online_status_failed', {
        roomId,
        playerId,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    });
    void ensureRoomTurnTimer(roomId).catch(() => undefined);

    socket.on('game:action', async (rawAction, ack) => {
      try {
        const result = await service.executeAction(roomSessionToken, rawAction);
        if (typeof ack === 'function') {
          ack(result.ack);
        } else if (!result.ack.success) {
          socket.emit('game:error', result.ack.error);
        }
      } catch (err) {
        const failure: TechEmpireV1.Failure =
          err instanceof TechEmpireError
            ? err.toFailure()
            : { code: 'INVALID_ACTION', message: 'Failed to process action' };
        if (typeof ack === 'function') {
          ack({ success: false, error: failure });
        } else {
          socket.emit('game:error', failure);
        }
      }
    });

    socket.on('room:resume', async (rawResume) => {
      try {
        const state = await service.resumeRoom(roomSessionToken, rawResume);
        socket.emit('room:state', state);
        void ensureRoomTurnTimer(roomId).catch(() => undefined);
      } catch (err) {
        const failure: TechEmpireV1.Failure =
          err instanceof TechEmpireError
            ? err.toFailure()
            : { code: 'INVALID_ACTION', message: 'Failed to resume room state' };
        socket.emit('game:error', failure);
      }
    });

    socket.on('disconnect', () => {
      const currentSet = activeSocketsByMember.get(key);
      if (currentSet) {
        currentSet.delete(socket.id);
        if (currentSet.size > 0) {
          return;
        }
        activeSocketsByMember.delete(key);
      }

      if (closing) return;

      void service
        .setPlayerConnectionStatus(roomId, playerId, 'reconnecting')
        .catch(() => undefined);

      const timer = setTimeout(() => {
        disconnectTimers.delete(key);
        if (closing || (activeSocketsByMember.get(key)?.size ?? 0) > 0) {
          return;
        }
        void service.setPlayerConnectionStatus(roomId, playerId, 'offline').catch(() => undefined);
      }, disconnectGraceMs);
      timer.unref();
      disconnectTimers.set(key, timer);
    });
  });

  async function close(): Promise<void> {
    closing = true;
    unsubscribeService();
    for (const timer of disconnectTimers.values()) {
      clearTimeout(timer);
    }
    disconnectTimers.clear();
    for (const entry of turnTimers.values()) {
      clearTimeout(entry.timer);
    }
    turnTimers.clear();
    emitChainByRoom.clear();
    activeSocketsByMember.clear();
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
  }

  // Re-arm durable turn timers on startup in case the process restarted mid-match.
  void recoverTurnTimers().catch((err: unknown) => {
    logJson('WARNING', 'turn_timer_recovery_failed', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  });

  return {
    io,
    emitRoomEvents,
    recoverTurnTimers,
    close,
  };
}
