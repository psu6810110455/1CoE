import type { MemorialEntry } from '@1coe/shared';
import { MapPin, RefreshCw, Trophy } from 'lucide-react';

interface MemorialViewProps {
  entries: MemorialEntry[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function MemorialView({ entries, loading, error, onRefresh }: MemorialViewProps) {
  return (
    <section className="animate-fade-in-up space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#1D4ED8]" />
          <h2 className="text-base font-bold text-[#0F2942]">กำแพงตำนาน CoE</h2>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>รีเฟรช</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {entries.map((entry) => (
          <article
            key={entry.id}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-[#0F2942]">{entry.name}</h3>
                <p className="mt-0.5 text-xs font-medium text-[#0284C7]">{entry.endingTitle}</p>
              </div>
              <span className="font-mono-num shrink-0 rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-xs font-bold text-[#1D4ED8]">
                {entry.age} ปี
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-xs">
              <span className="inline-flex items-center gap-1 text-[#64748B]">
                <MapPin className="h-3.5 w-3.5 text-[#0284C7]" />
                <span>จ.{entry.province}</span>
              </span>
              <span className="font-mono-num font-bold text-[#0F766E]">
                {entry.netWorth.toLocaleString()} ฿
              </span>
            </div>
            <p className="font-mono-num mt-2 text-[11px] text-[#64748B]">SEED: {entry.seed}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
