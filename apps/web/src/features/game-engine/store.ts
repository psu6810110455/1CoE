import type { Playstyle } from '@1coe/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  borrowDebtAmount,
  buyInvestmentUnit,
  purchaseAsset,
  purchaseSouthernItem,
  repayDebtAmount,
  sellInvestmentUnit,
} from '../finance/finance-engine';
import {
  applyChoiceToRun,
  createInitialRun,
  detectPauseReason,
  pickChoiceByPolicy,
  transferBetweenAccounts,
} from './engine';
import type {
  AssetId,
  DebtId,
  GameRunState,
  GameSpeed,
  InvestmentId,
  SouthernItemId,
  StoryletChoice,
} from './types';

export type AppStage = 'welcome' | 'origin-reveal' | 'playing' | 'ended';

interface GameStoreState {
  appStage: AppStage;
  playerName: string;
  run: GameRunState;
  speed: GameSpeed;
  autoPlay: boolean;
  playstyle: Playstyle;
  smartAutoPause: boolean;
  setPlayerName: (name: string) => void;
  rollNewOrigin: (seed?: string, playerName?: string) => void;
  beginPlaying: () => void;
  resumeSavedRun: () => void;
  goToWelcome: () => void;
  setSpeed: (speed: GameSpeed) => void;
  toggleAutoPlay: () => void;
  setPlaystyle: (style: Playstyle) => void;
  toggleSmartAutoPause: () => void;
  startNewRun: (seed?: string) => void;
  chooseOption: (choice: StoryletChoice) => void;
  skipToNextEvent: () => void;
  runAutoBatch: (steps: number) => void;
  transferFunds: (direction: 'deposit' | 'withdraw', amount: number) => void;
  setAutoSaveRate: (rate: number) => void;
  buyInvestment: (id: InvestmentId) => void;
  sellInvestment: (id: InvestmentId) => void;
  borrowDebt: (id: DebtId, amount: number) => void;
  repayDebt: (id: DebtId, amount: number) => void;
  buyAsset: (id: AssetId) => void;
  buySouthernItem: (id: SouthernItemId) => void;
  clearPauseReason: () => void;
  loadRunFromCloud: (run: GameRunState, playerName?: string) => void;
}

export const useGameStore = create<GameStoreState>()(
  persist(
    (set) => ({
      appStage: 'welcome',
      playerName: '',
      run: createInitialRun(),
      speed: 0,
      autoPlay: false,
      playstyle: 'trait-driven',
      smartAutoPause: true,

      setPlayerName: (playerName) => set({ playerName }),

      rollNewOrigin: (seed, playerName) =>
        set((state) => ({
          run: createInitialRun(seed),
          playerName: playerName !== undefined ? playerName.trim() : state.playerName,
          appStage: 'origin-reveal',
          speed: 0,
          autoPlay: false,
        })),

      beginPlaying: () =>
        set({
          appStage: 'playing',
          speed: 0,
          autoPlay: false,
        }),

      resumeSavedRun: () =>
        set((state) => ({
          appStage: state.run.isEnded ? 'ended' : 'playing',
          speed: 0,
          autoPlay: false,
        })),

      goToWelcome: () =>
        set({
          appStage: 'welcome',
          speed: 0,
          autoPlay: false,
        }),

      setSpeed: (speed) =>
        set((state) => {
          if (state.appStage !== 'playing') return state;
          return {
            speed,
            autoPlay: speed > 0 ? true : state.autoPlay,
            run: speed > 0 ? { ...state.run, lastPauseReason: null } : state.run,
          };
        }),

      toggleAutoPlay: () =>
        set((state) => {
          if (state.appStage !== 'playing') return state;
          const nextAuto = !state.autoPlay;
          return {
            autoPlay: nextAuto,
            speed: nextAuto && state.speed === 0 ? 1 : nextAuto ? state.speed : 0,
            run: nextAuto ? { ...state.run, lastPauseReason: null } : state.run,
          };
        }),

      setPlaystyle: (playstyle) => set({ playstyle }),

      toggleSmartAutoPause: () => set((state) => ({ smartAutoPause: !state.smartAutoPause })),

      startNewRun: (seed) =>
        set({
          run: createInitialRun(seed),
          appStage: 'origin-reveal',
          speed: 0,
          autoPlay: false,
        }),

      chooseOption: (choice) =>
        set((state) => {
          if (state.appStage !== 'playing') return state;
          const nextRun = applyChoiceToRun(state.run, choice, 'manual');
          return {
            run: nextRun,
            appStage: nextRun.isEnded ? 'ended' : 'playing',
            speed: nextRun.isEnded ? 0 : state.speed,
          };
        }),

      skipToNextEvent: () =>
        set((state) => {
          if (state.appStage !== 'playing' || state.run.isEnded || !state.run.currentEvent) {
            return state;
          }
          const choice = pickChoiceByPolicy(state.run, state.run.currentEvent, state.playstyle);
          const nextRun = applyChoiceToRun(state.run, choice, 'auto');
          const pauseReason = state.smartAutoPause ? detectPauseReason(nextRun) : null;
          return {
            run: pauseReason ? { ...nextRun, lastPauseReason: pauseReason } : nextRun,
            appStage: nextRun.isEnded ? 'ended' : 'playing',
            speed: pauseReason || nextRun.isEnded ? 0 : state.speed,
          };
        }),

      runAutoBatch: (steps) =>
        set((state) => {
          if (
            state.appStage !== 'playing' ||
            state.run.isEnded ||
            !state.autoPlay ||
            state.speed === 0
          ) {
            return state;
          }

          let current = state.run;
          let pausedReason: string | null = null;

          for (let i = 0; i < steps; i += 1) {
            if (current.isEnded || !current.currentEvent) break;
            const choice = pickChoiceByPolicy(current, current.currentEvent, state.playstyle);
            current = applyChoiceToRun(current, choice, 'auto');

            if (current.isEnded) break;
            if (state.smartAutoPause) {
              const reason = detectPauseReason(current);
              if (reason) {
                pausedReason = reason;
                break;
              }
            }
          }

          if (pausedReason || current.isEnded) {
            return {
              run: pausedReason ? { ...current, lastPauseReason: pausedReason } : current,
              appStage: current.isEnded ? 'ended' : 'playing',
              speed: 0,
            };
          }

          return { run: current };
        }),

      transferFunds: (direction, amount) =>
        set((state) => ({
          run: transferBetweenAccounts(state.run, direction, amount),
        })),

      setAutoSaveRate: (rate) =>
        set((state) => ({
          run: {
            ...state.run,
            finance: {
              ...state.run.finance,
              autoSaveRate: Math.max(0, Math.min(50, Math.round(rate))),
            },
          },
        })),

      buyInvestment: (id) => set((state) => ({ run: buyInvestmentUnit(state.run, id) })),

      sellInvestment: (id) => set((state) => ({ run: sellInvestmentUnit(state.run, id) })),

      borrowDebt: (id, amount) =>
        set((state) => ({ run: borrowDebtAmount(state.run, id, amount) })),

      repayDebt: (id, amount) => set((state) => ({ run: repayDebtAmount(state.run, id, amount) })),

      buyAsset: (id) => set((state) => ({ run: purchaseAsset(state.run, id) })),

      buySouthernItem: (id) => set((state) => ({ run: purchaseSouthernItem(state.run, id) })),

      clearPauseReason: () =>
        set((state) => ({
          run: { ...state.run, lastPauseReason: null },
        })),

      loadRunFromCloud: (run, playerName) =>
        set((state) => ({
          run,
          playerName: playerName ?? state.playerName,
          appStage: run.isEnded ? 'ended' : 'playing',
          speed: 0,
          autoPlay: false,
        })),
    }),
    {
      name: '1coe-life-sim-v03',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        playerName: state.playerName,
        run: state.run,
        playstyle: state.playstyle,
        smartAutoPause: state.smartAutoPause,
      }),
    },
  ),
);
