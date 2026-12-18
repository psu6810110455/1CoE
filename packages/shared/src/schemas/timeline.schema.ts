import { z } from 'zod';

export const TimelineEventSchema = z.object({
  id: z.string().uuid(),
  academicYear: z.number().int().min(1).max(4),
  semester: z.union([z.literal(1), z.literal(2)]),
  week: z.number().int().min(1).max(16),
  title: z.string().min(1).max(100),
  description: z.string().max(500),
  category: z.enum(['academic', 'campus', 'milestone', 'random']),
});

export type TimelineEvent = z.infer<typeof TimelineEventSchema>;
