import { randomUUID } from 'node:crypto';
import { TechEmpireV1 } from '@1coe/shared';
import {
  BASE_COMPUTE_CAPACITY,
  BASE_ENERGY_CAPACITY,
  BUILDING_RUNTIME_META,
  DEFAULT_AP_MAX,
  createInitialCityRecord,
  createInitialMarket,
  createSeededRng,
  type BuildingTypeName,
} from './tech-empire.catalog.js';
import { TechEmpireError } from './tech-empire.errors.js';
import type {
  AwardRecord,
  MarketState,
  MarketTradeRecord,
  RoomAggregate,
  RoomPlayerRecord,
} from './tech-empire.types.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function toCount(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

export function generateRoomCode(rng?: () => number): string {
  const next = rng ?? Math.random;
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(next() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx] ?? 'A';
  }
  return code;
}

export function toPublicPlayer(player: RoomPlayerRecord): TechEmpireV1.Player {
  const result: TechEmpireV1.Player = {
    playerId: player.playerId,
    displayName: player.displayName,
    companyName: player.companyName,
    isHost: player.isHost,
    isReady: player.isReady,
    connectionStatus: player.connectionStatus,
  };
  if (player.specialization) {
    result.specialization = player.specialization;
  }
  return result;
}

function cloneCity(city: TechEmpireV1.City): TechEmpireV1.City {
  return {
    company: {
      ...city.company,
      resources: { ...city.company.resources },
    },
    // Static frozen map & tech catalog are immutable; clone only if an unfrozen custom instance is passed.
    map: Object.isFrozen(city.map)
      ? city.map
      : {
          width: city.map.width,
          height: city.map.height,
          tiles: city.map.tiles.map((t) => ({ ...t })),
        },
    buildings: city.buildings.map((b) => ({
      ...b,
      footprint: { w: b.footprint.w, h: b.footprint.h },
      outputPerTurn: { ...b.outputPerTurn },
    })),
    employees: city.employees.map((e) => ({ ...e })),
    research: {
      unlockedTechIds: [...city.research.unlockedTechIds],
      ...(city.research.activeResearch
        ? { activeResearch: { ...city.research.activeResearch } }
        : {}),
      catalog: Object.isFrozen(city.research.catalog)
        ? city.research.catalog
        : city.research.catalog.map((t) => ({
            ...t,
            prerequisites: [...t.prerequisites],
            effects: [...t.effects],
          })),
    },
  };
}

function cloneMarket(market: MarketState): MarketState {
  return {
    prices: market.prices.map((p) => ({ ...p })),
    openOrders: market.openOrders.map((o) => ({ ...o })),
    npcQuotes: market.npcQuotes.map((q) => ({ ...q })),
  };
}

function cloneLeaderboard(leaderboard: TechEmpireV1.Score[]): TechEmpireV1.Score[] {
  return leaderboard.map((s) => ({
    ...s,
    breakdown: { ...s.breakdown },
  }));
}

function cloneActiveEvents(
  events: TechEmpireV1.Snapshot['activeEvents'],
): TechEmpireV1.Snapshot['activeEvents'] {
  return events.map((ev) => ({
    ...ev,
    ...(ev.affectedTiles ? { affectedTiles: ev.affectedTiles.map((p) => ({ ...p })) } : {}),
    ...(ev.affectedBuildingIds ? { affectedBuildingIds: [...ev.affectedBuildingIds] } : {}),
  }));
}

export function cloneAggregate(aggregate: RoomAggregate): RoomAggregate {
  const citiesByPlayerId: RoomAggregate['citiesByPlayerId'] = {};
  for (const [playerId, record] of Object.entries(aggregate.citiesByPlayerId)) {
    citiesByPlayerId[playerId] = {
      city: cloneCity(record.city),
      history: record.history.map((h) => ({ ...h })),
    };
  }

  return {
    room: { ...aggregate.room },
    seed: aggregate.seed,
    currentTurnId: aggregate.currentTurnId,
    currentTurnNumber: aggregate.currentTurnNumber,
    turnPhase: aggregate.turnPhase,
    turnEndsAt: aggregate.turnEndsAt,
    players: aggregate.players.map((p) => ({ ...p })),
    citiesByPlayerId,
    market: cloneMarket(aggregate.market),
    activeEvents: cloneActiveEvents(aggregate.activeEvents),
    leaderboard: cloneLeaderboard(aggregate.leaderboard),
    awards: aggregate.awards.map((a) => ({ ...a })),
    nextOrderSeq: aggregate.nextOrderSeq,
    nextBuildingSeq: aggregate.nextBuildingSeq,
    nextEventSeq: aggregate.nextEventSeq,
    updatedAt: aggregate.updatedAt,
  };
}

function recalculateCapacities(city: TechEmpireV1.City): void {
  let energyCapacity = BASE_ENERGY_CAPACITY;
  let energyUsed = 0;
  let computeCapacity = BASE_COMPUTE_CAPACITY;
  let computeUsed = 0;

  if (city.research.unlockedTechIds.includes('res1')) {
    energyCapacity += 4;
  }
  if (city.research.unlockedTechIds.includes('cloud2')) {
    computeCapacity += 4;
  }

  for (const building of city.buildings) {
    if (building.status !== 'active') continue;
    const meta = BUILDING_RUNTIME_META[building.type];
    energyCapacity += building.outputPerTurn.energyCapacity ?? 0;
    energyUsed += meta.energyUse;
    computeCapacity += meta.computeCapacityGain;
    computeUsed += meta.computeUse;
  }

  const idleWorkers = city.employees.filter((e) => !e.assignedBuildingId).length;
  city.company.resources.energyCapacity = toCount(energyCapacity);
  city.company.resources.energyUsed = toCount(energyUsed);
  city.company.resources.computeCapacity = toCount(computeCapacity);
  city.company.resources.computeUsed = toCount(computeUsed);
  city.company.resources.workforceTotal = city.employees.length;
  city.company.resources.workforceIdle = idleWorkers;
}

function computeValuation(city: TechEmpireV1.City): number {
  const res = city.company.resources;
  let buildingAssetValue = 0;
  for (const b of city.buildings) {
    const baseCost = TechEmpireV1.buildingCatalog[b.type].cost.money;
    buildingAssetValue += baseCost * b.level;
  }
  const inventoryValue = res.rawMaterials * 3 + res.components * 12 + res.data * 8;
  return round2(
    res.money + buildingAssetValue + inventoryValue + city.research.unlockedTechIds.length * 150,
  );
}

function deriveCompanyStage(valuation: number, techCount: number): TechEmpireV1.Company['stage'] {
  if (valuation >= 5000 && techCount >= 5) return 'superpower';
  if (valuation >= 3000 && techCount >= 3) return 'global_enterprise';
  if (valuation >= 2000 && techCount >= 2) return 'tech_corporation';
  if (valuation >= 1300 || techCount >= 1) return 'small_business';
  return 'startup';
}

export function recalculateLeaderboard(aggregate: RoomAggregate): void {
  const previousRanks = new Map<string, number>();
  for (const existing of aggregate.leaderboard) {
    previousRanks.set(existing.playerId, existing.rank);
  }

  const scored = aggregate.players.map((player) => {
    const cityRecord = aggregate.citiesByPlayerId[player.playerId];
    if (!cityRecord) {
      return {
        playerId: player.playerId,
        displayName: player.displayName,
        companyName: player.companyName,
        totalScore: 0,
        breakdown: {
          technology: 0,
          economy: 0,
          industry: 0,
          innovation: 0,
          resilience: 0,
        },
        cash: 0,
        valuation: 0,
        techCount: 0,
      };
    }

    const city = cityRecord.city;
    const res = city.company.resources;
    const valuation = computeValuation(city);
    const techCount = city.research.unlockedTechIds.length;
    const catalogTotal = Math.max(1, city.research.catalog.length);
    const activeBuildings = city.buildings.filter((b) => b.status === 'active').length;

    const technology = round2(clamp((techCount / catalogTotal) * 100, 0, 100));
    const economy = round2(clamp(((valuation - 800) / 3000) * 100, 0, 100));
    const industry = round2(clamp((activeBuildings / 8) * 100, 0, 100));
    const innovation = round2(clamp(((res.researchPoints + techCount * 6) / 40) * 100, 0, 100));
    const energyMargin =
      res.energyCapacity > 0
        ? clamp(((res.energyCapacity - res.energyUsed) / res.energyCapacity) * 100, 0, 100)
        : 0;
    const avgHappiness =
      city.employees.length > 0
        ? city.employees.reduce((sum, e) => sum + e.happiness, 0) / city.employees.length
        : 50;
    const resilience = round2(clamp(energyMargin * 0.5 + avgHappiness * 0.5, 0, 100));

    const totalScore = round2(
      clamp(
        technology * 0.35 + economy * 0.25 + industry * 0.15 + innovation * 0.15 + resilience * 0.1,
        0,
        100,
      ),
    );

    return {
      playerId: player.playerId,
      displayName: player.displayName,
      companyName: player.companyName,
      totalScore,
      breakdown: {
        technology,
        economy,
        industry,
        innovation,
        resilience,
      },
      cash: round2(res.money),
      valuation,
      techCount,
    };
  });

  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.valuation !== a.valuation) return b.valuation - a.valuation;
    return a.playerId.localeCompare(b.playerId);
  });

  aggregate.leaderboard = scored.map((entry, index) => {
    const rank = index + 1;
    const prev = previousRanks.get(entry.playerId) ?? rank;
    const playerRecord = aggregate.players.find((p) => p.playerId === entry.playerId);
    if (playerRecord) {
      playerRecord.previousRank = rank;
    }
    return {
      rank,
      playerId: entry.playerId,
      displayName: entry.displayName,
      companyName: entry.companyName,
      totalScore: entry.totalScore,
      breakdown: entry.breakdown,
      cash: entry.cash,
      valuation: entry.valuation,
      techCount: entry.techCount,
      rankDelta: prev - rank,
    };
  });
}

function buildFinalAwards(aggregate: RoomAggregate): AwardRecord[] {
  if (aggregate.leaderboard.length === 0) return [];
  const overall = aggregate.leaderboard[0]!;
  const techWinner = [...aggregate.leaderboard].sort(
    (a, b) => b.breakdown.technology - a.breakdown.technology || a.rank - b.rank,
  )[0]!;
  const econWinner = [...aggregate.leaderboard].sort(
    (a, b) => b.valuation - a.valuation || a.rank - b.rank,
  )[0]!;

  return [
    {
      awardId: 'overall_leader',
      title: 'World Tech Leader',
      winnerPlayerId: overall.playerId,
      metricValue: overall.totalScore,
    },
    {
      awardId: 'tech_leader',
      title: 'Technology Leader',
      winnerPlayerId: techWinner.playerId,
      metricValue: techWinner.breakdown.technology,
    },
    {
      awardId: 'economy_leader',
      title: 'Economic Leader',
      winnerPlayerId: econWinner.playerId,
      metricValue: econWinner.valuation,
    },
  ];
}

export interface BroadcastProjection {
  room: TechEmpireV1.Room;
  players: TechEmpireV1.Player[];
  playerById: Map<string, RoomPlayerRecord>;
  activeEvents: TechEmpireV1.Snapshot['activeEvents'];
  market: MarketState;
  leaderboard: TechEmpireV1.Score[];
  awards: AwardRecord[];
}

export function createBroadcastProjection(aggregate: RoomAggregate): BroadcastProjection {
  const playerById = new Map<string, RoomPlayerRecord>();
  const players: TechEmpireV1.Player[] = new Array(aggregate.players.length);
  for (let i = 0; i < aggregate.players.length; i += 1) {
    const p = aggregate.players[i]!;
    playerById.set(p.playerId, p);
    players[i] = toPublicPlayer(p);
  }
  return {
    room: { ...aggregate.room },
    players,
    playerById,
    activeEvents: cloneActiveEvents(aggregate.activeEvents),
    market: cloneMarket(aggregate.market),
    leaderboard: cloneLeaderboard(aggregate.leaderboard),
    awards: aggregate.awards.map((a) => ({ ...a })),
  };
}

function assertStateInvariants(state: TechEmpireV1.State): void {
  if (state.schemaVersion !== 1) {
    throw new TechEmpireError('VERSION_MISMATCH', 'State schemaVersion must be 1');
  }
  if (!Number.isSafeInteger(state.lastSequence) || state.lastSequence < 0) {
    throw new TechEmpireError('INVALID_ACTION', 'Invalid lastSequence counter');
  }
  if (!state.players.some((p) => p.playerId === state.self.playerId)) {
    throw new TechEmpireError('UNAUTHORIZED', 'Self player missing from room player list');
  }
  if (!('city' in state)) {
    if (state.room.status !== 'waiting') {
      throw new TechEmpireError('INVALID_ACTION', 'Expected waiting room for Lobby state');
    }
    return;
  }
  if (state.self.playerId !== state.city.company.ownerPlayerId) {
    throw new TechEmpireError('UNAUTHORIZED', 'Cross-player city projection rejected');
  }
  if (
    state.turn.maxTurns !== state.room.maxTurns ||
    state.turn.turnNumber < 1 ||
    state.turn.turnNumber > state.room.maxTurns ||
    state.turn.actionPointsRemaining < 0 ||
    state.turn.actionPointsRemaining > state.turn.actionPointsMax
  ) {
    throw new TechEmpireError('INVALID_ACTION', 'Invalid turn counters');
  }
  if (
    state.room.status === 'waiting' ||
    (state.room.status === 'finished') !== (state.turn.phase === 'finished')
  ) {
    throw new TechEmpireError('INVALID_ACTION', 'Invalid room/turn phase combination');
  }
}

export function buildStateForPlayer(
  aggregate: RoomAggregate,
  playerId: string,
  nowIso: string,
  projection?: BroadcastProjection,
): TechEmpireV1.State {
  const player = projection
    ? projection.playerById.get(playerId)
    : aggregate.players.find((p) => p.playerId === playerId);
  if (!player) {
    throw new TechEmpireError('UNAUTHORIZED', 'Player does not belong to this room');
  }

  const room = projection ? projection.room : { ...aggregate.room };
  const players = projection ? projection.players : aggregate.players.map(toPublicPlayer);

  if (aggregate.room.status === 'waiting') {
    const lobby: TechEmpireV1.Lobby = {
      schemaVersion: 1,
      lastSequence: player.lastSequence,
      room,
      players,
      self: { playerId: player.playerId },
    };
    assertStateInvariants(lobby);
    return lobby;
  }

  const cityRecord = aggregate.citiesByPlayerId[player.playerId];
  if (!cityRecord) {
    throw new TechEmpireError('INVALID_ACTION', 'Player city state not initialized');
  }

  const snapshot: TechEmpireV1.Snapshot = {
    schemaVersion: 1,
    lastSequence: player.lastSequence,
    room,
    players,
    self: { playerId: player.playerId },
    turn: {
      turnId: aggregate.currentTurnId,
      turnNumber: Math.max(1, aggregate.currentTurnNumber),
      maxTurns: aggregate.room.maxTurns,
      phase: aggregate.turnPhase,
      endsAt: aggregate.turnEndsAt,
      serverTime: nowIso,
      actionPointsRemaining: player.actionPointsRemaining,
      actionPointsMax: player.actionPointsMax,
    },
    city: cloneCity(cityRecord.city),
    activeEvents: projection ? projection.activeEvents : cloneActiveEvents(aggregate.activeEvents),
    market: projection ? projection.market : cloneMarket(aggregate.market),
    leaderboard: projection ? projection.leaderboard : cloneLeaderboard(aggregate.leaderboard),
    awards: projection ? projection.awards : aggregate.awards.map((a) => ({ ...a })),
    history: cityRecord.history.map((h) => ({ ...h })),
  };

  assertStateInvariants(snapshot);
  return snapshot;
}

export function createInitialRoomAggregate(params: {
  roomId: string;
  roomCode: string;
  hostPlayerId: string;
  userId: string | null;
  sessionTokenHash: string;
  sessionExpiresAt: string;
  input: TechEmpireV1.CreateRoom;
  nowIso: string;
  seed?: string;
}): RoomAggregate {
  const seed = params.seed ?? `${params.roomCode}-${params.roomId}`;
  const hostPlayer: RoomPlayerRecord = {
    playerId: params.hostPlayerId,
    roomId: params.roomId,
    userId: params.userId,
    sessionTokenHash: params.sessionTokenHash,
    sessionExpiresAt: params.sessionExpiresAt,
    displayName: params.input.profile.displayName,
    companyName: params.input.profile.companyName,
    specialization: params.input.profile.specialization,
    isHost: true,
    isReady: params.input.mode === 'singleplayer',
    endedTurnNumber: 0,
    connectionStatus: 'online',
    lastSequence: 1,
    actionPointsRemaining: 0,
    actionPointsMax: DEFAULT_AP_MAX,
    previousRank: 1,
    joinedAt: params.nowIso,
    lastSeenAt: params.nowIso,
  };

  return {
    room: {
      roomId: params.roomId,
      roomCode: params.roomCode,
      mode: params.input.mode,
      maxPlayers: params.input.maxPlayers,
      turnDurationSec: params.input.turnDurationSec,
      maxTurns: params.input.maxTurns,
      status: 'waiting',
      hostPlayerId: params.hostPlayerId,
      createdAt: params.nowIso,
    },
    seed,
    currentTurnId: 'lobby',
    currentTurnNumber: 0,
    turnPhase: 'planning',
    turnEndsAt: null,
    players: [hostPlayer],
    citiesByPlayerId: {},
    market: createInitialMarket(),
    activeEvents: [],
    leaderboard: [],
    awards: [],
    nextOrderSeq: 1,
    nextBuildingSeq: 2,
    nextEventSeq: 1,
    updatedAt: params.nowIso,
  };
}

export function addPlayerToRoom(params: {
  aggregate: RoomAggregate;
  playerId: string;
  userId: string | null;
  sessionTokenHash: string;
  sessionExpiresAt: string;
  input: TechEmpireV1.JoinRoom;
  nowIso: string;
}): RoomPlayerRecord {
  const { aggregate } = params;
  if (aggregate.room.status !== 'waiting') {
    throw new TechEmpireError('ROOM_ALREADY_STARTED', 'This room has already started.');
  }
  if (aggregate.players.length >= aggregate.room.maxPlayers) {
    throw new TechEmpireError('ROOM_FULL', 'This room has reached maximum capacity.');
  }

  const newPlayer: RoomPlayerRecord = {
    playerId: params.playerId,
    roomId: aggregate.room.roomId,
    userId: params.userId,
    sessionTokenHash: params.sessionTokenHash,
    sessionExpiresAt: params.sessionExpiresAt,
    displayName: params.input.profile.displayName,
    companyName: params.input.profile.companyName,
    specialization: params.input.profile.specialization,
    isHost: false,
    isReady: false,
    endedTurnNumber: 0,
    connectionStatus: 'online',
    lastSequence: 0,
    actionPointsRemaining: 0,
    actionPointsMax: DEFAULT_AP_MAX,
    previousRank: aggregate.players.length + 1,
    joinedAt: params.nowIso,
    lastSeenAt: params.nowIso,
  };

  aggregate.players.push(newPlayer);
  aggregate.updatedAt = params.nowIso;
  return newPlayer;
}

function assertPlayingTurn(
  aggregate: RoomAggregate,
  player: RoomPlayerRecord,
  turnId: string,
  nowIso: string,
  actionId: string,
  requireAp = true,
): void {
  if (aggregate.room.status !== 'playing' || aggregate.turnPhase !== 'planning') {
    throw new TechEmpireError('TURN_EXPIRED', 'Turn is not open for actions', actionId);
  }
  if (turnId !== aggregate.currentTurnId) {
    throw new TechEmpireError('TURN_EXPIRED', 'Action targets an expired or wrong turn', actionId);
  }
  if (aggregate.turnEndsAt && Date.parse(nowIso) > Date.parse(aggregate.turnEndsAt)) {
    throw new TechEmpireError('TURN_EXPIRED', 'Current turn deadline has passed', actionId);
  }
  if (player.endedTurnNumber === aggregate.currentTurnNumber) {
    throw new TechEmpireError('TURN_EXPIRED', 'Player has already ended this turn', actionId);
  }
  if (requireAp && player.actionPointsRemaining < 1) {
    throw new TechEmpireError('INSUFFICIENT_AP', 'Not enough action points remaining', actionId);
  }
}

export interface ActionExecutionEffect {
  recipientPlayerIds: string[];
  eventType: TechEmpireV1.Event['type'];
  turnResolved: boolean;
  trades: MarketTradeRecord[];
}

export function applyAction(
  aggregate: RoomAggregate,
  playerId: string,
  action: TechEmpireV1.Action,
  nowIso: string,
): ActionExecutionEffect {
  const player = aggregate.players.find((p) => p.playerId === playerId);
  if (!player) {
    throw new TechEmpireError('UNAUTHORIZED', 'Player not in room', action.actionId);
  }
  if (action.roomId !== aggregate.room.roomId) {
    throw new TechEmpireError('UNAUTHORIZED', 'Action room mismatch', action.actionId);
  }

  switch (action.type) {
    case 'SET_READY': {
      if (aggregate.room.status !== 'waiting' || action.turnId !== 'lobby') {
        throw new TechEmpireError(
          'INVALID_ACTION',
          'SET_READY is only allowed in lobby',
          action.actionId,
        );
      }
      player.isReady = action.payload.ready;
      aggregate.updatedAt = nowIso;
      return {
        recipientPlayerIds: aggregate.players.map((p) => p.playerId),
        eventType: 'LOBBY_UPDATED',
        turnResolved: false,
        trades: [],
      };
    }

    case 'START_GAME': {
      if (aggregate.room.status !== 'waiting' || action.turnId !== 'lobby') {
        throw new TechEmpireError(
          'INVALID_ACTION',
          'START_GAME is only allowed in waiting room',
          action.actionId,
        );
      }
      if (!player.isHost) {
        throw new TechEmpireError('NOT_HOST', 'Only the host can start the match', action.actionId);
      }
      if (aggregate.room.mode !== 'singleplayer' && aggregate.players.length < 2) {
        throw new TechEmpireError(
          'INVALID_ACTION',
          'Multiplayer rooms require at least 2 players to start',
          action.actionId,
        );
      }

      aggregate.room.status = 'playing';
      aggregate.currentTurnNumber = 1;
      aggregate.currentTurnId = 't1';
      aggregate.turnPhase = 'planning';
      aggregate.turnEndsAt =
        aggregate.room.mode === 'singleplayer'
          ? null
          : new Date(Date.parse(nowIso) + aggregate.room.turnDurationSec * 1000).toISOString();

      for (const member of aggregate.players) {
        member.isReady = true;
        member.actionPointsMax = DEFAULT_AP_MAX;
        member.actionPointsRemaining = DEFAULT_AP_MAX;
        member.endedTurnNumber = 0;
        const cityRecord = createInitialCityRecord({
          companyId: `c_${member.playerId}`,
          ownerPlayerId: member.playerId,
          companyName: member.companyName,
          specialization: member.specialization,
        });
        recalculateCapacities(cityRecord.city);
        aggregate.citiesByPlayerId[member.playerId] = cityRecord;
      }

      recalculateLeaderboard(aggregate);
      aggregate.updatedAt = nowIso;

      return {
        recipientPlayerIds: aggregate.players.map((p) => p.playerId),
        eventType: 'STATE_UPDATED',
        turnResolved: false,
        trades: [],
      };
    }

    case 'BUILD': {
      assertPlayingTurn(aggregate, player, action.turnId, nowIso, action.actionId, true);
      const cityRecord = aggregate.citiesByPlayerId[player.playerId];
      if (!cityRecord) {
        throw new TechEmpireError('INVALID_ACTION', 'City not initialized', action.actionId);
      }
      applyBuildToCity(
        aggregate,
        cityRecord.city,
        action.payload.buildingType,
        action.payload.x,
        action.payload.y,
        action.actionId,
      );
      player.actionPointsRemaining -= 1;
      recalculateCapacities(cityRecord.city);
      recalculateLeaderboard(aggregate);
      aggregate.updatedAt = nowIso;

      return {
        recipientPlayerIds: [player.playerId],
        eventType: 'STATE_UPDATED',
        turnResolved: false,
        trades: [],
      };
    }

    case 'RESEARCH': {
      assertPlayingTurn(aggregate, player, action.turnId, nowIso, action.actionId, true);
      const cityRecord = aggregate.citiesByPlayerId[player.playerId];
      if (!cityRecord) {
        throw new TechEmpireError('INVALID_ACTION', 'City not initialized', action.actionId);
      }
      applyResearchToCity(cityRecord.city, action.payload.techId, action.actionId);
      player.actionPointsRemaining -= 1;
      recalculateLeaderboard(aggregate);
      aggregate.updatedAt = nowIso;

      return {
        recipientPlayerIds: [player.playerId],
        eventType: 'STATE_UPDATED',
        turnResolved: false,
        trades: [],
      };
    }

    case 'PLACE_ORDER': {
      assertPlayingTurn(aggregate, player, action.turnId, nowIso, action.actionId, true);
      const trades = applyPlaceOrderToRoom(
        aggregate,
        player.playerId,
        action.payload,
        nowIso,
        action.actionId,
      );
      player.actionPointsRemaining -= 1;
      recalculateLeaderboard(aggregate);
      aggregate.updatedAt = nowIso;

      return {
        recipientPlayerIds: aggregate.players.map((p) => p.playerId),
        eventType: 'STATE_UPDATED',
        turnResolved: false,
        trades,
      };
    }

    case 'END_TURN': {
      assertPlayingTurn(aggregate, player, action.turnId, nowIso, action.actionId, false);
      player.endedTurnNumber = aggregate.currentTurnNumber;
      player.actionPointsRemaining = 0;

      const allEnded = aggregate.players.every(
        (p) => p.endedTurnNumber === aggregate.currentTurnNumber,
      );
      if (allEnded) {
        resolveTurnTick(aggregate, nowIso);
        return {
          recipientPlayerIds: aggregate.players.map((p) => p.playerId),
          eventType: aggregate.room.status === 'finished' ? 'MATCH_FINISHED' : 'STATE_UPDATED',
          turnResolved: true,
          trades: [],
        };
      }

      aggregate.updatedAt = nowIso;
      return {
        recipientPlayerIds: [player.playerId],
        eventType: 'STATE_UPDATED',
        turnResolved: false,
        trades: [],
      };
    }
  }
}

function applyBuildToCity(
  aggregate: RoomAggregate,
  city: TechEmpireV1.City,
  buildingType: BuildingTypeName,
  x: number,
  y: number,
  actionId: string,
): void {
  const catalogEntry = TechEmpireV1.buildingCatalog[buildingType];
  const meta = BUILDING_RUNTIME_META[buildingType];
  const { w, h } = catalogEntry.footprint;

  if (x < 0 || y < 0 || x + w > city.map.width || y + h > city.map.height) {
    throw new TechEmpireError(
      'INVALID_ACTION',
      'Building footprint exceeds city map bounds',
      actionId,
    );
  }

  const tileByCoord = new Map<string, TechEmpireV1.City['map']['tiles'][number]>();
  for (const tile of city.map.tiles) {
    tileByCoord.set(`${tile.x},${tile.y}`, tile);
  }

  const occupiedCoords = new Set<string>();
  for (const existing of city.buildings) {
    for (let dx = 0; dx < existing.footprint.w; dx += 1) {
      for (let dy = 0; dy < existing.footprint.h; dy += 1) {
        occupiedCoords.add(`${existing.x + dx},${existing.y + dy}`);
      }
    }
  }

  for (let dx = 0; dx < w; dx += 1) {
    for (let dy = 0; dy < h; dy += 1) {
      const key = `${x + dx},${y + dy}`;
      if (occupiedCoords.has(key)) {
        throw new TechEmpireError('TILE_OCCUPIED', 'Target tile is already occupied', actionId);
      }
      const tile = tileByCoord.get(key);
      if (
        !tile ||
        tile.terrain === 'road' ||
        tile.terrain === 'coast' ||
        tile.terrain === 'hazard'
      ) {
        throw new TechEmpireError(
          'TILE_OCCUPIED',
          `Tile (${x + dx}, ${y + dy}) cannot be built on`,
          actionId,
        );
      }
    }
  }

  if (city.company.resources.money < catalogEntry.cost.money) {
    throw new TechEmpireError(
      'INSUFFICIENT_RESOURCES',
      'Insufficient money to construct building',
      actionId,
    );
  }

  city.company.resources.money = round2(city.company.resources.money - catalogEntry.cost.money);

  const buildingId = `${city.company.ownerPlayerId}_b${aggregate.nextBuildingSeq}`;
  aggregate.nextBuildingSeq += 1;

  // M2 rule: auto-assign idle employees up to building maxWorkers.
  const idleEmployees = city.employees.filter((e) => !e.assignedBuildingId);
  let assignedWorkers = 0;
  for (const employee of idleEmployees) {
    if (assignedWorkers >= meta.maxWorkers) break;
    employee.assignedBuildingId = buildingId;
    employee.targetBuildingId = buildingId;
    employee.state = 'commuting';
    assignedWorkers += 1;
  }

  city.buildings.push({
    buildingId,
    type: buildingType,
    x,
    y,
    footprint: { w, h },
    level: 1,
    status: 'active',
    assignedWorkers,
    maxWorkers: meta.maxWorkers,
    outputPerTurn: { ...catalogEntry.outputPerTurn },
    upkeepPerTurn: catalogEntry.upkeepPerTurn,
  });
}

function applyResearchToCity(city: TechEmpireV1.City, techId: string, actionId: string): void {
  const tech = city.research.catalog.find((item) => item.techId === techId);
  if (!tech) {
    throw new TechEmpireError('INVALID_ACTION', `Unknown technology: ${techId}`, actionId);
  }
  if (city.research.unlockedTechIds.includes(techId)) {
    throw new TechEmpireError('INVALID_ACTION', `Technology already unlocked: ${techId}`, actionId);
  }
  if (city.research.activeResearch) {
    throw new TechEmpireError(
      'INVALID_ACTION',
      'Another technology is already being researched',
      actionId,
    );
  }

  for (const prereq of tech.prerequisites) {
    if (!city.research.unlockedTechIds.includes(prereq)) {
      throw new TechEmpireError(
        'INVALID_ACTION',
        `Missing prerequisite technology: ${prereq}`,
        actionId,
      );
    }
  }

  if (city.company.resources.researchPoints < tech.cost) {
    throw new TechEmpireError(
      'INSUFFICIENT_RESOURCES',
      'Insufficient research points for this technology',
      actionId,
    );
  }

  city.company.resources.researchPoints -= tech.cost;
  city.research.activeResearch = {
    techId: tech.techId,
    progress: 0,
    cost: tech.cost,
    turnsRemaining: 1,
  };
}

function applyPlaceOrderToRoom(
  aggregate: RoomAggregate,
  playerId: string,
  trade: TechEmpireV1.Trade,
  nowIso: string,
  actionId: string,
): MarketTradeRecord[] {
  const actorCity = aggregate.citiesByPlayerId[playerId]?.city;
  if (!actorCity) {
    throw new TechEmpireError('INVALID_ACTION', 'Player city not initialized', actionId);
  }

  const totalCost = trade.quantity * trade.unitPrice;
  if (trade.side === 'buy') {
    if (actorCity.company.resources.money < totalCost) {
      throw new TechEmpireError(
        'INSUFFICIENT_RESOURCES',
        'Insufficient money to place buy order',
        actionId,
      );
    }
    // Escrow buyer funds atomically upfront so double-spend across open orders is impossible.
    actorCity.company.resources.money = round2(actorCity.company.resources.money - totalCost);
  } else {
    if (actorCity.company.resources[trade.resource] < trade.quantity) {
      throw new TechEmpireError(
        'INSUFFICIENT_RESOURCES',
        `Insufficient ${trade.resource} to place sell order`,
        actionId,
      );
    }
    // Escrow seller commodity atomically upfront.
    actorCity.company.resources[trade.resource] -= trade.quantity;
  }

  let remaining = trade.quantity;
  const executedTrades: MarketTradeRecord[] = [];
  const remainingOpenOrders: MarketState['openOrders'] = [];

  // 1) FIFO exact-price matching against opposite-side open orders from OTHER players in the same room.
  for (const existing of aggregate.market.openOrders) {
    const canMatch =
      remaining > 0 &&
      existing.playerId !== playerId &&
      existing.resource === trade.resource &&
      existing.side !== trade.side &&
      existing.unitPrice === trade.unitPrice;

    if (!canMatch) {
      remainingOpenOrders.push(existing);
      continue;
    }

    const counterpartyCity = aggregate.citiesByPlayerId[existing.playerId]?.city;
    if (!counterpartyCity) {
      remainingOpenOrders.push(existing);
      continue;
    }

    const fillQty = Math.min(remaining, existing.quantity);
    const fillAmount = fillQty * trade.unitPrice;

    if (trade.side === 'buy') {
      // Actor is buyer (already escrowed cash); counterparty is seller (already escrowed goods).
      actorCity.company.resources[trade.resource] += fillQty;
      counterpartyCity.company.resources.money = round2(
        counterpartyCity.company.resources.money + fillAmount,
      );
      executedTrades.push({
        tradeId: randomUUID(),
        roomId: aggregate.room.roomId,
        buyOrderId: null,
        sellOrderId: existing.orderId,
        buyerPlayerId: playerId,
        sellerPlayerId: existing.playerId,
        resource: trade.resource,
        quantity: fillQty,
        unitPrice: trade.unitPrice,
        totalAmount: fillAmount,
        createdAt: nowIso,
      });
    } else {
      // Actor is seller (already escrowed goods); counterparty is buyer (already escrowed cash).
      actorCity.company.resources.money = round2(actorCity.company.resources.money + fillAmount);
      counterpartyCity.company.resources[trade.resource] += fillQty;
      executedTrades.push({
        tradeId: randomUUID(),
        roomId: aggregate.room.roomId,
        buyOrderId: existing.orderId,
        sellOrderId: null,
        buyerPlayerId: existing.playerId,
        sellerPlayerId: playerId,
        resource: trade.resource,
        quantity: fillQty,
        unitPrice: trade.unitPrice,
        totalAmount: fillAmount,
        createdAt: nowIso,
      });
    }

    remaining -= fillQty;
    const leftover = existing.quantity - fillQty;
    if (leftover > 0) {
      remainingOpenOrders.push({ ...existing, quantity: leftover });
    }
  }

  aggregate.market.openOrders = remainingOpenOrders;

  // 2) If singleplayer or remainder matches an exact-price opposite-side NPC quote, execute against NPC quote.
  if (remaining > 0) {
    const remainingQuotes: MarketState['npcQuotes'] = [];
    for (const quote of aggregate.market.npcQuotes) {
      const canMatchNpc =
        remaining > 0 &&
        quote.resource === trade.resource &&
        quote.side !== trade.side &&
        quote.unitPrice === trade.unitPrice;

      if (!canMatchNpc) {
        remainingQuotes.push(quote);
        continue;
      }

      const fillQty = Math.min(remaining, quote.quantity);
      const fillAmount = fillQty * trade.unitPrice;
      if (trade.side === 'buy') {
        actorCity.company.resources[trade.resource] += fillQty;
      } else {
        actorCity.company.resources.money = round2(actorCity.company.resources.money + fillAmount);
      }

      remaining -= fillQty;
      const leftover = quote.quantity - fillQty;
      if (leftover > 0) {
        remainingQuotes.push({ ...quote, quantity: leftover });
      }
    }
    aggregate.market.npcQuotes = remainingQuotes;
  }

  // 3) Any unmatched remainder enters the room open order book (with funds/goods already escrowed).
  if (remaining > 0) {
    const orderId = `${aggregate.room.roomId}_ord_${aggregate.nextOrderSeq}`;
    aggregate.nextOrderSeq += 1;
    aggregate.market.openOrders.push({
      orderId,
      playerId,
      resource: trade.resource,
      side: trade.side,
      quantity: remaining,
      unitPrice: trade.unitPrice,
    });
  }

  // Update reference market price when a trade fills.
  if (executedTrades.length > 0) {
    const priceEntry = aggregate.market.prices.find((p) => p.resource === trade.resource);
    if (priceEntry) {
      priceEntry.delta = round2(trade.unitPrice - priceEntry.price);
      priceEntry.price = trade.unitPrice;
    }
  }

  return executedTrades;
}

export function resolveTurnTick(
  aggregate: RoomAggregate,
  nowIso: string,
): TechEmpireV1.Room['status'] {
  if (aggregate.room.status !== 'playing') {
    throw new TechEmpireError('INVALID_ACTION', 'Cannot resolve turn when room is not playing');
  }

  const turnNumber = aggregate.currentTurnNumber;
  const rng = createSeededRng(`${aggregate.seed}:turn:${turnNumber}`);

  for (const player of aggregate.players) {
    const cityRecord = aggregate.citiesByPlayerId[player.playerId];
    if (!cityRecord) continue;
    const city = cityRecord.city;

    // 1) Recompute non-cumulative capacities BEFORE applying production.
    recalculateCapacities(city);
    const res = city.company.resources;
    const energyEfficiency =
      res.energyUsed <= res.energyCapacity || res.energyUsed === 0
        ? 1
        : clamp(res.energyCapacity / res.energyUsed, 0.25, 1);

    // 2) Transition commuting employees to working and settle salaries.
    let totalSalaries = 0;
    for (const employee of city.employees) {
      if (employee.assignedBuildingId && employee.state === 'commuting') {
        employee.state = 'working';
        delete employee.targetBuildingId;
      }
      totalSalaries += employee.salary;
    }

    // 3) Apply per-turn building outputs (excluding energyCapacity which is dynamic capacity, never cumulative).
    let moneyIncome = 0;
    let totalUpkeep = 0;
    let rawGain = 0;
    let researchGain = 0;
    let componentGain = 0;
    let dataGain = 0;

    for (const building of city.buildings) {
      if (building.status !== 'active') continue;
      totalUpkeep += building.upkeepPerTurn;

      const workerFactor = building.maxWorkers > 0 && building.assignedWorkers > 0 ? 1 : 0.5;
      const factor = energyEfficiency * workerFactor * building.level;

      moneyIncome += (building.outputPerTurn.money ?? 0) * factor;
      rawGain += (building.outputPerTurn.rawMaterials ?? 0) * factor;
      researchGain += (building.outputPerTurn.researchPoints ?? 0) * factor;
      componentGain += (building.outputPerTurn.components ?? 0) * factor;
      dataGain += (building.outputPerTurn.data ?? 0) * factor;
    }

    // Apply unlocked technology bonuses deterministically.
    const unlocked = new Set(city.research.unlockedTechIds);
    if (unlocked.has('chip1')) componentGain += 1;
    if (unlocked.has('chip2')) moneyIncome += 10;
    if (unlocked.has('soft1')) moneyIncome += 5;
    if (unlocked.has('soft2')) researchGain += 2;
    if (unlocked.has('cloud1')) dataGain += 2;
    if (unlocked.has('res2')) rawGain += 3;

    const netIncome = round2(moneyIncome - totalUpkeep - totalSalaries);
    res.money = round2(res.money + netIncome);
    res.rawMaterials = toCount(res.rawMaterials + Math.floor(rawGain));
    res.researchPoints = toCount(res.researchPoints + Math.floor(researchGain));
    res.components = toCount(res.components + Math.floor(componentGain));
    res.data = toCount(res.data + Math.floor(dataGain));
    city.company.netIncomeLastTurn = netIncome;

    // 4) Progress active research and unlock completed tech.
    if (city.research.activeResearch) {
      const remainingTurns = Math.max(0, city.research.activeResearch.turnsRemaining - 1);
      if (remainingTurns === 0) {
        const completedTechId = city.research.activeResearch.techId;
        if (!city.research.unlockedTechIds.includes(completedTechId)) {
          city.research.unlockedTechIds.push(completedTechId);
        }
        delete city.research.activeResearch;
      } else {
        city.research.activeResearch.turnsRemaining = remainingTurns;
        city.research.activeResearch.progress = clamp(
          Math.round((1 - remainingTurns / Math.max(1, city.research.activeResearch.cost)) * 100),
          0,
          99,
        );
      }
    }

    // 5) Recompute capacities (in case tech unlocked energy/compute) and company stage.
    recalculateCapacities(city);
    const valuation = computeValuation(city);
    city.company.stage = deriveCompanyStage(valuation, city.research.unlockedTechIds.length);
  }

  // Recompute deterministic leaderboard, then append per-player history points for this turn.
  recalculateLeaderboard(aggregate);
  for (const score of aggregate.leaderboard) {
    const cityRecord = aggregate.citiesByPlayerId[score.playerId];
    if (!cityRecord) continue;
    cityRecord.history.push({
      turnNumber,
      totalScore: score.totalScore,
      cash: score.cash,
      valuation: score.valuation,
      researchPoints: cityRecord.city.company.resources.researchPoints,
    });
  }

  // Refresh NPC market quote availability deterministically each turn.
  const rawPrice = aggregate.market.prices.find((p) => p.resource === 'rawMaterials')?.price ?? 3;
  const variance = rng() > 0.65 ? 1 : rng() < 0.35 ? -1 : 0;
  const nextRawPrice = Math.max(2, rawPrice + variance);
  for (const p of aggregate.market.prices) {
    if (p.resource === 'rawMaterials') {
      p.delta = nextRawPrice - p.price;
      p.price = nextRawPrice;
    }
  }
  aggregate.market.npcQuotes = [
    {
      quoteId: `npc_raw_sell_t${turnNumber + 1}`,
      resource: 'rawMaterials',
      quantity: 20,
      side: 'sell',
      unitPrice: nextRawPrice,
    },
    {
      quoteId: `npc_raw_buy_t${turnNumber + 1}`,
      resource: 'rawMaterials',
      quantity: 20,
      side: 'buy',
      unitPrice: Math.max(1, nextRawPrice - 1),
    },
    {
      quoteId: `npc_comp_sell_t${turnNumber + 1}`,
      resource: 'components',
      quantity: 10,
      side: 'sell',
      unitPrice: 12,
    },
    {
      quoteId: `npc_data_sell_t${turnNumber + 1}`,
      resource: 'data',
      quantity: 15,
      side: 'sell',
      unitPrice: 8,
    },
  ];

  // Advance turn or finish match.
  if (turnNumber >= aggregate.room.maxTurns) {
    aggregate.room.status = 'finished';
    aggregate.turnPhase = 'finished';
    aggregate.turnEndsAt = null;
    aggregate.awards = buildFinalAwards(aggregate);
    for (const player of aggregate.players) {
      player.actionPointsRemaining = 0;
    }
  } else {
    aggregate.currentTurnNumber = turnNumber + 1;
    aggregate.currentTurnId = `t${aggregate.currentTurnNumber}`;
    aggregate.turnPhase = 'planning';
    aggregate.turnEndsAt =
      aggregate.room.mode === 'singleplayer'
        ? null
        : new Date(Date.parse(nowIso) + aggregate.room.turnDurationSec * 1000).toISOString();
    for (const player of aggregate.players) {
      player.actionPointsRemaining = player.actionPointsMax;
    }
  }

  aggregate.updatedAt = nowIso;
  return aggregate.room.status;
}
