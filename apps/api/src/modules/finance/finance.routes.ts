import { Router } from 'express';
import { getFinanceSummaryController } from './finance.controller.js';

export const financeRouter = Router();

financeRouter.get('/summary', getFinanceSummaryController);
