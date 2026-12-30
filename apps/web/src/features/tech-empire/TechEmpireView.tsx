import type { TechEmpireV1 } from '@1coe/shared';
import {
  AlertTriangle,
  ArrowUpCircle,
  Building2,
  Coffee,
  Crosshair,
  FlaskConical,
  LogOut,
  Map as MapIcon,
  Monitor,
  PauseCircle,
  PlayCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Store,
  Terminal,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BuildPalette } from './BuildPalette';
import { AMENITY_META, DEFENSE_META, useCampusLivingStore } from './campusLivingStore';
import { CityGridCanvas } from './CityGridCanvas';
import type { FixtureMode } from './fixtures';
import { HostProjectorModal } from './HostProjectorModal';
import { HudBar } from './HudBar';
import { LobbyPreview } from './LobbyPreview';
import { MarketPanel } from './MarketPanel';
import { MatchResultPanel } from './MatchResultPanel';
import { MissionTracker } from './MissionTracker';
import './pixel-tech-ui.css';
import { playPixelSfx } from './pixelAudio';
import {
  AmenityPixelSprite,
  BuildingPixelSprite,
  DefensePixelSprite,
  EmotePixelSprite,
  NpcPixelSprite,
} from './PixelSprites';
import { ResearchPanel } from './ResearchPanel';
import { RoomPortal } from './RoomPortal';
import { BUILDING_META, useTechEmpireStore } from './store';

interface TechEmpireViewProps {
  onOpenLegacyGame: () => void;
}

type WorkspaceTab = 'city' | 'research' | 'market' | 'score';

const FIXTURE_TABS: { id: FixtureMode; label: string }[] = [
  { id: 'campus', label: 'Campus 6×5' },
  { id: 'starter', label: 'M2' },
  { id: 'lobby', label: 'Lobby' },
];

const WORKSPACE_TABS: { id: WorkspaceTab; label: string; icon: typeof MapIcon }[] = [
  { id: 'city', label: 'แผนที่เมือง', icon: MapIcon },
  { id: 'research', label: 'วิจัย', icon: FlaskConical },
  { id: 'market', label: 'ตลาดกลาง', icon: Store },
  { id: 'score', label: 'คะแนน', icon: Trophy },
];

const EMPLOYEE_STATE_BADGE: Record<TechEmpireV1.Employee['state'], { label: string; cls: string }> =
  {
    working: { label: 'WORKING', cls: 'bg-[#ECFDF5] text-[#047857] border-[#10B981]' },
    commuting: { label: 'COMMUTING', cls: 'bg-[#ECFEFF] text-[#0E7490] border-[#06B6D4]' },
    resting: { label: 'RESTING', cls: 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]' },
    evacuating: { label: 'EVACUATING', cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#EF4444]' },
  };

function StatMeter({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px]">
        <span className="font-semibold text-[#475569]">{label}</span>
        <span className="font-mono-num font-black text-[#0F2942]">{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden bg-[#E2E8F0]">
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
  const upgradeBuildingLocal = useTechEmpireStore((s) => s.upgradeBuildingLocal);
  const toggleBuildingPauseLocal = useTechEmpireStore((s) => s.toggleBuildingPauseLocal);

  const amenities = useCampusLivingStore((s) => s.amenities);
  const defenses = useCampusLivingStore((s) => s.defenses);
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
  const [showProjector, setShowProjector] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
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

  function closeInspector() {
    selectBuilding(null);
    selectEmployee(null);
    selectAmenity(null);
    selectDefense(null);
    selectVehicle(null);
  }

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
          return;
        }
        if (showProjector) {
          setShowProjector(false);
          return;
        }
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
        if (hasInspectorSelection) {
          playPixelSfx('click', sfxEnabled);
          selectBuilding(null);
          selectEmployee(null);
          selectAmenity(null);
          selectDefense(null);
          selectVehicle(null);
        }
      } else if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (workspaceTab === 'city' && snapshot) {
          playPixelSfx('click', sfxEnabled);
          setDockCollapsed((prev) => !prev);
        }
      } else if ((e.key === '+' || e.key === '=') && !e.ctrlKey && !e.metaKey) {
        if (workspaceTab === 'city' && snapshot) {
          playPixelSfx('click', sfxEnabled);
          setZoom(zoom + 0.15);
        }
      } else if (e.key === '-' && !e.ctrlKey && !e.metaKey) {
        if (workspaceTab === 'city' && snapshot) {
          playPixelSfx('click', sfxEnabled);
          setZoom(zoom - 0.15);
        }
      } else if (e.key === '0' && !e.ctrlKey && !e.metaKey) {
        if (workspaceTab === 'city' && snapshot) {
          playPixelSfx('click', sfxEnabled);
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
    setZoom,
  ]);

  const isCityViewport = Boolean(snapshot && workspaceTab === 'city');

  return (
    <div
      className={`pt-backdrop flex flex-col text-[#0F2942] ${
        isCityViewport ? 'h-screen overflow-hidden' : 'min-h-screen pb-16 lg:pb-8'
      }`}
    >
      {/* Slim Top Navigation Bar */}
      <header className="z-40 shrink-0 border-b-2 border-[#0F2942] bg-[#0F2942] text-white">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-1.5">
          <div className="flex items-center gap-2">
            <span className="border border-[#06B6D4] bg-[#1E293B] px-2 py-0.5 font-mono-num text-[11px] font-black tracking-wider text-[#67E8F9]">
              1CoE: TECH EMPIRE
            </span>

            {/* Live vs Sandbox Switcher */}
            <div className="flex items-center border border-white/20 bg-[#1E293B] p-0.5">
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setSessionMode('live');
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black transition ${
                  sessionMode === 'live'
                    ? 'bg-[#06B6D4] text-[#0F2942]'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                <Radio className="h-3 w-3" />
                <span>LIVE</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setSessionMode('sandbox');
                }}
                className={`px-2 py-0.5 text-[10px] font-black transition ${
                  sessionMode === 'sandbox'
                    ? 'bg-[#F59E0B] text-[#0F2942]'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                SANDBOX
              </button>
            </div>

            {sessionMode === 'live' && liveState && (
              <span
                className={`hidden items-center gap-1 border px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold uppercase md:inline-flex ${
                  connectionState === 'connected'
                    ? 'border-[#10B981] bg-[#052E16] text-[#6EE7B7]'
                    : 'border-[#F59E0B] bg-[#451A03] text-[#FDE68A]'
                }`}
              >
                {connectionState === 'connected' ? (
                  <Radio className="h-2.5 w-2.5" />
                ) : (
                  <WifiOff className="h-2.5 w-2.5" />
                )}
                <span>{connectionState}</span>
              </span>
            )}

            {/* Integrated Desktop Workspace Tabs */}
            {snapshot && (
              <nav className="ml-1 hidden items-center gap-1 border-l border-white/15 pl-2 lg:flex">
                {WORKSPACE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = workspaceTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        setWorkspaceTab(tab.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-black transition ${
                        active
                          ? 'bg-white text-[#0F2942]'
                          : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {sessionMode === 'sandbox' ? (
              <>
                <div className="hidden items-center border border-white/20 bg-[#1E293B] p-0.5 sm:flex">
                  {FIXTURE_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        loadFixture(tab.id);
                      }}
                      className={`px-2 py-0.5 text-[10px] font-extrabold transition ${
                        fixtureMode === tab.id
                          ? 'bg-white text-[#0F2942]'
                          : 'text-[#CBD5E1] hover:text-white'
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
                  title="รีเซ็ต Fixture"
                  className="inline-flex items-center gap-1 border border-white/20 bg-[#1E293B] px-2 py-1 text-[11px] font-bold text-[#E2E8F0] hover:bg-[#334155]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span className="hidden xl:inline">รีเซ็ต</span>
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
                    className="inline-flex items-center gap-1 border border-white/20 bg-[#1E293B] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#334155]"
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
                    className="inline-flex items-center gap-1 border border-[#EF4444] bg-[#EF4444] px-2 py-1 text-[11px] font-bold text-white"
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
                title="เปิดจอโปรเจกเตอร์สำหรับห้องเรียน"
                className="inline-flex items-center gap-1 border border-[#F59E0B] bg-[#F59E0B] px-2 py-1 text-[11px] font-black text-[#0F2942]"
              >
                <Monitor className="h-3 w-3" />
                <span className="hidden md:inline">โปรเจกเตอร์</span>
              </button>
            )}

            {/* Leaderboard, Workforce & Activity Log Drawer Button */}
            {snapshot && (
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setDrawerOpen((prev) => {
                    const next = !prev;
                    if (next) setSeenLogCount(actionLog.length);
                    return next;
                  });
                }}
                title="อันดับคะแนน, บุคลากร และ Activity Log"
                className={`relative inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-black transition ${
                  drawerOpen
                    ? 'border-[#06B6D4] bg-[#06B6D4] text-[#0F2942]'
                    : 'border-white/25 bg-[#1E293B] text-white hover:border-[#06B6D4]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">อันดับ &amp; Log</span>
                {hasUnreadLogs && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 border border-[#0F2942] bg-[#EF4444]" />
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Shell */}
      <main
        className={`mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-2 px-3 pt-2 ${
          isCityViewport ? 'min-h-0 pb-2' : 'pb-6'
        }`}
      >
        {showRoomPortal ? (
          <div className="pt-2">
            <RoomPortal />
          </div>
        ) : lobby ? (
          <div className="pt-4">
            <LobbyPreview lobby={lobby} onOpenProjector={() => setShowProjector(true)} />
          </div>
        ) : snapshot ? (
          <>
            {/* Single-Row Top HUD */}
            <div className="shrink-0">
              <HudBar snapshot={snapshot} onOpenLegacyGame={onOpenLegacyGame} />
            </div>

            {/* Slim Disaster Alert Banner (only shown when active) */}
            {snapshot.activeEvents.length > 0 && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-2 border-[#EF4444] bg-[#FEF2F2] px-3 py-1.5 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span className="truncate font-black text-[#991B1B]">
                    {snapshot.activeEvents[0].title}
                  </span>
                  <span className="hidden truncate text-[11px] font-semibold text-[#7F1D1D] md:inline">
                    — {snapshot.activeEvents[0].description}
                  </span>
                </div>
                <span className="font-mono-num shrink-0 border border-[#EF4444] bg-white px-2 py-0.5 text-[10px] font-black text-[#B91C1C]">
                  SEV {snapshot.activeEvents[0].severity}/5 · เหลือ{' '}
                  {snapshot.activeEvents[0].remainingTurns} วัน · READY{' '}
                  {snapshot.activeEvents[0].readinessScore}%
                </span>
              </div>
            )}

            {/* Map-First City Workspace */}
            {workspaceTab === 'city' ? (
              <div className="relative flex min-h-0 flex-1 flex-col gap-2">
                {/* Full-Width Map Canvas */}
                <CityGridCanvas snapshot={snapshot} />

                {/* Compact Collapsible Onboarding & Daily Missions Widget */}
                <MissionTracker snapshot={snapshot} />

                {/* Contextual Right Inspector Overlay (ONLY visible when an entity is selected) */}
                {hasInspectorSelection && (
                  <aside className="pt-panel pt-notch absolute top-14 right-3 z-45 max-h-[calc(100%-8rem)] w-80 max-w-[calc(100%-1.5rem)] overflow-y-auto bg-white p-3.5">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                      <h3 className="flex items-center gap-1.5 font-mono-num text-[11px] font-black tracking-wide text-[#0F2942]">
                        {selectedDefense ? (
                          <>
                            <Shield className="h-3.5 w-3.5 text-[#06B6D4]" />
                            <span>DEFENSE INSPECTOR</span>
                          </>
                        ) : selectedAmenity ? (
                          <>
                            <Coffee className="h-3.5 w-3.5 text-[#F59E0B]" />
                            <span>AMENITY INSPECTOR</span>
                          </>
                        ) : selectedEmployee ? (
                          <>
                            <UserCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
                            <span>NPC INSPECTOR</span>
                          </>
                        ) : (
                          <>
                            <Building2 className="h-3.5 w-3.5 text-[#06B6D4]" />
                            <span>BUILDING INSPECTOR</span>
                          </>
                        )}
                      </h3>
                      <div className="flex items-center gap-1">
                        {(selectedBuilding || selectedEmployee) && !selectedAmenity && (
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedEmployee) {
                                focusTarget('employee', selectedEmployee.employeeId);
                              } else if (selectedBuilding) {
                                focusTarget('building', selectedBuilding.buildingId);
                              }
                            }}
                            title="โฟกัสบนแผนที่"
                            className="pt-btn-sm inline-flex items-center gap-1 bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]"
                          >
                            <Crosshair className="h-3 w-3" />
                            <span>โฟกัส</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            playPixelSfx('click', sfxEnabled);
                            closeInspector();
                          }}
                          aria-label="ปิด Inspector"
                          className="p-1 text-[#64748B] hover:text-[#0F2942]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {selectedDefense ? (
                      <div className="mt-3 space-y-2.5">
                        <div className="pt-card flex items-center gap-2.5 p-2.5">
                          <DefensePixelSprite
                            type={selectedDefense.type}
                            animated
                            className="h-11 w-11 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-black text-[#0F2942]">
                              {DEFENSE_META[selectedDefense.type].labelTh}
                            </div>
                            <div className="font-mono-num text-[10px] font-semibold text-[#64748B]">
                              {DEFENSE_META[selectedDefense.type].labelEn} · ({selectedDefense.x},{' '}
                              {selectedDefense.y})
                            </div>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[#475569]">
                          {DEFENSE_META[selectedDefense.type].description}
                        </p>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="pt-card p-2">
                            <div className="text-[10px] text-[#64748B]">ป้องกันภัย</div>
                            <div className="font-mono-num font-black uppercase text-[#0284C7]">
                              {DEFENSE_META[selectedDefense.type].counters}
                            </div>
                          </div>
                          <div className="pt-card p-2">
                            <div className="text-[10px] text-[#64748B]">โบนัสความพร้อม</div>
                            <div className="font-mono-num font-black text-[#10B981]">
                              +{DEFENSE_META[selectedDefense.type].readinessBonus}% READY
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeDefense(selectedDefense.id)}
                          className="pt-btn-sm inline-flex w-full items-center justify-center gap-1.5 border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-black text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>รื้อถอนอุปกรณ์ป้องกันนี้</span>
                        </button>
                      </div>
                    ) : selectedAmenity ? (
                      <div className="mt-3 space-y-2.5">
                        <div className="pt-card flex items-center gap-2.5 p-2.5">
                          <AmenityPixelSprite
                            type={selectedAmenity.type}
                            animated
                            className="h-11 w-11 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-black text-[#0F2942]">
                              {AMENITY_META[selectedAmenity.type].labelTh}
                            </div>
                            <div className="font-mono-num text-[10px] font-semibold text-[#64748B]">
                              {AMENITY_META[selectedAmenity.type].labelEn} · ({selectedAmenity.x},{' '}
                              {selectedAmenity.y})
                            </div>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[#475569]">
                          {AMENITY_META[selectedAmenity.type].description}
                        </p>

                        <div className="pt-card p-2.5">
                          <div className="font-mono-num text-[10px] font-black text-[#475569]">
                            MENU &amp; SERVICES
                          </div>
                          <ul className="mt-1 space-y-0.5 text-[11px] font-semibold text-[#0F2942]">
                            {AMENITY_META[selectedAmenity.type].menuItems.map((item) => (
                              <li key={item}>• {item}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-card p-2.5">
                          <div className="flex items-center justify-between font-mono-num text-[10px] font-black text-[#475569]">
                            <span>พนักงานที่กำลังพักเบรก</span>
                            <span className="text-[#10B981]">{amenityVisitors.length} คน</span>
                          </div>
                          {amenityVisitors.length > 0 ? (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {amenityVisitors.map((emp) => (
                                <span
                                  key={emp.employeeId}
                                  className="inline-flex items-center gap-1 border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#0F2942]"
                                >
                                  <EmotePixelSprite
                                    type={AMENITY_META[selectedAmenity.type].breakEmote}
                                    sizePx={14}
                                  />
                                  <span>{emp.name}</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-1 text-[11px] text-[#64748B]">
                              ยังไม่มีพนักงานแวะมาในตอนนี้
                            </p>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => treatTeamAtAmenity(selectedAmenity.id, snapshot)}
                            className="pt-btn inline-flex flex-1 items-center justify-center gap-1.5 bg-[#1D4ED8] px-3 py-1.5 text-xs font-black text-white"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>เลี้ยงเบรกทั้งทีม</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeAmenity(selectedAmenity.id)}
                            title="รื้อถอนโซนพักผ่อนนี้"
                            className="pt-btn-sm inline-flex items-center justify-center bg-white px-2.5 py-1.5 text-[#EF4444]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : selectedEmployee ? (
                      <div className="mt-3 space-y-2.5">
                        <div className="pt-card flex items-center justify-between gap-2 p-2.5">
                          <div className="flex items-center gap-2.5">
                            <NpcPixelSprite
                              role={selectedEmployee.role}
                              state={selectedEmployee.state}
                              seedIndex={0}
                              sizePx={38}
                            />
                            <div>
                              <div className="text-sm font-black text-[#0F2942]">
                                {selectedEmployee.name}
                              </div>
                              <div className="font-mono-num text-[10px] font-semibold text-[#64748B]">
                                {selectedEmployee.role}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`border px-1.5 py-0.5 font-mono-num text-[9px] font-black ${
                              EMPLOYEE_STATE_BADGE[selectedEmployee.state].cls
                            }`}
                          >
                            {EMPLOYEE_STATE_BADGE[selectedEmployee.state].label}
                          </span>
                        </div>

                        {selectedEmployeeRoutine && (
                          <div className="flex items-center gap-2 border border-[#06B6D4] bg-[#ECFEFF] px-2.5 py-1.5 text-xs font-bold text-[#0F2942]">
                            {selectedEmployeeRoutine.emote && (
                              <EmotePixelSprite
                                type={selectedEmployeeRoutine.emote}
                                sizePx={16}
                              />
                            )}
                            <span>{selectedEmployeeRoutine.statusText}</span>
                          </div>
                        )}

                        <div className="pt-card space-y-2 p-2.5">
                          <StatMeter label="Skill" value={selectedEmployee.skill} color="#1D4ED8" />
                          <StatMeter label="Energy" value={selectedEmployee.energy} color="#06B6D4" />
                          <StatMeter
                            label="Happiness"
                            value={selectedEmployee.happiness}
                            color="#10B981"
                          />
                          <StatMeter label="Stress" value={selectedEmployee.stress} color="#EF4444" />
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="pt-card p-2">
                            <div className="text-[10px] text-[#64748B]">เงินเดือน</div>
                            <div className="font-mono-num font-black text-[#0F2942]">
                              {selectedEmployee.salary}G/วัน
                            </div>
                          </div>
                          <div className="pt-card p-2">
                            <div className="text-[10px] text-[#64748B]">อาคารประจำ</div>
                            <div className="font-mono-num truncate font-black text-[#1D4ED8]">
                              {selectedEmployee.assignedBuildingId ?? 'ว่าง'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : selectedBuilding ? (
                      <div className="mt-3 space-y-2.5">
                        <div className="pt-card flex items-center gap-2.5 p-2.5">
                          <BuildingPixelSprite
                            type={selectedBuilding.type}
                            status={selectedBuilding.status}
                            animated
                            className={selectedBuilding.footprint.w > 1 ? 'h-9 w-18' : 'h-9 w-9'}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-black text-[#0F2942]">
                              {BUILDING_META[selectedBuilding.type].labelTh}
                            </div>
                            <div className="font-mono-num text-[10px] font-semibold text-[#64748B]">
                              L{selectedBuilding.level} · ({selectedBuilding.x},{' '}
                              {selectedBuilding.y}) · {selectedBuilding.footprint.w}×
                              {selectedBuilding.footprint.h}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[#475569]">
                          {BUILDING_META[selectedBuilding.type].description}
                        </p>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="pt-card p-2">
                            <div className="text-[10px] text-[#64748B]">พนักงาน</div>
                            <div className="font-mono-num font-black text-[#0F2942]">
                              {selectedBuilding.assignedWorkers}/{selectedBuilding.maxWorkers} คน
                            </div>
                          </div>
                          <div className="pt-card p-2">
                            <div className="text-[10px] text-[#64748B]">ค่าบำรุงรักษา</div>
                            <div className="font-mono-num font-black text-[#0F2942]">
                              -{selectedBuilding.upkeepPerTurn}G/วัน
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {sessionMode === 'sandbox' &&
                            selectedBuilding.status === 'active' &&
                            selectedBuilding.level < 3 && (
                              <button
                                type="button"
                                onClick={() => upgradeBuildingLocal(selectedBuilding.buildingId)}
                                className="pt-btn inline-flex w-full items-center justify-center gap-1.5 bg-[#1D4ED8] px-3 py-1.5 text-xs font-black text-white"
                              >
                                <ArrowUpCircle className="h-3.5 w-3.5" />
                                <span>
                                  อัปเกรดสู่ Lv.{selectedBuilding.level + 1} (
                                  {selectedBuilding.level * 120}G · 1 AP)
                                </span>
                              </button>
                            )}

                          {sessionMode === 'sandbox' &&
                            (selectedBuilding.status === 'active' ||
                              selectedBuilding.status === 'paused') && (
                              <button
                                type="button"
                                onClick={() => toggleBuildingPauseLocal(selectedBuilding.buildingId)}
                                className={`pt-btn-sm inline-flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-black ${
                                  selectedBuilding.status === 'active'
                                    ? 'bg-[#FFFBEB] text-[#B45309]'
                                    : 'bg-[#ECFDF5] text-[#047857]'
                                }`}
                              >
                                {selectedBuilding.status === 'active' ? (
                                  <>
                                    <PauseCircle className="h-3.5 w-3.5" />
                                    <span>พักเครื่อง (Pause)</span>
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="h-3.5 w-3.5" />
                                    <span>เดินเครื่องต่อ</span>
                                  </>
                                )}
                              </button>
                            )}

                          {selectedBuilding.status === 'damaged' && (
                            <div className="flex w-full items-center justify-between gap-2 border border-[#EF4444] bg-[#FEF2F2] px-2.5 py-2 text-xs font-bold text-[#991B1B]">
                              <span className="inline-flex items-center gap-1">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>เสียหาย ({selectedBuilding.repairCost ?? 60}G)</span>
                              </span>
                              {sessionMode === 'sandbox' && (
                                <button
                                  type="button"
                                  onClick={() => repairBuildingLocal(selectedBuilding.buildingId)}
                                  className="pt-btn-sm inline-flex items-center gap-1 border-[#EF4444] bg-[#EF4444] px-2 py-1 text-[10px] font-black text-white"
                                >
                                  <Wrench className="h-3 w-3" />
                                  <span>ซ่อมแซม</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </aside>
                )}

                {/* Collapsible Bottom Build Dock */}
                <div className="shrink-0">
                  <BuildPalette
                    snapshot={snapshot}
                    collapsed={dockCollapsed}
                    onToggleCollapse={() => setDockCollapsed((v) => !v)}
                  />
                </div>
              </div>
            ) : (
              <div className="mx-auto w-full max-w-5xl flex-1 space-y-4">
                {snapshot.room.status === 'finished' && workspaceTab !== 'score' && (
                  <MatchResultPanel snapshot={snapshot} />
                )}
                {workspaceTab === 'research' && <ResearchPanel snapshot={snapshot} />}
                {workspaceTab === 'market' && <MarketPanel snapshot={snapshot} />}
                {workspaceTab === 'score' && <MatchResultPanel snapshot={snapshot} />}
              </div>
            )}
          </>
        ) : null}
      </main>

      {/* Leaderboard, Workforce & Activity Log Drawer (On-Demand Overlay) */}
      {drawerOpen && snapshot && (
        <div className="pt-panel pt-notch fixed top-12 right-3 z-50 flex max-h-[calc(100vh-4rem)] w-84 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 font-mono-num text-xs font-black text-[#0F2942]">
              <Trophy className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>LEADERBOARD · TEAM · LOG</span>
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="ปิดหน้าต่างอันดับและ Log"
              className="p-0.5 text-[#64748B] hover:text-[#0F2942]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4 overflow-y-auto p-3.5">
            {/* Leaderboard */}
            <div>
              <div className="mb-1.5 flex items-center justify-between font-mono-num text-[10px] font-black text-[#475569]">
                <span>อันดับในห้อง ({snapshot.leaderboard.length})</span>
                {snapshot.city.research.activeResearch && (
                  <span className="text-[#1D4ED8]">
                    วิจัย: {snapshot.city.research.activeResearch.progress}%
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {snapshot.leaderboard.map((row) => {
                  const isSelf = row.playerId === snapshot.self.playerId;
                  return (
                    <div
                      key={row.playerId}
                      className={`flex items-center justify-between border px-2.5 py-1.5 text-xs ${
                        isSelf ? 'border-[#06B6D4] bg-[#ECFEFF]' : 'border-[#E2E8F0] bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num flex h-5 w-5 items-center justify-center bg-[#0F2942] text-[10px] font-black text-[#F59E0B]">
                          {row.rank}
                        </span>
                        <div>
                          <div className="font-black text-[#0F2942]">{row.companyName}</div>
                          <div className="text-[10px] text-[#64748B]">{row.displayName}</div>
                        </div>
                      </div>
                      <div className="font-mono-num text-right">
                        <div className="font-black text-[#1D4ED8]">{row.totalScore} pts</div>
                        <div className="text-[10px] text-[#64748B]">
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
              <div className="mb-1.5 flex items-center justify-between font-mono-num text-[10px] font-black text-[#475569]">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3 text-[#10B981]" />
                  <span>บุคลากร ({snapshot.city.employees.length})</span>
                </span>
                <span>IDLE {snapshot.city.company.resources.workforceIdle}</span>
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
                    className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-left hover:border-[#0F2942] hover:bg-white"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <NpcPixelSprite role={emp.role} state={emp.state} seedIndex={idx} sizePx={24} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-[#0F2942]">{emp.name}</div>
                        <div className="truncate text-[10px] text-[#64748B]">
                          {npcRoutines[emp.employeeId]?.statusText ?? emp.role}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 border px-1.5 py-0.5 font-mono-num text-[9px] font-black ${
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
              <div className="mb-1.5 flex items-center gap-1 font-mono-num text-[10px] font-black text-[#475569]">
                <Terminal className="h-3 w-3" />
                <span>ACTIVITY LOG</span>
              </div>
              <ul className="space-y-1 border border-[#0F2942] bg-[#0F172A] p-2.5 font-mono-num text-[10px] text-[#67E8F9]">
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

      {/* Pixel-Tech Terminal Toast Stack (positioned cleanly above Build Dock) */}
      {toasts.length > 0 && (
        <div className="fixed right-3 bottom-40 z-50 flex w-72 flex-col gap-1.5">
          {toasts.map((toast) => {
            const stripColor =
              toast.tone === 'error'
                ? '#EF4444'
                : toast.tone === 'warning'
                  ? '#F59E0B'
                  : toast.tone === 'success'
                    ? '#10B981'
                    : '#06B6D4';
            return (
              <div
                key={toast.id}
                className="flex items-start justify-between gap-2 border-2 border-[#0F2942] bg-[#0F2942] p-2.5 text-white shadow-[2px_2px_0_#06B6D4]"
                style={{ borderLeftWidth: 5, borderLeftColor: stripColor }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono-num text-[10px] font-black text-[#67E8F9]">
                    <Terminal className="h-3 w-3 shrink-0" />
                    <span className="truncate">{toast.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#E2E8F0]">
                    {toast.detail}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="ปิดการแจ้งเตือน"
                  className="p-0.5 text-[#94A3B8] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      {snapshot && (
        <nav className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t-2 border-[#0F2942] bg-white px-1 py-1 lg:hidden">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = workspaceTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setWorkspaceTab(tab.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-black ${
                  active ? 'bg-[#0F2942] text-[#67E8F9]' : 'text-[#475569]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {showProjector && activeState && (
        <HostProjectorModal state={activeState} onClose={() => setShowProjector(false)} />
      )}
    </div>
  );
}
