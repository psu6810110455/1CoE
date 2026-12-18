import { Router } from 'express';
import { listTimelineController } from './timeline.controller.js';

export const timelineRouter = Router();

timelineRouter.get('/', listTimelineController);
