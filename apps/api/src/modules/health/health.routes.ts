import { Router } from 'express';
import { ok } from '../../common/utils/response.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json(
    ok({
      status: 'healthy',
      service: '@1coe/api',
      uptime: Math.floor(process.uptime()),
    }),
  );
});
