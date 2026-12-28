import { randomUUID } from 'node:crypto';
import { Firestore } from '@google-cloud/firestore';
import type { Pool } from 'pg';
import type { CreateMemorialInput, MemorialEntry } from './memorial.schema.js';

export interface MemorialRepository {
  list(limit?: number): Promise<MemorialEntry[]>;
  create(input: CreateMemorialInput): Promise<MemorialEntry>;
}

const DEFAULT_LIMIT = 30;
const MAX_MEMORY_ITEMS = 200;

export class MemoryMemorialRepository implements MemorialRepository {
  private entries: MemorialEntry[] = [
    {
      id: randomUUID(),
      name: 'พี่บ่าว CoE#31',
      age: 62,
      province: 'สงขลา',
      netWorth: 4850000,
      seed: 'COE-1998-HYI',
      endingTitle: 'สถาปนิกระบบระดับตำนานแห่ง ม.อ.',
      playstyle: 'grind',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: randomUUID(),
      name: 'น้องนุ้ยสายชิล',
      age: 58,
      province: 'ตรัง',
      netWorth: 2150000,
      seed: 'COE-7421-TRG',
      endingTitle: 'เจ้าของร้านชาชักและ Tech Consultant',
      playstyle: 'safe',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  async list(limit = DEFAULT_LIMIT): Promise<MemorialEntry[]> {
    return this.entries.slice(0, limit);
  }

  async create(input: CreateMemorialInput): Promise<MemorialEntry> {
    const entry: MemorialEntry = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.entries = [entry, ...this.entries].slice(0, MAX_MEMORY_ITEMS);
    return entry;
  }
}

export class FirestoreMemorialRepository implements MemorialRepository {
  private readonly db: Firestore;
  private readonly collectionName = 'memorials';

  constructor(projectId?: string) {
    this.db = new Firestore(projectId ? { projectId } : {});
  }

  async list(limit = DEFAULT_LIMIT): Promise<MemorialEntry[]> {
    const snapshot = await this.db
      .collection(this.collectionName)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();

    return snapshot.docs.map((doc) => {
      const data = doc.data() as Omit<MemorialEntry, 'id'>;
      return {
        id: doc.id,
        name: data.name,
        age: data.age,
        province: data.province,
        netWorth: data.netWorth,
        seed: data.seed,
        endingTitle: data.endingTitle,
        playstyle: data.playstyle,
        createdAt: data.createdAt,
      };
    });
  }

  async create(input: CreateMemorialInput): Promise<MemorialEntry> {
    const id = randomUUID();
    const entry: MemorialEntry = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    await this.db.collection(this.collectionName).doc(id).set({
      name: entry.name,
      age: entry.age,
      province: entry.province,
      netWorth: entry.netWorth,
      seed: entry.seed,
      endingTitle: entry.endingTitle,
      playstyle: entry.playstyle,
      createdAt: entry.createdAt,
    });
    return entry;
  }
}

export class PostgresMemorialRepository implements MemorialRepository {
  constructor(private readonly db: Pool) {}

  async list(limit = DEFAULT_LIMIT): Promise<MemorialEntry[]> {
    const result = await this.db.query<{
      id: string;
      name: string;
      age: number;
      province: string;
      net_worth: number;
      seed: string;
      ending_title: string;
      playstyle: MemorialEntry['playstyle'];
      created_at: Date;
    }>(
      `SELECT id, name, age, province, net_worth, seed, ending_title, playstyle, created_at
       FROM memorials
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit],
    );

    return result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      age: row.age,
      province: row.province,
      netWorth: Number(row.net_worth),
      seed: row.seed,
      endingTitle: row.ending_title,
      playstyle: row.playstyle,
      createdAt: row.created_at.toISOString(),
    }));
  }

  async create(input: CreateMemorialInput): Promise<MemorialEntry> {
    const id = randomUUID();
    const result = await this.db.query<{ created_at: Date }>(
      `INSERT INTO memorials (id, name, age, province, net_worth, seed, ending_title, playstyle)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING created_at`,
      [
        id,
        input.name,
        input.age,
        input.province,
        input.netWorth,
        input.seed,
        input.endingTitle,
        input.playstyle,
      ],
    );

    return {
      ...input,
      id,
      createdAt: result.rows[0]?.created_at.toISOString() ?? new Date().toISOString(),
    };
  }
}

export function createMemorialRepository(
  storageMode: 'memory' | 'firestore' | 'postgres',
  options: { gcpProjectId?: string; pgPool?: Pool } = {},
): MemorialRepository {
  if (storageMode === 'postgres' && options.pgPool) {
    return new PostgresMemorialRepository(options.pgPool);
  }
  if (storageMode === 'firestore') {
    return new FirestoreMemorialRepository(options.gcpProjectId);
  }
  return new MemoryMemorialRepository();
}
