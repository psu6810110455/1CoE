import type { Playstyle } from '@1coe/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  applyChoiceToRun,
  createInitialRun,
  detectPauseReason,
  pickChoiceByPolicy,
  transferBetweenAccounts,
} from './engine';
import type { GameRunState, GameSpeed, StoryletChoice } from './types';

interface GameStoreState {
  run: GameRunState;
  speed: GameSpeed;
  autoPlay: boolean;
  playstyle: Playstyle;
  smartAutoPause: boolean;
  setSpeed: (speed: GameSpeed) => void;
  toggleAutoPlay: () => void;
  setPlaystyle: (style: Playstyle) => void;
  toggleSmartAutoPause: () => void;
  startNewRun: (seed?: string) => void;
  chooseOption: (choice: StoryletChoice) => void;
  skipToNextEvent: () => void;
  runAutoBatch: (steps: number) => void;
  transferFunds: (direction: 'deposit' | 'withdraw', amount: number) => void;
  clearPauseReason: () => void;
}

export const useGameStore = create<GameStoreState>()(
  persist(
    (set) => ({
      run: createInitialRun(),
      speed: 0,
      autoPlay: false,
      playstyle: 'trait-driven',
      smartAutoPause: true,

      setSpeed: (speed) =>
        set((state) => ({
          speed,
          autoPlay: speed > 0 ? true : state.autoPlay,
          run: speed > 0 ? { ...state.run, lastPauseReason: null } : state.run,
        })),

      toggleAutoPlay: () =>
        set((state) => {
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
          speed: 0,
          autoPlay: false,
        }),

      chooseOption: (choice) =>
        set((state) => ({
          run: applyChoiceToRun(state.run, choice),
        })),

      skipToNextEvent: () =>
        set((state) => {
          if (state.run.isEnded || !state.run.currentEvent) return state;
          const choice = pickChoiceByPolicy(state.run, state.run.currentEvent, state.playstyle);
          const nextRun = applyChoiceToRun(state.run, choice);
          const pauseReason = state.smartAutoPause ? detectPauseReason(nextRun) : null;
          return {
            run: pauseReason ? { ...nextRun, lastPauseReason: pauseReason } : nextRun,
            speed: pauseReason || nextRun.isEnded ? 0 : state.speed,
          };
        }),

      runAutoBatch: (steps) =>
        set((state) => {
          if (state.run.isEnded || !state.autoPlay || state.speed === 0) {
            return state;
          }

          let current = state.run;
          let pausedReason: string | null = null;

          for (let i = 0; i < steps; i += 1) {
            if (current.isEnded || !current.currentEvent) break;
            const choice = pickChoiceByPolicy(current, current.currentEvent, state.playstyle);
            current = applyChoiceToRun(current, choice);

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
              speed: 0,
            };
          }

          return { run: current };
        }),

      transferFunds: (direction, amount) =>
        set((state) => ({
          run: transferBetweenAccounts(state.run, direction, amount),
        })),

      clearPauseReason: () =>
        set((state) => ({
          run: { ...state.run, lastPauseReason: null },
        })),
    }),
    {
      name: '1coe-life-sim-v02',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        run: state.run,
        playstyle: state.playstyle,
        smartAutoPause: state.smartAutoPause,
      }),
    },
  ),
);
