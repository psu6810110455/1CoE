import { TechEmpireV1 } from '@1coe/shared';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRightToLine,
  Car,
  CheckCircle2,
  FastForward,
  Gauge,
  Grid3X3,
  Hammer,
  MessageSquare,
  Moon,
  PauseCircle,
  SkipForward,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AMENITY_META,
  checkAmenityPlacement,
  computeDeterministicProps,
  useCampusLivingStore,
} from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import {
  AmenityPixelSprite,
  BuildingPixelSprite,
  DisasterOverlaySprite,
  EmotePixelSprite,
  NpcPixelSprite,
  PropPixelSprite,
  TerrainPixelSprite,
  VehiclePixelSprite,
} from './PixelSprites';
import {
  type EmoteType,
  getBuildingSprite,
  getPropSprite,
  getTerrainSprite,
  getTileAnimDelayMs,
} from './spriteManifest';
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

  // Living Campus simulation state
  const amenities = useCampusLivingStore((s) => s.amenities);
  const amenityBuildTool = useCampusLivingStore((s) => s.amenityBuildTool);
  const selectedAmenityId = useCampusLivingStore((s) => s.selectedAmenityId);
  const selectedVehicleId = useCampusLivingStore((s) => s.selectedVehicleId);
  const dayPhase = useCampusLivingStore((s) => s.dayPhase);
  const transitionTurnNumber = useCampusLivingStore((s) => s.transitionTurnNumber);
  const transitionSpeed = useCampusLivingStore((s) => s.transitionSpeed);
  const vehicles = useCampusLivingStore((s) => s.vehicles);
  const npcRoutines = useCampusLivingStore((s) => s.npcRoutines);
  const moraleBoostUntil = useCampusLivingStore((s) => s.moraleBoostUntil);

  const syncSnapshot = useCampusLivingStore((s) => s.syncSnapshot);
  const selectAmenity = useCampusLivingStore((s) => s.selectAmenity);
  const selectVehicle = useCampusLivingStore((s) => s.selectVehicle);
  const placeAmenity = useCampusLivingStore((s) => s.placeAmenity);
  const triggerDayNightTransition = useCampusLivingStore((s) => s.triggerDayNightTransition);
  const skipNightTransition = useCampusLivingStore((s) => s.skipNightTransition);
  const toggleTransitionSpeed = useCampusLivingStore((s) => s.toggleTransitionSpeed);
  const stepSimulation = useCampusLivingStore((s) => s.stepSimulation);

  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  const prevTurnRef = useRef<number>(snapshot.turn.turnNumber);
  const prevRoomRef = useRef<string>(snapshot.room.roomCode);

  // Sync map amenities & initial NPC routines
  useEffect(() => {
    syncSnapshot(snapshot);
  }, [snapshot, syncSnapshot]);

  // Trigger Day -> Dusk -> Night -> Dawn cycle when turn advances
  useEffect(() => {
    if (prevRoomRef.current !== snapshot.room.roomCode) {
      prevRoomRef.current = snapshot.room.roomCode;
      prevTurnRef.current = snapshot.turn.turnNumber;
      return;
    }
    if (snapshot.turn.turnNumber > prevTurnRef.current) {
      const completedTurn = prevTurnRef.current;
      prevTurnRef.current = snapshot.turn.turnNumber;
      triggerDayNightTransition(completedTurn, snapshot);
    } else if (snapshot.turn.turnNumber < prevTurnRef.current) {
      prevTurnRef.current = snapshot.turn.turnNumber;
    }
  }, [snapshot, triggerDayNightTransition]);

  // Lightweight 1.1s simulation tick for NPC micro-breaks (only re-renders on phase change)
  useEffect(() => {
    const timer = window.setInterval(() => {
      stepSimulation(snapshot);
    }, 1100);
    return () => window.clearInterval(timer);
  }, [snapshot, stepSimulation]);

  const { map, buildings, employees } = snapshot.city;
  const tileSize = Math.round(BASE_TILE_PX * zoom);

  const tileLookup = useMemo(() => {
    const lookup = new Map<string, TechEmpireV1.City['map']['tiles'][number]>();
    for (const tile of map.tiles) {
      lookup.set(`${tile.x},${tile.y}`, tile);
    }
    return lookup;
  }, [map.tiles]);

  const disasterByTile = useMemo(() => {
    const lookup = new Map<string, TechEmpireV1.Snapshot['activeEvents'][number]['type']>();
    for (const ev of snapshot.activeEvents) {
      for (const pos of ev.affectedTiles ?? []) {
        lookup.set(`${pos.x},${pos.y}`, ev.type);
      }
    }
    return lookup;
  }, [snapshot.activeEvents]);

  const effectiveIsNight = dayPhase === 'night' || (dayPhase === 'day' && timeOfDay === 'night');
  const effectiveIsDay = dayPhase === 'day' && timeOfDay === 'day';

  const mapProps = useMemo(
    () => computeDeterministicProps(snapshot, amenities, effectiveIsNight),
    [snapshot, amenities, effectiveIsNight],
  );

  const hoverPlacement = useMemo(() => {
    if (!hoveredTile) return null;
    if (buildTool) {
      const entry = TechEmpireV1.buildingCatalog[buildTool];
      const check = checkBuildingPlacement(snapshot, buildTool, hoveredTile.x, hoveredTile.y);
      return {
        kind: 'building' as const,
        type: buildTool,
        x: hoveredTile.x,
        y: hoveredTile.y,
        w: entry.footprint.w,
        h: entry.footprint.h,
        ...check,
      };
    }
    if (amenityBuildTool) {
      const check = checkAmenityPlacement(snapshot, amenities, hoveredTile.x, hoveredTile.y);
      return {
        kind: 'amenity' as const,
        type: amenityBuildTool,
        x: hoveredTile.x,
        y: hoveredTile.y,
        w: 1,
        h: 1,
        ...check,
      };
    }
    return null;
  }, [buildTool, amenityBuildTool, hoveredTile, snapshot, amenities]);

  const visitorsByAmenity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const routine of Object.values(npcRoutines)) {
      if (routine.venueId && routine.mode === 'break_at_venue') {
        counts.set(routine.venueId, (counts.get(routine.venueId) ?? 0) + 1);
      }
    }
    return counts;
  }, [npcRoutines]);

  const npcSizePx = Math.max(28, Math.round(tileSize * 0.42));
  const vehicleSizePx = Math.max(30, Math.round(tileSize * 0.46));
  const expandCost = getMapExpansionCost(map);
  const canAffordExpand =
    snapshot.room.status !== 'finished' &&
    snapshot.turn.actionPointsRemaining >= 1 &&
    snapshot.city.company.resources.money >= expandCost;

  const TimeIcon =
    effectiveIsNight
      ? Moon
      : dayPhase === 'dusk_commute' || timeOfDay === 'evening'
        ? Sunset
        : Sun;

  const timeOverlayCls =
    dayPhase === 'dusk_commute'
      ? 'pt-time-evening'
      : dayPhase === 'night'
        ? 'pt-time-night'
        : dayPhase === 'dawn_arrive'
          ? 'pt-time-dawn'
          : timeOfDay === 'evening'
            ? 'pt-time-evening'
            : timeOfDay === 'night'
              ? 'pt-time-night'
              : 'pt-time-day';

  const moraleActive = moraleBoostUntil > Date.now();

  return (
    <div className="pt-panel pt-notch bg-white">
      {/* Pixel-Tech Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] bg-[#F1F5F9] px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num text-xs font-black tracking-wide text-[#0F2942]">
            CAMPUS GRID ({map.width}×{map.height})
          </span>
          <span className="font-mono-num border border-[#0F2942] bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#4F46E5]">
            {buildings.length} BLDG · {amenities.length} SHOP · {employees.length} NPC
          </span>
          {buildTool && (
            <span className="border border-[#0F2942] bg-[#06B6D4] px-2 py-0.5 text-[10px] font-black text-white">
              วาง {BUILDING_META[buildTool].labelTh}
            </span>
          )}
          {amenityBuildTool && (
            <span className="border border-[#0F2942] bg-[#D97706] px-2 py-0.5 text-[10px] font-black text-white">
              วาง {AMENITY_META[amenityBuildTool].labelTh}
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

          {/* Day Transition Speed (1x / Fast) */}
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              toggleTransitionSpeed();
            }}
            title="ความเร็วอนิเมชันข้ามวัน (1x / Fast)"
            className={`pt-btn-sm inline-flex items-center gap-1 px-2 py-1 font-mono-num text-[10px] font-extrabold ${
              transitionSpeed === 'fast'
                ? 'bg-[#F59E0B] text-[#0F2942]'
                : 'bg-white text-[#475569]'
            }`}
          >
            <Gauge className="h-3 w-3" />
            <span>{transitionSpeed === 'fast' ? 'FAST' : '1x'}</span>
          </button>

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

      {/* Day/Night Transition Control Strip (with Skip & Speed for Multiplayer) */}
      {dayPhase !== 'day' && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] bg-[#0F2942] px-3.5 py-2 text-white">
          <div className="flex items-center gap-2 text-xs font-black">
            {dayPhase === 'dusk_commute' && (
              <>
                <Sunset className="h-4 w-4 text-[#F59E0B]" />
                <span>
                  เย็นวันที่ {transitionTurnNumber ?? snapshot.turn.turnNumber} — รถรับส่ง CoE
                  กำลังรับพนักงานกลับบ้าน...
                </span>
              </>
            )}
            {dayPhase === 'night' && (
              <>
                <Moon className="h-4 w-4 text-[#67E8F9]" />
                <span>
                  จบวันที่ {transitionTurnNumber ?? snapshot.turn.turnNumber} —
                  พนักงานพักผ่อนแล้ว (Zzz)
                </span>
              </>
            )}
            {dayPhase === 'dawn_arrive' && (
              <>
                <Sun className="h-4 w-4 text-[#FACC15]" />
                <span>
                  เช้าวันที่ {snapshot.turn.turnNumber} — รถรับส่งกำลังพาพนักงานเข้าแคมปัส!
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTransitionSpeed}
              className="pt-btn-sm inline-flex items-center gap-1 bg-[#1E293B] px-2 py-0.5 font-mono-num text-[10px] font-black text-[#FACC15]"
            >
              <FastForward className="h-3 w-3" />
              <span>{transitionSpeed === 'fast' ? 'FAST' : '1x'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                skipNightTransition(snapshot);
              }}
              className="pt-btn-sm inline-flex items-center gap-1 bg-[#06B6D4] px-2.5 py-0.5 text-[10px] font-black text-[#0F2942]"
            >
              <SkipForward className="h-3 w-3" />
              <span>ข้าม (Skip)</span>
            </button>
          </div>
        </div>
      )}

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
                    } else if (amenityBuildTool) {
                      placeAmenity(snapshot, x, y);
                    } else {
                      playPixelSfx('click', sfxEnabled);
                      selectAmenity(null);
                      selectVehicle(null);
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

          {/* Layer 1.5: Deterministic Ambient Props (Streetlights, Trees, Benches, Bus Stops, Boats) */}
          {mapProps.map((prop) => {
            const spec = getPropSprite(prop.type);
            const ratio = (spec.frameWidth ?? 32) / 64;
            const aspect = (spec.frameHeight ?? 32) / (spec.frameWidth ?? 32);
            const wPx = Math.round(tileSize * ratio * prop.scale * 1.45);
            const hPx = Math.round(wPx * aspect);
            const isNightLamp = prop.type === 'streetlight_night';

            return (
              <div
                key={prop.id}
                style={{
                  left: (prop.x + prop.offsetXRatio) * tileSize,
                  top: (prop.y + prop.offsetYRatio) * tileSize,
                  zIndex: prop.zBoost ?? 14,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                <PropPixelSprite
                  type={prop.type}
                  widthPx={wPx}
                  heightPx={hPx}
                  className={isNightLamp ? 'pt-night-lamp-glow' : ''}
                />
              </div>
            );
          })}

          {/* Layer 2: 64x64 (1x1) & 128x64 (2x1) Core Pixel Art Buildings */}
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
                  } else if (amenityBuildTool) {
                    placeAmenity(snapshot, building.x, building.y);
                  } else {
                    playPixelSfx('click', sfxEnabled);
                    selectAmenity(null);
                    selectVehicle(null);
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
                } ${isFocused ? 'pt-focus-ping z-25' : ''} ${
                  effectiveIsNight && building.status === 'active' ? 'pt-night-building-glow' : ''
                }`}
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

          {/* Layer 2.5: Living Campus Amenity Venues (Cafe, Restaurant, Tech Mart, Lounge Park) */}
          {amenities.map((venue) => {
            const meta = AMENITY_META[venue.type];
            const isSelected = selectedAmenityId === venue.id;
            const visitors = visitorsByAmenity.get(venue.id) ?? 0;
            const delay = getTileAnimDelayMs(venue.x, venue.y, 1200);

            return (
              <button
                key={venue.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (buildTool) {
                    void placeBuilding(venue.x, venue.y);
                  } else {
                    playPixelSfx('click', sfxEnabled);
                    selectAmenity(venue.id);
                  }
                }}
                style={{
                  left: venue.x * tileSize,
                  top: venue.y * tileSize,
                  width: tileSize,
                  height: tileSize,
                }}
                className={`group absolute z-12 flex flex-col items-center justify-center p-0.5 transition-transform hover:scale-[1.04] ${
                  isSelected ? 'ring-2 ring-[#F59E0B] ring-offset-1' : ''
                } ${effectiveIsNight ? 'pt-night-lamp-glow' : ''}`}
              >
                <AmenityPixelSprite
                  type={venue.type}
                  className="h-full w-full"
                  animated
                  animDelayMs={delay}
                />

                {visitors > 0 && (
                  <span className="font-mono-num pointer-events-none absolute top-1 right-1 border border-[#0F2942] bg-[#F59E0B] px-1 text-[8px] font-black text-[#0F2942]">
                    {visitors} พักเบรก
                  </span>
                )}

                <span className="pointer-events-none absolute bottom-1 max-w-[92%] truncate border border-[#0F2942] bg-[#FFFBEB] px-1.5 text-[9px] font-black text-[#0F2942]">
                  {meta.labelTh}
                </span>
              </button>
            );
          })}

          {/* Build Placement Footprint Preview Ghost (Buildings & Amenities) */}
          {hoverPlacement && (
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
              {hoverPlacement.kind === 'building' ? (
                <BuildingPixelSprite
                  type={hoverPlacement.type}
                  status="active"
                  animated={false}
                  className="h-[80%] w-[85%] opacity-85"
                />
              ) : (
                <AmenityPixelSprite
                  type={hoverPlacement.type}
                  animated={false}
                  className="h-[80%] w-[80%] opacity-90"
                />
              )}
              <span className="border border-[#0F2942] bg-white px-1.5 py-0.5 text-[10px] font-black">
                {hoverPlacement.valid ? 'วางที่นี่ได้' : 'วางไม่ได้'}
              </span>
            </div>
          )}

          {/* Layer 3: Animated 4-Frame NPCs + Living Campus Pixel Emotes */}
          {employees.map((employee, idx) => {
            const routine = npcRoutines[employee.employeeId];
            const leftPx = Math.max(
              18,
              Math.min(map.width * tileSize - 18, (routine?.x ?? 0.5) * tileSize),
            );
            const topPx = Math.max(
              18,
              Math.min(map.height * tileSize - 18, (routine?.y ?? 0.5) * tileSize),
            );

            const isSelected = selectedEmployeeId === employee.employeeId;
            const isFocused =
              focusedTarget?.kind === 'employee' && focusedTarget.id === employee.employeeId;

            const spriteState: TechEmpireV1.Employee['state'] =
              employee.state === 'evacuating'
                ? 'evacuating'
                : routine?.mode === 'break_commute' ||
                    routine?.mode === 'break_return' ||
                    routine?.mode === 'dusk_commute' ||
                    routine?.mode === 'dawn_arrive'
                  ? 'commuting'
                  : routine?.mode === 'break_at_venue' || routine?.mode === 'night_rest'
                    ? 'resting'
                    : employee.state;

            const activeEmote: EmoteType | null =
              dayPhase === 'night'
                ? 'sleep'
                : dayPhase === 'dusk_commute'
                  ? 'home'
                  : moraleActive
                    ? 'happy'
                    : (routine?.emote ?? (employee.state === 'working' ? 'code' : null));

            return (
              <button
                key={`${employee.employeeId}-${isFocused ? focusedTarget.nonce : '0'}`}
                type="button"
                title={`${employee.name} — ${routine?.statusText ?? employee.state}`}
                onClick={(e) => {
                  e.stopPropagation();
                  playPixelSfx('click', sfxEnabled);
                  selectAmenity(null);
                  selectVehicle(null);
                  selectEmployee(employee.employeeId);
                }}
                style={{
                  left: leftPx,
                  top: topPx,
                }}
                className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 p-0.5 transition-all duration-1000 ease-in-out hover:scale-115 ${
                  isSelected ? 'bg-[#06B6D4]/25 ring-2 ring-[#06B6D4]' : ''
                } ${isFocused ? 'pt-focus-ping z-35' : ''} ${
                  dayPhase === 'night' ? 'opacity-80' : ''
                }`}
              >
                <div className="relative flex flex-col items-center">
                  <div className="-mb-1 flex items-center gap-0.5">
                    {showEmotes && activeEmote && (
                      <EmotePixelSprite type={activeEmote} sizePx={18} />
                    )}
                    <span className="border border-[#0F2942] bg-[#0F2942] px-1 font-mono-num text-[8px] font-extrabold whitespace-nowrap text-[#F59E0B]">
                      {employee.name}
                    </span>
                  </div>
                  <NpcPixelSprite
                    role={employee.role}
                    state={spriteState}
                    seedIndex={idx}
                    sizePx={npcSizePx}
                  />
                </div>
              </button>
            );
          })}

          {/* Layer 3.5: Commute Vehicles on Road Tiles (Clickable with Tooltip) */}
          {vehicles.map((veh) => {
            const isSelected = selectedVehicleId === veh.id;
            return (
              <div
                key={veh.id}
                style={{
                  left: veh.x * tileSize,
                  top: veh.y * tileSize,
                }}
                className="absolute z-32 -translate-x-1/2 -translate-y-1/2 transition-all duration-1000 ease-linear"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playPixelSfx('click', sfxEnabled);
                    selectVehicle(isSelected ? null : veh.id);
                  }}
                  title={`${veh.labelTh} — ${veh.statusTh}`}
                  className="relative flex flex-col items-center hover:scale-110"
                >
                  <VehiclePixelSprite
                    type={veh.type}
                    direction={veh.direction}
                    sizePx={vehicleSizePx}
                  />
                </button>
                {isSelected && (
                  <div className="absolute bottom-full left-1/2 z-50 mb-1 w-48 -translate-x-1/2 border-2 border-[#0F2942] bg-[#0F2942] p-2 text-left text-[10px] text-white shadow-[2px_2px_0_#06B6D4]">
                    <div className="flex items-center gap-1 font-mono-num font-black text-[#67E8F9]">
                      <Car className="h-3 w-3 shrink-0" />
                      <span>{veh.labelTh}</span>
                    </div>
                    <div className="mt-0.5 font-semibold text-[#E2E8F0]">{veh.statusTh}</div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Layer 4: Ambient Lighting Overlay (Day / Dusk / Night / Dawn) */}
          <div
            className={`pointer-events-none absolute inset-0 z-35 transition-colors duration-700 ${timeOverlayCls}`}
          />

          {/* Layer 4.2: Drifting Pixel Cloud Shadows (Daytime Only, Pointer-Events-None) */}
          {effectiveIsDay && (
            <div className="pointer-events-none absolute inset-0 z-36 overflow-hidden">
              <div className="pt-cloud-drift absolute top-[12%] left-0 w-full opacity-55">
                <PropPixelSprite
                  type="cloud_shadow"
                  widthPx={Math.round(tileSize * 1.9)}
                  heightPx={Math.round(tileSize * 0.95)}
                />
              </div>
              <div className="pt-cloud-drift-slow absolute top-[58%] left-0 w-full opacity-45">
                <PropPixelSprite
                  type="cloud_shadow"
                  widthPx={Math.round(tileSize * 1.6)}
                  heightPx={Math.round(tileSize * 0.8)}
                />
              </div>
            </div>
          )}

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
          <span>LIVING CAMPUS 60FPS</span>
          <span>·</span>
          <span>DAY/NIGHT COMMUTE</span>
          <span>·</span>
          <span>110 PIXEL ASSETS</span>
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
