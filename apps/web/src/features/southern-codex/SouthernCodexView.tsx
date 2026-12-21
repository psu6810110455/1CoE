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
    <section className="animate-fade-in-up space-y-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#1D4ED8]" />
            <h2 className="text-base font-bold text-[#0F2942]">ภูมิปัญญาและศัพท์แหลงใต้</h2>
          </div>
          <span className="font-mono-num rounded-md bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-bold text-[#1D4ED8]">
            {unlockedCount}/{total} ({progressPct}%)
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
          <div
            className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {CATEGORY_LABELS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                filter === cat.id
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#BFDBFE] hover:text-[#1D4ED8]'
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
              className={`rounded-2xl border p-4 shadow-sm ${
                unlocked ? 'border-[#DBEAFE] bg-white' : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {item.category}
                </span>
                {unlocked ? (
                  <Unlock className="h-4 w-4 text-[#0F766E]" />
                ) : (
                  <Lock className="h-4 w-4 text-[#94A3B8]" />
                )}
              </div>
              <h3 className="mt-2 text-base font-bold text-[#0F2942]">
                {unlocked ? item.term : 'ยังไม่ปลดล็อก'}
              </h3>
              {unlocked && (
                <p className="font-mono-num text-[11px] text-[#64748B]">({item.pronunciation})</p>
              )}
              <p className="mt-1 text-xs font-medium text-[#0284C7]">
                {unlocked ? item.meaning : 'พบเจอเหตุการณ์ที่เกี่ยวข้องในเกมเพื่อปลดล็อก'}
              </p>
              {unlocked && <p className="mt-2 text-xs text-[#64748B]">{item.context}</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
