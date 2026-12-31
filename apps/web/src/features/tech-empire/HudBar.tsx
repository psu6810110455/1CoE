import type { TechEmpireV1 } from '@1coe/shared';
import { ArrowLeft, LogOut, RefreshCw, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCampusLivingStore } from './campusLivingStore';
import type { FixtureMode } from './fixtures';
import { playPixelSfx } from './pixelAudio';
import { PixelIcon } from './PixelSprites';
import type { UiIconName } from './spriteManifest';
import { BUILDING_META, type TimeOfDay, useTechEmpireStore } from './store';

interface HudBarProps {
  snapshot: TechEmpireV1.Snapshot;
  onOpenLegacyGame?: () => void;
  onOpenProjector?: () => void;
  onToggleDrawer?: () => void;
  drawerOpen?: boolean;
  hasUnreadLogs?: boolean;
}

const FIXTURE_ITEMS: Array<{ id: FixtureMode; label: string }> = [
  { id: 'campus', label: 'Campus 6×5' },
  { id: 'starter', label: 'Starter' },
  { id: 'lobby', label: 'Lobby' },
];

const TIME_META: Record<TimeOfDay, { label: string; icon: UiIconName; textCls: string }> = {
  day: { label: 'กลางวัน', icon: 'ico_sun', textCls: 'text-[#FDE68A]' },
  evening: { label: 'เย็น', icon: 'ico_sunset', textCls: 'text-[#FDBA74]' },
  night: { label: 'กลางคืน', icon: 'ico_moon', textCls: 'text-[#67E8F9]' },
};

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const diff = value - startVal;
    if (diff === 0) return undefined;

    const startTime = performance.now();
    const duration = 260;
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

export function HudBar({
  snapshot,
  onOpenLegacyGame,
  onOpenProjector,
  onToggleDrawer,
  drawerOpen = false,
  hasUnreadLogs = false,
}: HudBarProps) {
  const sessionMode = useTechEmpireStore((s) => s.sessionMode);
  const setSessionMode = useTechEmpireStore((s) => s.setSessionMode);
  const fixtureMode = useTechEmpireStore((s) => s.fixtureMode);
  const loadFixture = useTechEmpireStore((s) => s.loadFixture);
  const resetFixture = useTechEmpireStore((s) => s.resetFixture);
  const refreshLiveState = useTechEmpireStore((s) => s.refreshLiveState);
  const leaveLiveRoom = useTechEmpireStore((s) => s.leaveLiveRoom);
  const connectionState = useTechEmpireStore((s) => s.connectionState);
  const endTurn = useTechEmpireStore((s) => s.endTurn);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const timeOfDay = useTechEmpireStore((s) => s.timeOfDay);
  const cycleTimeOfDay = useTechEmpireStore((s) => s.cycleTimeOfDay);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const dayPhase = useCampusLivingStore((s) => s.dayPhase);
  const transitionTurnNumber = useCampusLivingStore((s) => s.transitionTurnNumber);

  const [openPopoverKey, setOpenPopoverKey] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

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
  const timeCfg = TIME_META[effectiveTime];

  const isLowTime = remainingSec !== null && remainingSec <= 10 && !isFinished;
  const shouldPulseEndTurn = !isFinished && turn.actionPointsRemaining <= 1;

  const activeWorkers = Math.max(0, resources.workforceTotal - resources.workforceIdle);

  const primaryResources: Array<{
    key: string;
    label: string;
    icon: UiIconName;
    valueNode: React.ReactNode;
    delta: string | null;
    deltaPositive: boolean;
    lines: string[];
  }> = [
    {
      key: 'money',
      label: 'เงินทุน',
      icon: 'ico_gold',
      valueNode: <AnimatedNumber value={resources.money} suffix="G" />,
      delta: `${company.netIncomeLastTurn >= 0 ? '+' : ''}${company.netIncomeLastTurn}`,
      deltaPositive: company.netIncomeLastTurn >= 0,
      lines: [
        `รายรับอาคาร: +${breakdown.moneyIn}G/วัน`,
        `ค่าดูแล: -${breakdown.upkeep}G · เงินเดือน: -${breakdown.salaries}G`,
        ...breakdown.producersOf('money').slice(0, 2),
      ],
    },
    {
      key: 'materials',
      label: 'วัตถุดิบ',
      icon: 'ico_material',
      valueNode: <AnimatedNumber value={resources.rawMaterials} />,
      delta: breakdown.rawIn > 0 ? `+${breakdown.rawIn}` : null,
      deltaPositive: true,
      lines: [
        `ผลิตต่อวัน: +${breakdown.rawIn}`,
        ...(breakdown.producersOf('rawMaterials').length > 0
          ? breakdown.producersOf('rawMaterials')
          : ['ยังไม่มีเหมืองที่ทำงานอยู่']),
      ],
    },
    {
      key: 'energy',
      label: 'พลังงาน',
      icon: 'ico_energy',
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
      label: 'พนักงาน',
      icon: 'ico_worker',
      valueNode: (
        <>
          <AnimatedNumber value={activeWorkers} />/<AnimatedNumber value={resources.workforceTotal} />
        </>
      ),
      delta: resources.workforceIdle > 0 ? `ว่าง ${resources.workforceIdle}` : null,
      deltaPositive: true,
      lines: [
        `กำลังทำงาน: ${activeWorkers} จาก ${resources.workforceTotal} คน`,
        `พร้อมรับงาน (ว่าง): ${resources.workforceIdle} คน`,
        `เงินเดือนรวม: -${breakdown.salaries}G/วัน`,
      ],
    },
    {
      key: 'research',
      label: 'แต้มวิจัย',
      icon: 'ico_research',
      valueNode: <AnimatedNumber value={resources.researchPoints} />,
      delta: breakdown.rpIn > 0 ? `+${breakdown.rpIn}` : null,
      deltaPositive: true,
      lines: [
        `ปลดล็อก: ${snapshot.city.research.unlockedTechIds.length}/${snapshot.city.research.catalog.length} เทคโนโลยี`,
        `ผลิตต่อวัน: +${breakdown.rpIn} RP`,
      ],
    },
  ];

  const secondaryLines = [
    `ชิ้นส่วน: ${resources.components} (+${breakdown.compIn}/วัน)`,
    `ข้อมูล: ${resources.data} (+${breakdown.dataIn}/วัน)`,
    `Compute: ${resources.computeUsed}/${resources.computeCapacity}`,
  ];

  return (
    <header className="px-panel-dark px-ui-root relative z-45 flex w-full shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 !border-[6px] !px-1.5 !py-1 sm:h-[54px] sm:flex-nowrap sm:!border-[12px] sm:!py-0">
      {/* Left: Back + Company Name + Day/Time Badge */}
      <div className="flex min-w-0 shrink-0 items-center gap-1.5">
        {onOpenLegacyGame && (
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              onOpenLegacyGame();
            }}
            title="กลับไปเกมเดิม (Life Sim)"
            aria-label="กลับไปเกมเดิม"
            className="px-btn-slate h-7 w-7 !border-[4px] !p-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        )}

        <div className="flex min-w-0 items-center gap-1.5">
          <span className="max-w-[96px] truncate text-xs font-bold tracking-wide text-white sm:max-w-[120px] xl:max-w-[165px]">
            {company.name}
          </span>
          <span
            className={`px-font-pixel hidden px-1 py-0.5 text-[9px] font-bold xl:inline ${
              sessionMode === 'live'
                ? 'bg-[#06B6D4]/20 text-[#67E8F9]'
                : 'bg-[#F59E0B]/20 text-[#FDE68A]'
            }`}
          >
            {sessionMode === 'live' ? (connectionState === 'connected' ? 'LIVE' : 'SYNC') : 'SANDBOX'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            playPixelSfx('click', sfxEnabled);
            cycleTimeOfDay();
          }}
          title="คลิกเพื่อสลับเวลา กลางวัน / เย็น / กลางคืน"
          className="px-hud-slot inline-flex shrink-0 items-center gap-1 px-1.5 py-0.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2 sm:py-1"
        >
          <PixelIcon name={timeCfg.icon} size={14} />
          <span className={`px-font-num whitespace-nowrap ${timeCfg.textCls}`}>
            D{displayDayNumber}
            <span className="hidden sm:inline">/{turn.maxTurns}</span>
          </span>
          <span className="hidden text-[11px] text-[#CBD5E1] xl:inline">· {timeCfg.label}</span>
        </button>
      </div>

      {/* Center: Compact Zero-Scroll Resource Slots (wraps cleanly as row 2 on <640px mobile) */}
      <div className="order-3 flex w-full min-w-0 items-center justify-between gap-1 sm:order-none sm:w-auto sm:justify-start">
        {primaryResources.map((chip) => {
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
                data-open={isOpen}
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setOpenPopoverKey((prev) => (prev === chip.key ? null : chip.key));
                }}
                className="px-hud-slot flex items-center gap-1 px-1.5 py-1 text-[11px] transition"
              >
                <PixelIcon name={chip.icon} size={15} />
                <span className="px-font-num font-bold text-white">{chip.valueNode}</span>
                {chip.delta && (
                  <span
                    className={`px-font-num hidden text-[10px] font-bold 2xl:inline ${
                      chip.deltaPositive ? 'text-[#4ADE80]' : 'text-[#F87171]'
                    }`}
                  >
                    {chip.delta}
                  </span>
                )}
              </button>

              {isOpen && (
                <div className="px-tooltip-dark absolute top-full left-0 z-50 mt-2 w-52 p-2 text-[11px]">
                  <div className="flex items-center gap-1.5 border-b border-white/15 pb-1 font-bold text-[#67E8F9]">
                    <PixelIcon name={chip.icon} size={14} />
                    <span>{chip.label}</span>
                  </div>
                  <ul className="mt-1.5 space-y-0.5 text-[#EBF0F5]">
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

        {/* Compact Secondary Resources Chip (Components & Data) */}
        <div
          className="relative hidden shrink-0 sm:block"
          onMouseEnter={() => setOpenPopoverKey('secondary')}
          onMouseLeave={() => setOpenPopoverKey((prev) => (prev === 'secondary' ? null : prev))}
        >
          <button
            type="button"
            data-open={openPopoverKey === 'secondary'}
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setOpenPopoverKey((prev) => (prev === 'secondary' ? null : 'secondary'));
            }}
            title="ชิ้นส่วน & ข้อมูล"
            className="px-hud-slot flex items-center gap-1.5 px-1.5 py-1 text-[11px] transition"
          >
            <span className="inline-flex items-center gap-1">
              <PixelIcon name="ico_component" size={14} />
              <span className="px-font-num font-bold text-[#CBD5E1]">{resources.components}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <PixelIcon name="ico_data" size={14} />
              <span className="px-font-num font-bold text-[#CBD5E1]">{resources.data}</span>
            </span>
          </button>

          {openPopoverKey === 'secondary' && (
            <div className="px-tooltip-dark absolute top-full right-0 z-50 mt-2 w-52 p-2 text-[11px]">
              <div className="border-b border-white/15 pb-1 font-bold text-[#67E8F9]">
                ชิ้นส่วน &amp; ข้อมูล
              </div>
              <ul className="mt-1.5 space-y-0.5 text-[#EBF0F5]">
                {secondaryLines.map((line) => (
                  <li key={line}>• {line}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Right: AP Pixel Pips + Clock + Gold End Turn CTA + Compact Utility Icons */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div
          title={`Action Points คงเหลือ ${turn.actionPointsRemaining}/${turn.actionPointsMax}`}
          className="px-hud-slot flex items-center gap-1 px-1.5 py-1"
        >
          <PixelIcon name="ico_ap" size={14} />
          <span className="flex items-center gap-0.5">
            {Array.from({ length: turn.actionPointsMax }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-2 border ${
                  idx < turn.actionPointsRemaining
                    ? 'border-[#14532D] bg-[#4ADE80]'
                    : 'border-[#1E324A] bg-[#0F172A]'
                }`}
              />
            ))}
          </span>
          <span className="px-font-num text-[11px] font-bold text-[#67E8F9]">
            {turn.actionPointsRemaining}
          </span>
        </div>

        {remainingSec !== null && (
          <div
            className={`px-hud-slot flex items-center gap-1 px-1.5 py-1 text-[11px] font-bold ${
              isLowTime ? 'animate-pulse border-[#DC2626] text-[#FCA5A5]' : 'text-white'
            }`}
          >
            <PixelIcon name="ico_clock" size={14} />
            <span className="px-font-num">{remainingSec}s</span>
          </div>
        )}

        <button
          type="button"
          disabled={isFinished || pendingAction}
          onClick={() => {
            playPixelSfx('click', sfxEnabled);
            void endTurn();
          }}
          className={`px-btn-gold !border-[6px] !px-2.5 !py-0.5 text-xs font-bold ${
            shouldPulseEndTurn ? 'pt-end-turn-pulse' : ''
          }`}
        >
          <PixelIcon name="ico_play" size={14} />
          <span>{isFinished ? 'จบเกม' : 'จบเทิร์น'}</span>
        </button>

        {/* Compact Utility Icon Buttons (Projector, Leaderboard/Log, Mode Settings) */}
        <div className="flex items-center gap-1 border-l border-white/15 pl-1">
          {onOpenProjector && (
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                onOpenProjector();
              }}
              title="เปิดจอโปรเจกเตอร์"
              aria-label="เปิดจอโปรเจกเตอร์"
              className="px-btn-slate hidden h-7 w-7 !border-[4px] !p-0 sm:inline-flex"
            >
              <PixelIcon name="ico_projector" size={15} />
            </button>
          )}

          {onToggleDrawer && (
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                onToggleDrawer();
              }}
              title="อันดับคะแนน, พนักงาน และบันทึกเหตุการณ์"
              aria-label="อันดับคะแนนและบันทึก"
              className={`relative h-7 w-7 !border-[4px] !p-0 ${
                drawerOpen ? 'px-btn-blue' : 'px-btn-slate'
              }`}
            >
              <PixelIcon name="ico_trophy" size={15} />
              {hasUnreadLogs && (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 border border-[#142233] bg-[#DC2626]" />
              )}
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setMenuOpen((v) => !v);
              }}
              title="สลับโหมดเกม / รีเซ็ต"
              aria-label="ตั้งค่าโหมดเกม"
              className={`h-7 w-7 !border-[4px] !p-0 ${menuOpen ? 'px-btn-blue' : 'px-btn-slate'}`}
            >
              <PixelIcon name="ico_settings" size={15} />
            </button>

            {menuOpen && (
              <div className="px-panel-light absolute top-full right-0 z-50 mt-2 w-56 p-2 text-xs">
                <div className="mb-1.5 text-[11px] font-bold text-[#142233]">โหมดการเล่น</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setSessionMode('live');
                      setMenuOpen(false);
                    }}
                    className={`!border-[4px] !py-1 text-[11px] ${
                      sessionMode === 'live' ? 'px-btn-blue' : 'px-btn-light'
                    }`}
                  >
                    ห้องเล่นสด
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setSessionMode('sandbox');
                      setMenuOpen(false);
                    }}
                    className={`!border-[4px] !py-1 text-[11px] ${
                      sessionMode === 'sandbox' ? 'px-btn-gold' : 'px-btn-light'
                    }`}
                  >
                    Sandbox
                  </button>
                </div>

                {sessionMode === 'sandbox' ? (
                  <>
                    <div className="mt-2.5 mb-1 text-[11px] font-bold text-[#142233]">ฉากทดลอง</div>
                    <div className="grid grid-cols-3 gap-1">
                      {FIXTURE_ITEMS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            playPixelSfx('click', sfxEnabled);
                            loadFixture(item.id);
                            setMenuOpen(false);
                          }}
                          className={`!border-[4px] !px-1 !py-1 text-[10px] ${
                            fixtureMode === item.id ? 'px-btn-blue' : 'px-btn-light'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        resetFixture();
                        setMenuOpen(false);
                      }}
                      className="px-btn-light mt-2 w-full !border-[5px] !py-1 text-[11px]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>รีเซ็ตเมืองใหม่</span>
                    </button>
                  </>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        void refreshLiveState();
                        setMenuOpen(false);
                      }}
                      className="px-btn-light w-full !border-[5px] !py-1 text-[11px]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>ซิงก์ข้อมูลล่าสุด</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        leaveLiveRoom();
                        setMenuOpen(false);
                      }}
                      className="px-btn-danger w-full !border-[5px] !py-1 text-[11px]"
                    >
                      <LogOut className="h-3 w-3" />
                      <span>ออกจากห้อง</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
