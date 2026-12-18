import type { Request, Response } from 'express';
import { ok } from '../../common/utils/response.js';
import { FinanceService } from './finance.service.js';

const financeService = new FinanceService();

export function getFinanceSummaryController(_req: Request, res: Response): void {
  res.json(ok(financeService.getSummary()));
}
