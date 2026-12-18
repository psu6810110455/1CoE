import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    ALLOWED_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
    STORAGE_MODE: z.enum(['memory', 'firestore']).default('memory'),
    GCP_PROJECT_ID: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    const origins = data.ALLOWED_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (data.NODE_ENV === 'production' && origins.includes('*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ALLOWED_ORIGIN'],
        message: 'Wildcard "*" is not allowed in ALLOWED_ORIGIN during production',
      });
    }
  });

export const env = EnvSchema.parse(process.env);
