import { BookOpen, Lock, Unlock } from 'lucide-react';
import { SOUTHERN_CODEX_ITEMS } from './data/codex';

interface SouthernCodexViewProps {
  unlockedIds: string[];
}

export function SouthernCodexView({ unlockedIds }: SouthernCodexViewProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">คลังศัพท์และวัฒนธรรม CoE ภาคใต้</h2>
        </div>
        <span className="font-mono-num text-xs text-zinc-400">
          {unlockedIds.length}/{SOUTHERN_CODEX_ITEMS.length} ปลดล็อก
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {SOUTHERN_CODEX_ITEMS.map((item) => {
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
              <p className="mt-1 text-xs text-amber-300/90">
                {unlocked ? item.meaning : 'เล่นเหตุการณ์ในเกมเพื่อค้นพบศัพท์คำนี้'}
              </p>
              {unlocked && <p className="mt-2 text-xs text-zinc-400">{item.context}</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
