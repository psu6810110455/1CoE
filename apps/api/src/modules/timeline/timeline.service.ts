import { randomUUID } from 'node:crypto';
import type { TimelineEvent } from '@1coe/shared';

export class TimelineService {
  listEvents(): TimelineEvent[] {
    return [
      {
        id: randomUUID(),
        academicYear: 1,
        semester: 1,
        week: 1,
        title: 'First Day at CoE PSU',
        description: 'Orientation at the Computer Engineering building and first lab setup.',
        category: 'milestone',
      },
      {
        id: randomUUID(),
        academicYear: 1,
        semester: 1,
        week: 4,
        title: 'First Programming Lab Deadline',
        description: 'Late-night debugging session with coursemates before the Friday cutoff.',
        category: 'academic',
      },
    ];
  }
}
