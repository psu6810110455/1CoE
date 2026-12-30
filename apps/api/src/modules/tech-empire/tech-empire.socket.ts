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
  const activeSocketCountByRoom = new Map<string, number>();
  const disconnectTimers = new Map<string, NodeJS.Timeout>();
  const turnTimers = new Map<string, { turnId: string; timer: NodeJS.Timeout }>();
  const pendingEventsByRoom = new Map<string, Map<string, TechEmpireV1.Event>>();
  const activeDrainsByRoom = new Set<string>();
  const deliveredSeqByRoom = new Map<string, Map<string, number>>();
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

  function getDeliveredSeq(roomId: string, playerId: string): number {
    return deliveredSeqByRoom.get(roomId)?.get(playerId) ?? 0;
  }

  function markDeliveredSeq(roomId: string, playerId: string, sequence: number): void {
    let roomSeqs = deliveredSeqByRoom.get(roomId);
    if (!roomSeqs) {
      roomSeqs = new Map<string, number>();
      deliveredSeqByRoom.set(roomId, roomSeqs);
    }
    const prev = roomSeqs.get(playerId) ?? 0;
    if (sequence > prev) {
      roomSeqs.set(playerId, sequence);
    }
  }

  function shouldSupersedePending(
    existing: TechEmpireV1.Event | undefined,
    incoming: TechEmpireV1.Event,
  ): boolean {
    if (!existing) return true;
    // Terminal MATCH_FINISHED must never be overwritten by a non-terminal event.
    if (existing.type === 'MATCH_FINISHED' && incoming.type !== 'MATCH_FINISHED') {
      return false;
    }
    return incoming.sequence > existing.sequence;
  }

  function startRoomDrain(roomId: string): void {
    if (closing || activeDrainsByRoom.has(roomId)) return;
    activeDrainsByRoom.add(roomId);

    void (async () => {
      try {
        // Defer the first chunk by one microtask so game:action ACK flushes before 40-player broadcast encoding starts.
        await Promise.resolve();
        while (!closing) {
          const pending = pendingEventsByRoom.get(roomId);
          if (!pending || pending.size === 0) break;

          // Prioritize terminal MATCH_FINISHED events first so match completion never waits behind stale snapshots.
          const batch: Array<[string, TechEmpireV1.Event]> = [];
          for (const [playerId, event] of pending) {
            if (event.type === 'MATCH_FINISHED') {
              batch.push([playerId, event]);
              if (batch.length >= BROADCAST_CHUNK_SIZE) break;
            }
          }
          if (batch.length < BROADCAST_CHUNK_SIZE) {
            for (const [playerId, event] of pending) {
              if (event.type !== 'MATCH_FINISHED') {
                batch.push([playerId, event]);
                if (batch.length >= BROADCAST_CHUNK_SIZE) break;
              }
            }
          }

          for (const [playerId] of batch) {
            pending.delete(playerId);
          }

          for (const [playerId, event] of batch) {
            if (closing) return;
            const lastDelivered = getDeliveredSeq(roomId, playerId);
            if (event.sequence <= lastDelivered) continue;
            markDeliveredSeq(roomId, playerId, event.sequence);
            io.to(playerChannel(roomId, playerId)).emit('game:event', event);
          }

          if (pending.size > 0) {
            await new Promise<void>((resolve) => setImmediate(resolve));
          }
        }
      } finally {
        const pending = pendingEventsByRoom.get(roomId);
        if (pending && pending.size === 0) {
          pendingEventsByRoom.delete(roomId);
        }
        activeDrainsByRoom.delete(roomId);
        const remaining = pendingEventsByRoom.get(roomId);
        if (!closing && remaining && remaining.size > 0) {
          startRoomDrain(roomId);
        }
      }
    })();
  }

  function emitRoomEvents(roomId: string, eventsByPlayer: Map<string, TechEmpireV1.Event>): void {
    syncTurnTimerFromEvents(roomId, eventsByPlayer);
    if (eventsByPlayer.size === 0 || closing) return;

    // Fast path for small broadcasts when no coalescing drain is currently active for this room.
    if (
      !activeDrainsByRoom.has(roomId) &&
      !pendingEventsByRoom.has(roomId) &&
      eventsByPlayer.size <= BROADCAST_CHUNK_SIZE
    ) {
      for (const [playerId, event] of eventsByPlayer) {
        const lastDelivered = getDeliveredSeq(roomId, playerId);
        if (event.sequence <= lastDelivered) continue;
        markDeliveredSeq(roomId, playerId, event.sequence);
        io.to(playerChannel(roomId, playerId)).emit('game:event', event);
      }
      return;
    }

    // Bounded O(players) per-player latest-state coalescing buffer:
    // keeps only the newest authoritative snapshot per player while yielding between chunks.
    let pending = pendingEventsByRoom.get(roomId);
    if (!pending) {
      pending = new Map<string, TechEmpireV1.Event>();
      pendingEventsByRoom.set(roomId, pending);
    }

    for (const [playerId, event] of eventsByPlayer) {
      const lastDelivered = getDeliveredSeq(roomId, playerId);
      if (event.sequence <= lastDelivered) continue;
      const existing = pending.get(playerId);
      if (shouldSupersedePending(existing, event)) {
        pending.set(playerId, event);
      }
    }

    if (pending.size === 0) {
      pendingEventsByRoom.delete(roomId);
      return;
    }

    startRoomDrain(roomId);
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
    activeSocketCountByRoom.set(roomId, (activeSocketCountByRoom.get(roomId) ?? 0) + 1);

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
        const pending = pendingEventsByRoom.get(roomId);
        const isSingleSocket = (activeSocketsByMember.get(key)?.size ?? 0) <= 1;
        if (pending && isSingleSocket) {
          const queued = pending.get(playerId);
          // Prune superseded non-terminal queued snapshots so stale events do not trail room:state;
          // never drop a pending terminal MATCH_FINISHED event.
          if (queued && queued.type !== 'MATCH_FINISHED' && queued.sequence <= state.lastSequence) {
            pending.delete(playerId);
          }
        }
        if (isSingleSocket && state.room.status !== 'finished') {
          markDeliveredSeq(roomId, playerId, state.lastSequence);
        }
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
      const remainingInRoom = Math.max(0, (activeSocketCountByRoom.get(roomId) ?? 1) - 1);
      if (remainingInRoom === 0) {
        activeSocketCountByRoom.delete(roomId);
        if (!pendingEventsByRoom.has(roomId) && !turnTimers.has(roomId)) {
          deliveredSeqByRoom.delete(roomId);
        }
      } else {
        activeSocketCountByRoom.set(roomId, remainingInRoom);
      }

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
    pendingEventsByRoom.clear();
    activeDrainsByRoom.clear();
    deliveredSeqByRoom.clear();
    activeSocketCountByRoom.clear();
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
