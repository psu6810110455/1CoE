import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { TechEmpireV1 } from '@1coe/shared';
import { cloneAggregate } from './tech-empire.engine.js';
import { TechEmpireError } from './tech-empire.errors.js';
import type {
  AwardRecord,
  HistoryPoint,
  MarketState,
  MarketTradeRecord,
  PlayerCityRecord,
  RoomAggregate,
  RoomPlayerRecord,
  StoredActionRecord,
} from './tech-empire.types.js';

export interface PlayerSessionLookup {
  roomId: string;
  playerId: string;
  sessionExpiresAt: string;
}

export interface ActiveTimedRoom {
  roomId: string;
  currentTurnId: string;
  turnEndsAt: string;
}

export interface RoomSaveHints {
  /** Player IDs whose `room_players` row changed. Omit or `'all'` = all players. */
  dirtyPlayerIds?: string[] | 'all';
  /** True when new `room_players` rows may need INSERT (e.g. createRoom/joinRoom); false uses lean UPDATE. */
  insertPlayers?: boolean;
  /** Owner player IDs whose `cities` row changed. Omit or `'all'` = all cities; `[]` = skip cities write. */
  dirtyCityOwnerIds?: string[] | 'all';
  /** True when new `cities` rows may need INSERT (e.g. START_GAME); false uses lean UPDATE skipping static map_json. */
  insertCities?: boolean;
  /** True only when `market_orders` / `market_trades` changed (PLACE_ORDER). */
  marketOrdersDirty?: boolean;
  /** True to persist `room_snapshots` checkpoint rows in a single batch query. Default: true when hints omitted. */
  persistSnapshots?: boolean;
  /** False when only `nextEventSeq` and `updated_at` changed on `rooms` (avoids rewriting full market_json/leaderboard). */
  roomMetaDirty?: boolean;
}

export interface RoomTransactionOptions {
  /** Controls which `cities` rows are loaded initially inside `withRoomTransaction`. */
  loadCities?: 'all' | 'none' | { onlyPlayerId: string };
}

export interface RoomTransactionContext {
  aggregate: RoomAggregate;
  ensureAllCitiesLoaded(): Promise<void>;
  findAction(playerId: string, actionId: string): Promise<StoredActionRecord | null>;
  save(params: {
    aggregate: RoomAggregate;
    snapshotsByPlayerId: Map<string, TechEmpireV1.State>;
    actionRecord?: StoredActionRecord;
    trades?: MarketTradeRecord[];
    hints?: RoomSaveHints;
  }): Promise<void>;
}

export interface TechEmpireRepository {
  createRoom(aggregate: RoomAggregate, initialSnapshot: TechEmpireV1.State): Promise<void>;
  findRoomByCode(roomCode: string): Promise<RoomAggregate | null>;
  findRoomIdByCode?(roomCode: string): Promise<string | null>;
  findRoomById(roomId: string): Promise<RoomAggregate | null>;
  findRoomForPlayer?(roomId: string, playerId: string): Promise<RoomAggregate | null>;
  findPlayerSessionByTokenHash(tokenHash: string): Promise<PlayerSessionLookup | null>;
  listActiveTimedRooms(): Promise<ActiveTimedRoom[]>;
  getLatestSnapshot(roomId: string, playerId: string): Promise<TechEmpireV1.State | null>;
  withRoomTransaction<T>(
    roomId: string,
    fn: (tx: RoomTransactionContext) => Promise<T>,
    options?: RoomTransactionOptions,
  ): Promise<T>;
}

interface StoredMarketMeta {
  prices: MarketState['prices'];
  openOrders: MarketState['openOrders'];
  npcQuotes: MarketState['npcQuotes'];
  nextOrderSeq?: number;
  nextBuildingSeq?: number;
  nextEventSeq?: number;
  leaderboard?: TechEmpireV1.Score[];
}

export class MemoryTechEmpireRepository implements TechEmpireRepository {
  private readonly roomsById = new Map<string, RoomAggregate>();
  private readonly roomIdByCode = new Map<string, string>();
  private readonly sessionByTokenHash = new Map<string, PlayerSessionLookup>();
  private readonly actionsByKey = new Map<string, StoredActionRecord>();
  private readonly snapshotsByPlayerKey = new Map<string, TechEmpireV1.State>();
  private readonly tradesByRoom = new Map<string, MarketTradeRecord[]>();
  private readonly locks = new Map<string, Promise<void>>();

  private actionKey(roomId: string, playerId: string, actionId: string): string {
    return `${roomId}:${playerId}:${actionId}`;
  }

  private playerKey(roomId: string, playerId: string): string {
    return `${roomId}:${playerId}`;
  }

  async createRoom(aggregate: RoomAggregate, initialSnapshot: TechEmpireV1.State): Promise<void> {
    if (this.roomIdByCode.has(aggregate.room.roomCode)) {
      throw new TechEmpireError('INVALID_ACTION', 'Room code already exists');
    }
    const copy = cloneAggregate(aggregate);
    this.roomsById.set(copy.room.roomId, copy);
    this.roomIdByCode.set(copy.room.roomCode, copy.room.roomId);
    for (const player of copy.players) {
      this.sessionByTokenHash.set(player.sessionTokenHash, {
        roomId: copy.room.roomId,
        playerId: player.playerId,
        sessionExpiresAt: player.sessionExpiresAt,
      });
      this.snapshotsByPlayerKey.set(
        this.playerKey(copy.room.roomId, player.playerId),
        initialSnapshot,
      );
    }
  }

  async findRoomByCode(roomCode: string): Promise<RoomAggregate | null> {
    const roomId = this.roomIdByCode.get(roomCode.toUpperCase());
    if (!roomId) return null;
    const room = this.roomsById.get(roomId);
    return room ? cloneAggregate(room) : null;
  }

  async findRoomIdByCode(roomCode: string): Promise<string | null> {
    return this.roomIdByCode.get(roomCode.toUpperCase()) ?? null;
  }

  async findRoomById(roomId: string): Promise<RoomAggregate | null> {
    const room = this.roomsById.get(roomId);
    return room ? cloneAggregate(room) : null;
  }

  async findRoomForPlayer(roomId: string, _playerId: string): Promise<RoomAggregate | null> {
    return this.findRoomById(roomId);
  }

  async findPlayerSessionByTokenHash(tokenHash: string): Promise<PlayerSessionLookup | null> {
    const found = this.sessionByTokenHash.get(tokenHash);
    return found ? { ...found } : null;
  }

  async listActiveTimedRooms(): Promise<ActiveTimedRoom[]> {
    const active: ActiveTimedRoom[] = [];
    for (const room of this.roomsById.values()) {
      if (
        room.room.status === 'playing' &&
        room.turnPhase === 'planning' &&
        room.turnEndsAt !== null
      ) {
        active.push({
          roomId: room.room.roomId,
          currentTurnId: room.currentTurnId,
          turnEndsAt: room.turnEndsAt,
        });
      }
    }
    return active;
  }

  async getLatestSnapshot(roomId: string, playerId: string): Promise<TechEmpireV1.State | null> {
    const snap = this.snapshotsByPlayerKey.get(this.playerKey(roomId, playerId));
    return snap ? structuredClone(snap) : null;
  }

  async withRoomTransaction<T>(
    roomId: string,
    fn: (tx: RoomTransactionContext) => Promise<T>,
    _options?: RoomTransactionOptions,
  ): Promise<T> {
    const prev = this.locks.get(roomId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nextChain = prev.then(() => gate);
    this.locks.set(roomId, nextChain);

    await prev;
    try {
      const stored = this.roomsById.get(roomId);
      if (!stored) {
        throw new TechEmpireError('ROOM_NOT_FOUND', 'Room not found');
      }

      // Work on a single fast structural clone so any thrown error leaves committed state untouched.
      const workingAggregate = cloneAggregate(stored);
      let committedAggregate: RoomAggregate | null = null;
      let committedSnapshots: Map<string, TechEmpireV1.State> | null = null;
      let committedAction: StoredActionRecord | undefined;
      let committedTrades: MarketTradeRecord[] = [];

      const tx: RoomTransactionContext = {
        aggregate: workingAggregate,
        ensureAllCitiesLoaded: async () => undefined,
        findAction: async (playerId, actionId) => {
          return this.actionsByKey.get(this.actionKey(roomId, playerId, actionId)) ?? null;
        },
        save: async ({ aggregate, snapshotsByPlayerId, actionRecord, trades }) => {
          // workingAggregate is already exclusively owned by this transaction; avoid redundant re-cloning.
          committedAggregate =
            aggregate === workingAggregate ? aggregate : cloneAggregate(aggregate);
          committedSnapshots = snapshotsByPlayerId;
          committedAction = actionRecord;
          committedTrades = trades ?? [];
        },
      };

      const result = await fn(tx);

      if (committedAggregate) {
        const finalAgg: RoomAggregate = committedAggregate;
        this.roomsById.set(roomId, finalAgg);
        for (const player of finalAgg.players) {
          this.sessionByTokenHash.set(player.sessionTokenHash, {
            roomId,
            playerId: player.playerId,
            sessionExpiresAt: player.sessionExpiresAt,
          });
        }
        if (committedSnapshots) {
          const finalSnaps: Map<string, TechEmpireV1.State> = committedSnapshots;
          for (const [pid, snap] of finalSnaps.entries()) {
            this.snapshotsByPlayerKey.set(this.playerKey(roomId, pid), snap);
          }
        }
        if (committedAction) {
          this.actionsByKey.set(
            this.actionKey(roomId, committedAction.playerId, committedAction.actionId),
            committedAction,
          );
        }
        if (committedTrades.length > 0) {
          const list = this.tradesByRoom.get(roomId) ?? [];
          list.push(...committedTrades);
          this.tradesByRoom.set(roomId, list);
        }
      }

      return result;
    } finally {
      release();
      if (this.locks.get(roomId) === nextChain) {
        this.locks.delete(roomId);
      }
    }
  }
}

export class PostgresTechEmpireRepository implements TechEmpireRepository {
  constructor(private readonly db: Pool) {}

  private serializeMarketMeta(aggregate: RoomAggregate): StoredMarketMeta {
    return {
      prices: aggregate.market.prices,
      openOrders: aggregate.market.openOrders,
      npcQuotes: aggregate.market.npcQuotes,
      nextOrderSeq: aggregate.nextOrderSeq,
      nextBuildingSeq: aggregate.nextBuildingSeq,
      nextEventSeq: aggregate.nextEventSeq,
      leaderboard: aggregate.leaderboard,
    };
  }

  private async loadCitiesWithClient(
    client: PoolClient | Pool,
    roomId: string,
    onlyPlayerId?: string,
  ): Promise<Record<string, PlayerCityRecord>> {
    type CityDbRow = {
      company_id: string;
      owner_player_id: string;
      company_name: string;
      stage: TechEmpireV1.Company['stage'];
      resources_json: TechEmpireV1.ResourceBalances;
      map_json: TechEmpireV1.City['map'];
      buildings_json: TechEmpireV1.Building[];
      employees_json: TechEmpireV1.Employee[];
      research_json: TechEmpireV1.Research;
      net_income_last_turn: number;
      history_json: HistoryPoint[];
    };

    const citiesRes = onlyPlayerId
      ? await client.query<CityDbRow>(
          `SELECT company_id, owner_player_id, company_name, stage, resources_json, map_json,
                  buildings_json, employees_json, research_json, net_income_last_turn, history_json
           FROM cities
           WHERE room_id = $1 AND owner_player_id = $2`,
          [roomId, onlyPlayerId],
        )
      : await client.query<CityDbRow>(
          `SELECT company_id, owner_player_id, company_name, stage, resources_json, map_json,
                  buildings_json, employees_json, research_json, net_income_last_turn, history_json
           FROM cities
           WHERE room_id = $1`,
          [roomId],
        );

    const citiesByPlayerId: Record<string, PlayerCityRecord> = {};
    for (const c of citiesRes.rows) {
      citiesByPlayerId[c.owner_player_id] = {
        city: {
          company: {
            companyId: c.company_id,
            ownerPlayerId: c.owner_player_id,
            name: c.company_name,
            stage: c.stage,
            resources: c.resources_json,
            netIncomeLastTurn: Number(c.net_income_last_turn),
          },
          map: c.map_json,
          buildings: c.buildings_json,
          employees: c.employees_json,
          research: c.research_json,
        },
        history: c.history_json ?? [],
      };
    }
    return citiesByPlayerId;
  }

  private async loadAggregateWithClient(
    client: PoolClient | Pool,
    roomId: string,
    forUpdate: boolean,
    loadCities: RoomTransactionOptions['loadCities'] = 'all',
  ): Promise<{ aggregate: RoomAggregate; allCitiesLoaded: boolean } | null> {
    const lockClause = forUpdate ? ' FOR UPDATE' : '';
    const roomRes = await client.query<{
      room_id: string;
      room_code: string;
      mode: TechEmpireV1.Room['mode'];
      status: TechEmpireV1.Room['status'];
      host_player_id: string;
      max_players: number;
      turn_duration_sec: number;
      max_turns: number;
      current_turn_id: string;
      current_turn_number: number;
      turn_phase: TechEmpireV1.Snapshot['turn']['phase'];
      turn_ends_at: Date | null;
      seed: string;
      market_json: StoredMarketMeta;
      active_events_json: TechEmpireV1.Snapshot['activeEvents'];
      awards_json: AwardRecord[];
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT room_id, room_code, mode, status, host_player_id, max_players, turn_duration_sec,
              max_turns, current_turn_id, current_turn_number, turn_phase, turn_ends_at, seed,
              market_json, active_events_json, awards_json, created_at, updated_at
       FROM rooms
       WHERE room_id = $1${lockClause}`,
      [roomId],
    );

    const r = roomRes.rows[0];
    if (!r) return null;

    const playersRes = await client.query<{
      player_id: string;
      room_id: string;
      user_id: string | null;
      session_token_hash: string;
      session_expires_at: Date;
      display_name: string;
      company_name: string;
      specialization: TechEmpireV1.Player['specialization'] | null;
      is_host: boolean;
      is_ready: boolean;
      ended_turn_number: number;
      connection_status: TechEmpireV1.Player['connectionStatus'];
      last_sequence: number;
      ap_remaining: number;
      ap_max: number;
      score_json: { previousRank?: number };
      joined_at: Date;
      last_seen_at: Date;
    }>(
      `SELECT player_id, room_id, user_id, session_token_hash, session_expires_at,
              display_name, company_name, specialization, is_host, is_ready, ended_turn_number,
              connection_status, last_sequence, ap_remaining, ap_max, score_json, joined_at, last_seen_at
       FROM room_players
       WHERE room_id = $1
       ORDER BY joined_at ASC`,
      [roomId],
    );

    let citiesByPlayerId: Record<string, PlayerCityRecord> = {};
    let allCitiesLoaded = r.status === 'waiting';
    if (r.status !== 'waiting' && loadCities !== 'none') {
      if (typeof loadCities === 'object' && loadCities.onlyPlayerId) {
        citiesByPlayerId = await this.loadCitiesWithClient(client, roomId, loadCities.onlyPlayerId);
        allCitiesLoaded = false;
      } else {
        citiesByPlayerId = await this.loadCitiesWithClient(client, roomId);
        allCitiesLoaded = true;
      }
    }

    const players: RoomPlayerRecord[] = playersRes.rows.map((p, idx) => ({
      playerId: p.player_id,
      roomId: p.room_id,
      userId: p.user_id,
      sessionTokenHash: p.session_token_hash,
      sessionExpiresAt: p.session_expires_at.toISOString(),
      displayName: p.display_name,
      companyName: p.company_name,
      specialization: p.specialization ?? undefined,
      isHost: p.is_host,
      isReady: p.is_ready,
      endedTurnNumber: p.ended_turn_number,
      connectionStatus: p.connection_status,
      lastSequence: p.last_sequence,
      actionPointsRemaining: p.ap_remaining,
      actionPointsMax: p.ap_max,
      previousRank: p.score_json?.previousRank ?? idx + 1,
      joinedAt: p.joined_at.toISOString(),
      lastSeenAt: p.last_seen_at.toISOString(),
    }));

    const marketMeta = r.market_json ?? { prices: [], openOrders: [], npcQuotes: [] };
    return {
      allCitiesLoaded,
      aggregate: {
        room: {
          roomId: r.room_id,
          roomCode: r.room_code,
          mode: r.mode,
          status: r.status,
          hostPlayerId: r.host_player_id,
          maxPlayers: r.max_players,
          turnDurationSec: r.turn_duration_sec,
          maxTurns: r.max_turns,
          createdAt: r.created_at.toISOString(),
        },
        seed: r.seed,
        currentTurnId: r.current_turn_id,
        currentTurnNumber: r.current_turn_number,
        turnPhase: r.turn_phase,
        turnEndsAt: r.turn_ends_at ? r.turn_ends_at.toISOString() : null,
        players,
        citiesByPlayerId,
        market: {
          prices: marketMeta.prices ?? [],
          openOrders: marketMeta.openOrders ?? [],
          npcQuotes: marketMeta.npcQuotes ?? [],
        },
        activeEvents: r.active_events_json ?? [],
        leaderboard: marketMeta.leaderboard ?? [],
        awards: r.awards_json ?? [],
        nextOrderSeq: marketMeta.nextOrderSeq ?? 1,
        nextBuildingSeq: marketMeta.nextBuildingSeq ?? 2,
        nextEventSeq: marketMeta.nextEventSeq ?? 1,
        updatedAt: r.updated_at.toISOString(),
      },
    };
  }

  private async persistAggregateWithClient(
    client: PoolClient,
    aggregate: RoomAggregate,
    snapshotsByPlayerId: Map<string, TechEmpireV1.State>,
    actionRecord?: StoredActionRecord,
    trades?: MarketTradeRecord[],
    hints?: RoomSaveHints,
  ): Promise<void> {
    // 1) Update rooms row (lean jsonb_set when only nextEventSeq + updated_at changed).
    if (hints?.roomMetaDirty === false) {
      await client.query(
        `UPDATE rooms
         SET
           market_json = jsonb_set(
             COALESCE(market_json, '{}'::jsonb),
             '{nextEventSeq}',
             to_jsonb($2::int),
             true
           ),
           updated_at = $3
         WHERE room_id = $1`,
        [aggregate.room.roomId, aggregate.nextEventSeq, aggregate.updatedAt],
      );
    } else {
      await client.query(
        `INSERT INTO rooms (
           room_id, room_code, mode, status, host_player_id, max_players, turn_duration_sec,
           max_turns, current_turn_id, current_turn_number, turn_phase, turn_ends_at, seed,
           market_json, active_events_json, awards_json, created_at, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16::jsonb,$17,$18)
         ON CONFLICT (room_id) DO UPDATE SET
           status = EXCLUDED.status,
           current_turn_id = EXCLUDED.current_turn_id,
           current_turn_number = EXCLUDED.current_turn_number,
           turn_phase = EXCLUDED.turn_phase,
           turn_ends_at = EXCLUDED.turn_ends_at,
           market_json = EXCLUDED.market_json,
           active_events_json = EXCLUDED.active_events_json,
           awards_json = EXCLUDED.awards_json,
           updated_at = EXCLUDED.updated_at`,
        [
          aggregate.room.roomId,
          aggregate.room.roomCode,
          aggregate.room.mode,
          aggregate.room.status,
          aggregate.room.hostPlayerId,
          aggregate.room.maxPlayers,
          aggregate.room.turnDurationSec,
          aggregate.room.maxTurns,
          aggregate.currentTurnId,
          aggregate.currentTurnNumber,
          aggregate.turnPhase,
          aggregate.turnEndsAt,
          aggregate.seed,
          JSON.stringify(this.serializeMarketMeta(aggregate)),
          JSON.stringify(aggregate.activeEvents),
          JSON.stringify(aggregate.awards),
          aggregate.room.createdAt,
          aggregate.updatedAt,
        ],
      );
    }

    // 2) Persist only dirty room_players in a single query (direct UPDATE for 1 row, UNNEST batch for N rows).
    const playersToSave =
      !hints || hints.dirtyPlayerIds === undefined || hints.dirtyPlayerIds === 'all'
        ? aggregate.players
        : (() => {
            const dirtySet = new Set(hints.dirtyPlayerIds);
            return aggregate.players.filter((p) => dirtySet.has(p.playerId));
          })();

    if (playersToSave.length > 0) {
      const insertPlayers = !hints || hints.insertPlayers === true;
      if (insertPlayers) {
        await client.query(
          `INSERT INTO room_players (
             player_id, room_id, user_id, session_token_hash, session_expires_at,
             display_name, company_name, specialization, is_host, is_ready, ended_turn_number,
             connection_status, last_sequence, ap_remaining, ap_max, score_json, joined_at, last_seen_at
           )
           SELECT
             v.player_id, $2::text, v.user_id, v.session_token_hash, v.session_expires_at,
             v.display_name, v.company_name, v.specialization, v.is_host, v.is_ready, v.ended_turn_number,
             v.connection_status, v.last_sequence, v.ap_remaining, v.ap_max, v.score_json, v.joined_at, v.last_seen_at
           FROM UNNEST(
             $1::text[], $3::uuid[], $4::text[], $5::timestamptz[],
             $6::text[], $7::text[], $8::text[], $9::boolean[], $10::boolean[], $11::smallint[],
             $12::text[], $13::int4[], $14::smallint[], $15::smallint[], $16::jsonb[],
             $17::timestamptz[], $18::timestamptz[]
           ) AS v(
             player_id, user_id, session_token_hash, session_expires_at,
             display_name, company_name, specialization, is_host, is_ready, ended_turn_number,
             connection_status, last_sequence, ap_remaining, ap_max, score_json, joined_at, last_seen_at
           )
           ON CONFLICT (player_id) DO UPDATE SET
             is_ready = EXCLUDED.is_ready,
             ended_turn_number = EXCLUDED.ended_turn_number,
             connection_status = EXCLUDED.connection_status,
             last_sequence = EXCLUDED.last_sequence,
             ap_remaining = EXCLUDED.ap_remaining,
             ap_max = EXCLUDED.ap_max,
             score_json = EXCLUDED.score_json,
             last_seen_at = EXCLUDED.last_seen_at`,
          [
            playersToSave.map((p) => p.playerId),
            aggregate.room.roomId,
            playersToSave.map((p) => p.userId),
            playersToSave.map((p) => p.sessionTokenHash),
            playersToSave.map((p) => p.sessionExpiresAt),
            playersToSave.map((p) => p.displayName),
            playersToSave.map((p) => p.companyName),
            playersToSave.map((p) => p.specialization ?? null),
            playersToSave.map((p) => p.isHost),
            playersToSave.map((p) => p.isReady),
            playersToSave.map((p) => p.endedTurnNumber),
            playersToSave.map((p) => p.connectionStatus),
            playersToSave.map((p) => p.lastSequence),
            playersToSave.map((p) => p.actionPointsRemaining),
            playersToSave.map((p) => p.actionPointsMax),
            playersToSave.map((p) => JSON.stringify({ previousRank: p.previousRank })),
            playersToSave.map((p) => p.joinedAt),
            playersToSave.map((p) => p.lastSeenAt),
          ],
        );
      } else if (playersToSave.length === 1) {
        const p = playersToSave[0]!;
        await client.query(
          `UPDATE room_players
           SET
             is_ready = $2,
             ended_turn_number = $3,
             connection_status = $4,
             last_sequence = $5,
             ap_remaining = $6,
             ap_max = $7,
             score_json = $8::jsonb,
             last_seen_at = $9
           WHERE player_id = $1`,
          [
            p.playerId,
            p.isReady,
            p.endedTurnNumber,
            p.connectionStatus,
            p.lastSequence,
            p.actionPointsRemaining,
            p.actionPointsMax,
            JSON.stringify({ previousRank: p.previousRank }),
            p.lastSeenAt,
          ],
        );
      } else {
        await client.query(
          `UPDATE room_players AS rp
           SET
             is_ready = v.is_ready,
             ended_turn_number = v.ended_turn_number,
             connection_status = v.connection_status,
             last_sequence = v.last_sequence,
             ap_remaining = v.ap_remaining,
             ap_max = v.ap_max,
             score_json = v.score_json,
             last_seen_at = v.last_seen_at
           FROM UNNEST(
             $1::text[], $2::boolean[], $3::smallint[], $4::text[],
             $5::int4[], $6::smallint[], $7::smallint[], $8::jsonb[], $9::timestamptz[]
           ) AS v(
             player_id, is_ready, ended_turn_number, connection_status,
             last_sequence, ap_remaining, ap_max, score_json, last_seen_at
           )
           WHERE rp.player_id = v.player_id`,
          [
            playersToSave.map((p) => p.playerId),
            playersToSave.map((p) => p.isReady),
            playersToSave.map((p) => p.endedTurnNumber),
            playersToSave.map((p) => p.connectionStatus),
            playersToSave.map((p) => p.lastSequence),
            playersToSave.map((p) => p.actionPointsRemaining),
            playersToSave.map((p) => p.actionPointsMax),
            playersToSave.map((p) => JSON.stringify({ previousRank: p.previousRank })),
            playersToSave.map((p) => p.lastSeenAt),
          ],
        );
      }
    }

    // 3) Persist only dirty cities in a single query (skipping static map_json on updates).
    const citiesToSave: Array<[string, PlayerCityRecord]> =
      !hints || hints.dirtyCityOwnerIds === undefined || hints.dirtyCityOwnerIds === 'all'
        ? Object.entries(aggregate.citiesByPlayerId)
        : hints.dirtyCityOwnerIds
            .map((ownerId): [string, PlayerCityRecord] | null => {
              const rec = aggregate.citiesByPlayerId[ownerId];
              return rec ? [ownerId, rec] : null;
            })
            .filter((entry): entry is [string, PlayerCityRecord] => entry !== null);

    if (citiesToSave.length > 0) {
      const insertCities = !hints || hints.insertCities === true;
      if (insertCities) {
        await client.query(
          `INSERT INTO cities (
             company_id, room_id, owner_player_id, company_name, stage,
             resources_json, map_json, buildings_json, employees_json, research_json,
             net_income_last_turn, history_json, updated_at
           )
           SELECT
             v.company_id, $2::text, v.owner_player_id, v.company_name, v.stage,
             v.resources_json, v.map_json, v.buildings_json, v.employees_json, v.research_json,
             v.net_income_last_turn, v.history_json, $13::timestamptz
           FROM UNNEST(
             $1::text[], $3::text[], $4::text[], $5::text[],
             $6::jsonb[], $7::jsonb[], $8::jsonb[], $9::jsonb[], $10::jsonb[],
             $11::float8[], $12::jsonb[]
           ) AS v(
             company_id, owner_player_id, company_name, stage,
             resources_json, map_json, buildings_json, employees_json, research_json,
             net_income_last_turn, history_json
           )
           ON CONFLICT (room_id, owner_player_id) DO UPDATE SET
             stage = EXCLUDED.stage,
             resources_json = EXCLUDED.resources_json,
             map_json = EXCLUDED.map_json,
             buildings_json = EXCLUDED.buildings_json,
             employees_json = EXCLUDED.employees_json,
             research_json = EXCLUDED.research_json,
             net_income_last_turn = EXCLUDED.net_income_last_turn,
             history_json = EXCLUDED.history_json,
             updated_at = EXCLUDED.updated_at`,
          [
            citiesToSave.map(([, rec]) => rec.city.company.companyId),
            aggregate.room.roomId,
            citiesToSave.map(([ownerId]) => ownerId),
            citiesToSave.map(([, rec]) => rec.city.company.name),
            citiesToSave.map(([, rec]) => rec.city.company.stage),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.company.resources)),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.map)),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.buildings)),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.employees)),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.research)),
            citiesToSave.map(([, rec]) => rec.city.company.netIncomeLastTurn),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.history)),
            aggregate.updatedAt,
          ],
        );
      } else if (citiesToSave.length === 1) {
        const [ownerPlayerId, cityRec] = citiesToSave[0]!;
        const c = cityRec.city;
        await client.query(
          `UPDATE cities
           SET
             stage = $3,
             resources_json = $4::jsonb,
             buildings_json = $5::jsonb,
             employees_json = $6::jsonb,
             research_json = $7::jsonb,
             net_income_last_turn = $8,
             history_json = $9::jsonb,
             updated_at = $10
           WHERE room_id = $1 AND owner_player_id = $2`,
          [
            aggregate.room.roomId,
            ownerPlayerId,
            c.company.stage,
            JSON.stringify(c.company.resources),
            JSON.stringify(c.buildings),
            JSON.stringify(c.employees),
            JSON.stringify(c.research),
            c.company.netIncomeLastTurn,
            JSON.stringify(cityRec.history),
            aggregate.updatedAt,
          ],
        );
      } else {
        await client.query(
          `UPDATE cities AS c
           SET
             stage = v.stage,
             resources_json = v.resources_json,
             buildings_json = v.buildings_json,
             employees_json = v.employees_json,
             research_json = v.research_json,
             net_income_last_turn = v.net_income_last_turn,
             history_json = v.history_json,
             updated_at = $2::timestamptz
           FROM UNNEST(
             $3::text[], $4::text[], $5::jsonb[], $6::jsonb[],
             $7::jsonb[], $8::jsonb[], $9::float8[], $10::jsonb[]
           ) AS v(
             owner_player_id, stage, resources_json, buildings_json,
             employees_json, research_json, net_income_last_turn, history_json
           )
           WHERE c.room_id = $1 AND c.owner_player_id = v.owner_player_id`,
          [
            aggregate.room.roomId,
            aggregate.updatedAt,
            citiesToSave.map(([ownerId]) => ownerId),
            citiesToSave.map(([, rec]) => rec.city.company.stage),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.company.resources)),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.buildings)),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.employees)),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.city.research)),
            citiesToSave.map(([, rec]) => rec.city.company.netIncomeLastTurn),
            citiesToSave.map(([, rec]) => JSON.stringify(rec.history)),
          ],
        );
      }
    }

    // 4) Sync relational market_orders & market_trades ONLY when market state actually changed (PLACE_ORDER).
    const shouldSyncMarket =
      hints?.marketOrdersDirty === true ||
      (hints === undefined && aggregate.market.openOrders.length > 0) ||
      (trades !== undefined && trades.length > 0);

    if (shouldSyncMarket) {
      await client.query(
        `UPDATE market_orders SET status = 'filled', quantity_remaining = 0
         WHERE room_id = $1 AND status = 'open'`,
        [aggregate.room.roomId],
      );
      if (aggregate.market.openOrders.length > 0) {
        const orders = aggregate.market.openOrders;
        await client.query(
          `INSERT INTO market_orders (
             order_id, room_id, player_id, resource, side, unit_price,
             quantity_total, quantity_remaining, status
           )
           SELECT
             v.order_id, $2::text, v.player_id, v.resource, v.side, v.unit_price,
             v.quantity_total, v.quantity_remaining, 'open'
           FROM UNNEST(
             $1::text[], $3::text[], $4::text[], $5::text[],
             $6::int4[], $7::int4[], $8::int4[]
           ) AS v(
             order_id, player_id, resource, side, unit_price, quantity_total, quantity_remaining
           )
           ON CONFLICT (order_id) DO UPDATE SET
             quantity_remaining = EXCLUDED.quantity_remaining,
             status = 'open'`,
          [
            orders.map((o) => o.orderId),
            aggregate.room.roomId,
            orders.map((o) => o.playerId),
            orders.map((o) => o.resource),
            orders.map((o) => o.side),
            orders.map((o) => o.unitPrice),
            orders.map((o) => o.quantity),
            orders.map((o) => o.quantity),
          ],
        );
      }
    }

    if (trades && trades.length > 0) {
      await client.query(
        `INSERT INTO market_trades (
           trade_id, room_id, buy_order_id, sell_order_id, buyer_player_id,
           seller_player_id, resource, quantity, unit_price, total_amount, created_at
         )
         SELECT
           v.trade_id, $2::text, v.buy_order_id, v.sell_order_id, v.buyer_player_id,
           v.seller_player_id, v.resource, v.quantity, v.unit_price, v.total_amount, v.created_at
         FROM UNNEST(
           $1::uuid[], $3::text[], $4::text[], $5::text[], $6::text[],
           $7::text[], $8::int4[], $9::int4[], $10::int4[], $11::timestamptz[]
         ) AS v(
           trade_id, buy_order_id, sell_order_id, buyer_player_id, seller_player_id,
           resource, quantity, unit_price, total_amount, created_at
         )`,
        [
          trades.map((t) => t.tradeId),
          aggregate.room.roomId,
          trades.map((t) => t.buyOrderId),
          trades.map((t) => t.sellOrderId),
          trades.map((t) => t.buyerPlayerId),
          trades.map((t) => t.sellerPlayerId),
          trades.map((t) => t.resource),
          trades.map((t) => t.quantity),
          trades.map((t) => t.unitPrice),
          trades.map((t) => t.totalAmount),
          trades.map((t) => t.createdAt),
        ],
      );
    }

    // 5) Persist idempotency action log row.
    if (actionRecord) {
      await client.query(
        `INSERT INTO room_actions (
           id, room_id, player_id, action_id, turn_id, action_type,
           payload_hash, payload_json, result_sequence, created_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10)`,
        [
          actionRecord.id,
          actionRecord.roomId,
          actionRecord.playerId,
          actionRecord.actionId,
          actionRecord.turnId,
          actionRecord.actionType,
          actionRecord.payloadHash,
          JSON.stringify(actionRecord.payloadJson),
          actionRecord.resultSequence,
          actionRecord.createdAt,
        ],
      );
    }

    // 6) Batch-insert room_snapshots checkpoint rows in a single query when requested.
    const persistSnapshots = hints?.persistSnapshots ?? true;
    if (persistSnapshots && snapshotsByPlayerId.size > 0) {
      const entries = Array.from(snapshotsByPlayerId.entries());
      await client.query(
        `INSERT INTO room_snapshots (
           id, room_id, player_id, turn_number, sequence, state_json
         )
         SELECT
           v.id, $1::text, v.player_id, $2::smallint, v.sequence, v.state_json
         FROM UNNEST(
           $3::uuid[], $4::text[], $5::int4[], $6::jsonb[]
         ) AS v(id, player_id, sequence, state_json)
         ON CONFLICT (room_id, player_id, sequence) DO UPDATE SET
           state_json = EXCLUDED.state_json`,
        [
          aggregate.room.roomId,
          aggregate.currentTurnNumber,
          entries.map(() => randomUUID()),
          entries.map(([pid]) => pid),
          entries.map(([, snap]) => snap.lastSequence),
          entries.map(([, snap]) => JSON.stringify(snap)),
        ],
      );
    }
  }

  async createRoom(aggregate: RoomAggregate, initialSnapshot: TechEmpireV1.State): Promise<void> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const snaps = new Map<string, TechEmpireV1.State>();
      for (const player of aggregate.players) {
        snaps.set(player.playerId, initialSnapshot);
      }
      await this.persistAggregateWithClient(client, aggregate, snaps, undefined, undefined, {
        dirtyPlayerIds: 'all',
        insertPlayers: true,
        dirtyCityOwnerIds: [],
        marketOrdersDirty: false,
        persistSnapshots: true,
        roomMetaDirty: true,
      });
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async findRoomIdByCode(roomCode: string): Promise<string | null> {
    const res = await this.db.query<{ room_id: string }>(
      `SELECT room_id FROM rooms WHERE room_code = $1 LIMIT 1`,
      [roomCode.toUpperCase()],
    );
    return res.rows[0]?.room_id ?? null;
  }

  async findRoomByCode(roomCode: string): Promise<RoomAggregate | null> {
    const roomId = await this.findRoomIdByCode(roomCode);
    if (!roomId) return null;
    const loaded = await this.loadAggregateWithClient(this.db, roomId, false, 'all');
    return loaded ? loaded.aggregate : null;
  }

  async findRoomById(roomId: string): Promise<RoomAggregate | null> {
    const loaded = await this.loadAggregateWithClient(this.db, roomId, false, 'all');
    return loaded ? loaded.aggregate : null;
  }

  async findRoomForPlayer(roomId: string, playerId: string): Promise<RoomAggregate | null> {
    const loaded = await this.loadAggregateWithClient(this.db, roomId, false, {
      onlyPlayerId: playerId,
    });
    return loaded ? loaded.aggregate : null;
  }

  async findPlayerSessionByTokenHash(tokenHash: string): Promise<PlayerSessionLookup | null> {
    const res = await this.db.query<{
      room_id: string;
      player_id: string;
      session_expires_at: Date;
    }>(
      `SELECT room_id, player_id, session_expires_at
       FROM room_players
       WHERE session_token_hash = $1
       LIMIT 1`,
      [tokenHash],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      roomId: row.room_id,
      playerId: row.player_id,
      sessionExpiresAt: row.session_expires_at.toISOString(),
    };
  }

  async listActiveTimedRooms(): Promise<ActiveTimedRoom[]> {
    const res = await this.db.query<{
      room_id: string;
      current_turn_id: string;
      turn_ends_at: Date;
    }>(
      `SELECT room_id, current_turn_id, turn_ends_at
       FROM rooms
       WHERE status = 'playing'
         AND turn_phase = 'planning'
         AND turn_ends_at IS NOT NULL`,
    );
    return res.rows.map((row) => ({
      roomId: row.room_id,
      currentTurnId: row.current_turn_id,
      turnEndsAt: row.turn_ends_at.toISOString(),
    }));
  }

  async getLatestSnapshot(roomId: string, playerId: string): Promise<TechEmpireV1.State | null> {
    const res = await this.db.query<{ state_json: TechEmpireV1.State }>(
      `SELECT state_json
       FROM room_snapshots
       WHERE room_id = $1 AND player_id = $2
       ORDER BY sequence DESC
       LIMIT 1`,
      [roomId, playerId],
    );
    return res.rows[0]?.state_json ?? null;
  }

  async withRoomTransaction<T>(
    roomId: string,
    fn: (tx: RoomTransactionContext) => Promise<T>,
    options?: RoomTransactionOptions,
  ): Promise<T> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const loaded = await this.loadAggregateWithClient(
        client,
        roomId,
        true,
        options?.loadCities ?? 'all',
      );
      if (!loaded) {
        throw new TechEmpireError('ROOM_NOT_FOUND', 'Room not found');
      }

      const { aggregate } = loaded;
      let allCitiesLoaded = loaded.allCitiesLoaded;

      const tx: RoomTransactionContext = {
        aggregate,
        ensureAllCitiesLoaded: async () => {
          if (allCitiesLoaded || aggregate.room.status === 'waiting') {
            allCitiesLoaded = true;
            return;
          }
          aggregate.citiesByPlayerId = await this.loadCitiesWithClient(client, roomId);
          allCitiesLoaded = true;
        },
        findAction: async (playerId, actionId) => {
          const res = await client.query<{
            id: string;
            room_id: string;
            player_id: string;
            action_id: string;
            turn_id: string;
            action_type: TechEmpireV1.Action['type'];
            payload_hash: string;
            payload_json: Record<string, unknown>;
            result_sequence: number;
            created_at: Date;
          }>(
            `SELECT id, room_id, player_id, action_id, turn_id, action_type,
                    payload_hash, payload_json, result_sequence, created_at
             FROM room_actions
             WHERE room_id = $1 AND player_id = $2 AND action_id = $3
             LIMIT 1`,
            [roomId, playerId, actionId],
          );
          const row = res.rows[0];
          if (!row) return null;
          return {
            id: row.id,
            roomId: row.room_id,
            playerId: row.player_id,
            actionId: row.action_id,
            turnId: row.turn_id,
            actionType: row.action_type,
            payloadHash: row.payload_hash,
            payloadJson: row.payload_json,
            resultSequence: row.result_sequence,
            createdAt: row.created_at.toISOString(),
          };
        },
        save: async ({ aggregate: updated, snapshotsByPlayerId, actionRecord, trades, hints }) => {
          await this.persistAggregateWithClient(
            client,
            updated,
            snapshotsByPlayerId,
            actionRecord,
            trades,
            hints,
          );
        },
      };

      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }
}

export function createTechEmpireRepository(
  storageMode: 'memory' | 'firestore' | 'postgres',
  pgPool?: Pool,
): TechEmpireRepository {
  if (storageMode === 'postgres' && pgPool) {
    return new PostgresTechEmpireRepository(pgPool);
  }
  return new MemoryTechEmpireRepository();
}
