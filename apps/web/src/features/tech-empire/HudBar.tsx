import type { TechEmpireV1 } from '@1coe/shared';
import {
  Activity,
  ArrowLeft,
  Box,
  Clock,
  Coins,
  Database,
  FastForward,
  FlaskConical,
  Moon,
  Mountain,
  Sun,
  Sunset,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import { BUILDING_META, type TimeOfDay, useTechEmpireStore } from './store';

interface HudBarProps {
  snapshot: TechEmpireV1.Snapshot;
  onOpenLegacyGame?: () => void;
}

const STAGE_SHORT: Record<TechEmpireV1.Company['stage'], string> = {
  startup: 'S1 STARTUP',
  small_business: 'S2 SMALL BIZ',
  tech_corporation: 'S3 TECH CORP',
  global_enterprise: 'S4 GLOBAL',
  superpower: 'S5 SUPERPOWER',
};

const TIME_LABEL: Record<TimeOfDay, { label: string; icon: typeof Sun; cls: string }> = {
  day: {
    label: 'กลางวัน',
    icon: Sun,
    cls: 'border-[#E2E8F0] bg-[#FFFBEB] text-[#92400E]',
  },
  evening: {
    label: 'เย็น',
    icon: Sunset,
    cls: 'border-[#E2E8F0] bg-[#F5F3FF] text-[#5B21B6]',
  },
  night: {
    label: 'กลางคืน',
    icon: Moon,
    cls: 'border-[#0F2942] bg-[#0F2942] text-[#67E8F9]',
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
    const duration = 280;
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

export function HudBar({ snapshot, onOpenLegacyGame }: HudBarProps) {
  const endTurn = useTechEmpireStore((s) => s.endTurn);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const timeOfDay = useTechEmpireStore((s) => s.timeOfDay);
  const cycleTimeOfDay = useTechEmpireStore((s) => s.cycleTimeOfDay);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
  const dayPhase = useCampusLivingStore((s) => s.dayPhase);
  const transitionTurnNumber = useCampusLivingStore((s) => s.transitionTurnNumber);

  const [openPopoverKey, setOpenPopoverKey] = useState<string | null>(null);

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
      upkeep: totalUpkeep,
      salaries: totalSalaries,
      rawIn: sumOutput('rawMaterials'),
      rpIn: sumOutput('researchPoints'),
      compIn: sumOutput('components'),
      dataIn: sumOutput('data'),
      producersOf,
    };
  }, [buildings, employees]);

  const effectiveTime: TimeOfDay =
    dayPhase === 'night' ? 'night' : dayPhase === 'dusk_commute' ? 'evening' : timeOfDay;
  const displayDayNumber =
    (dayPhase === 'dusk_commute' || dayPhase === 'night') && transitionTurnNumber !== null
      ? transitionTurnNumber
      : turn.turnNumber;
  const timeCfg = TIME_LABEL[effectiveTime];
  const TimeIcon = timeCfg.icon;

  const isLowTime = remainingSec !== null && remainingSec <= 10 && !isFinished;
  const shouldPulseEndTurn = !isFinished && turn.actionPointsRemaining <= 1;

  const chips = [
    {
      key: 'money',
      label: 'เงินทุน (Economy)',
      icon: Coins,
      iconColor: '#D97706',
      valueNode: <AnimatedNumber value={resources.money} suffix="G" />,
      delta: `${company.netIncomeLastTurn >= 0 ? '+' : ''}${company.netIncomeLastTurn}`,
      deltaPositive: company.netIncomeLastTurn >= 0,
      lines: [
        `รายรับอาคาร: +${breakdown.moneyIn}G/เทิร์น`,
        `ค่าบำรุงรักษา: -${breakdown.upkeep}G · เงินเดือน: -${breakdown.salaries}G`,
        ...breakdown.producersOf('money').slice(0, 3),
      ],
    },
    {
      key: 'materials',
      label: 'วัตถุดิบ (Materials)',
      icon: Mountain,
      iconColor: '#B45309',
      valueNode: <AnimatedNumber value={resources.rawMaterials} />,
      delta: breakdown.rawIn > 0 ? `+${breakdown.rawIn}` : null,
      deltaPositive: true,
      lines: [
        `ผลิตต่อเทิร์น: +${breakdown.rawIn}`,
        ...(breakdown.producersOf('rawMaterials').length > 0
          ? breakdown.producersOf('rawMaterials')
          : ['ยังไม่มีเหมืองที่ทำงานอยู่']),
      ],
    },
    {
      key: 'energy',
      label: 'พลังงาน (Energy)',
      icon: Zap,
      iconColor: '#0284C7',
      valueNode: (
        <>
          <AnimatedNumber value={resources.energyUsed} />/
          <AnimatedNumber value={resources.energyCapacity} />
        </>
      ),
      delta: null,
      deltaPositive: resources.energyUsed <= resources.energyCapacity,
      lines: [
        `กำลังไฟใช้ไป: ${resources.energyUsed} / ${resources.energyCapacity}`,
        ...(breakdown.producersOf('energyCapacity').length > 0
          ? breakdown.producersOf('energyCapacity')
          : ['ใช้กำลังไฟพื้นฐานของเมือง']),
      ],
    },
    {
      key: 'workforce',
      label: 'บุคลากรที่ทำงานอยู่ (Workforce)',
      icon: Users,
      iconColor: '#059669',
      valueNode: (
        <>
          <AnimatedNumber value={Math.max(0, resources.workforceTotal - resources.workforceIdle)} />
          /<AnimatedNumber value={resources.workforceTotal} />
        </>
      ),
      delta: resources.workforceIdle > 0 ? `ว่าง ${resources.workforceIdle}` : 'เต็ม',
      deltaPositive: resources.workforceIdle > 0,
      lines: [
        `กำลังทำงาน: ${Math.max(0, resources.workforceTotal - resources.workforceIdle)} จาก ${resources.workforceTotal} คน`,
        `พร้อมรับงาน (ว่าง): ${resources.workforceIdle} คน`,
        `เงินเดือนรวม: -${breakdown.salaries}G/เทิร์น`,
      ],
    },
    {
      key: 'research',
      label: 'วิจัย (Research)',
      icon: FlaskConical,
      iconColor: '#1D4ED8',
      valueNode: <AnimatedNumber value={resources.researchPoints} />,
      delta: breakdown.rpIn > 0 ? `+${breakdown.rpIn}` : null,
      deltaPositive: true,
      lines: [
        `ปลดล็อกแล้ว: ${snapshot.city.research.unlockedTechIds.length}/${snapshot.city.research.catalog.length} เทคโนโลยี`,
        `ผลิตต่อเทิร์น: +${breakdown.rpIn} RP`,
        ...breakdown.producersOf('researchPoints').slice(0, 2),
      ],
    },
    {
      key: 'components',
      label: 'ชิ้นส่วน (Components)',
      icon: Box,
      iconColor: '#0F766E',
      valueNode: <AnimatedNumber value={resources.components} />,
      delta: breakdown.compIn > 0 ? `+${breakdown.compIn}` : null,
      deltaPositive: true,
      lines: [
        `สต็อกชิ้นส่วน: ${resources.components} ชิ้น`,
        `ผลิตต่อเทิร์น: +${breakdown.compIn}`,
        ...breakdown.producersOf('components').slice(0, 2),
      ],
    },
    {
      key: 'data',
      label: 'ข้อมูล (Data / Compute)',
      icon: Database,
      iconColor: '#4F46E5',
      valueNode: <AnimatedNumber value={resources.data} />,
      delta: breakdown.dataIn > 0 ? `+${breakdown.dataIn}` : null,
      deltaPositive: true,
      lines: [
        `Data: ${resources.data} (+${breakdown.dataIn}/เทิร์น)`,
        `Compute: ${resources.computeUsed}/${resources.computeCapacity}`,
      ],
    },
  ];

  return (
    <div className="pt-panel bg-white px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        {/* Left: Company + Stage + Day/Time Pill + Compact Legacy Icon */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          {onOpenLegacyGame && (
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                onOpenLegacyGame();
              }}
              title="กลับไปเกมเดิม (Life Sim)"
              aria-label="กลับไปเกมเดิม"
              className="pt-btn-sm flex h-7 w-7 shrink-0 items-center justify-center bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#0F2942]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="max-w-[130px] truncate text-xs font-black text-[#0F2942] xl:max-w-[180px]">
                {company.name}
              </span>
              <span className="hidden border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold text-[#475569] 2xl:inline">
                {STAGE_SHORT[company.stage]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              cycleTimeOfDay();
            }}
            title="คลิกเพื่อสลับ Preview ช่วงเวลา"
            className={`inline-flex shrink-0 items-center gap-1 border px-2 py-1 font-mono-num text-[11px] font-black transition ${timeCfg.cls}`}
          >
            <TimeIcon className="h-3 w-3" />
            <span>
              DAY {displayDayNumber}/{turn.maxTurns} · {timeCfg.label}
            </span>
          </button>
        </div>

        {/* Center: 7 Compact Resource Chips with Hover/Click Popover */}
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto py-0.5">
          {chips.map((chip) => {
            const Icon = chip.icon;
            const isOpen = openPopoverKey === chip.key;
            return (
              <div
                key={chip.key}
                className="relative shrink-0"
                onMouseEnter={() => setOpenPopoverKey(chip.key)}
                onMouseLeave={() => setOpenPopoverKey((prev) => (prev === chip.key ? null : prev))}
              >
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setOpenPopoverKey((prev) => (prev === chip.key ? null : chip.key));
                  }}
                  className={`flex items-center gap-1 border px-2 py-1 font-mono-num text-[11px] transition ${
                    isOpen
                      ? 'border-[#06B6D4] bg-[#ECFEFF]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8] hover:bg-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: chip.iconColor }} />
                  <span className="font-black text-[#0F2942]">{chip.valueNode}</span>
                  {chip.delta && (
                    <span
                      className={`text-[10px] font-bold ${
                        chip.deltaPositive ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {chip.delta}
                    </span>
                  )}
                </button>

                {isOpen && (
                  <div className="fixed z-50 mt-1.5 w-56 border-2 border-[#0F2942] bg-[#0F2942] p-2.5 text-[11px] text-white shadow-[2px_2px_0_#06B6D4]">
                    <div className="flex items-center justify-between border-b border-white/15 pb-1 font-mono-num text-[10px] font-extrabold text-[#67E8F9]">
                      <span>{chip.label}</span>
                      <Activity className="h-3 w-3" />
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[#E2E8F0]">
                      {chip.lines.map((line, i) => (
                        <li key={`${chip.key}-${i}`} className="leading-snug">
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

        {/* Right: AP Counter + Countdown + Single Prominent End Turn CTA */}
        <div className="flex shrink-0 items-center gap-2">
          <span
            title={`Action Points คงเหลือ ${turn.actionPointsRemaining}/${turn.actionPointsMax}`}
            className="font-mono-num inline-flex items-center gap-1.5 border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-black text-[#0F2942]"
          >
            <span className="text-[10px] font-bold text-[#64748B]">AP</span>
            <span className="flex items-center gap-0.5">
              {Array.from({ length: turn.actionPointsMax }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2 w-2 border ${
                    idx < turn.actionPointsRemaining
                      ? 'border-[#047857] bg-[#10B981]'
                      : 'border-[#CBD5E1] bg-white'
                  }`}
                />
              ))}
            </span>
            <span>
              {turn.actionPointsRemaining}/{turn.actionPointsMax}
            </span>
          </span>

          {remainingSec !== null && (
            <span
              className={`font-mono-num inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-black ${
                isLowTime
                  ? 'animate-pulse border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2942]'
              }`}
            >
              <Clock className="h-3 w-3 text-[#06B6D4]" />
              <span>{remainingSec}s</span>
            </span>
          )}

          <button
            type="button"
            disabled={isFinished || pendingAction}
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              void endTurn();
            }}
            className={`pt-btn inline-flex items-center gap-1.5 bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-black text-white hover:bg-[#1E40AF] disabled:opacity-45 ${
              shouldPulseEndTurn ? 'pt-end-turn-pulse' : ''
            }`}
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>{isFinished ? 'จบเกมแล้ว' : 'จบเทิร์น'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
