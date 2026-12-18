import { randomUUID } from 'node:crypto';
import { Firestore } from '@google-cloud/firestore';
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

export function createMemorialRepository(
  storageMode: 'memory' | 'firestore',
  gcpProjectId?: string,
): MemorialRepository {
  if (storageMode === 'firestore') {
    return new FirestoreMemorialRepository(gcpProjectId);
  }
  return new MemoryMemorialRepository();
}
