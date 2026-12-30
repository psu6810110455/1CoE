import { randomUUID } from 'node:crypto';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import type { Server } from 'socket.io';
import { logJson } from '../../common/utils/logger.js';

export type ClusterControlMessage =
  | {
      type: 'presence:online';
      podId: string;
      roomId: string;
      playerId: string;
    }
  | {
      type: 'turn:sync';
      podId: string;
      roomId: string;
      turnId: string;
      endsAt: string;
    }
  | {
      type: 'turn:clear';
      podId: string;
      roomId: string;
      matchFinished: boolean;
    };

export interface TechEmpireClusterCoordinator {
  readonly mode: 'memory' | 'redis' | 'custom';
  readonly podId: string;
  isReady(): boolean;
  connectAndAttach(io: Server): Promise<void>;
  publishControl(message: ClusterControlMessage): Promise<void>;
  onControl(handler: (message: ClusterControlMessage) => void): () => void;
  acquireTurnLock(roomId: string, turnId: string, ttlMs: number): Promise<boolean>;
  releaseTurnLock(roomId: string, turnId: string): Promise<void>;
  close(): Promise<void>;
}

export interface RedisClusterCoordinatorOptions {
  redisUrl: string;
  keyPrefix?: string;
  podId?: string;
}

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

function parseControlMessage(raw: string): ClusterControlMessage | null {
  try {
    const parsed = JSON.parse(raw) as Partial<ClusterControlMessage>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.podId !== 'string') {
      return null;
    }
    if (
      parsed.type === 'presence:online' &&
      typeof parsed.roomId === 'string' &&
      typeof parsed.playerId === 'string'
    ) {
      return {
        type: 'presence:online',
        podId: parsed.podId,
        roomId: parsed.roomId,
        playerId: parsed.playerId,
      };
    }
    if (
      parsed.type === 'turn:sync' &&
      typeof parsed.roomId === 'string' &&
      typeof parsed.turnId === 'string' &&
      typeof parsed.endsAt === 'string'
    ) {
      return {
        type: 'turn:sync',
        podId: parsed.podId,
        roomId: parsed.roomId,
        turnId: parsed.turnId,
        endsAt: parsed.endsAt,
      };
    }
    if (
      parsed.type === 'turn:clear' &&
      typeof parsed.roomId === 'string' &&
      typeof parsed.matchFinished === 'boolean'
    ) {
      return {
        type: 'turn:clear',
        podId: parsed.podId,
        roomId: parsed.roomId,
        matchFinished: parsed.matchFinished,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function createRedisClusterCoordinator(
  options: RedisClusterCoordinatorOptions,
): TechEmpireClusterCoordinator {
  const podId = options.podId ?? `pod_${randomUUID().slice(0, 10)}`;
  const keyPrefix = (options.keyPrefix ?? 'te1').replace(/:+$/, '');
  const controlChannel = `${keyPrefix}:ctrl`;
  const sioAdapterKey = `${keyPrefix}:sio`;

  const pubClient = createClient({ url: options.redisUrl });
  const subClient = pubClient.duplicate();
  const controlHandlers = new Set<(message: ClusterControlMessage) => void>();

  let connected = false;
  let closed = false;

  const onPubError = (err: Error) => {
    logJson('WARNING', 'redis_pub_client_error', {
      podId,
      message: err.message,
    });
  };
  const onSubError = (err: Error) => {
    logJson('WARNING', 'redis_sub_client_error', {
      podId,
      message: err.message,
    });
  };

  pubClient.on('error', onPubError);
  subClient.on('error', onSubError);

  const onControlMessage = (rawMessage: string) => {
    const parsed = parseControlMessage(rawMessage);
    if (!parsed) return;
    for (const handler of controlHandlers) {
      handler(parsed);
    }
  };

  function turnLockKey(roomId: string, turnId: string): string {
    return `${keyPrefix}:turnlock:${roomId}:${turnId}`;
  }

  return {
    mode: 'redis',
    podId,

    isReady(): boolean {
      return connected && !closed && pubClient.isReady && subClient.isReady;
    },

    async connectAndAttach(io: Server): Promise<void> {
      if (closed) {
        throw new Error('Redis cluster coordinator is already closed');
      }
      if (connected) return;

      try {
        await Promise.all([pubClient.connect(), subClient.connect()]);
        // Attach Socket.IO adapter BEFORE awaiting controlChannel subscribe so Redis's FIFO pipeline
        // confirms Socket.IO's PSUBSCRIBE/SUBSCRIBE subscriptions before ready() resolves.
        io.adapter(createAdapter(pubClient, subClient, { key: sioAdapterKey }));
        await subClient.subscribe(controlChannel, onControlMessage);
        connected = true;
      } catch (err) {
        await Promise.allSettled([
          pubClient.isOpen ? pubClient.close() : Promise.resolve(),
          subClient.isOpen ? subClient.close() : Promise.resolve(),
        ]);
        throw err;
      }
    },

    async publishControl(message: ClusterControlMessage): Promise<void> {
      if (!connected || closed || !pubClient.isReady) return;
      await pubClient.publish(controlChannel, JSON.stringify(message));
    },

    onControl(handler: (message: ClusterControlMessage) => void): () => void {
      controlHandlers.add(handler);
      return () => {
        controlHandlers.delete(handler);
      };
    },

    async acquireTurnLock(roomId: string, turnId: string, ttlMs: number): Promise<boolean> {
      if (!connected || closed || !pubClient.isReady) return true;
      const result = await pubClient.set(turnLockKey(roomId, turnId), podId, {
        NX: true,
        PX: Math.max(1000, ttlMs),
      });
      return result === 'OK';
    },

    async releaseTurnLock(roomId: string, turnId: string): Promise<void> {
      if (!connected || closed || !pubClient.isReady) return;
      await pubClient.eval(RELEASE_LOCK_LUA, {
        keys: [turnLockKey(roomId, turnId)],
        arguments: [podId],
      });
    },

    async close(): Promise<void> {
      if (closed) return;
      closed = true;
      connected = false;
      controlHandlers.clear();

      if (subClient.isOpen) {
        await subClient.unsubscribe(controlChannel, onControlMessage).catch(() => undefined);
      }

      pubClient.off('error', onPubError);
      subClient.off('error', onSubError);

      await Promise.allSettled([
        subClient.isOpen ? subClient.quit().catch(() => subClient.destroy()) : Promise.resolve(),
        pubClient.isOpen ? pubClient.quit().catch(() => pubClient.destroy()) : Promise.resolve(),
      ]);
    },
  };
}
