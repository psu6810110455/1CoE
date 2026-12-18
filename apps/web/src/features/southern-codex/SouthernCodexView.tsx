import { BookOpen, Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import { SOUTHERN_CODEX_ITEMS, type SouthernCodexItem } from './data/codex';

interface SouthernCodexViewProps {
  unlockedIds: string[];
}

type CategoryFilter = 'all' | SouthernCodexItem['category'];

const CATEGORY_LABELS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'slang', label: 'ศัพท์แหลงใต้' },
  { id: 'wisdom', label: 'ภูมิปัญญา' },
  { id: 'culture', label: 'วัฒนธรรม' },
  { id: 'food', label: 'อาหาร' },
  { id: 'campus', label: 'ชีวิต ม.อ.' },
];

export function SouthernCodexView({ unlockedIds }: SouthernCodexViewProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const total = SOUTHERN_CODEX_ITEMS.length;
  const unlockedCount = unlockedIds.length;
  const progressPct = Math.round((unlockedCount / total) * 100);

  const visibleItems =
    filter === 'all'
      ? SOUTHERN_CODEX_ITEMS
      : SOUTHERN_CODEX_ITEMS.filter((item) => item.category === filter);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">ภูมิปัญญาและศัพท์แหลงใต้</h2>
          </div>
          <span className="font-mono-num text-xs font-semibold text-amber-400">
            {unlockedCount}/{total} ({progressPct}%)
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-amber-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {CATEGORY_LABELS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                filter === cat.id
                  ? 'border-amber-500 bg-amber-500 text-zinc-950'
                  : 'border-zinc-800 bg-[#0b0d10] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {visibleItems.map((item) => {
          const unlocked = unlockedIds.includes(item.id);
          return (
            <article
              key={item.id}
              className={`rounded-2xl border p-4 ${
                unlocked
                  ? 'border-zinc-700 bg-[#12151b]'
                  : 'border-zinc-800/70 bg-[#0e1015] opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  {item.category}
                </span>
                {unlocked ? (
                  <Unlock className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Lock className="h-4 w-4 text-zinc-600" />
                )}
              </div>
              <h3 className="mt-2 text-base font-semibold text-white">
                {unlocked ? item.term : 'ยังไม่ปลดล็อก'}
              </h3>
              {unlocked && (
                <p className="font-mono-num text-[11px] text-zinc-500">({item.pronunciation})</p>
              )}
              <p className="mt-1 text-xs text-amber-300/90">
                {unlocked ? item.meaning : 'พบเจอเหตุการณ์ที่เกี่ยวข้องในเกมเพื่อปลดล็อก'}
              </p>
              {unlocked && <p className="mt-2 text-xs text-zinc-400">{item.context}</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
