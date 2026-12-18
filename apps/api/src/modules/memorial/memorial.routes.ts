import { Router } from 'express';
import { CreateMemorialSchema } from '@1coe/shared';
import { validateBody } from '../../common/middleware/validate.js';
import { createMemorialController, listMemorialController } from './memorial.controller.js';

export const memorialRouter = Router();

memorialRouter.get('/', listMemorialController);
memorialRouter.post('/', validateBody(CreateMemorialSchema), createMemorialController);
