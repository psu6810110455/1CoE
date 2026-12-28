import { Router } from 'express';
import {
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
} from '../../common/middleware/auth.js';
import { validateBody } from '../../common/middleware/validate.js';
import { fail, ok } from '../../common/utils/response.js';
import type { UserRepository } from './auth.repository.js';
import {
  deriveCohort,
  LoginSchema,
  RegisterSchema,
  toPublicUser,
  type LoginInput,
  type RegisterInput,
} from './auth.schema.js';

export function createAuthRouter(userRepo: UserRepository): Router {
  const router = Router();

  router.post('/register', validateBody(RegisterSchema), async (req, res, next) => {
    try {
      const { studentId, displayName, password } = req.body as RegisterInput;
      const existing = await userRepo.findByStudentId(studentId);
      if (existing) {
        res
          .status(409)
          .json(fail('USER_EXISTS', 'รหัสนักศึกษานี้ลงทะเบียนแล้ว กรุณาเข้าสู่ระบบ'));
        return;
      }

      const user = await userRepo.create({
        studentId,
        displayName,
        cohort: deriveCohort(studentId),
        passwordHash: hashPassword(password),
      });

      const token = signAuthToken(user);
      res.status(201).json(ok({ token, user: toPublicUser(user) }));
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', validateBody(LoginSchema), async (req, res, next) => {
    try {
      const { studentId, password } = req.body as LoginInput;
      const user = await userRepo.findByStudentId(studentId);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res
          .status(401)
          .json(fail('INVALID_CREDENTIALS', 'รหัสนักศึกษาหรือรหัสผ่านไม่ถูกต้อง'));
        return;
      }

      await userRepo.touchActive(user.id);
      const token = signAuthToken(user);
      res.status(200).json(ok({ token, user: toPublicUser(user) }));
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const userId = req.authUser?.sub;
      if (!userId) {
        res.status(401).json(fail('UNAUTHORIZED', 'ไม่พบข้อมูลผู้ใช้'));
        return;
      }
      const user = await userRepo.findById(userId);
      if (!user) {
        res.status(404).json(fail('USER_NOT_FOUND', 'ไม่พบบัญชีผู้ใช้นี้'));
        return;
      }
      await userRepo.touchActive(user.id);
      res.status(200).json(ok(toPublicUser(user)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/players', async (_req, res, next) => {
    try {
      const summary = await userRepo.getCommunitySummary(12);
      res.status(200).json(ok(summary));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
