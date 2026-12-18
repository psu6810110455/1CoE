import { ArrowDownToLine, ArrowUpFromLine, Landmark, PiggyBank, Wallet } from 'lucide-react';
import type { FinanceRecord } from '../game-engine';

interface FinanceViewProps {
  cash: number;
  savings: number;
  records: FinanceRecord[];
  disabled: boolean;
  onTransfer: (direction: 'deposit' | 'withdraw', amount: number) => void;
}

export function FinanceView({ cash, savings, records, disabled, onTransfer }: FinanceViewProps) {
  const netWorth = cash + savings;

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Landmark className="h-4 w-4 text-amber-400" />
            <span>Net Worth</span>
          </div>
          <p
            className={`font-mono-num mt-2 text-2xl font-bold ${
              netWorth >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {netWorth.toLocaleString()} ฿
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Wallet className="h-4 w-4 text-emerald-400" />
            <span>เงินสดหมุนเวียน</span>
          </div>
          <p className="font-mono-num mt-2 text-2xl font-bold text-white">
            {cash.toLocaleString()} ฿
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <PiggyBank className="h-4 w-4 text-amber-400" />
            <span>เงินเก็บ (+3.5%/ปี)</span>
          </div>
          <p className="font-mono-num mt-2 text-2xl font-bold text-white">
            {savings.toLocaleString()} ฿
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <button
          type="button"
          disabled={disabled || cash < 5000}
          onClick={() => onTransfer('deposit', 5000)}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40"
        >
          <ArrowDownToLine className="h-4 w-4" />
          <span>ฝากเงินเก็บ 5,000 ฿</span>
        </button>
        <button
          type="button"
          disabled={disabled || savings < 5000}
          onClick={() => onTransfer('withdraw', 5000)}
          className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
        >
          <ArrowUpFromLine className="h-4 w-4" />
          <span>ถอนเงินเก็บ 5,000 ฿</span>
        </button>
      </div>

      <div className="rounded-2xl border border-zinc-800/90 bg-[#12151b] p-4">
        <h2 className="text-sm font-semibold text-white">รายการเคลื่อนไหวทางการเงิน</h2>
        <div className="mt-3 divide-y divide-zinc-800/80">
          {records.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <div>
                <p className="font-medium text-zinc-200">{item.label}</p>
                <p className="text-[11px] text-zinc-500">
                  อายุ {item.age} ปี • {item.account === 'cash' ? 'เงินสด' : 'เงินเก็บ'}
                </p>
              </div>
              <span
                className={`font-mono-num shrink-0 font-semibold ${
                  item.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {item.amount >= 0 ? '+' : ''}
                {item.amount.toLocaleString()} ฿
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
