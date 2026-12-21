import type { MemorialEntry, Playstyle } from '@1coe/shared';
import {
  AlertOctagon,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Compass,
  Cpu,
  Flame,
  RotateCcw,
  Send,
  Shield,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../../lib/api-client';
import { getTotalNetWorth } from '../finance/finance-engine';
import type { GameRunState, GameSpeed, StatDelta, StoryletChoice } from './types';

interface EventStageProps {
  run: GameRunState;
  defaultPlayerName: string;
  playstyle: Playstyle;
  speed: GameSpeed;
  onSelectChoice: (choice: StoryletChoice) => void;
  onNewRun: () => void;
  onMemorialSubmitted: (entry: MemorialEntry) => void;
  onDismissPause: () => void;
}

const STYLE_BADGE: Record<
  Exclude<Playstyle, 'trait-driven'>,
  { label: string; icon: typeof Shield; cls: string }
> = {
  safe: {
    label: 'สายเซฟ',
    icon: Shield,
    cls: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  },
  grind: {
    label: 'ปั่น CoE',
    icon: Cpu,
    cls: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
  },
  yolo: {
    label: 'ซิ่งวัดดวง',
    icon: Flame,
    cls: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  },
};

export function EventStage({
  run,
  defaultPlayerName,
  playstyle,
  speed,
  onSelectChoice,
  onNewRun,
  onMemorialSubmitted,
  onDismissPause,
}: EventStageProps) {
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmitMemorial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = playerName.trim();
    if (!trimmed) {
      setSubmitError('กรุณากรอกชื่อก่อนจารึกบนกำแพงตำนาน');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await apiRequest<MemorialEntry>('/memorials', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmed,
          age: run.age,
          province: run.province.name,
          netWorth: getTotalNetWorth(run),
          seed: run.seed,
          endingTitle: run.endingTitle ?? 'ตำนาน CoE',
          playstyle,
        }),
      });
      setSubmitted(true);
      onMemorialSubmitted(created);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'ไม่สามารถส่งข้อมูลได้');
    } finally {
      setSubmitting(false);
    }
  }

  if (run.isEnded) {
    const netWorth = getTotalNetWorth(run);
    return (
      <div className="animate-fade-in-up overflow-hidden rounded-2xl border-2 border-[#BFDBFE] bg-white shadow-sm">
        <div className="border-b border-[#DBEAFE] bg-[#EFF6FF] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2 text-[#1D4ED8]">
            <Trophy className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">บทสรุปชีวิต CoE</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold text-[#0F2942]">{run.endingTitle}</h1>
          <p className="mt-1 text-sm text-[#64748B]">{run.endReason}</p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SummaryBox label="อายุสุดท้าย" value={`${run.age} ปี`} />
            <SummaryBox label="บ้านเกิด" value={`จ.${run.province.name}`} />
            <SummaryBox label="Net Worth" value={`${netWorth.toLocaleString()} ฿`} />
            <SummaryBox label="Seed Code" value={run.seed} mono />
          </div>

          <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
            ครอบครัว{run.occupation.name} • Traits: {run.traits[0].name}, {run.traits[1].name} •
            ปลดล็อกศัพท์ใต้ {run.unlockedCodexIds.length} รายการ
          </div>

          {submitted ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[#0F766E]">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>จารึกชื่อขึ้นกำแพงตำนาน CoE เรียบร้อยแล้ว</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  onNewRun();
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1E40AF]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>เกิดใหม่รอบหน้า</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitMemorial} className="mt-5 space-y-3">
              <label className="block text-xs font-semibold text-[#334155]">
                ส่งชื่อขึ้นกำแพงตำนาน CoE
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={40}
                  placeholder="เช่น พี่บ่าว CoE#68"
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F2942] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? 'กำลังส่ง...' : 'จารึกตำนาน'}</span>
                </button>
              </div>
              {submitError && (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{submitError}</span>
                </p>
              )}
            </form>
          )}

          {!submitted && (
            <button
              type="button"
              onClick={onNewRun}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:text-[#1D4ED8]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ข้ามการจารึกและสุ่มเกิดใหม่</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const event = run.currentEvent;
  if (!event) return null;

  const animateClass = speed < 8 ? 'animate-fade-in-up' : '';

  return (
    <div className="space-y-3">
      {run.lastPauseReason && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#B45309] shadow-sm">
          <span className="inline-flex items-center gap-2 font-medium">
            <BellRing className="h-4 w-4 shrink-0" />
            <span>Smart Auto-Pause: {run.lastPauseReason}</span>
          </span>
          <button
            type="button"
            onClick={onDismissPause}
            className="shrink-0 font-semibold underline hover:text-[#92400E]"
          >
            รับทราบ
          </button>
        </div>
      )}

      <div
        key={speed < 8 ? `${event.id}-${run.turn}` : 'fast-stage'}
        className={`${animateClass} overflow-hidden rounded-2xl border-2 bg-white shadow-sm ${
          event.isCritical ? 'border-[#1D4ED8]' : 'border-[#BFDBFE]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DBEAFE] bg-[#EFF6FF] px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#BFDBFE] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
              <Compass className="h-3.5 w-3.5 text-[#0284C7]" />
              <span>{event.tag}</span>
            </span>
            {event.isCritical && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#DC2626]">
                <AlertOctagon className="h-3.5 w-3.5" />
                <span>จุดเปลี่ยนสำคัญ</span>
              </span>
            )}
          </div>
          <span className="font-mono-num text-xs font-medium text-[#64748B]">
            AGE {run.age} • {run.phase.toUpperCase()}
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <h1 className="text-xl font-bold leading-snug text-[#0F2942] sm:text-2xl">
            {event.title}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#334155] sm:text-base">
            {event.description}
          </p>

          <div className="mt-5 space-y-2.5">
            {event.choices.map((choice) => {
              const badge = STYLE_BADGE[choice.style];
              const Icon = badge.icon;
              const isHighlighted = playstyle === choice.style;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => onSelectChoice(choice)}
                  className={`group w-full rounded-xl border p-4 text-left transition ${
                    isHighlighted
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/70 hover:bg-[#DBEAFE]/60'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#93C5FD] hover:bg-[#EFF6FF]/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0F2942] group-hover:text-[#1D4ED8]">
                      {choice.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{badge.label}</span>
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">{choice.summary}</p>
                  <DeltaPills delta={choice.delta} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function DeltaPills({ delta }: { delta: StatDelta }) {
  const entries: { label: string; value: number; unit?: string; fixed?: boolean }[] = [];
  if (delta.hp) entries.push({ label: 'HP', value: delta.hp });
  if (delta.sanity) entries.push({ label: 'สติ', value: delta.sanity });
  if (delta.tech) entries.push({ label: 'CoE', value: delta.tech });
  if (delta.social) entries.push({ label: 'สังคม', value: delta.social });
  if (delta.gpa) entries.push({ label: 'GPA', value: delta.gpa, fixed: true });
  if (delta.credits) entries.push({ label: 'หน่วยกิต', value: delta.credits });
  if (delta.cash) entries.push({ label: 'เงินสด', value: delta.cash, unit: '฿' });
  if (delta.savings) entries.push({ label: 'เงินเก็บ', value: delta.savings, unit: '฿' });

  if (entries.length === 0) return null;

  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {entries.map((item) => {
        const positive = item.value > 0;
        const formatted = item.fixed ? item.value.toFixed(2) : item.value.toLocaleString();
        return (
          <span
            key={item.label}
            className={`font-mono-num rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${
              positive
                ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]'
            }`}
          >
            {item.label} {positive ? '+' : ''}
            {formatted}
            {item.unit ?? ''}
          </span>
        );
      })}
    </div>
  );
}

function SummaryBox({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
      <p className="text-[11px] font-medium text-[#64748B]">{label}</p>
      <p className={`mt-1 text-sm font-bold text-[#0F2942] ${mono ? 'font-mono-num' : ''}`}>
        {value}
      </p>
    </div>
  );
}
