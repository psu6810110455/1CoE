import { Router } from 'express';
import { fail, ok } from '../../common/utils/response.js';
import { TechEmpireError } from './tech-empire.errors.js';
import type { TechEmpireService } from './tech-empire.service.js';

export function createTechEmpireRouter(service: TechEmpireService): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const session = await service.createRoom(req.body, req.headers.authorization);
      res.status(201).json(ok(session));
    } catch (err) {
      if (err instanceof TechEmpireError) {
        res.status(err.statusCode).json(fail(err.code, err.message));
        return;
      }
      next(err);
    }
  });

  router.post('/:roomCode/join', async (req, res, next) => {
    try {
      const { session } = await service.joinRoom(
        req.params.roomCode,
        req.body,
        req.headers.authorization,
      );
      res.status(200).json(ok(session));
    } catch (err) {
      if (err instanceof TechEmpireError) {
        res.status(err.statusCode).json(fail(err.code, err.message));
        return;
      }
      next(err);
    }
  });

  router.get('/:roomId/state', async (req, res, next) => {
    try {
      const state = await service.getRoomState(req.params.roomId, req.headers.authorization);
      res.status(200).json(ok(state));
    } catch (err) {
      if (err instanceof TechEmpireError) {
        res.status(err.statusCode).json(fail(err.code, err.message));
        return;
      }
      next(err);
    }
  });

  return router;
}
