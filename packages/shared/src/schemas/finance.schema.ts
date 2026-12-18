import { z } from 'zod';

export const TransactionCategorySchema = z.enum([
  'allowance',
  'part_time',
  'food',
  'dorm',
  'equipment',
  'activity',
]);

export const TransactionSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(['income', 'expense']),
  category: TransactionCategorySchema,
  amount: z.number().positive(),
  note: z.string().max(120),
  createdAt: z.string().datetime(),
});

export const FinanceSummarySchema = z.object({
  balance: z.number(),
  monthlyIncome: z.number().nonnegative(),
  monthlyExpense: z.number().nonnegative(),
  transactions: z.array(TransactionSchema),
});

export type TransactionCategory = z.infer<typeof TransactionCategorySchema>;
export type Transaction = z.infer<typeof TransactionSchema>;
export type FinanceSummary = z.infer<typeof FinanceSummarySchema>;
