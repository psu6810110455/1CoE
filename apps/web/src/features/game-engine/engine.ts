import type { Playstyle } from '@1coe/shared';
import { GAME_EVENTS } from './data/events';
import { SOUTHERN_PROVINCES } from './data/provinces';
import type { EventChoice, GameEvent, GameRunState, StatDelta } from './types';

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRandom(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, (state + 0x6d2b79f5) >>> 0];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function generateRandomSeed(): string {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const province = SOUTHERN_PROVINCES[Math.floor(Math.random() * SOUTHERN_PROVINCES.length)];
  return `COE-${randomDigits}-${province.code}`;
}

export function getStageLabel(age: number): string {
  if (age <= 21) {
    return `CoE ปี ${age - 17}`;
  }
  if (age <= 29) {
    return 'Junior / Mid Engineer';
  }
  if (age <= 44) {
    return 'Senior / Tech Lead';
  }
  return 'Principal / Founder';
}

function drawNextEvent(
  age: number,
  rngState: number,
  usedEventIds: string[],
): { event: GameEvent; nextRng: number; nextUsed: string[] } {
  const phase = age <= 21 ? 'campus' : 'career';
  const phasePool = GAME_EVENTS.filter((e) => e.phase === phase || e.phase === 'any');
  const unused = phasePool.filter((e) => !usedEventIds.includes(e.id));
  const candidates = unused.length > 0 ? unused : phasePool;
  const [rand, nextRng] = nextRandom(rngState);
  const picked = candidates[Math.floor(rand * candidates.length)] ?? GAME_EVENTS[0];
  const nextUsed = unused.length > 0 ? [...usedEventIds, picked.id] : [picked.id];
  return { event: picked, nextRng, nextUsed };
}

export function createInitialRun(seedInput?: string): GameRunState {
  const seed = (seedInput?.trim() || generateRandomSeed()).toUpperCase();
  const initialHash = hashSeed(seed);
  const [provRand, rngAfterProv] = nextRandom(initialHash);
  const province =
    SOUTHERN_PROVINCES[Math.floor(provRand * SOUTHERN_PROVINCES.length)] ?? SOUTHERN_PROVINCES[0];

  const stats = {
    hp: clamp(84 + (province.bonus.hp ?? 0), 0, 100),
    sanity: clamp(80 + (province.bonus.sanity ?? 0), 0, 100),
    tech: clamp(22 + (province.bonus.tech ?? 0), 0, 100),
    social: clamp(38 + (province.bonus.social ?? 0), 0, 100),
  };

  const { event, nextRng, nextUsed } = drawNextEvent(18, rngAfterProv, []);

  return {
    seed,
    rngState: nextRng,
    province,
    age: 18,
    turn: 1,
    stats,
    cash: province.startingCash,
    savings: province.startingSavings,
    currentEvent: event,
    usedEventIds: nextUsed,
    timeline: [
      {
        id: 'origin',
        age: 18,
        stageLabel: 'CoE ปี 1',
        eventTitle: `เกิดใหม่เป็นเด็ก CoE จาก${province.name}`,
        choiceLabel: `Seed: ${seed}`,
        summary: province.trait,
        delta: { cash: province.startingCash, savings: province.startingSavings },
      },
    ],
    financeLog: [
      {
        id: 'init-cash',
        age: 18,
        label: `ทุนตั้งตัวจาก${province.name}`,
        amount: province.startingCash,
        account: 'cash' as const,
      },
      {
        id: 'init-savings',
        age: 18,
        label: 'เงินเก็บครอบครัวตั้งต้น',
        amount: province.startingSavings,
        account: 'savings',
      },
    ],
    unlockedCodexIds: [],
    isEnded: false,
    endReason: null,
    endingTitle: null,
  };
}

function evaluateEnding(state: GameRunState): {
  isEnded: boolean;
  endReason: string | null;
  endingTitle: string | null;
} {
  const netWorth = state.cash + state.savings;

  if (state.stats.hp <= 0) {
    return {
      isEnded: true,
      endReason: 'ร่างกายพังจากการโหมงานหนัก (HP หมด)',
      endingTitle: 'นักรบคีย์บอร์ดผู้ล่วงลับก่อนวัยอันควร',
    };
  }

  if (state.stats.sanity <= 0) {
    return {
      isEnded: true,
      endReason: 'Burnout ขั้นสุดจนต้องวางมือจากหน้าจอ (Sanity หมด)',
      endingTitle: 'อดีตเทพโค้ดผู้หนีไปปลูกทุเรียนสงบใจ',
    };
  }

  if (netWorth <= -50000) {
    return {
      isEnded: true,
      endReason: 'หนี้ท่วมจนต้องปิดฉากเส้นทางสายเทค',
      endingTitle: 'ผู้กล้าซิ่งวัดดวงแห่งแดนใต้',
    };
  }

  if (state.age >= 60) {
    if (netWorth >= 5000000 && state.stats.tech >= 80) {
      return {
        isEnded: true,
        endReason: 'เกษียณอย่างยิ่งใหญ่ในวัย 60 ปี',
        endingTitle: 'มหาเศรษฐีสถาปนิกระบบระดับตำนาน CoE',
      };
    }
    if (state.stats.tech >= 75) {
      return {
        isEnded: true,
        endReason: 'เกษียณอย่างภาคภูมิในวัย 60 ปี',
        endingTitle: 'ปรมาจารย์วิศวกรรมคอมพิวเตอร์แห่ง ม.อ.',
      };
    }
    if (state.stats.social >= 75) {
      return {
        isEnded: true,
        endReason: 'เกษียณท่ามกลางมิตรภาพในวัย 60 ปี',
        endingTitle: 'เจ้าพ่อคอนเนกชันและตำนานศิษย์เก่าภาคใต้',
      };
    }
    return {
      isEnded: true,
      endReason: 'ใช้ชีวิตครบวัยเกษียณอย่างมีความสุข',
      endingTitle: 'ตำนานเด็ก CoE ผู้ใช้ชีวิตอย่างสมดุล',
    };
  }

  return { isEnded: false, endReason: null, endingTitle: null };
}

export function applyChoiceToRun(state: GameRunState, choice: EventChoice): GameRunState {
  if (state.isEnded || !state.currentEvent) {
    return state;
  }

  const annualSalary =
    state.age <= 21
      ? 24000
      : Math.round(240000 + state.stats.tech * 4200 + state.stats.social * 1600);
  const annualLivingCost = state.age <= 21 ? 21000 : 185000;
  const annualNetCashFlow = annualSalary - annualLivingCost;
  const savingsInterest = Math.round(Math.max(0, state.savings) * 0.035);

  const ageWear = state.age >= 45 ? -2 : 0;
  const delta: StatDelta = {
    hp: (choice.delta.hp ?? 0) + ageWear,
    sanity: choice.delta.sanity ?? 0,
    tech: choice.delta.tech ?? 0,
    social: choice.delta.social ?? 0,
    cash: (choice.delta.cash ?? 0) + annualNetCashFlow,
    savings: (choice.delta.savings ?? 0) + savingsInterest,
  };

  const nextAge = state.age + 1;
  const nextStats = {
    hp: clamp(state.stats.hp + (delta.hp ?? 0), 0, 100),
    sanity: clamp(state.stats.sanity + (delta.sanity ?? 0), 0, 100),
    tech: clamp(state.stats.tech + (delta.tech ?? 0), 0, 100),
    social: clamp(state.stats.social + (delta.social ?? 0), 0, 100),
  };

  const nextCash = state.cash + (delta.cash ?? 0);
  const nextSavings = state.savings + (delta.savings ?? 0);

  const unlockedCodexIds =
    choice.codexUnlockId && !state.unlockedCodexIds.includes(choice.codexUnlockId)
      ? [...state.unlockedCodexIds, choice.codexUnlockId]
      : state.unlockedCodexIds;

  const newTimelineEntry = {
    id: `turn-${state.turn}`,
    age: state.age,
    stageLabel: getStageLabel(state.age),
    eventTitle: state.currentEvent.title,
    choiceLabel: choice.label,
    summary: choice.summary,
    delta: choice.delta,
  };

  const financeAdditions = [];
  if (annualNetCashFlow !== 0) {
    financeAdditions.push({
      id: `flow-${state.turn}`,
      age: state.age,
      label: state.age <= 21 ? 'เงินรายปีหักค่าครองชีพหอ' : 'รายได้ประจำปีหักค่าใช้จ่าย',
      amount: annualNetCashFlow,
      account: 'cash' as const,
    });
  }
  if (choice.delta.cash) {
    financeAdditions.push({
      id: `ev-cash-${state.turn}`,
      age: state.age,
      label: state.currentEvent.title,
      amount: choice.delta.cash,
      account: 'cash' as const,
    });
  }
  if ((choice.delta.savings ?? 0) + savingsInterest !== 0) {
    financeAdditions.push({
      id: `ev-sav-${state.turn}`,
      age: state.age,
      label: choice.delta.savings ? `${state.currentEvent.title} + ดอกเบี้ย` : 'ดอกเบี้ยเงินเก็บรายปี',
      amount: (choice.delta.savings ?? 0) + savingsInterest,
      account: 'savings' as const,
    });
  }

  const provisional: GameRunState = {
    ...state,
    age: nextAge,
    turn: state.turn + 1,
    stats: nextStats,
    cash: nextCash,
    savings: nextSavings,
    timeline: [newTimelineEntry, ...state.timeline].slice(0, 80),
    financeLog: [...financeAdditions.reverse(), ...state.financeLog].slice(0, 60),
    unlockedCodexIds,
    currentEvent: null,
  };

  const ending = evaluateEnding(provisional);
  if (ending.isEnded) {
    return {
      ...provisional,
      ...ending,
      currentEvent: null,
    };
  }

  const { event, nextRng, nextUsed } = drawNextEvent(nextAge, state.rngState, state.usedEventIds);
  return {
    ...provisional,
    rngState: nextRng,
    usedEventIds: nextUsed,
    currentEvent: event,
  };
}

export function pickChoiceByPlaystyle(event: GameEvent, playstyle: Playstyle): EventChoice {
  return event.choices.find((choice) => choice.style === playstyle) ?? event.choices[0];
}

export function transferBetweenAccounts(
  state: GameRunState,
  direction: 'deposit' | 'withdraw',
  amount: number,
): GameRunState {
  if (state.isEnded || amount <= 0) {
    return state;
  }

  if (direction === 'deposit') {
    const actual = Math.min(amount, Math.max(0, state.cash));
    if (actual <= 0) return state;
    return {
      ...state,
      cash: state.cash - actual,
      savings: state.savings + actual,
      financeLog: [
        {
          id: `dep-${Date.now()}`,
          age: state.age,
          label: 'โอนเงินสดเข้าบัญชีเงินเก็บ',
          amount: actual,
          account: 'savings' as const,
        },
        ...state.financeLog,
      ].slice(0, 60),
    };
  }

  const actual = Math.min(amount, Math.max(0, state.savings));
  if (actual <= 0) return state;
  return {
    ...state,
    cash: state.cash + actual,
    savings: state.savings - actual,
    financeLog: [
      {
        id: `wdr-${Date.now()}`,
        age: state.age,
        label: 'ถอนเงินเก็บมาใช้เป็นเงินสด',
        amount: actual,
        account: 'cash' as const,
      },
      ...state.financeLog,
    ].slice(0, 60),
  };
}
