import type { Request, Response } from 'express';
import type { LoginInput } from '@1coe/shared';
import { ok } from '../../common/utils/response.js';
import { AuthService } from './auth.service.js';

const authService = new AuthService();

export function loginController(req: Request, res: Response): void {
  const profile = authService.login(req.body as LoginInput);
  res.json(ok(profile));
}
