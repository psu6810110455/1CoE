import type { Request, Response } from 'express';
import type { GameActionInput } from '@1coe/shared';
import { ok } from '../../common/utils/response.js';
import { GameEngineService } from './game-engine.service.js';

const gameEngineService = new GameEngineService();

export function getGameStateController(_req: Request, res: Response): void {
  res.json(ok(gameEngineService.getCurrentState()));
}

export function performActionController(req: Request, res: Response): void {
  const updated = gameEngineService.performAction(req.body as GameActionInput);
  res.json(ok(updated));
}
