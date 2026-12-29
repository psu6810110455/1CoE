import { z } from 'zod';

export const id = z.string().trim().min(1).max(80);
export const count = z.number().int().nonnegative().safe();
export const positive = count.min(1);
export const time = z.string().datetime({ offset: true });
const percent = z.number().min(0).max(100);
const amount = z.number().finite();
export const Mode = z.enum(['singleplayer', 'classroom', 'quick_match']);
export const Branch = z.enum(['hardware', 'software', 'cloud', 'resources']);
export const RoomCode = z.string().regex(/^[A-Z0-9]{6}$/);
export const RoomConfig = z
  .object({
    mode: Mode,
    maxPlayers: positive.max(40),
    turnDurationSec: positive,
    maxTurns: positive,
  })
  .strict();
export const Room = RoomConfig.extend({
  roomId: id,
  roomCode: RoomCode,
  status: z.enum(['waiting', 'playing', 'finished']),
  hostPlayerId: id,
  createdAt: time,
});
export const Identity = z
  .object({ displayName: id, companyName: id, specialization: Branch.optional() })
  .strict();
export const Player = Identity.extend({
  playerId: id,
  isHost: z.boolean(),
  isReady: z.boolean(),
  connectionStatus: z.enum(['online', 'reconnecting', 'offline']),
});
const RoomView = z
  .object({
    schemaVersion: z.literal(1),
    lastSequence: count,
    room: Room,
    players: z.array(Player).min(1),
    self: z.object({ playerId: id }).strict(),
  })
  .strict();
export const Turn = z
  .object({
    turnId: id,
    turnNumber: positive,
    maxTurns: positive,
    phase: z.enum(['planning', 'resolving', 'event', 'finished']),
    endsAt: time.nullable(),
    serverTime: time,
    actionPointsRemaining: count,
    actionPointsMax: count,
  })
  .strict();
export const ResourceBalances = z
  .object({
    money: amount,
    rawMaterials: count,
    energyCapacity: count,
    energyUsed: count,
    workforceTotal: count,
    workforceIdle: count,
    researchPoints: count,
    components: count,
    data: count,
    computeCapacity: count,
    computeUsed: count,
    influence: count,
  })
  .strict();
export const Company = z
  .object({
    companyId: id,
    ownerPlayerId: id,
    name: id,
    stage: z.enum([
      'startup',
      'small_business',
      'tech_corporation',
      'global_enterprise',
      'superpower',
    ]),
    resources: ResourceBalances,
    netIncomeLastTurn: amount,
  })
  .strict();
export const Position = z.object({ x: count, y: count }).strict();
export const BuildingType = z.enum([
  'office',
  'mine',
  'power_plant',
  'research_lab',
  'factory',
  'data_center',
]);
export const Building = Position.extend({
  buildingId: id,
  type: BuildingType,
  footprint: z.object({ w: positive, h: positive }).strict(),
  level: positive,
  status: z.enum(['construction', 'active', 'paused', 'damaged', 'repair']),
  assignedWorkers: count,
  maxWorkers: count,
  outputPerTurn: ResourceBalances.partial(),
  upkeepPerTurn: amount.nonnegative(),
  repairCost: amount.nonnegative().optional(),
});
export const Employee = z
  .object({
    employeeId: id,
    name: id,
    role: id,
    state: z.enum(['commuting', 'working', 'resting', 'evacuating']),
    assignedBuildingId: id.optional(),
    targetBuildingId: id.optional(),
    skill: percent,
    energy: percent,
    happiness: percent,
    stress: percent,
    salary: amount.nonnegative(),
  })
  .strict();
export const Research = z
  .object({
    unlockedTechIds: z.array(id),
    activeResearch: z
      .object({ techId: id, progress: percent, cost: count, turnsRemaining: count })
      .strict()
      .optional(),
    catalog: z.array(
      z
        .object({
          techId: id,
          branch: Branch,
          tier: positive,
          name: id,
          prerequisites: z.array(id),
          cost: count,
          effects: z.array(id),
        })
        .strict(),
    ),
  })
  .strict();
export const City = z
  .object({
    company: Company,
    map: z
      .object({
        width: positive,
        height: positive,
        tiles: z.array(
          Position.extend({
            terrain: z.enum(['land', 'road', 'coast', 'industrial', 'hazard']),
            ownerPlayerId: id.optional(),
          }),
        ),
      })
      .strict(),
    buildings: z.array(Building),
    employees: z.array(Employee),
    research: Research,
  })
  .strict();
export const Disaster = z
  .object({
    eventId: id,
    type: z.enum(['tsunami', 'volcano', 'alien']),
    severity: positive.max(5),
    title: id,
    description: z.string(),
    affectedTiles: z.array(Position).optional(),
    affectedBuildingIds: z.array(id).optional(),
    remainingTurns: count,
    readinessScore: percent,
  })
  .strict();
export const Commodity = z.enum(['rawMaterials', 'components', 'data']);
export const Trade = z
  .object({
    resource: Commodity,
    quantity: positive,
    unitPrice: positive,
    side: z.enum(['buy', 'sell']),
  })
  .strict();
export const Market = z
  .object({
    prices: z.array(z.object({ resource: Commodity, price: positive, delta: amount }).strict()),
    openOrders: z.array(Trade.extend({ orderId: id, playerId: id })),
    npcQuotes: z.array(Trade.extend({ quoteId: id })),
  })
  .strict();
const history = z
  .object({
    turnNumber: positive,
    totalScore: percent,
    cash: amount,
    valuation: amount,
    researchPoints: count,
  })
  .strict();
export const Score = history.omit({ turnNumber: true, researchPoints: true }).extend({
  rank: positive,
  playerId: id,
  displayName: id,
  companyName: id,
  breakdown: z
    .object({
      technology: percent,
      economy: percent,
      industry: percent,
      innovation: percent,
      resilience: percent,
    })
    .strict(),
  techCount: count,
  rankDelta: z.number().int(),
});
export const Lobby = RoomView.refine((s) => s.room.status === 'waiting', 'Expected waiting room');
export const Snapshot = RoomView.extend({
  turn: Turn,
  city: City,
  activeEvents: z.array(Disaster),
  market: Market,
  leaderboard: z.array(Score),
  awards: z.array(
    z.object({ awardId: id, title: id, winnerPlayerId: id, metricValue: amount }).strict(),
  ),
  history: z.array(history),
})
  .refine(
    (s) =>
      s.self.playerId === s.city.company.ownerPlayerId &&
      s.players.some((p) => p.playerId === s.self.playerId),
    'Expected own city',
  )
  .refine(
    (s) =>
      s.turn.maxTurns === s.room.maxTurns &&
      s.turn.turnNumber <= s.room.maxTurns &&
      s.turn.actionPointsRemaining <= s.turn.actionPointsMax,
    'Invalid turn counters',
  )
  .refine(
    (s) =>
      s.room.status !== 'waiting' &&
      (s.room.status === 'finished') === (s.turn.phase === 'finished'),
    'Invalid room phase',
  );
export type Snapshot = z.infer<typeof Snapshot>;
export type Lobby = z.infer<typeof Lobby>;
export type City = z.infer<typeof City>;
export type Room = z.infer<typeof Room>;
export type Player = z.infer<typeof Player>;
export type Company = z.infer<typeof Company>;
export type ResourceBalances = z.infer<typeof ResourceBalances>;
export type Building = z.infer<typeof Building>;
export type Employee = z.infer<typeof Employee>;
export type Research = z.infer<typeof Research>;
export type Trade = z.infer<typeof Trade>;
export type Score = z.infer<typeof Score>;
