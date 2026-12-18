import { Router } from 'express';
import { ok } from '../../common/utils/response.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.status(200).json(
    ok({
      status: 'ok',
      service: 'coe-life-api',
    }),
  );
});
