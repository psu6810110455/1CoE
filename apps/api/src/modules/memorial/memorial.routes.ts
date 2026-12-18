import { Router } from 'express';
import { validateBody } from '../../common/middleware/validate.js';
import { createMemorialControllers } from './memorial.controller.js';
import type { MemorialRepository } from './memorial.repository.js';
import { CreateMemorialSchema } from './memorial.schema.js';
import { MemorialService } from './memorial.service.js';

export function createMemorialRouter(repository: MemorialRepository): Router {
  const router = Router();
  const service = new MemorialService(repository);
  const controllers = createMemorialControllers(service);

  router.get('/', controllers.list);
  router.post('/', validateBody(CreateMemorialSchema), controllers.create);

  return router;
}
