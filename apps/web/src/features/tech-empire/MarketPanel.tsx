import type { TechEmpireV1 } from '@1coe/shared';
import { ArrowDownRight, ArrowUpRight, MousePointerClick } from 'lucide-react';
import { useState } from 'react';
import { playPixelSfx } from './pixelAudio';
import { PixelIcon } from './PixelSprites';
import type { UiIconName } from './spriteManifest';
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

const COMMODITY_ICON: Record<TechEmpireV1.Trade['resource'], UiIconName> = {
  rawMaterials: 'ico_material',
  components: 'ico_component',
  data: 'ico_data',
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
    <div className="px-ui-root space-y-3">
      {/* Dark Pixel Header */}
      <div className="px-panel-dark flex flex-wrap items-center justify-between gap-2 !border-[8px] !px-3.5 !py-2 shadow-[3px_3px_0_#142233]">
        <div className="flex items-center gap-2">
          <PixelIcon name="ico_market" size={18} />
          <h3 className="text-sm font-bold text-white">ตลาดกลางสินค้า (Shared Market)</h3>
        </div>
        <span className="text-[11px] font-semibold text-[#67E8F9]">
          คลิกรายการด้านล่างเพื่อเติมราคาอัตโนมัติ · 1 AP
        </span>
      </div>

      {/* Main Light Pixel Panel */}
      <div className="px-panel-light space-y-3.5 !border-[10px] !p-4 shadow-[4px_4px_0_#142233]">
        {/* Price Ticker Slots */}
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
                className={`!border-[6px] !p-2.5 text-left transition ${
                  active ? 'px-slot-selected' : 'px-slot hover:brightness-105'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#334155]">
                  <PixelIcon name={COMMODITY_ICON[item.resource]} size={15} />
                  <span>{COMMODITY_LABEL[item.resource]}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="px-font-num text-base font-bold text-[#142233]">
                    {item.price}G
                  </span>
                  <span
                    className={`px-font-num inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold ${
                      up ? 'bg-[#14532D] text-[#4ADE80]' : 'bg-[#7F1D1D] text-[#FEF3C7]'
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
        <form onSubmit={handleSubmit} className="px-slot grid gap-2.5 !border-[6px] !p-3 sm:grid-cols-5">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-[#334155]">สินค้า</label>
            <select
              value={resource}
              onChange={(e) => {
                const nextRes = e.target.value as TechEmpireV1.Trade['resource'];
                setResource(nextRes);
                const marketItem = snapshot.market.prices.find((p) => p.resource === nextRes);
                if (marketItem) setUnitPrice(marketItem.price);
              }}
              className="w-full border-2 border-[#9EB0C4] bg-white px-2.5 py-1.5 text-xs font-bold text-[#142233]"
            >
              {COMMODITIES.map((val) => (
                <option key={val} value={val}>
                  {COMMODITY_LABEL[val]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#334155]">ฝั่ง</label>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setSide('buy');
                }}
                className={`!border-[4px] !py-1 text-[11px] ${
                  side === 'buy' ? 'px-btn-blue' : 'px-btn-light'
                }`}
              >
                ซื้อ
              </button>
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setSide('sell');
                }}
                className={`!border-[4px] !py-1 text-[11px] ${
                  side === 'sell' ? 'px-btn-danger' : 'px-btn-light'
                }`}
              >
                ขาย
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#334155]">จำนวน</label>
            <input
              type="number"
              min={1}
              max={999}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value) || 1)}
              className="px-font-num w-full border-2 border-[#9EB0C4] bg-white px-2.5 py-1.5 text-xs font-bold text-[#142233]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#334155]">ราคา/หน่วย (G)</label>
            <input
              type="number"
              min={1}
              max={9999}
              value={unitPrice}
              onChange={(e) => setUnitPrice(Number(e.target.value) || 1)}
              className="px-font-num w-full border-2 border-[#9EB0C4] bg-white px-2.5 py-1.5 text-xs font-bold text-[#142233]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#D4DDE7] pt-2.5 sm:col-span-5">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#334155]">
              <PixelIcon name="ico_gold" size={14} />
              <span>
                มูลค่ารวม:{' '}
                <strong className="px-font-num text-[#142233]">
                  {(quantity * unitPrice).toLocaleString()}G
                </strong>{' '}
                · ใช้ 1 AP
              </span>
            </span>
            <button
              type="submit"
              disabled={isFinished || ap < 1 || pendingAction}
              className={`!border-[6px] !px-4 !py-1 text-xs ${
                side === 'buy' ? 'px-btn-gold' : 'px-btn-danger'
              }`}
            >
              <PixelIcon name="ico_market" size={14} />
              <span>ส่งคำสั่ง{side === 'buy' ? 'ซื้อ (BUY)' : 'ขาย (SELL)'}</span>
            </button>
          </div>
        </form>

        {/* 1-Click Open Orders & NPC Quotes */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#142233]">
              <span>คำสั่งซื้อขายในห้อง ({snapshot.market.openOrders.length})</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-[#475569]">
                <MousePointerClick className="h-3 w-3" />
                คลิกเพื่อจับคู่
              </span>
            </div>
            {snapshot.market.openOrders.length === 0 ? (
              <div className="px-slot !border-[5px] !p-2.5 text-xs font-semibold text-[#475569]">
                ยังไม่มีคำสั่งค้างในตลาด
              </div>
            ) : (
              <div className="space-y-1.5">
                {snapshot.market.openOrders.map((ord) => (
                  <button
                    key={ord.orderId}
                    type="button"
                    onClick={() =>
                      fillFromQuote(ord.resource, ord.side, ord.quantity, ord.unitPrice)
                    }
                    className="px-slot flex w-full items-center justify-between !border-[5px] !px-2.5 !py-1.5 text-xs hover:brightness-105"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <PixelIcon name={COMMODITY_ICON[ord.resource]} size={14} />
                      <strong className={ord.side === 'buy' ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                        {ord.side === 'buy' ? 'รับซื้อ' : 'เสนอขาย'}
                      </strong>{' '}
                      <span className="px-font-num font-bold text-[#142233]">
                        {ord.quantity} {COMMODITY_SHORT[ord.resource]}
                      </span>
                    </span>
                    <span className="px-font-num bg-[#142233] px-1.5 py-0.5 text-[11px] font-bold text-[#FBBF24]">
                      @{ord.unitPrice}G
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#142233]">
              <span>ตลาดกลาง NPC ({snapshot.market.npcQuotes.length})</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-[#475569]">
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
                  className="px-slot flex w-full items-center justify-between !border-[5px] !px-2.5 !py-1.5 text-xs hover:brightness-105"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <PixelIcon name={COMMODITY_ICON[q.resource]} size={14} />
                    <span className="font-bold text-[#142233]">
                      NPC {q.side === 'sell' ? 'ขาย' : 'รับซื้อ'} {q.quantity}{' '}
                      {COMMODITY_SHORT[q.resource]}
                    </span>
                  </span>
                  <span className="px-font-num bg-[#142233] px-1.5 py-0.5 text-[11px] font-bold text-[#67E8F9]">
                    @{q.unitPrice}G
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
