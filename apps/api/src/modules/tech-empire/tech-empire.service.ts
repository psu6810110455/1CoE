import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { TechEmpireV1 } from '@1coe/shared';
import { verifyAuthToken } from '../../common/middleware/auth.js';
import {
  addPlayerToRoom,
  applyAction,
  buildStateForPlayer,
  createBroadcastProjection,
  createInitialRoomAggregate,
  generateRoomCode,
  resolveTurnTick,
} from './tech-empire.engine.js';
import { TechEmpireError } from './tech-empire.errors.js';
import type {
  ActiveTimedRoom,
  PlayerSessionLookup,
  RoomSaveHints,
  RoomTransactionOptions,
  TechEmpireRepository,
} from './tech-empire.repository.js';
import type { StoredActionRecord } from './tech-empire.types.js';

const ROOM_SESSION_PREFIX = 'te1_';
const ROOM_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export function hashRoomSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function createRoomSessionToken(): string {
  return `${ROOM_SESSION_PREFIX}${randomBytes(32).toString('base64url')}`;
}

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalStringify(v)}`).join(',')}}`;
}

export function computeActionPayloadHash(action: TechEmpireV1.Action): string {
  const canonical = canonicalStringify({
    turnId: action.turnId,
    type: action.type,
    payload: action.payload,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

function assertSchemaVersion(raw: unknown, actionId?: string): void {
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'schemaVersion' in raw &&
    (raw as { schemaVersion?: unknown }).schemaVersion !== 1
  ) {
    throw new TechEmpireError(
      'VERSION_MISMATCH',
      'Unsupported schemaVersion; expected 1',
      actionId,
    );
  }
}

function buildValidatedEvent(params: {
  eventId: string;
  roomId: string;
  turnId: string;
  sequence: number;
  timestamp: string;
  type: TechEmpireV1.Event['type'];
  payload: TechEmpireV1.State;
}): TechEmpireV1.Event {
  if (!Number.isSafeInteger(params.sequence) || params.sequence < 1) {
    throw new TechEmpireError('INVALID_ACTION', 'Event sequence must be a positive integer');
  }
  if (
    params.sequence !== params.payload.lastSequence ||
    params.roomId !== params.payload.room.roomId
  ) {
    throw new TechEmpireError('INVALID_ACTION', 'Inconsistent event header');
  }
  if (params.type === 'LOBBY_UPDATED') {
    if (
      params.turnId !== 'lobby' ||
      params.payload.room.status !== 'waiting' ||
      'city' in params.payload
    ) {
      throw new TechEmpireError('INVALID_ACTION', 'Inconsistent LOBBY_UPDATED event');
    }
    return {
      schemaVersion: 1,
      eventId: params.eventId,
      roomId: params.roomId,
      turnId: 'lobby',
      sequence: params.sequence,
      timestamp: params.timestamp,
      type: 'LOBBY_UPDATED',
      payload: params.payload,
    };
  }
  if (
    !('city' in params.payload) ||
    params.turnId !== params.payload.turn.turnId ||
    (params.type === 'MATCH_FINISHED') !== (params.payload.room.status === 'finished')
  ) {
    throw new TechEmpireError('INVALID_ACTION', 'Inconsistent snapshot event header');
  }
  return {
    schemaVersion: 1,
    eventId: params.eventId,
    roomId: params.roomId,
    turnId: params.turnId,
    sequence: params.sequence,
    timestamp: params.timestamp,
    type: params.type,
    payload: params.payload,
  };
}

function extractBearerToken(authorizationHeader?: string): string | null {
  if (!authorizationHeader) return null;
  if (!authorizationHeader.startsWith('Bearer ')) {
    throw new TechEmpireError('UNAUTHORIZED', 'Invalid Authorization header format');
  }
  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new TechEmpireError('UNAUTHORIZED', 'Empty bearer token');
  }
  return token;
}

export interface JoinRoomResult {
  session: TechEmpireV1.Session;
  eventsByPlayer: Map<string, TechEmpireV1.Event>;
}

export interface ExecuteActionResult {
  ack: TechEmpireV1.Ack;
  eventsByPlayer: Map<string, TechEmpireV1.Event>;
}

export type RoomEventsListener = (
  roomId: string,
  eventsByPlayer: Map<string, TechEmpireV1.Event>,
) => void;

export interface TechEmpireServiceOptions {
  now?: () => Date;
  onEvents?: RoomEventsListener;
}

export class TechEmpireService {
  private static readonly MAX_SESSION_CACHE_ENTRIES = 4096;
  private readonly now: () => Date;
  private readonly eventListeners = new Set<RoomEventsListener>();
  private readonly sessionCache = new Map<string, PlayerSessionLookup>();

  constructor(
    private readonly repo: TechEmpireRepository,
    options?: TechEmpireServiceOptions,
  ) {
    this.now = options?.now ?? (() => new Date());
    if (options?.onEvents) {
      this.eventListeners.add(options.onEvents);
    }
  }

  private cachePlayerSession(tokenHash: string, lookup: PlayerSessionLookup): void {
    if (this.sessionCache.size >= TechEmpireService.MAX_SESSION_CACHE_ENTRIES) {
      const oldestKey = this.sessionCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.sessionCache.delete(oldestKey);
      }
    }
    this.sessionCache.set(tokenHash, lookup);
  }

  subscribeEvents(listener: RoomEventsListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  private notifyEvents(roomId: string, eventsByPlayer: Map<string, TechEmpireV1.Event>): void {
    if (eventsByPlayer.size === 0) return;
    for (const listener of this.eventListeners) {
      listener(roomId, eventsByPlayer);
    }
  }

  private resolveOptionalUserId(authorizationHeader?: string): string | null {
    const bearer = extractBearerToken(authorizationHeader);
    if (!bearer) return null;
    if (bearer.startsWith(ROOM_SESSION_PREFIX)) {
      throw new TechEmpireError(
        'UNAUTHORIZED',
        'Room session token cannot be used as account auth token',
      );
    }
    const payload = verifyAuthToken(bearer);
    if (!payload) {
      throw new TechEmpireError('UNAUTHORIZED', 'Invalid or expired account auth token');
    }
    return payload.sub;
  }

  async verifyRoomSessionToken(
    roomSessionToken: string,
    expectedRoomId?: string,
  ): Promise<{ roomId: string; playerId: string }> {
    if (!roomSessionToken || !roomSessionToken.startsWith(ROOM_SESSION_PREFIX)) {
      throw new TechEmpireError('UNAUTHORIZED', 'Invalid room session token');
    }
    const tokenHash = hashRoomSessionToken(roomSessionToken);
    let session = this.sessionCache.get(tokenHash) ?? null;
    if (!session) {
      session = await this.repo.findPlayerSessionByTokenHash(tokenHash);
      if (!session) {
        throw new TechEmpireError('UNAUTHORIZED', 'Unknown room session token');
      }
      this.cachePlayerSession(tokenHash, session);
    }
    if (Date.parse(session.sessionExpiresAt) <= this.now().getTime()) {
      this.sessionCache.delete(tokenHash);
      throw new TechEmpireError('UNAUTHORIZED', 'Room session token has expired');
    }
    if (expectedRoomId && session.roomId !== expectedRoomId) {
      throw new TechEmpireError('UNAUTHORIZED', 'Room session token does not match room');
    }
    return { roomId: session.roomId, playerId: session.playerId };
  }

  private async generateUniqueRoomCode(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const code = generateRoomCode();
      const existing = await this.repo.findRoomByCode(code);
      if (!existing) return code;
    }
    throw new TechEmpireError('INVALID_ACTION', 'Unable to allocate unique room code');
  }

  async createRoom(
    rawInput: unknown,
    optionalAuthHeader?: string,
    overrideSeed?: string,
  ): Promise<TechEmpireV1.Session> {
    assertSchemaVersion(rawInput);
    const parsed = TechEmpireV1.CreateRoom.safeParse(rawInput);
    if (!parsed.success) {
      throw new TechEmpireError('INVALID_ACTION', 'Invalid CreateRoom payload');
    }

    const userId = this.resolveOptionalUserId(optionalAuthHeader);
    const nowDate = this.now();
    const nowIso = nowDate.toISOString();
    const roomId = `r_${randomUUID().slice(0, 12)}`;
    const roomCode = await this.generateUniqueRoomCode();
    const hostPlayerId = `p_${randomUUID().slice(0, 12)}`;
    const roomSessionToken = createRoomSessionToken();
    const sessionTokenHash = hashRoomSessionToken(roomSessionToken);
    const sessionExpiresAt = new Date(nowDate.getTime() + ROOM_SESSION_TTL_MS).toISOString();

    const aggregate = createInitialRoomAggregate({
      roomId,
      roomCode,
      hostPlayerId,
      userId,
      sessionTokenHash,
      sessionExpiresAt,
      input: parsed.data,
      nowIso,
      seed: overrideSeed,
    });

    const initialState = buildStateForPlayer(aggregate, hostPlayerId, nowIso);
    await this.repo.createRoom(aggregate, initialState);
    this.cachePlayerSession(sessionTokenHash, {
      roomId,
      playerId: hostPlayerId,
      sessionExpiresAt,
    });

    return {
      roomSessionToken,
      state: initialState,
    };
  }

  async joinRoom(
    rawRoomCode: string,
    rawInput: unknown,
    optionalAuthHeader?: string,
  ): Promise<JoinRoomResult> {
    const normalizedCode = rawRoomCode.trim().toUpperCase();
    const parsedParams = TechEmpireV1.RoomParams.safeParse({ roomCode: normalizedCode });
    if (!parsedParams.success) {
      throw new TechEmpireError('ROOM_NOT_FOUND', 'Invalid room code format');
    }

    assertSchemaVersion(rawInput);
    const parsed = TechEmpireV1.JoinRoom.safeParse(rawInput);
    if (!parsed.success) {
      throw new TechEmpireError('INVALID_ACTION', 'Invalid JoinRoom payload');
    }

    const userId = this.resolveOptionalUserId(optionalAuthHeader);
    const roomId = this.repo.findRoomIdByCode
      ? await this.repo.findRoomIdByCode(parsedParams.data.roomCode)
      : ((await this.repo.findRoomByCode(parsedParams.data.roomCode))?.room.roomId ?? null);
    if (!roomId) {
      throw new TechEmpireError('ROOM_NOT_FOUND', 'Room not found');
    }

    const nowDate = this.now();
    const nowIso = nowDate.toISOString();
    const playerId = `p_${randomUUID().slice(0, 12)}`;
    const roomSessionToken = createRoomSessionToken();
    const sessionTokenHash = hashRoomSessionToken(roomSessionToken);
    const sessionExpiresAt = new Date(nowDate.getTime() + ROOM_SESSION_TTL_MS).toISOString();

    const result = await this.repo.withRoomTransaction(
      roomId,
      async (tx) => {
        addPlayerToRoom({
          aggregate: tx.aggregate,
          playerId,
          userId,
          sessionTokenHash,
          sessionExpiresAt,
          input: parsed.data,
          nowIso,
        });

        const snapshotsByPlayerId = new Map<string, TechEmpireV1.State>();
        const eventsByPlayer = new Map<string, TechEmpireV1.Event>();
        const projection = createBroadcastProjection(tx.aggregate);

        for (const member of tx.aggregate.players) {
          member.lastSequence += 1;
          const memberState = buildStateForPlayer(tx.aggregate, member.playerId, nowIso, projection);
          snapshotsByPlayerId.set(member.playerId, memberState);

          if (memberState.room.status === 'waiting') {
            const eventId = `${tx.aggregate.room.roomId}_evt_${tx.aggregate.nextEventSeq}`;
            tx.aggregate.nextEventSeq += 1;
            const event = buildValidatedEvent({
              eventId,
              roomId: tx.aggregate.room.roomId,
              turnId: 'lobby',
              sequence: member.lastSequence,
              timestamp: nowIso,
              type: 'LOBBY_UPDATED',
              payload: memberState,
            });
            eventsByPlayer.set(member.playerId, event);
          }
        }

        await tx.save({
          aggregate: tx.aggregate,
          snapshotsByPlayerId,
          hints: {
            dirtyPlayerIds: 'all',
            insertPlayers: true,
            dirtyCityOwnerIds: [],
            marketOrdersDirty: false,
            persistSnapshots: false,
            roomMetaDirty: false,
          },
        });

        const joinedState = snapshotsByPlayerId.get(playerId)!;
        return {
          session: {
            roomSessionToken,
            state: joinedState,
          },
          eventsByPlayer,
        };
      },
      { loadCities: 'none' },
    );

    this.cachePlayerSession(sessionTokenHash, {
      roomId,
      playerId,
      sessionExpiresAt,
    });
    this.notifyEvents(roomId, result.eventsByPlayer);
    return result;
  }

  async getRoomState(roomId: string, authorizationHeader?: string): Promise<TechEmpireV1.State> {
    const token = extractBearerToken(authorizationHeader);
    if (!token) {
      throw new TechEmpireError('UNAUTHORIZED', 'Missing roomSessionToken');
    }
    return this.getRoomStateByToken(roomId, token);
  }

  async getRoomStateByToken(roomId: string, roomSessionToken: string): Promise<TechEmpireV1.State> {
    const { playerId } = await this.verifyRoomSessionToken(roomSessionToken, roomId);
    const aggregate = this.repo.findRoomForPlayer
      ? await this.repo.findRoomForPlayer(roomId, playerId)
      : await this.repo.findRoomById(roomId);
    if (!aggregate) {
      throw new TechEmpireError('ROOM_NOT_FOUND', 'Room not found');
    }
    return buildStateForPlayer(aggregate, playerId, this.now().toISOString());
  }

  async resumeRoom(roomSessionToken: string, rawResume: unknown): Promise<TechEmpireV1.State> {
    assertSchemaVersion(rawResume);
    const parsed = TechEmpireV1.Resume.safeParse(rawResume);
    if (!parsed.success) {
      throw new TechEmpireError('INVALID_ACTION', 'Invalid resume request');
    }
    return this.getRoomStateByToken(parsed.data.roomId, roomSessionToken);
  }

  async listActiveTimedRooms(): Promise<ActiveTimedRoom[]> {
    return this.repo.listActiveTimedRooms();
  }

  async getRoomTurnTimer(roomId: string): Promise<ActiveTimedRoom | null> {
    const aggregate = await this.repo.findRoomById(roomId);
    if (
      !aggregate ||
      aggregate.room.status !== 'playing' ||
      aggregate.turnPhase !== 'planning' ||
      !aggregate.turnEndsAt
    ) {
      return null;
    }
    return {
      roomId: aggregate.room.roomId,
      currentTurnId: aggregate.currentTurnId,
      turnEndsAt: aggregate.turnEndsAt,
    };
  }

  async executeAction(roomSessionToken: string, rawAction: unknown): Promise<ExecuteActionResult> {
    const rawActionId =
      typeof rawAction === 'object' &&
      rawAction !== null &&
      'actionId' in rawAction &&
      typeof (rawAction as { actionId?: unknown }).actionId === 'string'
        ? (rawAction as { actionId: string }).actionId
        : undefined;
    const validUuidActionId =
      rawActionId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawActionId)
        ? rawActionId
        : undefined;

    try {
      assertSchemaVersion(rawAction, validUuidActionId);
      const parsed = TechEmpireV1.Action.safeParse(rawAction);
      if (!parsed.success) {
        throw new TechEmpireError('INVALID_ACTION', 'Invalid action payload', validUuidActionId);
      }
      const action = parsed.data;
      const { roomId, playerId } = await this.verifyRoomSessionToken(
        roomSessionToken,
        action.roomId,
      );
      const payloadHash = computeActionPayloadHash(action);
      const nowIso = this.now().toISOString();

      const txOptions: RoomTransactionOptions =
        action.type === 'SET_READY' || action.type === 'START_GAME'
          ? { loadCities: 'none' }
          : action.type === 'END_TURN'
            ? { loadCities: { onlyPlayerId: playerId } }
            : { loadCities: 'all' };

      const result = await this.repo.withRoomTransaction(
        roomId,
        async (tx) => {
          const existingAction = await tx.findAction(playerId, action.actionId);
          if (existingAction) {
            if (existingAction.payloadHash === payloadHash) {
              return {
                ack: TechEmpireV1.Ack.parse({
                  success: true,
                  actionId: action.actionId,
                  sequence: existingAction.resultSequence,
                }),
                eventsByPlayer: new Map<string, TechEmpireV1.Event>(),
              };
            }
            throw new TechEmpireError(
              'DUPLICATE_ACTION',
              'Action ID was already used with a different payload',
              action.actionId,
            );
          }

          if (
            action.type === 'END_TURN' &&
            tx.aggregate.room.status === 'playing' &&
            tx.aggregate.turnPhase === 'planning' &&
            action.turnId === tx.aggregate.currentTurnId &&
            tx.aggregate.players.every(
              (p) =>
                p.playerId === playerId || p.endedTurnNumber === tx.aggregate.currentTurnNumber,
            )
          ) {
            await tx.ensureAllCitiesLoaded();
          }

          const effect = applyAction(tx.aggregate, playerId, action, nowIso);
          const snapshotsByPlayerId = new Map<string, TechEmpireV1.State>();
          const eventsByPlayer = new Map<string, TechEmpireV1.Event>();
          const projection = createBroadcastProjection(tx.aggregate);
          const eventTurnId =
            effect.eventType === 'LOBBY_UPDATED' ? 'lobby' : tx.aggregate.currentTurnId;

          for (const recipientId of effect.recipientPlayerIds) {
            const recipient = projection.playerById.get(recipientId);
            if (!recipient) continue;
            recipient.lastSequence += 1;
            const state = buildStateForPlayer(tx.aggregate, recipientId, nowIso, projection);
            snapshotsByPlayerId.set(recipientId, state);

            const eventId = `${tx.aggregate.room.roomId}_evt_${tx.aggregate.nextEventSeq}`;
            tx.aggregate.nextEventSeq += 1;

            const event = buildValidatedEvent({
              eventId,
              roomId: tx.aggregate.room.roomId,
              turnId: eventTurnId,
              sequence: recipient.lastSequence,
              timestamp: nowIso,
              type: effect.eventType,
              payload: state,
            });
            eventsByPlayer.set(recipientId, event);
          }

          const actor = projection.playerById.get(playerId)!;
          const actionRecord: StoredActionRecord = {
            id: randomUUID(),
            roomId,
            playerId,
            actionId: action.actionId,
            turnId: action.turnId,
            actionType: action.type,
            payloadHash,
            payloadJson: action.payload as Record<string, unknown>,
            resultSequence: actor.lastSequence,
            createdAt: nowIso,
          };

          const saveHints: RoomSaveHints = (() => {
            switch (action.type) {
              case 'SET_READY':
                return {
                  dirtyPlayerIds: 'all',
                  insertPlayers: false,
                  dirtyCityOwnerIds: [],
                  marketOrdersDirty: false,
                  persistSnapshots: false,
                  roomMetaDirty: false,
                };
              case 'START_GAME':
                return {
                  dirtyPlayerIds: 'all',
                  insertPlayers: false,
                  dirtyCityOwnerIds: 'all',
                  insertCities: true,
                  marketOrdersDirty: false,
                  persistSnapshots: true,
                  roomMetaDirty: true,
                };
              case 'BUILD':
              case 'RESEARCH':
                return {
                  dirtyPlayerIds: 'all',
                  insertPlayers: false,
                  dirtyCityOwnerIds: [playerId],
                  insertCities: false,
                  marketOrdersDirty: false,
                  persistSnapshots: false,
                  roomMetaDirty: true,
                };
              case 'PLACE_ORDER': {
                const touchedCities = new Set<string>([playerId]);
                for (const trade of effect.trades) {
                  touchedCities.add(trade.buyerPlayerId);
                  touchedCities.add(trade.sellerPlayerId);
                }
                return {
                  dirtyPlayerIds: 'all',
                  insertPlayers: false,
                  dirtyCityOwnerIds: Array.from(touchedCities),
                  insertCities: false,
                  marketOrdersDirty: true,
                  persistSnapshots: false,
                  roomMetaDirty: true,
                };
              }
              case 'END_TURN':
                if (effect.turnResolved) {
                  return {
                    dirtyPlayerIds: 'all',
                    insertPlayers: false,
                    dirtyCityOwnerIds: 'all',
                    insertCities: false,
                    marketOrdersDirty: false,
                    persistSnapshots: true,
                    roomMetaDirty: true,
                  };
                }
                return {
                  dirtyPlayerIds: [playerId],
                  insertPlayers: false,
                  dirtyCityOwnerIds: [],
                  marketOrdersDirty: false,
                  persistSnapshots: false,
                  roomMetaDirty: false,
                };
            }
          })();

          await tx.save({
            aggregate: tx.aggregate,
            snapshotsByPlayerId,
            actionRecord,
            trades: effect.trades,
            hints: saveHints,
          });

          return {
            ack: {
              success: true as const,
              actionId: action.actionId,
              sequence: actor.lastSequence,
            },
            eventsByPlayer,
          };
        },
        txOptions,
      );

      this.notifyEvents(roomId, result.eventsByPlayer);
      return result;
    } catch (err) {
      if (err instanceof TechEmpireError) {
        return {
          ack: {
            success: false as const,
            error: err.toFailure(),
          },
          eventsByPlayer: new Map<string, TechEmpireV1.Event>(),
        };
      }
      throw err;
    }
  }

  async forceResolveTurn(
    roomId: string,
    expectedTurnId?: string,
  ): Promise<Map<string, TechEmpireV1.Event>> {
    const nowIso = this.now().toISOString();
    const eventsByPlayer = await this.repo.withRoomTransaction(roomId, async (tx) => {
      if (tx.aggregate.room.status !== 'playing') {
        return new Map<string, TechEmpireV1.Event>();
      }
      if (expectedTurnId && tx.aggregate.currentTurnId !== expectedTurnId) {
        return new Map<string, TechEmpireV1.Event>();
      }

      const resolvedStatus = resolveTurnTick(tx.aggregate, nowIso);

      const snapshotsByPlayerId = new Map<string, TechEmpireV1.State>();
      const nextEvents = new Map<string, TechEmpireV1.Event>();
      const projection = createBroadcastProjection(tx.aggregate);
      const eventType: TechEmpireV1.Event['type'] =
        resolvedStatus === 'finished' ? 'MATCH_FINISHED' : 'STATE_UPDATED';

      for (const member of tx.aggregate.players) {
        member.lastSequence += 1;
        const state = buildStateForPlayer(tx.aggregate, member.playerId, nowIso, projection);
        snapshotsByPlayerId.set(member.playerId, state);

        const eventId = `${tx.aggregate.room.roomId}_evt_${tx.aggregate.nextEventSeq}`;
        tx.aggregate.nextEventSeq += 1;
        const event = buildValidatedEvent({
          eventId,
          roomId: tx.aggregate.room.roomId,
          turnId: tx.aggregate.currentTurnId,
          sequence: member.lastSequence,
          timestamp: nowIso,
          type: eventType,
          payload: state,
        });
        nextEvents.set(member.playerId, event);
      }

      await tx.save({
        aggregate: tx.aggregate,
        snapshotsByPlayerId,
        hints: {
          dirtyPlayerIds: 'all',
          insertPlayers: false,
          dirtyCityOwnerIds: 'all',
          insertCities: false,
          marketOrdersDirty: false,
          persistSnapshots: true,
          roomMetaDirty: true,
        },
      });

      return nextEvents;
    });

    this.notifyEvents(roomId, eventsByPlayer);
    return eventsByPlayer;
  }

  async setPlayerConnectionStatus(
    roomId: string,
    playerId: string,
    connectionStatus: TechEmpireV1.Player['connectionStatus'],
  ): Promise<Map<string, TechEmpireV1.Event>> {
    const nowIso = this.now().toISOString();
    const eventsByPlayer = await this.repo.withRoomTransaction(roomId, async (tx) => {
      const target = tx.aggregate.players.find((p) => p.playerId === playerId);
      if (!target) {
        return new Map<string, TechEmpireV1.Event>();
      }
      target.lastSeenAt = nowIso;
      if (target.connectionStatus === connectionStatus) {
        return new Map<string, TechEmpireV1.Event>();
      }
      target.connectionStatus = connectionStatus;
      tx.aggregate.updatedAt = nowIso;

      const snapshotsByPlayerId = new Map<string, TechEmpireV1.State>();
      const nextEvents = new Map<string, TechEmpireV1.Event>();
      const projection = createBroadcastProjection(tx.aggregate);
      const eventType: TechEmpireV1.Event['type'] =
        tx.aggregate.room.status === 'waiting'
          ? 'LOBBY_UPDATED'
          : tx.aggregate.room.status === 'finished'
            ? 'MATCH_FINISHED'
            : 'STATE_UPDATED';
      const eventTurnId = eventType === 'LOBBY_UPDATED' ? 'lobby' : tx.aggregate.currentTurnId;

      for (const member of tx.aggregate.players) {
        member.lastSequence += 1;
        const state = buildStateForPlayer(tx.aggregate, member.playerId, nowIso, projection);
        snapshotsByPlayerId.set(member.playerId, state);

        const eventId = `${tx.aggregate.room.roomId}_evt_${tx.aggregate.nextEventSeq}`;
        tx.aggregate.nextEventSeq += 1;
        const event = buildValidatedEvent({
          eventId,
          roomId: tx.aggregate.room.roomId,
          turnId: eventTurnId,
          sequence: member.lastSequence,
          timestamp: nowIso,
          type: eventType,
          payload: state,
        });
        nextEvents.set(member.playerId, event);
      }

      await tx.save({
        aggregate: tx.aggregate,
        snapshotsByPlayerId,
        hints: {
          dirtyPlayerIds: 'all',
          insertPlayers: false,
          dirtyCityOwnerIds: [],
          marketOrdersDirty: false,
          persistSnapshots: false,
          roomMetaDirty: false,
        },
      });

      return nextEvents;
    });

    this.notifyEvents(roomId, eventsByPlayer);
    return eventsByPlayer;
  }
}
