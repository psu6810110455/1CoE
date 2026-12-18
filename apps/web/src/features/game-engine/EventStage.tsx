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
import type { GameRunState, StatDelta, StoryletChoice } from './types';

interface EventStageProps {
  run: GameRunState;
  playstyle: Playstyle;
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
    cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  grind: {
    label: 'ปั่น CoE',
    icon: Cpu,
    cls: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  yolo: {
    label: 'ซิ่งวัดดวง',
    icon: Flame,
    cls: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
};

export function EventStage({
  run,
  playstyle,
  onSelectChoice,
  onNewRun,
  onMemorialSubmitted,
  onDismissPause,
}: EventStageProps) {
  const [playerName, setPlayerName] = useState('');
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
      <div className="rounded-2xl border border-amber-500/30 bg-[#12151b] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-amber-400">
          <Trophy className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">End of Life</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-white">{run.endingTitle}</h1>
        <p className="mt-1 text-sm text-zinc-400">{run.endReason}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SummaryBox label="อายุสุดท้าย" value={`${run.age} ปี`} />
          <SummaryBox label="บ้านเกิด" value={`จ.${run.province.name}`} />
          <SummaryBox label="Net Worth" value={`${netWorth.toLocaleString()} ฿`} />
          <SummaryBox label="Seed Code" value={run.seed} mono />
        </div>

        <div className="mt-3 rounded-xl border border-zinc-800 bg-[#0b0d10] p-3 text-xs text-zinc-400">
          ครอบครัว{run.occupation.name} • Traits: {run.traits[0].name}, {run.traits[1].name} •
          ปลดล็อกศัพท์ใต้ {run.unlockedCodexIds.length} รายการ
        </div>

        {submitted ? (
          <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-2.5 text-sm text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>จารึกชื่อขึ้นกำแพงตำนาน CoE เรียบร้อยแล้ว</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setPlayerName('');
                onNewRun();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>เกิดใหม่รอบหน้า</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitMemorial} className="mt-6 space-y-3">
            <label className="block text-xs font-medium text-zinc-300">ส่งชื่อขึ้นกำแพงตำนาน CoE</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={40}
                placeholder="เช่น พี่บ่าว CoE#68"
                className="flex-1 rounded-xl border border-zinc-700 bg-[#0b0d10] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? 'กำลังส่ง...' : 'จารึกตำนาน'}</span>
              </button>
            </div>
            {submitError && (
              <p className="inline-flex items-center gap-1.5 text-xs text-rose-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{submitError}</span>
              </p>
            )}
          </form>
        )}
      </div>
    );
  }

  const event = run.currentEvent;
  if (!event) return null;

  return (
    <div className="space-y-3">
      {run.lastPauseReason && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span className="inline-flex items-center gap-2">
            <BellRing className="h-4 w-4 shrink-0 text-amber-400" />
            <span>Smart Auto-Pause: {run.lastPauseReason}</span>
          </span>
          <button
            type="button"
            onClick={onDismissPause}
            className="shrink-0 text-[11px] font-semibold text-amber-300 underline"
          >
            รับทราบ
          </button>
        </div>
      )}

      <div
        className={`rounded-2xl border bg-[#12151b] p-5 sm:p-6 ${
          event.isCritical ? 'border-amber-500/50' : 'border-zinc-800/90'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300">
              <Compass className="h-3.5 w-3.5 text-amber-400" />
              <span>{event.tag}</span>
            </span>
            {event.isCritical && (
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300">
                <AlertOctagon className="h-3.5 w-3.5" />
                <span>จุดเปลี่ยนสำคัญ</span>
              </span>
            )}
          </div>
          <span className="font-mono-num text-xs text-zinc-500">
            AGE {run.age} • {run.phase.toUpperCase()}
          </span>
        </div>

        <h1 className="mt-4 text-xl font-bold leading-snug text-white sm:text-2xl">
          {event.title}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-zinc-300 sm:text-base">
          {event.description}
        </p>

        <div className="mt-6 space-y-3">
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
                    ? 'border-amber-500/40 bg-[#171b24] hover:border-amber-400'
                    : 'border-zinc-800 bg-[#0e1116] hover:border-zinc-600 hover:bg-[#151922]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white group-hover:text-amber-300">
                    {choice.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{badge.label}</span>
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-zinc-400">{choice.summary}</p>
                <DeltaPills delta={choice.delta} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DeltaPills({ delta }: { delta: StatDelta }) {
  const entries: { label: string; value: number; unit?: string; fixed?: boolean }[] = [];
  if (delta.hp) entries.push({ label: 'HP', value: delta.hp });
  if (delta.sanity) entries.push({ label: 'Sanity', value: delta.sanity });
  if (delta.tech) entries.push({ label: 'Tech', value: delta.tech });
  if (delta.social) entries.push({ label: 'Social', value: delta.social });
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
            className={`font-mono-num rounded px-1.5 py-0.5 text-[11px] ${
              positive ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'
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
    <div className="rounded-xl border border-zinc-800 bg-[#0b0d10] p-3">
      <p className="text-[11px] text-zinc-400">{label}</p>
      <p className={`mt-1 text-sm font-semibold text-white ${mono ? 'font-mono-num' : ''}`}>
        {value}
      </p>
    </div>
  );
}
