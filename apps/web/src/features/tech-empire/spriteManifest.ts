import type { TechEmpireV1 } from '@1coe/shared';

const BASE_PATH = '/assets/tech-empire';

export interface SpriteDescriptor {
  src: string;
  frames: 1 | 4;
  durationMs: number;
}

export type NpcSpriteRole =
  | 'software_engineer'
  | 'hardware_researcher'
  | 'grid_technician'
  | 'systems_analyst'
  | 'factory_technician';

export type TerrainType = TechEmpireV1.City['map']['tiles'][number]['terrain'];

const TERRAIN_VARIANT_COUNTS: Record<Exclude<TerrainType, 'road'>, number> = {
  land: 3,
  industrial: 2,
  coast: 3,
  hazard: 2,
};

const ACTIVE_BUILDING_DURATION_MS: Record<TechEmpireV1.Building['type'], number> = {
  office: 1400,
  research_lab: 1400,
  mine: 1100,
  power_plant: 1000,
  factory: 1000,
  data_center: 1100,
};

const STATE_BUILDING_DURATION_MS: Record<TechEmpireV1.Building['status'], number> = {
  active: 1100,
  construction: 1100,
  damaged: 700,
  repair: 700,
  paused: 0,
};

export function normalizeNpcRole(role: string): NpcSpriteRole {
  const lower = role.toLowerCase();
  if (lower.includes('hardware') || lower.includes('research')) return 'hardware_researcher';
  if (lower.includes('grid') || lower.includes('power') || lower.includes('energy')) {
    return 'grid_technician';
  }
  if (lower.includes('analyst') || lower.includes('system') || lower.includes('data')) {
    return 'systems_analyst';
  }
  if (lower.includes('factory') || lower.includes('tech')) return 'factory_technician';
  return 'software_engineer';
}

export function getTileVariant(x: number, y: number, count: number): number {
  if (count <= 1) return 0;
  return Math.abs((x * 31 + y * 17 + x * y * 7) % count);
}

export function getTileAnimDelayMs(x: number, y: number, durationMs: number): number {
  if (durationMs <= 0) return 0;
  return -Math.abs((x * 293 + y * 577 + x * y * 131) % durationMs);
}

export function getRoadBitmask(
  tileLookup: Map<string, TechEmpireV1.City['map']['tiles'][number]>,
  x: number,
  y: number,
): number {
  let mask = 0;
  if (tileLookup.get(`${x},${y - 1}`)?.terrain === 'road') mask |= 1; // North
  if (tileLookup.get(`${x + 1},${y}`)?.terrain === 'road') mask |= 2; // East
  if (tileLookup.get(`${x},${y + 1}`)?.terrain === 'road') mask |= 4; // South
  if (tileLookup.get(`${x - 1},${y}`)?.terrain === 'road') mask |= 8; // West
  return mask;
}

export function getTerrainSprite(
  terrain: TerrainType,
  x: number,
  y: number,
  tileLookup: Map<string, TechEmpireV1.City['map']['tiles'][number]>,
): SpriteDescriptor {
  if (terrain === 'road') {
    const mask = getRoadBitmask(tileLookup, x, y);
    return { src: `${BASE_PATH}/terrain/road_${mask}.png`, frames: 1, durationMs: 0 };
  }
  const variant = getTileVariant(x, y, TERRAIN_VARIANT_COUNTS[terrain]);
  const src = `${BASE_PATH}/terrain/${terrain}_${variant}.png`;
  if (terrain === 'coast') {
    return { src, frames: 4, durationMs: 1900 };
  }
  if (terrain === 'hazard') {
    return { src, frames: 4, durationMs: 1800 };
  }
  return { src, frames: 1, durationMs: 0 };
}

export function getBuildingSprite(
  type: TechEmpireV1.Building['type'],
  status: TechEmpireV1.Building['status'] = 'active',
): SpriteDescriptor {
  const src = `${BASE_PATH}/buildings/${type}_${status}.png`;
  if (status === 'paused') {
    return { src, frames: 1, durationMs: 0 };
  }
  const durationMs =
    status === 'active' ? ACTIVE_BUILDING_DURATION_MS[type] : STATE_BUILDING_DURATION_MS[status];
  return { src, frames: 4, durationMs };
}

export function getNpcSpriteUrl(role: string, state: TechEmpireV1.Employee['state']): string {
  const normalized = normalizeNpcRole(role);
  return `${BASE_PATH}/npcs/${normalized}_${state}.png`;
}

export function getDisasterSpriteUrl(
  type: TechEmpireV1.Snapshot['activeEvents'][number]['type'],
): string {
  return `${BASE_PATH}/disasters/${type}.png`;
}
