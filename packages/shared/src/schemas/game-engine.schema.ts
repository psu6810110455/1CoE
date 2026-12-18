import { z } from 'zod';

export const PlayerStatsSchema = z.object({
  gpa: z.number().min(0).max(4),
  energy: z.number().int().min(0).max(100),
  stress: z.number().int().min(0).max(100),
  codingSkill: z.number().int().min(0).max(100),
  socialScore: z.number().int().min(0).max(100),
});

export const GameStateSchema = z.object({
  runId: z.string().uuid(),
  academicYear: z.number().int().min(1).max(4),
  semester: z.union([z.literal(1), z.literal(2)]),
  week: z.number().int().min(1).max(16),
  stats: PlayerStatsSchema,
  status: z.enum(['active', 'graduated', 'retired']),
});

export const GameActionSchema = z.object({
  runId: z.string().uuid(),
  actionType: z.enum(['study', 'code_project', 'rest', 'socialize', 'part_time']),
});

export type PlayerStats = z.infer<typeof PlayerStatsSchema>;
export type GameState = z.infer<typeof GameStateSchema>;
export type GameActionInput = z.infer<typeof GameActionSchema>;
