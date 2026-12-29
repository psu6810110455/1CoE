import { z } from 'zod';
import { Building, BuildingType, positive } from './state.js';

export const CatalogEntry = Building.pick({
  footprint: true,
  outputPerTurn: true,
  upkeepPerTurn: true,
}).extend({ cost: z.object({ money: positive }).strict() });
export type CatalogEntry = z.infer<typeof CatalogEntry>;

// M2 starter balance. Only the server applies costs and production.
export const buildingCatalog = {
  office: {
    cost: { money: 100 },
    footprint: { w: 1, h: 1 },
    outputPerTurn: { money: 10 },
    upkeepPerTurn: 2,
  },
  mine: {
    cost: { money: 150 },
    footprint: { w: 1, h: 1 },
    outputPerTurn: { rawMaterials: 4 },
    upkeepPerTurn: 3,
  },
  power_plant: {
    cost: { money: 200 },
    footprint: { w: 2, h: 1 },
    outputPerTurn: { energyCapacity: 10 },
    upkeepPerTurn: 4,
  },
  research_lab: {
    cost: { money: 250 },
    footprint: { w: 1, h: 1 },
    outputPerTurn: { researchPoints: 3 },
    upkeepPerTurn: 5,
  },
  factory: {
    cost: { money: 300 },
    footprint: { w: 2, h: 1 },
    outputPerTurn: { components: 2 },
    upkeepPerTurn: 6,
  },
  data_center: {
    cost: { money: 350 },
    footprint: { w: 2, h: 1 },
    outputPerTurn: { data: 4 },
    upkeepPerTurn: 7,
  },
} as const satisfies Record<z.infer<typeof BuildingType>, CatalogEntry>;
