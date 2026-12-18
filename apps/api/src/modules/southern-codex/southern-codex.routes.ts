import { Router } from 'express';
import { listCodexController } from './southern-codex.controller.js';

export const southernCodexRouter = Router();

southernCodexRouter.get('/', listCodexController);
