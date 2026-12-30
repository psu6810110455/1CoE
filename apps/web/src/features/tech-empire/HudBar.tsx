import type { TechEmpireV1 } from '@1coe/shared';
import {
  Activity,
  Box,
  Clock,
  Coins,
  Cpu,
  Database,
  FastForward,
  FlaskConical,
  Mountain,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTechEmpireStore } from './store';

interface HudBarProps {
  snapshot: TechEmpireV1.Snapshot;
}

const STAGE_BADGE: Record<TechEmpireV1.Company['stage'], { label: string; cls: string }> = {
  startup: { label: 'STAGE 1 · STARTUP', cls: 'bg-[#38BDF8]/20 text-[#7DD3FC] border-[#38BDF8]/40' },
  small_business: {
    label: 'STAGE 2 · SMALL BIZ',
    cls: 'bg-[#4ADE80]/20 text-[#86EFAC] border-[#4ADE80]/40',
  },
  tech_corporation: {
    label: 'STAGE 3 · TECH CORP',
    cls: 'bg-[#A78BFA]/20 text-[#DDD6FE] border-[#A78BFA]/40',
  },
  global_enterprise: {
    label: 'STAGE 4 · GLOBAL',
    cls: 'bg-[#FACC15]/20 text-[#FDE047] border-[#FACC15]/40',
  },
  superpower: {
    label: 'STAGE 5 · SUPERPOWER',
    cls: 'bg-[#FB7185]/25 text-[#FDA4AF] border-[#FB7185]/50',
  },
};

function computeInitialRemainingSec(turn: TechEmpireV1.Snapshot['turn']): number | null {
  if (!turn.endsAt) return null;
  const diffMs = new Date(turn.endsAt).getTime() - new Date(turn.serverTime).getTime();
  return Math.max(0, Math.round(diffMs / 1000));
}

export function HudBar({ snapshot }: HudBarProps) {
  const endTurn = useTechEmpireStore((s) => s.endTurn);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const { company } = snapshot.city;
  const { resources } = company;
  const { turn, room } = snapshot;
  const isFinished = room.status === 'finished';

  // Live 1-second countdown synced to (endsAt - serverTime) on each new snapshot
  const [remainingSec, setRemainingSec] = useState<number | null>(() =>
    computeInitialRemainingSec(turn),
  );

  useEffect(() => {
    const baseSec = computeInitialRemainingSec(turn);
    setRemainingSec(baseSec);
    if (baseSec === null || isFinished) return undefined;

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setRemainingSec(Math.max(0, baseSec - elapsed));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [turn, isFinished]);

  const isLowTime = remainingSec !== null && remainingSec <= 10 && !isFinished;
  const stageCfg = STAGE_BADGE[company.stage];

  const metrics = [
    {
      label: 'Money',
      value: `${resources.money.toLocaleString()}G`,
      sub: `${company.netIncomeLastTurn >= 0 ? '+' : ''}${company.netIncomeLastTurn}/turn`,
      icon: Coins,
      pill: 'from-[#FFFBEB] to-[#FEF3C7] border-[#F59E0B]/60 text-[#B45309]',
      iconBg: 'bg-[#F59E0B] text-white',
    },
    {
      label: 'Materials',
      value: String(resources.rawMaterials),
      sub: 'Silicon / Ore',
      icon: Mountain,
      pill: 'from-[#FFF7ED] to-[#FFEDD5] border-[#F97316]/50 text-[#C2410C]',
      iconBg: 'bg-[#EA580C] text-white',
    },
    {
      label: 'Energy',
      value: `${resources.energyUsed}/${resources.energyCapacity}`,
      sub: 'Used / Cap',
      icon: Zap,
      pill: 'from-[#FEFCE8] to-[#FEF9C3] border-[#EAB308]/60 text-[#A16207]',
      iconBg: 'bg-[#EAB308] text-white',
    },
    {
      label: 'Workforce',
      value: `${resources.workforceIdle}/${resources.workforceTotal}`,
      sub: 'Idle / Total',
      icon: Users,
      pill: 'from-[#EFF6FF] to-[#DBEAFE] border-[#3B82F6]/50 text-[#1D4ED8]',
      iconBg: 'bg-[#2563EB] text-white',
    },
    {
      label: 'Research',
      value: `${resources.researchPoints} RP`,
      sub: `${snapshot.city.research.unlockedTechIds.length} unlocked`,
      icon: FlaskConical,
      pill: 'from-[#F5F3FF] to-[#EDE9FE] border-[#8B5CF6]/50 text-[#6D28D9]',
      iconBg: 'bg-[#7C3AED] text-white',
    },
    {
      label: 'Components',
      value: String(resources.components),
      sub: 'Hardware Stock',
      icon: Box,
      pill: 'from-[#F0FDFA] to-[#CCFBF1] border-[#14B8A6]/50 text-[#0F766E]',
      iconBg: 'bg-[#0D9488] text-white',
    },
    {
      label: 'Data / Comp',
      value: `${resources.data} · ${resources.computeUsed}/${resources.computeCapacity}`,
      sub: 'Cloud Capacity',
      icon: Database,
      pill: 'from-[#F0F9FF] to-[#E0F2FE] border-[#0EA5E9]/50 text-[#0369A1]',
      iconBg: 'bg-[#0284C7] text-white',
    },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#1E3A8A]/25 bg-white shadow-[0_6px_0_rgba(15,41,66,0.1)]">
      {/* Dark Vibrant Game Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0369A1] px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/50 bg-[#0F2942] text-[#38BDF8] shadow-inner">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-black tracking-tight text-white sm:text-base">
                {company.name}
              </h2>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${stageCfg.cls}`}
              >
                {stageCfg.label}
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-[#BAE6FD]">
              Room <strong className="text-[#FACC15]">{room.roomCode}</strong> · {room.mode} · seq #
              {snapshot.lastSequence}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Turn Pill */}
          <span className="font-mono-num inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white backdrop-blur">
            <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>
              TURN {turn.turnNumber}/{turn.maxTurns}
            </span>
          </span>

          {/* AP Energy Pips */}
          <span className="font-mono-num inline-flex items-center gap-1.5 rounded-xl border border-[#4ADE80]/40 bg-[#052E16]/50 px-3 py-1.5 text-xs font-extrabold text-[#86EFAC]">
            <Sparkles className="h-3.5 w-3.5 text-[#4ADE80]" />
            <span>AP</span>
            <span className="flex items-center gap-0.5">
              {Array.from({ length: turn.actionPointsMax }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2.5 w-2.5 rounded-full border ${
                    idx < turn.actionPointsRemaining
                      ? 'border-[#BBF7D0] bg-[#4ADE80] shadow-[0_0_6px_#4ADE80]'
                      : 'border-white/25 bg-white/10'
                  }`}
                />
              ))}
            </span>
            <span className="ml-0.5">
              {turn.actionPointsRemaining}/{turn.actionPointsMax}
            </span>
          </span>

          {/* Live 1s Countdown Timer */}
          {remainingSec !== null && (
            <span
              className={`font-mono-num inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-black ${
                isLowTime
                  ? 'animate-pulse border-[#FCA5A5] bg-[#DC2626] text-white shadow-[0_0_10px_rgba(220,38,38,0.6)]'
                  : 'border-white/20 bg-white/10 text-[#FDE047]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{remainingSec}s</span>
            </span>
          )}

          {/* Tactile End Turn Game Button */}
          <button
            type="button"
            disabled={isFinished || pendingAction}
            onClick={() => void endTurn()}
            className="game-btn-gold inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] px-3.5 py-1.5 text-xs font-black text-[#451A03] disabled:opacity-45"
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>{isFinished ? 'จบเกมแล้ว' : 'จบเทิร์น'}</span>
          </button>
        </div>
      </div>

      {/* Vibrant Jewel-Tone Resource Strip */}
      <div className="grid grid-cols-2 gap-2 bg-[#F8FAFC] p-3 sm:grid-cols-4 xl:grid-cols-7">
        {metrics.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={`rounded-xl border bg-gradient-to-br px-2.5 py-2 shadow-2xs ${item.pill}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wide opacity-90">
                  {item.label}
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md shadow-2xs ${item.iconBg}`}
                >
                  <Icon className="h-3 w-3" />
                </span>
              </div>
              <div className="font-mono-num mt-1 truncate text-sm font-black text-[#0F2942]">
                {item.value}
              </div>
              <div className="font-mono-num truncate text-[10px] font-semibold opacity-75">
                {item.sub}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
