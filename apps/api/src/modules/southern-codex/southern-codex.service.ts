import type { CodexEntry } from '@1coe/shared';

export class SouthernCodexService {
  listEntries(): CodexEntry[] {
    return [
      {
        id: 'codex-001',
        term: 'หรอยแรง',
        thaiMeaning: 'อร่อยมาก',
        pronunciation: 'Roi Raeng',
        category: 'food',
        unlocked: true,
      },
      {
        id: 'codex-002',
        term: 'แหลงใต้',
        thaiMeaning: 'พูดภาษาใต้',
        pronunciation: 'Laeng Tai',
        category: 'culture',
        unlocked: true,
      },
      {
        id: 'codex-003',
        term: 'บายใจ',
        thaiMeaning: 'สบายใจ',
        pronunciation: 'Bai Jai',
        category: 'slang',
        unlocked: false,
      },
    ];
  }
}
