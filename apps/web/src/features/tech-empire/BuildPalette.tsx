import { TechEmpireV1 } from '@1coe/shared';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { AMENITY_META, DEFENSE_META, useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import {
  AmenityPixelSprite,
  BuildingPixelSprite,
  DefensePixelSprite,
  PixelIcon,
} from './PixelSprites';
import type { AmenityType, DefenseType, UiIconName } from './spriteManifest';
import { BUILDING_META, useTechEmpireStore } from './store';

interface BuildPaletteProps {
  snapshot: TechEmpireV1.Snapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeTab?: DockTab;
  onTabChange?: (tab: DockTab) => void;
}

export type DockTab = 'core' | 'amenities' | 'defenses';

const CORE_BUILDINGS: TechEmpireV1.Building['type'][] = [
  'office',
  'mine',
  'power_plant',
  'research_lab',
  'factory',
  'data_center',
];

const AMENITY_ITEMS: AmenityType[] = ['cafe', 'restaurant', 'tech_mart', 'lounge_park'];

const DEFENSE_ITEMS: DefenseType[] = ['tsunami_wall', 'volcano_shield', 'alien_jammer'];

function formatOutput(output: Partial<TechEmpireV1.ResourceBalances>): string {
  const entries = Object.entries(output).filter(([, v]) => typeof v === 'number' && v !== 0);
  if (entries.length === 0) return '-';
  return entries
    .map(([key, value]) => {
      const labelMap: Record<string, string> = {
        money: 'G',
        rawMaterials: 'วัตถุดิบ',
        energyCapacity: 'พลังงาน',
        researchPoints: 'RP',
        components: 'ชิ้นส่วน',
        data: 'ข้อมูล',
        computeCapacity: 'Compute',
        influence: 'ชื่อเสียง',
      };
      return `+${value} ${labelMap[key] ?? key}`;
    })
    .join(' · ');
}

export function BuildPalette({
  snapshot,
  collapsed,
  onToggleCollapse,
  activeTab,
  onTabChange,
}: BuildPaletteProps) {
  const sessionMode = useTechEmpireStore((s) => s.sessionMode);
  const buildTool = useTechEmpireStore((s) => s.buildTool);
  const setBuildTool = useTechEmpireStore((s) => s.setBuildTool);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const amenityBuildTool = useCampusLivingStore((s) => s.amenityBuildTool);
  const setAmenityBuildTool = useCampusLivingStore((s) => s.setAmenityBuildTool);
  const defenseBuildTool = useCampusLivingStore((s) => s.defenseBuildTool);
  const setDefenseBuildTool = useCampusLivingStore((s) => s.setDefenseBuildTool);

  const [localTab, setLocalTab] = useState<DockTab>('core');
  const [hoveredDetail, setHoveredDetail] = useState<string | null>(null);

  const tab = activeTab ?? localTab;
  const setTab = (next: DockTab) => {
    setLocalTab(next);
    onTabChange?.(next);
  };

  const money = snapshot.city.company.resources.money;
  const ap = snapshot.turn.actionPointsRemaining;
  const hasActiveDisaster = snapshot.activeEvents.length > 0;
  const activeDisasterType = snapshot.activeEvents[0]?.type;
  const hasActiveTool =
    buildTool !== null || amenityBuildTool !== null || defenseBuildTool !== null;

  const tabs: Array<{ id: DockTab; label: string; shortLabel: string; icon: UiIconName; alert?: boolean }> = [
    { id: 'core', label: 'อาคารหลัก', shortLabel: 'อาคาร', icon: 'ico_build' },
    { id: 'amenities', label: 'ร้านค้า & พักผ่อน', shortLabel: 'ร้านค้า', icon: 'ico_cafe' },
    { id: 'defenses', label: 'ป้องกันภัย', shortLabel: 'ป้องกัน', icon: 'ico_shield', alert: hasActiveDisaster },
  ];

  return (
    <div className="px-ui-root relative">
      {/* Floating Dark Pixel Tooltip Bar above the Inventory Dock when hovering a slot */}
      {!collapsed && hoveredDetail && (
        <div className="px-tooltip-dark pointer-events-none absolute -top-10 left-1/2 z-50 max-w-2xl -translate-x-1/2 truncate !border-[6px] !px-3 !py-1 text-[11px] font-semibold text-[#EBF0F5] shadow-[2px_2px_0_#142233]">
          {hoveredDetail}
        </div>
      )}

      {/* Top Folder Tabs Row + Collapse/Cancel Controls */}
      <div className="flex items-end justify-between gap-2 px-1">
        <div className="flex items-end gap-1">
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              onToggleCollapse();
            }}
            className="px-panel-dark flex items-center gap-1 !border-[5px] !px-2 !py-1 text-[11px] font-bold text-white sm:gap-1.5 sm:!px-2.5"
          >
            <PixelIcon name="ico_build" size={14} />
            <span className="hidden sm:inline">คลังก่อสร้าง</span>
            <span className="px-font-pixel hidden bg-[#142233] px-1 text-[9px] text-[#67E8F9] sm:inline">
              B
            </span>
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5 text-[#9EB0C4]" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[#9EB0C4]" />
            )}
          </button>

          {!collapsed &&
            tabs.map((t) => {
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setTab(t.id);
                  }}
                  className={`relative flex items-center gap-1 !border-[5px] !border-b-0 !px-2 !py-1 text-[11px] font-bold transition sm:gap-1.5 sm:!border-[6px] sm:!px-2.5 ${
                    isActive ? 'px-tab-active' : 'px-tab-idle hover:text-white'
                  }`}
                >
                  <PixelIcon name={t.icon} size={13} />
                  <span className="sm:hidden">{t.shortLabel}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                  {t.alert && (
                    <span className="h-2 w-2 border border-[#142233] bg-[#DC2626]" />
                  )}
                </button>
              );
            })}
        </div>

        {hasActiveTool && (
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setBuildTool(null);
              setAmenityBuildTool(null);
              setDefenseBuildTool(null);
            }}
            className="px-btn-danger mb-0.5 !border-[5px] !px-2 !py-0.5 text-[11px]"
          >
            <PixelIcon name="ico_close" size={12} />
            <span>ยกเลิกวาง (ESC)</span>
          </button>
        )}
      </div>

      {/* Single Clean Row of Inventory Build Slots (Zero half-cut cards) */}
      {!collapsed && (
        <div
          className="px-panel-dark !border-[8px] !p-1.5 shadow-[3px_3px_0_#142233]"
          onMouseLeave={() => setHoveredDetail(null)}
        >
          {tab === 'core' ? (
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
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
                const detailLine = `${meta.labelTh} (${entry.cost.money}G · ${entry.footprint.w}×${entry.footprint.h}) — ผลิต ${formatOutput(entry.outputPerTurn)} · ค่าดูแล -${entry.upkeepPerTurn}G/วัน`;

                return (
                  <button
                    key={type}
                    type="button"
                    title={detailLine}
                    onMouseEnter={() => setHoveredDetail(detailLine)}
                    onClick={() => {
                      playPixelSfx(blockedReason ? 'error' : 'click', sfxEnabled);
                      setAmenityBuildTool(null);
                      setDefenseBuildTool(null);
                      setBuildTool(active ? null : type);
                    }}
                    className={`relative flex flex-col items-center justify-between !border-[6px] !px-1.5 !py-1 text-center transition ${
                      active
                        ? 'px-slot-selected'
                        : blockedReason
                          ? 'px-slot opacity-60'
                          : 'px-slot hover:brightness-105'
                    }`}
                  >
                    {/* Top-right Size Badge */}
                    <span className="px-font-pixel absolute top-0.5 right-0.5 bg-[#1E324A] px-1 text-[8px] text-[#EBF0F5]">
                      {entry.footprint.w}×{entry.footprint.h}
                    </span>

                    {/* Centered Pixel Sprite */}
                    <div className="flex h-10 w-full items-center justify-center">
                      <BuildingPixelSprite
                        type={type}
                        animated={false}
                        className={entry.footprint.w > 1 ? 'h-9 w-[72px]' : 'h-9 w-9'}
                      />
                    </div>

                    {/* Bottom Name + Gold Price Tag */}
                    <div className="mt-0.5 flex w-full items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-bold text-[#142233]">
                        {meta.labelTh}
                      </span>
                      <span
                        className={`px-font-num shrink-0 px-1 text-[10px] font-bold ${
                          blockedReason
                            ? 'bg-[#7F1D1D] text-[#FEF3C7]'
                            : 'bg-[#142233] text-[#FBBF24]'
                        }`}
                      >
                        {entry.cost.money}G
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : tab === 'amenities' ? (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {AMENITY_ITEMS.map((type) => {
                const meta = AMENITY_META[type];
                const active = amenityBuildTool === type;
                const detailLine = `${meta.labelTh} (ฟรี · 1×1) — ${meta.description}`;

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
                    className={`relative flex flex-col items-center justify-between !border-[6px] !px-2 !py-1 text-center transition ${
                      active ? 'px-slot-selected' : 'px-slot hover:brightness-105'
                    }`}
                  >
                    <span className="px-font-pixel absolute top-0.5 right-0.5 bg-[#1E324A] px-1 text-[8px] text-[#EBF0F5]">
                      1×1
                    </span>
                    <div className="flex h-10 w-full items-center justify-center">
                      <AmenityPixelSprite type={type} animated={false} className="h-9 w-9" />
                    </div>
                    <div className="mt-0.5 flex w-full items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-bold text-[#142233]">
                        {meta.labelTh}
                      </span>
                      <span className="px-font-num shrink-0 bg-[#14532D] px-1 text-[10px] font-bold text-[#4ADE80]">
                        ฟรี
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {DEFENSE_ITEMS.map((type) => {
                const meta = DEFENSE_META[type];
                const active = defenseBuildTool === type;
                const isRecommended = activeDisasterType === meta.counters;
                const lackMoney = sessionMode === 'sandbox' && money < meta.costMoney;
                const detailLine = `${meta.labelTh} (${meta.costMoney}G · +${meta.readinessBonus}% ป้องกัน) — ${meta.description}`;

                return (
                  <button
                    key={type}
                    type="button"
                    title={detailLine}
                    onMouseEnter={() => setHoveredDetail(detailLine)}
                    onClick={() => {
                      playPixelSfx(lackMoney ? 'error' : 'click', sfxEnabled);
                      setDefenseBuildTool(active ? null : type);
                    }}
                    className={`relative flex items-center gap-2 !border-[6px] !px-2 !py-1 text-left transition ${
                      active
                        ? 'px-slot-selected'
                        : lackMoney
                          ? 'px-slot opacity-60'
                          : 'px-slot hover:brightness-105'
                    }`}
                  >
                    <DefensePixelSprite type={type} animated={false} className="h-10 w-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-bold text-[#142233]">
                          {meta.labelTh}
                        </span>
                        {isRecommended && (
                          <span className="shrink-0 bg-[#DC2626] px-1 text-[9px] font-bold text-white">
                            แนะนำ
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`px-font-num px-1 text-[10px] font-bold ${
                            lackMoney
                              ? 'bg-[#7F1D1D] text-[#FEF3C7]'
                              : 'bg-[#142233] text-[#FBBF24]'
                          }`}
                        >
                          {meta.costMoney}G
                        </span>
                        <span className="px-font-num text-[10px] font-bold text-[#16A34A]">
                          +{meta.readinessBonus}%
                        </span>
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
