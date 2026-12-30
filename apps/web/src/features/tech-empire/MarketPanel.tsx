import type { TechEmpireV1 } from '@1coe/shared';
import { ArrowDownRight, ArrowUpRight, ShoppingCart, Store } from 'lucide-react';
import { useState } from 'react';
import { useTechEmpireStore } from './store';

interface MarketPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

const COMMODITIES: { value: TechEmpireV1.Trade['resource']; label: string }[] = [
  { value: 'rawMaterials', label: 'Raw Materials (วัตถุดิบ)' },
  { value: 'components', label: 'Components (ชิ้นส่วน)' },
  { value: 'data', label: 'Data (ข้อมูล)' },
];

export function MarketPanel({ snapshot }: MarketPanelProps) {
  const placeMarketOrder = useTechEmpireStore((s) => s.placeMarketOrder);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);

  const [resource, setResource] = useState<TechEmpireV1.Trade['resource']>('rawMaterials');
  const [side, setSide] = useState<TechEmpireV1.Trade['side']>('buy');
  const [quantity, setQuantity] = useState(5);
  const [unitPrice, setUnitPrice] = useState(
    snapshot.market.prices.find((p) => p.resource === 'rawMaterials')?.price ?? 4,
  );

  const isFinished = snapshot.room.status === 'finished';
  const ap = snapshot.turn.actionPointsRemaining;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await placeMarketOrder({
      resource,
      side,
      quantity: Math.max(1, Math.round(quantity)),
      unitPrice: Math.max(1, Math.round(unitPrice)),
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[#0F766E]" />
          <h3 className="text-sm font-bold text-[#0F2942]">ตลาดกลางของห้อง (Shared Market)</h3>
        </div>
        <span className="font-mono-num text-[11px] text-[#64748B]">
          จับคู่ราคาตรงกันข้ามฝั่งในห้อง (PLACE_ORDER)
        </span>
      </div>

      {/* Price Ticker */}
      <div className="grid gap-2 sm:grid-cols-3">
        {snapshot.market.prices.map((item) => {
          const up = item.delta >= 0;
          return (
            <button
              key={item.resource}
              type="button"
              onClick={() => {
                setResource(item.resource);
                setUnitPrice(item.price);
              }}
              className={`rounded-xl border p-2.5 text-left transition ${
                resource === item.resource
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#BFDBFE]'
              }`}
            >
              <div className="text-[11px] font-semibold text-[#64748B]">{item.resource}</div>
              <div className="mt-0.5 flex items-center justify-between">
                <span className="font-mono-num text-sm font-extrabold text-[#0F2942]">
                  {item.price}G
                </span>
                <span
                  className={`font-mono-num inline-flex items-center text-[11px] font-bold ${
                    up ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {up ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )}
                  {up ? `+${item.delta}` : item.delta}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Order Form */}
      <form
        onSubmit={handleSubmit}
        className="grid gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-5"
      >
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-bold text-[#475569]">สินค้า</label>
          <select
            value={resource}
            onChange={(e) => {
              const nextRes = e.target.value as TechEmpireV1.Trade['resource'];
              setResource(nextRes);
              const marketItem = snapshot.market.prices.find((p) => p.resource === nextRes);
              if (marketItem) setUnitPrice(marketItem.price);
            }}
            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F2942]"
          >
            {COMMODITIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#475569]">ฝั่ง</label>
          <select
            value={side}
            onChange={(e) => setSide(e.target.value as TechEmpireV1.Trade['side'])}
            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F2942]"
          >
            <option value="buy">ซื้อ (BUY)</option>
            <option value="sell">ขาย (SELL)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#475569]">จำนวน</label>
          <input
            type="number"
            min={1}
            max={999}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value) || 1)}
            className="font-mono-num w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F2942]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#475569]">ราคา/หน่วย (G)</label>
          <input
            type="number"
            min={1}
            max={9999}
            value={unitPrice}
            onChange={(e) => setUnitPrice(Number(e.target.value) || 1)}
            className="font-mono-num w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F2942]"
          />
        </div>

        <div className="flex items-center justify-between gap-2 sm:col-span-5">
          <span className="font-mono-num text-xs font-semibold text-[#475569]">
            มูลค่ารวม: <strong className="text-[#0F2942]">{quantity * unitPrice}G</strong> · ใช้ 1
            AP
          </span>
          <button
            type="submit"
            disabled={isFinished || ap < 1 || pendingAction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#115E59] disabled:opacity-45"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>ส่งคำสั่ง {side === 'buy' ? 'ซื้อ' : 'ขาย'}</span>
          </button>
        </div>
      </form>

      {/* Open Orders & NPC Quotes */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 text-[11px] font-bold text-[#475569]">
            Open Orders ในห้อง ({snapshot.market.openOrders.length})
          </div>
          {snapshot.market.openOrders.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#CBD5E1] p-2.5 text-xs text-[#64748B]">
              ยังไม่มีคำสั่งค้างในตลาด
            </p>
          ) : (
            <div className="space-y-1.5">
              {snapshot.market.openOrders.map((ord) => (
                <div
                  key={ord.orderId}
                  className="font-mono-num flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                >
                  <span>
                    <strong className={ord.side === 'buy' ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                      {ord.side.toUpperCase()}
                    </strong>{' '}
                    {ord.quantity} {ord.resource}
                  </span>
                  <span className="font-bold text-[#0F2942]">@{ord.unitPrice}G</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-1.5 text-[11px] font-bold text-[#475569]">
            ราคาอ้างอิง NPC Market Maker ({snapshot.market.npcQuotes.length})
          </div>
          <div className="space-y-1.5">
            {snapshot.market.npcQuotes.map((q) => (
              <div
                key={q.quoteId}
                className="font-mono-num flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
              >
                <span>
                  NPC {q.side.toUpperCase()} {q.quantity} {q.resource}
                </span>
                <span className="font-bold text-[#1D4ED8]">@{q.unitPrice}G</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
