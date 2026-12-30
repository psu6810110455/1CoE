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
    <div className="rounded-2xl border border-[#DBEAFE] bg-white p-3.5 shadow-sm">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Hammer className="h-4 w-4 text-[#1D4ED8]" />
          <h3 className="text-xs font-bold text-[#0F2942] sm:text-sm">
            Build Catalog (`TechEmpireV1.buildingCatalog`)
          </h3>
        </div>
        {buildTool && (
          <button
            type="button"
            onClick={() => setBuildTool(null)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-[#475569] hover:border-[#FCA5A5] hover:text-[#B91C1C]"
          >
            <X className="h-3 w-3" />
            <span>ยกเลิกการวาง</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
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
              className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                active
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] ring-2 ring-[#1D4ED8]/25'
                  : canAfford
                    ? 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#93C5FD] hover:bg-white'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]/60 opacity-60'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <BuildingPixelSprite
                  type={type}
                  animated={false}
                  className={entry.footprint.w > 1 ? 'h-8 w-16' : 'h-8 w-8'}
                />
                <span className="font-mono-num rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#475569] shadow-2xs">
                  {entry.footprint.w}×{entry.footprint.h}
                </span>
              </div>

              <div className="mt-1.5 text-xs font-bold text-[#0F2942]">{meta.labelTh}</div>
              <div className="font-mono-num text-[11px] font-semibold text-[#B45309]">
                {entry.cost.money}G · 1 AP
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[#0F766E]">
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
