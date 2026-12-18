import { randomUUID } from 'node:crypto';
import type { FinanceSummary } from '@1coe/shared';

export class FinanceService {
  getSummary(): FinanceSummary {
    return {
      balance: 6500,
      monthlyIncome: 8000,
      monthlyExpense: 1500,
      transactions: [
        {
          id: randomUUID(),
          type: 'income',
          category: 'allowance',
          amount: 8000,
          note: 'Monthly allowance',
          createdAt: new Date().toISOString(),
        },
        {
          id: randomUUID(),
          type: 'expense',
          category: 'food',
          amount: 1500,
          note: 'Canteen and Hat Yai street food',
          createdAt: new Date().toISOString(),
        },
      ],
    };
  }
}
