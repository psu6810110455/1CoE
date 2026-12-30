import type { TechEmpireV1 } from '@1coe/shared';
import { ArrowDownRight, ArrowUpRight, MousePointerClick, ShoppingCart, Store } from 'lucide-react';
import { useState } from 'react';
import { playPixelSfx } from './pixelAudio';
import { useTechEmpireStore } from './store';

interface MarketPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

const COMMODITY_LABEL: Record<TechEmpireV1.Trade['resource'], string> = {
  rawMaterials: 'วัตถุดิบ (Raw Materials)',
  components: 'ชิ้นส่วน (Components)',
  data: 'ข้อมูล (Data)',
};

const COMMODITY_SHORT: Record<TechEmpireV1.Trade['resource'], string> = {
  rawMaterials: 'วัตถุดิบ',
  components: 'ชิ้นส่วน',
  data: 'ข้อมูล',
};

const COMMODITIES: TechEmpireV1.Trade['resource'][] = ['rawMaterials', 'components', 'data'];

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

  function fillFromQuote(
    res: TechEmpireV1.Trade['resource'],
    quoteSide: TechEmpireV1.Trade['side'],
    qty: number,
    price: number,
  ) {
    playPixelSfx('click', sfxEnabled);
    setResource(res);
    // Match opposite side automatically so the player can fill the quote in 1 click
    setSide(quoteSide === 'sell' ? 'buy' : 'sell');
    setQuantity(qty);
    setUnitPrice(price);
  }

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
    <div className="pt-panel pt-notch pt-panel-grid relative space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center border-2 border-[#0F2942] bg-[#10B981] text-white">
            <Store className="h-4 w-4" />
          </span>
          <h3 className="font-mono-num text-xs font-black tracking-wide text-[#0F2942] uppercase sm:text-sm">
            SHARED MARKET EXCHANGE · ตลาดกลาง
          </h3>
        </div>
        <span className="font-mono-num border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
          คลิกรายการด้านล่างเพื่อเติมราคาอัตโนมัติ · 1 AP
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
              className={`border p-2.5 text-left transition ${
                active
                  ? 'pt-selected-cyan border-2 bg-[#ECFEFF]'
                  : 'border-[#E2E8F0] bg-white hover:border-[#0F2942]'
              }`}
            >
              <div className="text-xs font-black text-[#475569]">
                {COMMODITY_LABEL[item.resource]}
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
        className="pt-card-white grid gap-2.5 p-3 sm:grid-cols-5"
      >
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-black text-[#475569]">สินค้า</label>
          <select
            value={resource}
            onChange={(e) => {
              const nextRes = e.target.value as TechEmpireV1.Trade['resource'];
              setResource(nextRes);
              const marketItem = snapshot.market.prices.find((p) => p.resource === nextRes);
              if (marketItem) setUnitPrice(marketItem.price);
            }}
            className="w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#0F2942]"
          >
            {COMMODITIES.map((val) => (
              <option key={val} value={val}>
                {COMMODITY_LABEL[val]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-black text-[#475569]">ฝั่ง</label>
          <select
            value={side}
            onChange={(e) => setSide(e.target.value as TechEmpireV1.Trade['side'])}
            className="w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-black text-[#0F2942]"
          >
            <option value="buy">ซื้อ (BUY)</option>
            <option value="sell">ขาย (SELL)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-black text-[#475569]">จำนวน</label>
          <input
            type="number"
            min={1}
            max={999}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value) || 1)}
            className="font-mono-num w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-black text-[#0F2942]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-black text-[#475569]">ราคา/หน่วย (G)</label>
          <input
            type="number"
            min={1}
            max={9999}
            value={unitPrice}
            onChange={(e) => setUnitPrice(Number(e.target.value) || 1)}
            className="font-mono-num w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-black text-[#0F2942]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 sm:col-span-5">
          <span className="font-mono-num text-xs font-bold text-[#475569]">
            มูลค่ารวม:{' '}
            <strong className="text-[#1D4ED8]">{(quantity * unitPrice).toLocaleString()}G</strong> ·
            ใช้ 1 AP
          </span>
          <button
            type="submit"
            disabled={isFinished || ap < 1 || pendingAction}
            className={`pt-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black text-white disabled:opacity-45 ${
              side === 'buy' ? 'bg-[#10B981]' : 'bg-[#EF4444]'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>ส่งคำสั่ง {side === 'buy' ? 'ซื้อ (BUY)' : 'ขาย (SELL)'}</span>
          </button>
        </div>
      </form>

      {/* 1-Click Open Orders & NPC Quotes */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-[#0F2942]">
            <span>คำสั่งซื้อขายในห้อง ({snapshot.market.openOrders.length})</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#64748B]">
              <MousePointerClick className="h-3 w-3" />
              คลิกเพื่อจับคู่
            </span>
          </div>
          {snapshot.market.openOrders.length === 0 ? (
            <p className="border border-dashed border-[#CBD5E1] bg-white p-2.5 text-xs font-semibold text-[#64748B]">
              ยังไม่มีคำสั่งค้างในตลาด
            </p>
          ) : (
            <div className="space-y-1.5">
              {snapshot.market.openOrders.map((ord) => (
                <button
                  key={ord.orderId}
                  type="button"
                  onClick={() => fillFromQuote(ord.resource, ord.side, ord.quantity, ord.unitPrice)}
                  className="font-mono-num flex w-full items-center justify-between border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs transition hover:border-[#0F2942] hover:bg-[#ECFEFF]"
                >
                  <span>
                    <strong className={ord.side === 'buy' ? 'text-[#047857]' : 'text-[#B91C1C]'}>
                      {ord.side === 'buy' ? 'รับซื้อ' : 'เสนอขาย'}
                    </strong>{' '}
                    {ord.quantity} {COMMODITY_SHORT[ord.resource]}
                  </span>
                  <span className="font-black text-[#0F2942]">@{ord.unitPrice}G</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-[#0F2942]">
            <span>ตลาดกลาง NPC ({snapshot.market.npcQuotes.length})</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#64748B]">
              <MousePointerClick className="h-3 w-3" />
              คลิกเพื่อเติมฟอร์ม
            </span>
          </div>
          <div className="space-y-1.5">
            {snapshot.market.npcQuotes.map((q) => (
              <button
                key={q.quoteId}
                type="button"
                onClick={() => fillFromQuote(q.resource, q.side, q.quantity, q.unitPrice)}
                className="font-mono-num flex w-full items-center justify-between border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs transition hover:border-[#0F2942] hover:bg-[#ECFEFF]"
              >
                <span>
                  NPC {q.side === 'sell' ? 'ขาย' : 'รับซื้อ'} {q.quantity}{' '}
                  {COMMODITY_SHORT[q.resource]}
                </span>
                <span className="font-black text-[#1D4ED8]">@{q.unitPrice}G</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
