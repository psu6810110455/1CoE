import { TechEmpireV1 } from '@1coe/shared';
import { Building2, ChevronDown, ChevronUp, Coffee, Hammer, X } from 'lucide-react';
import { useState } from 'react';
import { AMENITY_META, useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import { AmenityPixelSprite, BuildingPixelSprite } from './PixelSprites';
import type { AmenityType } from './spriteManifest';
import { BUILDING_META, useTechEmpireStore } from './store';

interface BuildPaletteProps {
  snapshot: TechEmpireV1.Snapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

type DockTab = 'core' | 'amenities';

const CORE_BUILDINGS: TechEmpireV1.Building['type'][] = [
  'office',
  'mine',
  'power_plant',
  'research_lab',
  'factory',
  'data_center',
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

export function BuildPalette({ snapshot, collapsed, onToggleCollapse }: BuildPaletteProps) {
  const buildTool = useTechEmpireStore((s) => s.buildTool);
  const setBuildTool = useTechEmpireStore((s) => s.setBuildTool);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const amenityBuildTool = useCampusLivingStore((s) => s.amenityBuildTool);
  const setAmenityBuildTool = useCampusLivingStore((s) => s.setAmenityBuildTool);

  const [tab, setTab] = useState<DockTab>('core');
  const [hoveredDetail, setHoveredDetail] = useState<string | null>(null);

  const money = snapshot.city.company.resources.money;
  const ap = snapshot.turn.actionPointsRemaining;
  const hasActiveTool = buildTool !== null || amenityBuildTool !== null;

  return (
    <div className="pt-panel pt-notch relative bg-white">
      {/* Slim Dock Header Bar (2 Clear Tabs + Hover Detail + Collapse Toggle) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              onToggleCollapse();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-black text-[#0F2942] hover:text-[#1D4ED8]"
          >
            <Hammer className="h-3.5 w-3.5 text-[#1D4ED8]" />
            <span>คลังก่อสร้าง</span>
            <span className="font-mono-num border border-[#E2E8F0] bg-[#F8FAFC] px-1 text-[9px] font-bold text-[#64748B]">
              B
            </span>
          </button>

          {!collapsed && (
            <div className="flex items-center gap-1 border-l border-[#E2E8F0] pl-2">
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setTab('core');
                }}
                className={`pt-btn-sm inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold ${
                  tab === 'core'
                    ? 'border-[#0F2942] bg-[#0F2942] text-white'
                    : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F2942]'
                }`}
              >
                <Building2 className="h-3 w-3" />
                <span>อาคารหลัก (6)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setTab('amenities');
                }}
                className={`pt-btn-sm inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold ${
                  tab === 'amenities'
                    ? 'border-[#0F2942] bg-[#0F2942] text-white'
                    : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F2942]'
                }`}
              >
                <Coffee className="h-3 w-3" />
                <span>ร้านค้า &amp; พักผ่อน (4)</span>
              </button>
            </div>
          )}
        </div>

        {/* Center/Right: Contextual Hover Detail Strip + Cancel + Collapse */}
        <div className="flex items-center gap-2">
          {!collapsed && hoveredDetail && (
            <span className="hidden max-w-md truncate font-mono-num text-[11px] font-semibold text-[#475569] lg:inline">
              {hoveredDetail}
            </span>
          )}

          {hasActiveTool && (
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setBuildTool(null);
                setAmenityBuildTool(null);
              }}
              className="pt-btn-sm inline-flex items-center gap-1 border-[#EF4444] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-black text-[#B91C1C]"
            >
              <X className="h-3 w-3" />
              <span>ยกเลิก (ESC)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              onToggleCollapse();
            }}
            aria-label={collapsed ? 'กางคลังก่อสร้าง' : 'พับคลังก่อสร้าง'}
            className="pt-btn-sm inline-flex items-center gap-1 bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-bold text-[#475569] hover:text-[#0F2942]"
          >
            {collapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>เปิด</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>พับ</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Compact Cards Row */}
      {!collapsed && (
        <div
          className="px-3 py-2.5"
          onMouseLeave={() => setHoveredDetail(null)}
        >
          {tab === 'core' ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {CORE_BUILDINGS.map((type) => {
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
                const detailLine = `${meta.labelTh}: ผลผลิต ${formatOutput(entry.outputPerTurn)} · Upkeep -${entry.upkeepPerTurn}G/วัน · ${meta.description}`;

                return (
                  <button
                    key={type}
                    type="button"
                    title={detailLine}
                    onMouseEnter={() => setHoveredDetail(detailLine)}
                    onClick={() => {
                      playPixelSfx(blockedReason ? 'error' : 'click', sfxEnabled);
                      setAmenityBuildTool(null);
                      setBuildTool(active ? null : type);
                    }}
                    className={`flex items-center gap-2 border p-2 text-left transition ${
                      active
                        ? 'pt-selected-cyan border-[#06B6D4] bg-[#ECFEFF]'
                        : blockedReason
                          ? 'border-[#E2E8F0] bg-[#F8FAFC] opacity-65'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0F2942] hover:bg-white'
                    }`}
                  >
                    <BuildingPixelSprite
                      type={type}
                      animated={false}
                      className={entry.footprint.w > 1 ? 'h-8 w-14 shrink-0' : 'h-8 w-8 shrink-0'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-black text-[#0F2942]">
                        {meta.labelTh}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-[10px]">
                        <span
                          className={`font-black ${
                            blockedReason ? 'text-[#EF4444]' : 'text-[#1D4ED8]'
                          }`}
                        >
                          {entry.cost.money}G
                        </span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="font-bold text-[#64748B]">
                          {entry.footprint.w}×{entry.footprint.h}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AMENITY_ITEMS.map((type) => {
                const meta = AMENITY_META[type];
                const active = amenityBuildTool === type;
                const detailLine = `${meta.labelTh}: ${meta.description} (วางบนพื้นดิน land · 0 AP)`;

                return (
                  <button
                    key={type}
                    type="button"
                    title={detailLine}
                    onMouseEnter={() => setHoveredDetail(detailLine)}
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setAmenityBuildTool(active ? null : type);
                    }}
                    className={`flex items-center gap-2.5 border p-2 text-left transition ${
                      active
                        ? 'pt-selected-cyan border-[#06B6D4] bg-[#ECFEFF]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0F2942] hover:bg-white'
                    }`}
                  >
                    <AmenityPixelSprite type={type} animated={false} className="h-8 w-8 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-black text-[#0F2942]">
                        {meta.labelTh}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-[10px]">
                        <span className="font-black text-[#10B981]">FREE</span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="font-bold text-[#64748B]">1×1</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
