import { Router } from 'express';
import { GameActionSchema } from '@1coe/shared';
import { validateBody } from '../../common/middleware/validate.js';
import { getGameStateController, performActionController } from './game-engine.controller.js';

export const gameEngineRouter = Router();

gameEngineRouter.get('/state', getGameStateController);
gameEngineRouter.post('/action', validateBody(GameActionSchema), performActionController);
