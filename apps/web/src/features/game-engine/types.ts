import type { Playstyle } from '@1coe/shared';

export interface PlayerStats {
  hp: number;
  sanity: number;
  tech: number;
  social: number;
}

export interface StatDelta {
  hp?: number;
  sanity?: number;
  tech?: number;
  social?: number;
  cash?: number;
  savings?: number;
}

export interface EventChoice {
  id: string;
  label: string;
  style: Playstyle;
  summary: string;
  delta: StatDelta;
  codexUnlockId?: string;
}

export interface GameEvent {
  id: string;
  title: string;
  tag: string;
  phase: 'campus' | 'career' | 'any';
  description: string;
  choices: [EventChoice, EventChoice, EventChoice];
}

export interface SouthernProvince {
  name: string;
  code: string;
  trait: string;
  startingCash: number;
  startingSavings: number;
  bonus: Partial<PlayerStats>;
}

export interface TimelineRecord {
  id: string;
  age: number;
  stageLabel: string;
  eventTitle: string;
  choiceLabel: string;
  summary: string;
  delta: StatDelta;
}

export interface FinanceRecord {
  id: string;
  age: number;
  label: string;
  amount: number;
  account: 'cash' | 'savings';
}

export interface GameRunState {
  seed: string;
  rngState: number;
  province: SouthernProvince;
  age: number;
  turn: number;
  stats: PlayerStats;
  cash: number;
  savings: number;
  currentEvent: GameEvent | null;
  usedEventIds: string[];
  timeline: TimelineRecord[];
  financeLog: FinanceRecord[];
  unlockedCodexIds: string[];
  isEnded: boolean;
  endReason: string | null;
  endingTitle: string | null;
}

export type GameSpeed = 0 | 1 | 4 | 16;
