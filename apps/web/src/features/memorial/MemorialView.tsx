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
    <section className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">กำแพงตำนาน CoE</h2>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>รีเฟรช</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {entries.map((entry) => (
          <article
            key={entry.id}
            className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-white">{entry.name}</h3>
                <p className="mt-0.5 text-xs text-amber-300">{entry.endingTitle}</p>
              </div>
              <span className="font-mono-num rounded-md border border-zinc-700 bg-[#0b0d10] px-2 py-0.5 text-xs font-semibold text-zinc-200">
                {entry.age} ปี
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3 text-xs">
              <span className="inline-flex items-center gap-1 text-zinc-400">
                <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                <span>จ.{entry.province}</span>
              </span>
              <span className="font-mono-num font-semibold text-emerald-400">
                {entry.netWorth.toLocaleString()} ฿
              </span>
            </div>
            <p className="font-mono-num mt-2 text-[11px] text-zinc-500">SEED: {entry.seed}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
