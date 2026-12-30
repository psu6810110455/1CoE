import type { TechEmpireV1 } from '@1coe/shared';
import {
  Crosshair,
  LogOut,
  Monitor,
  Radio,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Terminal,
  Trash2,
  Users,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BuildPalette, type DockTab } from './BuildPalette';
import { AMENITY_META, DEFENSE_META, useCampusLivingStore } from './campusLivingStore';
import { CityGridCanvas } from './CityGridCanvas';
import { DailyReportCard } from './DailyReportCard';
import type { FixtureMode } from './fixtures';
import { HostProjectorModal } from './HostProjectorModal';
import { HudBar } from './HudBar';
import { LobbyPreview } from './LobbyPreview';
import { MarketPanel } from './MarketPanel';
import { MatchResultPanel } from './MatchResultPanel';
import { MissionTracker } from './MissionTracker';
import './pixel-game-ui.css';
import './pixel-tech-ui.css';
import { playPixelSfx } from './pixelAudio';
import {
  AmenityPixelSprite,
  BuildingPixelSprite,
  DefensePixelSprite,
  EmotePixelSprite,
  NpcPixelSprite,
  PixelIcon,
} from './PixelSprites';
import { ResearchPanel } from './ResearchPanel';
import { RoomPortal } from './RoomPortal';
import type { UiIconName } from './spriteManifest';
import { BUILDING_META, useTechEmpireStore } from './store';

interface TechEmpireViewProps {
  onOpenLegacyGame: () => void;
}

type WorkspaceTab = 'city' | 'research' | 'market' | 'score';

const FIXTURE_TABS: { id: FixtureMode; label: string }[] = [
  { id: 'campus', label: 'Campus 6×5' },
  { id: 'starter', label: 'Starter' },
  { id: 'lobby', label: 'Lobby' },
];

const WORKSPACE_TABS: { id: WorkspaceTab; label: string; icon: UiIconName }[] = [
  { id: 'city', label: 'แผนที่เมือง', icon: 'ico_map' },
  { id: 'research', label: 'วิจัย', icon: 'ico_tech' },
  { id: 'market', label: 'ตลาดกลาง', icon: 'ico_market' },
  { id: 'score', label: 'คะแนน', icon: 'ico_trophy' },
];

const EMPLOYEE_STATE_BADGE: Record<TechEmpireV1.Employee['state'], { label: string; cls: string }> =
  {
    working: { label: 'ทำงาน', cls: 'bg-[#14532D] text-[#4ADE80]' },
    commuting: { label: 'เดินทาง', cls: 'bg-[#0E7490] text-[#67E8F9]' },
    resting: { label: 'พักผ่อน', cls: 'bg-[#78350F] text-[#FDE68A]' },
    evacuating: { label: 'อพยพ', cls: 'bg-[#7F1D1D] text-[#FEF3C7]' },
  };

function StatMeter({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-[10px]">
        <span className="font-bold text-[#334155]">{label}</span>
        <span className="px-font-num font-bold text-[#142233]">{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden border border-[#9EB0C4] bg-[#D4DDE7]">
        <div
          className="h-full transition-all"
          style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function isSnapshotState(value: TechEmpireV1.State | null): value is TechEmpireV1.Snapshot {
  return value !== null && 'city' in value;
}

export function TechEmpireView({ onOpenLegacyGame }: TechEmpireViewProps) {
  const sessionMode = useTechEmpireStore((s) => s.sessionMode);
  const fixtureMode = useTechEmpireStore((s) => s.fixtureMode);
  const state = useTechEmpireStore((s) => s.state);
  const liveState = useTechEmpireStore((s) => s.liveState);
  const connectionState = useTechEmpireStore((s) => s.connectionState);
  const selectedBuildingId = useTechEmpireStore((s) => s.selectedBuildingId);
  const selectedEmployeeId = useTechEmpireStore((s) => s.selectedEmployeeId);
  const buildTool = useTechEmpireStore((s) => s.buildTool);
  const zoom = useTechEmpireStore((s) => s.zoom);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
  const toasts = useTechEmpireStore((s) => s.toasts);
  const actionLog = useTechEmpireStore((s) => s.actionLog);

  const setSessionMode = useTechEmpireStore((s) => s.setSessionMode);
  const loadFixture = useTechEmpireStore((s) => s.loadFixture);
  const resetFixture = useTechEmpireStore((s) => s.resetFixture);
  const refreshLiveState = useTechEmpireStore((s) => s.refreshLiveState);
  const leaveLiveRoom = useTechEmpireStore((s) => s.leaveLiveRoom);
  const selectBuilding = useTechEmpireStore((s) => s.selectBuilding);
  const selectEmployee = useTechEmpireStore((s) => s.selectEmployee);
  const setBuildTool = useTechEmpireStore((s) => s.setBuildTool);
  const setZoom = useTechEmpireStore((s) => s.setZoom);
  const focusTarget = useTechEmpireStore((s) => s.focusTarget);
  const dismissToast = useTechEmpireStore((s) => s.dismissToast);
  const repairBuildingLocal = useTechEmpireStore((s) => s.repairBuildingLocal);
  const repairAllBuildingsLocal = useTechEmpireStore((s) => s.repairAllBuildingsLocal);
  const upgradeBuildingLocal = useTechEmpireStore((s) => s.upgradeBuildingLocal);
  const toggleBuildingPauseLocal = useTechEmpireStore((s) => s.toggleBuildingPauseLocal);

  const amenities = useCampusLivingStore((s) => s.amenities);
  const defenses = useCampusLivingStore((s) => s.defenses);
  const dayPhase = useCampusLivingStore((s) => s.dayPhase);
  const amenityBuildTool = useCampusLivingStore((s) => s.amenityBuildTool);
  const defenseBuildTool = useCampusLivingStore((s) => s.defenseBuildTool);
  const selectedAmenityId = useCampusLivingStore((s) => s.selectedAmenityId);
  const selectedDefenseId = useCampusLivingStore((s) => s.selectedDefenseId);
  const npcRoutines = useCampusLivingStore((s) => s.npcRoutines);
  const setAmenityBuildTool = useCampusLivingStore((s) => s.setAmenityBuildTool);
  const setDefenseBuildTool = useCampusLivingStore((s) => s.setDefenseBuildTool);
  const selectAmenity = useCampusLivingStore((s) => s.selectAmenity);
  const selectDefense = useCampusLivingStore((s) => s.selectDefense);
  const selectVehicle = useCampusLivingStore((s) => s.selectVehicle);
  const treatTeamAtAmenity = useCampusLivingStore((s) => s.treatTeamAtAmenity);
  const removeAmenity = useCampusLivingStore((s) => s.removeAmenity);
  const removeDefense = useCampusLivingStore((s) => s.removeDefense);

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('city');
  const [dockTab, setDockTab] = useState<DockTab>('core');
  const [showProjector, setShowProjector] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [disasterOpen, setDisasterOpen] = useState(false);
  const [seenLogCount, setSeenLogCount] = useState(actionLog.length);

  const hasUnreadLogs = !drawerOpen && actionLog.length > seenLogCount;

  const showRoomPortal = sessionMode === 'live' && liveState === null;
  const activeState = sessionMode === 'live' ? liveState : state;
  const snapshot = isSnapshotState(activeState) ? activeState : null;
  const lobby: TechEmpireV1.Lobby | null =
    activeState !== null && !isSnapshotState(activeState) ? activeState : null;

  const selectedAmenity = amenities.find((a) => a.id === selectedAmenityId);
  const selectedDefense = defenses.find((d) => d.id === selectedDefenseId);
  const selectedBuilding = snapshot
    ? snapshot.city.buildings.find((b) => b.buildingId === selectedBuildingId)
    : undefined;
  const selectedEmployee = snapshot
    ? snapshot.city.employees.find((e) => e.employeeId === selectedEmployeeId)
    : undefined;
  const selectedEmployeeRoutine = selectedEmployee
    ? npcRoutines[selectedEmployee.employeeId]
    : undefined;
  const amenityVisitors =
    selectedAmenity && snapshot
      ? snapshot.city.employees.filter(
          (e) => npcRoutines[e.employeeId]?.venueId === selectedAmenity.id,
        )
      : [];

  const hasInspectorSelection = Boolean(
    selectedAmenity || selectedDefense || selectedBuilding || selectedEmployee,
  );

  const activeDisaster = snapshot?.activeEvents[0] ?? null;
  const damagedBuildings = snapshot
    ? snapshot.city.buildings.filter((b) => b.status === 'damaged')
    : [];
  const totalRepairCost = damagedBuildings.reduce((sum, b) => sum + (b.repairCost ?? 60), 0);

  const closeInspector = useCallback(() => {
    selectBuilding(null);
    selectEmployee(null);
    selectAmenity(null);
    selectDefense(null);
    selectVehicle(null);
  }, [selectBuilding, selectEmployee, selectAmenity, selectDefense, selectVehicle]);

  // Global keyboard shortcuts (ESC, B, +, -, 0) — disabled while typing in form inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable),
      );
      if (isTyping) return;

      if (e.key === 'Escape') {
        if (buildTool || amenityBuildTool || defenseBuildTool) {
          playPixelSfx('click', sfxEnabled);
          setBuildTool(null);
          setAmenityBuildTool(null);
          setDefenseBuildTool(null);
        } else if (disasterOpen) {
          setDisasterOpen(false);
        } else if (showProjector) {
          setShowProjector(false);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        } else if (hasInspectorSelection) {
          closeInspector();
        }
        return;
      }

      if ((e.key === 'b' || e.key === 'B') && workspaceTab === 'city' && snapshot) {
        playPixelSfx('click', sfxEnabled);
        setDockCollapsed((prev) => !prev);
        return;
      }

      if (workspaceTab === 'city' && snapshot) {
        if (e.key === '+' || e.key === '=') {
          setZoom(zoom + 0.15);
        } else if (e.key === '-' || e.key === '_') {
          setZoom(zoom - 0.15);
        } else if (e.key === '0') {
          setZoom(1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    buildTool,
    amenityBuildTool,
    defenseBuildTool,
    disasterOpen,
    showProjector,
    drawerOpen,
    hasInspectorSelection,
    workspaceTab,
    snapshot,
    zoom,
    sfxEnabled,
    setBuildTool,
    setAmenityBuildTool,
    setDefenseBuildTool,
    selectBuilding,
    selectEmployee,
    selectAmenity,
    selectDefense,
    selectVehicle,
    closeInspector,
    setZoom,
  ]);

  const isCityViewport = Boolean(snapshot && workspaceTab === 'city');

  return (
    <div
      className={`px-ui-root flex flex-col text-[#142233] ${
        isCityViewport
          ? 'px-world-backdrop h-screen w-screen overflow-hidden'
          : !snapshot
            ? 'min-h-screen bg-[#1E324A]'
            : 'px-world-backdrop min-h-screen pb-16'
      }`}
    >
      {/* Portal / Lobby Header (only shown before entering a match) */}
      {!snapshot && (
        <header className="px-panel-dark z-40 shrink-0 !border-x-0 !border-t-0 !border-b-[6px] text-white">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-1">
            <div className="flex items-center gap-2">
              <span className="px-font-pixel bg-[#142233] px-2 py-0.5 text-[11px] font-bold text-[#67E8F9]">
                1CoE: TECH EMPIRE
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setSessionMode('live');
                  }}
                  className={`!border-[4px] !px-2 !py-0.5 text-[10px] ${
                    sessionMode === 'live' ? 'px-btn-blue' : 'px-btn-slate'
                  }`}
                >
                  <Radio className="h-3 w-3" />
                  <span>ห้องเล่นสด</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setSessionMode('sandbox');
                  }}
                  className={`!border-[4px] !px-2 !py-0.5 text-[10px] ${
                    sessionMode === 'sandbox' ? 'px-btn-gold' : 'px-btn-slate'
                  }`}
                >
                  Sandbox
                </button>
              </div>

              {sessionMode === 'live' && liveState && (
                <span className="px-font-pixel hidden items-center gap-1 bg-[#142233] px-1.5 py-0.5 text-[9px] text-[#4ADE80] md:inline-flex">
                  {connectionState === 'connected' ? (
                    <Radio className="h-2.5 w-2.5" />
                  ) : (
                    <WifiOff className="h-2.5 w-2.5 text-[#FBBF24]" />
                  )}
                  <span>{connectionState}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {sessionMode === 'sandbox' ? (
                <>
                  <div className="hidden items-center gap-1 sm:flex">
                    {FIXTURE_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          playPixelSfx('click', sfxEnabled);
                          loadFixture(tab.id);
                        }}
                        className={`!border-[4px] !px-2 !py-0.5 text-[10px] ${
                          fixtureMode === tab.id ? 'px-btn-light' : 'px-btn-slate'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      resetFixture();
                    }}
                    title="รีเซ็ตฉาก"
                    className="px-btn-slate !border-[4px] !px-2 !py-0.5 text-[10px]"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </>
              ) : (
                liveState && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        void refreshLiveState();
                      }}
                      title="ซิงก์ข้อมูลล่าสุด"
                      className="px-btn-slate !border-[4px] !px-2 !py-0.5 text-[10px]"
                    >
                      <RefreshCw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        leaveLiveRoom();
                      }}
                      title="ออกจากห้อง"
                      className="px-btn-danger !border-[4px] !px-2 !py-0.5 text-[10px]"
                    >
                      <LogOut className="h-3 w-3" />
                    </button>
                  </>
                )
              )}

              {activeState && (
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setShowProjector(true);
                  }}
                  className="px-btn-gold !border-[4px] !px-2 !py-0.5 text-[10px]"
                >
                  <Monitor className="h-3 w-3" />
                  <span className="hidden md:inline">โปรเจกเตอร์</span>
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Single 1-Row Top Game HUD Bar (when in-game) */}
      {snapshot && (
        <HudBar
          snapshot={snapshot}
          onOpenLegacyGame={onOpenLegacyGame}
          onOpenProjector={() => setShowProjector(true)}
          onToggleDrawer={() => {
            setDrawerOpen((prev) => {
              const next = !prev;
              if (next) setSeenLogCount(actionLog.length);
              return next;
            });
          }}
          drawerOpen={drawerOpen}
          hasUnreadLogs={hasUnreadLogs}
        />
      )}

      {/* Main Content Shell */}
      {showRoomPortal ? (
        <main className="relative flex-1">
          <RoomPortal />
        </main>
      ) : lobby ? (
        <main className="relative flex-1">
          <LobbyPreview lobby={lobby} onOpenProjector={() => setShowProjector(true)} />
        </main>
      ) : snapshot ? (
        workspaceTab === 'city' ? (
          /* Full-Viewport Seamless Pixel City World */
          <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Full-Bleed Map Canvas */}
            <CityGridCanvas snapshot={snapshot} />

            {/* Top-Left Collapsed Quest Tracker Chip */}
            <MissionTracker snapshot={snapshot} />

            {/* Auto Daily Report Summary Card on New Day */}
            <DailyReportCard snapshot={snapshot} />

            {/* Damaged Buildings Quick Focus & Repair All Chip */}
            {damagedBuildings.length > 0 && (
              <div
                className={`absolute left-3 z-40 flex items-center gap-1 transition-all ${
                  dayPhase !== 'day' ? 'top-24' : 'top-14'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    const first = damagedBuildings[0];
                    selectBuilding(first.buildingId);
                    focusTarget('building', first.buildingId);
                  }}
                  title="โฟกัสอาคารที่เสียหาย"
                  className="px-alert-banner flex items-center gap-1.5 !border-[5px] !px-2 !py-0.5 text-[11px] font-bold shadow-[2px_2px_0_#142233]"
                >
                  <PixelIcon name="ico_warning" size={13} />
                  <span>เสียหาย {damagedBuildings.length} หลัง</span>
                </button>
                {sessionMode === 'sandbox' && (
                  <button
                    type="button"
                    onClick={() => repairAllBuildingsLocal()}
                    className="px-btn-gold !border-[5px] !px-2 !py-0.5 text-[11px] shadow-[2px_2px_0_#142233]"
                  >
                    <Wrench className="h-3 w-3" />
                    <span>ซ่อมทั้งหมด ({totalRepairCost}G)</span>
                  </button>
                )}
              </div>
            )}

            {/* Top-Center Compact Clickable Disaster Warning Chip (row 2 on <640px mobile so it never overlaps Quest chip) */}
            {activeDisaster && (
              <div
                className={`absolute left-1/2 z-40 -translate-x-1/2 transition-all ${
                  dayPhase !== 'day' ? 'top-24 sm:top-12' : 'top-14 sm:top-3'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setDisasterOpen((v) => !v);
                  }}
                  className="px-alert-banner flex items-center gap-2 !border-[6px] !px-2.5 !py-0.5 text-xs font-bold shadow-[2px_2px_0_#142233]"
                >
                  <PixelIcon name="ico_warning" size={15} />
                  <span className="max-w-[180px] truncate text-[#FEF3C7]">
                    {activeDisaster.title}
                  </span>
                  <span className="px-font-num bg-[#142233]/80 px-1.5 py-0.5 text-[10px] text-[#FACC15]">
                    {activeDisaster.remainingTurns} วัน
                  </span>
                  <span className="hidden items-center gap-1 sm:inline-flex">
                    <span className="h-2 w-12 overflow-hidden border border-[#142233] bg-[#142233]">
                      <span
                        className="block h-full bg-[#4ADE80]"
                        style={{ width: `${Math.min(100, activeDisaster.readinessScore)}%` }}
                      />
                    </span>
                    <span className="px-font-num text-[10px] text-[#4ADE80]">
                      {activeDisaster.readinessScore}%
                    </span>
                  </span>
                </button>

                {disasterOpen && (
                  <div className="px-panel-light mt-1.5 w-72 !border-[8px] !p-2.5 text-xs shadow-[3px_3px_0_#142233]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#991B1B]">{activeDisaster.title}</span>
                      <button
                        type="button"
                        onClick={() => setDisasterOpen(false)}
                        aria-label="ปิดรายละเอียดภัยพิบัติ"
                      >
                        <PixelIcon name="ico_close" size={14} />
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#334155]">
                      {activeDisaster.description}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#142233]">
                        ความพร้อมป้องกัน:{' '}
                        <strong className="px-font-num text-[#16A34A]">
                          {activeDisaster.readinessScore}%
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playPixelSfx('click', sfxEnabled);
                          setDockCollapsed(false);
                          setDockTab('defenses');
                          setDisasterOpen(false);
                        }}
                        className="px-btn-blue !border-[5px] !px-2 !py-0.5 text-[11px]"
                      >
                        <PixelIcon name="ico_shield" size={13} />
                        <span>ซื้ออุปกรณ์ป้องกัน</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Compact Right Inspector (Bottom Sheet on Mobile <640px, Right Card on Desktop) */}
            {hasInspectorSelection && (
              <aside className="px-panel-light absolute right-2 bottom-28 left-2 z-45 !border-[8px] !p-0 shadow-[3px_3px_0_#142233] sm:top-14 sm:right-3 sm:bottom-auto sm:left-auto sm:w-72">
                {selectedBuilding && (
                  <div>
                    <div className="flex items-center justify-between gap-2 bg-[#1E324A] px-2.5 py-2 text-white">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="px-slot flex h-10 w-10 shrink-0 items-center justify-center !border-[4px] !p-0.5">
                          <BuildingPixelSprite
                            type={selectedBuilding.type}
                            status={selectedBuilding.status}
                            animated
                            className={selectedBuilding.footprint.w > 1 ? 'h-7 w-9' : 'h-7 w-7'}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">
                            {BUILDING_META[selectedBuilding.type].labelTh}{' '}
                            <span className="px-font-num text-[#67E8F9]">
                              Lv.{selectedBuilding.level}
                            </span>
                          </div>
                          <div className="px-font-num text-[10px] text-[#9EB0C4]">
                            ({selectedBuilding.x}, {selectedBuilding.y}) ·{' '}
                            {selectedBuilding.footprint.w}×{selectedBuilding.footprint.h}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playPixelSfx('click', sfxEnabled);
                          closeInspector();
                        }}
                        aria-label="ปิด"
                        className="shrink-0 p-0.5 hover:brightness-110"
                      >
                        <PixelIcon name="ico_close" size={16} />
                      </button>
                    </div>

                    <div className="space-y-2 p-2.5">
                      <p className="text-[11px] leading-snug text-[#334155]">
                        {BUILDING_META[selectedBuilding.type].description}
                      </p>

                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="px-slot !border-[5px] !p-1.5">
                          <div className="text-[10px] text-[#475569]">พนักงาน</div>
                          <div className="px-font-num text-xs font-bold text-[#142233]">
                            {selectedBuilding.assignedWorkers}/{selectedBuilding.maxWorkers} คน
                          </div>
                        </div>
                        <div className="px-slot !border-[5px] !p-1.5">
                          <div className="text-[10px] text-[#475569]">ค่าดูแล</div>
                          <div className="px-font-num text-xs font-bold text-[#142233]">
                            -{selectedBuilding.upkeepPerTurn}G/วัน
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {sessionMode === 'sandbox' &&
                          selectedBuilding.status === 'active' &&
                          selectedBuilding.level < 3 && (
                            <button
                              type="button"
                              onClick={() => upgradeBuildingLocal(selectedBuilding.buildingId)}
                              className="px-btn-blue w-full !border-[6px] !py-1 text-xs"
                            >
                              <PixelIcon name="ico_upgrade" size={14} />
                              <span>
                                อัปเกรด Lv.{selectedBuilding.level + 1} (
                                {selectedBuilding.level * 120}G)
                              </span>
                            </button>
                          )}

                        <div className="flex gap-1.5">
                          {sessionMode === 'sandbox' &&
                            (selectedBuilding.status === 'active' ||
                              selectedBuilding.status === 'paused') && (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleBuildingPauseLocal(selectedBuilding.buildingId)
                                }
                                className="px-btn-light flex-1 !border-[5px] !py-1 text-[11px]"
                              >
                                <PixelIcon
                                  name={
                                    selectedBuilding.status === 'active' ? 'ico_pause' : 'ico_play'
                                  }
                                  size={13}
                                />
                                <span>
                                  {selectedBuilding.status === 'active' ? 'พักเครื่อง' : 'เดินเครื่อง'}
                                </span>
                              </button>
                            )}

                          <button
                            type="button"
                            onClick={() => focusTarget('building', selectedBuilding.buildingId)}
                            title="โฟกัสบนแผนที่"
                            className="px-btn-light !border-[5px] !px-2 !py-1 text-[11px]"
                          >
                            <Crosshair className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {selectedBuilding.status === 'damaged' && (
                          <div className="flex items-center justify-between gap-2 border-2 border-[#DC2626] bg-[#FEF2F2] px-2 py-1 text-[11px] font-bold text-[#991B1B]">
                            <span>เสียหาย ({selectedBuilding.repairCost ?? 60}G)</span>
                            {sessionMode === 'sandbox' && (
                              <button
                                type="button"
                                onClick={() => repairBuildingLocal(selectedBuilding.buildingId)}
                                className="px-btn-danger !border-[4px] !px-2 !py-0.5 text-[10px]"
                              >
                                <Wrench className="h-3 w-3" />
                                <span>ซ่อม</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {selectedDefense && !selectedBuilding && (
                  <div>
                    <div className="flex items-center justify-between gap-2 bg-[#1E324A] px-2.5 py-2 text-white">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="px-slot flex h-10 w-10 shrink-0 items-center justify-center !border-[4px] !p-0.5">
                          <DefensePixelSprite type={selectedDefense.type} animated className="h-8 w-8" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">
                            {DEFENSE_META[selectedDefense.type].labelTh}
                          </div>
                          <div className="px-font-num text-[10px] text-[#4ADE80]">
                            +{DEFENSE_META[selectedDefense.type].readinessBonus}% ป้องกัน
                          </div>
                        </div>
                      </div>
                      <button type="button" onClick={closeInspector} aria-label="ปิด">
                        <PixelIcon name="ico_close" size={16} />
                      </button>
                    </div>
                    <div className="space-y-2 p-2.5">
                      <p className="text-[11px] leading-snug text-[#334155]">
                        {DEFENSE_META[selectedDefense.type].description}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeDefense(selectedDefense.id)}
                        className="px-btn-danger w-full !border-[5px] !py-1 text-[11px]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>รื้อถอนอุปกรณ์ป้องกัน</span>
                      </button>
                    </div>
                  </div>
                )}

                {selectedAmenity && !selectedBuilding && !selectedDefense && (
                  <div>
                    <div className="flex items-center justify-between gap-2 bg-[#1E324A] px-2.5 py-2 text-white">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="px-slot flex h-10 w-10 shrink-0 items-center justify-center !border-[4px] !p-0.5">
                          <AmenityPixelSprite type={selectedAmenity.type} animated className="h-8 w-8" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">
                            {AMENITY_META[selectedAmenity.type].labelTh}
                          </div>
                          <div className="text-[10px] text-[#9EB0C4]">
                            ผู้มาพัก {amenityVisitors.length} คน
                          </div>
                        </div>
                      </div>
                      <button type="button" onClick={closeInspector} aria-label="ปิด">
                        <PixelIcon name="ico_close" size={16} />
                      </button>
                    </div>
                    <div className="space-y-2 p-2.5">
                      <p className="text-[11px] leading-snug text-[#334155]">
                        {AMENITY_META[selectedAmenity.type].description}
                      </p>
                      {amenityVisitors.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {amenityVisitors.map((emp) => (
                            <span
                              key={emp.employeeId}
                              className="inline-flex items-center gap-1 border border-[#9EB0C4] bg-white px-1.5 py-0.5 text-[10px] font-bold"
                            >
                              <EmotePixelSprite
                                type={AMENITY_META[selectedAmenity.type].breakEmote}
                                sizePx={13}
                              />
                              <span>{emp.name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => treatTeamAtAmenity(selectedAmenity.id, snapshot)}
                          className="px-btn-gold flex-1 !border-[5px] !py-1 text-[11px]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>เลี้ยงเบรกทั้งทีม</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAmenity(selectedAmenity.id)}
                          title="รื้อถอน"
                          className="px-btn-danger !border-[5px] !px-2 !py-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {selectedEmployee && !selectedBuilding && !selectedDefense && !selectedAmenity && (
                  <div>
                    <div className="flex items-center justify-between gap-2 bg-[#1E324A] px-2.5 py-2 text-white">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="px-slot flex h-10 w-10 shrink-0 items-center justify-center !border-[4px] !p-0.5">
                          <NpcPixelSprite
                            role={selectedEmployee.role}
                            state={selectedEmployee.state}
                            seedIndex={0}
                            sizePx={30}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold">
                              {selectedEmployee.name}
                            </span>
                            <span
                              className={`px-1 text-[9px] font-bold ${
                                EMPLOYEE_STATE_BADGE[selectedEmployee.state].cls
                              }`}
                            >
                              {EMPLOYEE_STATE_BADGE[selectedEmployee.state].label}
                            </span>
                          </div>
                          <div className="truncate text-[10px] text-[#9EB0C4]">
                            {selectedEmployee.role} · {selectedEmployee.salary}G/วัน
                          </div>
                        </div>
                      </div>
                      <button type="button" onClick={closeInspector} aria-label="ปิด">
                        <PixelIcon name="ico_close" size={16} />
                      </button>
                    </div>
                    <div className="space-y-2 p-2.5">
                      {selectedEmployeeRoutine && (
                        <div className="px-slot flex items-center gap-1.5 !border-[4px] !px-2 !py-1 text-[11px] font-bold">
                          {selectedEmployeeRoutine.emote && (
                            <EmotePixelSprite type={selectedEmployeeRoutine.emote} sizePx={14} />
                          )}
                          <span className="truncate">{selectedEmployeeRoutine.statusText}</span>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <StatMeter label="ทักษะ" value={selectedEmployee.skill} color="#2563EB" />
                        <StatMeter label="พลังงาน" value={selectedEmployee.energy} color="#06B6D4" />
                        <StatMeter
                          label="ความสุข"
                          value={selectedEmployee.happiness}
                          color="#16A34A"
                        />
                        <StatMeter label="ความเครียด" value={selectedEmployee.stress} color="#DC2626" />
                      </div>
                    </div>
                  </div>
                )}
              </aside>
            )}

            {/* Unified Bottom Game Dock: Responsive Stack on Mobile, Side-by-Side on Desktop */}
            <div className="z-40 flex shrink-0 flex-col-reverse gap-1.5 px-2 pt-1 pb-2 sm:flex-row sm:items-end sm:justify-between sm:gap-2 sm:px-3 sm:pb-2.5">
              {/* Pixel Game Mode Bar (Full-Width on Mobile, Bottom-Left on Desktop) */}
              <nav className="px-panel-dark grid shrink-0 grid-cols-4 gap-1 !border-[6px] !p-1 shadow-[3px_3px_0_#142233] sm:flex sm:items-center">
                {WORKSPACE_TABS.map((tab) => {
                  const active = workspaceTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        setWorkspaceTab(tab.id);
                      }}
                      className={`!border-[5px] !px-1.5 !py-1 text-[10px] sm:!px-2.5 sm:text-[11px] ${
                        active ? 'px-btn-gold' : 'px-btn-slate'
                      }`}
                    >
                      <PixelIcon name={tab.icon} size={14} />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Collapsible Inventory Build Dock */}
              <div className="min-w-0 flex-1">
                <BuildPalette
                  snapshot={snapshot}
                  collapsed={dockCollapsed}
                  onToggleCollapse={() => setDockCollapsed((v) => !v)}
                  activeTab={dockTab}
                  onTabChange={setDockTab}
                />
              </div>
            </div>
          </main>
        ) : (
          /* Non-Map Tabs (Research / Market / Score) with matching bottom Pixel Game Mode Bar */
          <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-3 pt-4 pb-20">
            {snapshot.room.status === 'finished' && workspaceTab !== 'score' && (
              <MatchResultPanel snapshot={snapshot} />
            )}
            {workspaceTab === 'research' && <ResearchPanel snapshot={snapshot} />}
            {workspaceTab === 'market' && <MarketPanel snapshot={snapshot} />}
            {workspaceTab === 'score' && <MatchResultPanel snapshot={snapshot} />}

            <nav className="px-panel-dark fixed bottom-3 left-1/2 z-45 flex -translate-x-1/2 items-center gap-1 !border-[6px] !p-1 shadow-[3px_3px_0_#142233]">
              {WORKSPACE_TABS.map((tab) => {
                const active = workspaceTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setWorkspaceTab(tab.id);
                    }}
                    className={`!border-[5px] !px-2.5 !py-1 text-[11px] ${
                      active ? 'px-btn-gold' : 'px-btn-slate'
                    }`}
                  >
                    <PixelIcon name={tab.icon} size={15} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </main>
        )
      ) : null}

      {/* Leaderboard, Workforce & Activity Log Drawer */}
      {drawerOpen && snapshot && (
        <div className="px-panel-light fixed top-14 right-3 z-50 flex max-h-[calc(100vh-4.5rem)] w-80 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden !border-[8px] !p-0 shadow-[3px_3px_0_#142233]">
          <div className="flex items-center justify-between bg-[#1E324A] px-3 py-2 text-white">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <PixelIcon name="ico_trophy" size={15} />
              <span>อันดับ · พนักงาน · บันทึก</span>
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="ปิดหน้าต่างอันดับและบันทึก"
            >
              <PixelIcon name="ico_close" size={15} />
            </button>
          </div>

          <div className="px-scroll space-y-3 overflow-y-auto p-3">
            {/* Leaderboard */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#334155]">
                <span>อันดับในห้อง ({snapshot.leaderboard.length})</span>
                {snapshot.city.research.activeResearch && (
                  <span className="px-font-num text-[#2563EB]">
                    วิจัย {snapshot.city.research.activeResearch.progress}%
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {snapshot.leaderboard.map((row) => {
                  const isSelf = row.playerId === snapshot.self.playerId;
                  return (
                    <div
                      key={row.playerId}
                      className={`flex items-center justify-between !border-[5px] !px-2 !py-1.5 text-xs ${
                        isSelf ? 'px-slot-selected' : 'px-slot'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-font-num flex h-5 w-5 items-center justify-center bg-[#142233] text-[10px] font-bold text-[#FBBF24]">
                          {row.rank}
                        </span>
                        <div>
                          <div className="font-bold text-[#142233]">{row.companyName}</div>
                          <div className="text-[10px] text-[#475569]">{row.displayName}</div>
                        </div>
                      </div>
                      <div className="px-font-num text-right">
                        <div className="font-bold text-[#2563EB]">{row.totalScore} pts</div>
                        <div className="text-[10px] text-[#475569]">
                          {row.valuation.toLocaleString()}G
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Workforce Quick-Jump */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#334155]">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>พนักงาน ({snapshot.city.employees.length})</span>
                </span>
                <span className="px-font-num">ว่าง {snapshot.city.company.resources.workforceIdle}</span>
              </div>
              <div className="space-y-1">
                {snapshot.city.employees.map((emp, idx) => (
                  <button
                    key={emp.employeeId}
                    type="button"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setWorkspaceTab('city');
                      selectAmenity(null);
                      selectEmployee(emp.employeeId);
                      focusTarget('employee', emp.employeeId);
                      setDrawerOpen(false);
                    }}
                    className="px-slot flex w-full items-center justify-between !border-[5px] !px-2 !py-1 text-left hover:brightness-105"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <NpcPixelSprite role={emp.role} state={emp.state} seedIndex={idx} sizePx={24} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[#142233]">{emp.name}</div>
                        <div className="truncate text-[10px] text-[#475569]">
                          {npcRoutines[emp.employeeId]?.statusText ?? emp.role}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 text-[9px] font-bold ${
                        EMPLOYEE_STATE_BADGE[emp.state].cls
                      }`}
                    >
                      {EMPLOYEE_STATE_BADGE[emp.state].label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Activity Terminal Log */}
            <div>
              <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[#334155]">
                <Terminal className="h-3.5 w-3.5" />
                <span>บันทึกเหตุการณ์</span>
              </div>
              <ul className="space-y-1 border-2 border-[#142233] bg-[#142233] p-2 font-mono-num text-[10px] text-[#67E8F9]">
                {actionLog.slice(0, 6).map((line, index) => (
                  <li key={`${line}-${index}`} className="leading-snug">
                    &gt; {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Pixel Terminal Toast Stack (cleanly above Bottom Game Dock) */}
      {toasts.length > 0 && (
        <div className="fixed right-3 bottom-36 z-50 flex w-72 flex-col gap-1.5">
          {toasts.map((toast) => {
            const accent =
              toast.tone === 'error'
                ? '#DC2626'
                : toast.tone === 'warning'
                  ? '#F59E0B'
                  : toast.tone === 'success'
                    ? '#4ADE80'
                    : '#38BDF8';
            return (
              <div
                key={toast.id}
                className="px-tooltip-dark flex items-start justify-between gap-2 !border-[6px] !p-2 shadow-[2px_2px_0_#142233]"
                style={{ borderLeftColor: accent }}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold" style={{ color: accent }}>
                    {toast.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#EBF0F5]">{toast.detail}</div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="ปิดการแจ้งเตือน"
                  className="shrink-0 p-0.5 text-[#9EB0C4] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {showProjector && activeState && (
        <HostProjectorModal state={activeState} onClose={() => setShowProjector(false)} />
      )}
    </div>
  );
}
