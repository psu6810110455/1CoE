import type { Playstyle } from '@1coe/shared';

export type LifePhase = 'childhood' | 'university' | 'career' | 'elder';
export type SouthernSeason = 'monsoon' | 'summer';
export type GameSpeed = 0 | 1 | 2 | 4 | 8 | 16;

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
  gpa?: number;
  credits?: number;
}

export interface SouthernProvince {
  name: string;
  code: string;
  specialty: string;
  landmark: string;
  dialectFlavor: string;
  startingCash: number;
  startingSavings: number;
  bonus: Partial<PlayerStats>;
}

export interface FamilyOccupation {
  id: string;
  name: string;
  description: string;
  startingCash: number;
  startingSavings: number;
  annualSupport: number;
  bonus: Partial<PlayerStats>;
  initialFlags?: string[];
}

export interface CharacterTrait {
  id: string;
  name: string;
  description: string;
  preferredStyle: Exclude<Playstyle, 'trait-driven'>;
  bonus: Partial<PlayerStats>;
  cashBonus?: number;
}

export interface StoryletConditions {
  phase?: LifePhase | LifePhase[];
  season?: SouthernSeason;
  min_age?: number;
  max_age?: number;
  require_flags?: string[];
  forbid_flags?: string[];
  require_traits?: string[];
  min_gpa?: number;
  max_gpa?: number;
  max_cash?: number;
}

export interface StoryletChoice {
  id: string;
  label: string;
  style: Exclude<Playstyle, 'trait-driven'>;
  summary: string;
  delta: StatDelta;
  add_flags?: string[];
  remove_flags?: string[];
  codex_unlock_id?: string;
  trait_affinity?: string[];
}

export interface Storylet {
  id: string;
  title: string;
  tag: string;
  description: string;
  isCritical?: boolean;
  weight?: number;
  repeatable?: boolean;
  conditions: StoryletConditions;
  choices: [StoryletChoice, StoryletChoice, StoryletChoice];
}

export interface TimelineRecord {
  id: string;
  age: number;
  month: number;
  phase: LifePhase;
  stageLabel: string;
  eventTitle: string;
  choiceLabel: string;
  summary: string;
  delta: StatDelta;
}

export interface FinanceRecord {
  id: string;
  age: number;
  month: number;
  label: string;
  amount: number;
  account: 'cash' | 'savings';
}

export interface UniversityProgress {
  enrolled: boolean;
  graduated: boolean;
  retired: boolean;
  uniYear: number;
  semester: 1 | 2;
  gpa: number;
  credits: number;
  probationCount: number;
  thesisDone: boolean;
}

export interface GameRunState {
  seed: string;
  rngState: number;
  province: SouthernProvince;
  occupation: FamilyOccupation;
  traits: [CharacterTrait, CharacterTrait];
  age: number;
  month: number;
  phase: LifePhase;
  season: SouthernSeason;
  turn: number;
  stats: PlayerStats;
  cash: number;
  savings: number;
  university: UniversityProgress;
  flags: string[];
  currentEvent: Storylet | null;
  usedEventIds: string[];
  timeline: TimelineRecord[];
  financeLog: FinanceRecord[];
  unlockedCodexIds: string[];
  lastPauseReason: string | null;
  isEnded: boolean;
  endReason: string | null;
  endingTitle: string | null;
  endingId: string | null;
}
