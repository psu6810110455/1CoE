import type { TechEmpireV1 } from '@1coe/shared';

const BASE_PATH = '/assets/tech-empire';

export interface SpriteDescriptor {
  src: string;
  frames: 1 | 2 | 4;
  durationMs: number;
  frameWidth?: number;
  frameHeight?: number;
}

export type AmenityType = 'cafe' | 'restaurant' | 'tech_mart' | 'lounge_park';

export type VehicleType = 'tech_car' | 'campus_shuttle' | 'scooter';

export type VehicleDirection = 'up' | 'down' | 'left' | 'right';

export type PropType =
  | 'streetlight_day'
  | 'streetlight_night'
  | 'tree_campus_0'
  | 'tree_campus_1'
  | 'bench'
  | 'vending_machine'
  | 'bus_stop'
  | 'coastal_boat'
  | 'cloud_shadow';

export type EmoteType = 'coffee' | 'food' | 'code' | 'home' | 'sleep' | 'happy';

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

const AMENITY_DURATION_MS: Record<AmenityType, number> = {
  cafe: 1300,
  restaurant: 1300,
  tech_mart: 1100,
  lounge_park: 1000,
};

export function getAmenitySprite(type: AmenityType): SpriteDescriptor {
  return {
    src: `${BASE_PATH}/amenities/${type}.png`,
    frames: 4,
    durationMs: AMENITY_DURATION_MS[type],
    frameWidth: 64,
    frameHeight: 64,
  };
}

export function getVehicleSprite(
  type: VehicleType,
  direction: VehicleDirection,
): SpriteDescriptor {
  return {
    src: `${BASE_PATH}/vehicles/${type}_${direction}.png`,
    frames: 2,
    durationMs: 320,
    frameWidth: 32,
    frameHeight: 32,
  };
}

const PROP_SPECS: Record<PropType, Omit<SpriteDescriptor, 'src'>> = {
  streetlight_day: { frames: 1, durationMs: 0, frameWidth: 32, frameHeight: 64 },
  streetlight_night: { frames: 1, durationMs: 0, frameWidth: 32, frameHeight: 64 },
  tree_campus_0: { frames: 1, durationMs: 0, frameWidth: 32, frameHeight: 48 },
  tree_campus_1: { frames: 1, durationMs: 0, frameWidth: 32, frameHeight: 48 },
  bench: { frames: 1, durationMs: 0, frameWidth: 32, frameHeight: 32 },
  vending_machine: { frames: 1, durationMs: 0, frameWidth: 32, frameHeight: 32 },
  bus_stop: { frames: 1, durationMs: 0, frameWidth: 64, frameHeight: 48 },
  coastal_boat: { frames: 2, durationMs: 1200, frameWidth: 64, frameHeight: 32 },
  cloud_shadow: { frames: 1, durationMs: 0, frameWidth: 128, frameHeight: 64 },
};

export function getPropSprite(type: PropType): SpriteDescriptor {
  return {
    src: `${BASE_PATH}/props/${type}.png`,
    ...PROP_SPECS[type],
  };
}

export function getEmoteSpriteUrl(type: EmoteType): string {
  return `${BASE_PATH}/emotes/emote_${type}.png`;
}
