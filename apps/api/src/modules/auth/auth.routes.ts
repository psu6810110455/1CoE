import { Router } from 'express';
import { LoginSchema } from '@1coe/shared';
import { validateBody } from '../../common/middleware/validate.js';
import { loginController } from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/login', validateBody(LoginSchema), loginController);
