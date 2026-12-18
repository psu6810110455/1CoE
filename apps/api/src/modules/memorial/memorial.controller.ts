import type { Request, Response } from 'express';
import type { CreateMemorialInput } from '@1coe/shared';
import { ok } from '../../common/utils/response.js';
import { MemorialService } from './memorial.service.js';

const memorialService = new MemorialService();

export function listMemorialController(_req: Request, res: Response): void {
  res.json(ok(memorialService.list()));
}

export function createMemorialController(req: Request, res: Response): void {
  const created = memorialService.create(req.body as CreateMemorialInput);
  res.status(201).json(ok(created));
}
