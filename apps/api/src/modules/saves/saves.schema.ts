import { z } from 'zod';

export const SlotNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/, 'Slot name must be alphanumeric, dash, or underscore');

export const UpsertSaveSchema = z.object({
  seed: z.string().trim().min(3).max(32),
  province: z.string().trim().min(1).max(40),
  age: z.number().int().min(0).max(120),
  turn: z.number().int().min(1).max(10000),
  netWorth: z.number().finite(),
  isEnded: z.boolean().default(false),
  stateJson: z.record(z.string(), z.unknown()),
});

export interface GameSaveSummary {
  id: string;
  slotName: string;
  seed: string;
  province: string;
  age: number;
  turn: number;
  netWorth: number;
  isEnded: boolean;
  updatedAt: string;
}

export interface GameSaveRecord extends GameSaveSummary {
  userId: string;
  stateJson: Record<string, unknown>;
}

export type UpsertSaveInput = z.infer<typeof UpsertSaveSchema>;
