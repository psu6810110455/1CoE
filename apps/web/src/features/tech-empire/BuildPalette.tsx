import { TechEmpireV1 } from '@1coe/shared';
import { AlertCircle, Coffee, Cpu, Factory, Hammer, Layers, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AMENITY_META, useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import { AmenityPixelSprite, BuildingPixelSprite } from './PixelSprites';
import type { AmenityType } from './spriteManifest';
import { BUILDING_META, useTechEmpireStore } from './store';

interface BuildPaletteProps {
  snapshot: TechEmpireV1.Snapshot;
}

type BuildCategory = 'all' | 'core' | 'tech' | 'amenities';

const CATEGORY_TABS: { id: BuildCategory; label: string; icon: typeof Layers }[] = [
  { id: 'all', label: 'ทั้งหมด (6)', icon: Layers },
  { id: 'core', label: 'อาคารหลัก & พลังงาน', icon: Cpu },
  { id: 'tech', label: 'วิจัย & อุตสาหกรรม', icon: Factory },
  { id: 'amenities', label: 'ร้านค้า & พักผ่อน (4)', icon: Coffee },
];

const BUILDING_ITEMS: { type: TechEmpireV1.Building['type']; category: 'core' | 'tech' }[] = [
  { type: 'office', category: 'core' },
  { type: 'mine', category: 'core' },
  { type: 'power_plant', category: 'core' },
  { type: 'research_lab', category: 'tech' },
  { type: 'factory', category: 'tech' },
  { type: 'data_center', category: 'tech' },
];

const AMENITY_ITEMS: AmenityType[] = ['cafe', 'restaurant', 'tech_mart', 'lounge_park'];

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
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const amenityBuildTool = useCampusLivingStore((s) => s.amenityBuildTool);
  const setAmenityBuildTool = useCampusLivingStore((s) => s.setAmenityBuildTool);

  const [category, setCategory] = useState<BuildCategory>('all');

  const hasActiveTool = buildTool !== null || amenityBuildTool !== null;

  // Press ESC to cancel active building or amenity placement immediately
  useEffect(() => {
    if (!hasActiveTool) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playPixelSfx('click', sfxEnabled);
        setBuildTool(null);
        setAmenityBuildTool(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasActiveTool, setBuildTool, setAmenityBuildTool, sfxEnabled]);

  const money = snapshot.city.company.resources.money;
  const ap = snapshot.turn.actionPointsRemaining;

  const visibleItems =
    category === 'all'
      ? BUILDING_ITEMS
      : category === 'amenities'
        ? []
        : BUILDING_ITEMS.filter((item) => item.category === category);

  return (
    <div className="pt-panel pt-notch pt-panel-grid p-3.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center border-2 border-[#0F2942] bg-[#06B6D4] text-white">
            <Hammer className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-xs font-black tracking-wide text-[#0F2942] uppercase sm:text-sm">
              BUILD CATALOG · 64×64 PIXEL-TECH
            </h3>
            <p className="text-[10px] font-semibold text-[#475569]">
              เลือกอาคารหรือร้านค้าพักผ่อนแล้วคลิกช่องว่างบนแผนที่ · กด ESC เพื่อยกเลิก
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setCategory(tab.id);
                }}
                className={`pt-btn-sm inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold ${
                  active
                    ? tab.id === 'amenities'
                      ? 'bg-[#D97706] text-white'
                      : 'bg-[#0F2942] text-[#67E8F9]'
                    : 'bg-white text-[#475569] hover:bg-[#EFF6FF] hover:text-[#0F2942]'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          {hasActiveTool && (
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setBuildTool(null);
                setAmenityBuildTool(null);
              }}
              className="pt-btn-sm inline-flex items-center gap-1 bg-[#EF4444] px-2.5 py-1 text-[11px] font-black text-white"
            >
              <X className="h-3.5 w-3.5" />
              <span>ยกเลิก (ESC)</span>
            </button>
          )}
        </div>
      </div>

      {category === 'amenities' ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {AMENITY_ITEMS.map((type) => {
            const meta = AMENITY_META[type];
            const active = amenityBuildTool === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setAmenityBuildTool(active ? null : type);
                }}
                className={`relative flex flex-col items-start border-2 p-2.5 text-left transition ${
                  active
                    ? 'pt-selected-cyan bg-[#ECFEFF]'
                    : 'border-[#0F2942] bg-white shadow-[2px_2px_0_#0F2942] hover:-translate-y-0.5 hover:bg-[#FFFBEB]'
                }`}
              >
                <span
                  className="absolute top-0 right-0 left-0 h-1"
                  style={{ backgroundColor: meta.accent }}
                />

                <div className="mt-0.5 flex w-full items-center justify-between gap-1">
                  <AmenityPixelSprite type={type} animated={false} className="h-9 w-9" />
                  <span className="font-mono-num border border-[#0F2942] bg-[#FFFBEB] px-1 py-0.5 text-[10px] font-black text-[#B45309]">
                    1×1
                  </span>
                </div>

                <div className="mt-2 text-xs font-black text-[#0F2942]">{meta.labelTh}</div>
                <div className="font-mono-num inline-flex items-center gap-1 text-[10px] font-black text-[#10B981]">
                  <Sparkles className="h-2.5 w-2.5" />
                  <span>LIVING CAMPUS · 0 AP</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[10px] leading-snug font-medium text-[#475569]">
                  {meta.description}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-6">
          {visibleItems.map(({ type }) => {
            const entry = TechEmpireV1.buildingCatalog[type];
            const meta = BUILDING_META[type];
            const lackMoney = money < entry.cost.money;
            const lackAp = ap < 1;
            const blockedReason = lackAp
              ? 'AP ไม่พอ'
              : lackMoney
                ? `ขาด ${entry.cost.money - money}G`
                : null;
            const active = buildTool === type;

            return (
              <button
                key={type}
                type="button"
                onClick={() => {
                  playPixelSfx(blockedReason ? 'error' : 'click', sfxEnabled);
                  setAmenityBuildTool(null);
                  setBuildTool(active ? null : type);
                }}
                className={`relative flex min-w-[132px] shrink-0 flex-col items-start border-2 p-2.5 text-left transition sm:min-w-0 ${
                  active
                    ? 'pt-selected-cyan bg-[#ECFEFF]'
                    : blockedReason
                      ? 'border-[#94A3B8] bg-[#F8FAFC] opacity-75'
                      : 'border-[#0F2942] bg-white shadow-[2px_2px_0_#0F2942] hover:-translate-y-0.5 hover:bg-[#F8FAFC]'
                }`}
              >
                {/* Top Tech Category Accent Bar */}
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
                  <span className="font-mono-num border border-[#0F2942] bg-[#F1F5F9] px-1 py-0.5 text-[10px] font-black text-[#0F2942]">
                    {entry.footprint.w}×{entry.footprint.h}
                  </span>
                </div>

                <div className="mt-2 text-xs font-black text-[#0F2942]">{meta.labelTh}</div>
                <div className="font-mono-num text-[11px] font-black text-[#D97706]">
                  {entry.cost.money}G · 1 AP
                </div>
                <div className="font-mono-num mt-0.5 text-[10px] font-bold text-[#10B981]">
                  {formatOutput(entry.outputPerTurn)}
                </div>
                <div className="font-mono-num text-[10px] text-[#475569]">
                  Upkeep -{entry.upkeepPerTurn}G/d
                </div>

                {blockedReason && (
                  <div className="mt-1.5 inline-flex items-center gap-1 border border-[#EF4444] bg-[#FEF2F2] px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold text-[#B91C1C]">
                    <AlertCircle className="h-2.5 w-2.5" />
                    <span>{blockedReason}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
