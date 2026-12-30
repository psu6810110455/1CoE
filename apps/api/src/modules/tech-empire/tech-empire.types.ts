import type { TechEmpireV1 } from '@1coe/shared';

export type MarketState = TechEmpireV1.Snapshot['market'];

export interface HistoryPoint {
  turnNumber: number;
  totalScore: number;
  cash: number;
  valuation: number;
  researchPoints: number;
}

export interface AwardRecord {
  awardId: string;
  title: string;
  winnerPlayerId: string;
  metricValue: number;
}

export interface RoomPlayerRecord {
  playerId: string;
  roomId: string;
  userId: string | null;
  sessionTokenHash: string;
  sessionExpiresAt: string;
  displayName: string;
  companyName: string;
  specialization?: TechEmpireV1.Player['specialization'];
  isHost: boolean;
  isReady: boolean;
  endedTurnNumber: number;
  connectionStatus: TechEmpireV1.Player['connectionStatus'];
  lastSequence: number;
  actionPointsRemaining: number;
  actionPointsMax: number;
  previousRank: number;
  joinedAt: string;
  lastSeenAt: string;
}

export interface PlayerCityRecord {
  city: TechEmpireV1.City;
  history: HistoryPoint[];
}

export interface MarketTradeRecord {
  tradeId: string;
  roomId: string;
  buyOrderId: string | null;
  sellOrderId: string | null;
  buyerPlayerId: string;
  sellerPlayerId: string;
  resource: TechEmpireV1.Trade['resource'];
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  createdAt: string;
}

export interface StoredActionRecord {
  id: string;
  roomId: string;
  playerId: string;
  actionId: string;
  turnId: string;
  actionType: TechEmpireV1.Action['type'];
  payloadHash: string;
  payloadJson: Record<string, unknown>;
  resultSequence: number;
  createdAt: string;
}

export interface RoomAggregate {
  room: TechEmpireV1.Room;
  seed: string;
  currentTurnId: string;
  currentTurnNumber: number;
  turnPhase: TechEmpireV1.Snapshot['turn']['phase'];
  turnEndsAt: string | null;
  players: RoomPlayerRecord[];
  citiesByPlayerId: Record<string, PlayerCityRecord>;
  market: MarketState;
  activeEvents: TechEmpireV1.Snapshot['activeEvents'];
  leaderboard: TechEmpireV1.Score[];
  awards: AwardRecord[];
  nextOrderSeq: number;
  nextBuildingSeq: number;
  nextEventSeq: number;
  updatedAt: string;
}
