import type { NextFunction, Request, Response } from 'express';
import { ok } from '../../common/utils/response.js';
import type { CreateMemorialInput } from './memorial.schema.js';
import type { MemorialService } from './memorial.service.js';

export function createMemorialControllers(service: MemorialService) {
  return {
    list: async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const entries = await service.list();
        res.json(ok(entries));
      } catch (err) {
        next(err);
      }
    },

    create: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const created = await service.create(req.body as CreateMemorialInput);
        res.status(201).json(ok(created));
      } catch (err) {
        next(err);
      }
    },
  };
}
