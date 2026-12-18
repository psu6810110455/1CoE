import { randomUUID } from 'node:crypto';
import type { GameActionInput, GameState } from '@1coe/shared';

const initialGameState: GameState = {
  runId: randomUUID(),
  academicYear: 1,
  semester: 1,
  week: 1,
  stats: {
    gpa: 3.5,
    energy: 85,
    stress: 20,
    codingSkill: 30,
    socialScore: 50,
  },
  status: 'active',
};

export class GameEngineService {
  private state: GameState = { ...initialGameState };

  getCurrentState(): GameState {
    return this.state;
  }

  performAction(input: GameActionInput): GameState {
    const nextStats = { ...this.state.stats };
    if (input.actionType === 'study') {
      nextStats.gpa = Math.min(4, Number((nextStats.gpa + 0.05).toFixed(2)));
      nextStats.energy = Math.max(0, nextStats.energy - 15);
      nextStats.stress = Math.min(100, nextStats.stress + 10);
    } else if (input.actionType === 'code_project') {
      nextStats.codingSkill = Math.min(100, nextStats.codingSkill + 8);
      nextStats.energy = Math.max(0, nextStats.energy - 20);
      nextStats.stress = Math.min(100, nextStats.stress + 12);
    } else if (input.actionType === 'rest') {
      nextStats.energy = Math.min(100, nextStats.energy + 25);
      nextStats.stress = Math.max(0, nextStats.stress - 15);
    } else if (input.actionType === 'socialize') {
      nextStats.socialScore = Math.min(100, nextStats.socialScore + 10);
      nextStats.stress = Math.max(0, nextStats.stress - 8);
    }

    const nextWeek = this.state.week < 16 ? this.state.week + 1 : 1;
    this.state = {
      ...this.state,
      week: nextWeek,
      stats: nextStats,
    };
    return this.state;
  }
}
