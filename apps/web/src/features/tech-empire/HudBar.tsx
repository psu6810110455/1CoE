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
  Info,
  Moon,
  Mountain,
  Sparkles,
  Sun,
  Sunset,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playPixelSfx } from './pixelAudio';
import { BUILDING_META, type TimeOfDay, useTechEmpireStore } from './store';

interface HudBarProps {
  snapshot: TechEmpireV1.Snapshot;
}

const STAGE_LABEL: Record<TechEmpireV1.Company['stage'], string> = {
  startup: 'STAGE 01 · STARTUP',
  small_business: 'STAGE 02 · SMALL BIZ',
  tech_corporation: 'STAGE 03 · TECH CORP',
  global_enterprise: 'STAGE 04 · GLOBAL',
  superpower: 'STAGE 05 · SUPERPOWER',
};

const TIME_META: Record<
  TimeOfDay,
  { label: string; icon: typeof Sun; badgeCls: string; stripColor: string }
> = {
  day: {
    label: 'กลางวัน',
    icon: Sun,
    badgeCls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]',
    stripColor: '#F59E0B',
  },
  evening: {
    label: 'เย็น',
    icon: Sunset,
    badgeCls: 'bg-[#EDE9FE] text-[#5B21B6] border-[#8B5CF6]',
    stripColor: '#8B5CF6',
  },
  night: {
    label: 'กลางคืน',
    icon: Moon,
    badgeCls: 'bg-[#1E293B] text-[#67E8F9] border-[#06B6D4]',
    stripColor: '#06B6D4',
  },
};

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const diff = value - startVal;
    if (diff === 0) return undefined;

    const startTime = performance.now();
    const duration = 320;
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - (1 - progress) * (1 - progress);
      setDisplay(Math.round(startVal + diff * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = value;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      prevRef.current = value;
    };
  }, [value]);

  return (
    <span>
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

function computeInitialRemainingSec(turn: TechEmpireV1.Snapshot['turn']): number | null {
  if (!turn.endsAt) return null;
  const diffMs = new Date(turn.endsAt).getTime() - new Date(turn.serverTime).getTime();
  return Math.max(0, Math.round(diffMs / 1000));
}

export function HudBar({ snapshot }: HudBarProps) {
  const endTurn = useTechEmpireStore((s) => s.endTurn);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const timeOfDay = useTechEmpireStore((s) => s.timeOfDay);
  const cycleTimeOfDay = useTechEmpireStore((s) => s.cycleTimeOfDay);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const [openTooltipKey, setOpenTooltipKey] = useState<string | null>(null);

  const { company, buildings, employees } = snapshot.city;
  const { resources } = company;
  const { turn, room } = snapshot;
  const isFinished = room.status === 'finished';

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

  const breakdown = useMemo(() => {
    const activeBuildings = buildings.filter((b) => b.status === 'active');
    const sumOutput = (key: keyof TechEmpireV1.ResourceBalances) =>
      activeBuildings.reduce((acc, b) => acc + (b.outputPerTurn[key] ?? 0), 0);
    const totalUpkeep = activeBuildings.reduce((acc, b) => acc + b.upkeepPerTurn, 0);
    const totalSalaries = employees.reduce((acc, e) => acc + e.salary, 0);
    const producersOf = (key: keyof TechEmpireV1.ResourceBalances) =>
      activeBuildings
        .filter((b) => (b.outputPerTurn[key] ?? 0) > 0)
        .map((b) => `${BUILDING_META[b.type].labelTh} (+${b.outputPerTurn[key]})`);

    return {
      moneyIn: sumOutput('money'),
      moneyOut: totalUpkeep + totalSalaries,
      upkeep: totalUpkeep,
      salaries: totalSalaries,
      rawIn: sumOutput('rawMaterials'),
      rpIn: sumOutput('researchPoints'),
      compIn: sumOutput('components'),
      dataIn: sumOutput('data'),
      producersOf,
    };
  }, [buildings, employees]);

  const isLowTime = remainingSec !== null && remainingSec <= 10 && !isFinished;
  const shouldPulseEndTurn = !isFinished && turn.actionPointsRemaining <= 1;
  const timeCfg = TIME_META[timeOfDay];
  const TimeIcon = timeCfg.icon;

  const metrics = [
    {
      key: 'money',
      label: 'ECONOMY',
      valueNode: <AnimatedNumber value={resources.money} suffix="G" />,
      sub: `${company.netIncomeLastTurn >= 0 ? '+' : ''}${company.netIncomeLastTurn}G/day`,
      ratio: Math.min(100, Math.round((resources.money / 2500) * 100)),
      accent: '#F59E0B',
      icon: Coins,
      tooltipLines: [
        `รายรับอาคาร: +${breakdown.moneyIn}G/เทิร์น`,
        `ค่าบำรุงรักษา: -${breakdown.upkeep}G · เงินเดือน: -${breakdown.salaries}G`,
        ...breakdown.producersOf('money').slice(0, 3),
      ],
    },
    {
      key: 'materials',
      label: 'MATERIALS',
      valueNode: <AnimatedNumber value={resources.rawMaterials} />,
      sub: `+${breakdown.rawIn}/day`,
      ratio: Math.min(100, Math.round((resources.rawMaterials / 60) * 100)),
      accent: '#F59E0B',
      icon: Mountain,
      tooltipLines: [
        `ผลิตได้ต่อเทิร์น: +${breakdown.rawIn}`,
        ...(breakdown.producersOf('rawMaterials').length > 0
          ? breakdown.producersOf('rawMaterials')
          : ['ยังไม่มีเหมืองที่ทำงานอยู่']),
      ],
    },
    {
      key: 'energy',
      label: 'ENERGY',
      valueNode: (
        <>
          <AnimatedNumber value={resources.energyUsed} />/
          <AnimatedNumber value={resources.energyCapacity} />
        </>
      ),
      sub: 'Used / Cap',
      ratio:
        resources.energyCapacity > 0
          ? Math.min(100, Math.round((resources.energyUsed / resources.energyCapacity) * 100))
          : 0,
      accent: '#06B6D4',
      icon: Zap,
      tooltipLines: [
        `กำลังไฟใช้ไป: ${resources.energyUsed} จาก ${resources.energyCapacity}`,
        ...(breakdown.producersOf('energyCapacity').length > 0
          ? breakdown.producersOf('energyCapacity')
          : ['ใช้กำลังไฟพื้นฐานของเมือง']),
      ],
    },
    {
      key: 'workforce',
      label: 'WORKFORCE',
      valueNode: (
        <>
          <AnimatedNumber value={resources.workforceIdle} />/
          <AnimatedNumber value={resources.workforceTotal} />
        </>
      ),
      sub: 'Idle / Total',
      ratio:
        resources.workforceTotal > 0
          ? Math.min(
              100,
              Math.round(
                ((resources.workforceTotal - resources.workforceIdle) / resources.workforceTotal) *
                  100,
              ),
            )
          : 0,
      accent: '#10B981',
      icon: Users,
      tooltipLines: [
        `พนักงานทั้งหมด: ${resources.workforceTotal} คน (ว่าง ${resources.workforceIdle} คน)`,
        `เงินเดือนรวม: -${breakdown.salaries}G/เทิร์น`,
      ],
    },
    {
      key: 'research',
      label: 'RESEARCH',
      valueNode: <AnimatedNumber value={resources.researchPoints} suffix=" RP" />,
      sub: `+${breakdown.rpIn}/day`,
      ratio: Math.min(100, Math.round((resources.researchPoints / 40) * 100)),
      accent: '#4F46E5',
      icon: FlaskConical,
      tooltipLines: [
        `ปลดล็อกแล้ว: ${snapshot.city.research.unlockedTechIds.length}/${snapshot.city.research.catalog.length} เทคโนโลยี`,
        `ผลิตต่อเทิร์น: +${breakdown.rpIn} RP`,
        ...breakdown.producersOf('researchPoints').slice(0, 2),
      ],
    },
    {
      key: 'components',
      label: 'COMPONENTS',
      valueNode: <AnimatedNumber value={resources.components} />,
      sub: `+${breakdown.compIn}/day`,
      ratio: Math.min(100, Math.round((resources.components / 30) * 100)),
      accent: '#10B981',
      icon: Box,
      tooltipLines: [
        `สต็อกชิ้นส่วน: ${resources.components} ชิ้น`,
        `ผลิตต่อเทิร์น: +${breakdown.compIn}`,
        ...breakdown.producersOf('components').slice(0, 2),
      ],
    },
    {
      key: 'data',
      label: 'DATA / COMP',
      valueNode: (
        <>
          <AnimatedNumber value={resources.data} /> · {resources.computeUsed}/
          {resources.computeCapacity}
        </>
      ),
      sub: `+${breakdown.dataIn} Data/d`,
      ratio:
        resources.computeCapacity > 0
          ? Math.min(100, Math.round((resources.computeUsed / resources.computeCapacity) * 100))
          : 0,
      accent: '#8B5CF6',
      icon: Database,
      tooltipLines: [
        `คลังข้อมูล: ${resources.data} · Compute: ${resources.computeUsed}/${resources.computeCapacity}`,
        `ผลิต Data ต่อเทิร์น: +${breakdown.dataIn}`,
      ],
    },
  ];

  return (
    <div className="pt-panel pt-notch bg-white">
      {/* Top Pixel-Tech Command Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0F2942] bg-[#0F2942] px-4 py-2.5 text-white">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#06B6D4] bg-[#1E293B] text-[#06B6D4]">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-black tracking-tight text-white sm:text-base">
                {company.name}
              </h2>
              <span className="border border-[#06B6D4] bg-[#06B6D4]/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#67E8F9]">
                {STAGE_LABEL[company.stage]}
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-[#94A3B8]">
              ROOM <strong className="text-[#F59E0B]">{room.roomCode}</strong> · {room.mode} · SEQ #
              {snapshot.lastSequence}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Interactive Day / Time-of-Day Badge */}
          <button
            type="button"
            onClick={cycleTimeOfDay}
            title="คลิกเพื่อสลับช่วงเวลา (กลางวัน / เย็น / กลางคืน)"
            className={`pt-btn-sm inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold ${timeCfg.badgeCls}`}
          >
            <TimeIcon className="h-3.5 w-3.5" />
            <span className="font-mono-num">
              DAY {turn.turnNumber}/{turn.maxTurns} · {timeCfg.label}
            </span>
          </button>

          {/* AP Energy Pips */}
          <span className="font-mono-num inline-flex items-center gap-1.5 border-2 border-[#10B981] bg-[#052E16] px-2.5 py-1 text-xs font-extrabold text-[#6EE7B7]">
            <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
            <span>AP</span>
            <span className="flex items-center gap-1">
              {Array.from({ length: turn.actionPointsMax }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2.5 w-2.5 border ${
                    idx < turn.actionPointsRemaining
                      ? 'border-[#A7F3D0] bg-[#10B981]'
                      : 'border-[#334155] bg-[#0F172A]'
                  }`}
                />
              ))}
            </span>
            <span>
              {turn.actionPointsRemaining}/{turn.actionPointsMax}
            </span>
          </span>

          {/* Live 1s Countdown Timer */}
          {remainingSec !== null && (
            <span
              className={`font-mono-num inline-flex items-center gap-1 border-2 px-2.5 py-1 text-xs font-black ${
                isLowTime
                  ? 'animate-pulse border-[#FCA5A5] bg-[#EF4444] text-white'
                  : 'border-[#06B6D4] bg-[#1E293B] text-[#67E8F9]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{remainingSec}s</span>
            </span>
          )}

          {/* Pixel Tech Blue-Cyan End Turn Button */}
          <button
            type="button"
            disabled={isFinished || pendingAction}
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              void endTurn();
            }}
            className={`pt-btn inline-flex items-center gap-1.5 bg-gradient-to-r from-[#0284C7] to-[#06B6D4] px-3.5 py-1.5 text-xs font-black text-white disabled:opacity-45 ${
              shouldPulseEndTurn ? 'pt-end-turn-pulse' : ''
            }`}
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>{isFinished ? 'จบเกมแล้ว' : 'จบวัน / END TURN'}</span>
          </button>
        </div>
      </div>

      {/* Time-of-Day LED Accent Line */}
      <div className="h-1 w-full" style={{ backgroundColor: timeCfg.stripColor }} />

      {/* 7 Pixel-Tech Resource Cards with LED Bars & Interactive Breakdown Tooltips */}
      <div className="pt-panel-grid grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 xl:grid-cols-7">
        {metrics.map((item) => {
          const Icon = item.icon;
          const isTooltipOpen = openTooltipKey === item.key;

          return (
            <div
              key={item.key}
              className="relative"
              onMouseEnter={() => setOpenTooltipKey(item.key)}
              onMouseLeave={() => setOpenTooltipKey((prev) => (prev === item.key ? null : prev))}
            >
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setOpenTooltipKey((prev) => (prev === item.key ? null : item.key));
                }}
                className="w-full border-2 border-[#0F2942] bg-white p-2 text-left shadow-[2px_2px_0_#0F2942] transition hover:bg-[#F8FAFC]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] font-black tracking-wider text-[#475569]">
                    {item.label}
                  </span>
                  <span
                    className="flex h-5 w-5 items-center justify-center border border-[#0F2942] text-white"
                    style={{ backgroundColor: item.accent }}
                  >
                    <Icon className="h-3 w-3" />
                  </span>
                </div>

                <div className="font-mono-num mt-1 truncate text-sm font-black text-[#0F2942]">
                  {item.valueNode}
                </div>

                <div className="mt-1 flex items-center justify-between gap-1">
                  <span className="font-mono-num truncate text-[10px] font-bold text-[#475569]">
                    {item.sub}
                  </span>
                  <Info className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                </div>

                {/* Segmented LED Level Bar */}
                <div className="mt-1.5 h-1.5 w-full border border-[#0F2942] bg-[#E2E8F0]">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${item.ratio}%`, backgroundColor: item.accent }}
                  />
                </div>
              </button>

              {isTooltipOpen && (
                <div className="absolute top-full left-0 z-50 mt-1.5 w-56 border-2 border-[#0F2942] bg-[#0F2942] p-2.5 text-[11px] text-white shadow-[3px_3px_0_#06B6D4]">
                  <div className="flex items-center justify-between border-b border-white/15 pb-1 font-mono-num text-[10px] font-extrabold text-[#67E8F9]">
                    <span>{item.label} BREAKDOWN</span>
                    <Activity className="h-3 w-3" />
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[#E2E8F0]">
                    {item.tooltipLines.map((line, i) => (
                      <li key={`${item.key}-${i}`} className="leading-snug">
                        • {line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
