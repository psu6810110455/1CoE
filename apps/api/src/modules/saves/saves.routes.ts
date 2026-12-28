import { Router } from 'express';
import { requireAuth } from '../../common/middleware/auth.js';
import { validateBody } from '../../common/middleware/validate.js';
import { fail, ok } from '../../common/utils/response.js';
import type { SaveRepository } from './saves.repository.js';
import { SlotNameSchema, UpsertSaveSchema, type UpsertSaveInput } from './saves.schema.js';

export function createSavesRouter(saveRepo: SaveRepository): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const userId = req.authUser!.sub;
      const saves = await saveRepo.listByUser(userId);
      res.status(200).json(ok(saves));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:slotName', async (req, res, next) => {
    try {
      const parsedSlot = SlotNameSchema.safeParse(req.params.slotName);
      if (!parsedSlot.success) {
        res.status(400).json(fail('INVALID_SLOT', 'ชื่อช่องเซฟไม่ถูกต้อง'));
        return;
      }
      const save = await saveRepo.getBySlot(req.authUser!.sub, parsedSlot.data);
      if (!save) {
        res.status(404).json(fail('SAVE_NOT_FOUND', 'ไม่พบข้อมูลเซฟในช่องนี้'));
        return;
      }
      res.status(200).json(ok(save));
    } catch (err) {
      next(err);
    }
  });

  router.put('/:slotName', validateBody(UpsertSaveSchema), async (req, res, next) => {
    try {
      const parsedSlot = SlotNameSchema.safeParse(req.params.slotName);
      if (!parsedSlot.success) {
        res.status(400).json(fail('INVALID_SLOT', 'ชื่อช่องเซฟไม่ถูกต้อง'));
        return;
      }
      const saved = await saveRepo.upsert(
        req.authUser!.sub,
        parsedSlot.data,
        req.body as UpsertSaveInput,
      );
      res.status(200).json(ok(saved));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:slotName', async (req, res, next) => {
    try {
      const parsedSlot = SlotNameSchema.safeParse(req.params.slotName);
      if (!parsedSlot.success) {
        res.status(400).json(fail('INVALID_SLOT', 'ชื่อช่องเซฟไม่ถูกต้อง'));
        return;
      }
      const deleted = await saveRepo.deleteSlot(req.authUser!.sub, parsedSlot.data);
      if (!deleted) {
        res.status(404).json(fail('SAVE_NOT_FOUND', 'ไม่พบข้อมูลเซฟที่ต้องการลบ'));
        return;
      }
      res.status(200).json(ok({ deleted: true, slotName: parsedSlot.data }));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
