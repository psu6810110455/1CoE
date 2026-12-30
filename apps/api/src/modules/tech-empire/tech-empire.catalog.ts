import { TechEmpireV1 } from '@1coe/shared';
import type { MarketState, PlayerCityRecord } from './tech-empire.types.js';

export const DEFAULT_AP_MAX = 3;
export const DEFAULT_MAP_WIDTH = 8;
export const DEFAULT_MAP_HEIGHT = 6;
export const BASE_ENERGY_CAPACITY = 10;
export const BASE_COMPUTE_CAPACITY = 2;
export const STARTING_MONEY = 1000;
export const STARTING_RAW_MATERIALS = 10;
export const STARTING_RESEARCH_POINTS = 5;

export type BuildingTypeName = keyof typeof TechEmpireV1.buildingCatalog;

export interface BuildingRuntimeMeta {
  maxWorkers: number;
  energyUse: number;
  computeCapacityGain: number;
  computeUse: number;
  preferredRole: string;
  requiredTechId?: string;
}

export const BUILDING_RUNTIME_META: Record<BuildingTypeName, BuildingRuntimeMeta> = {
  office: {
    maxWorkers: 3,
    energyUse: 1,
    computeCapacityGain: 0,
    computeUse: 0,
    preferredRole: 'engineer',
  },
  mine: {
    maxWorkers: 2,
    energyUse: 2,
    computeCapacityGain: 0,
    computeUse: 0,
    preferredRole: 'operator',
  },
  power_plant: {
    maxWorkers: 2,
    energyUse: 0,
    computeCapacityGain: 0,
    computeUse: 0,
    preferredRole: 'technician',
  },
  research_lab: {
    maxWorkers: 2,
    energyUse: 2,
    computeCapacityGain: 0,
    computeUse: 1,
    preferredRole: 'researcher',
  },
  factory: {
    maxWorkers: 3,
    energyUse: 3,
    computeCapacityGain: 0,
    computeUse: 0,
    preferredRole: 'operator',
  },
  data_center: {
    maxWorkers: 2,
    energyUse: 4,
    computeCapacityGain: 6,
    computeUse: 0,
    preferredRole: 'engineer',
  },
};

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
  }
  return value;
}

export const STARTER_TECH_CATALOG: TechEmpireV1.Research['catalog'] = deepFreeze([
  {
    techId: 'chip1',
    branch: 'hardware',
    tier: 1,
    name: 'Logic gates',
    prerequisites: [],
    cost: 4,
    effects: ['unlock_factory', 'bonus_components_1'],
  },
  {
    techId: 'chip2',
    branch: 'hardware',
    tier: 2,
    name: 'Microprocessor architecture',
    prerequisites: ['chip1'],
    cost: 8,
    effects: ['bonus_money_10'],
  },
  {
    techId: 'soft1',
    branch: 'software',
    tier: 1,
    name: 'Agile automation',
    prerequisites: [],
    cost: 4,
    effects: ['bonus_money_5'],
  },
  {
    techId: 'soft2',
    branch: 'software',
    tier: 2,
    name: 'AI copilots',
    prerequisites: ['soft1'],
    cost: 8,
    effects: ['bonus_research_2'],
  },
  {
    techId: 'cloud1',
    branch: 'cloud',
    tier: 1,
    name: 'Container clusters',
    prerequisites: [],
    cost: 5,
    effects: ['bonus_data_2'],
  },
  {
    techId: 'cloud2',
    branch: 'cloud',
    tier: 2,
    name: 'Edge AI fabric',
    prerequisites: ['cloud1'],
    cost: 9,
    effects: ['bonus_compute_4'],
  },
  {
    techId: 'res1',
    branch: 'resources',
    tier: 1,
    name: 'Smart grid storage',
    prerequisites: [],
    cost: 4,
    effects: ['bonus_energy_4'],
  },
  {
    techId: 'res2',
    branch: 'resources',
    tier: 2,
    name: 'Automated extraction',
    prerequisites: ['res1'],
    cost: 8,
    effects: ['bonus_raw_3'],
  },
]);

export function createSeededRng(seed: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStarterMap(
  width = DEFAULT_MAP_WIDTH,
  height = DEFAULT_MAP_HEIGHT,
): TechEmpireV1.City['map'] {
  const tiles: TechEmpireV1.City['map']['tiles'] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let terrain: TechEmpireV1.City['map']['tiles'][number]['terrain'] = 'land';
      if (y === height - 1 && x === width - 1) {
        terrain = 'coast';
      } else if (y === Math.floor(height / 2) && x >= 1 && x <= width - 2) {
        terrain = 'road';
      } else if (x === width - 1 && y < height - 1) {
        terrain = 'industrial';
      }
      tiles.push({ x, y, terrain });
    }
  }
  return { width, height, tiles };
}

// Frozen read-only default map shared safely across initial cities to avoid cloning 48 tile objects per player.
export const DEFAULT_STARTER_MAP: TechEmpireV1.City['map'] = deepFreeze(createStarterMap());

export function createInitialCityRecord(params: {
  companyId: string;
  ownerPlayerId: string;
  companyName: string;
  specialization?: TechEmpireV1.Player['specialization'];
}): PlayerCityRecord {
  const officeCatalog = TechEmpireV1.buildingCatalog.office;
  const officeMeta = BUILDING_RUNTIME_META.office;
  const officeId = `${params.ownerPlayerId}_b1`;

  const starterOffice: TechEmpireV1.Building = {
    buildingId: officeId,
    type: 'office',
    x: 0,
    y: 0,
    footprint: { ...officeCatalog.footprint },
    level: 1,
    status: 'active',
    assignedWorkers: 1,
    maxWorkers: officeMeta.maxWorkers,
    outputPerTurn: { ...officeCatalog.outputPerTurn },
    upkeepPerTurn: officeCatalog.upkeepPerTurn,
  };

  const starterEmployees: TechEmpireV1.Employee[] = [
    {
      employeeId: `${params.ownerPlayerId}_e1`,
      name: 'Pat',
      role: 'software_engineer',
      state: 'working',
      assignedBuildingId: officeId,
      skill: 55,
      energy: 85,
      happiness: 80,
      stress: 20,
      salary: 5,
    },
    {
      employeeId: `${params.ownerPlayerId}_e2`,
      name: 'Mint',
      role: 'factory_technician',
      state: 'resting',
      skill: 50,
      energy: 90,
      happiness: 82,
      stress: 15,
      salary: 4,
    },
    {
      employeeId: `${params.ownerPlayerId}_e3`,
      name: 'Beam',
      role: 'hardware_researcher',
      state: 'resting',
      skill: 52,
      energy: 88,
      happiness: 80,
      stress: 18,
      salary: 4,
    },
  ];

  const bonusRaw = params.specialization === 'resources' ? 4 : 0;
  const bonusResearch = params.specialization === 'software' ? 2 : 0;
  const bonusData = params.specialization === 'cloud' ? 2 : 0;
  const bonusComponents = params.specialization === 'hardware' ? 1 : 0;

  const city: TechEmpireV1.City = {
    company: {
      companyId: params.companyId,
      ownerPlayerId: params.ownerPlayerId,
      name: params.companyName,
      stage: 'startup',
      resources: {
        money: STARTING_MONEY,
        rawMaterials: STARTING_RAW_MATERIALS + bonusRaw,
        energyCapacity: BASE_ENERGY_CAPACITY,
        energyUsed: officeMeta.energyUse,
        workforceTotal: starterEmployees.length,
        workforceIdle: starterEmployees.filter((e) => !e.assignedBuildingId).length,
        researchPoints: STARTING_RESEARCH_POINTS + bonusResearch,
        components: bonusComponents,
        data: bonusData,
        computeCapacity: BASE_COMPUTE_CAPACITY,
        computeUsed: 0,
        influence: 0,
      },
      netIncomeLastTurn: 0,
    },
    map: DEFAULT_STARTER_MAP,
    buildings: [starterOffice],
    employees: starterEmployees,
    research: {
      unlockedTechIds: [],
      catalog: STARTER_TECH_CATALOG,
    },
  };

  return {
    city,
    history: [],
  };
}

export function createInitialMarket(): MarketState {
  return {
    prices: [
      { resource: 'rawMaterials', price: 3, delta: 0 },
      { resource: 'components', price: 12, delta: 0 },
      { resource: 'data', price: 8, delta: 0 },
    ],
    openOrders: [],
    npcQuotes: [
      {
        quoteId: 'npc_raw_sell_1',
        resource: 'rawMaterials',
        quantity: 20,
        side: 'sell',
        unitPrice: 3,
      },
      {
        quoteId: 'npc_raw_buy_1',
        resource: 'rawMaterials',
        quantity: 20,
        side: 'buy',
        unitPrice: 2,
      },
      {
        quoteId: 'npc_comp_sell_1',
        resource: 'components',
        quantity: 10,
        side: 'sell',
        unitPrice: 12,
      },
      {
        quoteId: 'npc_data_sell_1',
        resource: 'data',
        quantity: 15,
        side: 'sell',
        unitPrice: 8,
      },
    ],
  };
}
