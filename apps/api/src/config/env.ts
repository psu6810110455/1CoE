import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    ALLOWED_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
    STORAGE_MODE: z.enum(['memory', 'firestore', 'postgres']).default('memory'),
    DATABASE_URL: z.string().trim().optional(),
    REDIS_URL: z.string().trim().min(1).optional(),
    GCP_PROJECT_ID: z.string().trim().optional(),
    AUTH_SECRET: z.string().trim().min(16).default('dev_only_1coe_auth_secret_change_me'),
    CLOUD_PROVIDER: z.string().trim().min(1).default('local'),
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
    if (data.STORAGE_MODE === 'postgres' && !data.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required when STORAGE_MODE=postgres',
      });
    }
    if (
      data.NODE_ENV === 'production' &&
      data.AUTH_SECRET === 'dev_only_1coe_auth_secret_change_me'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AUTH_SECRET'],
        message: 'AUTH_SECRET must be set to a strong secret in production',
      });
    }
  });

export const env = EnvSchema.parse(process.env);
