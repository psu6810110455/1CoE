import type { TechEmpireV1 } from '@1coe/shared';
import {
  AlertTriangle,
  ArrowLeft,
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
import { useState } from 'react';
import { BuildPalette } from './BuildPalette';
import { AMENITY_META, useCampusLivingStore } from './campusLivingStore';
import { CityGridCanvas } from './CityGridCanvas';
import type { FixtureMode } from './fixtures';
import { HostProjectorModal } from './HostProjectorModal';
import { HudBar } from './HudBar';
import { LobbyPreview } from './LobbyPreview';
import { MarketPanel } from './MarketPanel';
import { MatchResultPanel } from './MatchResultPanel';
import './pixel-tech-ui.css';
import { playPixelSfx } from './pixelAudio';
import {
  AmenityPixelSprite,
  BuildingPixelSprite,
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
  { id: 'campus', label: 'Rich Campus (6×5)' },
  { id: 'starter', label: 'M2 Fixture' },
  { id: 'lobby', label: 'Lobby' },
];

const WORKSPACE_TABS: { id: WorkspaceTab; label: string; icon: typeof MapIcon }[] = [
  { id: 'city', label: 'เมือง 2D & การผลิต', icon: MapIcon },
  { id: 'research', label: 'วิจัย (Research)', icon: FlaskConical },
  { id: 'market', label: 'ตลาดกลาง (Market)', icon: Store },
  { id: 'score', label: 'คะแนน & กราฟ', icon: Trophy },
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
        <span className="font-bold text-[#475569]">{label}</span>
        <span className="font-mono-num font-black text-[#0F2942]">{value}%</span>
      </div>
      <div className="h-2 overflow-hidden border border-[#0F2942] bg-[#E2E8F0]">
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
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
  const notice = useTechEmpireStore((s) => s.notice);
  const toasts = useTechEmpireStore((s) => s.toasts);
  const actionLog = useTechEmpireStore((s) => s.actionLog);

  const setSessionMode = useTechEmpireStore((s) => s.setSessionMode);
  const loadFixture = useTechEmpireStore((s) => s.loadFixture);
  const resetFixture = useTechEmpireStore((s) => s.resetFixture);
  const refreshLiveState = useTechEmpireStore((s) => s.refreshLiveState);
  const leaveLiveRoom = useTechEmpireStore((s) => s.leaveLiveRoom);
  const selectEmployee = useTechEmpireStore((s) => s.selectEmployee);
  const focusTarget = useTechEmpireStore((s) => s.focusTarget);
  const dismissToast = useTechEmpireStore((s) => s.dismissToast);
  const repairBuildingLocal = useTechEmpireStore((s) => s.repairBuildingLocal);
  const toggleBuildingPauseLocal = useTechEmpireStore((s) => s.toggleBuildingPauseLocal);

  const amenities = useCampusLivingStore((s) => s.amenities);
  const selectedAmenityId = useCampusLivingStore((s) => s.selectedAmenityId);
  const npcRoutines = useCampusLivingStore((s) => s.npcRoutines);
  const selectAmenity = useCampusLivingStore((s) => s.selectAmenity);
  const treatTeamAtAmenity = useCampusLivingStore((s) => s.treatTeamAtAmenity);
  const removeAmenity = useCampusLivingStore((s) => s.removeAmenity);

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('city');
  const [showProjector, setShowProjector] = useState(false);

  const showRoomPortal = sessionMode === 'live' && liveState === null;
  const activeState = sessionMode === 'live' ? liveState : state;
  const snapshot = isSnapshotState(activeState) ? activeState : null;
  const lobby: TechEmpireV1.Lobby | null =
    activeState !== null && !isSnapshotState(activeState) ? activeState : null;
  const selectedAmenity = amenities.find((a) => a.id === selectedAmenityId);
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

  return (
    <div className="pt-backdrop min-h-screen pb-24 text-[#0F2942] lg:pb-10">
      {/* Sharp Pixel-Tech Top Header */}
      <header className="sticky top-0 z-40 border-b-[3px] border-[#06B6D4] bg-[#0F2942] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="border-2 border-[#06B6D4] bg-[#1E293B] px-2.5 py-1 font-mono-num text-xs font-black tracking-wider text-[#67E8F9]">
              1CoE: TECH EMPIRE
            </span>

            {/* Live vs Sandbox Switcher */}
            <div className="flex items-center border-2 border-white/25 bg-[#1E293B] p-0.5">
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setSessionMode('live');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-black transition ${
                  sessionMode === 'live'
                    ? 'bg-[#06B6D4] text-[#0F2942]'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                <Radio className="h-3 w-3" />
                <span>LIVE ROOM</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setSessionMode('sandbox');
                }}
                className={`px-2.5 py-1 text-[11px] font-black transition ${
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
                className={`hidden items-center gap-1 border px-2 py-0.5 font-mono-num text-[10px] font-extrabold uppercase sm:inline-flex ${
                  connectionState === 'connected'
                    ? 'border-[#10B981] bg-[#052E16] text-[#6EE7B7]'
                    : 'border-[#F59E0B] bg-[#451A03] text-[#FDE68A]'
                }`}
              >
                {connectionState === 'connected' ? (
                  <Radio className="h-3 w-3" />
                ) : (
                  <WifiOff className="h-3 w-3" />
                )}
                <span>{connectionState}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeState && (
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setShowProjector(true);
                }}
                className="pt-btn-sm inline-flex items-center gap-1 bg-[#F59E0B] px-2.5 py-1 text-xs font-black text-[#0F2942]"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">จอโปรเจกเตอร์</span>
              </button>
            )}

            {sessionMode === 'sandbox' ? (
              <>
                <div className="flex items-center border-2 border-white/25 bg-[#1E293B] p-0.5">
                  {FIXTURE_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        loadFixture(tab.id);
                      }}
                      className={`px-2 py-1 text-[11px] font-extrabold transition ${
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
                  className="pt-btn-sm inline-flex items-center gap-1 bg-[#1E293B] px-2.5 py-1 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">รีเซ็ต</span>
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
                    className="pt-btn-sm inline-flex items-center gap-1 bg-[#1E293B] px-2.5 py-1 text-xs font-bold text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ซิงก์</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      leaveLiveRoom();
                    }}
                    className="pt-btn-sm inline-flex items-center gap-1 bg-[#EF4444] px-2.5 py-1 text-xs font-bold text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ออกห้อง</span>
                  </button>
                </>
              )
            )}

            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                onOpenLegacyGame();
              }}
              className="pt-btn-sm inline-flex items-center gap-1 bg-[#334155] px-2.5 py-1 text-xs font-bold text-[#E2E8F0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden md:inline">เกมเดิม</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 pt-4">
        {notice && (
          <div
            className={`flex items-center justify-between gap-2 border-2 border-[#0F2942] px-3.5 py-2 text-xs font-bold shadow-[2px_2px_0_#0F2942] ${
              notice.kind === 'error'
                ? 'bg-[#FEF2F2] text-[#B91C1C]'
                : notice.kind === 'success'
                  ? 'bg-[#ECFDF5] text-[#047857]'
                  : 'bg-[#ECFEFF] text-[#0E7490]'
            }`}
          >
            <span>{notice.text}</span>
            <span className="font-mono-num shrink-0 border border-[#0F2942] bg-white px-1.5 py-0.5 text-[10px] font-black text-[#0F2942]">
              {sessionMode === 'live' ? 'LIVE SERVER' : 'SANDBOX'}
            </span>
          </div>
        )}

        {showRoomPortal ? (
          <RoomPortal />
        ) : lobby ? (
          <LobbyPreview lobby={lobby} onOpenProjector={() => setShowProjector(true)} />
        ) : snapshot ? (
          <>
            <HudBar snapshot={snapshot} />

            {/* Active Disaster Alert Banner */}
            {snapshot.activeEvents.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#0F2942] bg-[#FEF2F2] px-4 py-2.5 shadow-[3px_3px_0_#EF4444]">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#0F2942] bg-[#EF4444] text-white">
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-xs font-black text-[#991B1B]">
                      {snapshot.activeEvents[0].title} (SEVERITY{' '}
                      {snapshot.activeEvents[0].severity}/5 · เหลือ{' '}
                      {snapshot.activeEvents[0].remainingTurns} วัน)
                    </div>
                    <div className="text-[11px] font-semibold text-[#7F1D1D]">
                      {snapshot.activeEvents[0].description}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num border-2 border-[#0F2942] bg-white px-2.5 py-1 text-[11px] font-black text-[#B91C1C]">
                  READINESS {snapshot.activeEvents[0].readinessScore}%
                </span>
              </div>
            )}

            {snapshot.room.status === 'finished' && <MatchResultPanel snapshot={snapshot} />}

            {/* Pixel-Tech Workspace Sub-Navigation */}
            <div className="flex flex-wrap items-center gap-2">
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
                    className={`pt-btn-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black ${
                      active
                        ? 'bg-[#0F2942] text-[#67E8F9]'
                        : 'bg-white text-[#0F2942] hover:bg-[#ECFEFF]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Main Grid / Panels + Right Inspector */}
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                {workspaceTab === 'city' && (
                  <>
                    <CityGridCanvas snapshot={snapshot} />
                    <BuildPalette snapshot={snapshot} />
                  </>
                )}
                {workspaceTab === 'research' && <ResearchPanel snapshot={snapshot} />}
                {workspaceTab === 'market' && <MarketPanel snapshot={snapshot} />}
                {workspaceTab === 'score' && <MatchResultPanel snapshot={snapshot} />}
              </div>

              {/* Right Column: Pixel-Tech Inspector + Employees + Leaderboard */}
              <aside className="space-y-4 lg:col-span-4">
                <div className="pt-panel pt-notch pt-panel-grid p-4">
                  <div className="flex items-center justify-between border-b-2 border-[#0F2942] pb-2">
                    <h3 className="flex items-center gap-1.5 font-mono-num text-xs font-black tracking-wider text-[#0F2942]">
                      {selectedAmenity ? (
                        <>
                          <Coffee className="h-4 w-4 text-[#D97706]" />
                          <span>AMENITY INSPECTOR</span>
                        </>
                      ) : selectedEmployee ? (
                        <>
                          <UserCheck className="h-4 w-4 text-[#4F46E5]" />
                          <span>NPC INSPECTOR</span>
                        </>
                      ) : (
                        <>
                          <Building2 className="h-4 w-4 text-[#06B6D4]" />
                          <span>BUILDING INSPECTOR</span>
                        </>
                      )}
                    </h3>
                    {(selectedBuilding || selectedEmployee) && !selectedAmenity && (
                      <button
                        type="button"
                        onClick={() => {
                          setWorkspaceTab('city');
                          if (selectedEmployee) {
                            focusTarget('employee', selectedEmployee.employeeId);
                          } else if (selectedBuilding) {
                            focusTarget('building', selectedBuilding.buildingId);
                          }
                        }}
                        className="pt-btn-sm inline-flex items-center gap-1 bg-[#ECFEFF] px-2 py-0.5 text-[10px] font-black text-[#0E7490]"
                      >
                        <Crosshair className="h-3 w-3" />
                        <span>โฟกัส</span>
                      </button>
                    )}
                  </div>

                  {selectedAmenity ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-center gap-3 border-2 border-[#0F2942] bg-[#FFFBEB] p-2.5">
                        <AmenityPixelSprite
                          type={selectedAmenity.type}
                          animated
                          className="h-12 w-12 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-black text-[#0F2942]">
                            {AMENITY_META[selectedAmenity.type].labelTh}
                          </div>
                          <div className="font-mono-num text-[10px] font-bold text-[#B45309]">
                            {AMENITY_META[selectedAmenity.type].labelEn} · ({selectedAmenity.x},{' '}
                            {selectedAmenity.y})
                          </div>
                        </div>
                      </div>

                      <p className="text-xs font-medium text-[#475569]">
                        {AMENITY_META[selectedAmenity.type].description}
                      </p>

                      <div className="border-2 border-[#0F2942] bg-white p-2.5">
                        <div className="font-mono-num text-[10px] font-black text-[#0F2942]">
                          MENU &amp; SERVICES
                        </div>
                        <ul className="mt-1 space-y-0.5 text-[11px] font-semibold text-[#475569]">
                          {AMENITY_META[selectedAmenity.type].menuItems.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="border-2 border-[#0F2942] bg-white p-2.5">
                        <div className="flex items-center justify-between font-mono-num text-[10px] font-black text-[#0F2942]">
                          <span>พนักงานที่กำลังพักเบรก</span>
                          <span className="text-[#10B981]">{amenityVisitors.length} คน</span>
                        </div>
                        {amenityVisitors.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {amenityVisitors.map((emp) => (
                              <span
                                key={emp.employeeId}
                                className="inline-flex items-center gap-1 border border-[#0F2942] bg-[#ECFEFF] px-1.5 py-0.5 text-[10px] font-black text-[#0F2942]"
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
                            ยังไม่มีพนักงานแวะมาในตอนนี้ — กดปุ่มด้านล่างเพื่อเรียกทีมมาพักเบรกได้
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => treatTeamAtAmenity(selectedAmenity.id, snapshot)}
                          className="pt-btn-sm inline-flex flex-1 items-center justify-center gap-1.5 bg-[#F59E0B] px-3 py-1.5 text-xs font-black text-[#0F2942]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>เลี้ยงเครื่องดื่ม / พักเบรกทั้งทีม</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAmenity(selectedAmenity.id)}
                          title="ย้าย/รื้อถอนโซนพักผ่อนนี้"
                          className="pt-btn-sm inline-flex items-center justify-center bg-white px-2.5 py-1.5 text-[#EF4444]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : selectedEmployee ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-center justify-between gap-2 border-2 border-[#0F2942] bg-white p-2.5">
                        <div className="flex items-center gap-2.5">
                          <NpcPixelSprite
                            role={selectedEmployee.role}
                            state={selectedEmployee.state}
                            seedIndex={0}
                            sizePx={40}
                          />
                          <div>
                            <div className="text-sm font-black text-[#0F2942]">
                              {selectedEmployee.name}
                            </div>
                            <div className="font-mono-num text-[11px] font-semibold text-[#475569]">
                              {selectedEmployee.role}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`border px-2 py-0.5 font-mono-num text-[10px] font-black ${
                            EMPLOYEE_STATE_BADGE[selectedEmployee.state].cls
                          }`}
                        >
                          {EMPLOYEE_STATE_BADGE[selectedEmployee.state].label}
                        </span>
                      </div>

                      {selectedEmployeeRoutine && (
                        <div className="flex items-center gap-2 border-2 border-[#0F2942] bg-[#ECFEFF] px-2.5 py-1.5 text-xs font-bold text-[#0F2942]">
                          {selectedEmployeeRoutine.emote && (
                            <EmotePixelSprite
                              type={selectedEmployeeRoutine.emote}
                              sizePx={18}
                            />
                          )}
                          <span>{selectedEmployeeRoutine.statusText}</span>
                        </div>
                      )}

                      <div className="space-y-2">
                        <StatMeter label="Skill" value={selectedEmployee.skill} color="#4F46E5" />
                        <StatMeter label="Energy" value={selectedEmployee.energy} color="#06B6D4" />
                        <StatMeter
                          label="Happiness"
                          value={selectedEmployee.happiness}
                          color="#10B981"
                        />
                        <StatMeter label="Stress" value={selectedEmployee.stress} color="#EF4444" />
                      </div>

                      <div className="grid grid-cols-2 gap-2 border-2 border-[#0F2942] bg-white p-2.5 text-xs">
                        <div>
                          <div className="text-[10px] font-bold text-[#475569]">เงินเดือน</div>
                          <div className="font-mono-num font-black text-[#D97706]">
                            {selectedEmployee.salary}G/day
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-[#475569]">อาคารประจำ</div>
                          <div className="font-mono-num truncate font-black text-[#4F46E5]">
                            {selectedEmployee.assignedBuildingId ?? 'Unassigned'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : selectedBuilding ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-center gap-3 border-2 border-[#0F2942] bg-white p-2.5">
                        <BuildingPixelSprite
                          type={selectedBuilding.type}
                          status={selectedBuilding.status}
                          animated
                          className={selectedBuilding.footprint.w > 1 ? 'h-10 w-20' : 'h-10 w-10'}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-black text-[#0F2942]">
                            {BUILDING_META[selectedBuilding.type].labelTh}
                          </div>
                          <div className="font-mono-num text-[10px] font-bold text-[#475569]">
                            {selectedBuilding.buildingId} · ({selectedBuilding.x},{' '}
                            {selectedBuilding.y}) · {selectedBuilding.footprint.w}×
                            {selectedBuilding.footprint.h}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs font-medium text-[#475569]">
                        {BUILDING_META[selectedBuilding.type].description}
                      </p>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="border-2 border-[#0F2942] bg-white p-2">
                          <div className="text-[10px] font-bold text-[#475569]">พนักงาน</div>
                          <div className="font-mono-num font-black text-[#0F2942]">
                            {selectedBuilding.assignedWorkers}/{selectedBuilding.maxWorkers} คน
                          </div>
                        </div>
                        <div className="border-2 border-[#0F2942] bg-white p-2">
                          <div className="text-[10px] font-bold text-[#475569]">ค่าบำรุงรักษา</div>
                          <div className="font-mono-num font-black text-[#D97706]">
                            -{selectedBuilding.upkeepPerTurn}G/day
                          </div>
                        </div>
                      </div>

                      {/* Quick Action Buttons */}
                      <div className="flex flex-wrap gap-2">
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
                                  <span>พักการทำงาน (Pause)</span>
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="h-3.5 w-3.5" />
                                  <span>เดินเครื่องต่อ (Resume)</span>
                                </>
                              )}
                            </button>
                          )}

                        {selectedBuilding.status === 'damaged' && (
                          <div className="flex w-full items-center justify-between gap-2 border-2 border-[#EF4444] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]">
                            <span className="inline-flex items-center gap-1.5">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              <span>เสียหาย ({selectedBuilding.repairCost ?? 60}G)</span>
                            </span>
                            {sessionMode === 'sandbox' && (
                              <button
                                type="button"
                                onClick={() => repairBuildingLocal(selectedBuilding.buildingId)}
                                className="pt-btn-sm inline-flex items-center gap-1 bg-[#EF4444] px-2.5 py-1 text-[11px] font-black text-white"
                              >
                                <Wrench className="h-3 w-3" />
                                <span>ซ่อมแซม</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs font-medium text-[#475569]">
                      คลิกอาคารหรือตัวละคร NPC บนแผนที่เพื่อดูรายละเอียดและสั่งงานด่วน
                    </p>
                  )}
                </div>

                {/* Employee Roster */}
                <div className="pt-panel pt-notch p-4">
                  <div className="flex items-center justify-between border-b-2 border-[#0F2942] pb-2">
                    <h3 className="flex items-center gap-1.5 font-mono-num text-xs font-black tracking-wider text-[#0F2942]">
                      <Users className="h-4 w-4 text-[#10B981]" />
                      <span>WORKFORCE ({snapshot.city.employees.length})</span>
                    </h3>
                    <span className="font-mono-num text-[10px] font-extrabold text-[#475569]">
                      IDLE {snapshot.city.company.resources.workforceIdle}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    {snapshot.city.employees.map((emp, idx) => {
                      const active = selectedEmployeeId === emp.employeeId;
                      return (
                        <button
                          key={emp.employeeId}
                          type="button"
                          onClick={() => {
                            playPixelSfx('click', sfxEnabled);
                            selectAmenity(null);
                            selectEmployee(emp.employeeId);
                          }}
                          className={`flex w-full items-center justify-between gap-2 border-2 px-2.5 py-1.5 text-left transition ${
                            active
                              ? 'border-[#06B6D4] bg-[#ECFEFF]'
                              : 'border-[#0F2942] bg-[#F8FAFC] hover:bg-white'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <NpcPixelSprite
                              role={emp.role}
                              state={emp.state}
                              seedIndex={idx}
                              sizePx={30}
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-black text-[#0F2942]">
                                {emp.name}
                              </div>
                              <div className="truncate font-mono-num text-[10px] text-[#475569]">
                                {emp.role}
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
                      );
                    })}
                  </div>
                </div>

                {/* Compact Leaderboard & Activity Terminal */}
                <div className="pt-panel pt-notch p-4">
                  <div className="flex items-center justify-between border-b-2 border-[#0F2942] pb-2">
                    <h3 className="flex items-center gap-1.5 font-mono-num text-xs font-black tracking-wider text-[#0F2942]">
                      <Trophy className="h-4 w-4 text-[#F59E0B]" />
                      <span>LEADERBOARD</span>
                    </h3>
                    {snapshot.city.research.activeResearch && (
                      <span className="inline-flex items-center gap-1 border border-[#4F46E5] bg-[#EEF2FF] px-1.5 py-0.5 font-mono-num text-[10px] font-black text-[#4F46E5]">
                        <FlaskConical className="h-3 w-3" />
                        {snapshot.city.research.activeResearch.techId}{' '}
                        {snapshot.city.research.activeResearch.progress}%
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    {snapshot.leaderboard.map((row) => {
                      const isSelf = row.playerId === snapshot.self.playerId;
                      return (
                        <div
                          key={row.playerId}
                          className={`flex items-center justify-between border-2 px-2.5 py-1.5 text-xs ${
                            isSelf
                              ? 'border-[#06B6D4] bg-[#ECFEFF]'
                              : 'border-[#0F2942] bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num flex h-5 w-5 items-center justify-center border border-[#0F2942] bg-[#0F2942] text-[10px] font-black text-[#F59E0B]">
                              {row.rank}
                            </span>
                            <div>
                              <div className="font-black text-[#0F2942]">{row.companyName}</div>
                              <div className="text-[10px] font-semibold text-[#475569]">
                                {row.displayName}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono-num font-black text-[#4F46E5]">
                              {row.totalScore} pts
                            </div>
                            <div className="font-mono-num text-[10px] text-[#475569]">
                              {row.valuation.toLocaleString()}G
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 border-t-2 border-[#0F2942] pt-3">
                    <div className="mb-1.5 flex items-center gap-1 font-mono-num text-[10px] font-black text-[#475569]">
                      <Terminal className="h-3 w-3" />
                      <span>SYSTEM LOG</span>
                    </div>
                    <ul className="space-y-1 border-2 border-[#0F2942] bg-[#0F172A] p-2 font-mono-num text-[10px] text-[#67E8F9]">
                      {actionLog.slice(0, 4).map((line, index) => (
                        <li key={`${line}-${index}`} className="truncate">
                          &gt; {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </aside>
            </div>
          </>
        ) : null}
      </main>

      {/* Pixel-Tech Terminal Toast Notifications Stack */}
      {toasts.length > 0 && (
        <div className="fixed right-4 bottom-16 z-50 flex w-72 flex-col gap-2 lg:bottom-4">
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
                className="flex items-start justify-between gap-2 border-2 border-[#0F2942] bg-[#0F2942] p-2.5 text-white shadow-[3px_3px_0_#06B6D4]"
                style={{ borderLeftWidth: 6, borderLeftColor: stripColor }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono-num text-[10px] font-black text-[#67E8F9]">
                    <Terminal className="h-3 w-3 shrink-0" />
                    <span className="truncate">{toast.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#E2E8F0]">
                    {toast.detail}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-0.5 text-[#94A3B8] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile Sticky Bottom Pixel-Tech Tab Bar */}
      {snapshot && (
        <nav className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t-[3px] border-[#0F2942] bg-white px-1 py-1 lg:hidden">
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
                className={`flex flex-col items-center justify-center gap-0.5 border py-1.5 text-[10px] font-black ${
                  active
                    ? 'border-[#0F2942] bg-[#0F2942] text-[#67E8F9]'
                    : 'border-transparent text-[#475569]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{tab.label.split(' ')[0]}</span>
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
