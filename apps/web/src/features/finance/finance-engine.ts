import type {
  AssetId,
  DebtId,
  FinanceState,
  GameRunState,
  InvestmentId,
  SouthernItemId,
} from '../game-engine/types';
import {
  ASSET_CATALOG,
  DEBT_CATALOG,
  INVESTMENT_CATALOG,
  SOUTHERN_ITEM_CATALOG,
} from './data/catalog';

export function safeNum(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

export function createInitialFinanceState(age: number): FinanceState {
  return {
    autoSaveRate: 15,
    investments: {
      'index-fund': 0,
      'tea-roti-shares': 0,
      'rubber-expansion': 0,
      'agritech-startup': 0,
      'snooker-club': 0,
    },
    debts: {
      'student-loan': 0,
      'friend-loan': 0,
      'loan-shark': 0,
    },
    assets: [],
    items: [],
    rubberPrice: 64,
    palmPrice: 6.4,
    economyHistory: [
      {
        label: `อายุ ${age}`,
        age,
        rubberPrice: 64,
        palmPrice: 6.4,
        season: 'monsoon',
      },
    ],
    monthlyIncome: 0,
    monthlyExpense: 0,
    monthlyPassiveIncome: 0,
  };
}

export function getPortfolioValue(finance: FinanceState): number {
  let total = 0;
  for (const prod of INVESTMENT_CATALOG) {
    const units = safeNum(finance.investments[prod.id]);
    const multiplier = prod.commodityLinked ? safeNum(finance.rubberPrice / 64, 1) : 1;
    total += Math.round(units * prod.unitPrice * multiplier);
  }
  return safeNum(total);
}

export function getAssetsValue(finance: FinanceState): number {
  let total = 0;
  for (const assetId of finance.assets) {
    const prod = ASSET_CATALOG.find((a) => a.id === assetId);
    if (prod) total += prod.price;
  }
  return safeNum(total);
}

export function getTotalDebt(finance: FinanceState): number {
  return safeNum(
    safeNum(finance.debts['student-loan']) +
      safeNum(finance.debts['friend-loan']) +
      safeNum(finance.debts['loan-shark']),
  );
}

export function getTotalNetWorth(
  state: Pick<GameRunState, 'cash' | 'savings' | 'finance'>,
): number {
  return safeNum(
    safeNum(state.cash) +
      safeNum(state.savings) +
      getPortfolioValue(state.finance) +
      getAssetsValue(state.finance) -
      getTotalDebt(state.finance),
  );
}

export function getMonthlyAssetUpkeep(finance: FinanceState): number {
  let total = 0;
  for (const assetId of finance.assets) {
    const prod = ASSET_CATALOG.find((a) => a.id === assetId);
    if (prod) total += prod.monthlyUpkeep;
  }
  return safeNum(total);
}

export function getMonthlyPassiveIncome(
  finance: FinanceState,
  season: 'monsoon' | 'summer',
): number {
  let total = 0;
  for (const prod of INVESTMENT_CATALOG) {
    const units = safeNum(finance.investments[prod.id]);
    if (units <= 0) continue;
    let factor = 1;
    if (prod.commodityLinked) {
      const priceFactor = safeNum(finance.rubberPrice / 64, 1);
      const seasonFactor = season === 'monsoon' ? 0.82 : 1.12;
      factor = priceFactor * seasonFactor;
    }
    total += Math.round(units * prod.unitPrice * prod.monthlyYieldRate * factor);
  }
  return safeNum(total);
}

export function getMonthlyDebtInterest(finance: FinanceState): number {
  let total = 0;
  for (const prod of DEBT_CATALOG) {
    const principal = safeNum(finance.debts[prod.id]);
    if (principal > 0) {
      total += Math.round(principal * prod.monthlyInterestRate);
    }
  }
  return safeNum(total);
}

export function getEconomyMultiplier(state: GameRunState): number {
  const isAgriOrigin = state.flags.includes('origin_agri') || state.flags.includes('origin_sea');
  const commodityAvg =
    (safeNum(state.finance.rubberPrice / 64, 1) + safeNum(state.finance.palmPrice / 6.4, 1)) / 2;
  const monsoonDrag = state.season === 'monsoon' && isAgriOrigin ? 0.86 : 1.04;
  return isAgriOrigin ? safeNum(commodityAvg * monsoonDrag, 1) : 1;
}

export function buyInvestmentUnit(state: GameRunState, id: InvestmentId): GameRunState {
  if (state.isEnded) return state;
  const prod = INVESTMENT_CATALOG.find((p) => p.id === id);
  if (!prod || state.cash < prod.unitPrice) return state;

  const nextFinance: FinanceState = {
    ...state.finance,
    investments: {
      ...state.finance.investments,
      [id]: safeNum(state.finance.investments[id]) + 1,
    },
  };

  return {
    ...state,
    cash: safeNum(state.cash - prod.unitPrice),
    finance: {
      ...nextFinance,
      monthlyPassiveIncome: getMonthlyPassiveIncome(nextFinance, state.season),
    },
    financeLog: [
      {
        id: `inv-b-${Date.now()}-${id}`,
        age: state.age,
        month: state.month,
        label: `ลงทุนเพิ่ม: ${prod.name}`,
        amount: -prod.unitPrice,
        account: 'investment' as const,
      },
      ...state.financeLog,
    ].slice(0, 80),
  };
}

export function sellInvestmentUnit(state: GameRunState, id: InvestmentId): GameRunState {
  if (state.isEnded) return state;
  const prod = INVESTMENT_CATALOG.find((p) => p.id === id);
  const owned = safeNum(state.finance.investments[id]);
  if (!prod || owned <= 0) return state;

  const multiplier = prod.commodityLinked ? safeNum(state.finance.rubberPrice / 64, 1) : 1;
  const proceeds = Math.round(prod.unitPrice * multiplier);

  const nextFinance: FinanceState = {
    ...state.finance,
    investments: {
      ...state.finance.investments,
      [id]: owned - 1,
    },
  };

  return {
    ...state,
    cash: safeNum(state.cash + proceeds),
    finance: {
      ...nextFinance,
      monthlyPassiveIncome: getMonthlyPassiveIncome(nextFinance, state.season),
    },
    financeLog: [
      {
        id: `inv-s-${Date.now()}-${id}`,
        age: state.age,
        month: state.month,
        label: `ขายคืน: ${prod.name}`,
        amount: proceeds,
        account: 'investment' as const,
      },
      ...state.financeLog,
    ].slice(0, 80),
  };
}

export function borrowDebtAmount(state: GameRunState, id: DebtId, amount: number): GameRunState {
  if (state.isEnded || amount <= 0) return state;
  const prod = DEBT_CATALOG.find((d) => d.id === id);
  if (!prod) return state;
  const current = safeNum(state.finance.debts[id]);
  const allowed = Math.min(amount, Math.max(0, prod.maxPrincipal - current));
  if (allowed <= 0) return state;

  const nextFlags =
    id === 'loan-shark' && !state.flags.includes('loan_shark_debt')
      ? [...state.flags, 'loan_shark_debt']
      : state.flags;

  return {
    ...state,
    cash: safeNum(state.cash + allowed),
    stats: {
      ...state.stats,
      social: Math.max(0, Math.min(100, state.stats.social + prod.socialPenaltyOnBorrow)),
    },
    flags: nextFlags,
    finance: {
      ...state.finance,
      debts: {
        ...state.finance.debts,
        [id]: current + allowed,
      },
    },
    financeLog: [
      {
        id: `debt-b-${Date.now()}-${id}`,
        age: state.age,
        month: state.month,
        label: `กู้ยืม: ${prod.name}`,
        amount: allowed,
        account: 'debt' as const,
      },
      ...state.financeLog,
    ].slice(0, 80),
  };
}

export function repayDebtAmount(state: GameRunState, id: DebtId, amount: number): GameRunState {
  if (state.isEnded || amount <= 0) return state;
  const prod = DEBT_CATALOG.find((d) => d.id === id);
  if (!prod) return state;
  const current = safeNum(state.finance.debts[id]);
  const pay = Math.min(amount, current, Math.max(0, state.cash));
  if (pay <= 0) return state;

  const remaining = current - pay;
  const nextFlags =
    id === 'loan-shark' && remaining <= 0
      ? state.flags.filter((f) => f !== 'loan_shark_debt')
      : state.flags;

  const socialRestore = id === 'friend-loan' && remaining <= 0 ? 5 : 0;

  return {
    ...state,
    cash: safeNum(state.cash - pay),
    stats: {
      ...state.stats,
      social: Math.min(100, state.stats.social + socialRestore),
    },
    flags: nextFlags,
    finance: {
      ...state.finance,
      debts: {
        ...state.finance.debts,
        [id]: remaining,
      },
    },
    financeLog: [
      {
        id: `debt-r-${Date.now()}-${id}`,
        age: state.age,
        month: state.month,
        label: `ชำระหนี้: ${prod.name}`,
        amount: -pay,
        account: 'debt' as const,
      },
      ...state.financeLog,
    ].slice(0, 80),
  };
}

export function purchaseAsset(state: GameRunState, id: AssetId): GameRunState {
  if (state.isEnded || state.finance.assets.includes(id)) return state;
  const prod = ASSET_CATALOG.find((a) => a.id === id);
  if (!prod || state.cash < prod.price) return state;

  return {
    ...state,
    cash: safeNum(state.cash - prod.price),
    stats: {
      hp: Math.min(100, state.stats.hp + (prod.bonus.hp ?? 0)),
      sanity: Math.min(100, state.stats.sanity + (prod.bonus.sanity ?? 0)),
      tech: Math.min(100, state.stats.tech + (prod.bonus.tech ?? 0)),
      social: Math.min(100, state.stats.social + (prod.bonus.social ?? 0)),
    },
    finance: {
      ...state.finance,
      assets: [...state.finance.assets, id],
    },
    financeLog: [
      {
        id: `ast-${Date.now()}-${id}`,
        age: state.age,
        month: state.month,
        label: `ซื้อทรัพย์สิน: ${prod.name}`,
        amount: -prod.price,
        account: 'cash' as const,
      },
      ...state.financeLog,
    ].slice(0, 80),
  };
}

export function purchaseSouthernItem(state: GameRunState, id: SouthernItemId): GameRunState {
  if (state.isEnded || state.finance.items.includes(id)) return state;
  const prod = SOUTHERN_ITEM_CATALOG.find((item) => item.id === id);
  if (!prod || state.cash < prod.price) return state;

  return {
    ...state,
    cash: safeNum(state.cash - prod.price),
    stats: {
      hp: Math.min(100, state.stats.hp + (prod.bonus.hp ?? 0)),
      sanity: Math.min(100, state.stats.sanity + (prod.bonus.sanity ?? 0)),
      tech: Math.min(100, state.stats.tech + (prod.bonus.tech ?? 0)),
      social: Math.min(100, state.stats.social + (prod.bonus.social ?? 0)),
    },
    finance: {
      ...state.finance,
      items: [...state.finance.items, id],
    },
    financeLog: [
      {
        id: `itm-${Date.now()}-${id}`,
        age: state.age,
        month: state.month,
        label: `ซื้อไอเทมของดีภาคใต้: ${prod.name}`,
        amount: -prod.price,
        account: 'cash' as const,
      },
      ...state.financeLog,
    ].slice(0, 80),
  };
}
