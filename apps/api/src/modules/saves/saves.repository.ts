import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { GameSaveRecord, GameSaveSummary, UpsertSaveInput } from './saves.schema.js';

export interface SaveRepository {
  listByUser(userId: string): Promise<GameSaveSummary[]>;
  getBySlot(userId: string, slotName: string): Promise<GameSaveRecord | null>;
  upsert(userId: string, slotName: string, input: UpsertSaveInput): Promise<GameSaveSummary>;
  deleteSlot(userId: string, slotName: string): Promise<boolean>;
}

export class MemorySaveRepository implements SaveRepository {
  private readonly saves = new Map<string, GameSaveRecord>();

  private key(userId: string, slotName: string): string {
    return `${userId}:${slotName}`;
  }

  async listByUser(userId: string): Promise<GameSaveSummary[]> {
    const items: GameSaveSummary[] = [];
    for (const save of this.saves.values()) {
      if (save.userId === userId) {
        items.push({
          id: save.id,
          slotName: save.slotName,
          seed: save.seed,
          province: save.province,
          age: save.age,
          turn: save.turn,
          netWorth: save.netWorth,
          isEnded: save.isEnded,
          updatedAt: save.updatedAt,
        });
      }
    }
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getBySlot(userId: string, slotName: string): Promise<GameSaveRecord | null> {
    return this.saves.get(this.key(userId, slotName)) ?? null;
  }

  async upsert(
    userId: string,
    slotName: string,
    input: UpsertSaveInput,
  ): Promise<GameSaveSummary> {
    const k = this.key(userId, slotName);
    const existing = this.saves.get(k);
    const now = new Date().toISOString();
    const record: GameSaveRecord = {
      id: existing?.id ?? randomUUID(),
      userId,
      slotName,
      seed: input.seed,
      province: input.province,
      age: input.age,
      turn: input.turn,
      netWorth: input.netWorth,
      isEnded: input.isEnded,
      stateJson: input.stateJson,
      updatedAt: now,
    };
    this.saves.set(k, record);
    return {
      id: record.id,
      slotName: record.slotName,
      seed: record.seed,
      province: record.province,
      age: record.age,
      turn: record.turn,
      netWorth: record.netWorth,
      isEnded: record.isEnded,
      updatedAt: record.updatedAt,
    };
  }

  async deleteSlot(userId: string, slotName: string): Promise<boolean> {
    return this.saves.delete(this.key(userId, slotName));
  }
}

export class PostgresSaveRepository implements SaveRepository {
  constructor(private readonly db: Pool) {}

  async listByUser(userId: string): Promise<GameSaveSummary[]> {
    const res = await this.db.query<{
      id: string;
      slot_name: string;
      seed: string;
      province: string;
      age: number;
      turn: number;
      net_worth: number;
      is_ended: boolean;
      updated_at: Date;
    }>(
      `SELECT id, slot_name, seed, province, age, turn, net_worth, is_ended, updated_at
       FROM game_saves
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId],
    );

    return res.rows.map((row) => ({
      id: row.id,
      slotName: row.slot_name,
      seed: row.seed,
      province: row.province,
      age: row.age,
      turn: row.turn,
      netWorth: Number(row.net_worth),
      isEnded: row.is_ended,
      updatedAt: row.updated_at.toISOString(),
    }));
  }

  async getBySlot(userId: string, slotName: string): Promise<GameSaveRecord | null> {
    const res = await this.db.query<{
      id: string;
      user_id: string;
      slot_name: string;
      seed: string;
      province: string;
      age: number;
      turn: number;
      net_worth: number;
      is_ended: boolean;
      state_json: Record<string, unknown>;
      updated_at: Date;
    }>(
      `SELECT id, user_id, slot_name, seed, province, age, turn, net_worth, is_ended, state_json, updated_at
       FROM game_saves
       WHERE user_id = $1 AND slot_name = $2
       LIMIT 1`,
      [userId, slotName],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      userId: row.user_id,
      slotName: row.slot_name,
      seed: row.seed,
      province: row.province,
      age: row.age,
      turn: row.turn,
      netWorth: Number(row.net_worth),
      isEnded: row.is_ended,
      stateJson: row.state_json,
      updatedAt: row.updated_at.toISOString(),
    };
  }

  async upsert(
    userId: string,
    slotName: string,
    input: UpsertSaveInput,
  ): Promise<GameSaveSummary> {
    const id = randomUUID();
    const res = await this.db.query<{ id: string; updated_at: Date }>(
      `INSERT INTO game_saves (id, user_id, slot_name, seed, province, age, turn, net_worth, is_ended, state_json, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, NOW())
       ON CONFLICT (user_id, slot_name)
       DO UPDATE SET
         seed = EXCLUDED.seed,
         province = EXCLUDED.province,
         age = EXCLUDED.age,
         turn = EXCLUDED.turn,
         net_worth = EXCLUDED.net_worth,
         is_ended = EXCLUDED.is_ended,
         state_json = EXCLUDED.state_json,
         updated_at = NOW()
       RETURNING id, updated_at`,
      [
        id,
        userId,
        slotName,
        input.seed,
        input.province,
        input.age,
        input.turn,
        input.netWorth,
        input.isEnded,
        JSON.stringify(input.stateJson),
      ],
    );

    const row = res.rows[0];
    return {
      id: row?.id ?? id,
      slotName,
      seed: input.seed,
      province: input.province,
      age: input.age,
      turn: input.turn,
      netWorth: input.netWorth,
      isEnded: input.isEnded,
      updatedAt: row?.updated_at.toISOString() ?? new Date().toISOString(),
    };
  }

  async deleteSlot(userId: string, slotName: string): Promise<boolean> {
    const res = await this.db.query(
      `DELETE FROM game_saves WHERE user_id = $1 AND slot_name = $2`,
      [userId, slotName],
    );
    return (res.rowCount ?? 0) > 0;
  }
}

export function createSaveRepository(
  storageMode: 'memory' | 'firestore' | 'postgres',
  pgPool?: Pool,
): SaveRepository {
  if (storageMode === 'postgres' && pgPool) {
    return new PostgresSaveRepository(pgPool);
  }
  return new MemorySaveRepository();
}
