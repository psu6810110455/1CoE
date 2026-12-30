import { TechEmpireV1 } from '@1coe/shared';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Coffee,
  Hammer,
  Maximize2,
  Minimize2,
  Shield,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AMENITY_META, DEFENSE_META, useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import { AmenityPixelSprite, BuildingPixelSprite, DefensePixelSprite } from './PixelSprites';
import type { AmenityType, DefenseType } from './spriteManifest';
import { BUILDING_META, useTechEmpireStore } from './store';

interface BuildPaletteProps {
  snapshot: TechEmpireV1.Snapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

type DockTab = 'core' | 'amenities' | 'defenses';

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
  const sessionMode = useTechEmpireStore((s) => s.sessionMode);
  const buildTool = useTechEmpireStore((s) => s.buildTool);
  const setBuildTool = useTechEmpireStore((s) => s.setBuildTool);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const amenityBuildTool = useCampusLivingStore((s) => s.amenityBuildTool);
  const setAmenityBuildTool = useCampusLivingStore((s) => s.setAmenityBuildTool);
  const defenseBuildTool = useCampusLivingStore((s) => s.defenseBuildTool);
  const setDefenseBuildTool = useCampusLivingStore((s) => s.setDefenseBuildTool);

  const [tab, setTab] = useState<DockTab>('core');
  const [expanded, setExpanded] = useState(false);
  const [hoveredDetail, setHoveredDetail] = useState<string | null>(null);

  const money = snapshot.city.company.resources.money;
  const ap = snapshot.turn.actionPointsRemaining;
  const hasActiveDisaster = snapshot.activeEvents.length > 0;
  const activeDisasterType = snapshot.activeEvents[0]?.type;
  const hasActiveTool =
    buildTool !== null || amenityBuildTool !== null || defenseBuildTool !== null;

  return (
    <div className="pt-panel pt-notch relative bg-white">
      {/* Slim Dock Header Bar (3 Clear Tabs + Hover Detail + Expand + Collapse) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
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
            <div className="flex flex-wrap items-center gap-1 border-l border-[#E2E8F0] pl-2">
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
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  setTab('defenses');
                }}
                className={`pt-btn-sm relative inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold ${
                  tab === 'defenses'
                    ? 'border-[#0F2942] bg-[#0F2942] text-[#67E8F9]'
                    : hasActiveDisaster
                      ? 'border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]'
                      : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F2942]'
                }`}
              >
                <Shield className="h-3 w-3" />
                <span>ป้องกันภัย (3)</span>
                {hasActiveDisaster && (
                  <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right: Hover Detail + Cancel + Expand More + Collapse */}
        <div className="flex items-center gap-1.5">
          {!collapsed && !expanded && hoveredDetail && (
            <span className="hidden max-w-sm truncate font-mono-num text-[11px] font-semibold text-[#475569] xl:inline">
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
                setDefenseBuildTool(null);
              }}
              className="pt-btn-sm inline-flex items-center gap-1 border-[#EF4444] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-black text-[#B91C1C]"
            >
              <X className="h-3 w-3" />
              <span>ยกเลิก</span>
            </button>
          )}

          {!collapsed && (
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setExpanded((v) => !v);
              }}
              title={expanded ? 'ย่อขนาดรายการ' : 'ดูรายละเอียดทั้งหมด'}
              className="pt-btn-sm inline-flex items-center gap-1 bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-extrabold text-[#1D4ED8] hover:bg-[#DBEAFE]"
            >
              {expanded ? (
                <>
                  <Minimize2 className="h-3 w-3" />
                  <span>ย่อกลับ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3 w-3" />
                  <span>ดูเพิ่มเติม</span>
                </>
              )}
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

      {/* Scrollable & Expandable Cards Area */}
      {!collapsed && (
        <div
          className={`overflow-y-auto px-3 py-2.5 transition-all ${
            expanded ? 'max-h-[280px]' : 'max-h-[136px]'
          }`}
          onMouseLeave={() => setHoveredDetail(null)}
        >
          {tab === 'core' ? (
            <div
              className={`grid gap-2 ${
                expanded
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              }`}
            >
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
                      setDefenseBuildTool(null);
                      setBuildTool(active ? null : type);
                    }}
                    className={`flex items-start gap-2 border p-2 text-left transition ${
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
                      {expanded && (
                        <>
                          <div className="font-mono-num mt-1 text-[10px] font-bold text-[#10B981]">
                            {formatOutput(entry.outputPerTurn)} · -{entry.upkeepPerTurn}G/วัน
                          </div>
                          <p className="mt-0.5 text-[10px] leading-snug text-[#475569]">
                            {meta.description}
                          </p>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : tab === 'amenities' ? (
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
                    className={`flex items-start gap-2.5 border p-2 text-left transition ${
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
                      {expanded && (
                        <p className="mt-1 text-[10px] leading-snug text-[#475569]">
                          {meta.description}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {DEFENSE_ITEMS.map((type) => {
                const meta = DEFENSE_META[type];
                const active = defenseBuildTool === type;
                const isRecommended = activeDisasterType === meta.counters;
                const lackMoney = sessionMode === 'sandbox' && money < meta.costMoney;
                const detailLine = `${meta.labelTh} (${meta.costMoney}G): ${meta.description}`;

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
                    className={`flex items-start gap-2.5 border p-2 text-left transition ${
                      active
                        ? 'pt-selected-cyan border-[#06B6D4] bg-[#ECFEFF]'
                        : isRecommended
                          ? 'border-[#EF4444] bg-[#FEF2F2] hover:bg-white'
                          : lackMoney
                            ? 'border-[#E2E8F0] bg-[#F8FAFC] opacity-65'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0F2942] hover:bg-white'
                    }`}
                  >
                    <DefensePixelSprite type={type} animated={false} className="h-9 w-9 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-black text-[#0F2942]">
                          {meta.labelTh}
                        </span>
                        {isRecommended && (
                          <span className="shrink-0 bg-[#EF4444] px-1 py-0.5 font-mono-num text-[9px] font-black text-white">
                            แนะนำตอนนี้
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono-num text-[10px]">
                        <span
                          className={`font-black ${
                            lackMoney ? 'text-[#EF4444]' : 'text-[#1D4ED8]'
                          }`}
                        >
                          {meta.costMoney}G
                        </span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="font-bold text-[#10B981]">
                          +{meta.readinessBonus}% READY
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#475569]">
                        {expanded ? meta.description : meta.countersLabelTh}
                      </p>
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
