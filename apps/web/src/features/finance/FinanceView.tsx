import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Briefcase,
  CheckCircle2,
  CloudRain,
  CreditCard,
  Home,
  Landmark,
  Package,
  PiggyBank,
  ShoppingBag,
  Sun,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AssetId,
  DebtId,
  GameRunState,
  InvestmentId,
  SouthernItemId,
} from '../game-engine/types';
import {
  ASSET_CATALOG,
  DEBT_CATALOG,
  INVESTMENT_CATALOG,
  SOUTHERN_ITEM_CATALOG,
} from './data/catalog';
import {
  getAssetsValue,
  getMonthlyAssetUpkeep,
  getMonthlyDebtInterest,
  getPortfolioValue,
  getTotalDebt,
  getTotalNetWorth,
} from './finance-engine';

interface FinanceViewProps {
  run: GameRunState;
  onTransfer: (direction: 'deposit' | 'withdraw', amount: number) => void;
  onAutoSaveRateChange: (rate: number) => void;
  onBuyInvestment: (id: InvestmentId) => void;
  onSellInvestment: (id: InvestmentId) => void;
  onBorrowDebt: (id: DebtId, amount: number) => void;
  onRepayDebt: (id: DebtId, amount: number) => void;
  onBuyAsset: (id: AssetId) => void;
  onBuyItem: (id: SouthernItemId) => void;
}

type FinanceSubTab = 'invest' | 'debt' | 'assets' | 'ledger';

export function FinanceView({
  run,
  onTransfer,
  onAutoSaveRateChange,
  onBuyInvestment,
  onSellInvestment,
  onBorrowDebt,
  onRepayDebt,
  onBuyAsset,
  onBuyItem,
}: FinanceViewProps) {
  const [subTab, setSubTab] = useState<FinanceSubTab>('invest');
  const { finance } = run;

  const netWorth = getTotalNetWorth(run);
  const portfolioValue = getPortfolioValue(finance);
  const assetsValue = getAssetsValue(finance);
  const totalDebt = getTotalDebt(finance);
  const monthlyCashflow = finance.monthlyIncome - finance.monthlyExpense;
  const monthlyUpkeep = getMonthlyAssetUpkeep(finance);
  const monthlyInterest = getMonthlyDebtInterest(finance);

  return (
    <section className="animate-fade-in-up space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={<Landmark className="h-4 w-4 text-[#1D4ED8]" />}
          label="Net Worth สุทธิ"
          value={`${netWorth.toLocaleString()} ฿`}
          valueClass={netWorth >= 0 ? 'text-[#0F766E]' : 'text-[#DC2626]'}
        />
        <MetricCard
          icon={<TrendingUp className="h-4 w-4 text-[#0284C7]" />}
          label="Cashflow / เดือน"
          value={`${monthlyCashflow >= 0 ? '+' : ''}${monthlyCashflow.toLocaleString()} ฿`}
          sub={`รับ ${finance.monthlyIncome.toLocaleString()} • จ่าย ${finance.monthlyExpense.toLocaleString()}`}
          valueClass={monthlyCashflow >= 0 ? 'text-[#0F766E]' : 'text-[#DC2626]'}
        />
        <MetricCard
          icon={<Briefcase className="h-4 w-4 text-[#1D4ED8]" />}
          label="พอร์ต + ทรัพย์สิน"
          value={`${(portfolioValue + assetsValue).toLocaleString()} ฿`}
          sub={`Passive +${finance.monthlyPassiveIncome.toLocaleString()} ฿/ด.`}
        />
        <MetricCard
          icon={<CreditCard className="h-4 w-4 text-[#DC2626]" />}
          label="หนี้สินรวม"
          value={`${totalDebt.toLocaleString()} ฿`}
          sub={`ดอกเบี้ย ${monthlyInterest.toLocaleString()} • ดูแล ${monthlyUpkeep.toLocaleString()} ฿/ด.`}
          valueClass={totalDebt > 0 ? 'text-[#DC2626]' : 'text-[#0F2942]'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
              <PiggyBank className="h-4 w-4 text-[#1D4ED8]" />
              <span>เงินสด & ออมทรัพย์</span>
            </span>
            <span className="font-mono-num rounded-md bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-semibold text-[#0F766E]">
              ดอกเบี้ย 3.5%/ปี
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                <Wallet className="h-3.5 w-3.5 text-[#0F766E]" />
                <span>เงินสด</span>
              </div>
              <p
                className={`font-mono-num mt-1 text-base font-bold ${
                  run.cash < 0 ? 'text-[#DC2626]' : 'text-[#0F2942]'
                }`}
              >
                {run.cash.toLocaleString()} ฿
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                <PiggyBank className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>ออมทรัพย์</span>
              </div>
              <p className="font-mono-num mt-1 text-base font-bold text-[#0F2942]">
                {run.savings.toLocaleString()} ฿
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#334155]">Auto-Save อัตโนมัติ</span>
              <span className="font-mono-num font-bold text-[#1D4ED8]">
                {finance.autoSaveRate}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={5}
              value={finance.autoSaveRate}
              onChange={(e) => onAutoSaveRateChange(Number(e.target.value))}
              className="mt-2 w-full accent-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={run.isEnded || run.cash < 5000}
              onClick={() => onTransfer('deposit', 5000)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1] disabled:opacity-40"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              <span>ฝาก 5,000฿</span>
            </button>
            <button
              type="button"
              disabled={run.isEnded || run.savings < 5000}
              onClick={() => onTransfer('withdraw', 5000)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] py-2 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:opacity-40"
            >
              <ArrowUpFromLine className="h-3.5 w-3.5" />
              <span>ถอน 5,000฿</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
              <BarChart3 className="h-4 w-4 text-[#1D4ED8]" />
              <span>เศรษฐกิจภาคใต้: ราคายางพารา & ปาล์มน้ำมัน</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F2942]">
              {run.season === 'monsoon' ? (
                <CloudRain className="h-3 w-3 text-[#0284C7]" />
              ) : (
                <Sun className="h-3 w-3 text-[#B45309]" />
              )}
              <span>
                ยาง {finance.rubberPrice}฿/กก. • ปาล์ม {finance.palmPrice}฿/กก.
              </span>
            </span>
          </div>

          <div className="mt-3 h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={finance.economyHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 10 }} />
                <YAxis yAxisId="left" domain={[35, 105]} tick={{ fill: '#0F766E', fontSize: 10 }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[3, 11]}
                  tick={{ fill: '#1D4ED8', fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #BFDBFE',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: '#0F2942',
                  }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="rubberPrice"
                  name="ยางพารา (฿/กก.)"
                  stroke="#0F766E"
                  strokeWidth={2.2}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="palmPrice"
                  name="ปาล์ม (฿/กก.)"
                  stroke="#1D4ED8"
                  strokeWidth={2.2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-sm">
        <SubTabButton
          active={subTab === 'invest'}
          onClick={() => setSubTab('invest')}
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="พอร์ตลงทุน"
        />
        <SubTabButton
          active={subTab === 'debt'}
          onClick={() => setSubTab('debt')}
          icon={<CreditCard className="h-3.5 w-3.5" />}
          label="หนี้สิน & กยศ."
        />
        <SubTabButton
          active={subTab === 'assets'}
          onClick={() => setSubTab('assets')}
          icon={<ShoppingBag className="h-3.5 w-3.5" />}
          label="ทรัพย์สิน & ของดีใต้"
        />
        <SubTabButton
          active={subTab === 'ledger'}
          onClick={() => setSubTab('ledger')}
          icon={<Wallet className="h-3.5 w-3.5" />}
          label="ประวัติธุรกรรม"
        />
      </div>

      {subTab === 'invest' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {INVESTMENT_CATALOG.map((prod) => {
            const units = finance.investments[prod.id] ?? 0;
            const estMonthly = Math.round(units * prod.unitPrice * prod.monthlyYieldRate);
            return (
              <div
                key={prod.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F2942]">{prod.name}</h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">{prod.description}</p>
                  </div>
                  <span className="shrink-0 rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                    เสี่ยง{prod.risk}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="font-mono-num text-[#334155]">
                    ถืออยู่ <strong className="text-[#0F2942]">{units}</strong> หน่วย (
                    {prod.unitPrice.toLocaleString()}฿/หน่วย)
                  </span>
                  <span className="font-mono-num font-semibold text-[#0F766E]">
                    ~+{estMonthly.toLocaleString()}฿/ด.
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={run.isEnded || run.cash < prod.unitPrice}
                    onClick={() => onBuyInvestment(prod.id)}
                    className="rounded-lg bg-[#1D4ED8] py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-40"
                  >
                    ลงทุนเพิ่ม
                  </button>
                  <button
                    type="button"
                    disabled={run.isEnded || units <= 0}
                    onClick={() => onSellInvestment(prod.id)}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#BFDBFE] hover:text-[#1D4ED8] disabled:opacity-40"
                  >
                    ขายคืน 1 หน่วย
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'debt' && (
        <div className="grid gap-3 sm:grid-cols-3">
          {DEBT_CATALOG.map((debt) => {
            const principal = finance.debts[debt.id] ?? 0;
            return (
              <div
                key={debt.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm"
              >
                <h3 className="text-sm font-bold text-[#0F2942]">{debt.name}</h3>
                <p className="mt-1 text-xs text-[#64748B]">{debt.description}</p>
                <p
                  className={`font-mono-num mt-3 text-lg font-bold ${
                    principal > 0 ? 'text-[#DC2626]' : 'text-[#0F2942]'
                  }`}
                >
                  {principal.toLocaleString()} ฿
                </p>
                <p className="font-mono-num text-[11px] text-[#64748B]">
                  วงเงินสูงสุด {debt.maxPrincipal.toLocaleString()} ฿
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={run.isEnded || principal >= debt.maxPrincipal}
                    onClick={() => onBorrowDebt(debt.id, 10000)}
                    className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] py-1.5 text-xs font-semibold text-[#DC2626] transition hover:bg-[#FEE2E2] disabled:opacity-40"
                  >
                    กู้ 10,000฿
                  </button>
                  <button
                    type="button"
                    disabled={run.isEnded || principal <= 0 || run.cash <= 0}
                    onClick={() => onRepayDebt(debt.id, 10000)}
                    className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA] py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1] disabled:opacity-40"
                  >
                    จ่ายคืน 10,000฿
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'assets' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
              <Home className="h-4 w-4 text-[#1D4ED8]" />
              <span>ทรัพย์สินถาวร (มีค่าดูแลรายเดือน + โบนัสถาวร)</span>
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {ASSET_CATALOG.map((asset) => {
                const owned = finance.assets.includes(asset.id);
                return (
                  <div
                    key={asset.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0F2942]">{asset.name}</p>
                        <p className="mt-0.5 text-xs text-[#64748B]">{asset.description}</p>
                      </div>
                      {owned && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold text-[#1D4ED8]">
                        {asset.price.toLocaleString()} ฿
                      </span>
                      <span className="font-mono-num text-[#64748B]">
                        ค่าดูแล {asset.monthlyUpkeep.toLocaleString()}฿/ด.
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={run.isEnded || owned || run.cash < asset.price}
                      onClick={() => onBuyAsset(asset.id)}
                      className="mt-3 w-full rounded-lg bg-[#1D4ED8] py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E40AF] disabled:bg-[#E2E8F0] disabled:text-[#64748B]"
                    >
                      {owned ? 'เป็นเจ้าของแล้ว' : 'ซื้อทรัพย์สิน'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
              <Package className="h-4 w-4 text-[#0284C7]" />
              <span>คลังไอเทมของดีภาคใต้ (ส่งผลกับทางเลือกในเกม)</span>
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {SOUTHERN_ITEM_CATALOG.map((item) => {
                const owned = finance.items.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0F2942]">{item.name}</p>
                        <p className="mt-0.5 text-xs text-[#0284C7]">{item.effectLabel}</p>
                      </div>
                      {owned && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />}
                    </div>
                    <button
                      type="button"
                      disabled={run.isEnded || owned || run.cash < item.price}
                      onClick={() => onBuyItem(item.id)}
                      className="mt-3 w-full rounded-lg bg-[#1D4ED8] py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E40AF] disabled:bg-[#E2E8F0] disabled:text-[#64748B]"
                    >
                      {owned ? 'พกติดตัวแล้ว' : `ซื้อ (${item.price.toLocaleString()} ฿)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'ledger' && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <h3 className="text-sm font-bold text-[#0F2942]">รายการเคลื่อนไหวล่าสุด</h3>
          <div className="mt-3 divide-y divide-[#E2E8F0]">
            {run.financeLog.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[#0F2942]">{item.label}</p>
                  <p className="text-[11px] text-[#64748B]">
                    อายุ {item.age} ปี • บัญชี {item.account}
                  </p>
                </div>
                <span
                  className={`font-mono-num shrink-0 font-bold ${
                    item.amount >= 0 ? 'text-[#0F766E]' : 'text-[#DC2626]'
                  }`}
                >
                  {item.amount >= 0 ? '+' : ''}
                  {item.amount.toLocaleString()} ฿
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function MetricCard({
  icon,
  label,
  value,
  sub,
  valueClass = 'text-[#0F2942]',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
        {icon}
        <span>{label}</span>
      </div>
      <p className={`font-mono-num mt-2 text-xl font-bold ${valueClass}`}>{value}</p>
      {sub && <p className="font-mono-num mt-1 text-[11px] text-[#64748B]">{sub}</p>}
    </div>
  );
}

function SubTabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? 'bg-[#1D4ED8] text-white'
          : 'text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
