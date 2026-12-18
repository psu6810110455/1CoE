import { Activity, Bot, History, List, UserCheck } from 'lucide-react';
import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LifeSnapshot, TimelineCategory, TimelineRecord } from '../game-engine/types';

interface TimelineViewProps {
  records: TimelineRecord[];
  lifeHistory?: LifeSnapshot[];
  compact?: boolean;
}

type CategoryFilter = 'all' | TimelineCategory;

const CATEGORY_META: Record<TimelineCategory, { label: string; badgeClass: string }> = {
  milestone: {
    label: 'จุดเปลี่ยน',
    badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  },
  coe: {
    label: 'CoE',
    badgeClass: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  },
  finance: {
    label: 'การเงิน',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
  love: {
    label: 'ความรัก',
    badgeClass: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  },
  culture: {
    label: 'วัฒนธรรมใต้',
    badgeClass: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
  },
};

const FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'milestone', label: 'จุดเปลี่ยน' },
  { id: 'coe', label: 'CoE' },
  { id: 'finance', label: 'การเงิน' },
  { id: 'love', label: 'ความรัก' },
  { id: 'culture', label: 'วัฒนธรรมใต้' },
];

interface TooltipPayloadItem {
  payload?: LifeSnapshot;
}

function LifeGraphTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  const snapshot = payload?.[0]?.payload;
  if (!active || !snapshot) return null;

  return (
    <div className="max-w-xs rounded-xl border border-zinc-700 bg-[#0b0d10] p-3 text-xs shadow-xl">
      <p className="font-mono-num font-semibold text-amber-400">อายุ {snapshot.age} ปี</p>
      <p className="mt-1 font-medium text-white">{snapshot.eventTitle}</p>
      <div className="font-mono-num mt-2 space-y-0.5 text-[11px]">
        <p className="text-emerald-400">Net Worth: {snapshot.netWorth.toLocaleString()} ฿</p>
        <p className="text-sky-400">HP: {snapshot.hp} / 100</p>
        <p className="text-amber-300">Sanity: {snapshot.sanity} / 100</p>
      </div>
    </div>
  );
}

export function TimelineView({ records, lifeHistory = [], compact = false }: TimelineViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'graph'>('list');
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const visibleRecords =
    filter === 'all' ? records : records.filter((item) => item.category === filter);

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">
            {compact ? 'เหตุการณ์ล่าสุด' : 'ไทม์ไลน์ประวัติชีวิต'}
          </h2>
        </div>

        {!compact && (
          <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#0b0d10] p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                viewMode === 'list'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>รายการ</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('graph')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                viewMode === 'graph'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>กราฟเส้นชีวิต</span>
            </button>
          </div>
        )}
      </div>

      {!compact && viewMode === 'graph' ? (
        <div className="mt-4">
          <p className="mb-3 text-xs text-zinc-400">
            แนวโน้ม Net Worth, HP และ Sanity ตั้งแต่วัยเด็กถึงปัจจุบัน (แตะหรือชี้บนกราฟเพื่อดูเหตุการณ์สำคัญ)
          </p>
          <div className="h-72 w-full rounded-xl border border-zinc-800 bg-[#0b0d10] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lifeHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="label" tick={{ fill: '#71717a', fontSize: 10 }} />
                <YAxis yAxisId="stats" domain={[0, 100]} tick={{ fill: '#38bdf8', fontSize: 10 }} />
                <YAxis
                  yAxisId="money"
                  orientation="right"
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  tick={{ fill: '#34d399', fontSize: 10 }}
                />
                <Tooltip content={<LifeGraphTooltip />} />
                <Line
                  yAxisId="money"
                  type="monotone"
                  dataKey="netWorth"
                  name="Net Worth"
                  stroke="#34d399"
                  strokeWidth={2.2}
                  dot={{ r: 2 }}
                />
                <Line
                  yAxisId="stats"
                  type="monotone"
                  dataKey="hp"
                  name="HP"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="stats"
                  type="monotone"
                  dataKey="sanity"
                  name="Sanity"
                  stroke="#fbbf24"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <>
          {!compact && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    filter === f.id
                      ? 'border-amber-500 bg-amber-500 text-zinc-950'
                      : 'border-zinc-800 bg-[#0b0d10] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 space-y-3">
            {visibleRecords.map((item) => {
              const cat = CATEGORY_META[item.category];
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-zinc-800/80 bg-[#0b0d10] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-num font-semibold text-amber-400">
                        อายุ {item.age} ปี • {item.stageLabel}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] ${cat.badgeClass}`}
                      >
                        {cat.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300">
                        {item.source === 'manual' ? (
                          <UserCheck className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Bot className="h-3 w-3 text-zinc-400" />
                        )}
                        {item.source === 'manual' ? 'เลือกเอง' : 'Auto'}
                      </span>
                    </div>
                    <span className="font-mono-num text-[10px] text-zinc-500">
                      IMPACT {item.impactScore}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-white">{item.eventTitle}</h3>
                  <p className="mt-0.5 text-xs text-zinc-300">{item.choiceLabel}</p>
                  <p className="mt-1 text-xs text-zinc-500">{item.summary}</p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
