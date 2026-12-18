import { randomUUID } from 'node:crypto';
import type { CreateMemorialInput, MemorialEntry } from '@1coe/shared';

const MAX_MEMORIALS = 200;

export class MemorialService {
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

  list(): MemorialEntry[] {
    return this.entries;
  }

  create(input: CreateMemorialInput): MemorialEntry {
    const entry: MemorialEntry = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.entries = [entry, ...this.entries].slice(0, MAX_MEMORIALS);
    return entry;
  }
}
