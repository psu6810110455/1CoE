import { z } from 'zod';

const HTML_TAG_REGEX = /<[^>]*>/;
const SCRIPT_PROTOCOL_REGEX = /javascript:/i;

function safePlainText(min: number, max: number, fieldName: string) {
  return z
    .string()
    .transform((val) => val.trim().replace(/\s+/g, ' '))
    .refine((val) => !HTML_TAG_REGEX.test(val) && !/[<>]/.test(val), {
      message: `${fieldName} must not contain HTML tags`,
    })
    .refine((val) => !SCRIPT_PROTOCOL_REGEX.test(val), {
      message: `${fieldName} contains disallowed content`,
    })
    .refine((val) => val.length >= min && val.length <= max, {
      message: `${fieldName} must be between ${min} and ${max} characters`,
    });
}

export const PlaystyleSchema = z.enum(['safe', 'grind', 'yolo', 'trait-driven']);

export const CreateMemorialSchema = z.object({
  name: safePlainText(1, 40, 'name'),
  age: z.number().int().min(1).max(120),
  province: safePlainText(1, 40, 'province'),
  netWorth: z.number().finite().min(-10000000).max(1000000000),
  seed: safePlainText(3, 32, 'seed').refine((val) => /^[A-Za-z0-9_-]+$/.test(val), {
    message: 'seed contains invalid characters',
  }),
  endingTitle: safePlainText(1, 80, 'endingTitle').default('ตำนาน CoE'),
  playstyle: PlaystyleSchema.default('safe'),
});

export interface MemorialEntry {
  id: string;
  name: string;
  age: number;
  province: string;
  netWorth: number;
  seed: string;
  endingTitle: string;
  playstyle: z.infer<typeof PlaystyleSchema>;
  createdAt: string;
}

export type CreateMemorialInput = z.infer<typeof CreateMemorialSchema>;
