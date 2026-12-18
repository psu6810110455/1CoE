import type { Playstyle } from '@1coe/shared';

export type LifePhase = 'childhood' | 'university' | 'career' | 'elder';
export type SouthernSeason = 'monsoon' | 'summer';
export type GameSpeed = 0 | 1 | 2 | 4 | 8 | 16;
export type TimelineCategory = 'milestone' | 'coe' | 'finance' | 'love' | 'culture';
export type ChoiceSource = 'manual' | 'auto';

export type InvestmentId =
  'index-fund' | 'tea-roti-shares' | 'rubber-expansion' | 'agritech-startup' | 'snooker-club';

export type DebtId = 'student-loan' | 'friend-loan' | 'loan-shark';
export type AssetId = 'used-laptop' | 'gaming-laptop' | 'motorcycle' | 'southern-land';
export type SouthernItemId = 'khanom-la' | 'luang-phor-thuad' | 'snooker-cue' | 'senior-cheatsheet';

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
  source: ChoiceSource;
  category: TimelineCategory;
  impactScore: number;
  delta: StatDelta;
}

export interface FinanceRecord {
  id: string;
  age: number;
  month: number;
  label: string;
  amount: number;
  account: 'cash' | 'savings' | 'investment' | 'debt';
}

export interface EconomyPoint {
  label: string;
  age: number;
  rubberPrice: number;
  palmPrice: number;
  season: SouthernSeason;
}

export interface LifeSnapshot {
  age: number;
  label: string;
  netWorth: number;
  hp: number;
  sanity: number;
  eventTitle: string;
}

export interface FinanceState {
  autoSaveRate: number;
  investments: Record<InvestmentId, number>;
  debts: Record<DebtId, number>;
  assets: AssetId[];
  items: SouthernItemId[];
  rubberPrice: number;
  palmPrice: number;
  economyHistory: EconomyPoint[];
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyPassiveIncome: number;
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
  finance: FinanceState;
  university: UniversityProgress;
  flags: string[];
  currentEvent: Storylet | null;
  usedEventIds: string[];
  timeline: TimelineRecord[];
  lifeHistory: LifeSnapshot[];
  financeLog: FinanceRecord[];
  unlockedCodexIds: string[];
  lastPauseReason: string | null;
  isEnded: boolean;
  endReason: string | null;
  endingTitle: string | null;
  endingId: string | null;
}
