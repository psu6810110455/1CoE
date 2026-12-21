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
    badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  },
  coe: {
    label: 'CoE',
    badgeClass: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
  },
  finance: {
    label: 'การเงิน',
    badgeClass: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  },
  love: {
    label: 'ความรัก',
    badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
  },
  culture: {
    label: 'วัฒนธรรมใต้',
    badgeClass: 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0284C7]',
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
    <div className="max-w-xs rounded-xl border border-[#BFDBFE] bg-white p-3 text-xs shadow-md">
      <p className="font-mono-num font-bold text-[#1D4ED8]">อายุ {snapshot.age} ปี</p>
      <p className="mt-1 font-semibold text-[#0F2942]">{snapshot.eventTitle}</p>
      <div className="font-mono-num mt-2 space-y-0.5 text-[11px]">
        <p className="font-semibold text-[#0F766E]">
          Net Worth: {snapshot.netWorth.toLocaleString()} ฿
        </p>
        <p className="font-semibold text-[#1D4ED8]">HP: {snapshot.hp} / 100</p>
        <p className="font-semibold text-[#B45309]">สติ (Sanity): {snapshot.sanity} / 100</p>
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
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#1D4ED8]" />
          <h2 className="text-base font-bold text-[#0F2942]">
            {compact ? 'เหตุการณ์ล่าสุด' : 'ไทม์ไลน์ประวัติชีวิต'}
          </h2>
        </div>

        {!compact && (
          <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#64748B] hover:text-[#0F2942]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>รายการ</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('graph')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'graph'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#64748B] hover:text-[#0F2942]'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>กราฟเส้นชีวิต</span>
            </button>
          </div>
        )}
      </div>

      {!compact && viewMode === 'graph' ? (
        <div className="animate-fade-in-up mt-4">
          <p className="mb-3 text-xs text-[#64748B]">
            แนวโน้ม Net Worth, HP และสติ (Sanity) ตั้งแต่วัยเด็กถึงปัจจุบัน (แตะหรือชี้บนกราฟเพื่อดูเหตุการณ์สำคัญ)
          </p>
          <div className="h-72 w-full rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lifeHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 10 }} />
                <YAxis yAxisId="stats" domain={[0, 100]} tick={{ fill: '#1D4ED8', fontSize: 10 }} />
                <YAxis
                  yAxisId="money"
                  orientation="right"
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  tick={{ fill: '#0F766E', fontSize: 10 }}
                />
                <Tooltip content={<LifeGraphTooltip />} />
                <Line
                  yAxisId="money"
                  type="monotone"
                  dataKey="netWorth"
                  name="Net Worth"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: '#0F766E' }}
                />
                <Line
                  yAxisId="stats"
                  type="monotone"
                  dataKey="hp"
                  name="HP"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="stats"
                  type="monotone"
                  dataKey="sanity"
                  name="Sanity"
                  stroke="#B45309"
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
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    filter === f.id
                      ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#BFDBFE] hover:text-[#1D4ED8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 space-y-2.5">
            {visibleRecords.map((item) => {
              const cat = CATEGORY_META[item.category];
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-num font-bold text-[#1D4ED8]">
                        อายุ {item.age} ปี • {item.stageLabel}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cat.badgeClass}`}
                      >
                        {cat.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#334155]">
                        {item.source === 'manual' ? (
                          <UserCheck className="h-3 w-3 text-[#0F766E]" />
                        ) : (
                          <Bot className="h-3 w-3 text-[#64748B]" />
                        )}
                        {item.source === 'manual' ? 'เลือกเอง' : 'Auto'}
                      </span>
                    </div>
                    <span className="font-mono-num text-[10px] font-medium text-[#64748B]">
                      IMPACT {item.impactScore}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-[#0F2942]">{item.eventTitle}</h3>
                  <p className="mt-0.5 text-xs font-medium text-[#334155]">{item.choiceLabel}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{item.summary}</p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
