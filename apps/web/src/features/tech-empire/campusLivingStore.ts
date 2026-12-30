import type { TechEmpireV1 } from '@1coe/shared';
import { create } from 'zustand';
import { playPixelSfx } from './pixelAudio';
import type {
  AmenityType,
  EmoteType,
  PropType,
  VehicleDirection,
  VehicleType,
} from './spriteManifest';
import { useTechEmpireStore } from './store';

export type DayCyclePhase = 'day' | 'dusk_commute' | 'night' | 'dawn_arrive';
export type TransitionSpeed = '1x' | 'fast';

export interface AmenityVenue {
  id: string;
  type: AmenityType;
  x: number;
  y: number;
}

export interface AmenityMeta {
  type: AmenityType;
  labelTh: string;
  labelEn: string;
  accent: string;
  description: string;
  menuItems: string[];
  breakEmote: EmoteType;
  breakActivityTh: string;
}

export const AMENITY_META: Record<AmenityType, AmenityMeta> = {
  cafe: {
    type: 'cafe',
    labelTh: 'CoE คาเฟ่',
    labelEn: 'CoE Cafe',
    accent: '#D97706',
    description: 'ร้านกาแฟและชาเย็นขวัญใจโปรแกรมเมอร์ เติมคาเฟอีนระหว่างวัน',
    menuItems: ['ชาไทยเย็น CoE', 'อเมริกาโน่คั่วกลาง', 'ครัวซองต์เนยสด'],
    breakEmote: 'coffee',
    breakActivityTh: 'กำลังพักดื่มชาเย็นที่ CoE คาเฟ่',
  },
  restaurant: {
    type: 'restaurant',
    labelTh: 'โรงอาหาร CoE',
    labelEn: 'Campus Canteen',
    accent: '#EA580C',
    description: 'โซนอาหารจานด่วนสะอาดตา พักเติมพลังช่วงกลางวัน',
    menuItems: ['ข้าวผัดกะเพราไก่ไข่ดาว', 'ราเมงซุปกระดูก', 'น้ำผลไม้ปั่น'],
    breakEmote: 'food',
    breakActivityTh: 'กำลังทานอาหารที่ โรงอาหาร CoE',
  },
  tech_mart: {
    type: 'tech_mart',
    labelTh: 'ร้าน Tech Mart 24h',
    labelEn: 'Tech Mart 24h',
    accent: '#0284C7',
    description: 'ร้านสะดวกซื้อและอุปกรณ์แกดเจ็ต เปิดไฟนีออนตลอด 24 ชม.',
    menuItems: ['เครื่องดื่มชูกำลัง', 'ขนมขบเคี้ยว', 'สายชาร์จ USB-C & Keycap'],
    breakEmote: 'coffee',
    breakActivityTh: 'กำลังแวะซื้อของว่างที่ Tech Mart 24h',
  },
  lounge_park: {
    type: 'lounge_park',
    labelTh: 'ลานน้ำพุพักผ่อน',
    labelEn: 'CoE Plaza Park',
    accent: '#10B981',
    description: 'สวนน้ำพุและม้านั่งร่มรื่น ลดความเครียดให้ทีมพัฒนา',
    menuItems: ['โซนน้ำพุรับลม', 'ม้านั่งชมวิวแคมปัส', 'Wi-Fi ความเร็วสูง'],
    breakEmote: 'happy',
    breakActivityTh: 'กำลังนั่งรับลมพักผ่อนที่ ลานน้ำพุพักผ่อน',
  },
};

export interface NpcLivingState {
  employeeId: string;
  mode:
    | 'work'
    | 'work_patrol'
    | 'break_commute'
    | 'break_at_venue'
    | 'break_return'
    | 'dusk_commute'
    | 'night_rest'
    | 'dawn_arrive';
  x: number;
  y: number;
  emote: EmoteType | null;
  venueId?: string;
  statusText: string;
  phaseEndsAt: number;
  nextBreakAt: number;
  nextPatrolAt: number;
  patrolStep: number;
}

export interface CampusVehicle {
  id: string;
  type: VehicleType;
  labelTh: string;
  statusTh: string;
  direction: VehicleDirection;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

export interface MapPropInstance {
  id: string;
  type: PropType;
  x: number;
  y: number;
  offsetXRatio: number;
  offsetYRatio: number;
  scale: number;
  zBoost?: number;
}

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  campus_shuttle: 'CoE Campus Shuttle',
  tech_car: 'CoE EV Tech Car',
  scooter: 'Campus E-Scooter',
};

function tileHash(x: number, y: number, salt = 0): number {
  const n = Math.imul(x + 17, 374761393) + Math.imul(y + 31, 668265263) + Math.imul(salt + 1, 1442695041);
  return Math.abs((n ^ (n >>> 13)) >>> 0);
}

function getOccupiedBuildingTiles(snapshot: TechEmpireV1.Snapshot): Set<string> {
  const occupied = new Set<string>();
  for (const b of snapshot.city.buildings) {
    for (let dx = 0; dx < b.footprint.w; dx += 1) {
      for (let dy = 0; dy < b.footprint.h; dy += 1) {
        occupied.add(`${b.x + dx},${b.y + dy}`);
      }
    }
  }
  return occupied;
}

export function checkAmenityPlacement(
  snapshot: TechEmpireV1.Snapshot,
  amenities: AmenityVenue[],
  x: number,
  y: number,
): { valid: boolean; reason?: string } {
  if (x < 0 || y < 0 || x >= snapshot.city.map.width || y >= snapshot.city.map.height) {
    return { valid: false, reason: 'เกินขอบเขตแผนที่' };
  }
  const tile = snapshot.city.map.tiles.find((t) => t.x === x && t.y === y);
  if (!tile || tile.terrain !== 'land') {
    return { valid: false, reason: 'ร้านค้าและสวนวางได้บนพื้นที่สีเขียว (land) เท่านั้น' };
  }
  const occupied = getOccupiedBuildingTiles(snapshot);
  if (occupied.has(`${x},${y}`)) {
    return { valid: false, reason: 'มีอาคารหลักตั้งอยู่แล้ว' };
  }
  if (amenities.some((a) => a.x === x && a.y === y)) {
    return { valid: false, reason: 'มีร้านค้าหรือสวนตั้งอยู่แล้ว' };
  }
  return { valid: true };
}

function seedStarterAmenities(snapshot: TechEmpireV1.Snapshot): AmenityVenue[] {
  const occupied = getOccupiedBuildingTiles(snapshot);
  const roadSet = new Set(
    snapshot.city.map.tiles.filter((t) => t.terrain === 'road').map((t) => `${t.x},${t.y}`),
  );

  const candidateLand = snapshot.city.map.tiles.filter(
    (t) => t.terrain === 'land' && !occupied.has(`${t.x},${t.y}`),
  );

  // Prioritize land tiles adjacent to a road so NPCs can walk along the road to visit them
  const scored = candidateLand
    .map((t) => {
      const nearRoad =
        roadSet.has(`${t.x + 1},${t.y}`) ||
        roadSet.has(`${t.x - 1},${t.y}`) ||
        roadSet.has(`${t.x},${t.y + 1}`) ||
        roadSet.has(`${t.x},${t.y - 1}`);
      return { tile: t, score: (nearRoad ? 100 : 0) + (tileHash(t.x, t.y, 7) % 19) };
    })
    .sort((a, b) => b.score - a.score);

  const starterTypes: AmenityType[] = ['cafe', 'lounge_park', 'restaurant'];
  const seeded: AmenityVenue[] = [];
  for (let i = 0; i < Math.min(starterTypes.length, scored.length); i += 1) {
    const pick = scored[i].tile;
    seeded.push({
      id: `amenity-seed-${starterTypes[i]}-${pick.x}-${pick.y}`,
      type: starterTypes[i],
      x: pick.x,
      y: pick.y,
    });
  }
  return seeded;
}

export function computeDeterministicProps(
  snapshot: TechEmpireV1.Snapshot,
  amenities: AmenityVenue[],
  isNight: boolean,
): MapPropInstance[] {
  const occupied = getOccupiedBuildingTiles(snapshot);
  for (const a of amenities) {
    occupied.add(`${a.x},${a.y}`);
  }

  const props: MapPropInstance[] = [];
  let busStopCount = 0;
  let boatCount = 0;

  for (const tile of snapshot.city.map.tiles) {
    const key = `${tile.x},${tile.y}`;
    const h = tileHash(tile.x, tile.y, 13);

    if (tile.terrain === 'road') {
      // Streetlights along alternating road tiles (top-left sidewalk corner)
      if ((tile.x + tile.y) % 2 === 0) {
        props.push({
          id: `prop-light-${tile.x}-${tile.y}`,
          type: isNight ? 'streetlight_night' : 'streetlight_day',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.14,
          offsetYRatio: 0.08,
          scale: 0.62,
          zBoost: 22,
        });
      }
      // 1-2 bus stops on road edges
      if (busStopCount < 2 && (tile.x + tile.y) % 3 === 1) {
        busStopCount += 1;
        props.push({
          id: `prop-busstop-${tile.x}-${tile.y}`,
          type: 'bus_stop',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.66,
          offsetYRatio: 0.08,
          scale: 0.54,
          zBoost: 16,
        });
      }
      continue;
    }

    if (tile.terrain === 'coast' && !occupied.has(key)) {
      if (boatCount < 2 && h % 2 === 0) {
        boatCount += 1;
        props.push({
          id: `prop-boat-${tile.x}-${tile.y}`,
          type: 'coastal_boat',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.5,
          offsetYRatio: 0.55,
          scale: 0.72,
          zBoost: 12,
        });
      }
      continue;
    }

    if (tile.terrain === 'land' && !occupied.has(key)) {
      const roll = h % 10;
      if (roll <= 1) {
        props.push({
          id: `prop-tree-${tile.x}-${tile.y}`,
          type: h % 2 === 0 ? 'tree_campus_0' : 'tree_campus_1',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.24 + (h % 3) * 0.2,
          offsetYRatio: 0.22,
          scale: 0.68,
          zBoost: 14,
        });
      } else if (roll === 2) {
        props.push({
          id: `prop-bench-${tile.x}-${tile.y}`,
          type: 'bench',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.55,
          offsetYRatio: 0.62,
          scale: 0.48,
          zBoost: 14,
        });
      } else if (roll === 3) {
        props.push({
          id: `prop-vending-${tile.x}-${tile.y}`,
          type: 'vending_machine',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.72,
          offsetYRatio: 0.26,
          scale: 0.46,
          zBoost: 14,
        });
      }
    }
  }

  return props;
}

function getBuildingAnchor(
  snapshot: TechEmpireV1.Snapshot,
  emp: TechEmpireV1.Employee,
  idx: number,
): { x: number; y: number } {
  const b =
    snapshot.city.buildings.find((item) => item.buildingId === emp.assignedBuildingId) ??
    snapshot.city.buildings.find((item) => item.buildingId === emp.targetBuildingId) ??
    snapshot.city.buildings[0];
  if (!b) return { x: 0.5, y: 0.5 };
  const angle = idx * 1.9;
  return {
    x: b.x + b.footprint.w * 0.5 + Math.cos(angle) * 0.2,
    y: b.y + b.footprint.h * 0.5 + 0.24 + Math.sin(angle) * 0.06,
  };
}

function spawnCommuteVehicles(
  snapshot: TechEmpireV1.Snapshot,
  phase: 'dusk_commute' | 'dawn_arrive',
): CampusVehicle[] {
  const roads = snapshot.city.map.tiles.filter((t) => t.terrain === 'road');
  if (roads.length === 0) return [];

  const types: VehicleType[] = ['campus_shuttle', 'tech_car', 'scooter'];
  const count = Math.min(3, Math.max(1, roads.length));
  const vehicles: CampusVehicle[] = [];

  for (let i = 0; i < count; i += 1) {
    const startRoad = roads[(i * 2) % roads.length];
    const endRoad =
      phase === 'dusk_commute'
        ? roads[roads.length - 1]
        : roads[Math.min(roads.length - 1, Math.floor(roads.length / 2))];

    const sx = phase === 'dusk_commute' ? startRoad.x + 0.5 : 0.25;
    const sy = startRoad.y + 0.5;
    const tx =
      phase === 'dusk_commute'
        ? Math.min(snapshot.city.map.width - 0.25, endRoad.x + 0.85)
        : endRoad.x + 0.5;
    const ty = endRoad.y + 0.5;

    const dx = tx - sx;
    const dy = ty - sy;
    let direction: VehicleDirection = 'right';
    if (Math.abs(dx) >= Math.abs(dy)) {
      direction = dx >= 0 ? 'right' : 'left';
    } else {
      direction = dy >= 0 ? 'down' : 'up';
    }

    const vType = types[i % types.length];
    vehicles.push({
      id: `veh-${phase}-${i}-${Date.now()}`,
      type: vType,
      labelTh: VEHICLE_LABELS[vType],
      statusTh:
        phase === 'dusk_commute'
          ? 'กำลังรับพนักงานออกจากแคมปัสกลับบ้าน'
          : 'กำลังรับส่งพนักงานเข้าทำงานวันใหม่',
      direction,
      x: sx,
      y: sy,
      targetX: tx,
      targetY: ty,
    });
  }

  return vehicles;
}

interface CampusLivingStore {
  mapSignature: string | null;
  amenities: AmenityVenue[];
  amenityBuildTool: AmenityType | null;
  selectedAmenityId: string | null;
  selectedVehicleId: string | null;
  dayPhase: DayCyclePhase;
  transitionTurnNumber: number | null;
  transitionSpeed: TransitionSpeed;
  vehicles: CampusVehicle[];
  npcRoutines: Record<string, NpcLivingState>;
  moraleBoostUntil: number;

  syncSnapshot: (snapshot: TechEmpireV1.Snapshot) => void;
  setAmenityBuildTool: (type: AmenityType | null) => void;
  selectAmenity: (amenityId: string | null) => void;
  selectVehicle: (vehicleId: string | null) => void;
  placeAmenity: (snapshot: TechEmpireV1.Snapshot, x: number, y: number) => void;
  removeAmenity: (amenityId: string) => void;
  treatTeamAtAmenity: (amenityId: string, snapshot: TechEmpireV1.Snapshot) => void;
  triggerDayNightTransition: (completedTurnNumber: number, snapshot: TechEmpireV1.Snapshot) => void;
  skipNightTransition: (snapshot: TechEmpireV1.Snapshot) => void;
  toggleTransitionSpeed: () => void;
  stepSimulation: (snapshot: TechEmpireV1.Snapshot) => void;
}

let phaseTimers: number[] = [];

function clearPhaseTimers() {
  for (const id of phaseTimers) {
    window.clearTimeout(id);
  }
  phaseTimers = [];
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const useCampusLivingStore = create<CampusLivingStore>((set, get) => ({
  mapSignature: null,
  amenities: [],
  amenityBuildTool: null,
  selectedAmenityId: null,
  selectedVehicleId: null,
  dayPhase: 'day',
  transitionTurnNumber: null,
  transitionSpeed: '1x',
  vehicles: [],
  npcRoutines: {},
  moraleBoostUntil: 0,

  syncSnapshot: (snapshot) => {
    const signature = `${snapshot.room.roomCode}:${snapshot.city.map.width}x${snapshot.city.map.height}`;
    const state = get();
    const occupied = getOccupiedBuildingTiles(snapshot);

    let nextAmenities = state.amenities;
    if (state.mapSignature !== signature) {
      nextAmenities = seedStarterAmenities(snapshot);
    } else {
      // Auto-clear any amenity overlapped by a newly placed real building
      const filtered = state.amenities.filter((a) => !occupied.has(`${a.x},${a.y}`));
      if (filtered.length !== state.amenities.length) {
        nextAmenities = filtered;
      }
    }

    const now = Date.now();
    const nextRoutines: Record<string, NpcLivingState> = {};
    let changedRoutines = Object.keys(state.npcRoutines).length !== snapshot.city.employees.length;

    snapshot.city.employees.forEach((emp, idx) => {
      const existing = state.npcRoutines[emp.employeeId];
      if (existing) {
        nextRoutines[emp.employeeId] = existing;
      } else {
        changedRoutines = true;
        const anchor = getBuildingAnchor(snapshot, emp, idx);
        nextRoutines[emp.employeeId] = {
          employeeId: emp.employeeId,
          mode: 'work',
          x: anchor.x,
          y: anchor.y,
          emote: emp.state === 'working' ? 'code' : emp.state === 'resting' ? 'coffee' : null,
          statusText:
            emp.state === 'working'
              ? 'กำลังปฏิบัติงานที่อาคารประจำ'
              : emp.state === 'resting'
                ? 'กำลังพักผ่อน'
                : emp.state === 'evacuating'
                  ? 'กำลังอพยพด่วนจากเหตุภัยพิบัติ!'
                  : 'กำลังเดินทางภายในแคมปัส',
          phaseEndsAt: 0,
          nextBreakAt: now + 6500 + ((idx * 3900) % 9000),
          nextPatrolAt: now + 1200 + ((idx * 900) % 2400),
          patrolStep: idx % 4,
        };
      }
    });

    if (
      state.mapSignature !== signature ||
      nextAmenities !== state.amenities ||
      changedRoutines
    ) {
      set({
        mapSignature: signature,
        amenities: nextAmenities,
        npcRoutines: nextRoutines,
      });
    }
  },

  setAmenityBuildTool: (type) => {
    if (type !== null) {
      useTechEmpireStore.getState().setBuildTool(null);
    }
    set({ amenityBuildTool: type, selectedVehicleId: null });
  },

  selectAmenity: (amenityId) => {
    if (amenityId !== null) {
      useTechEmpireStore.setState({ selectedBuildingId: null, selectedEmployeeId: null });
    }
    set({ selectedAmenityId: amenityId, selectedVehicleId: null });
  },

  selectVehicle: (vehicleId) => {
    set({ selectedVehicleId: vehicleId });
  },

  placeAmenity: (snapshot, x, y) => {
    const { amenityBuildTool, amenities } = get();
    if (!amenityBuildTool) return;

    const check = checkAmenityPlacement(snapshot, amenities, x, y);
    const sfx = useTechEmpireStore.getState().sfxEnabled;
    if (!check.valid) {
      playPixelSfx('error', sfx);
      useTechEmpireStore.getState().pushToast('วางร้านค้าไม่ได้', check.reason ?? 'พื้นที่ไม่ว่าง', 'error');
      return;
    }

    const meta = AMENITY_META[amenityBuildTool];
    const created: AmenityVenue = {
      id: `amenity-${amenityBuildTool}-${x}-${y}-${Date.now()}`,
      type: amenityBuildTool,
      x,
      y,
    };

    playPixelSfx('build', sfx);
    useTechEmpireStore.getState().pushFloatingText(x, y, `+${meta.labelTh}`, 'emerald');
    useTechEmpireStore
      .getState()
      .pushToast('เปิดโซนพักผ่อนใหม่', `สร้าง ${meta.labelTh} ที่ (${x}, ${y}) แล้ว`, 'success');

    set({
      amenities: [...amenities, created],
      amenityBuildTool: null,
      selectedAmenityId: created.id,
    });
  },

  removeAmenity: (amenityId) => {
    const { amenities, selectedAmenityId } = get();
    const target = amenities.find((a) => a.id === amenityId);
    if (!target) return;

    playPixelSfx('click', useTechEmpireStore.getState().sfxEnabled);
    useTechEmpireStore
      .getState()
      .pushToast('รื้อถอนโซนพักผ่อน', `ย้าย ${AMENITY_META[target.type].labelTh} ออกจากพื้นที่แล้ว`, 'info');

    set({
      amenities: amenities.filter((a) => a.id !== amenityId),
      selectedAmenityId: selectedAmenityId === amenityId ? null : selectedAmenityId,
    });
  },

  treatTeamAtAmenity: (amenityId, snapshot) => {
    const { amenities, npcRoutines } = get();
    const venue = amenities.find((a) => a.id === amenityId);
    if (!venue) return;

    const meta = AMENITY_META[venue.type];
    const now = Date.now();
    const nextRoutines = { ...npcRoutines };

    let invitedCount = 0;
    snapshot.city.employees.forEach((emp, idx) => {
      if (emp.state === 'evacuating') return;
      const cur = nextRoutines[emp.employeeId];
      if (!cur) return;

      if (invitedCount < 2) {
        invitedCount += 1;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'break_at_venue',
          venueId: venue.id,
          x: venue.x + 0.35 + (idx % 2) * 0.3,
          y: venue.y + 0.65,
          emote: 'happy',
          statusText: `กำลังฉลองเบรกทีมที่ ${meta.labelTh}!`,
          phaseEndsAt: now + 5200,
        };
      } else {
        nextRoutines[emp.employeeId] = {
          ...cur,
          emote: 'happy',
          statusText: `อารมณ์ดีขึ้นจากการเลี้ยงเบรกที่ ${meta.labelTh}`,
        };
      }
    });

    playPixelSfx('endTurn', useTechEmpireStore.getState().sfxEnabled);
    useTechEmpireStore.getState().pushFloatingText(venue.x, venue.y, 'TEAM MORALE +100%!', 'amber');
    useTechEmpireStore
      .getState()
      .pushToast('เลี้ยงเบรกทั้งทีม!', `พนักงานแฮปปี้กันทั่วแคมปัสที่ ${meta.labelTh}`, 'success');

    set({
      npcRoutines: nextRoutines,
      moraleBoostUntil: now + 5000,
    });
  },

  triggerDayNightTransition: (completedTurnNumber, snapshot) => {
    clearPhaseTimers();
    const { transitionSpeed, npcRoutines } = get();
    const reduced = prefersReducedMotion();
    const scale = reduced ? 0.25 : transitionSpeed === 'fast' ? 0.42 : 1;

    const duskMs = Math.round(1700 * scale);
    const nightMs = Math.round(1800 * scale);
    const dawnMs = Math.round(1100 * scale);

    const roads = snapshot.city.map.tiles.filter((t) => t.terrain === 'road');
    const duskRoutines: Record<string, NpcLivingState> = {};

    snapshot.city.employees.forEach((emp, idx) => {
      const road = roads.length > 0 ? roads[idx % roads.length] : null;
      const anchor = getBuildingAnchor(snapshot, emp, idx);
      duskRoutines[emp.employeeId] = {
        ...(npcRoutines[emp.employeeId] ?? {
          employeeId: emp.employeeId,
          nextBreakAt: Date.now() + 14000,
          nextPatrolAt: Date.now() + 2500,
          patrolStep: idx % 4,
        }),
        mode: 'dusk_commute',
        x: road ? road.x + 0.5 : anchor.x,
        y: road ? road.y + 0.5 : anchor.y,
        emote: 'home',
        venueId: undefined,
        statusText: 'กำลังขึ้นรถ CoE Shuttle กลับบ้าน',
        phaseEndsAt: Date.now() + duskMs,
      };
    });

    const duskVehicles = spawnCommuteVehicles(snapshot, 'dusk_commute');

    set({
      dayPhase: 'dusk_commute',
      transitionTurnNumber: completedTurnNumber,
      vehicles: duskVehicles,
      npcRoutines: duskRoutines,
      selectedVehicleId: null,
    });

    // Advance dusk vehicles along road shortly after spawn so CSS transition animates smoothly
    phaseTimers.push(
      window.setTimeout(() => {
        set((s) => ({
          vehicles: s.vehicles.map((v) => ({ ...v, x: v.targetX, y: v.targetY })),
        }));
      }, 80),
    );

    // Phase 2: Night rest
    phaseTimers.push(
      window.setTimeout(() => {
        const cur = get();
        const nightRoutines: Record<string, NpcLivingState> = {};
        for (const [id, r] of Object.entries(cur.npcRoutines)) {
          nightRoutines[id] = {
            ...r,
            mode: 'night_rest',
            emote: 'sleep',
            statusText: 'กำลังพักผ่อนช่วงกลางคืน (Zzz)',
          };
        }
        set({
          dayPhase: 'night',
          vehicles: [],
          npcRoutines: nightRoutines,
          selectedVehicleId: null,
        });
      }, duskMs),
    );

    // Phase 3: Dawn arrive
    phaseTimers.push(
      window.setTimeout(() => {
        const dawnVehicles = spawnCommuteVehicles(snapshot, 'dawn_arrive');
        const cur = get();
        const dawnRoutines: Record<string, NpcLivingState> = {};
        snapshot.city.employees.forEach((emp, idx) => {
          const anchor = getBuildingAnchor(snapshot, emp, idx);
          dawnRoutines[emp.employeeId] = {
            ...(cur.npcRoutines[emp.employeeId] ?? {
              employeeId: emp.employeeId,
              nextBreakAt: Date.now() + 14000,
              nextPatrolAt: Date.now() + 2500,
              patrolStep: idx % 4,
            }),
            mode: 'dawn_arrive',
            x: anchor.x,
            y: anchor.y,
            emote: 'happy',
            statusText: 'เพิ่งเดินทางมาถึงแคมปัส พร้อมเริ่มงานวันใหม่!',
            phaseEndsAt: Date.now() + dawnMs,
          };
        });
        set({
          dayPhase: 'dawn_arrive',
          vehicles: dawnVehicles,
          npcRoutines: dawnRoutines,
        });

        phaseTimers.push(
          window.setTimeout(() => {
            set((s) => ({
              vehicles: s.vehicles.map((v) => ({ ...v, x: v.targetX, y: v.targetY })),
            }));
          }, 80),
        );
      }, duskMs + nightMs),
    );

    // Phase 4: Back to Day
    phaseTimers.push(
      window.setTimeout(() => {
        get().skipNightTransition(snapshot);
      }, duskMs + nightMs + dawnMs),
    );
  },

  skipNightTransition: (snapshot) => {
    clearPhaseTimers();
    const now = Date.now();
    const dayRoutines: Record<string, NpcLivingState> = {};
    snapshot.city.employees.forEach((emp, idx) => {
      const anchor = getBuildingAnchor(snapshot, emp, idx);
      dayRoutines[emp.employeeId] = {
        employeeId: emp.employeeId,
        mode: 'work',
        x: anchor.x,
        y: anchor.y,
        emote: emp.state === 'working' ? 'code' : null,
        venueId: undefined,
        statusText: 'กำลังปฏิบัติงานวันใหม่ที่อาคารประจำ',
        phaseEndsAt: 0,
        nextBreakAt: now + 8000 + ((idx * 3500) % 8000),
        nextPatrolAt: now + 1500 + ((idx * 800) % 2200),
        patrolStep: idx % 4,
      };
    });

    set({
      dayPhase: 'day',
      transitionTurnNumber: null,
      vehicles: [],
      npcRoutines: dayRoutines,
      selectedVehicleId: null,
    });
  },

  toggleTransitionSpeed: () => {
    set((s) => ({
      transitionSpeed: s.transitionSpeed === '1x' ? 'fast' : '1x',
    }));
  },

  stepSimulation: (snapshot) => {
    const state = get();
    if (state.dayPhase !== 'day') return;

    const now = Date.now();
    const hasDisaster = snapshot.activeEvents.length > 0;
    const roads = snapshot.city.map.tiles.filter((t) => t.terrain === 'road');
    const nextRoutines = { ...state.npcRoutines };
    let activeBreakers = 0;

    for (const r of Object.values(nextRoutines)) {
      if (r.mode === 'break_commute' || r.mode === 'break_at_venue' || r.mode === 'break_return') {
        activeBreakers += 1;
      }
    }

    let dirty = false;

    snapshot.city.employees.forEach((emp, idx) => {
      const cur = nextRoutines[emp.employeeId];
      if (!cur) return;
      const anchor = getBuildingAnchor(snapshot, emp, idx);

      // Immediately cancel any break during disaster or evacuation
      if (hasDisaster || emp.state === 'evacuating') {
        if (cur.mode !== 'work' || cur.venueId) {
          dirty = true;
          nextRoutines[emp.employeeId] = {
            ...cur,
            mode: 'work',
            venueId: undefined,
            x: anchor.x - 0.18,
            y: anchor.y,
            emote: null,
            statusText: 'ยกเลิกพักเบรก — กำลังอพยพด่วน!',
            phaseEndsAt: 0,
            nextBreakAt: now + 15000,
          };
        }
        return;
      }

      if (cur.mode === 'break_commute' && now >= cur.phaseEndsAt) {
        const venue = state.amenities.find((a) => a.id === cur.venueId);
        dirty = true;
        if (venue) {
          const meta = AMENITY_META[venue.type];
          nextRoutines[emp.employeeId] = {
            ...cur,
            mode: 'break_at_venue',
            x: venue.x + 0.5,
            y: venue.y + 0.65,
            emote: meta.breakEmote,
            statusText: meta.breakActivityTh,
            phaseEndsAt: now + 4500 + (idx % 3) * 600,
          };
        } else {
          nextRoutines[emp.employeeId] = {
            ...cur,
            mode: 'work',
            venueId: undefined,
            x: anchor.x,
            y: anchor.y,
            emote: 'code',
            statusText: 'กำลังปฏิบัติงานที่อาคารประจำ',
            phaseEndsAt: 0,
            nextBreakAt: now + 14000,
          };
        }
        return;
      }

      if (cur.mode === 'break_at_venue' && now >= cur.phaseEndsAt) {
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'break_return',
          x: anchor.x,
          y: anchor.y,
          emote: 'happy',
          statusText: 'พักเบรกเสร็จแล้ว กำลังเดินกลับไปทำงานต่อ',
          phaseEndsAt: now + 2200,
        };
        return;
      }

      if (cur.mode === 'break_return' && now >= cur.phaseEndsAt) {
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'work',
          venueId: undefined,
          x: anchor.x,
          y: anchor.y,
          emote: 'code',
          statusText: 'กำลังปฏิบัติงานที่อาคารประจำ',
          phaseEndsAt: 0,
          nextBreakAt: now + 11000 + ((idx * 3700) % 8000),
          nextPatrolAt: now + 2000 + ((idx * 600) % 1800),
        };
        return;
      }

      if (cur.mode === 'work_patrol' && now >= cur.phaseEndsAt) {
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'work',
          emote: emp.state === 'resting' ? 'coffee' : 'code',
          statusText:
            emp.state === 'commuting'
              ? 'กำลังประสานงานระหว่างอาคาร'
              : 'กำลังปฏิบัติงานที่อาคารประจำ',
          phaseEndsAt: 0,
          nextPatrolAt: now + 2100 + ((idx * 700) % 1600),
        };
        return;
      }

      // Start a new micro-break for up to 2 working NPCs if amenities exist
      if (
        cur.mode === 'work' &&
        emp.state === 'working' &&
        state.amenities.length > 0 &&
        activeBreakers < 2 &&
        now >= cur.nextBreakAt
      ) {
        const venue = state.amenities[(idx + Math.floor(now / 1000)) % state.amenities.length];
        const meta = AMENITY_META[venue.type];
        const midRoad =
          roads.length > 0
            ? roads.reduce((best, r) => {
                const dBest = Math.abs(best.x - venue.x) + Math.abs(best.y - venue.y);
                const dCur = Math.abs(r.x - venue.x) + Math.abs(r.y - venue.y);
                return dCur < dBest ? r : best;
              })
            : null;

        activeBreakers += 1;
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'break_commute',
          venueId: venue.id,
          x: midRoad ? midRoad.x + 0.5 : (anchor.x + venue.x + 0.5) / 2,
          y: midRoad ? midRoad.y + 0.5 : (anchor.y + venue.y + 0.5) / 2,
          emote: meta.breakEmote,
          statusText: `กำลังเดินไปพักเบรกที่ ${meta.labelTh}`,
          phaseEndsAt: now + 2000,
        };
        return;
      }

      // Active Work Patrol: walk between stations around assigned building / nearby road
      if (cur.mode === 'work' && now >= (cur.nextPatrolAt ?? 0)) {
        const nextStep = ((cur.patrolStep ?? 0) + 1) % 4;
        const b =
          snapshot.city.buildings.find((item) => item.buildingId === emp.assignedBuildingId) ??
          snapshot.city.buildings.find((item) => item.buildingId === emp.targetBuildingId) ??
          snapshot.city.buildings[0];

        let targetX = anchor.x;
        let targetY = anchor.y;
        let patrolText = 'กำลังเดินตรวจงานรอบอาคาร';

        if (emp.state === 'commuting' && roads.length > 0) {
          const roadNode = roads[(nextStep + idx) % roads.length];
          targetX = roadNode.x + 0.5;
          targetY = roadNode.y + 0.5;
          patrolText = 'กำลังเดินประสานงานบนถนนแคมปัส';
        } else if (b) {
          const cx = b.x + b.footprint.w * 0.5;
          const cy = b.y + b.footprint.h * 0.5;
          const spreadX = b.footprint.w > 1 ? 0.55 : 0.28;
          const waypoints: Array<[number, number, string]> = [
            [cx - spreadX, cy + 0.26, 'กำลังตรวจเช็กอุปกรณ์ฝั่งซ้าย'],
            [cx + spreadX, cy + 0.28, 'กำลังประสานงานฝั่งขวา'],
            [cx, cy + 0.42, 'กำลังเดินหน้าอาคารตรวจงาน'],
            [cx - spreadX * 0.45, cy + 0.14, 'กำลังกลับไปทำงานที่จุดประจำ'],
          ];
          const [wx, wy, label] = waypoints[nextStep];
          targetX = Math.max(0.3, Math.min(snapshot.city.map.width - 0.3, wx));
          targetY = Math.max(0.3, Math.min(snapshot.city.map.height - 0.3, wy));
          patrolText = label;
        }

        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'work_patrol',
          x: targetX,
          y: targetY,
          emote: 'code',
          statusText: patrolText,
          phaseEndsAt: now + 1350,
          patrolStep: nextStep,
        };
      }
    });

    if (dirty) {
      set({ npcRoutines: nextRoutines });
    }
  },
}));
