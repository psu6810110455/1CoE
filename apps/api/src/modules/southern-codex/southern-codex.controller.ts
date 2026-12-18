import type { Request, Response } from 'express';
import { ok } from '../../common/utils/response.js';
import { SouthernCodexService } from './southern-codex.service.js';

const southernCodexService = new SouthernCodexService();

export function listCodexController(_req: Request, res: Response): void {
  res.json(ok(southernCodexService.listEntries()));
}
