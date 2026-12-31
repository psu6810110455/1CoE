import type { TechEmpireV1 } from '@1coe/shared';
import { create } from 'zustand';
import { playPixelSfx } from './pixelAudio';
import type {
  AmenityType,
  DefenseType,
  EmoteType,
  NpcActionState,
  PropType,
  TerrainEdgeKind,
  TerrainEdgeSide,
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

export interface DefenseStructure {
  id: string;
  type: DefenseType;
  x: number;
  y: number;
}

export interface DefenseMeta {
  type: DefenseType;
  labelTh: string;
  labelEn: string;
  counters: TechEmpireV1.Snapshot['activeEvents'][number]['type'];
  countersLabelTh: string;
  costMoney: number;
  readinessBonus: number;
  allowedTerrains: Array<TechEmpireV1.City['map']['tiles'][number]['terrain']>;
  accent: string;
  description: string;
}

export const DEFENSE_META: Record<DefenseType, DefenseMeta> = {
  tsunami_wall: {
    type: 'tsunami_wall',
    labelTh: 'กำแพงกันสึนามิ',
    labelEn: 'Tsunami Seawall',
    counters: 'tsunami',
    countersLabelTh: 'ป้องกันสึนามิ / คลื่นซัดฝั่ง',
    costMoney: 180,
    readinessBonus: 25,
    allowedTerrains: ['land', 'coast', 'hazard'],
    accent: '#0284C7',
    description: 'กำแพงคอนกรีตเสริมเหล็กและประตูกั้นคลื่น ลดความรุนแรงและสกัดสึนามิริมชายฝั่ง (+25% Readiness)',
  },
  volcano_shield: {
    type: 'volcano_shield',
    labelTh: 'โดมกรองเถ้าภูเขาไฟ',
    labelEn: 'Volcano Ash Dome',
    counters: 'volcano',
    countersLabelTh: 'ป้องกันเถ้าภูเขาไฟ / ความร้อน',
    costMoney: 220,
    readinessBonus: 25,
    allowedTerrains: ['land', 'industrial'],
    accent: '#EA580C',
    description: 'โดมกรองอากาศและระบายความร้อน ป้องกันเถ้าถ่านและสะเก็ดไฟภูเขาไฟ (+25% Readiness)',
  },
  alien_jammer: {
    type: 'alien_jammer',
    labelTh: 'เสา EMP กันเอเลี่ยน',
    labelEn: 'EMP Alien Jammer',
    counters: 'alien',
    countersLabelTh: 'ป้องกันลำแสงเอเลี่ยน',
    costMoney: 250,
    readinessBonus: 25,
    allowedTerrains: ['land', 'industrial'],
    accent: '#10B981',
    description: 'เสาปล่อยคลื่น EMP รบกวนลำแสง Tractor Beam ของเอเลี่ยน ปกป้องอาคารและพนักงาน (+25% Readiness)',
  },
};

export interface AmenityMeta {
  type: AmenityType;
  labelTh: string;
  labelEn: string;
  accent: string;
  description: string;
  menuItems: string[];
  breakEmote: EmoteType;
  breakAction: NpcActionState;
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
    breakAction: 'drinking',
    breakActivityTh: 'กำลังจิบชาเย็นที่ CoE คาเฟ่',
  },
  restaurant: {
    type: 'restaurant',
    labelTh: 'โรงอาหาร CoE',
    labelEn: 'Campus Canteen',
    accent: '#EA580C',
    description: 'โซนอาหารจานด่วนสะอาดตา พักเติมพลังช่วงกลางวัน',
    menuItems: ['ข้าวผัดกะเพราไก่ไข่ดาว', 'ราเมงซุปกระดูก', 'น้ำผลไม้ปั่น'],
    breakEmote: 'food',
    breakAction: 'eating',
    breakActivityTh: 'กำลังนั่งทานอาหารที่ โรงอาหาร CoE',
  },
  tech_mart: {
    type: 'tech_mart',
    labelTh: 'ร้าน Tech Mart 24h',
    labelEn: 'Tech Mart 24h',
    accent: '#0284C7',
    description: 'ร้านสะดวกซื้อและอุปกรณ์แกดเจ็ต เปิดไฟนีออนตลอด 24 ชม.',
    menuItems: ['เครื่องดื่มชูกำลัง', 'ขนมขบเคี้ยว', 'สายชาร์จ USB-C & Keycap'],
    breakEmote: 'coffee',
    breakAction: 'carrying',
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
    breakAction: 'sitting',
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
  path: Array<{ x: number; y: number }>;
  moveDurationMs: number;
  emote: EmoteType | null;
  actionState: NpcActionState;
  ridingScooter?: VehicleDirection | null;
  boarded?: boolean;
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
  braking?: boolean;
  headlights?: boolean;
  bouncing?: boolean;
  easing?: 'ease-out' | 'ease-in' | 'linear';
}

export interface ParkedScooter {
  id: string;
  employeeId: string;
  ownerName: string;
  venueLabel: string;
  x: number;
  y: number;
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
  windWave?: boolean;
}

export interface TerrainEdgeOverlay {
  id: string;
  x: number;
  y: number;
  kind: TerrainEdgeKind;
  side: TerrainEdgeSide;
}

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  campus_shuttle: 'CoE Campus Shuttle',
  tech_car: 'CoE EV Tech Car',
  scooter: 'Campus E-Scooter',
};

function tileHash(x: number, y: number, salt = 0): number {
  const n =
    Math.imul(x + 17, 374761393) +
    Math.imul(y + 31, 668265263) +
    Math.imul(salt + 1, 1442695041);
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

export function checkDefensePlacement(
  snapshot: TechEmpireV1.Snapshot,
  amenities: AmenityVenue[],
  defenses: DefenseStructure[],
  type: DefenseType,
  x: number,
  y: number,
): { valid: boolean; reason?: string } {
  const meta = DEFENSE_META[type];
  if (x < 0 || y < 0 || x >= snapshot.city.map.width || y >= snapshot.city.map.height) {
    return { valid: false, reason: 'เกินขอบเขตแผนที่' };
  }
  const sessionMode = useTechEmpireStore.getState().sessionMode;
  if (sessionMode === 'sandbox' && snapshot.city.company.resources.money < meta.costMoney) {
    return { valid: false, reason: `เงินไม่พอ (ต้องใช้ ${meta.costMoney}G)` };
  }
  const tile = snapshot.city.map.tiles.find((t) => t.x === x && t.y === y);
  if (!tile || !meta.allowedTerrains.includes(tile.terrain)) {
    return {
      valid: false,
      reason:
        type === 'tsunami_wall'
          ? 'วางได้บนพื้นที่ land, coast หรือ hazard'
          : 'วางได้บนพื้นที่ land หรือ industrial',
    };
  }
  const occupied = getOccupiedBuildingTiles(snapshot);
  if (occupied.has(`${x},${y}`)) {
    return { valid: false, reason: 'มีอาคารหลักตั้งอยู่แล้ว' };
  }
  if (amenities.some((a) => a.x === x && a.y === y)) {
    return { valid: false, reason: 'มีร้านค้าหรือสวนตั้งอยู่แล้ว' };
  }
  if (defenses.some((d) => d.x === x && d.y === y)) {
    return { valid: false, reason: 'มีอุปกรณ์ป้องกันตั้งอยู่แล้ว' };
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

/** Auto-compute stone walkway bitmasks linking building/amenity doors to adjacent roads. */
export function computeWalkwayOverlays(
  snapshot: TechEmpireV1.Snapshot,
  amenities: AmenityVenue[],
): Map<string, number> {
  const tileLookup = new Map(snapshot.city.map.tiles.map((t) => [`${t.x},${t.y}`, t]));
  const masks = new Map<string, number>();

  const anchors: Array<{ x: number; y: number }> = [
    ...snapshot.city.buildings.map((b) => ({ x: b.x, y: b.y + b.footprint.h - 1 })),
    ...amenities.map((a) => ({ x: a.x, y: a.y })),
  ];

  for (const a of anchors) {
    const tile = tileLookup.get(`${a.x},${a.y}`);
    if (!tile || tile.terrain !== 'land') continue;

    let mask = 0;
    if (tileLookup.get(`${a.x},${a.y - 1}`)?.terrain === 'road') mask |= 1;
    if (tileLookup.get(`${a.x + 1},${a.y}`)?.terrain === 'road') mask |= 2;
    if (tileLookup.get(`${a.x},${a.y + 1}`)?.terrain === 'road') mask |= 4;
    if (tileLookup.get(`${a.x - 1},${a.y}`)?.terrain === 'road') mask |= 8;
    if (mask > 0) {
      masks.set(`${a.x},${a.y}`, mask);
    }
  }
  return masks;
}

/** Compute soft pixel edge transitions where meadow grass meets concrete/road and seawalls meet water. */
export function computeTerrainEdges(snapshot: TechEmpireV1.Snapshot): TerrainEdgeOverlay[] {
  const tileLookup = new Map(snapshot.city.map.tiles.map((t) => [`${t.x},${t.y}`, t]));
  const edges: TerrainEdgeOverlay[] = [];

  for (const tile of snapshot.city.map.tiles) {
    const { x, y, terrain } = tile;
    if (terrain === 'industrial' || terrain === 'road') {
      const checks: Array<[number, number, TerrainEdgeSide]> = [
        [x, y - 1, 'n'],
        [x + 1, y, 'e'],
        [x, y + 1, 's'],
        [x - 1, y, 'w'],
      ];
      for (const [nx, ny, side] of checks) {
        if (tileLookup.get(`${nx},${ny}`)?.terrain === 'land') {
          edges.push({
            id: `edge-gc-${x}-${y}-${side}`,
            x,
            y,
            kind: 'grass_to_concrete',
            side,
          });
        }
      }
    } else if (terrain === 'coast') {
      if (tileLookup.get(`${x - 1},${y}`)?.terrain !== 'coast') {
        edges.push({
          id: `edge-sw-${x}-${y}-w`,
          x,
          y,
          kind: 'seawall_shadow',
          side: 'w',
        });
      }
    }
  }
  return edges;
}

/** Deterministic Natural Clusters, Swaying Trees/Palms, Spaced Boats, Sidewalk Lights & Campus Gate. */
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
  let gatePlaced = false;
  const boatCoords: Array<{ x: number; y: number }> = [];

  for (const tile of snapshot.city.map.tiles) {
    const key = `${tile.x},${tile.y}`;
    const h = tileHash(tile.x, tile.y, 13);

    if (tile.terrain === 'road') {
      // Campus gate on a road tile touching the left/top/bottom map border
      if (
        !gatePlaced &&
        (tile.x === 0 || tile.y === 0 || tile.y === snapshot.city.map.height - 1)
      ) {
        gatePlaced = true;
        props.push({
          id: `prop-gate-${tile.x}-${tile.y}`,
          type: 'campus_gate',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.5,
          offsetYRatio: 0.14,
          scale: 0.56,
          zBoost: 24,
        });
      }
      // Streetlights tucked neatly on top-left sidewalk corner (never covers building names)
      if ((tile.x + tile.y) % 2 === 0) {
        props.push({
          id: `prop-light-${tile.x}-${tile.y}`,
          type: isNight ? 'streetlight_night' : 'streetlight_day',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.1,
          offsetYRatio: 0.1,
          scale: 0.54,
          zBoost: 22,
        });
      }
      // 1-2 bus stops neatly on top-right sidewalk corner
      if (busStopCount < 2 && (tile.x + tile.y) % 3 === 1 && tile.x > 0) {
        busStopCount += 1;
        props.push({
          id: `prop-busstop-${tile.x}-${tile.y}`,
          type: 'bus_stop',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.84,
          offsetYRatio: 0.1,
          scale: 0.44,
          zBoost: 16,
        });
      }
      continue;
    }

    if (tile.terrain === 'coast' && !occupied.has(key)) {
      // Southern coastal palm swaying on the shoreline edge
      if (tile.y % 2 === 0) {
        props.push({
          id: `prop-palm-${tile.x}-${tile.y}`,
          type: 'palm_sway',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.14,
          offsetYRatio: 0.32,
          scale: 0.62,
          zBoost: 16,
          windWave: true,
        });
      }
      // Space coastal boats at least 2 tiles apart so they never repeat side-by-side
      const farEnough = boatCoords.every(
        (b) => Math.abs(b.x - tile.x) + Math.abs(b.y - tile.y) >= 2,
      );
      if (boatCoords.length < 2 && farEnough && h % 2 === 0) {
        boatCoords.push({ x: tile.x, y: tile.y });
        props.push({
          id: `prop-boat-${tile.x}-${tile.y}`,
          type: 'coastal_boat',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.64,
          offsetYRatio: 0.52 + (boatCoords.length % 2) * 0.12,
          scale: 0.62,
          zBoost: 12,
        });
      }
      continue;
    }

    if (tile.terrain === 'land' && !occupied.has(key)) {
      const roll = h % 10;
      if (roll <= 2) {
        // Lush natural cluster: swaying tree + bush + swaying grass + stone/flowers
        props.push({
          id: `prop-tree-${tile.x}-${tile.y}`,
          type: h % 2 === 0 ? 'tree_campus_sway_0' : 'tree_campus_sway_1',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.32,
          offsetYRatio: 0.34,
          scale: 0.68,
          zBoost: 15,
          windWave: true,
        });
        props.push({
          id: `prop-bush-${tile.x}-${tile.y}`,
          type: h % 3 === 0 ? 'bush_cluster_1' : 'bush_cluster_0',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.68,
          offsetYRatio: 0.68,
          scale: 0.46,
          zBoost: 14,
          windWave: true,
        });
        props.push({
          id: `prop-grass-${tile.x}-${tile.y}`,
          type: h % 2 === 0 ? 'grass_sway_0' : 'grass_sway_1',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.22,
          offsetYRatio: 0.78,
          scale: 0.4,
          zBoost: 12,
          windWave: true,
        });
      } else if (roll === 3 || roll === 4) {
        // Meadow wildflower & stone micro-garden
        props.push({
          id: `prop-flower-${tile.x}-${tile.y}`,
          type: 'flower_patch',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.36,
          offsetYRatio: 0.56,
          scale: 0.46,
          zBoost: 12,
          windWave: true,
        });
        props.push({
          id: `prop-stone-${tile.x}-${tile.y}`,
          type: 'garden_stone',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.72,
          offsetYRatio: 0.36,
          scale: 0.4,
          zBoost: 12,
        });
      } else if (roll === 5) {
        props.push({
          id: `prop-bench-${tile.x}-${tile.y}`,
          type: 'bench',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.48,
          offsetYRatio: 0.58,
          scale: 0.45,
          zBoost: 14,
        });
        props.push({
          id: `prop-planter-${tile.x}-${tile.y}`,
          type: 'campus_planter',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.78,
          offsetYRatio: 0.32,
          scale: 0.42,
          zBoost: 13,
        });
      } else if (roll === 6) {
        props.push({
          id: `prop-vending-${tile.x}-${tile.y}`,
          type: 'vending_machine',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.74,
          offsetYRatio: 0.28,
          scale: 0.44,
          zBoost: 14,
        });
      } else {
        // Gentle lone swaying meadow grass tuft so empty tiles still breathe with the wind
        props.push({
          id: `prop-grass-${tile.x}-${tile.y}`,
          type: h % 2 === 0 ? 'grass_sway_0' : 'grass_sway_1',
          x: tile.x,
          y: tile.y,
          offsetXRatio: 0.45 + ((h % 3) - 1) * 0.16,
          offsetYRatio: 0.55,
          scale: 0.38,
          zBoost: 11,
          windWave: true,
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

function computeDirection(sx: number, sy: number, tx: number, ty: number): VehicleDirection {
  const dx = tx - sx;
  const dy = ty - sy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

/** Build smooth orthogonal (L-shaped or road-corridor) waypoints so NPCs walk smoothly without warping. */
function buildSmoothPath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  roads: Array<{ x: number; y: number }>,
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  const dist = Math.hypot(toX - fromX, toY - fromY);
  if (dist < 0.08) return [{ x: toX, y: toY }];

  // If moving across multiple tiles and a road exists, route via the road row/col cleanly
  if (dist > 1.2 && roads.length > 0) {
    const midY = roads[0].y + 0.5;
    if (Math.abs(fromY - midY) > 0.25 && Math.abs(toX - fromX) > 0.5) {
      pts.push({ x: fromX, y: midY });
      pts.push({ x: toX, y: midY });
      pts.push({ x: toX, y: toY });
      return pts;
    }
  }

  // Otherwise clean 2-step L-turn if moving both X and Y
  if (Math.abs(toX - fromX) > 0.2 && Math.abs(toY - fromY) > 0.2) {
    pts.push({ x: toX, y: fromY });
  }
  pts.push({ x: toX, y: toY });
  return pts;
}

function stepDurationMs(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  ridingScooter: boolean,
): number {
  const dist = Math.hypot(toX - fromX, toY - fromY);
  const tilesPerSec = ridingScooter ? 2.5 : 1.35;
  return Math.max(380, Math.min(2400, Math.round((dist / tilesPerSec) * 1000)));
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
    const pickupRoad = roads[(i * 2) % roads.length];
    const exitRoad = roads[roads.length - 1];

    const sx = phase === 'dusk_commute' ? Math.max(0.25, pickupRoad.x - 0.5) : 0.2;
    const sy = pickupRoad.y + 0.5;
    const stopX = pickupRoad.x + 0.5;
    const stopY = pickupRoad.y + 0.5;
    const exitX = Math.min(snapshot.city.map.width - 0.2, exitRoad.x + 0.85);
    const exitY = exitRoad.y + 0.5;

    const vType = types[i % types.length];
    vehicles.push({
      id: `veh-${phase}-${i}-${Date.now()}`,
      type: vType,
      labelTh: VEHICLE_LABELS[vType],
      statusTh:
        phase === 'dusk_commute'
          ? 'กำลังจอดรับพนักงานขึ้นรถกลับบ้าน'
          : 'กำลังรับส่งพนักงานเข้าแคมปัสวันใหม่',
      direction: computeDirection(sx, sy, phase === 'dusk_commute' ? exitX : stopX, stopY),
      x: sx,
      y: sy,
      targetX: phase === 'dusk_commute' ? exitX : stopX,
      targetY: phase === 'dusk_commute' ? exitY : stopY,
      braking: phase === 'dusk_commute',
      headlights: phase === 'dusk_commute',
      bouncing: false,
      easing: 'ease-out',
    });
  }

  return vehicles;
}

interface CampusLivingStore {
  mapSignature: string | null;
  amenities: AmenityVenue[];
  defenses: DefenseStructure[];
  amenityBuildTool: AmenityType | null;
  defenseBuildTool: DefenseType | null;
  selectedAmenityId: string | null;
  selectedDefenseId: string | null;
  selectedVehicleId: string | null;
  selectedScooterId: string | null;
  dayPhase: DayCyclePhase;
  transitionTurnNumber: number | null;
  transitionSpeed: TransitionSpeed;
  ambientEffectsEnabled: boolean;
  showBuildingLabels: boolean;
  vehicles: CampusVehicle[];
  parkedScooters: ParkedScooter[];
  npcRoutines: Record<string, NpcLivingState>;
  moraleBoostUntil: number;

  syncSnapshot: (snapshot: TechEmpireV1.Snapshot) => void;
  setAmenityBuildTool: (type: AmenityType | null) => void;
  setDefenseBuildTool: (type: DefenseType | null) => void;
  selectAmenity: (amenityId: string | null) => void;
  selectDefense: (defenseId: string | null) => void;
  selectVehicle: (vehicleId: string | null) => void;
  selectScooter: (scooterId: string | null) => void;
  placeAmenity: (snapshot: TechEmpireV1.Snapshot, x: number, y: number) => void;
  placeDefense: (snapshot: TechEmpireV1.Snapshot, x: number, y: number) => void;
  removeAmenity: (amenityId: string) => void;
  removeDefense: (defenseId: string) => void;
  treatTeamAtAmenity: (amenityId: string, snapshot: TechEmpireV1.Snapshot) => void;
  triggerDayNightTransition: (completedTurnNumber: number, snapshot: TechEmpireV1.Snapshot) => void;
  skipNightTransition: (snapshot: TechEmpireV1.Snapshot) => void;
  toggleTransitionSpeed: () => void;
  toggleAmbientEffects: () => void;
  toggleBuildingLabels: () => void;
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
  defenses: [],
  amenityBuildTool: null,
  defenseBuildTool: null,
  selectedAmenityId: null,
  selectedDefenseId: null,
  selectedVehicleId: null,
  selectedScooterId: null,
  dayPhase: 'day',
  transitionTurnNumber: null,
  transitionSpeed: '1x',
  ambientEffectsEnabled: true,
  showBuildingLabels: false,
  vehicles: [],
  parkedScooters: [],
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
          path: [],
          moveDurationMs: 600,
          emote: emp.state === 'working' ? 'code' : emp.state === 'resting' ? 'coffee' : null,
          actionState: emp.state,
          ridingScooter: null,
          boarded: false,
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
    set({
      amenityBuildTool: type,
      defenseBuildTool: type !== null ? null : get().defenseBuildTool,
      selectedVehicleId: null,
      selectedScooterId: null,
    });
  },

  setDefenseBuildTool: (type) => {
    if (type !== null) {
      useTechEmpireStore.getState().setBuildTool(null);
    }
    set({
      defenseBuildTool: type,
      amenityBuildTool: type !== null ? null : get().amenityBuildTool,
      selectedVehicleId: null,
      selectedScooterId: null,
    });
  },

  selectAmenity: (amenityId) => {
    if (amenityId !== null) {
      useTechEmpireStore.setState({ selectedBuildingId: null, selectedEmployeeId: null });
    }
    set({
      selectedAmenityId: amenityId,
      selectedDefenseId: amenityId !== null ? null : get().selectedDefenseId,
      selectedVehicleId: null,
      selectedScooterId: null,
    });
  },

  selectDefense: (defenseId) => {
    if (defenseId !== null) {
      useTechEmpireStore.setState({ selectedBuildingId: null, selectedEmployeeId: null });
    }
    set({
      selectedDefenseId: defenseId,
      selectedAmenityId: defenseId !== null ? null : get().selectedAmenityId,
      selectedVehicleId: null,
      selectedScooterId: null,
    });
  },

  selectVehicle: (vehicleId) => {
    set({ selectedVehicleId: vehicleId, selectedScooterId: null });
  },

  selectScooter: (scooterId) => {
    set({ selectedScooterId: scooterId, selectedVehicleId: null });
  },

  placeAmenity: (snapshot, x, y) => {
    const { amenityBuildTool, amenities } = get();
    if (!amenityBuildTool) return;

    const check = checkAmenityPlacement(snapshot, amenities, x, y);
    const sfx = useTechEmpireStore.getState().sfxEnabled;
    if (!check.valid) {
      playPixelSfx('error', sfx);
      useTechEmpireStore
        .getState()
        .pushToast('วางร้านค้าไม่ได้', check.reason ?? 'พื้นที่ไม่ว่าง', 'error');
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

  placeDefense: (snapshot, x, y) => {
    const { defenseBuildTool, amenities, defenses } = get();
    if (!defenseBuildTool) return;

    const check = checkDefensePlacement(snapshot, amenities, defenses, defenseBuildTool, x, y);
    const sfx = useTechEmpireStore.getState().sfxEnabled;
    if (!check.valid) {
      playPixelSfx('error', sfx);
      useTechEmpireStore
        .getState()
        .pushToast('ติดตั้งอุปกรณ์ไม่ได้', check.reason ?? 'พื้นที่ไม่เหมาะสม', 'error');
      return;
    }

    const meta = DEFENSE_META[defenseBuildTool];
    const created: DefenseStructure = {
      id: `defense-${defenseBuildTool}-${x}-${y}-${Date.now()}`,
      type: defenseBuildTool,
      x,
      y,
    };

    const mitigated = useTechEmpireStore
      .getState()
      .applyDefenseMitigationLocal(meta.costMoney, meta.counters, meta.readinessBonus);

    playPixelSfx(mitigated ? 'endTurn' : 'build', sfx);
    useTechEmpireStore
      .getState()
      .pushFloatingText(x, y, mitigated ? 'สกัดภัยพิบัติสำเร็จ!' : `-${meta.costMoney}G · +${meta.readinessBonus}% READY`, mitigated ? 'emerald' : 'cyan');
    useTechEmpireStore.getState().pushToast(
      mitigated ? 'สกัดภัยพิบัติสำเร็จ!' : `ติดตั้ง ${meta.labelTh} แล้ว`,
      mitigated
        ? `${meta.labelTh} ยกระดับความพร้อมครบ 100% และหยุดเหตุการณ์ภัยพิบัติได้ทันที`
        : `${meta.countersLabelTh} (+${meta.readinessBonus}% Readiness)`,
      'success',
    );

    set({
      defenses: [...defenses, created],
      defenseBuildTool: null,
      selectedDefenseId: created.id,
      selectedAmenityId: null,
    });
  },

  removeDefense: (defenseId) => {
    const { defenses, selectedDefenseId } = get();
    const target = defenses.find((d) => d.id === defenseId);
    if (!target) return;

    playPixelSfx('click', useTechEmpireStore.getState().sfxEnabled);
    useTechEmpireStore
      .getState()
      .pushToast('รื้อถอนอุปกรณ์ป้องกัน', `ถอด ${DEFENSE_META[target.type].labelTh} ออกจากพื้นที่แล้ว`, 'info');

    set({
      defenses: defenses.filter((d) => d.id !== defenseId),
      selectedDefenseId: selectedDefenseId === defenseId ? null : selectedDefenseId,
    });
  },

  treatTeamAtAmenity: (amenityId, snapshot) => {
    const { amenities, npcRoutines } = get();
    const venue = amenities.find((a) => a.id === amenityId);
    if (!venue) return;

    const meta = AMENITY_META[venue.type];
    const now = Date.now();
    const nextRoutines = { ...npcRoutines };

    const roads = snapshot.city.map.tiles.filter((t) => t.terrain === 'road');
    let invitedCount = 0;
    snapshot.city.employees.forEach((emp, idx) => {
      if (emp.state === 'evacuating') return;
      const cur = nextRoutines[emp.employeeId];
      if (!cur) return;

      if (invitedCount < 3) {
        invitedCount += 1;
        const targetX = venue.x + 0.32 + (idx % 3) * 0.2;
        const targetY = venue.y + 0.68;
        const dist = Math.hypot(cur.x - targetX, cur.y - targetY);
        const useScooter = dist > 2;
        const fullPath = buildSmoothPath(cur.x, cur.y, targetX, targetY, roads);
        const firstStep = fullPath[0];
        const dur = stepDurationMs(cur.x, cur.y, firstStep.x, firstStep.y, useScooter);
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'break_commute',
          venueId: venue.id,
          x: firstStep.x,
          y: firstStep.y,
          path: fullPath.slice(1),
          moveDurationMs: dur,
          emote: 'happy',
          actionState: 'commuting',
          ridingScooter: useScooter
            ? computeDirection(cur.x, cur.y, firstStep.x, firstStep.y)
            : null,
          statusText: useScooter
            ? `กำลังขี่ E-Scooter ไปฉลองเบรกที่ ${meta.labelTh}!`
            : `กำลังเดินไปฉลองเบรกที่ ${meta.labelTh}!`,
          phaseEndsAt: now + dur,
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
      moraleBoostUntil: now + 5400,
    });
  },

  triggerDayNightTransition: (completedTurnNumber, snapshot) => {
    clearPhaseTimers();
    const { transitionSpeed, npcRoutines } = get();
    const reduced = prefersReducedMotion();
    const scale = reduced ? 0.25 : transitionSpeed === 'fast' ? 0.42 : 1;

    const boardStartMs = Math.round(550 * scale);
    const departStartMs = Math.round(1150 * scale);
    const duskMs = Math.round(2100 * scale);
    const nightMs = Math.round(1800 * scale);
    const dawnDropMs = Math.round(500 * scale);
    const dawnMs = Math.round(1350 * scale);

    const roads = snapshot.city.map.tiles.filter((t) => t.terrain === 'road');
    const duskRoutines: Record<string, NpcLivingState> = {};

    snapshot.city.employees.forEach((emp, idx) => {
      const road = roads.length > 0 ? roads[(idx * 2) % roads.length] : null;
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
        path: [],
        moveDurationMs: Math.round(520 * scale),
        emote: 'home',
        actionState: 'commuting',
        ridingScooter: null,
        boarded: false,
        venueId: undefined,
        statusText: 'กำลังเดินไปขึ้นรถ CoE Shuttle กลับบ้าน',
        phaseEndsAt: Date.now() + duskMs,
      };
    });

    const duskVehicles = spawnCommuteVehicles(snapshot, 'dusk_commute');

    set({
      dayPhase: 'dusk_commute',
      transitionTurnNumber: completedTurnNumber,
      vehicles: duskVehicles,
      parkedScooters: [],
      npcRoutines: duskRoutines,
      selectedVehicleId: null,
      selectedScooterId: null,
    });

    // Stage 1b: Staggered boarding (~180ms per NPC) + vehicle suspension dip
    snapshot.city.employees.forEach((emp, idx) => {
      phaseTimers.push(
        window.setTimeout(() => {
          set((s) => {
            const r = s.npcRoutines[emp.employeeId];
            if (!r) return s;
            return {
              npcRoutines: {
                ...s.npcRoutines,
                [emp.employeeId]: {
                  ...r,
                  boarded: true,
                  statusText: 'ขึ้นรถรับส่ง CoE เรียบร้อยแล้ว',
                },
              },
              vehicles: s.vehicles.map((v, vIdx) =>
                vIdx === idx % Math.max(1, s.vehicles.length) ? { ...v, bouncing: true } : v,
              ),
            };
          });
        }, boardStartMs + Math.round(idx * 160 * scale)),
      );
    });

    // Stage 1c: Release brakes, turn on headlights, accelerate out (ease-in)
    phaseTimers.push(
      window.setTimeout(() => {
        set((s) => ({
          vehicles: s.vehicles.map((v) => ({
            ...v,
            braking: false,
            bouncing: false,
            headlights: true,
            easing: 'ease-in',
            x: v.targetX,
            y: v.targetY,
            statusTh: 'กำลังขับออกจากแคมปัสส่งพนักงานกลับบ้าน',
          })),
        }));
      }, departStartMs),
    );

    // Stage 2: Night rest
    phaseTimers.push(
      window.setTimeout(() => {
        const cur = get();
        const nightRoutines: Record<string, NpcLivingState> = {};
        for (const [id, r] of Object.entries(cur.npcRoutines)) {
          nightRoutines[id] = {
            ...r,
            mode: 'night_rest',
            emote: 'sleep',
            actionState: 'resting',
            boarded: false,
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

    // Stage 3: Dawn arrive — vehicles pull in & brake, then drop off NPCs
    phaseTimers.push(
      window.setTimeout(() => {
        const dawnVehicles = spawnCommuteVehicles(snapshot, 'dawn_arrive');
        set({
          dayPhase: 'dawn_arrive',
          vehicles: dawnVehicles.map((v) => ({ ...v, headlights: true, braking: false })),
        });

        phaseTimers.push(
          window.setTimeout(() => {
            set((s) => ({
              vehicles: s.vehicles.map((v) => ({
                ...v,
                x: v.targetX,
                y: v.targetY,
                braking: true,
                bouncing: true,
                easing: 'ease-out',
              })),
            }));
          }, 80),
        );

        phaseTimers.push(
          window.setTimeout(() => {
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
                path: [],
                moveDurationMs: Math.round(800 * scale),
                emote: 'happy',
                actionState: 'commuting',
                boarded: false,
                statusText: 'ลงจากรถรับส่ง กำลังเดินเข้าทำงานวันใหม่!',
                phaseEndsAt: Date.now() + dawnMs,
              };
            });
            set({ npcRoutines: dawnRoutines });
          }, dawnDropMs),
        );
      }, duskMs + nightMs),
    );

    // Stage 4: Back to Day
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
        path: [],
        moveDurationMs: 650,
        emote: emp.state === 'working' ? 'code' : null,
        actionState: emp.state,
        ridingScooter: null,
        boarded: false,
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
      parkedScooters: [],
      npcRoutines: dayRoutines,
      selectedVehicleId: null,
      selectedScooterId: null,
    });
  },

  toggleTransitionSpeed: () => {
    set((s) => ({
      transitionSpeed: s.transitionSpeed === '1x' ? 'fast' : '1x',
    }));
  },

  toggleAmbientEffects: () => {
    set((s) => ({ ambientEffectsEnabled: !s.ambientEffectsEnabled }));
  },

  toggleBuildingLabels: () => {
    set((s) => ({ showBuildingLabels: !s.showBuildingLabels }));
  },

  stepSimulation: (snapshot) => {
    const state = get();
    if (state.dayPhase !== 'day') return;

    const now = Date.now();
    const hasDisaster = snapshot.activeEvents.length > 0;
    const roads = snapshot.city.map.tiles.filter((t) => t.terrain === 'road');
    const nextRoutines = { ...state.npcRoutines };
    let nextScooters = state.parkedScooters;
    let activeBreakers = 0;

    for (const r of Object.values(nextRoutines)) {
      if (r.mode === 'break_commute' || r.mode === 'break_at_venue' || r.mode === 'break_return') {
        activeBreakers += 1;
      }
    }

    let dirty = false;

    if (hasDisaster && nextScooters.length > 0) {
      nextScooters = [];
      dirty = true;
    }

    snapshot.city.employees.forEach((emp, idx) => {
      const cur = nextRoutines[emp.employeeId];
      if (!cur) return;
      const anchor = getBuildingAnchor(snapshot, emp, idx);

      // Immediately cancel break & remove parked scooter on disaster or evacuation
      if (hasDisaster || emp.state === 'evacuating') {
        if (cur.mode !== 'work' || cur.venueId || cur.ridingScooter) {
          dirty = true;
          nextRoutines[emp.employeeId] = {
            ...cur,
            mode: 'work',
            venueId: undefined,
            x: anchor.x - 0.18,
            y: anchor.y,
            emote: null,
            actionState: 'evacuating',
            ridingScooter: null,
            boarded: false,
            statusText: 'ยกเลิกพักเบรก — กำลังอพยพด่วน!',
            phaseEndsAt: 0,
            nextBreakAt: now + 15000,
          };
        }
        return;
      }

      // Advance along multi-step smooth path if waypoints remain
      if (cur.path && cur.path.length > 0 && now >= cur.phaseEndsAt) {
        const nextWp = cur.path[0];
        const useScooter = Boolean(cur.ridingScooter);
        const dur = stepDurationMs(cur.x, cur.y, nextWp.x, nextWp.y, useScooter);
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          x: nextWp.x,
          y: nextWp.y,
          path: cur.path.slice(1),
          moveDurationMs: dur,
          ridingScooter: useScooter
            ? computeDirection(cur.x, cur.y, nextWp.x, nextWp.y)
            : null,
          phaseEndsAt: now + dur,
        };
        return;
      }

      if (cur.mode === 'break_commute' && now >= cur.phaseEndsAt) {
        const venue = state.amenities.find((a) => a.id === cur.venueId);
        dirty = true;
        if (venue) {
          const meta = AMENITY_META[venue.type];
          if (cur.ridingScooter && !nextScooters.some((s) => s.employeeId === emp.employeeId)) {
            nextScooters = [
              ...nextScooters,
              {
                id: `scooter-${emp.employeeId}`,
                employeeId: emp.employeeId,
                ownerName: emp.name,
                venueLabel: meta.labelTh,
                x: venue.x + 0.18,
                y: venue.y + 0.78,
              },
            ];
          }
          nextRoutines[emp.employeeId] = {
            ...cur,
            mode: 'break_at_venue',
            path: [],
            moveDurationMs: 450,
            emote: meta.breakEmote,
            actionState: meta.breakAction,
            ridingScooter: null,
            statusText: meta.breakActivityTh,
            phaseEndsAt: now + 4800 + (idx % 3) * 600,
          };
        } else {
          nextRoutines[emp.employeeId] = {
            ...cur,
            mode: 'work',
            venueId: undefined,
            x: anchor.x,
            y: anchor.y,
            path: [],
            moveDurationMs: 700,
            emote: 'code',
            actionState: 'working',
            ridingScooter: null,
            statusText: 'กำลังปฏิบัติงานที่อาคารประจำ',
            phaseEndsAt: 0,
            nextBreakAt: now + 14000,
          };
        }
        return;
      }

      if (cur.mode === 'break_at_venue' && now >= cur.phaseEndsAt) {
        const venue = state.amenities.find((a) => a.id === cur.venueId);
        const hadScooter = nextScooters.some((s) => s.employeeId === emp.employeeId);
        if (hadScooter) {
          nextScooters = nextScooters.filter((s) => s.employeeId !== emp.employeeId);
        }
        const returnAction: NpcActionState =
          venue?.type === 'tech_mart' ? 'carrying' : 'commuting';
        const fullPath = buildSmoothPath(cur.x, cur.y, anchor.x, anchor.y, roads);
        const firstStep = fullPath[0];
        const dur = stepDurationMs(cur.x, cur.y, firstStep.x, firstStep.y, hadScooter);
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'break_return',
          x: firstStep.x,
          y: firstStep.y,
          path: fullPath.slice(1),
          moveDurationMs: dur,
          emote: 'happy',
          actionState: returnAction,
          ridingScooter: hadScooter
            ? computeDirection(cur.x, cur.y, firstStep.x, firstStep.y)
            : null,
          statusText:
            venue?.type === 'tech_mart'
              ? 'ถือถุงขนมจาก Tech Mart กลับไปทำงานต่อ'
              : hadScooter
                ? 'กำลังขี่สกู๊ตเตอร์กลับไปทำงานต่อ'
                : 'พักเบรกเสร็จแล้ว กำลังเดินกลับไปทำงานต่อ',
          phaseEndsAt: now + dur,
        };
        return;
      }

      if (cur.mode === 'break_return' && now >= cur.phaseEndsAt) {
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'work',
          venueId: undefined,
          path: [],
          moveDurationMs: 500,
          emote: 'code',
          actionState: 'working',
          ridingScooter: null,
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
          path: [],
          emote: emp.state === 'resting' ? 'coffee' : 'code',
          actionState: emp.state === 'resting' ? 'drinking' : 'working',
          ridingScooter: null,
          statusText:
            emp.state === 'commuting'
              ? 'กำลังประสานงานระหว่างอาคาร'
              : 'กำลังปฏิบัติงานที่อาคารประจำ',
          phaseEndsAt: 0,
          nextPatrolAt: now + 2100 + ((idx * 700) % 1600),
        };
        return;
      }

      // Start a new micro-break (smooth orthogonal path: walk if <= 2 tiles, ride scooter if > 2 tiles!)
      if (
        cur.mode === 'work' &&
        emp.state === 'working' &&
        state.amenities.length > 0 &&
        activeBreakers < 2 &&
        now >= cur.nextBreakAt
      ) {
        const venue = state.amenities[(idx + Math.floor(now / 1000)) % state.amenities.length];
        const meta = AMENITY_META[venue.type];
        const targetX = venue.x + 0.52;
        const targetY = venue.y + 0.66;
        const dist = Math.hypot(cur.x - targetX, cur.y - targetY);
        const useScooter = dist > 2;
        const fullPath = buildSmoothPath(cur.x, cur.y, targetX, targetY, roads);
        const firstStep = fullPath[0];
        const dur = stepDurationMs(cur.x, cur.y, firstStep.x, firstStep.y, useScooter);

        activeBreakers += 1;
        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'break_commute',
          venueId: venue.id,
          x: firstStep.x,
          y: firstStep.y,
          path: fullPath.slice(1),
          moveDurationMs: dur,
          emote: meta.breakEmote,
          actionState: 'commuting',
          ridingScooter: useScooter
            ? computeDirection(cur.x, cur.y, firstStep.x, firstStep.y)
            : null,
          statusText: useScooter
            ? `กำลังขี่ E-Scooter ไปพักเบรกที่ ${meta.labelTh}`
            : `กำลังเดินไปพักเบรกที่ ${meta.labelTh}`,
          phaseEndsAt: now + dur,
        };
        return;
      }

      // Active Work Patrol around building / road at constant natural walking speed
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

        const fullPath = buildSmoothPath(cur.x, cur.y, targetX, targetY, roads);
        const firstStep = fullPath[0];
        const dur = stepDurationMs(cur.x, cur.y, firstStep.x, firstStep.y, false);

        dirty = true;
        nextRoutines[emp.employeeId] = {
          ...cur,
          mode: 'work_patrol',
          x: firstStep.x,
          y: firstStep.y,
          path: fullPath.slice(1),
          moveDurationMs: dur,
          emote: 'code',
          actionState: 'commuting',
          ridingScooter: null,
          statusText: patrolText,
          phaseEndsAt: now + dur,
          patrolStep: nextStep,
        };
      }
    });

    if (dirty) {
      set({ npcRoutines: nextRoutines, parkedScooters: nextScooters });
    }
  },
}));
