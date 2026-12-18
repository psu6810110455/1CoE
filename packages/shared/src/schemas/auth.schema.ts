import { z } from 'zod';

export const LoginSchema = z.object({
  studentId: z.string().regex(/^\d{10}$/, 'Student ID must be 10 digits'),
  displayName: z.string().min(2).max(40),
});

export const PlayerProfileSchema = z.object({
  id: z.string().uuid(),
  studentId: z.string(),
  displayName: z.string(),
  cohort: z.string(),
  createdAt: z.string().datetime(),
});

export type LoginInput = z.infer<typeof LoginSchema>;
export type PlayerProfile = z.infer<typeof PlayerProfileSchema>;
