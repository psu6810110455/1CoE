import type { Playstyle } from '@1coe/shared';
import {
  createInitialFinanceState,
  getEconomyMultiplier,
  getMonthlyAssetUpkeep,
  getMonthlyDebtInterest,
  getMonthlyPassiveIncome,
  getTotalNetWorth,
  safeNum,
} from '../finance/finance-engine';
import { evaluateEnding } from './data/endings';
import { FAMILY_OCCUPATIONS } from './data/occupations';
import { SOUTHERN_PROVINCES } from './data/provinces';
import rawStorylets from './data/storylets.json';
import { CHARACTER_TRAITS } from './data/traits';
import type {
  CharacterTrait,
  ChoiceSource,
  GameRunState,
  LifePhase,
  SouthernSeason,
  StatDelta,
  Storylet,
  StoryletChoice,
  TimelineCategory,
} from './types';

const STORYLETS = rawStorylets as Storylet[];

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32Step(state: number): [number, number] {
  const nextState = (state + 0x6d2b79f5) | 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, nextState >>> 0];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, safeNum(value, min)));
}

export function getSeasonFromMonth(month: number): SouthernSeason {
  return month >= 5 && month <= 12 ? 'monsoon' : 'summer';
}

export function getWeatherText(season: SouthernSeason): string {
  return season === 'monsoon' ? 'ฝนแปดเดือนโปรยปราย' : 'แดดสี่เดือนลมทะเลพัดแรง';
}

export function generateRandomSeed(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  const province = SOUTHERN_PROVINCES[Math.floor(Math.random() * SOUTHERN_PROVINCES.length)];
  return `COE-${digits}-${province.code}`;
}

export function getStageLabel(state: Pick<GameRunState, 'age' | 'phase' | 'university'>): string {
  if (state.phase === 'childhood') {
    if (state.age < 6) return 'วัยอนุบาล';
    if (state.age < 12) return `ประถม (ป.${state.age - 5})`;
    if (state.age < 15) return `มัธยมต้น (ม.${state.age - 11})`;
    return `มัธยมปลาย (ม.${state.age - 11})`;
  }
  if (state.phase === 'university') {
    return `CoE ปี ${state.university.uniYear} เทอม ${state.university.semester}`;
  }
  if (state.phase === 'career') {
    if (state.age < 30) return 'Junior / Mid Engineer';
    if (state.age < 45) return 'Senior / Tech Lead';
    return 'Principal / Founder';
  }
  return 'วัยเกษียณแดนใต้';
}

function classifyStorylet(event: Storylet): TimelineCategory {
  if (event.isCritical) return 'milestone';
  const combined = `${event.id} ${event.tag} ${event.title}`.toLowerCase();
  if (combined.includes('nurse') || combined.includes('wedding') || combined.includes('ความรัก')) {
    return 'love';
  }
  if (
    combined.includes('loan') ||
    combined.includes('gambling') ||
    combined.includes('freelance') ||
    combined.includes('cafe') ||
    combined.includes('การเงิน') ||
    combined.includes('ลงทุน') ||
    combined.includes('รายได้')
  ) {
    return 'finance';
  }
  if (
    combined.includes('sart') ||
    combined.includes('ramadan') ||
    combined.includes('vegetarian') ||
    combined.includes('shrine') ||
    combined.includes('nangtalung') ||
    combined.includes('kolae') ||
    combined.includes('dialect') ||
    combined.includes('วัฒนธรรม') ||
    combined.includes('ภูมิปัญญา')
  ) {
    return 'culture';
  }
  return 'coe';
}

function computeImpactScore(event: Storylet, delta: StatDelta): number {
  const statMagnitude =
    Math.abs(delta.hp ?? 0) +
    Math.abs(delta.sanity ?? 0) +
    Math.abs(delta.tech ?? 0) +
    Math.abs(delta.social ?? 0) +
    Math.round(Math.abs(delta.gpa ?? 0) * 40);
  const moneyMagnitude = Math.min(
    35,
    Math.round((Math.abs(delta.cash ?? 0) + Math.abs(delta.savings ?? 0)) / 8000),
  );
  const criticalBonus = event.isCritical ? 25 : 0;
  return clamp(statMagnitude + moneyMagnitude + criticalBonus, 5, 100);
}

function interpolateText(text: string, state: GameRunState): string {
  return text
    .replaceAll('{{province}}', state.province.name)
    .replaceAll('{{occupation}}', state.occupation.name)
    .replaceAll('{{specialty}}', state.province.specialty)
    .replaceAll('{{landmark}}', state.province.landmark)
    .replaceAll('{{weather}}', getWeatherText(state.season))
    .replaceAll('{{trait}}', state.traits[0].name);
}

function hydrateStorylet(storylet: Storylet, state: GameRunState): Storylet {
  return {
    ...storylet,
    title: interpolateText(storylet.title, state),
    description: interpolateText(storylet.description, state),
    choices: storylet.choices.map((choice) => ({
      ...choice,
      label: interpolateText(choice.label, state),
      summary: interpolateText(choice.summary, state),
    })) as [StoryletChoice, StoryletChoice, StoryletChoice],
  };
}

function matchesConditions(storylet: Storylet, state: GameRunState): boolean {
  const cond = storylet.conditions;
  if (cond.phase) {
    const allowed = Array.isArray(cond.phase) ? cond.phase : [cond.phase];
    if (!allowed.includes(state.phase)) return false;
  }
  if (cond.season && cond.season !== state.season) return false;
  if (cond.min_age !== undefined && state.age < cond.min_age) return false;
  if (cond.max_age !== undefined && state.age > cond.max_age) return false;
  if (cond.min_gpa !== undefined && state.university.gpa < cond.min_gpa) return false;
  if (cond.max_gpa !== undefined && state.university.gpa > cond.max_gpa) return false;
  if (cond.max_cash !== undefined && state.cash > cond.max_cash) return false;
  if (cond.require_flags && !cond.require_flags.every((f) => state.flags.includes(f))) {
    return false;
  }
  if (cond.forbid_flags && cond.forbid_flags.some((f) => state.flags.includes(f))) {
    return false;
  }
  if (
    cond.require_traits &&
    !cond.require_traits.some((id) => state.traits.some((t) => t.id === id))
  ) {
    return false;
  }
  return true;
}

function drawNextStorylet(state: GameRunState): {
  event: Storylet;
  nextRng: number;
  nextUsed: string[];
} {
  const matching = STORYLETS.filter((s) => matchesConditions(s, state));
  const criticalUnread = matching.filter((s) => s.isCritical && !state.usedEventIds.includes(s.id));

  let pool: Storylet[];
  if (criticalUnread.length > 0) {
    pool = criticalUnread;
  } else {
    const unused = matching.filter((s) => !state.usedEventIds.includes(s.id));
    if (unused.length > 0) {
      pool = unused;
    } else {
      const repeatable = matching.filter((s) => s.repeatable);
      pool = repeatable.length > 0 ? repeatable : matching;
    }
  }

  if (pool.length === 0) {
    pool = STORYLETS.filter((s) => {
      if (!s.conditions.phase) return true;
      const phases = Array.isArray(s.conditions.phase) ? s.conditions.phase : [s.conditions.phase];
      return phases.includes(state.phase);
    });
  }

  const finalPool = pool.length > 0 ? pool : STORYLETS;
  const [rand, nextRng] = mulberry32Step(state.rngState);
  const picked = finalPool[Math.floor(rand * finalPool.length)] ?? STORYLETS[0];
  const nextUsed = state.usedEventIds.includes(picked.id)
    ? state.usedEventIds
    : [...state.usedEventIds, picked.id];

  return {
    event: hydrateStorylet(picked, state),
    nextRng,
    nextUsed,
  };
}

export function createInitialRun(seedInput?: string): GameRunState {
  const seed = (seedInput?.trim() || generateRandomSeed()).toUpperCase();
  let rng = hashSeed(seed);

  const [provR, rng1] = mulberry32Step(rng);
  rng = rng1;
  const province =
    SOUTHERN_PROVINCES[Math.floor(provR * SOUTHERN_PROVINCES.length)] ?? SOUTHERN_PROVINCES[0];

  const [occR, rng2] = mulberry32Step(rng);
  rng = rng2;
  const occupation =
    FAMILY_OCCUPATIONS[Math.floor(occR * FAMILY_OCCUPATIONS.length)] ?? FAMILY_OCCUPATIONS[0];

  const [t1R, rng3] = mulberry32Step(rng);
  rng = rng3;
  const firstIndex = Math.floor(t1R * CHARACTER_TRAITS.length);
  const trait1 = CHARACTER_TRAITS[firstIndex] ?? CHARACTER_TRAITS[0];

  const remainingTraits = CHARACTER_TRAITS.filter((_, idx) => idx !== firstIndex);
  const [t2R, rng4] = mulberry32Step(rng);
  rng = rng4;
  const trait2 = remainingTraits[Math.floor(t2R * remainingTraits.length)] ?? CHARACTER_TRAITS[1];

  const traits: [CharacterTrait, CharacterTrait] = [trait1, trait2];

  const stats = {
    hp: clamp(
      76 +
        (province.bonus.hp ?? 0) +
        (occupation.bonus.hp ?? 0) +
        (trait1.bonus.hp ?? 0) +
        (trait2.bonus.hp ?? 0),
      10,
      100,
    ),
    sanity: clamp(
      74 +
        (province.bonus.sanity ?? 0) +
        (occupation.bonus.sanity ?? 0) +
        (trait1.bonus.sanity ?? 0) +
        (trait2.bonus.sanity ?? 0),
      10,
      100,
    ),
    tech: clamp(
      14 +
        (province.bonus.tech ?? 0) +
        (occupation.bonus.tech ?? 0) +
        (trait1.bonus.tech ?? 0) +
        (trait2.bonus.tech ?? 0),
      0,
      100,
    ),
    social: clamp(
      30 +
        (province.bonus.social ?? 0) +
        (occupation.bonus.social ?? 0) +
        (trait1.bonus.social ?? 0) +
        (trait2.bonus.social ?? 0),
      0,
      100,
    ),
  };

  const startingCash =
    province.startingCash +
    occupation.startingCash +
    (trait1.cashBonus ?? 0) +
    (trait2.cashBonus ?? 0);
  const startingSavings = province.startingSavings + occupation.startingSavings;
  const initialFinance = createInitialFinanceState(6);
  const initialNetWorth = startingCash + startingSavings;

  const baseState: GameRunState = {
    seed,
    rngState: rng,
    province,
    occupation,
    traits,
    age: 6,
    month: 5,
    phase: 'childhood',
    season: 'monsoon',
    turn: 1,
    stats,
    cash: startingCash,
    savings: startingSavings,
    finance: {
      ...initialFinance,
      monthlyIncome: Math.round(occupation.annualSupport / 12),
      monthlyExpense: 1800,
    },
    university: {
      enrolled: false,
      graduated: false,
      retired: false,
      uniYear: 0,
      semester: 1,
      gpa: 3.1,
      credits: 0,
      probationCount: 0,
      thesisDone: false,
    },
    flags: [...(occupation.initialFlags ?? [])],
    currentEvent: null,
    usedEventIds: [],
    timeline: [
      {
        id: 'origin',
        age: 6,
        month: 5,
        phase: 'childhood',
        stageLabel: 'จุดเริ่มต้นชีวิต',
        eventTitle: `ถือกำเนิดที่จ.${province.name} ครอบครัว${occupation.name}`,
        choiceLabel: `Trait: ${trait1.name} / ${trait2.name}`,
        summary: `${province.dialectFlavor} • ${occupation.description}`,
        source: 'auto',
        category: 'milestone',
        impactScore: 80,
        delta: { cash: startingCash, savings: startingSavings },
      },
    ],
    lifeHistory: [
      {
        age: 6,
        label: '6 ปี',
        netWorth: initialNetWorth,
        hp: stats.hp,
        sanity: stats.sanity,
        eventTitle: `เกิดที่จ.${province.name} (${occupation.name})`,
      },
    ],
    financeLog: [
      {
        id: 'init-cash',
        age: 6,
        month: 5,
        label: `ทุนตั้งตัวบ้านเกิด (${province.name})`,
        amount: startingCash,
        account: 'cash',
      },
      {
        id: 'init-savings',
        age: 6,
        month: 5,
        label: `เงินเก็บครอบครัว (${occupation.name})`,
        amount: startingSavings,
        account: 'savings',
      },
    ],
    unlockedCodexIds: [],
    lastPauseReason: null,
    isEnded: false,
    endReason: null,
    endingTitle: null,
    endingId: null,
  };

  const { event, nextRng, nextUsed } = drawNextStorylet(baseState);
  return {
    ...baseState,
    rngState: nextRng,
    usedEventIds: nextUsed,
    currentEvent: event,
  };
}

export function detectPauseReason(state: GameRunState): string | null {
  if (state.isEnded) return null;
  if (state.currentEvent?.isCritical) {
    return `เหตุการณ์สำคัญ: ${state.currentEvent.title}`;
  }
  if (state.cash < 0) {
    return 'เงินสดติดลบ ควรจัดการการเงินด่วน';
  }
  if (state.phase === 'university' && state.university.gpa < 2.0) {
    return `เตือนติดโปร! GPA ปัจจุบัน ${state.university.gpa.toFixed(2)}`;
  }
  return null;
}

export function pickChoiceByPolicy(
  state: GameRunState,
  event: Storylet,
  policy: Playstyle,
): StoryletChoice {
  if (policy !== 'trait-driven') {
    return event.choices.find((c) => c.style === policy) ?? event.choices[0];
  }

  if (state.stats.hp <= 30 || state.stats.sanity <= 30 || state.cash < 0) {
    return event.choices.find((c) => c.style === 'safe') ?? event.choices[0];
  }

  const traitIds = state.traits.map((t) => t.id);
  const affinityChoice = event.choices.find((c) =>
    c.trait_affinity?.some((id) => traitIds.includes(id)),
  );
  if (affinityChoice) return affinityChoice;

  const preferred = state.traits[state.turn % 2]?.preferredStyle ?? 'safe';
  return event.choices.find((c) => c.style === preferred) ?? event.choices[0];
}

export function applyChoiceToRun(
  state: GameRunState,
  choice: StoryletChoice,
  source: ChoiceSource = 'manual',
): GameRunState {
  if (state.isEnded || !state.currentEvent) {
    return state;
  }

  const eventCategory = classifyStorylet(state.currentEvent);
  const items = state.finance.items;
  const effectiveDelta: StatDelta = { ...choice.delta };

  if (items.includes('senior-cheatsheet') && state.phase === 'university') {
    if ((effectiveDelta.gpa ?? 0) !== 0 || (effectiveDelta.tech ?? 0) > 0) {
      effectiveDelta.gpa = Number(((effectiveDelta.gpa ?? 0) + 0.06).toFixed(2));
    }
  }
  if (items.includes('snooker-cue') && (effectiveDelta.social ?? 0) > 0) {
    effectiveDelta.social = (effectiveDelta.social ?? 0) + 4;
  }
  if (items.includes('khanom-la') && eventCategory === 'culture') {
    effectiveDelta.sanity = (effectiveDelta.sanity ?? 0) + 4;
  }
  if (items.includes('luang-phor-thuad') && state.currentEvent.isCritical) {
    if ((effectiveDelta.cash ?? 0) < 0) {
      effectiveDelta.cash = Math.round((effectiveDelta.cash ?? 0) * 0.75);
    }
    if ((effectiveDelta.gpa ?? 0) < 0) {
      effectiveDelta.gpa = Number(((effectiveDelta.gpa ?? 0) * 0.5).toFixed(2));
    }
  }

  let nextAge = state.age;
  let nextMonth = state.month;
  let nextPhase: LifePhase = state.phase;
  const uni = { ...state.university };
  const monthsElapsed = state.phase === 'university' ? 1 : 12;

  if (state.phase === 'childhood') {
    nextAge += 1;
    nextMonth = state.month === 5 ? 2 : 5;
    if (nextAge >= 18) {
      nextPhase = 'university';
      nextMonth = 6;
      uni.enrolled = true;
      uni.uniYear = 1;
      uni.semester = 1;
      uni.gpa = clamp(2.6 + state.stats.tech / 80, 2.0, 3.85);
    }
  } else if (state.phase === 'university') {
    nextMonth += 1;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextAge += 1;
    }
    uni.semester = nextMonth >= 6 && nextMonth <= 11 ? 1 : 2;
    if (nextMonth === 6) {
      uni.uniYear += 1;
    }
    uni.gpa = clamp(Number((uni.gpa + (effectiveDelta.gpa ?? 0)).toFixed(2)), 0.5, 4.0);
    uni.credits += effectiveDelta.credits ?? 3;
    if (choice.add_flags?.includes('thesis_completed')) {
      uni.thesisDone = true;
    }

    if (nextMonth === 5 || nextMonth === 11) {
      if (uni.gpa < 2.0) {
        uni.probationCount += 1;
      } else {
        uni.probationCount = Math.max(0, uni.probationCount - 1);
      }

      if (uni.gpa < 1.5 || uni.probationCount >= 3) {
        uni.retired = true;
        nextPhase = 'career';
      } else if (uni.uniYear >= 4 && uni.credits >= 115 && uni.thesisDone) {
        uni.graduated = true;
        nextPhase = 'career';
      } else if (uni.uniYear >= 6) {
        if (uni.credits >= 100 && uni.gpa >= 2.0) {
          uni.graduated = true;
        } else {
          uni.retired = true;
        }
        nextPhase = 'career';
      }
    }
  } else if (state.phase === 'career') {
    nextAge += 1;
    nextMonth = state.month === 5 ? 2 : 5;
    if (nextAge >= 60) {
      nextPhase = 'elder';
    }
  } else {
    nextAge += 1;
    nextMonth = state.month === 5 ? 2 : 5;
  }

  const nextSeason = getSeasonFromMonth(nextMonth);

  const [rubRand, rngAfterRub] = mulberry32Step(state.rngState);
  const [palmRand, rngAfterEcon] = mulberry32Step(rngAfterRub);
  const monsoonDrift = nextSeason === 'monsoon' ? -1.5 : 1.5;
  const nextRubberPrice = Number(
    clamp(state.finance.rubberPrice + (rubRand - 0.5) * 14 + monsoonDrift, 42, 98).toFixed(1),
  );
  const nextPalmPrice = Number(
    clamp(state.finance.palmPrice + (palmRand - 0.5) * 1.6 + monsoonDrift * 0.1, 4.2, 9.8).toFixed(
      2,
    ),
  );

  const nextDebts = { ...state.finance.debts };
  if (choice.add_flags?.includes('loan_shark_debt') && nextDebts['loan-shark'] === 0) {
    nextDebts['loan-shark'] = 25000;
  }
  if (choice.remove_flags?.includes('loan_shark_debt')) {
    nextDebts['loan-shark'] = 0;
  }

  const nextFinanceBase = {
    ...state.finance,
    debts: nextDebts,
    rubberPrice: nextRubberPrice,
    palmPrice: nextPalmPrice,
  };

  const econMultiplier = getEconomyMultiplier({ ...state, finance: nextFinanceBase });
  let monthlyBaseIncome = 0;
  let monthlyBaseExpense = 0;

  if (state.phase === 'childhood') {
    monthlyBaseIncome = Math.round((state.occupation.annualSupport / 12) * 0.35 * econMultiplier);
    monthlyBaseExpense = 800;
  } else if (state.phase === 'university') {
    monthlyBaseIncome = Math.round((state.occupation.annualSupport / 12) * econMultiplier);
    monthlyBaseExpense = 3200;
  } else if (state.phase === 'career') {
    const degreeMultiplier = uni.graduated ? 1.25 : 0.9;
    const laptopBonus = state.finance.assets.includes('gaming-laptop') ? 1.08 : 1;
    monthlyBaseIncome = Math.round(
      ((260000 + state.stats.tech * 5400 + state.stats.social * 2200) / 12) *
        degreeMultiplier *
        laptopBonus,
    );
    monthlyBaseExpense = 17500;
  } else {
    monthlyBaseIncome = 6000;
    monthlyBaseExpense = 13500;
  }

  const monthlyPassiveIncome = getMonthlyPassiveIncome(nextFinanceBase, nextSeason);
  const monthlyAssetUpkeep = getMonthlyAssetUpkeep(nextFinanceBase);
  const monthlyDebtInterest = getMonthlyDebtInterest(nextFinanceBase);

  const totalMonthlyIncome = safeNum(monthlyBaseIncome + monthlyPassiveIncome);
  const totalMonthlyExpense = safeNum(
    monthlyBaseExpense + monthlyAssetUpkeep + monthlyDebtInterest,
  );
  const periodNetCashFlow = safeNum((totalMonthlyIncome - totalMonthlyExpense) * monthsElapsed);

  const autoSaveRatio = clamp(state.finance.autoSaveRate, 0, 50) / 100;
  const autoSavedAmount = periodNetCashFlow > 0 ? Math.round(periodNetCashFlow * autoSaveRatio) : 0;
  const cashAfterAutoSave = periodNetCashFlow - autoSavedAmount;

  const savingsRate = monthsElapsed === 1 ? 0.035 / 12 : 0.035;
  const savingsInterest = Math.round(Math.max(0, state.savings) * savingsRate);

  const friendDebtSocialPenalty = nextDebts['friend-loan'] > 0 ? -1 : 0;
  const hpAgeDrift = state.phase === 'elder' ? -3 : state.age >= 48 ? -1 : 0;

  const nextStats = {
    hp: clamp(state.stats.hp + (effectiveDelta.hp ?? 0) + hpAgeDrift, 0, 100),
    sanity: clamp(state.stats.sanity + (effectiveDelta.sanity ?? 0), 0, 100),
    tech: clamp(state.stats.tech + (effectiveDelta.tech ?? 0), 0, 100),
    social: clamp(
      state.stats.social + (effectiveDelta.social ?? 0) + friendDebtSocialPenalty,
      0,
      100,
    ),
  };

  let nextFlags = [...state.flags];
  if (choice.add_flags) {
    for (const f of choice.add_flags) {
      if (!nextFlags.includes(f)) nextFlags.push(f);
    }
  }
  if (choice.remove_flags) {
    nextFlags = nextFlags.filter((f) => !choice.remove_flags?.includes(f));
  }

  const unlockedCodexIds =
    choice.codex_unlock_id && !state.unlockedCodexIds.includes(choice.codex_unlock_id)
      ? [...state.unlockedCodexIds, choice.codex_unlock_id]
      : state.unlockedCodexIds;

  const nextEconomyHistory = [
    ...state.finance.economyHistory,
    {
      label: `${nextAge}ป`,
      age: nextAge,
      rubberPrice: nextRubberPrice,
      palmPrice: nextPalmPrice,
      season: nextSeason,
    },
  ].slice(-24);

  const nextFinance = {
    ...nextFinanceBase,
    economyHistory: nextEconomyHistory,
    monthlyIncome: totalMonthlyIncome,
    monthlyExpense: totalMonthlyExpense,
    monthlyPassiveIncome,
  };

  const nextCash = safeNum(state.cash + cashAfterAutoSave + (effectiveDelta.cash ?? 0));
  const nextSavings = safeNum(
    state.savings + autoSavedAmount + savingsInterest + (effectiveDelta.savings ?? 0),
  );

  const timelineEntry = {
    id: `turn-${state.turn}`,
    age: state.age,
    month: state.month,
    phase: state.phase,
    stageLabel: getStageLabel(state),
    eventTitle: state.currentEvent.title,
    choiceLabel: choice.label,
    summary: choice.summary,
    source,
    category: eventCategory,
    impactScore: computeImpactScore(state.currentEvent, effectiveDelta),
    delta: effectiveDelta,
  };

  const financeAdditions = [];
  if (cashAfterAutoSave !== 0) {
    financeAdditions.push({
      id: `flow-${state.turn}`,
      age: state.age,
      month: state.month,
      label: monthsElapsed === 1 ? 'กระแสเงินสดสุทธิรายเดือน' : 'กระแสเงินสดสุทธิรายปี',
      amount: cashAfterAutoSave,
      account: 'cash' as const,
    });
  }
  if (autoSavedAmount + savingsInterest > 0) {
    financeAdditions.push({
      id: `sav-${state.turn}`,
      age: state.age,
      month: state.month,
      label: `Auto-Save (${state.finance.autoSaveRate}%) + ดอกเบี้ยออมทรัพย์`,
      amount: autoSavedAmount + savingsInterest,
      account: 'savings' as const,
    });
  }
  if (effectiveDelta.cash) {
    financeAdditions.push({
      id: `ev-c-${state.turn}`,
      age: state.age,
      month: state.month,
      label: state.currentEvent.title,
      amount: effectiveDelta.cash,
      account: 'cash' as const,
    });
  }

  const nextNetWorth = getTotalNetWorth({
    cash: nextCash,
    savings: nextSavings,
    finance: nextFinance,
  });

  const lastSnapshot = state.lifeHistory[state.lifeHistory.length - 1];
  const shouldAppendSnapshot =
    !lastSnapshot || lastSnapshot.age !== nextAge || state.currentEvent.isCritical;
  const nextLifeHistory = shouldAppendSnapshot
    ? [
        ...state.lifeHistory,
        {
          age: nextAge,
          label: `${nextAge} ปี`,
          netWorth: nextNetWorth,
          hp: nextStats.hp,
          sanity: nextStats.sanity,
          eventTitle: state.currentEvent.title,
        },
      ].slice(-120)
    : state.lifeHistory;

  const provisional: GameRunState = {
    ...state,
    rngState: rngAfterEcon,
    age: nextAge,
    month: nextMonth,
    phase: nextPhase,
    season: nextSeason,
    turn: state.turn + 1,
    stats: nextStats,
    cash: nextCash,
    savings: nextSavings,
    finance: nextFinance,
    university: uni,
    flags: nextFlags,
    timeline: [timelineEntry, ...state.timeline].slice(0, 120),
    lifeHistory: nextLifeHistory,
    financeLog: [...financeAdditions.reverse(), ...state.financeLog].slice(0, 80),
    unlockedCodexIds,
    currentEvent: null,
    lastPauseReason: null,
  };

  const ending = evaluateEnding(provisional);
  if (ending) {
    return {
      ...provisional,
      isEnded: true,
      endReason: ending.reason,
      endingTitle: ending.title,
      endingId: ending.id,
      currentEvent: null,
    };
  }

  const { event, nextRng, nextUsed } = drawNextStorylet(provisional);
  return {
    ...provisional,
    rngState: nextRng,
    usedEventIds: nextUsed,
    currentEvent: event,
  };
}

export function transferBetweenAccounts(
  state: GameRunState,
  direction: 'deposit' | 'withdraw',
  amount: number,
): GameRunState {
  if (state.isEnded || amount <= 0) return state;

  if (direction === 'deposit') {
    const actual = Math.min(amount, Math.max(0, state.cash));
    if (actual <= 0) return state;
    return {
      ...state,
      cash: safeNum(state.cash - actual),
      savings: safeNum(state.savings + actual),
      financeLog: [
        {
          id: `dep-${Date.now()}`,
          age: state.age,
          month: state.month,
          label: 'โอนเงินสดเข้าบัญชีออมทรัพย์',
          amount: actual,
          account: 'savings' as const,
        },
        ...state.financeLog,
      ].slice(0, 80),
    };
  }

  const actual = Math.min(amount, Math.max(0, state.savings));
  if (actual <= 0) return state;
  return {
    ...state,
    cash: safeNum(state.cash + actual),
    savings: safeNum(state.savings - actual),
    financeLog: [
      {
        id: `wdr-${Date.now()}`,
        age: state.age,
        month: state.month,
        label: 'ถอนออมทรัพย์มาเป็นเงินสด',
        amount: actual,
        account: 'cash' as const,
      },
      ...state.financeLog,
    ].slice(0, 80),
  };
}
