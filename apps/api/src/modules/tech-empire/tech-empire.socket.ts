import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { TechEmpireV1 } from '@1coe/shared';
import { Server, type Socket } from 'socket.io';
import { logJson } from '../../common/utils/logger.js';
import type {
  ClusterControlMessage,
  TechEmpireClusterCoordinator,
} from './tech-empire.cluster.js';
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
  cluster?: TechEmpireClusterCoordinator;
  turnSweepIntervalMs?: number;
}

export interface TechEmpireRealtimeGateway {
  io: TechEmpireSocketServer;
  podId: string;
  clusterMode: 'memory' | 'redis' | 'custom';
  ready(): Promise<void>;
  isClusterReady(): boolean;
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
  const cluster = options.cluster;
  const podId = cluster?.podId ?? `single_${randomUUID().slice(0, 8)}`;
  const clusterMode: 'memory' | 'redis' | 'custom' = cluster?.mode ?? 'memory';
  const turnSweepIntervalMs = options.turnSweepIntervalMs ?? 5_000;
  const TURN_LOCK_TTL_MS = 15_000;

  const activeSocketsByMember = new Map<string, Set<string>>();
  const activeSocketCountByRoom = new Map<string, number>();
  const presenceEpochByMember = new Map<string, number>();
  const disconnectTimers = new Map<string, NodeJS.Timeout>();
  const turnTimers = new Map<string, { turnId: string; timer: NodeJS.Timeout }>();
  const pendingEventsByRoom = new Map<string, Map<string, TechEmpireV1.Event>>();
  const activeDrainsByRoom = new Set<string>();
  const deliveredSeqByRoom = new Map<string, Map<string, number>>();
  const BROADCAST_CHUNK_SIZE = 10;
  let turnSweepTimer: NodeJS.Timeout | null = null;
  let unsubscribeControl: (() => void) | null = null;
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

  function getPresenceEpoch(key: string): number {
    return presenceEpochByMember.get(key) ?? 0;
  }

  function bumpPresenceEpoch(key: string): number {
    const next = getPresenceEpoch(key) + 1;
    presenceEpochByMember.set(key, next);
    return next;
  }

  function clearDisconnectTimer(key: string): void {
    const pendingOffline = disconnectTimers.get(key);
    if (pendingOffline) {
      clearTimeout(pendingOffline);
      disconnectTimers.delete(key);
    }
  }

  type ClusterPresenceStatus = 'active' | 'inactive' | 'unknown';
  const MAX_PRESENCE_RETRY_ATTEMPTS = 2;

  async function checkPlayerPresenceClusterWide(
    roomId: string,
    playerId: string,
  ): Promise<ClusterPresenceStatus> {
    const localCount = activeSocketsByMember.get(memberKey(roomId, playerId))?.size ?? 0;
    if (localCount > 0) return 'active';
    if (!cluster) return 'inactive';
    if (!cluster.isReady()) {
      logJson('WARNING', 'cluster_presence_check_unavailable', {
        podId,
        roomId,
        playerId,
        reason: 'cluster_not_ready',
      });
      return 'unknown';
    }
    try {
      const remoteSockets = await io.in(playerChannel(roomId, playerId)).fetchSockets();
      return remoteSockets.length > 0 ? 'active' : 'inactive';
    } catch (err: unknown) {
      logJson('WARNING', 'cluster_presence_fetch_failed', {
        podId,
        roomId,
        playerId,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      return 'unknown';
    }
  }

  function scheduleClusterOfflineCheck(
    roomId: string,
    playerId: string,
    key: string,
    disconnectEpoch: number,
    retryAttempt = 0,
  ): void {
    if (closing || getPresenceEpoch(key) !== disconnectEpoch) {
      return;
    }
    clearDisconnectTimer(key);
    const timer = setTimeout(() => {
      disconnectTimers.delete(key);
      if (closing || getPresenceEpoch(key) !== disconnectEpoch) {
        return;
      }
      void (async () => {
        const presence = await checkPlayerPresenceClusterWide(roomId, playerId);
        if (closing || getPresenceEpoch(key) !== disconnectEpoch) {
          return;
        }
        if (presence === 'active') {
          return;
        }
        if (presence === 'unknown') {
          logJson('WARNING', 'cluster_presence_offline_deferred', {
            podId,
            roomId,
            playerId,
            retryAttempt,
            maxRetries: MAX_PRESENCE_RETRY_ATTEMPTS,
          });
          // Fail-safe during Redis outage: never flip a player to offline when cluster presence cannot be verified.
          if (retryAttempt < MAX_PRESENCE_RETRY_ATTEMPTS) {
            scheduleClusterOfflineCheck(roomId, playerId, key, disconnectEpoch, retryAttempt + 1);
          }
          return;
        }
        await service.setPlayerConnectionStatus(roomId, playerId, 'offline').catch(() => undefined);
      })();
    }, disconnectGraceMs);
    timer.unref();
    disconnectTimers.set(key, timer);
  }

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
      void (async () => {
        let lockAcquired = true;
        if (cluster) {
          // Distributed lock prevents redundant cross-pod DB contention; Postgres FOR UPDATE + expectedTurnId remains the ACID guard.
          lockAcquired = await cluster
            .acquireTurnLock(roomId, scheduledTurnId, TURN_LOCK_TTL_MS)
            .catch(() => true);
        }
        if (!lockAcquired || closing) return;
        try {
          await service.forceResolveTurn(roomId, scheduledTurnId);
        } catch (err: unknown) {
          if (cluster) {
            await cluster.releaseTurnLock(roomId, scheduledTurnId).catch(() => undefined);
          }
          if (err instanceof TechEmpireError && err.code === 'INVALID_ACTION') {
            return;
          }
          logJson('ERROR', 'turn_timer_resolve_failed', {
            podId,
            roomId,
            turnId: scheduledTurnId,
            message: err instanceof Error ? err.message : 'Unknown error',
          });
        }
      })();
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
      if (cluster) {
        void cluster
          .publishControl({
            type: 'turn:clear',
            podId,
            roomId,
            matchFinished: sample.type === 'MATCH_FINISHED',
          })
          .catch(() => undefined);
      }
      return;
    }

    if (!('turn' in sample.payload)) return;
    const { turn } = sample.payload;
    if (!turn.endsAt || turn.phase !== 'planning') {
      clearTurnTimer(roomId);
      if (cluster) {
        void cluster
          .publishControl({
            type: 'turn:clear',
            podId,
            roomId,
            matchFinished: false,
          })
          .catch(() => undefined);
      }
      return;
    }

    scheduleTurnTimer(roomId, turn.turnId, turn.endsAt);
    if (cluster) {
      void cluster
        .publishControl({
          type: 'turn:sync',
          podId,
          roomId,
          turnId: turn.turnId,
          endsAt: turn.endsAt,
        })
        .catch(() => undefined);
    }
  }

  function handleClusterControlMessage(message: ClusterControlMessage): void {
    if (closing || message.podId === podId) return;
    switch (message.type) {
      case 'presence:online': {
        const key = memberKey(message.roomId, message.playerId);
        bumpPresenceEpoch(key);
        clearDisconnectTimer(key);
        break;
      }
      case 'turn:sync': {
        scheduleTurnTimer(message.roomId, message.turnId, message.endsAt);
        break;
      }
      case 'turn:clear': {
        clearTurnTimer(message.roomId);
        if (message.matchFinished) {
          const pending = pendingEventsByRoom.get(message.roomId);
          if (pending) {
            for (const [playerId, event] of pending) {
              if (event.type !== 'MATCH_FINISHED') {
                pending.delete(playerId);
              }
            }
            if (pending.size === 0) {
              pendingEventsByRoom.delete(message.roomId);
            }
          }
        }
        break;
      }
    }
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

    bumpPresenceEpoch(key);
    clearDisconnectTimer(key);

    let memberSockets = activeSocketsByMember.get(key);
    if (!memberSockets) {
      memberSockets = new Set<string>();
      activeSocketsByMember.set(key, memberSockets);
    }
    memberSockets.add(socket.id);
    activeSocketCountByRoom.set(roomId, (activeSocketCountByRoom.get(roomId) ?? 0) + 1);

    if (cluster) {
      void cluster
        .publishControl({
          type: 'presence:online',
          podId,
          roomId,
          playerId,
        })
        .catch(() => undefined);
    }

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

      const disconnectEpoch = getPresenceEpoch(key);

      if (!cluster) {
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
        return;
      }

      // Multi-pod disconnect flow: distinguish verified 'inactive' from 'unknown' (Redis outage / fetchSockets error)
      // so a Redis hiccup never falsely marks a player who is still online on another pod as offline.
      void (async () => {
        const initialPresence = await checkPlayerPresenceClusterWide(roomId, playerId);
        if (closing || initialPresence === 'active' || getPresenceEpoch(key) !== disconnectEpoch) {
          return;
        }

        if (initialPresence === 'unknown') {
          logJson('WARNING', 'cluster_presence_reconnecting_deferred', {
            podId,
            roomId,
            playerId,
          });
          // Do not mutate status while cluster presence is unverifiable; retry cleanly after grace window.
          scheduleClusterOfflineCheck(roomId, playerId, key, disconnectEpoch, 0);
          return;
        }

        await service
          .setPlayerConnectionStatus(roomId, playerId, 'reconnecting')
          .catch(() => undefined);

        if (closing || getPresenceEpoch(key) !== disconnectEpoch) {
          return;
        }

        scheduleClusterOfflineCheck(roomId, playerId, key, disconnectEpoch, 0);
      })();
    });
  });

  const readyPromise: Promise<void> = cluster
    ? (async () => {
        await cluster.connectAndAttach(io as unknown as Server);
        if (closing) return;
        unsubscribeControl = cluster.onControl(handleClusterControlMessage);
        if (turnSweepIntervalMs > 0) {
          turnSweepTimer = setInterval(() => {
            if (closing) return;
            void recoverTurnTimers().catch(() => undefined);
          }, turnSweepIntervalMs);
          turnSweepTimer.unref();
        }
        await recoverTurnTimers().catch((err: unknown) => {
          logJson('WARNING', 'turn_timer_recovery_failed', {
            podId,
            message: err instanceof Error ? err.message : 'Unknown error',
          });
        });
      })()
    : Promise.resolve();

  if (!cluster) {
    // Re-arm durable turn timers on startup in case the single-pod process restarted mid-match.
    void recoverTurnTimers().catch((err: unknown) => {
      logJson('WARNING', 'turn_timer_recovery_failed', {
        podId,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    });
  }

  async function close(): Promise<void> {
    closing = true;
    unsubscribeService();
    if (unsubscribeControl) {
      unsubscribeControl();
      unsubscribeControl = null;
    }
    if (turnSweepTimer) {
      clearInterval(turnSweepTimer);
      turnSweepTimer = null;
    }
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
    presenceEpochByMember.clear();
    activeSocketsByMember.clear();
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    if (cluster) {
      await cluster.close().catch(() => undefined);
    }
  }

  return {
    io,
    podId,
    clusterMode,
    ready: () => readyPromise,
    isClusterReady: () => (cluster ? cluster.isReady() : true),
    emitRoomEvents,
    recoverTurnTimers,
    close,
  };
}
