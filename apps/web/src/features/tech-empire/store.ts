import { TechEmpireV1 } from '@1coe/shared';
import { create } from 'zustand';
import { getFixtureByMode, type FixtureMode } from './fixtures';
import { playPixelSfx } from './pixelAudio';
import {
  clearStoredRoomSession,
  createRoomApi,
  fetchRoomStateApi,
  getStoredRoomSession,
  joinRoomApi,
  RoomApiError,
  saveStoredRoomSession,
} from './roomClient';
import {
  connectRoomSocket,
  disconnectRoomSocket,
  emitGameAction,
  emitRoomResume,
  formatFailureMessage,
  generateActionId,
  type ConnectionState,
} from './socketClient';

export type SessionMode = 'live' | 'sandbox';
export type TimeOfDay = 'day' | 'evening' | 'night';

export interface FloatingFeedback {
  id: string;
  x: number;
  y: number;
  text: string;
  tone: 'amber' | 'cyan' | 'emerald' | 'indigo' | 'rose';
}

export interface PixelToast {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface PlacementCheck {
  valid: boolean;
  reason?: string;
}

export const BUILDING_META: Record<
  TechEmpireV1.Building['type'],
  {
    labelTh: string;
    labelEn: string;
    accent: string;
    bg: string;
    border: string;
    description: string;
    maxWorkers: number;
  }
> = {
  office: {
    labelTh: 'สำนักงาน',
    labelEn: 'Office HQ',
    accent: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#93C5FD',
    description: 'ศูนย์บริหารบริษัทและสร้างรายได้พื้นฐานต่อเทิร์น',
    maxWorkers: 3,
  },
  mine: {
    labelTh: 'เหมืองวัตถุดิบ',
    labelEn: 'Resource Mine',
    accent: '#B45309',
    bg: '#FFFBEB',
    border: '#FCD34D',
    description: 'ขุดแร่และซิลิคอนสำหรับสายการผลิต',
    maxWorkers: 2,
  },
  power_plant: {
    labelTh: 'โรงไฟฟ้า',
    labelEn: 'Power Plant',
    accent: '#D97706',
    bg: '#FEF3C7',
    border: '#FBBF24',
    description: 'เพิ่มกำลังไฟฟ้าสำรองให้ทั้ง Tech Campus',
    maxWorkers: 2,
  },
  research_lab: {
    labelTh: 'แล็บวิจัย',
    labelEn: 'Research Lab',
    accent: '#7C3AED',
    bg: '#F5F3FF',
    border: '#C4B5FD',
    description: 'ผลิต Research Points เพื่อปลดล็อกเทคโนโลยีใหม่',
    maxWorkers: 2,
  },
  factory: {
    labelTh: 'โรงงานชิ้นส่วน',
    labelEn: 'Component Factory',
    accent: '#0F766E',
    bg: '#F0FDFA',
    border: '#5EEAD4',
    description: 'แปรรูปวัตถุดิบเป็น Components สำหรับฮาร์ดแวร์',
    maxWorkers: 3,
  },
  data_center: {
    labelTh: 'ดาต้าเซ็นเตอร์',
    labelEn: 'Data Center',
    accent: '#0284C7',
    bg: '#F0F9FF',
    border: '#7DD3FC',
    description: 'ประมวลผล Data และรองรับบริการ Cloud / AI',
    maxWorkers: 2,
  },
};

export function checkBuildingPlacement(
  snapshot: TechEmpireV1.Snapshot,
  buildingType: TechEmpireV1.Building['type'],
  x: number,
  y: number,
): PlacementCheck {
  const catalogEntry = TechEmpireV1.buildingCatalog[buildingType];
  const { w, h } = catalogEntry.footprint;

  if (snapshot.room.status === 'finished') {
    return { valid: false, reason: 'เกมจบแล้ว ไม่สามารถก่อสร้างเพิ่มได้' };
  }
  if (snapshot.turn.actionPointsRemaining < 1) {
    return { valid: false, reason: 'AP ไม่พอในเทิร์นนี้ (INSUFFICIENT_AP)' };
  }
  if (snapshot.city.company.resources.money < catalogEntry.cost.money) {
    return { valid: false, reason: 'เงินทุนไม่พอสร้างอาคารนี้ (INSUFFICIENT_RESOURCES)' };
  }
  if (x < 0 || y < 0 || x + w > snapshot.city.map.width || y + h > snapshot.city.map.height) {
    return { valid: false, reason: 'เกินขอบเขตแผนที่เมือง' };
  }

  const tileMap = new Map(snapshot.city.map.tiles.map((t) => [`${t.x},${t.y}`, t]));
  const occupied = new Set<string>();
  for (const b of snapshot.city.buildings) {
    for (let dx = 0; dx < b.footprint.w; dx += 1) {
      for (let dy = 0; dy < b.footprint.h; dy += 1) {
        occupied.add(`${b.x + dx},${b.y + dy}`);
      }
    }
  }

  for (let dx = 0; dx < w; dx += 1) {
    for (let dy = 0; dy < h; dy += 1) {
      const key = `${x + dx},${y + dy}`;
      const tile = tileMap.get(key);
      if (!tile) {
        return { valid: false, reason: 'ไม่พบข้อมูลช่องแผนที่' };
      }
      if (tile.terrain === 'road' || tile.terrain === 'coast' || tile.terrain === 'hazard') {
        return { valid: false, reason: `สร้างบนพื้นที่ ${tile.terrain} ไม่ได้` };
      }
      if (occupied.has(key)) {
        return { valid: false, reason: 'มีอาคารตั้งอยู่แล้ว (TILE_OCCUPIED)' };
      }
    }
  }

  return { valid: true };
}

export const MAP_MAX_WIDTH = 12;
export const MAP_MAX_HEIGHT = 10;

export function getMapExpansionCost(map: TechEmpireV1.City['map']): number {
  const extraTiles = Math.max(0, map.width * map.height - 6);
  return 200 + Math.floor(extraTiles / 5) * 50;
}

interface TechEmpireStore {
  sessionMode: SessionMode;
  fixtureMode: FixtureMode;
  state: TechEmpireV1.State;
  liveState: TechEmpireV1.State | null;
  roomSessionToken: string | null;
  connectionState: ConnectionState;
  liveLoading: boolean;
  pendingAction: boolean;
  selectedTile: { x: number; y: number } | null;
  selectedBuildingId: string | null;
  selectedEmployeeId: string | null;
  buildTool: TechEmpireV1.Building['type'] | null;
  zoom: number;
  showCoords: boolean;
  showEmotes: boolean;
  timeOfDay: TimeOfDay;
  sfxEnabled: boolean;
  focusedTarget: { kind: 'building' | 'employee'; id: string; nonce: number } | null;
  floatingTexts: FloatingFeedback[];
  toasts: PixelToast[];
  notice: { kind: 'info' | 'success' | 'error'; text: string } | null;
  actionLog: string[];

  setSessionMode: (mode: SessionMode) => void;
  loadFixture: (mode: FixtureMode) => void;
  resetFixture: () => void;
  selectTile: (x: number, y: number) => void;
  selectBuilding: (buildingId: string | null) => void;
  selectEmployee: (employeeId: string | null) => void;
  focusTarget: (kind: 'building' | 'employee', id: string) => void;
  setBuildTool: (tool: TechEmpireV1.Building['type'] | null) => void;
  setZoom: (zoom: number) => void;
  toggleCoords: () => void;
  toggleEmotes: () => void;
  cycleTimeOfDay: () => void;
  toggleSfx: () => void;
  dismissToast: (id: string) => void;
  pushFloatingText: (
    x: number,
    y: number,
    text: string,
    tone: FloatingFeedback['tone'],
  ) => void;
  pushToast: (title: string, detail: string, tone: PixelToast['tone']) => void;

  // Live Multiplayer (A-002)
  createLiveRoom: (input: TechEmpireV1.CreateRoom) => Promise<void>;
  joinLiveRoom: (roomCode: string, input: TechEmpireV1.JoinRoom) => Promise<void>;
  resumeStoredSession: () => Promise<void>;
  refreshLiveState: () => Promise<void>;
  leaveLiveRoom: () => void;

  // Unified 6 M2 Actions (auto-routes to Server in live mode, local in sandbox)
  toggleReady: () => Promise<void>;
  startGame: () => Promise<void>;
  placeBuilding: (x: number, y: number) => Promise<void>;
  startResearch: (techId: string) => Promise<void>;
  placeMarketOrder: (trade: TechEmpireV1.Trade) => Promise<void>;
  endTurn: () => Promise<void>;

  // Sandbox-only helpers (hidden in Live M2)
  expandMapLocal: (direction: 'right' | 'down') => void;
  repairBuildingLocal: (buildingId: string) => void;
  repairAllBuildingsLocal: () => void;
  upgradeBuildingLocal: (buildingId: string) => void;
  toggleBuildingPauseLocal: (buildingId: string) => void;
  applyDefenseMitigationLocal: (
    costMoney: number,
    countersType: TechEmpireV1.Snapshot['activeEvents'][number]['type'],
    readinessBoost: number,
  ) => boolean;
}

const initialFixtureMode: FixtureMode = 'campus';
const initialSandboxState = getFixtureByMode(initialFixtureMode);

function appendLog(log: string[], line: string): string[] {
  return [line, ...log.slice(0, 19)];
}

function syncSandboxScore(next: TechEmpireV1.Snapshot): { valuation: number; totalScore: number } {
  const res = next.city.company.resources;
  const levelSum = next.city.buildings.reduce((acc, b) => acc + b.level, 0);
  const valuation =
    res.money +
    levelSum * 320 +
    res.researchPoints * 15 +
    res.components * 40 +
    next.city.map.width * next.city.map.height * 20;
  const totalScore = Math.min(
    100,
    Math.round(
      levelSum * 7 +
        res.researchPoints * 0.8 +
        next.city.research.unlockedTechIds.length * 10 +
        Math.min(25, res.money / 100),
    ),
  );

  const selfRow = next.leaderboard.find((r) => r.playerId === next.self.playerId);
  if (selfRow) {
    selfRow.cash = res.money;
    selfRow.valuation = valuation;
    selfRow.totalScore = totalScore;
    selfRow.techCount = next.city.research.unlockedTechIds.length;
  }
  next.leaderboard.sort((a, b) => b.totalScore - a.totalScore);
  next.leaderboard.forEach((row, index) => {
    row.rank = index + 1;
  });
  return { valuation, totalScore };
}

export const useTechEmpireStore = create<TechEmpireStore>((set, get) => {
  function attachSocket(roomSessionToken: string) {
    connectRoomSocket(roomSessionToken, {
      onStatusChange: (status) => {
        set({ connectionState: status });
      },
      onEvent: (event) => {
        const currentLive = get().liveState;
        if (currentLive && event.sequence <= currentLive.lastSequence) {
          return;
        }
        if (currentLive && event.sequence > currentLive.lastSequence + 1) {
          emitRoomResume({
            schemaVersion: 1,
            roomId: currentLive.room.roomId,
            lastSequence: currentLive.lastSequence,
          });
        }
        const nextState = event.payload;
        set((s) => ({
          liveState: nextState,
          state: s.sessionMode === 'live' ? nextState : s.state,
          buildTool: null,
          notice:
            event.type === 'MATCH_FINISHED'
              ? { kind: 'success', text: 'การแข่งขันจบลงแล้ว! ดูสรุปผลคะแนนด้านล่าง' }
              : s.notice,
          actionLog: appendLog(
            s.actionLog,
            `EVENT ${event.type} (seq #${event.sequence})`,
          ),
        }));
      },
      onState: (nextState) => {
        set((s) => ({
          liveState: nextState,
          state: s.sessionMode === 'live' ? nextState : s.state,
          actionLog: appendLog(s.actionLog, `SYNC room:state (seq #${nextState.lastSequence})`),
        }));
      },
      onError: (failure) => {
        set((s) => ({
          notice: { kind: 'error', text: formatFailureMessage(failure) },
          actionLog: appendLog(s.actionLog, `ERROR ${failure.code}: ${failure.message}`),
        }));
      },
      onInitialConnect: () => {
        const currentLive = get().liveState;
        if (!currentLive) return;
        emitRoomResume({
          schemaVersion: 1,
          roomId: currentLive.room.roomId,
          lastSequence: currentLive.lastSequence,
        });
      },
      onReconnectNeeded: () => {
        const currentLive = get().liveState;
        if (!currentLive) return;
        emitRoomResume({
          schemaVersion: 1,
          roomId: currentLive.room.roomId,
          lastSequence: currentLive.lastSequence,
        });
        set((s) => ({
          notice: { kind: 'info', text: 'เชื่อมต่อกลับเข้าห้องแล้ว กำลังซิงก์สถานะล่าสุด...' },
          actionLog: appendLog(
            s.actionLog,
            `RESUME room:resume (lastSeq #${currentLive.lastSequence})`,
          ),
        }));
      },
    });
  }

  async function dispatchLiveAction(
    action: TechEmpireV1.Action,
    successText: string,
    logSummary: string,
  ): Promise<boolean> {
    set({ pendingAction: true });
    try {
      const ack = await emitGameAction(action);
      if (!ack.success) {
        set((s) => ({
          pendingAction: false,
          notice: { kind: 'error', text: formatFailureMessage(ack.error) },
          actionLog: appendLog(s.actionLog, `ACK FAIL ${ack.error.code}`),
        }));
        return false;
      }
      set((s) => ({
        pendingAction: false,
        notice:
          s.liveState?.room.status === 'finished'
            ? s.notice
            : { kind: 'success', text: successText },
        actionLog: appendLog(s.actionLog, `${logSummary} (ack seq #${ack.sequence})`),
      }));
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ส่งคำสั่งไม่สำเร็จ';
      set({
        pendingAction: false,
        notice: { kind: 'error', text: msg },
      });
      return false;
    }
  }

  return {
    sessionMode: 'live',
    fixtureMode: initialFixtureMode,
    state: initialSandboxState,
    liveState: null,
    roomSessionToken: null,
    connectionState: 'disconnected',
    liveLoading: false,
    pendingAction: false,
    selectedTile: null,
    selectedBuildingId: null,
    selectedEmployeeId: null,
    buildTool: null,
    zoom: 1,
    showCoords: false,
    showEmotes: true,
    timeOfDay: 'day',
    sfxEnabled: true,
    focusedTarget: null,
    floatingTexts: [],
    toasts: [],
    notice: {
      kind: 'info',
      text: 'เลือกสร้างห้องใหม่ / เข้าห้องด้วยรหัส 6 ตัว หรือสลับไปโหมด Fixture Sandbox เพื่อทดสอบแบบออฟไลน์',
    },
    actionLog: ['พร้อมเชื่อมต่อห้องจริง (REST /api/rooms + Socket.IO /api/socket.io)'],

    setSessionMode: (mode) => {
      const { liveState, fixtureMode } = get();
      if (mode === 'live') {
        set({
          sessionMode: 'live',
          state: liveState ?? get().state,
          buildTool: null,
          notice: liveState
            ? { kind: 'info', text: `กลับสู่ห้องจริง ${liveState.room.roomCode}` }
            : { kind: 'info', text: 'โหมดห้องจริง (Live Room) — สร้างหรือเข้าร่วมห้องด้วยรหัส 6 ตัว' },
        });
      } else {
        const sandbox = getFixtureByMode(fixtureMode);
        set({
          sessionMode: 'sandbox',
          state: sandbox,
          selectedTile: null,
          selectedBuildingId: null,
          selectedEmployeeId: null,
          buildTool: null,
          notice: { kind: 'info', text: 'โหมด Fixture Sandbox (จำลองบนเครื่อง ไม่ส่งข้อมูลไปเซิร์ฟเวอร์)' },
        });
      }
    },

    loadFixture: (mode) => {
      const next = getFixtureByMode(mode);
      const label =
        mode === 'lobby'
          ? 'docs/contracts/fixtures/lobby.json'
          : mode === 'starter'
            ? 'docs/contracts/fixtures/game-state.json (M2 Starter 3x2)'
            : 'Rich Campus Demo (6x5 Grid)';
      set((s) => ({
        sessionMode: 'sandbox',
        fixtureMode: mode,
        state: next,
        selectedTile: null,
        selectedBuildingId: null,
        selectedEmployeeId: null,
        buildTool: null,
        notice: { kind: 'info', text: `สลับมาใช้ Fixture: ${label}` },
        actionLog: appendLog(s.actionLog, `สลับ Fixture → ${label}`),
      }));
    },

    resetFixture: () => {
      get().loadFixture(get().fixtureMode);
    },

    selectTile: (x, y) => {
      const current = get().state;
      if (!('city' in current)) return;
      const hitBuilding = current.city.buildings.find(
        (b) => x >= b.x && x < b.x + b.footprint.w && y >= b.y && y < b.y + b.footprint.h,
      );
      set({
        selectedTile: { x, y },
        selectedBuildingId: hitBuilding?.buildingId ?? null,
        selectedEmployeeId: null,
      });
    },

    selectBuilding: (buildingId) => {
      const current = get().state;
      if (!('city' in current)) return;
      const target = current.city.buildings.find((b) => b.buildingId === buildingId);
      set({
        selectedBuildingId: buildingId,
        selectedEmployeeId: null,
        selectedTile: target ? { x: target.x, y: target.y } : get().selectedTile,
      });
    },

    selectEmployee: (employeeId) => {
      set({
        selectedEmployeeId: employeeId,
        selectedBuildingId: null,
      });
    },

    setBuildTool: (tool) => {
      set({
        buildTool: tool,
        notice: tool
          ? {
              kind: 'info',
              text: `โหมดก่อสร้าง: ${BUILDING_META[tool].labelTh} (${TechEmpireV1.buildingCatalog[tool].footprint.w}x${TechEmpireV1.buildingCatalog[tool].footprint.h}) — คลิกช่องว่างบน Grid เพื่อวาง`,
            }
          : null,
      });
    },

    setZoom: (zoom) => {
      set({ zoom: Math.max(0.75, Math.min(1.4, Number(zoom.toFixed(2)))) });
    },

    toggleCoords: () => {
      playPixelSfx('click', get().sfxEnabled);
      set((s) => ({ showCoords: !s.showCoords }));
    },

    toggleEmotes: () => {
      playPixelSfx('click', get().sfxEnabled);
      set((s) => ({ showEmotes: !s.showEmotes }));
    },

    cycleTimeOfDay: () => {
      playPixelSfx('click', get().sfxEnabled);
      const order: TimeOfDay[] = ['day', 'evening', 'night'];
      const current = get().timeOfDay;
      const next = order[(order.indexOf(current) + 1) % order.length];
      set({ timeOfDay: next });
    },

    toggleSfx: () => {
      const next = !get().sfxEnabled;
      set({ sfxEnabled: next });
      if (next) playPixelSfx('click', true);
    },

    focusTarget: (kind, id) => {
      playPixelSfx('click', get().sfxEnabled);
      set({ focusedTarget: { kind, id, nonce: Date.now() } });
    },

    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },

    pushFloatingText: (x, y, text, tone) => {
      const id = `ft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      set((s) => ({
        floatingTexts: [...s.floatingTexts.slice(-6), { id, x, y, text, tone }],
      }));
      window.setTimeout(() => {
        set((s) => ({
          floatingTexts: s.floatingTexts.filter((item) => item.id !== id),
        }));
      }, 1500);
    },

    pushToast: (title, detail, tone) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      set((s) => ({
        toasts: [{ id, title, detail, tone }, ...s.toasts.slice(0, 3)],
      }));
      window.setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    },

    createLiveRoom: async (input) => {
      set({ liveLoading: true, notice: { kind: 'info', text: 'กำลังสร้างห้องบนเซิร์ฟเวอร์...' } });
      try {
        const session = await createRoomApi(input);
        saveStoredRoomSession({
          roomId: session.state.room.roomId,
          roomCode: session.state.room.roomCode,
          roomSessionToken: session.roomSessionToken,
        });
        attachSocket(session.roomSessionToken);
        set((s) => ({
          sessionMode: 'live',
          liveLoading: false,
          roomSessionToken: session.roomSessionToken,
          liveState: session.state,
          state: session.state,
          selectedBuildingId:
            'city' in session.state ? (session.state.city.buildings[0]?.buildingId ?? null) : null,
          selectedEmployeeId: null,
          notice: {
            kind: 'success',
            text: `สร้างห้อง ${session.state.room.roomCode} สำเร็จ! ส่งรหัสห้องให้เพื่อนเข้าร่วมได้เลย`,
          },
          actionLog: appendLog(
            s.actionLog,
            `POST /api/rooms → ${session.state.room.roomCode} (${session.state.room.mode})`,
          ),
        }));
      } catch (err: unknown) {
        const msg =
          err instanceof RoomApiError
            ? `${err.message}${err.code ? ` (${err.code})` : ''}`
            : err instanceof Error
              ? err.message
              : 'ไม่สามารถสร้างห้องได้ (ตรวจสอบว่าเปิด API server ที่พอร์ต 4000 แล้ว)';
        set({ liveLoading: false, notice: { kind: 'error', text: msg } });
      }
    },

    joinLiveRoom: async (roomCode, input) => {
      set({
        liveLoading: true,
        notice: { kind: 'info', text: `กำลังเข้าร่วมห้อง ${roomCode.toUpperCase()}...` },
      });
      try {
        const session = await joinRoomApi(roomCode, input);
        saveStoredRoomSession({
          roomId: session.state.room.roomId,
          roomCode: session.state.room.roomCode,
          roomSessionToken: session.roomSessionToken,
        });
        attachSocket(session.roomSessionToken);
        set((s) => ({
          sessionMode: 'live',
          liveLoading: false,
          roomSessionToken: session.roomSessionToken,
          liveState: session.state,
          state: session.state,
          selectedBuildingId:
            'city' in session.state ? (session.state.city.buildings[0]?.buildingId ?? null) : null,
          selectedEmployeeId: null,
          notice: {
            kind: 'success',
            text: `เข้าร่วมห้อง ${session.state.room.roomCode} สำเร็จ!`,
          },
          actionLog: appendLog(s.actionLog, `POST /api/rooms/${session.state.room.roomCode}/join`),
        }));
      } catch (err: unknown) {
        const msg =
          err instanceof RoomApiError
            ? `${err.message}${err.code ? ` (${err.code})` : ''}`
            : err instanceof Error
              ? err.message
              : 'ไม่สามารถเข้าร่วมห้องได้';
        set({ liveLoading: false, notice: { kind: 'error', text: msg } });
      }
    },

    resumeStoredSession: async () => {
      const stored = getStoredRoomSession();
      if (!stored) {
        set({ notice: { kind: 'error', text: 'ไม่พบเซสชันห้องเดิมในแท็บนี้' } });
        return;
      }
      set({
        liveLoading: true,
        notice: { kind: 'info', text: `กำลังกู้คืนห้อง ${stored.roomCode}...` },
      });
      try {
        const remoteState = await fetchRoomStateApi(stored.roomId, stored.roomSessionToken);
        attachSocket(stored.roomSessionToken);
        set((s) => ({
          sessionMode: 'live',
          liveLoading: false,
          roomSessionToken: stored.roomSessionToken,
          liveState: remoteState,
          state: remoteState,
          notice: { kind: 'success', text: `กลับเข้าห้อง ${stored.roomCode} สำเร็จ!` },
          actionLog: appendLog(
            s.actionLog,
            `GET /api/rooms/${stored.roomId}/state (seq #${remoteState.lastSequence})`,
          ),
        }));
      } catch (err: unknown) {
        clearStoredRoomSession();
        const msg =
          err instanceof RoomApiError
            ? `${err.message}${err.code ? ` (${err.code})` : ''}`
            : 'เซสชันห้องเดิมหมดอายุแล้ว กรุณาสร้างหรือเข้าห้องใหม่';
        set({
          liveLoading: false,
          roomSessionToken: null,
          liveState: null,
          notice: { kind: 'error', text: msg },
        });
      }
    },

    refreshLiveState: async () => {
      const { liveState, roomSessionToken } = get();
      if (!liveState || !roomSessionToken) return;
      try {
        const fresh = await fetchRoomStateApi(liveState.room.roomId, roomSessionToken);
        set((s) => ({
          liveState: fresh,
          state: s.sessionMode === 'live' ? fresh : s.state,
          notice: { kind: 'info', text: `ซิงก์สถานะล่าสุดแล้ว (seq #${fresh.lastSequence})` },
          actionLog: appendLog(s.actionLog, `REST sync seq #${fresh.lastSequence}`),
        }));
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถซิงก์สถานะจากเซิร์ฟเวอร์ได้';
        set({ notice: { kind: 'error', text: msg } });
      }
    },

    leaveLiveRoom: () => {
      disconnectRoomSocket();
      clearStoredRoomSession();
      set((s) => ({
        roomSessionToken: null,
        liveState: null,
        connectionState: 'disconnected',
        buildTool: null,
        notice: { kind: 'info', text: 'ออกจากห้องเรียบร้อยแล้ว' },
        actionLog: appendLog(s.actionLog, 'LEAVE room'),
      }));
    },

    toggleReady: async () => {
      const { sessionMode, state, actionLog } = get();
      if ('city' in state) return;
      const selfPlayer = state.players.find((p) => p.playerId === state.self.playerId);
      if (!selfPlayer) return;
      const nextReady = !selfPlayer.isReady;

      if (sessionMode === 'live') {
        await dispatchLiveAction(
          {
            schemaVersion: 1,
            roomId: state.room.roomId,
            turnId: 'lobby',
            actionId: generateActionId(),
            type: 'SET_READY',
            payload: { ready: nextReady },
          },
          nextReady ? 'ตั้งสถานะเป็น พร้อมเริ่มเกม แล้ว' : 'ยกเลิกสถานะพร้อมแล้ว',
          `SET_READY (${nextReady})`,
        );
        return;
      }

      const next = structuredClone(state);
      const target = next.players.find((p) => p.playerId === next.self.playerId);
      if (!target) return;
      target.isReady = nextReady;
      next.lastSequence += 1;
      const validated = TechEmpireV1.Lobby.parse(next);
      set({
        state: validated,
        notice: {
          kind: 'info',
          text: `SET_READY → ${nextReady ? 'พร้อมเริ่มเกม' : 'ยังไม่พร้อม'} (Fixture Sandbox)`,
        },
        actionLog: appendLog(actionLog, `SET_READY (${nextReady})`),
      });
    },

    startGame: async () => {
      const { sessionMode, state } = get();
      if ('city' in state) return;

      if (sessionMode === 'live') {
        await dispatchLiveAction(
          {
            schemaVersion: 1,
            roomId: state.room.roomId,
            turnId: 'lobby',
            actionId: generateActionId(),
            type: 'START_GAME',
            payload: {},
          },
          'ส่งคำสั่งเริ่มเกมแล้ว กำลังรอสถานะรอบแรกจากเซิร์ฟเวอร์...',
          'START_GAME',
        );
        return;
      }

      get().loadFixture('starter');
    },

    placeBuilding: async (x, y) => {
      const { sessionMode, state, buildTool, actionLog } = get();
      if (!buildTool || !('city' in state)) return;

      const check = checkBuildingPlacement(state, buildTool, x, y);
      if (!check.valid) {
        playPixelSfx('error', get().sfxEnabled);
        get().pushToast('BUILD BLOCKED', check.reason ?? 'ไม่สามารถสร้างบนตำแหน่งนี้ได้', 'error');
        set({
          notice: { kind: 'error', text: check.reason ?? 'ไม่สามารถสร้างบนตำแหน่งนี้ได้' },
        });
        return;
      }

      if (sessionMode === 'live') {
        const ok = await dispatchLiveAction(
          {
            schemaVersion: 1,
            roomId: state.room.roomId,
            turnId: state.turn.turnId,
            actionId: generateActionId(),
            type: 'BUILD',
            payload: { x, y, buildingType: buildTool },
          },
          `ส่งคำสั่งสร้าง ${BUILDING_META[buildTool].labelTh} ที่ (${x},${y}) แล้ว`,
          `BUILD ${buildTool} @ (${x},${y})`,
        );
        if (ok) {
          playPixelSfx('build', get().sfxEnabled);
          get().pushFloatingText(x, y, `-${TechEmpireV1.buildingCatalog[buildTool].cost.money}G`, 'amber');
          get().pushToast('BUILT', `${BUILDING_META[buildTool].labelTh} @ (${x},${y})`, 'success');
          set({ buildTool: null });
        } else {
          playPixelSfx('error', get().sfxEnabled);
        }
        return;
      }

      // Sandbox local simulation
      const catalog = TechEmpireV1.buildingCatalog[buildTool];
      const meta = BUILDING_META[buildTool];
      const nextSnapshot = structuredClone(state);
      const newBuildingId = `b-local-${nextSnapshot.city.buildings.length + 1}`;
      const autoAssigned = Math.min(
        nextSnapshot.city.company.resources.workforceIdle,
        meta.maxWorkers,
      );

      nextSnapshot.city.company.resources.money -= catalog.cost.money;
      nextSnapshot.city.company.resources.workforceIdle -= autoAssigned;
      if ('energyCapacity' in catalog.outputPerTurn) {
        nextSnapshot.city.company.resources.energyCapacity +=
          catalog.outputPerTurn.energyCapacity;
      }
      nextSnapshot.turn.actionPointsRemaining -= 1;
      nextSnapshot.lastSequence += 1;

      nextSnapshot.city.buildings.push({
        buildingId: newBuildingId,
        type: buildTool,
        x,
        y,
        footprint: { ...catalog.footprint },
        level: 1,
        status: 'active',
        assignedWorkers: autoAssigned,
        maxWorkers: meta.maxWorkers,
        outputPerTurn: { ...catalog.outputPerTurn },
        upkeepPerTurn: catalog.upkeepPerTurn,
      });
      syncSandboxScore(nextSnapshot);

      if (autoAssigned > 0) {
        const workerNum = nextSnapshot.city.employees.length + 1;
        nextSnapshot.city.employees.push({
          employeeId: `e-local-${workerNum}`,
          name: `CoE Dev #${workerNum}`,
          role: buildTool === 'research_lab' ? 'Hardware Researcher' : 'Software Engineer',
          state: 'commuting',
          assignedBuildingId: newBuildingId,
          targetBuildingId: newBuildingId,
          skill: 60,
          energy: 92,
          happiness: 84,
          stress: 12,
          salary: 10,
        });
      }

      const validated = TechEmpireV1.Snapshot.parse(nextSnapshot);
      playPixelSfx('build', get().sfxEnabled);
      get().pushFloatingText(x, y, `Built! -${catalog.cost.money}G`, 'amber');
      get().pushToast(
        'BUILDING CONSTRUCTED',
        `${meta.labelTh} @ (${x},${y}) · -${catalog.cost.money}G`,
        'success',
      );
      set({
        state: validated,
        selectedBuildingId: newBuildingId,
        selectedTile: { x, y },
        selectedEmployeeId: null,
        buildTool: null,
        notice: {
          kind: 'success',
          text: `สร้าง ${meta.labelTh} ที่ (${x},${y}) สำเร็จ (-${catalog.cost.money}G, -1 AP${autoAssigned > 0 ? `, จัดพนักงานอัตโนมัติ ${autoAssigned} คน` : ''})`,
        },
        actionLog: appendLog(
          actionLog,
          `BUILD ${buildTool} @ (${x},${y}) · -${catalog.cost.money}G · auto-assign ${autoAssigned}`,
        ),
      });
    },

    startResearch: async (techId) => {
      const { sessionMode, state, actionLog } = get();
      if (!('city' in state)) return;
      if (state.room.status === 'finished') return;

      const tech = state.city.research.catalog.find((t) => t.techId === techId);
      if (!tech) return;

      if (sessionMode === 'live') {
        await dispatchLiveAction(
          {
            schemaVersion: 1,
            roomId: state.room.roomId,
            turnId: state.turn.turnId,
            actionId: generateActionId(),
            type: 'RESEARCH',
            payload: { techId },
          },
          `ส่งคำสั่งวิจัย ${tech.name} แล้ว`,
          `RESEARCH ${techId}`,
        );
        return;
      }

      if (state.turn.actionPointsRemaining < 1) {
        set({ notice: { kind: 'error', text: 'AP ไม่พอสำหรับเริ่มวิจัย (INSUFFICIENT_AP)' } });
        return;
      }
      if (state.city.company.resources.researchPoints < tech.cost) {
        set({
          notice: {
            kind: 'error',
            text: `Research Points ไม่พอ (ต้องใช้ ${tech.cost} RP · INSUFFICIENT_RESOURCES)`,
          },
        });
        return;
      }

      const next = structuredClone(state);
      next.city.company.resources.researchPoints -= tech.cost;
      next.turn.actionPointsRemaining -= 1;
      if (!next.city.research.unlockedTechIds.includes(tech.techId)) {
        next.city.research.unlockedTechIds.push(tech.techId);
      }
      if (next.city.research.activeResearch?.techId === tech.techId) {
        delete next.city.research.activeResearch;
      }
      next.lastSequence += 1;

      const validated = TechEmpireV1.Snapshot.parse(next);
      set({
        state: validated,
        notice: {
          kind: 'success',
          text: `ปลดล็อกเทคโนโลยี "${tech.name}" สำเร็จ (-${tech.cost} RP, -1 AP)`,
        },
        actionLog: appendLog(actionLog, `RESEARCH ${tech.techId} (-${tech.cost} RP)`),
      });
    },

    placeMarketOrder: async (trade) => {
      const { sessionMode, state, actionLog } = get();
      if (!('city' in state)) return;
      if (state.room.status === 'finished') return;

      const validatedTrade = TechEmpireV1.Trade.parse(trade);

      if (sessionMode === 'live') {
        await dispatchLiveAction(
          {
            schemaVersion: 1,
            roomId: state.room.roomId,
            turnId: state.turn.turnId,
            actionId: generateActionId(),
            type: 'PLACE_ORDER',
            payload: validatedTrade,
          },
          `ส่งคำสั่ง ${validatedTrade.side === 'buy' ? 'ซื้อ' : 'ขาย'} ${validatedTrade.quantity} ${validatedTrade.resource} @ ${validatedTrade.unitPrice}G แล้ว`,
          `PLACE_ORDER ${validatedTrade.side} ${validatedTrade.quantity} ${validatedTrade.resource} @ ${validatedTrade.unitPrice}G`,
        );
        return;
      }

      if (state.turn.actionPointsRemaining < 1) {
        set({ notice: { kind: 'error', text: 'AP ไม่พอสำหรับส่งคำสั่งตลาด (INSUFFICIENT_AP)' } });
        return;
      }

      const next = structuredClone(state);
      const totalCost = validatedTrade.quantity * validatedTrade.unitPrice;
      if (validatedTrade.side === 'buy') {
        if (next.city.company.resources.money < totalCost) {
          set({ notice: { kind: 'error', text: `เงินไม่พอซื้อ (${totalCost}G)` } });
          return;
        }
        next.city.company.resources.money -= totalCost;
        next.city.company.resources[validatedTrade.resource] += validatedTrade.quantity;
      } else {
        if (next.city.company.resources[validatedTrade.resource] < validatedTrade.quantity) {
          set({ notice: { kind: 'error', text: `${validatedTrade.resource} ไม่พอขาย` } });
          return;
        }
        next.city.company.resources[validatedTrade.resource] -= validatedTrade.quantity;
        next.city.company.resources.money += totalCost;
      }
      next.turn.actionPointsRemaining -= 1;
      next.lastSequence += 1;

      const validated = TechEmpireV1.Snapshot.parse(next);
      set({
        state: validated,
        notice: {
          kind: 'success',
          text: `จับคู่คำสั่ง ${validatedTrade.side === 'buy' ? 'ซื้อ' : 'ขาย'} ${validatedTrade.quantity} ${validatedTrade.resource} (${totalCost}G) สำเร็จ`,
        },
        actionLog: appendLog(
          actionLog,
          `PLACE_ORDER ${validatedTrade.side} ${validatedTrade.quantity} ${validatedTrade.resource} (${totalCost}G)`,
        ),
      });
    },

    endTurn: async () => {
      const { sessionMode, state, actionLog } = get();
      if (!('city' in state)) return;
      if (state.room.status === 'finished') {
        set({ notice: { kind: 'info', text: 'เกมจบรอบสุดท้ายแล้ว' } });
        return;
      }

      if (sessionMode === 'live') {
        await dispatchLiveAction(
          {
            schemaVersion: 1,
            roomId: state.room.roomId,
            turnId: state.turn.turnId,
            actionId: generateActionId(),
            type: 'END_TURN',
            payload: {},
          },
          'ส่งคำสั่งจบเทิร์นแล้ว กำลังรอผู้เล่นอื่นหรือเซิร์ฟเวอร์สรุปรอบ...',
          `END_TURN (Turn ${state.turn.turnNumber})`,
        );
        return;
      }

      // Sandbox local tick
      const next = structuredClone(state);
      const res = next.city.company.resources;

      let revenue = 0;
      let upkeep = 0;
      let salaryTotal = 0;

      for (const b of next.city.buildings) {
        if (b.status === 'active') {
          revenue += b.outputPerTurn.money ?? 0;
          res.rawMaterials += b.outputPerTurn.rawMaterials ?? 0;
          res.researchPoints += b.outputPerTurn.researchPoints ?? 0;
          res.components += b.outputPerTurn.components ?? 0;
          res.data += b.outputPerTurn.data ?? 0;
          res.influence += b.outputPerTurn.influence ?? 0;
          upkeep += b.upkeepPerTurn;
        } else if (b.status === 'construction' || b.status === 'repair') {
          b.status = 'active';
        }
      }

      for (const emp of next.city.employees) {
        salaryTotal += emp.salary;
        if (emp.state === 'commuting') {
          emp.state = 'working';
        }
      }

      const netIncome = revenue - upkeep - salaryTotal;
      res.money = Math.max(0, res.money + netIncome);
      next.city.company.netIncomeLastTurn = netIncome;

      if (next.city.research.activeResearch) {
        const ar = next.city.research.activeResearch;
        ar.progress = Math.min(100, ar.progress + 20);
        ar.turnsRemaining = Math.max(0, ar.turnsRemaining - 1);
        if (ar.progress >= 100 || ar.turnsRemaining === 0) {
          if (!next.city.research.unlockedTechIds.includes(ar.techId)) {
            next.city.research.unlockedTechIds.push(ar.techId);
          }
          delete next.city.research.activeResearch;
        }
      }

      next.activeEvents = next.activeEvents
        .map((ev) => ({ ...ev, remainingTurns: ev.remainingTurns - 1 }))
        .filter((ev) => ev.remainingTurns > 0);
      if (next.activeEvents.length === 0) {
        for (const emp of next.city.employees) {
          if (emp.state === 'evacuating') emp.state = 'working';
        }
      }

      const isLastTurn = next.turn.turnNumber >= next.turn.maxTurns;
      if (isLastTurn) {
        next.room.status = 'finished';
        next.turn.phase = 'finished';
        next.turn.endsAt = null;
        next.turn.actionPointsRemaining = 0;
      } else {
        next.turn.turnNumber += 1;
        next.turn.turnId = `t${next.turn.turnNumber}`;
        next.turn.phase = 'planning';
        next.turn.actionPointsRemaining = next.turn.actionPointsMax;
        const nowIso = new Date().toISOString();
        next.turn.serverTime = nowIso;
        next.turn.endsAt = new Date(Date.now() + next.room.turnDurationSec * 1000).toISOString();
      }

      if (!isLastTurn && next.activeEvents.length === 0 && next.turn.turnNumber >= 6 && next.turn.turnNumber % 2 === 0) {
        const cycleIdx = ((next.turn.turnNumber - 6) / 2) % 3;
        const specs: Array<{
          type: TechEmpireV1.Snapshot['activeEvents'][number]['type'];
          title: string;
          description: string;
          terrainPref: TechEmpireV1.City['map']['tiles'][number]['terrain'];
        }> = [
          {
            type: 'volcano',
            title: 'Volcanic Ashfall Alert',
            description: 'เถ้าถ่านภูเขาไฟพัดเข้าเขตอุตสาหกรรม — วางโดมกรองเถ้าภูเขาไฟเพื่อสกัดภัย',
            terrainPref: 'industrial',
          },
          {
            type: 'alien',
            title: 'Orbital Tractor Beam',
            description: 'สัญญาณเอเลี่ยนสแกนพื้นที่แคมปัส — วางเสา EMP กันเอเลี่ยนเพื่อรบกวนลำแสง',
            terrainPref: 'land',
          },
          {
            type: 'tsunami',
            title: 'Andaman Coastal Surge',
            description: 'คลื่นสูงซัดแนวชายฝั่งด้านตะวันออก — วางกำแพงกันสึนามิเพื่อป้องกันเมือง',
            terrainPref: 'coast',
          },
        ];
        const pick = specs[cycleIdx];
        const targetTile =
          next.city.map.tiles.find((t) => t.terrain === pick.terrainPref) ?? next.city.map.tiles[0];
        if (targetTile) {
          next.activeEvents.push({
            eventId: `ev-${pick.type}-t${next.turn.turnNumber}`,
            type: pick.type,
            severity: 2,
            title: pick.title,
            description: pick.description,
            affectedTiles: [{ x: targetTile.x, y: targetTile.y }],
            affectedBuildingIds: [],
            remainingTurns: 2,
            readinessScore: 72,
          });
          get().pushToast(`ALERT: ${pick.title}`, pick.description, 'warning');
        }
      }

      const { valuation, totalScore } = syncSandboxScore(next);

      next.history.push({
        turnNumber: next.turn.turnNumber,
        totalScore,
        cash: res.money,
        valuation,
        researchPoints: res.researchPoints,
      });
      next.lastSequence += 1;

      const validated = TechEmpireV1.Snapshot.parse(next);
      playPixelSfx('endTurn', get().sfxEnabled);
      const firstBuilding = validated.city.buildings[0];
      if (firstBuilding) {
        get().pushFloatingText(
          firstBuilding.x,
          firstBuilding.y,
          `${netIncome >= 0 ? '+' : ''}${netIncome}G`,
          netIncome >= 0 ? 'emerald' : 'rose',
        );
      }
      get().pushToast(
        isLastTurn ? 'MATCH FINISHED' : `DAY ${validated.turn.turnNumber} STARTED`,
        isLastTurn
          ? `คะแนนรวม ${totalScore} pts`
          : `Net ${netIncome >= 0 ? '+' : ''}${netIncome}G · AP ${validated.turn.actionPointsRemaining}/${validated.turn.actionPointsMax}`,
        'info',
      );
      set({
        state: validated,
        buildTool: null,
        notice: {
          kind: 'success',
          text: isLastTurn
            ? `จบการแข่งขันครบ ${validated.turn.maxTurns} เทิร์น! คะแนนรวม ${totalScore} pts`
            : `เข้าสู่ Turn ${validated.turn.turnNumber}/${validated.turn.maxTurns} · รายได้สุทธิ ${netIncome >= 0 ? '+' : ''}${netIncome}G · รีเซ็ต AP ${validated.turn.actionPointsRemaining}/${validated.turn.actionPointsMax}`,
        },
        actionLog: appendLog(
          actionLog,
          `END_TURN → Turn ${validated.turn.turnNumber} (Net ${netIncome >= 0 ? '+' : ''}${netIncome}G)`,
        ),
      });
    },

    expandMapLocal: (direction) => {
      const { sessionMode, state, actionLog } = get();
      if (sessionMode !== 'sandbox' || !('city' in state)) return;
      if (state.room.status === 'finished') {
        set({ notice: { kind: 'error', text: 'เกมจบแล้ว ไม่สามารถขยายพื้นที่ได้' } });
        return;
      }

      const { map } = state.city;
      if (direction === 'right' && map.width >= MAP_MAX_WIDTH) {
        set({ notice: { kind: 'error', text: `ขยายความกว้างได้สูงสุด ${MAP_MAX_WIDTH} ช่อง` } });
        return;
      }
      if (direction === 'down' && map.height >= MAP_MAX_HEIGHT) {
        set({ notice: { kind: 'error', text: `ขยายความสูงได้สูงสุด ${MAP_MAX_HEIGHT} ช่อง` } });
        return;
      }

      const cost = getMapExpansionCost(map);
      if (state.turn.actionPointsRemaining < 1) {
        set({ notice: { kind: 'error', text: 'AP ไม่พอสำหรับขยายแผนที่ (INSUFFICIENT_AP)' } });
        return;
      }
      if (state.city.company.resources.money < cost) {
        set({
          notice: {
            kind: 'error',
            text: `เงินทุนไม่พอขยายแผนที่ (ต้องใช้ ${cost}G · INSUFFICIENT_RESOURCES)`,
          },
        });
        return;
      }

      const next = structuredClone(state);
      const oldW = next.city.map.width;
      const oldH = next.city.map.height;
      const tileByKey = new Map(next.city.map.tiles.map((t) => [`${t.x},${t.y}`, t]));

      if (direction === 'right') {
        const hasRightCoast = Array.from({ length: oldH }).some(
          (_, y) => tileByKey.get(`${oldW - 1},${y}`)?.terrain === 'coast',
        );
        next.city.map.width = oldW + 1;

        for (let y = 0; y < oldH; y += 1) {
          const prevEdge = tileByKey.get(`${oldW - 1},${y}`);
          const prevInner = tileByKey.get(`${oldW - 2},${y}`);
          if (hasRightCoast && prevEdge) {
            const oldTerrain = prevEdge.terrain;
            if (oldTerrain === 'coast') {
              prevEdge.terrain = prevInner?.terrain === 'road' ? 'road' : 'land';
            }
            next.city.map.tiles.push({
              x: oldW,
              y,
              terrain: oldTerrain === 'coast' ? 'coast' : 'land',
            });
          } else {
            next.city.map.tiles.push({
              x: oldW,
              y,
              terrain: prevEdge?.terrain === 'road' ? 'road' : 'land',
            });
          }
        }
      } else {
        next.city.map.height = oldH + 1;
        for (let x = 0; x < oldW; x += 1) {
          const above = tileByKey.get(`${x},${oldH - 1}`);
          const newTerrain =
            above?.terrain === 'coast'
              ? 'coast'
              : above?.terrain === 'road'
                ? 'road'
                : 'land';
          next.city.map.tiles.push({ x, y: oldH, terrain: newTerrain });
        }
      }

      next.city.company.resources.money -= cost;
      next.turn.actionPointsRemaining -= 1;
      next.lastSequence += 1;

      const validated = TechEmpireV1.Snapshot.parse(next);
      const dirLabel = direction === 'right' ? 'ด้านขวา (+1 คอลัมน์)' : 'ด้านล่าง (+1 แถว)';
      set({
        state: validated,
        notice: {
          kind: 'success',
          text: `ซื้อที่ดินขยายแผนที่${dirLabel} เป็น ${validated.city.map.width}×${validated.city.map.height} สำเร็จ (-${cost}G, -1 AP)`,
        },
        actionLog: appendLog(
          actionLog,
          `EXPAND_MAP ${direction} → ${validated.city.map.width}x${validated.city.map.height} (-${cost}G)`,
        ),
      });
    },

    repairBuildingLocal: (buildingId) => {
      const { sessionMode, state, actionLog } = get();
      if (sessionMode !== 'sandbox' || !('city' in state)) return;
      if (state.room.status === 'finished') return;

      const target = state.city.buildings.find((b) => b.buildingId === buildingId);
      if (!target || target.status !== 'damaged') return;

      const repairCost = target.repairCost ?? 60;
      if (state.turn.actionPointsRemaining < 1) {
        set({ notice: { kind: 'error', text: 'AP ไม่พอสำหรับซ่อมแซมอาคาร (INSUFFICIENT_AP)' } });
        return;
      }
      if (state.city.company.resources.money < repairCost) {
        set({
          notice: {
            kind: 'error',
            text: `เงินทุนไม่พอซ่อมแซม (ต้องใช้ ${repairCost}G · INSUFFICIENT_RESOURCES)`,
          },
        });
        return;
      }

      const next = structuredClone(state);
      const b = next.city.buildings.find((item) => item.buildingId === buildingId);
      if (!b) return;
      b.status = 'repair';
      delete b.repairCost;
      next.city.company.resources.money -= repairCost;
      next.turn.actionPointsRemaining -= 1;
      next.lastSequence += 1;

      const validated = TechEmpireV1.Snapshot.parse(next);
      playPixelSfx('repair', get().sfxEnabled);
      get().pushFloatingText(b.x, b.y, `Repair -${repairCost}G`, 'cyan');
      get().pushToast('REPAIR STARTED', `${BUILDING_META[b.type].labelTh} (-${repairCost}G)`, 'warning');
      set({
        state: validated,
        notice: {
          kind: 'success',
          text: `เริ่มซ่อมแซม ${BUILDING_META[b.type].labelTh} (-${repairCost}G, -1 AP) จะกลับมาทำงานในเทิร์นถัดไป`,
        },
        actionLog: appendLog(actionLog, `REPAIR ${b.buildingId} (-${repairCost}G)`),
      });
    },

    repairAllBuildingsLocal: () => {
      const { sessionMode, state, actionLog } = get();
      if (sessionMode !== 'sandbox' || !('city' in state)) return;
      const damaged = state.city.buildings.filter((b) => b.status === 'damaged');
      if (damaged.length === 0) return;

      const totalCost = damaged.reduce((sum, b) => sum + (b.repairCost ?? 60), 0);
      if (state.city.company.resources.money < totalCost) {
        playPixelSfx('error', get().sfxEnabled);
        get().pushToast(
          'เงินทุนไม่พอ',
          `ต้องใช้ ${totalCost}G เพื่อซ่อมครบ ${damaged.length} หลัง`,
          'error',
        );
        return;
      }

      const next = structuredClone(state);
      for (const b of next.city.buildings) {
        if (b.status === 'damaged') {
          b.status = 'repair';
          delete b.repairCost;
          get().pushFloatingText(b.x, b.y, 'REPAIRING!', 'cyan');
        }
      }
      next.city.company.resources.money -= totalCost;
      next.lastSequence += 1;
      syncSandboxScore(next);

      const validated = TechEmpireV1.Snapshot.parse(next);
      playPixelSfx('repair', get().sfxEnabled);
      get().pushToast(
        `ซ่อมแซมทั้งหมด ${damaged.length} หลัง`,
        `ใช้เงิน ${totalCost}G · จะกลับมาทำงานวันถัดไป`,
        'success',
      );
      set({
        state: validated,
        actionLog: appendLog(actionLog, `REPAIR_ALL (${damaged.length} buildings, -${totalCost}G)`),
      });
    },

    upgradeBuildingLocal: (buildingId) => {
      const { sessionMode, state, actionLog } = get();
      if (sessionMode !== 'sandbox' || !('city' in state)) return;
      const target = state.city.buildings.find((b) => b.buildingId === buildingId);
      if (!target || target.status !== 'active' || target.level >= 3) return;
      const upgradeCost = target.level * 120;
      if (state.turn.actionPointsRemaining < 1) {
        playPixelSfx('error', get().sfxEnabled);
        get().pushToast('อัปเกรดไม่ได้', 'AP ไม่พอในเทิร์นนี้', 'error');
        return;
      }
      if (state.city.company.resources.money < upgradeCost) {
        playPixelSfx('error', get().sfxEnabled);
        get().pushToast('เงินทุนไม่พอ', `ต้องใช้ ${upgradeCost}G สำหรับอัปเกรด`, 'error');
        return;
      }

      const next = structuredClone(state);
      const b = next.city.buildings.find((item) => item.buildingId === buildingId);
      if (!b) return;
      next.city.company.resources.money -= upgradeCost;
      next.turn.actionPointsRemaining -= 1;
      b.level += 1;
      for (const key of Object.keys(b.outputPerTurn) as Array<
        keyof TechEmpireV1.ResourceBalances
      >) {
        const val = b.outputPerTurn[key];
        if (typeof val === 'number' && val > 0) {
          b.outputPerTurn[key] = Math.max(val + 1, Math.round(val * 1.5));
        }
      }
      next.lastSequence += 1;
      syncSandboxScore(next);

      const validated = TechEmpireV1.Snapshot.parse(next);
      playPixelSfx('endTurn', get().sfxEnabled);
      get().pushFloatingText(b.x, b.y, `UPGRADED Lv.${b.level}!`, 'emerald');
      get().pushToast(
        `อัปเกรดสู่ Lv.${b.level}`,
        `${BUILDING_META[b.type].labelTh} ผลผลิตเพิ่มขึ้น +50% (-${upgradeCost}G)`,
        'success',
      );
      set({
        state: validated,
        actionLog: appendLog(actionLog, `UPGRADE ${b.buildingId} → Lv.${b.level} (-${upgradeCost}G)`),
      });
    },

    toggleBuildingPauseLocal: (buildingId) => {
      const { sessionMode, state, actionLog } = get();
      if (sessionMode !== 'sandbox' || !('city' in state)) return;
      const target = state.city.buildings.find((b) => b.buildingId === buildingId);
      if (!target || (target.status !== 'active' && target.status !== 'paused')) return;

      const next = structuredClone(state);
      const b = next.city.buildings.find((item) => item.buildingId === buildingId);
      if (!b) return;
      b.status = b.status === 'active' ? 'paused' : 'active';
      next.lastSequence += 1;
      const validated = TechEmpireV1.Snapshot.parse(next);

      playPixelSfx('click', get().sfxEnabled);
      get().pushFloatingText(
        b.x,
        b.y,
        b.status === 'paused' ? 'Paused' : 'Resumed',
        b.status === 'paused' ? 'indigo' : 'emerald',
      );
      get().pushToast(
        b.status === 'paused' ? 'BUILDING PAUSED' : 'BUILDING RESUMED',
        `${BUILDING_META[b.type].labelTh} (${b.x},${b.y})`,
        'info',
      );
      set({
        state: validated,
        actionLog: appendLog(actionLog, `${b.status.toUpperCase()} ${b.buildingId}`),
      });
    },

    applyDefenseMitigationLocal: (costMoney, countersType, readinessBoost) => {
      const { sessionMode, state, actionLog } = get();
      if (sessionMode !== 'sandbox' || !('city' in state)) return false;

      const next = structuredClone(state);
      next.city.company.resources.money = Math.max(
        0,
        next.city.company.resources.money - costMoney,
      );

      let mitigated = false;
      const remainingEvents: TechEmpireV1.Snapshot['activeEvents'] = [];

      for (const ev of next.activeEvents) {
        if (ev.type === countersType) {
          const nextReadiness = Math.min(100, ev.readinessScore + readinessBoost);
          if (nextReadiness >= 95) {
            mitigated = true;
            // Restore evacuating employees to working when threat is neutralized
            for (const emp of next.city.employees) {
              if (emp.state === 'evacuating') emp.state = 'working';
            }
            continue;
          }
          remainingEvents.push({ ...ev, readinessScore: nextReadiness });
        } else {
          remainingEvents.push(ev);
        }
      }

      next.activeEvents = remainingEvents;
      next.lastSequence += 1;
      syncSandboxScore(next);
      const validated = TechEmpireV1.Snapshot.parse(next);
      set({
        state: validated,
        actionLog: appendLog(
          actionLog,
          mitigated
            ? `DEFENSE MITIGATED ${countersType.toUpperCase()} (-${costMoney}G)`
            : `DEFENSE DEPLOYED for ${countersType.toUpperCase()} (-${costMoney}G, +${readinessBoost}% READY)`,
        ),
      });
      return mitigated;
    },
  };
});
