import { TechEmpireV1 } from '@1coe/shared';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRightToLine,
  CheckCircle2,
  Coffee,
  Footprints,
  Grid3X3,
  Hammer,
  MessageSquare,
  Moon,
  PauseCircle,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { playPixelSfx } from './pixelAudio';
import {
  BuildingPixelSprite,
  DisasterOverlaySprite,
  NpcPixelSprite,
  TerrainPixelSprite,
} from './PixelSprites';
import { getBuildingSprite, getTerrainSprite, getTileAnimDelayMs } from './spriteManifest';
import {
  BUILDING_META,
  checkBuildingPlacement,
  type FloatingFeedback,
  getMapExpansionCost,
  MAP_MAX_HEIGHT,
  MAP_MAX_WIDTH,
  useTechEmpireStore,
} from './store';

interface CityGridCanvasProps {
  snapshot: TechEmpireV1.Snapshot;
}

const STATUS_BADGE: Record<
  TechEmpireV1.Building['status'],
  { label: string; icon: typeof CheckCircle2; cls: string }
> = {
  active: {
    label: 'ACTIVE',
    icon: CheckCircle2,
    cls: 'bg-[#ECFDF5] text-[#047857] border-[#10B981]',
  },
  construction: {
    label: 'BUILD',
    icon: Hammer,
    cls: 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]',
  },
  paused: {
    label: 'PAUSED',
    icon: PauseCircle,
    cls: 'bg-[#F1F5F9] text-[#475569] border-[#64748B]',
  },
  damaged: {
    label: 'DAMAGED',
    icon: AlertTriangle,
    cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#EF4444]',
  },
  repair: {
    label: 'REPAIR',
    icon: Wrench,
    cls: 'bg-[#ECFEFF] text-[#0E7490] border-[#06B6D4]',
  },
};

const EMPLOYEE_STATE_META: Record<
  TechEmpireV1.Employee['state'],
  { label: string; icon: typeof Wrench; badgeCls: string }
> = {
  working: {
    label: 'กำลังทำงาน',
    icon: Wrench,
    badgeCls: 'bg-[#10B981] text-white border-[#0F2942]',
  },
  commuting: {
    label: 'กำลังเดินทาง',
    icon: Footprints,
    badgeCls: 'bg-[#06B6D4] text-white border-[#0F2942]',
  },
  resting: {
    label: 'พักเบรก',
    icon: Coffee,
    badgeCls: 'bg-[#F59E0B] text-white border-[#0F2942]',
  },
  evacuating: {
    label: 'อพยพด่วน',
    icon: AlertTriangle,
    badgeCls: 'bg-[#EF4444] text-white border-[#0F2942]',
  },
};

const FLOAT_TONE_CLS: Record<FloatingFeedback['tone'], string> = {
  amber: 'bg-[#F59E0B] text-[#0F2942] border-[#0F2942]',
  cyan: 'bg-[#06B6D4] text-white border-[#0F2942]',
  emerald: 'bg-[#10B981] text-white border-[#0F2942]',
  indigo: 'bg-[#4F46E5] text-white border-[#0F2942]',
  rose: 'bg-[#EF4444] text-white border-[#0F2942]',
};

const BASE_TILE_PX = 96;

export function CityGridCanvas({ snapshot }: CityGridCanvasProps) {
  const sessionMode = useTechEmpireStore((s) => s.sessionMode);
  const selectedTile = useTechEmpireStore((s) => s.selectedTile);
  const selectedBuildingId = useTechEmpireStore((s) => s.selectedBuildingId);
  const selectedEmployeeId = useTechEmpireStore((s) => s.selectedEmployeeId);
  const buildTool = useTechEmpireStore((s) => s.buildTool);
  const zoom = useTechEmpireStore((s) => s.zoom);
  const showCoords = useTechEmpireStore((s) => s.showCoords);
  const showEmotes = useTechEmpireStore((s) => s.showEmotes);
  const timeOfDay = useTechEmpireStore((s) => s.timeOfDay);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
  const focusedTarget = useTechEmpireStore((s) => s.focusedTarget);
  const floatingTexts = useTechEmpireStore((s) => s.floatingTexts);

  const selectTile = useTechEmpireStore((s) => s.selectTile);
  const selectBuilding = useTechEmpireStore((s) => s.selectBuilding);
  const selectEmployee = useTechEmpireStore((s) => s.selectEmployee);
  const placeBuilding = useTechEmpireStore((s) => s.placeBuilding);
  const expandMapLocal = useTechEmpireStore((s) => s.expandMapLocal);
  const setZoom = useTechEmpireStore((s) => s.setZoom);
  const toggleCoords = useTechEmpireStore((s) => s.toggleCoords);
  const toggleEmotes = useTechEmpireStore((s) => s.toggleEmotes);
  const cycleTimeOfDay = useTechEmpireStore((s) => s.cycleTimeOfDay);
  const toggleSfx = useTechEmpireStore((s) => s.toggleSfx);

  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  const [animTick, setAnimTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAnimTick((prev) => (prev + 1) % 120);
    }, 850);
    return () => window.clearInterval(timer);
  }, []);

  const { map, buildings, employees } = snapshot.city;
  const tileSize = Math.round(BASE_TILE_PX * zoom);

  const tileLookup = useMemo(() => {
    const lookup = new Map<string, TechEmpireV1.City['map']['tiles'][number]>();
    for (const tile of map.tiles) {
      lookup.set(`${tile.x},${tile.y}`, tile);
    }
    return lookup;
  }, [map.tiles]);

  const roadTiles = useMemo(
    () => map.tiles.filter((t) => t.terrain === 'road'),
    [map.tiles],
  );

  const buildingMap = useMemo(
    () => new Map(buildings.map((b) => [b.buildingId, b])),
    [buildings],
  );

  const disasterByTile = useMemo(() => {
    const lookup = new Map<string, TechEmpireV1.Snapshot['activeEvents'][number]['type']>();
    for (const ev of snapshot.activeEvents) {
      for (const pos of ev.affectedTiles ?? []) {
        lookup.set(`${pos.x},${pos.y}`, ev.type);
      }
    }
    return lookup;
  }, [snapshot.activeEvents]);

  const hoverPlacement = useMemo(() => {
    if (!buildTool || !hoveredTile) return null;
    const entry = TechEmpireV1.buildingCatalog[buildTool];
    const check = checkBuildingPlacement(snapshot, buildTool, hoveredTile.x, hoveredTile.y);
    return {
      x: hoveredTile.x,
      y: hoveredTile.y,
      w: entry.footprint.w,
      h: entry.footprint.h,
      ...check,
    };
  }, [buildTool, hoveredTile, snapshot]);

  const npcPositions = useMemo(() => {
    return employees.map((emp, idx) => {
      const targetBuilding =
        (emp.targetBuildingId ? buildingMap.get(emp.targetBuildingId) : undefined) ??
        (emp.assignedBuildingId ? buildingMap.get(emp.assignedBuildingId) : undefined) ??
        buildings[0];

      const anchorX = targetBuilding
        ? targetBuilding.x + targetBuilding.footprint.w * 0.5
        : 0.5;
      const anchorY = targetBuilding
        ? targetBuilding.y + targetBuilding.footprint.h * 0.5
        : 0.5;

      let pxX = anchorX;
      let pxY = anchorY;

      if (emp.state === 'commuting' || emp.state === 'evacuating') {
        if (roadTiles.length > 0) {
          const roadNode = roadTiles[(animTick + idx * 2) % roadTiles.length];
          const phase = (animTick + idx) % 3;
          if (phase === 0) {
            pxX = roadNode.x + 0.5;
            pxY = roadNode.y + 0.5;
          } else if (phase === 1) {
            pxX = (roadNode.x + 0.5 + anchorX) / 2;
            pxY = (roadNode.y + 0.5 + anchorY) / 2;
          } else {
            pxX = anchorX + (emp.state === 'evacuating' ? -0.22 : 0.18);
            pxY = anchorY + 0.28;
          }
        } else {
          pxX = anchorX + Math.sin((animTick + idx) * 0.9) * 0.3;
          pxY = anchorY + 0.28;
        }
      } else if (emp.state === 'working') {
        const offsetAngle = (idx * 1.7 + (animTick % 2) * 0.4) % (Math.PI * 2);
        pxX = anchorX + Math.cos(offsetAngle) * 0.22;
        pxY = anchorY + 0.26 + Math.sin(offsetAngle) * 0.08;
      } else {
        pxX = anchorX - 0.26 + (idx % 2) * 0.15;
        pxY = anchorY + 0.3;
      }

      return {
        employee: emp,
        leftPx: Math.max(18, Math.min(map.width * tileSize - 18, pxX * tileSize)),
        topPx: Math.max(18, Math.min(map.height * tileSize - 18, pxY * tileSize)),
      };
    });
  }, [employees, buildingMap, buildings, roadTiles, animTick, map.width, map.height, tileSize]);

  const npcSizePx = Math.max(28, Math.round(tileSize * 0.42));
  const expandCost = getMapExpansionCost(map);
  const canAffordExpand =
    snapshot.room.status !== 'finished' &&
    snapshot.turn.actionPointsRemaining >= 1 &&
    snapshot.city.company.resources.money >= expandCost;

  const TimeIcon = timeOfDay === 'day' ? Sun : timeOfDay === 'evening' ? Sunset : Moon;
  const timeOverlayCls =
    timeOfDay === 'day'
      ? 'pt-time-day'
      : timeOfDay === 'evening'
        ? 'pt-time-evening'
        : 'pt-time-night';

  return (
    <div className="pt-panel pt-notch bg-white">
      {/* Pixel-Tech Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] bg-[#F1F5F9] px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num text-xs font-black tracking-wide text-[#0F2942]">
            CAMPUS GRID ({map.width}×{map.height})
          </span>
          <span className="font-mono-num border border-[#0F2942] bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#4F46E5]">
            {buildings.length} BLDG · {employees.length} NPC
          </span>
          {buildTool && (
            <span className="border border-[#0F2942] bg-[#06B6D4] px-2 py-0.5 text-[10px] font-black text-white">
              วาง {BUILDING_META[buildTool].labelTh}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sessionMode === 'sandbox' && (
            <>
              <button
                type="button"
                disabled={!canAffordExpand || map.width >= MAP_MAX_WIDTH}
                onClick={() => expandMapLocal('right')}
                title={`ซื้อที่ดินขยายด้านขวา +1 คอลัมน์ (${expandCost}G · 1 AP)`}
                className="pt-btn-sm inline-flex items-center gap-1 bg-[#ECFDF5] px-2 py-1 text-[10px] font-extrabold text-[#047857] disabled:opacity-45"
              >
                <ArrowRightToLine className="h-3 w-3" />
                <span>ขยายขวา ({expandCost}G)</span>
              </button>
              <button
                type="button"
                disabled={!canAffordExpand || map.height >= MAP_MAX_HEIGHT}
                onClick={() => expandMapLocal('down')}
                title={`ซื้อที่ดินขยายด้านล่าง +1 แถว (${expandCost}G · 1 AP)`}
                className="pt-btn-sm inline-flex items-center gap-1 bg-[#ECFDF5] px-2 py-1 text-[10px] font-extrabold text-[#047857] disabled:opacity-45"
              >
                <ArrowDownToLine className="h-3 w-3" />
                <span>ขยายล่าง ({expandCost}G)</span>
              </button>
            </>
          )}

          {/* Emote Bubbles Toggle */}
          <button
            type="button"
            onClick={toggleEmotes}
            title="สลับแสดง/ซ่อน Emote Bubbles ของพนักงาน"
            className={`pt-btn-sm inline-flex items-center gap-1 px-2 py-1 text-[10px] font-extrabold ${
              showEmotes ? 'bg-[#4F46E5] text-white' : 'bg-white text-[#475569]'
            }`}
          >
            <MessageSquare className="h-3 w-3" />
            <span className="hidden sm:inline">Emote</span>
          </button>

          {/* Day/Evening/Night Preview Toggle */}
          <button
            type="button"
            onClick={cycleTimeOfDay}
            title="ทดสอบสลับแสง กลางวัน / เย็น / กลางคืน"
            className="pt-btn-sm inline-flex items-center gap-1 bg-white px-2 py-1 text-[10px] font-extrabold text-[#0F2942]"
          >
            <TimeIcon className="h-3 w-3 text-[#F59E0B]" />
            <span className="hidden uppercase sm:inline">{timeOfDay}</span>
          </button>

          {/* Web Audio 8-Bit SFX Toggle */}
          <button
            type="button"
            onClick={toggleSfx}
            title="เปิด/ปิดเสียงบี๊บ 8-bit Pixel SFX"
            className={`pt-btn-sm inline-flex items-center gap-1 px-2 py-1 text-[10px] font-extrabold ${
              sfxEnabled ? 'bg-[#10B981] text-white' : 'bg-white text-[#64748B]'
            }`}
          >
            {sfxEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            <span className="hidden sm:inline">SFX</span>
          </button>

          {/* Coords Toggle */}
          <button
            type="button"
            onClick={toggleCoords}
            className={`pt-btn-sm inline-flex items-center gap-1 px-2 py-1 text-[10px] font-extrabold ${
              showCoords ? 'bg-[#0F2942] text-[#67E8F9]' : 'bg-white text-[#475569]'
            }`}
          >
            <Grid3X3 className="h-3 w-3" />
            <span className="hidden sm:inline">พิกัด</span>
          </button>

          {/* Zoom Controls */}
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setZoom(zoom - 0.15);
            }}
            aria-label="Zoom out"
            className="pt-btn-sm bg-white p-1 text-[#0F2942]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-num w-9 text-center text-[10px] font-black text-[#0F2942]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setZoom(zoom + 0.15);
            }}
            aria-label="Zoom in"
            className="pt-btn-sm bg-white p-1 text-[#0F2942]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable 2D Grid Viewport */}
      <div className="pt-panel-grid overflow-auto bg-[#E2E8F0]/60 p-3 sm:p-5">
        <div
          className="relative mx-auto overflow-hidden border-[3px] border-[#0F2942] bg-[#BBF7D0] shadow-[4px_4px_0_#0F2942]"
          style={{
            width: map.width * tileSize,
            height: map.height * tileSize,
          }}
          onMouseLeave={() => setHoveredTile(null)}
        >
          {/* Layer 1: 64x64 Seamless Terrain Tile Layer */}
          {Array.from({ length: map.height }).map((_, y) =>
            Array.from({ length: map.width }).map((__, x) => {
              const tile = tileLookup.get(`${x},${y}`) ?? { x, y, terrain: 'land' as const };
              const terrainSprite = getTerrainSprite(tile.terrain, x, y, tileLookup);
              const terrainDelay = getTileAnimDelayMs(x, y, terrainSprite.durationMs);
              const isSelected = selectedTile?.x === x && selectedTile?.y === y;
              const disasterType = disasterByTile.get(`${x},${y}`);

              return (
                <button
                  key={`${x}-${y}`}
                  type="button"
                  onMouseEnter={() => setHoveredTile({ x, y })}
                  onClick={() => {
                    if (buildTool) {
                      void placeBuilding(x, y);
                    } else {
                      playPixelSfx('click', sfxEnabled);
                      selectTile(x, y);
                    }
                  }}
                  style={{
                    left: x * tileSize,
                    top: y * tileSize,
                    width: tileSize,
                    height: tileSize,
                  }}
                  className={`absolute overflow-hidden p-0 transition-shadow ${
                    isSelected
                      ? 'z-5 ring-2 ring-[#06B6D4] ring-inset'
                      : 'hover:ring-1 hover:ring-[#0F2942]/60 hover:ring-inset'
                  }`}
                >
                  <TerrainPixelSprite
                    sprite={terrainSprite}
                    alt={`${tile.terrain} (${x},${y})`}
                    animated
                    animDelayMs={terrainDelay}
                  />

                  {disasterType && (
                    <div className="pointer-events-none absolute inset-0 z-15">
                      <DisasterOverlaySprite type={disasterType} sizePx={tileSize} />
                    </div>
                  )}

                  {showCoords && (
                    <span className="font-mono-num pointer-events-none absolute top-0.5 left-0.5 border border-[#0F2942]/40 bg-white/85 px-1 text-[9px] font-black text-[#0F2942]">
                      {x},{y}
                    </span>
                  )}
                </button>
              );
            }),
          )}

          {/* Layer 2: 64x64 (1x1) & 128x64 (2x1) Pixel Art Buildings */}
          {buildings.map((building) => {
            const meta = BUILDING_META[building.type];
            const statusCfg = STATUS_BADGE[building.status];
            const StatusIcon = statusCfg.icon;
            const isSelected = selectedBuildingId === building.buildingId;
            const isFocused =
              focusedTarget?.kind === 'building' && focusedTarget.id === building.buildingId;
            const buildingSprite = getBuildingSprite(building.type, building.status);
            const buildingDelay = getTileAnimDelayMs(
              building.x,
              building.y,
              buildingSprite.durationMs,
            );

            return (
              <button
                key={`${building.buildingId}-${isFocused ? focusedTarget.nonce : '0'}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (buildTool) {
                    void placeBuilding(building.x, building.y);
                  } else {
                    playPixelSfx('click', sfxEnabled);
                    selectBuilding(building.buildingId);
                  }
                }}
                style={{
                  left: building.x * tileSize,
                  top: building.y * tileSize,
                  width: building.footprint.w * tileSize,
                  height: building.footprint.h * tileSize,
                }}
                className={`group absolute z-10 flex flex-col items-center justify-center p-0.5 transition-transform hover:scale-[1.03] ${
                  isSelected ? 'ring-2 ring-[#06B6D4] ring-offset-1' : ''
                } ${isFocused ? 'pt-focus-ping z-25' : ''}`}
              >
                <BuildingPixelSprite
                  type={building.type}
                  status={building.status}
                  className="h-full w-full"
                  animated
                  animDelayMs={buildingDelay}
                />

                <div className="pointer-events-none absolute top-1 right-1 left-1 flex items-center justify-between gap-1">
                  <span className="font-mono-num border border-[#0F2942] bg-[#0F2942] px-1 text-[8px] font-black text-[#67E8F9]">
                    L{building.level}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 border px-1 font-mono-num text-[8px] font-black ${statusCfg.cls}`}
                  >
                    <StatusIcon className="h-2.5 w-2.5" />
                    <span>{statusCfg.label}</span>
                  </span>
                </div>

                <span className="pointer-events-none absolute bottom-1 max-w-[90%] truncate border border-[#0F2942] bg-[#0F2942]/90 px-1.5 text-[9px] font-extrabold text-white">
                  {meta.labelTh}
                </span>
              </button>
            );
          })}

          {/* Build Placement Footprint Preview Ghost */}
          {hoverPlacement && buildTool && (
            <div
              style={{
                left: hoverPlacement.x * tileSize + 2,
                top: hoverPlacement.y * tileSize + 2,
                width: hoverPlacement.w * tileSize - 4,
                height: hoverPlacement.h * tileSize - 4,
              }}
              className={`pointer-events-none absolute z-20 flex flex-col items-center justify-center border-2 border-dashed ${
                hoverPlacement.valid
                  ? 'border-[#10B981] bg-[#10B981]/25 text-[#065F46]'
                  : 'border-[#EF4444] bg-[#EF4444]/25 text-[#7F1D1D]'
              }`}
            >
              <BuildingPixelSprite
                type={buildTool}
                status="active"
                animated={false}
                className="h-[80%] w-[85%] opacity-85"
              />
              <span className="border border-[#0F2942] bg-white px-1.5 py-0.5 text-[10px] font-black">
                {hoverPlacement.valid ? 'วางที่นี่ได้' : 'วางไม่ได้'}
              </span>
            </div>
          )}

          {/* Layer 3: Animated 4-Frame NPC Sprite Strips + Pixel Emote Bubbles */}
          {npcPositions.map(({ employee, leftPx, topPx }, idx) => {
            const isSelected = selectedEmployeeId === employee.employeeId;
            const isFocused =
              focusedTarget?.kind === 'employee' && focusedTarget.id === employee.employeeId;
            const stateMeta = EMPLOYEE_STATE_META[employee.state];
            const EmoteIcon = stateMeta.icon;

            return (
              <button
                key={`${employee.employeeId}-${isFocused ? focusedTarget.nonce : '0'}`}
                type="button"
                title={`${employee.name} (${stateMeta.label})`}
                onClick={(e) => {
                  e.stopPropagation();
                  playPixelSfx('click', sfxEnabled);
                  selectEmployee(employee.employeeId);
                }}
                style={{
                  left: leftPx,
                  top: topPx,
                }}
                className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 p-0.5 transition-all duration-700 ease-in-out hover:scale-115 ${
                  isSelected ? 'bg-[#06B6D4]/25 ring-2 ring-[#06B6D4]' : ''
                } ${isFocused ? 'pt-focus-ping z-35' : ''}`}
              >
                <div className="relative flex flex-col items-center">
                  <div className="-mb-1 flex items-center gap-0.5">
                    {showEmotes && (
                      <span
                        className={`flex h-4 w-4 items-center justify-center border ${stateMeta.badgeCls}`}
                      >
                        <EmoteIcon className="h-2.5 w-2.5" />
                      </span>
                    )}
                    <span className="border border-[#0F2942] bg-[#0F2942] px-1 font-mono-num text-[8px] font-extrabold whitespace-nowrap text-[#F59E0B]">
                      {employee.name}
                    </span>
                  </div>
                  <NpcPixelSprite
                    role={employee.role}
                    state={employee.state}
                    seedIndex={idx}
                    sizePx={npcSizePx}
                  />
                </div>
              </button>
            );
          })}

          {/* Time-of-Day Ambient Lighting Overlay */}
          <div
            className={`pointer-events-none absolute inset-0 z-35 transition-colors duration-300 ${timeOverlayCls}`}
          />

          {/* Layer 5: Floating Feedback Text Layer */}
          {floatingTexts.map((ft) => (
            <div
              key={ft.id}
              style={{
                left: (ft.x + 0.5) * tileSize,
                top: (ft.y + 0.35) * tileSize,
              }}
              className={`pt-float-text pointer-events-none absolute z-40 border-2 px-2 py-0.5 font-mono-num text-[11px] font-black whitespace-nowrap shadow-[2px_2px_0_#0F2942] ${FLOAT_TONE_CLS[ft.tone]}`}
            >
              {ft.text}
            </div>
          ))}
        </div>
      </div>

      {/* Footer Info Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#0F2942] bg-[#F1F5F9] px-3.5 py-2 font-mono-num text-[10px] font-bold text-[#475569]">
        <div className="flex flex-wrap items-center gap-3">
          <span>64×64 / 128×64 PIXEL-TECH</span>
          <span>·</span>
          <span>16-BITMASK ROADS</span>
          <span>·</span>
          <span>4-FRAME STRIPS</span>
        </div>
        <a
          href="/assets/tech-empire/preview.html"
          target="_blank"
          rel="noreferrer"
          className="font-extrabold text-[#4F46E5] hover:underline"
        >
          OPEN ASSET WORKBENCH →
        </a>
      </div>
    </div>
  );
}
