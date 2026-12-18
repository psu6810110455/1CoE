import { z } from 'zod';

export const PlaystyleSchema = z.enum(['safe', 'grind', 'yolo', 'trait-driven']);

export const MemorialEntrySchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(40),
  age: z.number().int().min(0).max(120),
  province: z.string().trim().min(1).max(60),
  netWorth: z.number().finite().min(-100000000).max(10000000000),
  seed: z.string().trim().min(3).max(32),
  endingTitle: z.string().trim().min(1).max(80).default('ตำนาน CoE'),
  playstyle: PlaystyleSchema.default('safe'),
  createdAt: z.string().datetime(),
});

export const CreateMemorialSchema = MemorialEntrySchema.omit({
  id: true,
  createdAt: true,
});

export type Playstyle = z.infer<typeof PlaystyleSchema>;
export type MemorialEntry = z.infer<typeof MemorialEntrySchema>;
export type CreateMemorialInput = z.infer<typeof CreateMemorialSchema>;
