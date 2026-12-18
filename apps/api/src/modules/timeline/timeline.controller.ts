import type { Request, Response } from 'express';
import { ok } from '../../common/utils/response.js';
import { TimelineService } from './timeline.service.js';

const timelineService = new TimelineService();

export function listTimelineController(_req: Request, res: Response): void {
  res.json(ok(timelineService.listEvents()));
}
