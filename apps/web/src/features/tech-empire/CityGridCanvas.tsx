import { TechEmpireV1 } from '@1coe/shared';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRightToLine,
  CheckCircle2,
  Grid3X3,
  Hammer,
  PauseCircle,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
    label: 'Active',
    icon: CheckCircle2,
    cls: 'bg-[#DCFCE7]/95 text-[#166534] border-[#86EFAC]',
  },
  construction: {
    label: 'Build',
    icon: Hammer,
    cls: 'bg-[#FEF3C7]/95 text-[#92400E] border-[#FCD34D]',
  },
  paused: {
    label: 'Paused',
    icon: PauseCircle,
    cls: 'bg-[#F1F5F9]/95 text-[#475569] border-[#CBD5E1]',
  },
  damaged: {
    label: 'Damaged',
    icon: AlertTriangle,
    cls: 'bg-[#FEE2E2]/95 text-[#B91C1C] border-[#FCA5A5]',
  },
  repair: {
    label: 'Repair',
    icon: Wrench,
    cls: 'bg-[#E0F2FE]/95 text-[#0369A1] border-[#7DD3FC]',
  },
};

const EMPLOYEE_STATE_LABEL: Record<TechEmpireV1.Employee['state'], string> = {
  working: 'กำลังทำงาน',
  commuting: 'กำลังเดินทาง',
  resting: 'กำลังพักผ่อน',
  evacuating: 'กำลังอพยพ',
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
  const selectTile = useTechEmpireStore((s) => s.selectTile);
  const selectBuilding = useTechEmpireStore((s) => s.selectBuilding);
  const selectEmployee = useTechEmpireStore((s) => s.selectEmployee);
  const placeBuilding = useTechEmpireStore((s) => s.placeBuilding);
  const expandMapLocal = useTechEmpireStore((s) => s.expandMapLocal);
  const setZoom = useTechEmpireStore((s) => s.setZoom);
  const toggleCoords = useTechEmpireStore((s) => s.toggleCoords);

  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  const [animTick, setAnimTick] = useState(0);

  // Client-side visual movement clock for NPCs (no server tilePos needed in M2)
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

  // Compute client-side visual coordinates for each NPC from state + assignedBuildingId/targetBuildingId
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

  return (
    <div className="game-panel rounded-2xl bg-white">
      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-gradient-to-r from-[#F8FAFC] to-[#EFF6FF] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#0F2942]">
            2D Tech Campus ({map.width}×{map.height}) · 64×64 Pixel Art
          </span>
          <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
            {buildings.length} อาคาร · {employees.length} NPC
          </span>
          {buildTool && (
            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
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
                className="inline-flex items-center gap-1 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] px-2 py-1 text-[11px] font-bold text-[#166534] transition hover:bg-[#DCFCE7] disabled:opacity-45"
              >
                <ArrowRightToLine className="h-3.5 w-3.5" />
                <span>ขยายขวา ({expandCost}G)</span>
              </button>
              <button
                type="button"
                disabled={!canAffordExpand || map.height >= MAP_MAX_HEIGHT}
                onClick={() => expandMapLocal('down')}
                title={`ซื้อที่ดินขยายด้านล่าง +1 แถว (${expandCost}G · 1 AP)`}
                className="inline-flex items-center gap-1 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] px-2 py-1 text-[11px] font-bold text-[#166534] transition hover:bg-[#DCFCE7] disabled:opacity-45"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                <span>ขยายล่าง ({expandCost}G)</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={toggleCoords}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
              showCoords
                ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#E2E8F0] bg-white text-[#64748B]'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>พิกัด</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom(zoom - 0.15)}
            aria-label="Zoom out"
            className="rounded-lg border border-[#E2E8F0] bg-white p-1 text-[#475569] transition hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-num w-10 text-center text-[11px] font-semibold text-[#334155]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom(zoom + 0.15)}
            aria-label="Zoom in"
            className="rounded-lg border border-[#E2E8F0] bg-white p-1 text-[#475569] transition hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable 2D Grid Viewport */}
      <div className="overflow-auto bg-[#E2E8F0]/55 p-3 sm:p-5">
        <div
          className="relative mx-auto overflow-hidden rounded-2xl border-4 border-[#0F2942] bg-[#BBF7D0] shadow-[0_8px_0_rgba(15,41,66,0.2)]"
          style={{
            width: map.width * tileSize,
            height: map.height * tileSize,
          }}
          onMouseLeave={() => setHoveredTile(null)}
        >
          {/* Layer 1: 64x64 Seamless Terrain Tile Layer (with 16-bitmask Road Auto-Tiling) */}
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
                      ? 'z-5 ring-2 ring-[#1D4ED8] ring-inset'
                      : 'hover:ring-1 hover:ring-[#1D4ED8]/60 hover:ring-inset'
                  }`}
                >
                  <TerrainPixelSprite
                    sprite={terrainSprite}
                    alt={`${tile.terrain} (${x},${y})`}
                    animated
                    animDelayMs={terrainDelay}
                  />

                  {/* Layer 4 (per-tile): Animated Disaster Overlay Strip */}
                  {disasterType && (
                    <div className="pointer-events-none absolute inset-0 z-15">
                      <DisasterOverlaySprite type={disasterType} sizePx={tileSize} />
                    </div>
                  )}

                  {showCoords && (
                    <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 rounded bg-white/75 px-1 text-[9px] font-bold text-[#0F2942]">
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
            const buildingSprite = getBuildingSprite(building.type, building.status);
            const buildingDelay = getTileAnimDelayMs(
              building.x,
              building.y,
              buildingSprite.durationMs,
            );

            return (
              <button
                key={building.buildingId}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (buildTool) {
                    void placeBuilding(building.x, building.y);
                  } else {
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
                  isSelected ? 'rounded-xl ring-2 ring-[#1D4ED8] ring-offset-1' : ''
                }`}
              >
                <BuildingPixelSprite
                  type={building.type}
                  status={building.status}
                  className="h-full w-full"
                  animated
                  animDelayMs={buildingDelay}
                />

                {/* Top Corner Level + Status Badges */}
                <div className="pointer-events-none absolute top-1 right-1 left-1 flex items-center justify-between gap-1">
                  <span className="font-mono-num rounded bg-[#0F2942]/85 px-1 py-0.2 text-[9px] font-bold text-white shadow-2xs">
                    Lv.{building.level}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 rounded border px-1 py-0.2 text-[9px] font-bold shadow-2xs ${statusCfg.cls}`}
                  >
                    <StatusIcon className="h-2.5 w-2.5" />
                    <span>{statusCfg.label}</span>
                  </span>
                </div>

                {/* Bottom Compact Label */}
                <span className="pointer-events-none absolute bottom-1 max-w-[90%] truncate rounded-md bg-[#0F2942]/85 px-1.5 py-0.2 text-[9px] font-extrabold text-white shadow-2xs">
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
              className={`pointer-events-none absolute z-20 flex flex-col items-center justify-center rounded-xl border-2 border-dashed ${
                hoverPlacement.valid
                  ? 'border-[#16A34A] bg-[#22C55E]/25 text-[#14532D]'
                  : 'border-[#DC2626] bg-[#EF4444]/25 text-[#7F1D1D]'
              }`}
            >
              <BuildingPixelSprite
                type={buildTool}
                status="active"
                animated={false}
                className="h-[80%] w-[85%] opacity-85"
              />
              <span className="rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-bold shadow-xs">
                {hoverPlacement.valid ? 'วางที่นี่ได้' : 'วางไม่ได้'}
              </span>
            </div>
          )}

          {/* Layer 3: Animated 4-Frame NPC Sprite Strips */}
          {npcPositions.map(({ employee, leftPx, topPx }, idx) => {
            const isSelected = selectedEmployeeId === employee.employeeId;
            return (
              <button
                key={employee.employeeId}
                type="button"
                title={`${employee.name} (${EMPLOYEE_STATE_LABEL[employee.state]})`}
                onClick={(e) => {
                  e.stopPropagation();
                  selectEmployee(employee.employeeId);
                }}
                style={{
                  left: leftPx,
                  top: topPx,
                }}
                className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-full p-0.5 transition-all duration-700 ease-in-out hover:scale-115 ${
                  isSelected ? 'bg-[#1D4ED8]/25 ring-2 ring-[#1D4ED8]' : ''
                }`}
              >
                <div className="relative flex flex-col items-center">
                  <span className="-mb-1 rounded-full bg-[#0F172A]/90 px-1.5 text-[8px] font-extrabold whitespace-nowrap text-[#FDE047] shadow-xs">
                    {employee.name}
                  </span>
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
        </div>
      </div>

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] px-4 py-2 text-[11px] text-[#64748B]">
        <div className="flex flex-wrap items-center gap-3">
          <span>30 Buildings (64×64 / 128×64)</span>
          <span>·</span>
          <span>16-Bitmask Auto-Tile Roads</span>
          <span>·</span>
          <span>4-Frame NPC &amp; Disaster Strips</span>
        </div>
        <a
          href="/assets/tech-empire/preview.html"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[#1D4ED8] hover:underline"
        >
          เปิด Asset Workbench →
        </a>
      </div>
    </div>
  );
}
