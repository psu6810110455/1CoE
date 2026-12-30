import type { TechEmpireV1 } from '@1coe/shared';
import { ArrowDownRight, ArrowUpRight, ShoppingCart, Store } from 'lucide-react';
import { useState } from 'react';
import { playPixelSfx } from './pixelAudio';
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
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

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
    playPixelSfx('click', sfxEnabled);
    await placeMarketOrder({
      resource,
      side,
      quantity: Math.max(1, Math.round(quantity)),
      unitPrice: Math.max(1, Math.round(unitPrice)),
    });
  }

  return (
    <div className="pt-panel pt-notch pt-panel-grid space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center border-2 border-[#0F2942] bg-[#10B981] text-white">
            <Store className="h-4 w-4" />
          </span>
          <h3 className="font-mono-num text-xs font-black tracking-wide text-[#0F2942] uppercase sm:text-sm">
            SHARED MARKET EXCHANGE
          </h3>
        </div>
        <span className="font-mono-num border border-[#0F2942] bg-white px-2 py-0.5 text-[10px] font-black text-[#475569]">
          PLACE_ORDER · 1 AP
        </span>
      </div>

      {/* Price Ticker */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {snapshot.market.prices.map((item) => {
          const up = item.delta >= 0;
          const active = resource === item.resource;
          return (
            <button
              key={item.resource}
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setResource(item.resource);
                setUnitPrice(item.price);
              }}
              className={`border-2 p-2.5 text-left transition ${
                active
                  ? 'pt-selected-cyan bg-[#ECFEFF]'
                  : 'border-[#0F2942] bg-white shadow-[2px_2px_0_#0F2942] hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="font-mono-num text-[10px] font-black tracking-wider text-[#475569] uppercase">
                {item.resource}
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-mono-num text-base font-black text-[#0F2942]">
                  {item.price}G
                </span>
                <span
                  className={`font-mono-num inline-flex items-center border px-1.5 py-0.5 text-[10px] font-black ${
                    up
                      ? 'border-[#10B981] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  {up ? (
                    <ArrowUpRight className="h-3 w-3" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3" />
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
        className="grid gap-2.5 border-2 border-[#0F2942] bg-white p-3 shadow-[2px_2px_0_#0F2942] sm:grid-cols-5"
      >
        <div className="sm:col-span-2">
          <label className="mb-1 block font-mono-num text-[10px] font-black text-[#475569]">
            สินค้า
          </label>
          <select
            value={resource}
            onChange={(e) => {
              const nextRes = e.target.value as TechEmpireV1.Trade['resource'];
              setResource(nextRes);
              const marketItem = snapshot.market.prices.find((p) => p.resource === nextRes);
              if (marketItem) setUnitPrice(marketItem.price);
            }}
            className="w-full border-2 border-[#0F2942] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#0F2942]"
          >
            {COMMODITIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block font-mono-num text-[10px] font-black text-[#475569]">
            ฝั่ง
          </label>
          <select
            value={side}
            onChange={(e) => setSide(e.target.value as TechEmpireV1.Trade['side'])}
            className="w-full border-2 border-[#0F2942] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-black text-[#0F2942]"
          >
            <option value="buy">ซื้อ (BUY)</option>
            <option value="sell">ขาย (SELL)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block font-mono-num text-[10px] font-black text-[#475569]">
            จำนวน
          </label>
          <input
            type="number"
            min={1}
            max={999}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value) || 1)}
            className="font-mono-num w-full border-2 border-[#0F2942] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-black text-[#0F2942]"
          />
        </div>

        <div>
          <label className="mb-1 block font-mono-num text-[10px] font-black text-[#475569]">
            ราคา/หน่วย (G)
          </label>
          <input
            type="number"
            min={1}
            max={9999}
            value={unitPrice}
            onChange={(e) => setUnitPrice(Number(e.target.value) || 1)}
            className="font-mono-num w-full border-2 border-[#0F2942] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-black text-[#0F2942]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#0F2942] pt-2.5 sm:col-span-5">
          <span className="font-mono-num text-xs font-bold text-[#475569]">
            มูลค่ารวม:{' '}
            <strong className="text-[#D97706]">{(quantity * unitPrice).toLocaleString()}G</strong> ·
            ใช้ 1 AP
          </span>
          <button
            type="submit"
            disabled={isFinished || ap < 1 || pendingAction}
            className={`pt-btn-sm inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black text-white disabled:opacity-45 ${
              side === 'buy' ? 'bg-[#10B981]' : 'bg-[#EF4444]'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>ส่งคำสั่ง {side === 'buy' ? 'ซื้อ (BUY)' : 'ขาย (SELL)'}</span>
          </button>
        </div>
      </form>

      {/* Open Orders & NPC Quotes */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 font-mono-num text-[11px] font-black text-[#0F2942]">
            OPEN ORDERS ({snapshot.market.openOrders.length})
          </div>
          {snapshot.market.openOrders.length === 0 ? (
            <p className="border-2 border-dashed border-[#94A3B8] bg-white p-2.5 text-xs font-semibold text-[#64748B]">
              ยังไม่มีคำสั่งค้างในตลาด
            </p>
          ) : (
            <div className="space-y-1.5">
              {snapshot.market.openOrders.map((ord) => (
                <div
                  key={ord.orderId}
                  className="font-mono-num flex items-center justify-between border-2 border-[#0F2942] bg-white px-2.5 py-1.5 text-xs"
                >
                  <span>
                    <strong className={ord.side === 'buy' ? 'text-[#047857]' : 'text-[#B91C1C]'}>
                      {ord.side.toUpperCase()}
                    </strong>{' '}
                    {ord.quantity} {ord.resource}
                  </span>
                  <span className="font-black text-[#0F2942]">@{ord.unitPrice}G</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-1.5 font-mono-num text-[11px] font-black text-[#0F2942]">
            NPC MARKET MAKER ({snapshot.market.npcQuotes.length})
          </div>
          <div className="space-y-1.5">
            {snapshot.market.npcQuotes.map((q) => (
              <div
                key={q.quoteId}
                className="font-mono-num flex items-center justify-between border-2 border-[#0F2942] bg-white px-2.5 py-1.5 text-xs"
              >
                <span>
                  NPC {q.side.toUpperCase()} {q.quantity} {q.resource}
                </span>
                <span className="font-black text-[#4F46E5]">@{q.unitPrice}G</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
