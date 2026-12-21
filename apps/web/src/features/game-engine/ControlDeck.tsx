import {
  Brain,
  Briefcase,
  CloudRain,
  Cpu,
  Dices,
  GraduationCap,
  HeartPulse,
  Landmark,
  MapPin,
  PiggyBank,
  RotateCcw,
  Sparkles,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { getTotalNetWorth } from '../finance/finance-engine';
import { getStageLabel } from './engine';
import type { GameRunState } from './types';

interface ControlDeckProps {
  run: GameRunState;
  playerName: string;
  onNewRun: (seed?: string) => void;
}

export function ControlDeck({ run, playerName, onNewRun }: ControlDeckProps) {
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
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                <MapPin className="h-3 w-3" />
                จ.{run.province.name}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#334155]">
                {run.season === 'monsoon' ? (
                  <CloudRain className="h-3 w-3 text-[#0284C7]" />
                ) : (
                  <Sun className="h-3 w-3 text-[#B45309]" />
                )}
                {run.season === 'monsoon' ? 'ฝนแปด' : 'แดดสี่'}
              </span>
            </div>

            {playerName.trim() && (
              <p className="truncate pt-1 text-xs font-semibold text-[#0284C7]">{playerName}</p>
            )}
            <h2 className="text-lg font-bold text-[#0F2942]">
              อายุ <span className="font-mono-num text-[#1D4ED8]">{run.age}</span> ปี{' '}
              {run.phase === 'university' && (
                <span className="font-mono-num text-xs font-normal text-[#64748B]">
                  (เดือน {run.month})
                </span>
              )}
            </h2>
            <p className="text-xs text-[#64748B]">{getStageLabel(run)}</p>
          </div>

          <button
            type="button"
            onClick={() => onNewRun()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>เกิดใหม่</span>
          </button>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-[#334155]">
          <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
          <span>ครอบครัว{run.occupation.name}</span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {run.traits.map((trait) => (
            <span
              key={trait.id}
              title={trait.description}
              className="inline-flex items-center gap-1 rounded-md border border-[#DBEAFE] bg-[#EFF6FF]/70 px-2 py-1 text-[11px] font-medium text-[#0F2942]"
            >
              <Sparkles className="h-3 w-3 text-[#0284C7]" />
              <span>{trait.name}</span>
            </span>
          ))}
        </div>

        {run.phase === 'university' && (
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-2.5 text-center">
            <div>
              <p className="text-[10px] font-medium text-[#64748B]">GPA</p>
              <p
                className={`font-mono-num text-xs font-bold ${
                  run.university.gpa < 2.0 ? 'text-[#DC2626]' : 'text-[#0F766E]'
                }`}
              >
                {run.university.gpa.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-[#64748B]">หน่วยกิต</p>
              <p className="font-mono-num text-xs font-bold text-[#0F2942]">
                {run.university.credits}/120
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-[#64748B]">สถานะ</p>
              <p
                className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                  run.university.probationCount > 0 ? 'text-[#DC2626]' : 'text-[#1D4ED8]'
                }`}
              >
                <GraduationCap className="h-3 w-3" />
                {run.university.probationCount > 0 ? 'ติดโปร' : 'ปกติ'}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSeedSubmit} className="mt-3 flex items-center gap-2">
          <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 focus-within:border-[#1D4ED8] focus-within:bg-white">
            <Dices className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
            <input
              value={seedDraft}
              onChange={(e) => setSeedDraft(e.target.value)}
              placeholder={run.seed}
              className="font-mono-num w-full bg-transparent text-xs text-[#0F2942] placeholder:text-[#94A3B8] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
          >
            ใช้ Seed
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            ค่าสถานะชีวิต
          </span>
          <span className="font-mono-num text-[11px] font-medium text-[#64748B]">
            TURN #{run.turn}
          </span>
        </div>
        <div className="space-y-3">
          <StatBar
            icon={
              <HeartPulse
                className={`h-4 w-4 ${run.stats.hp <= 25 ? 'text-[#DC2626]' : 'text-[#0F766E]'}`}
              />
            }
            label="HP"
            value={run.stats.hp}
            barClass={run.stats.hp <= 25 ? 'bg-[#DC2626]' : 'bg-[#0F766E]'}
          />
          <StatBar
            icon={
              <Brain
                className={`h-4 w-4 ${run.stats.sanity <= 25 ? 'text-[#DC2626]' : 'text-[#0284C7]'}`}
              />
            }
            label="สติ (Sanity)"
            value={run.stats.sanity}
            barClass={run.stats.sanity <= 25 ? 'bg-[#DC2626]' : 'bg-[#0284C7]'}
          />
          <StatBar
            icon={<Cpu className="h-4 w-4 text-[#1D4ED8]" />}
            label="สกิล CoE"
            value={run.stats.tech}
            barClass="bg-[#1D4ED8]"
          />
          <StatBar
            icon={<Users className="h-4 w-4 text-[#B45309]" />}
            label="สังคม (Social)"
            value={run.stats.social}
            barClass="bg-[#B45309]"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#64748B]">
            <Landmark className="h-3.5 w-3.5 text-[#1D4ED8]" />
            Net Worth
          </span>
          <span
            className={`font-mono-num text-sm font-bold ${
              netWorth >= 0 ? 'text-[#0F766E]' : 'text-[#DC2626]'
            }`}
          >
            {netWorth.toLocaleString()} ฿
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
              <Wallet className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>เงินสด</span>
            </div>
            <p
              className={`font-mono-num mt-1 text-sm font-bold ${
                run.cash < 0 ? 'text-[#DC2626]' : 'text-[#0F2942]'
              }`}
            >
              {run.cash.toLocaleString()} ฿
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
              <PiggyBank className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>เงินเก็บ</span>
            </div>
            <p className="font-mono-num mt-1 text-sm font-bold text-[#0F2942]">
              {run.savings.toLocaleString()} ฿
            </p>
          </div>
        </div>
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
        <span className="inline-flex items-center gap-1.5 font-medium text-[#334155]">
          {icon}
          <span>{label}</span>
        </span>
        <span className="font-mono-num font-semibold text-[#0F2942]">{value}/100</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
