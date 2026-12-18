import { History } from 'lucide-react';
import type { TimelineRecord } from '../game-engine';

interface TimelineViewProps {
  records: TimelineRecord[];
}

export function TimelineView({ records }: TimelineViewProps) {
  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">ไทม์ไลน์ประวัติชีวิต</h2>
        </div>
        <span className="font-mono-num text-xs text-zinc-500">{records.length} บันทึก</span>
      </div>

      <div className="mt-4 space-y-3">
        {records.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border border-zinc-800/80 bg-[#0b0d10] p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-mono-num font-semibold text-amber-400">
                อายุ {item.age} ปี • {item.stageLabel}
              </span>
              <span className="text-zinc-500">{item.choiceLabel}</span>
            </div>
            <h3 className="mt-1 text-sm font-semibold text-white">{item.eventTitle}</h3>
            <p className="mt-1 text-xs text-zinc-400">{item.summary}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
