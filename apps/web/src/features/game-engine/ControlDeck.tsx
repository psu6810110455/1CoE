import type { Playstyle } from '@1coe/shared';
import {
  BellRing,
  Brain,
  Briefcase,
  CloudRain,
  Cpu,
  Dices,
  FastForward,
  Flame,
  GraduationCap,
  HeartPulse,
  Landmark,
  MapPin,
  Pause,
  PiggyBank,
  Play,
  RotateCcw,
  Shield,
  SkipForward,
  Sparkles,
  Sun,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { getTotalNetWorth } from '../finance/finance-engine';
import { getStageLabel } from './engine';
import type { GameRunState, GameSpeed } from './types';

interface ControlDeckProps {
  run: GameRunState;
  speed: GameSpeed;
  autoPlay: boolean;
  playstyle: Playstyle;
  smartAutoPause: boolean;
  onSpeedChange: (speed: GameSpeed) => void;
  onToggleAutoPlay: () => void;
  onPlaystyleChange: (style: Playstyle) => void;
  onToggleSmartAutoPause: () => void;
  onSkipNext: () => void;
  onNewRun: (seed?: string) => void;
}

const SPEEDS: { value: GameSpeed; label: string }[] = [
  { value: 0, label: '0x' },
  { value: 1, label: '1x' },
  { value: 2, label: '2x' },
  { value: 4, label: '4x' },
  { value: 8, label: '8x' },
  { value: 16, label: '16x' },
];

const PLAYSTYLES: { value: Playstyle; label: string; icon: typeof Shield }[] = [
  { value: 'safe', label: 'สายเซฟ', icon: Shield },
  { value: 'grind', label: 'ปั่น CoE', icon: Cpu },
  { value: 'yolo', label: 'ซิ่งวัดดวง', icon: Flame },
  { value: 'trait-driven', label: 'ตาม Trait', icon: Sparkles },
];

export function ControlDeck({
  run,
  speed,
  autoPlay,
  playstyle,
  smartAutoPause,
  onSpeedChange,
  onToggleAutoPlay,
  onPlaystyleChange,
  onToggleSmartAutoPause,
  onSkipNext,
  onNewRun,
}: ControlDeckProps) {
  const [seedDraft, setSeedDraft] = useState('');
  const netWorth = getTotalNetWorth(run);

  function handleSeedSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seedDraft.trim()) return;
    onNewRun(seedDraft.trim());
    setSeedDraft('');
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                <MapPin className="h-3 w-3" />
                จ.{run.province.name}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300">
                {run.season === 'monsoon' ? (
                  <CloudRain className="h-3 w-3 text-sky-400" />
                ) : (
                  <Sun className="h-3 w-3 text-amber-400" />
                )}
                {run.season === 'monsoon' ? 'ฝนแปด' : 'แดดสี่'}
              </span>
            </div>
            <h2 className="pt-1 text-lg font-semibold text-white">
              อายุ <span className="font-mono-num text-amber-400">{run.age}</span> ปี{' '}
              {run.phase === 'university' && (
                <span className="font-mono-num text-xs font-normal text-zinc-400">
                  (เดือน {run.month})
                </span>
              )}
            </h2>
            <p className="text-xs text-zinc-400">{getStageLabel(run)}</p>
          </div>
          <button
            type="button"
            onClick={() => onNewRun()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/60 hover:text-amber-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>เกิดใหม่</span>
          </button>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-zinc-300">
          <Briefcase className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <span>ครอบครัว{run.occupation.name}</span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {run.traits.map((trait) => (
            <span
              key={trait.id}
              title={trait.description}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700/80 bg-[#0b0d10] px-2 py-1 text-[11px] font-medium text-zinc-200"
            >
              <Sparkles className="h-3 w-3 text-amber-400" />
              <span>{trait.name}</span>
            </span>
          ))}
        </div>

        {run.phase === 'university' && (
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-zinc-800 bg-[#0b0d10] p-2.5 text-center">
            <div>
              <p className="text-[10px] text-zinc-500">GPA</p>
              <p
                className={`font-mono-num text-xs font-bold ${
                  run.university.gpa < 2.0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {run.university.gpa.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-zinc-500">หน่วยกิต</p>
              <p className="font-mono-num text-xs font-bold text-white">
                {run.university.credits}/120
              </p>
            </div>
            <div>
              <p className="text-[10px] text-zinc-500">สถานะ</p>
              <p className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-300">
                <GraduationCap className="h-3 w-3" />
                {run.university.probationCount > 0 ? 'ติดโปร' : 'ปกติ'}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSeedSubmit} className="mt-3 flex items-center gap-2">
          <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#0b0d10] px-2.5 py-1.5">
            <Dices className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            <input
              value={seedDraft}
              onChange={(e) => setSeedDraft(e.target.value)}
              placeholder={run.seed}
              className="font-mono-num w-full bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            ใช้ Seed
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Status Telemetry
          </span>
          <span className="font-mono-num text-[11px] text-zinc-500">TURN #{run.turn}</span>
        </div>
        <div className="space-y-3">
          <StatBar
            icon={<HeartPulse className="h-4 w-4 text-emerald-400" />}
            label="HP"
            value={run.stats.hp}
            barClass="bg-emerald-500"
          />
          <StatBar
            icon={<Brain className="h-4 w-4 text-amber-400" />}
            label="Sanity"
            value={run.stats.sanity}
            barClass="bg-amber-400"
          />
          <StatBar
            icon={<Cpu className="h-4 w-4 text-sky-400" />}
            label="Tech"
            value={run.stats.tech}
            barClass="bg-sky-400"
          />
          <StatBar
            icon={<Users className="h-4 w-4 text-orange-400" />}
            label="Social"
            value={run.stats.social}
            barClass="bg-orange-400"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider">
            <Landmark className="h-3.5 w-3.5 text-amber-400" />
            Net Worth
          </span>
          <span
            className={`font-mono-num text-sm font-bold ${
              netWorth >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {netWorth.toLocaleString()} ฿
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-zinc-800 bg-[#0b0d10] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Wallet className="h-3.5 w-3.5 text-emerald-400" />
              <span>เงินสด</span>
            </div>
            <p
              className={`font-mono-num mt-1 text-sm font-semibold ${
                run.cash < 0 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {run.cash.toLocaleString()} ฿
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-[#0b0d10] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <PiggyBank className="h-3.5 w-3.5 text-amber-400" />
              <span>เงินเก็บ</span>
            </div>
            <p className="font-mono-num mt-1 text-sm font-semibold text-white">
              {run.savings.toLocaleString()} ฿
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Time & Auto-Play
          </span>
          <button
            type="button"
            onClick={onToggleAutoPlay}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              autoPlay
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{autoPlay ? 'Auto: ON' : 'Auto: OFF'}</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-6 gap-1">
          {SPEEDS.map((item) => {
            const active = speed === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onSpeedChange(item.value)}
                className={`font-mono-num flex flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'border-amber-500 bg-amber-500 text-zinc-950'
                    : 'border-zinc-800 bg-[#0b0d10] text-zinc-300 hover:border-zinc-600'
                }`}
              >
                {item.value === 0 ? (
                  <Pause className="h-3 w-3" />
                ) : item.value === 1 ? (
                  <Play className="h-3 w-3" />
                ) : (
                  <FastForward className="h-3 w-3" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={run.isEnded}
          onClick={onSkipNext}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 py-2 text-xs font-medium text-zinc-200 transition hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-40"
        >
          <SkipForward className="h-3.5 w-3.5" />
          <span>ข้ามไปเหตุการณ์ถัดไป</span>
        </button>

        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {PLAYSTYLES.map((style) => {
            const Icon = style.icon;
            const active = playstyle === style.value;
            return (
              <button
                key={style.value}
                type="button"
                onClick={() => onPlaystyleChange(style.value)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-amber-500/50 bg-zinc-800 text-white'
                    : 'border-zinc-800 bg-[#0b0d10] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{style.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleSmartAutoPause}
          className={`mt-2.5 flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition ${
            smartAutoPause
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-zinc-800 bg-[#0b0d10] text-zinc-400'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <BellRing className="h-3.5 w-3.5" />
            <span>Smart Auto-Pause</span>
          </span>
          <span className="font-mono-num text-[11px]">{smartAutoPause ? 'ON' : 'OFF'}</span>
        </button>
      </div>
    </div>
  );
}

function StatBar({
  icon,
  label,
  value,
  barClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  barClass: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
          {icon}
          <span>{label}</span>
        </span>
        <span className="font-mono-num font-semibold text-zinc-200">{value}/100</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
