import { z } from 'zod';

export const CodexEntrySchema = z.object({
  id: z.string(),
  term: z.string().min(1),
  thaiMeaning: z.string().min(1),
  pronunciation: z.string().optional(),
  category: z.enum(['slang', 'food', 'place', 'culture']),
  unlocked: z.boolean(),
});

export type CodexEntry = z.infer<typeof CodexEntrySchema>;
