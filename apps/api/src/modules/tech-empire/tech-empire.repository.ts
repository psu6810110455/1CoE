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

export interface RoomTransactionContext {
  aggregate: RoomAggregate;
  findAction(playerId: string, actionId: string): Promise<StoredActionRecord | null>;
  save(params: {
    aggregate: RoomAggregate;
    snapshotsByPlayerId: Map<string, TechEmpireV1.State>;
    actionRecord?: StoredActionRecord;
    trades?: MarketTradeRecord[];
  }): Promise<void>;
}

export interface TechEmpireRepository {
  createRoom(aggregate: RoomAggregate, initialSnapshot: TechEmpireV1.State): Promise<void>;
  findRoomByCode(roomCode: string): Promise<RoomAggregate | null>;
  findRoomById(roomId: string): Promise<RoomAggregate | null>;
  findPlayerSessionByTokenHash(tokenHash: string): Promise<PlayerSessionLookup | null>;
  listActiveTimedRooms(): Promise<ActiveTimedRoom[]>;
  getLatestSnapshot(roomId: string, playerId: string): Promise<TechEmpireV1.State | null>;
  withRoomTransaction<T>(
    roomId: string,
    fn: (tx: RoomTransactionContext) => Promise<T>,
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
        structuredClone(initialSnapshot),
      );
    }
  }

  async findRoomByCode(roomCode: string): Promise<RoomAggregate | null> {
    const roomId = this.roomIdByCode.get(roomCode.toUpperCase());
    if (!roomId) return null;
    const room = this.roomsById.get(roomId);
    return room ? cloneAggregate(room) : null;
  }

  async findRoomById(roomId: string): Promise<RoomAggregate | null> {
    const room = this.roomsById.get(roomId);
    return room ? cloneAggregate(room) : null;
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

      // Work on a deep clone so any thrown error leaves committed state untouched.
      const workingAggregate = cloneAggregate(stored);
      let committedAggregate: RoomAggregate | null = null;
      let committedSnapshots: Map<string, TechEmpireV1.State> | null = null;
      let committedAction: StoredActionRecord | undefined;
      let committedTrades: MarketTradeRecord[] = [];

      const tx: RoomTransactionContext = {
        aggregate: workingAggregate,
        findAction: async (playerId, actionId) => {
          const found = this.actionsByKey.get(this.actionKey(roomId, playerId, actionId));
          return found ? structuredClone(found) : null;
        },
        save: async ({ aggregate, snapshotsByPlayerId, actionRecord, trades }) => {
          committedAggregate = cloneAggregate(aggregate);
          committedSnapshots = new Map<string, TechEmpireV1.State>();
          for (const [pid, snap] of snapshotsByPlayerId.entries()) {
            committedSnapshots.set(pid, structuredClone(snap));
          }
          committedAction = actionRecord ? structuredClone(actionRecord) : undefined;
          committedTrades = trades ? structuredClone(trades) : [];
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

  private async loadAggregateWithClient(
    client: PoolClient | Pool,
    roomId: string,
    forUpdate: boolean,
  ): Promise<RoomAggregate | null> {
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

    const citiesRes = await client.query<{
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
    }>(
      `SELECT company_id, owner_player_id, company_name, stage, resources_json, map_json,
              buildings_json, employees_json, research_json, net_income_last_turn, history_json
       FROM cities
       WHERE room_id = $1`,
      [roomId],
    );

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

    const marketMeta = r.market_json ?? { prices: [], openOrders: [], npcQuotes: [] };
    return {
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
    };
  }

  private async persistAggregateWithClient(
    client: PoolClient,
    aggregate: RoomAggregate,
    snapshotsByPlayerId: Map<string, TechEmpireV1.State>,
    actionRecord?: StoredActionRecord,
    trades?: MarketTradeRecord[],
  ): Promise<void> {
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

    for (const player of aggregate.players) {
      await client.query(
        `INSERT INTO room_players (
           player_id, room_id, user_id, session_token_hash, session_expires_at,
           display_name, company_name, specialization, is_host, is_ready, ended_turn_number,
           connection_status, last_sequence, ap_remaining, ap_max, score_json, joined_at, last_seen_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,$18)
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
          player.playerId,
          player.roomId,
          player.userId,
          player.sessionTokenHash,
          player.sessionExpiresAt,
          player.displayName,
          player.companyName,
          player.specialization ?? null,
          player.isHost,
          player.isReady,
          player.endedTurnNumber,
          player.connectionStatus,
          player.lastSequence,
          player.actionPointsRemaining,
          player.actionPointsMax,
          JSON.stringify({ previousRank: player.previousRank }),
          player.joinedAt,
          player.lastSeenAt,
        ],
      );
    }

    for (const [ownerPlayerId, cityRec] of Object.entries(aggregate.citiesByPlayerId)) {
      const c = cityRec.city;
      await client.query(
        `INSERT INTO cities (
           company_id, room_id, owner_player_id, company_name, stage,
           resources_json, map_json, buildings_json, employees_json, research_json,
           net_income_last_turn, history_json, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11,$12::jsonb,$13)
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
          c.company.companyId,
          aggregate.room.roomId,
          ownerPlayerId,
          c.company.name,
          c.company.stage,
          JSON.stringify(c.company.resources),
          JSON.stringify(c.map),
          JSON.stringify(c.buildings),
          JSON.stringify(c.employees),
          JSON.stringify(c.research),
          c.company.netIncomeLastTurn,
          JSON.stringify(cityRec.history),
          aggregate.updatedAt,
        ],
      );
    }

    // Sync active open orders into relational market_orders table for SQL auditability.
    await client.query(
      `UPDATE market_orders SET status = 'filled', quantity_remaining = 0
       WHERE room_id = $1 AND status = 'open'`,
      [aggregate.room.roomId],
    );
    for (const order of aggregate.market.openOrders) {
      await client.query(
        `INSERT INTO market_orders (
           order_id, room_id, player_id, resource, side, unit_price,
           quantity_total, quantity_remaining, status
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'open')
         ON CONFLICT (order_id) DO UPDATE SET
           quantity_remaining = EXCLUDED.quantity_remaining,
           status = 'open'`,
        [
          order.orderId,
          aggregate.room.roomId,
          order.playerId,
          order.resource,
          order.side,
          order.unitPrice,
          order.quantity,
          order.quantity,
        ],
      );
    }

    if (trades && trades.length > 0) {
      for (const t of trades) {
        await client.query(
          `INSERT INTO market_trades (
             trade_id, room_id, buy_order_id, sell_order_id, buyer_player_id,
             seller_player_id, resource, quantity, unit_price, total_amount, created_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            t.tradeId,
            t.roomId,
            t.buyOrderId,
            t.sellOrderId,
            t.buyerPlayerId,
            t.sellerPlayerId,
            t.resource,
            t.quantity,
            t.unitPrice,
            t.totalAmount,
            t.createdAt,
          ],
        );
      }
    }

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

    for (const [playerId, snapshot] of snapshotsByPlayerId.entries()) {
      await client.query(
        `INSERT INTO room_snapshots (
           id, room_id, player_id, turn_number, sequence, state_json
         )
         VALUES ($1,$2,$3,$4,$5,$6::jsonb)
         ON CONFLICT (room_id, player_id, sequence) DO UPDATE SET
           state_json = EXCLUDED.state_json`,
        [
          randomUUID(),
          aggregate.room.roomId,
          playerId,
          aggregate.currentTurnNumber,
          snapshot.lastSequence,
          JSON.stringify(snapshot),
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
      await this.persistAggregateWithClient(client, aggregate, snaps);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async findRoomByCode(roomCode: string): Promise<RoomAggregate | null> {
    const res = await this.db.query<{ room_id: string }>(
      `SELECT room_id FROM rooms WHERE room_code = $1 LIMIT 1`,
      [roomCode.toUpperCase()],
    );
    const roomId = res.rows[0]?.room_id;
    if (!roomId) return null;
    return this.loadAggregateWithClient(this.db, roomId, false);
  }

  async findRoomById(roomId: string): Promise<RoomAggregate | null> {
    return this.loadAggregateWithClient(this.db, roomId, false);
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
  ): Promise<T> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const aggregate = await this.loadAggregateWithClient(client, roomId, true);
      if (!aggregate) {
        throw new TechEmpireError('ROOM_NOT_FOUND', 'Room not found');
      }

      const tx: RoomTransactionContext = {
        aggregate,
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
        save: async ({ aggregate: updated, snapshotsByPlayerId, actionRecord, trades }) => {
          await this.persistAggregateWithClient(
            client,
            updated,
            snapshotsByPlayerId,
            actionRecord,
            trades,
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
