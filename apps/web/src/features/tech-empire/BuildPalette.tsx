import { TechEmpireV1 } from '@1coe/shared';
import { Hammer, X } from 'lucide-react';
import { BuildingPixelSprite } from './PixelSprites';
import { BUILDING_META, useTechEmpireStore } from './store';

interface BuildPaletteProps {
  snapshot: TechEmpireV1.Snapshot;
}

const BUILDING_ORDER: TechEmpireV1.Building['type'][] = [
  'office',
  'mine',
  'power_plant',
  'research_lab',
  'factory',
  'data_center',
];

function formatOutput(output: Partial<TechEmpireV1.ResourceBalances>): string {
  const entries = Object.entries(output).filter(([, v]) => typeof v === 'number' && v !== 0);
  if (entries.length === 0) return '-';
  return entries
    .map(([key, value]) => {
      const labelMap: Record<string, string> = {
        money: 'G',
        rawMaterials: 'Mat',
        energyCapacity: 'Energy',
        researchPoints: 'RP',
        components: 'Comp',
        data: 'Data',
        computeCapacity: 'Compute',
        influence: 'Inf',
      };
      return `+${value} ${labelMap[key] ?? key}`;
    })
    .join(', ');
}

export function BuildPalette({ snapshot }: BuildPaletteProps) {
  const buildTool = useTechEmpireStore((s) => s.buildTool);
  const setBuildTool = useTechEmpireStore((s) => s.setBuildTool);

  const money = snapshot.city.company.resources.money;
  const ap = snapshot.turn.actionPointsRemaining;

  return (
    <div className="game-panel rounded-2xl bg-white p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shadow-2xs">
            <Hammer className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-xs font-black text-[#0F2942] sm:text-sm">
              เมนูก่อสร้าง (Build Catalog)
            </h3>
            <p className="text-[10px] font-medium text-[#64748B]">
              เลือกอาคารแล้วแตะช่องสีเขียวว่างบนแผนที่
            </p>
          </div>
        </div>
        {buildTool && (
          <button
            type="button"
            onClick={() => setBuildTool(null)}
            className="inline-flex items-center gap-1 rounded-xl border-2 border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-extrabold text-[#B91C1C] transition hover:bg-[#FEE2E2]"
          >
            <X className="h-3.5 w-3.5" />
            <span>ยกเลิกการวาง</span>
          </button>
        )}
      </div>

      <div className="flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-6">
        {BUILDING_ORDER.map((type) => {
          const entry = TechEmpireV1.buildingCatalog[type];
          const meta = BUILDING_META[type];
          const canAfford = money >= entry.cost.money && ap >= 1;
          const active = buildTool === type;

          return (
            <button
              key={type}
              type="button"
              onClick={() => setBuildTool(active ? null : type)}
              className={`relative flex min-w-[126px] shrink-0 flex-col items-start overflow-hidden rounded-2xl border-2 p-2.5 text-left transition sm:min-w-0 ${
                active
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] shadow-[0_4px_0_#1E3A8A] ring-2 ring-[#60A5FA]/40'
                  : canAfford
                    ? 'border-[#E2E8F0] bg-[#F8FAFC] hover:-translate-y-0.5 hover:border-[#60A5FA] hover:bg-white hover:shadow-sm'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]/60 opacity-55'
              }`}
            >
              {/* Color-coded top stripe */}
              <span
                className="absolute top-0 right-0 left-0 h-1"
                style={{ backgroundColor: meta.accent }}
              />

              <div className="mt-0.5 flex w-full items-center justify-between gap-1">
                <BuildingPixelSprite
                  type={type}
                  animated={false}
                  className={entry.footprint.w > 1 ? 'h-8 w-16' : 'h-8 w-8'}
                />
                <span className="font-mono-num rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-[#475569]">
                  {entry.footprint.w}×{entry.footprint.h}
                </span>
              </div>

              <div className="mt-2 text-xs font-black text-[#0F2942]">{meta.labelTh}</div>
              <div className="font-mono-num text-[11px] font-extrabold text-[#B45309]">
                {entry.cost.money}G · 1 AP
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] font-bold text-[#0F766E]">
                {formatOutput(entry.outputPerTurn)}
              </div>
              <div className="font-mono-num text-[10px] text-[#64748B]">
                Upkeep -{entry.upkeepPerTurn}G/t
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
