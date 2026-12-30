import type { TechEmpireV1 } from '@1coe/shared';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  FlaskConical,
  LogOut,
  Map as MapIcon,
  Monitor,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Store,
  Trophy,
  UserCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { BuildPalette } from './BuildPalette';
import { CityGridCanvas } from './CityGridCanvas';
import type { FixtureMode } from './fixtures';
import { HostProjectorModal } from './HostProjectorModal';
import { HudBar } from './HudBar';
import { LobbyPreview } from './LobbyPreview';
import { MarketPanel } from './MarketPanel';
import { MatchResultPanel } from './MatchResultPanel';
import { BuildingPixelSprite, NpcPixelSprite } from './PixelSprites';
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
    working: { label: 'Working', cls: 'bg-[#DCFCE7] text-[#166534]' },
    commuting: { label: 'Commuting', cls: 'bg-[#E0F2FE] text-[#0369A1]' },
    resting: { label: 'Resting', cls: 'bg-[#FEF3C7] text-[#92400E]' },
    evacuating: { label: 'Evacuating', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  };

function StatMeter({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px]">
        <span className="text-[#64748B]">{label}</span>
        <span className="font-mono-num font-bold text-[#0F2942]">{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
        <div
          className="h-full rounded-full transition-all"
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
  const notice = useTechEmpireStore((s) => s.notice);
  const actionLog = useTechEmpireStore((s) => s.actionLog);
  const setSessionMode = useTechEmpireStore((s) => s.setSessionMode);
  const loadFixture = useTechEmpireStore((s) => s.loadFixture);
  const resetFixture = useTechEmpireStore((s) => s.resetFixture);
  const refreshLiveState = useTechEmpireStore((s) => s.refreshLiveState);
  const leaveLiveRoom = useTechEmpireStore((s) => s.leaveLiveRoom);
  const selectBuilding = useTechEmpireStore((s) => s.selectBuilding);
  const selectEmployee = useTechEmpireStore((s) => s.selectEmployee);
  const repairBuildingLocal = useTechEmpireStore((s) => s.repairBuildingLocal);

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('city');
  const [showProjector, setShowProjector] = useState(false);

  const showRoomPortal = sessionMode === 'live' && liveState === null;
  const activeState = sessionMode === 'live' ? liveState : state;
  const snapshot = isSnapshotState(activeState) ? activeState : null;
  const lobby: TechEmpireV1.Lobby | null =
    activeState !== null && !isSnapshotState(activeState) ? activeState : null;
  const selectedBuilding = snapshot
    ? snapshot.city.buildings.find((b) => b.buildingId === selectedBuildingId)
    : undefined;
  const selectedEmployee = snapshot
    ? snapshot.city.employees.find((e) => e.employeeId === selectedEmployeeId)
    : undefined;

  return (
    <div className="game-bg-campus min-h-screen pb-24 text-[#334155] lg:pb-10">
      {/* Dark Vibrant Game Header */}
      <header className="sticky top-0 z-40 border-b-2 border-[#1E3A8A] bg-gradient-to-r from-[#0B1120] via-[#0F2942] to-[#1E3A8A] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#2563EB] px-3 py-1 text-xs font-black tracking-wide text-white shadow-xs">
              1CoE: TECH EMPIRE
            </span>

            {/* Live vs Sandbox Switcher */}
            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-0.5">
              <button
                type="button"
                onClick={() => setSessionMode('live')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                  sessionMode === 'live'
                    ? 'bg-[#38BDF8] text-[#0B1120] shadow-2xs'
                    : 'text-[#BAE6FD] hover:text-white'
                }`}
              >
                <Radio className="h-3 w-3" />
                <span>Live Room</span>
              </button>
              <button
                type="button"
                onClick={() => setSessionMode('sandbox')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                  sessionMode === 'sandbox'
                    ? 'bg-[#FACC15] text-[#451A03] shadow-2xs'
                    : 'text-[#BAE6FD] hover:text-white'
                }`}
              >
                Sandbox
              </button>
            </div>

            {sessionMode === 'live' && liveState && (
              <span
                className={`hidden items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:inline-flex ${
                  connectionState === 'connected'
                    ? 'border-[#4ADE80]/50 bg-[#052E16]/70 text-[#86EFAC]'
                    : 'border-[#FACC15]/50 bg-[#451A03]/70 text-[#FDE047]'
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
                onClick={() => setShowProjector(true)}
                className="game-btn-gold inline-flex items-center gap-1 rounded-xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] px-2.5 py-1.5 text-xs font-black text-[#451A03]"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">จอโปรเจกเตอร์</span>
              </button>
            )}

            {sessionMode === 'sandbox' ? (
              <>
                <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-1">
                  {FIXTURE_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => loadFixture(tab.id)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                        fixtureMode === tab.id
                          ? 'bg-white text-[#0F2942] shadow-2xs'
                          : 'text-[#BAE6FD] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={resetFixture}
                  title="รีเซ็ต Fixture"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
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
                    onClick={() => void refreshLiveState()}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ซิงก์</span>
                  </button>
                  <button
                    type="button"
                    onClick={leaveLiveRoom}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#FCA5A5]/40 bg-[#DC2626]/80 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#DC2626]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ออกห้อง</span>
                  </button>
                </>
              )
            )}

            <button
              type="button"
              onClick={onOpenLegacyGame}
              className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-[#E0F2FE] transition hover:bg-white/20 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden md:inline">เกมเดิม (Life Sim)</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 pt-4">
        {notice && (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium ${
              notice.kind === 'error'
                ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                : notice.kind === 'success'
                  ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
            }`}
          >
            <span>{notice.text}</span>
            <span className="font-mono-num shrink-0 text-[10px] opacity-75">
              {sessionMode === 'live' ? 'Live Server' : 'Fixture Sandbox'}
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
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-5 w-5 shrink-0 text-[#DC2626]" />
                  <div>
                    <div className="text-xs font-bold text-[#991B1B]">
                      {snapshot.activeEvents[0].title} (Severity{' '}
                      {snapshot.activeEvents[0].severity}/5 · เหลือ{' '}
                      {snapshot.activeEvents[0].remainingTurns} เทิร์น)
                    </div>
                    <div className="text-[11px] text-[#7F1D1D]">
                      {snapshot.activeEvents[0].description}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#991B1B]">
                  Readiness {snapshot.activeEvents[0].readinessScore}%
                </span>
              </div>
            )}

            {/* Match Finished Banner / Results */}
            {snapshot.room.status === 'finished' && (
              <MatchResultPanel snapshot={snapshot} />
            )}

            {/* Workspace Sub-Navigation */}
            <div className="flex flex-wrap items-center gap-1.5">
              {WORKSPACE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = workspaceTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setWorkspaceTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-xs'
                        : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#BFDBFE] hover:text-[#1D4ED8]'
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

              {/* Right Column: Inspector + Employees + Leaderboard */}
              <aside className="space-y-4 lg:col-span-4">
                <div className="rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1D4ED8]">
                    {selectedEmployee ? (
                      <>
                        <UserCheck className="h-4 w-4" />
                        <span>NPC Employee Inspector</span>
                      </>
                    ) : (
                      <>
                        <Building2 className="h-4 w-4" />
                        <span>Building Inspector</span>
                      </>
                    )}
                  </h3>

                  {selectedEmployee ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <div className="flex items-center gap-2.5">
                          <NpcPixelSprite
                            role={selectedEmployee.role}
                            state={selectedEmployee.state}
                            seedIndex={0}
                            sizePx={40}
                          />
                          <div>
                            <div className="text-sm font-bold text-[#0F2942]">
                              {selectedEmployee.name}
                            </div>
                            <div className="text-xs text-[#64748B]">{selectedEmployee.role}</div>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            EMPLOYEE_STATE_BADGE[selectedEmployee.state].cls
                          }`}
                        >
                          {EMPLOYEE_STATE_BADGE[selectedEmployee.state].label}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <StatMeter label="Skill" value={selectedEmployee.skill} color="#1D4ED8" />
                        <StatMeter label="Energy" value={selectedEmployee.energy} color="#0F766E" />
                        <StatMeter
                          label="Happiness"
                          value={selectedEmployee.happiness}
                          color="#16A34A"
                        />
                        <StatMeter label="Stress" value={selectedEmployee.stress} color="#DC2626" />
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs">
                        <div>
                          <div className="text-[10px] text-[#64748B]">เงินเดือน</div>
                          <div className="font-mono-num font-bold text-[#0F2942]">
                            {selectedEmployee.salary}G/turn
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#64748B]">อาคารประจำ</div>
                          <div className="font-mono-num truncate font-bold text-[#1D4ED8]">
                            {selectedEmployee.assignedBuildingId ?? 'Unassigned'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : selectedBuilding ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <BuildingPixelSprite
                          type={selectedBuilding.type}
                          status={selectedBuilding.status}
                          animated
                          className={selectedBuilding.footprint.w > 1 ? 'h-10 w-20' : 'h-10 w-10'}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold text-[#0F2942]">
                            {BUILDING_META[selectedBuilding.type].labelTh}
                          </div>
                          <div className="font-mono-num text-[11px] text-[#64748B]">
                            {selectedBuilding.buildingId} · ({selectedBuilding.x},{' '}
                            {selectedBuilding.y}) · {selectedBuilding.footprint.w}×
                            {selectedBuilding.footprint.h}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-[#64748B]">
                        {BUILDING_META[selectedBuilding.type].description}
                      </p>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                          <div className="text-[10px] text-[#64748B]">พนักงาน</div>
                          <div className="font-mono-num font-bold text-[#0F2942]">
                            {selectedBuilding.assignedWorkers}/{selectedBuilding.maxWorkers} คน
                          </div>
                        </div>
                        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                          <div className="text-[10px] text-[#64748B]">ค่าบำรุงรักษา</div>
                          <div className="font-mono-num font-bold text-[#B45309]">
                            -{selectedBuilding.upkeepPerTurn}G/turn
                          </div>
                        </div>
                      </div>

                      {selectedBuilding.status === 'damaged' && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>เสียหาย (ค่าซ่อม {selectedBuilding.repairCost ?? 60}G)</span>
                          </span>
                          {sessionMode === 'sandbox' && (
                            <button
                              type="button"
                              onClick={() => repairBuildingLocal(selectedBuilding.buildingId)}
                              className="rounded-md bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#B91C1C]"
                            >
                              ซ่อมแซม
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-[#64748B]">
                      คลิกอาคารหรือตัวละคร NPC บนแผนที่เพื่อดูรายละเอียด
                    </p>
                  )}
                </div>

                {/* Employee Roster */}
                <div className="rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0F2942]">
                      <Users className="h-4 w-4 text-[#1D4ED8]" />
                      <span>พนักงานบนแผนที่ ({snapshot.city.employees.length})</span>
                    </h3>
                    <span className="font-mono-num text-[10px] text-[#64748B]">
                      Idle {snapshot.city.company.resources.workforceIdle}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    {snapshot.city.employees.map((emp, idx) => {
                      const active = selectedEmployeeId === emp.employeeId;
                      return (
                        <button
                          key={emp.employeeId}
                          type="button"
                          onClick={() => selectEmployee(emp.employeeId)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                            active
                              ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#BFDBFE]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <NpcPixelSprite
                              role={emp.role}
                              state={emp.state}
                              seedIndex={idx}
                              sizePx={32}
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-[#0F2942]">
                                {emp.name}
                              </div>
                              <div className="truncate text-[10px] text-[#64748B]">{emp.role}</div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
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

                {/* Compact Leaderboard & Activity Log */}
                <div className="rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0F2942]">
                      <Trophy className="h-4 w-4 text-[#D97706]" />
                      <span>อันดับในห้อง</span>
                    </h3>
                    {snapshot.city.research.activeResearch && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] px-2 py-0.5 text-[10px] font-bold text-[#7C3AED]">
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
                          className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs ${
                            isSelf
                              ? 'border-[#93C5FD] bg-[#EFF6FF]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num flex h-5 w-5 items-center justify-center rounded-md bg-white text-[11px] font-extrabold text-[#0F2942]">
                              {row.rank}
                            </span>
                            <div>
                              <div className="font-bold text-[#0F2942]">{row.companyName}</div>
                              <div className="text-[10px] text-[#64748B]">{row.displayName}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono-num font-bold text-[#1D4ED8]">
                              {row.totalScore} pts
                            </div>
                            <div className="font-mono-num text-[10px] text-[#64748B]">
                              {row.valuation.toLocaleString()}G
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 border-t border-[#E2E8F0] pt-3">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Activity Log
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#475569]">
                      {actionLog.slice(0, 5).map((line, index) => (
                        <li key={`${line}-${index}`} className="font-mono-num truncate">
                          • {line}
                        </li>
                      ))}
                    </ul>
                    {snapshot.city.buildings.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {snapshot.city.buildings.map((b) => (
                          <button
                            key={b.buildingId}
                            type="button"
                            onClick={() => selectBuilding(b.buildingId)}
                            className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-medium text-[#475569] hover:border-[#93C5FD] hover:text-[#1D4ED8]"
                          >
                            {BUILDING_META[b.type].labelTh} ({b.x},{b.y})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </>
        ) : null}
      </main>

      {/* Mobile Sticky Bottom Game Tab Bar */}
      {snapshot && (
        <nav className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t-2 border-[#BFDBFE] bg-white/95 px-2 py-1.5 shadow-lg backdrop-blur lg:hidden">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = workspaceTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setWorkspaceTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-extrabold transition ${
                  active ? 'bg-[#1D4ED8] text-white shadow-xs' : 'text-[#64748B]'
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
