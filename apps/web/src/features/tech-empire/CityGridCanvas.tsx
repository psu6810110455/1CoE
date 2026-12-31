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
  HelpCircle,
  Maximize2,
  MessageSquare,
  Moon,
  PauseCircle,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  Tag,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AMENITY_META,
  checkAmenityPlacement,
  checkDefensePlacement,
  computeDeterministicProps,
  computeTerrainEdges,
  computeWalkwayOverlays,
  DEFENSE_META,
  useCampusLivingStore,
} from './campusLivingStore';
import { CampusParticlesLayer } from './CampusParticlesLayer';
import { playPixelSfx } from './pixelAudio';
import {
  AmenityPixelSprite,
  BuildingPixelSprite,
  DefensePixelSprite,
  DisasterOverlaySprite,
  EmotePixelSprite,
  NpcPixelSprite,
  NpcRiderOverlaySprite,
  PropPixelSprite,
  TerrainEdgeSprite,
  TerrainPixelSprite,
  VehiclePixelSprite,
  WalkwayPixelSprite,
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
    cls: 'bg-[#F1F5F9] text-[#475569] border-[#94A3B8]',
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
  indigo: 'bg-[#1D4ED8] text-white border-[#0F2942]',
  rose: 'bg-[#EF4444] text-white border-[#0F2942]',
};

const BASE_TILE_PX = 96;

function formatShortPlacementError(reason?: string): string {
  if (!reason) return 'วางไม่ได้';
  if (reason.includes('AP')) return 'AP ไม่พอ';
  if (reason.includes('เงินทุน') || reason.includes('INSUFFICIENT_RESOURCES')) return 'เงินไม่พอ';
  if (reason.includes('TILE_OCCUPIED') || reason.includes('อาคารตั้งอยู่') || reason.includes('ร้านค้า')) {
    return 'ทับอาคารอื่น';
  }
  if (reason.includes('พื้นที่') || reason.includes('land')) return 'ต้องวางบนพื้นดิน';
  if (reason.includes('ขอบเขต')) return 'เกินขอบแผนที่';
  return reason;
}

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
  const setBuildTool = useTechEmpireStore((s) => s.setBuildTool);
  const placeBuilding = useTechEmpireStore((s) => s.placeBuilding);
  const expandMapLocal = useTechEmpireStore((s) => s.expandMapLocal);
  const setZoom = useTechEmpireStore((s) => s.setZoom);
  const toggleCoords = useTechEmpireStore((s) => s.toggleCoords);
  const toggleEmotes = useTechEmpireStore((s) => s.toggleEmotes);
  const cycleTimeOfDay = useTechEmpireStore((s) => s.cycleTimeOfDay);
  const toggleSfx = useTechEmpireStore((s) => s.toggleSfx);

  // Living Campus simulation state
  const amenities = useCampusLivingStore((s) => s.amenities);
  const defenses = useCampusLivingStore((s) => s.defenses);
  const amenityBuildTool = useCampusLivingStore((s) => s.amenityBuildTool);
  const defenseBuildTool = useCampusLivingStore((s) => s.defenseBuildTool);
  const selectedAmenityId = useCampusLivingStore((s) => s.selectedAmenityId);
  const selectedDefenseId = useCampusLivingStore((s) => s.selectedDefenseId);
  const selectedVehicleId = useCampusLivingStore((s) => s.selectedVehicleId);
  const selectedScooterId = useCampusLivingStore((s) => s.selectedScooterId);
  const dayPhase = useCampusLivingStore((s) => s.dayPhase);
  const transitionTurnNumber = useCampusLivingStore((s) => s.transitionTurnNumber);
  const transitionSpeed = useCampusLivingStore((s) => s.transitionSpeed);
  const ambientEffectsEnabled = useCampusLivingStore((s) => s.ambientEffectsEnabled);
  const showBuildingLabels = useCampusLivingStore((s) => s.showBuildingLabels);
  const vehicles = useCampusLivingStore((s) => s.vehicles);
  const parkedScooters = useCampusLivingStore((s) => s.parkedScooters);
  const npcRoutines = useCampusLivingStore((s) => s.npcRoutines);
  const moraleBoostUntil = useCampusLivingStore((s) => s.moraleBoostUntil);

  const syncSnapshot = useCampusLivingStore((s) => s.syncSnapshot);
  const setAmenityBuildTool = useCampusLivingStore((s) => s.setAmenityBuildTool);
  const setDefenseBuildTool = useCampusLivingStore((s) => s.setDefenseBuildTool);
  const selectAmenity = useCampusLivingStore((s) => s.selectAmenity);
  const selectDefense = useCampusLivingStore((s) => s.selectDefense);
  const selectVehicle = useCampusLivingStore((s) => s.selectVehicle);
  const selectScooter = useCampusLivingStore((s) => s.selectScooter);
  const placeAmenity = useCampusLivingStore((s) => s.placeAmenity);
  const placeDefense = useCampusLivingStore((s) => s.placeDefense);
  const triggerDayNightTransition = useCampusLivingStore((s) => s.triggerDayNightTransition);
  const skipNightTransition = useCampusLivingStore((s) => s.skipNightTransition);
  const toggleTransitionSpeed = useCampusLivingStore((s) => s.toggleTransitionSpeed);
  const toggleAmbientEffects = useCampusLivingStore((s) => s.toggleAmbientEffects);
  const toggleBuildingLabels = useCampusLivingStore((s) => s.toggleBuildingLabels);
  const stepSimulation = useCampusLivingStore((s) => s.stepSimulation);

  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  const [viewOptionsOpen, setViewOptionsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });
  const suppressNextClickRef = useRef(false);

  const prevTurnRef = useRef<number>(snapshot.turn.turnNumber);
  const prevRoomRef = useRef<string>(snapshot.room.roomCode);

  useEffect(() => {
    syncSnapshot(snapshot);
  }, [snapshot, syncSnapshot]);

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

  useEffect(() => {
    const timer = window.setInterval(() => {
      stepSimulation(snapshot);
    }, 250);
    return () => window.clearInterval(timer);
  }, [snapshot, stepSimulation]);

  // Track Spacebar for Space+Drag map panning (ignore when typing in inputs)
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable),
      );
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTyping(e.target)) {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleFitCenter = useCallback(() => {
    playPixelSfx('click', sfxEnabled);
    setZoom(1);
    window.requestAnimationFrame(() => {
      const el = viewportRef.current;
      if (!el) return;
      el.scrollTo({
        left: Math.max(0, (el.scrollWidth - el.clientWidth) / 2),
        top: Math.max(0, (el.scrollHeight - el.clientHeight) / 2),
        behavior: 'smooth',
      });
    });
  }, [setZoom, sfxEnabled]);

  const handleViewportMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    const isMiddleClick = e.button === 1;
    const isLeftPan = e.button === 0 && (spacePressed || (!buildTool && !amenityBuildTool));
    if (!isMiddleClick && !isLeftPan) return;

    const el = viewportRef.current;
    if (!el) return;
    if (isMiddleClick || spacePressed) {
      e.preventDefault();
    }
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
  };

  const handleViewportMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 5) {
      st.moved = true;
      setIsDragging(true);
    }
    if (st.moved && viewportRef.current) {
      viewportRef.current.scrollLeft = st.scrollLeft - dx;
      viewportRef.current.scrollTop = st.scrollTop - dy;
    }
  };

  const handleViewportMouseUp = () => {
    const st = dragStateRef.current;
    if (st.active && st.moved) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    }
    st.active = false;
    st.moved = false;
    setIsDragging(false);
  };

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

  const walkwayMasks = useMemo(
    () => computeWalkwayOverlays(snapshot, amenities),
    [snapshot, amenities],
  );

  const terrainEdges = useMemo(() => computeTerrainEdges(snapshot), [snapshot]);

  const activeDisasterId = snapshot.activeEvents[0]?.eventId ?? null;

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
    if (defenseBuildTool) {
      const check = checkDefensePlacement(
        snapshot,
        amenities,
        defenses,
        defenseBuildTool,
        hoveredTile.x,
        hoveredTile.y,
      );
      return {
        kind: 'defense' as const,
        type: defenseBuildTool,
        x: hoveredTile.x,
        y: hoveredTile.y,
        w: 1,
        h: 1,
        ...check,
      };
    }
    return null;
  }, [buildTool, amenityBuildTool, defenseBuildTool, hoveredTile, snapshot, amenities, defenses]);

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
  const isPlacing = buildTool !== null || amenityBuildTool !== null || defenseBuildTool !== null;
  const activePlacementLabel = buildTool
    ? `${BUILDING_META[buildTool].labelTh} (${TechEmpireV1.buildingCatalog[buildTool].footprint.w}×${TechEmpireV1.buildingCatalog[buildTool].footprint.h})`
    : amenityBuildTool
      ? `${AMENITY_META[amenityBuildTool].labelTh} (1×1)`
      : defenseBuildTool
        ? `${DEFENSE_META[defenseBuildTool].labelTh} (${DEFENSE_META[defenseBuildTool].costMoney}G)`
        : null;

  return (
    <div
      className="px-world-backdrop relative flex flex-1 flex-col overflow-hidden"
      onContextMenu={(e) => {
        if (isPlacing) {
          e.preventDefault();
          playPixelSfx('click', sfxEnabled);
          setBuildTool(null);
          setAmenityBuildTool(null);
          setDefenseBuildTool(null);
        }
      }}
    >
      {/* Day/Night Transition Control Strip (only during transition) */}
      {dayPhase !== 'day' && (
        <div className="z-30 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] bg-[#0F2942] px-3.5 py-1.5 text-white">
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
              className="pt-btn-sm inline-flex items-center gap-1 border-[#334155] bg-[#1E293B] px-2 py-0.5 font-mono-num text-[10px] font-black text-[#FACC15]"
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
              className="pt-btn-sm inline-flex items-center gap-1 border-[#06B6D4] bg-[#06B6D4] px-2.5 py-0.5 text-[10px] font-black text-[#0F2942]"
            >
              <SkipForward className="h-3 w-3" />
              <span>ข้าม (Skip)</span>
            </button>
          </div>
        </div>
      )}

      {/* Placement Mode Floating Pill (Top-Center) */}
      {activePlacementLabel && (
        <div className="pointer-events-auto absolute top-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 border-2 border-[#0F2942] bg-[#0F2942] px-3 py-1.5 text-[11px] font-bold text-white shadow-[2px_2px_0_#06B6D4]">
          <Hammer className="h-3.5 w-3.5 shrink-0 text-[#67E8F9]" />
          <span className="whitespace-nowrap">
            กำลังวาง: <strong className="text-[#67E8F9]">{activePlacementLabel}</strong> ·
            คลิกเพื่อวาง · คลิกขวาหรือ ESC เพื่อยกเลิก
          </span>
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setBuildTool(null);
              setAmenityBuildTool(null);
              setDefenseBuildTool(null);
            }}
            aria-label="ยกเลิกโหมดวาง"
            className="ml-1 text-[#94A3B8] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Floating Control Group 1 (Top-Right): Single View Options Popover */}
      <div className={`absolute right-3 z-40 ${dayPhase !== 'day' ? 'top-12' : 'top-3'}`}>
        <button
          type="button"
          onClick={() => {
            playPixelSfx('click', sfxEnabled);
            setViewOptionsOpen((v) => !v);
            setShortcutsOpen(false);
          }}
          title="ตัวเลือกมุมมองแผนที่ & คีย์ลัด"
          className={`inline-flex items-center gap-1.5 !border-[5px] !px-2.5 !py-1 text-xs font-bold ${
            viewOptionsOpen ? 'px-btn-blue' : 'px-btn-slate'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">มุมมอง</span>
        </button>

        {viewOptionsOpen && (
          <div className="px-panel-light absolute top-full right-0 mt-1.5 w-60 !border-[8px] !p-2.5 text-xs shadow-[3px_3px_0_#142233]">
            <div className="mb-2 flex items-center justify-between border-b border-[#E2E8F0] pb-1.5">
              <span className="font-mono-num text-[10px] font-black text-[#475569]">
                VIEW OPTIONS · {map.width}×{map.height}
              </span>
              <button
                type="button"
                onClick={() => setViewOptionsOpen(false)}
                aria-label="ปิดตัวเลือกมุมมอง"
                className="text-[#94A3B8] hover:text-[#0F2942]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={toggleEmotes}
                className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>Emote Bubbles</span>
                </span>
                <span
                  className={`font-mono-num text-[10px] font-black ${
                    showEmotes ? 'text-[#10B981]' : 'text-[#94A3B8]'
                  }`}
                >
                  {showEmotes ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  toggleTransitionSpeed();
                }}
                className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>ความเร็วเปลี่ยนวัน</span>
                </span>
                <span className="font-mono-num text-[10px] font-black text-[#1D4ED8]">
                  {transitionSpeed === 'fast' ? 'FAST' : '1x'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  cycleTimeOfDay();
                }}
                className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <TimeIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>Preview แสงเวลา</span>
                </span>
                <span className="font-mono-num text-[10px] font-black uppercase text-[#0F2942]">
                  {timeOfDay}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleSfx}
                className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  {sfxEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-[#10B981]" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-[#94A3B8]" />
                  )}
                  <span>เสียง 8-Bit SFX</span>
                </span>
                <span
                  className={`font-mono-num text-[10px] font-black ${
                    sfxEnabled ? 'text-[#10B981]' : 'text-[#94A3B8]'
                  }`}
                >
                  {sfxEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleCoords}
                className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Grid3X3 className="h-3.5 w-3.5 text-[#475569]" />
                  <span>แสดงพิกัดช่อง (x,y)</span>
                </span>
                <span
                  className={`font-mono-num text-[10px] font-black ${
                    showCoords ? 'text-[#10B981]' : 'text-[#94A3B8]'
                  }`}
                >
                  {showCoords ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  toggleAmbientEffects();
                }}
                className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Wind className="h-3.5 w-3.5 text-[#06B6D4]" />
                  <span>Ambient &amp; Wind</span>
                </span>
                <span
                  className={`font-mono-num text-[10px] font-black ${
                    ambientEffectsEnabled ? 'text-[#10B981]' : 'text-[#94A3B8]'
                  }`}
                >
                  {ambientEffectsEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  toggleBuildingLabels();
                }}
                className="flex w-full items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>ป้ายชื่ออาคารตลอด</span>
                </span>
                <span
                  className={`font-mono-num text-[10px] font-black ${
                    showBuildingLabels ? 'text-[#10B981]' : 'text-[#94A3B8]'
                  }`}
                >
                  {showBuildingLabels ? 'ON' : 'OFF'}
                </span>
              </button>

              {sessionMode === 'sandbox' && (
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={!canAffordExpand || map.width >= MAP_MAX_WIDTH}
                    onClick={() => expandMapLocal('right')}
                    className="pt-btn-sm inline-flex items-center justify-center gap-1 bg-[#ECFDF5] px-2 py-1 text-[10px] font-extrabold text-[#047857] disabled:opacity-45"
                  >
                    <ArrowRightToLine className="h-3 w-3" />
                    <span>+ขวา ({expandCost}G)</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAffordExpand || map.height >= MAP_MAX_HEIGHT}
                    onClick={() => expandMapLocal('down')}
                    className="pt-btn-sm inline-flex items-center justify-center gap-1 bg-[#ECFDF5] px-2 py-1 text-[10px] font-extrabold text-[#047857] disabled:opacity-45"
                  >
                    <ArrowDownToLine className="h-3 w-3" />
                    <span>+ล่าง ({expandCost}G)</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setShortcutsOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1D4ED8] hover:underline"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>คีย์ลัด (?)</span>
                </button>
                <a
                  href="/assets/tech-empire/preview.html"
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono-num text-[10px] font-bold text-[#475569] hover:text-[#0F2942] hover:underline"
                >
                  Workbench →
                </a>
              </div>

              {shortcutsOpen && (
                <div className="border border-[#E2E8F0] bg-[#F8FAFC] p-2 font-mono-num text-[10px] text-[#475569]">
                  <div className="flex justify-between">
                    <span>ESC / คลิกขวา</span>
                    <strong className="text-[#0F2942]">ยกเลิก / ปิดแผง</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>B</span>
                    <strong className="text-[#0F2942]">เปิด/พับคลังก่อสร้าง</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>+ / - / 0</span>
                    <strong className="text-[#0F2942]">ซูม / รีเซ็ต 100%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>ลากเมาส์ / Space</span>
                    <strong className="text-[#0F2942]">เลื่อนแผนที่</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Control Group 2 (Bottom-Right): Compact Zoom + Fit Cluster */}
      <div className="px-panel-dark absolute right-3 bottom-3 z-40 flex items-center !border-[5px] !p-0.5 text-white shadow-[2px_2px_0_#142233]">
        <button
          type="button"
          onClick={() => {
            playPixelSfx('click', sfxEnabled);
            setZoom(zoom - 0.15);
          }}
          aria-label="Zoom out"
          title="ซูมออก (-)"
          className="px-2 py-1 text-[#CBD5E1] hover:bg-white/10 hover:text-white"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="px-font-num w-10 border-x border-white/15 text-center text-[11px] font-bold text-[#67E8F9]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => {
            playPixelSfx('click', sfxEnabled);
            setZoom(zoom + 0.15);
          }}
          aria-label="Zoom in"
          title="ซูมเข้า (+)"
          className="px-2 py-1 text-[#CBD5E1] hover:bg-white/10 hover:text-white"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleFitCenter}
          aria-label="Fit map"
          title="จัดกึ่งกลางและรีเซ็ต 100% (0)"
          className="inline-flex items-center gap-1 border-l border-white/15 px-2 py-1 text-[10px] font-bold text-[#FBBF24] hover:bg-white/10"
        >
          <Maximize2 className="h-3 w-3" />
          <span>Fit</span>
        </button>
      </div>

      {/* Scrollable & Pannable 2D Map Viewport */}
      <div
        ref={viewportRef}
        onMouseDown={handleViewportMouseDown}
        onMouseMove={handleViewportMouseMove}
        onMouseUp={handleViewportMouseUp}
        onMouseLeave={() => {
          handleViewportMouseUp();
          setHoveredTile(null);
        }}
        className={`flex flex-1 items-center justify-center overflow-auto p-3 sm:p-4 ${
          isDragging ? 'cursor-grabbing select-none' : spacePressed ? 'cursor-grab' : ''
        }`}
      >
        <div
          key={activeDisasterId ?? 'calm'}
          className={`relative shrink-0 overflow-hidden border-[3px] border-[#142233] bg-[#5BA652] ring-4 ring-[#0F2942]/45 shadow-[0_8px_24px_rgba(10,24,42,0.55)] ${
            activeDisasterId && ambientEffectsEnabled ? 'pt-disaster-shake' : ''
          }`}
          style={{
            width: map.width * tileSize,
            height: map.height * tileSize,
          }}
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
                    if (suppressNextClickRef.current) return;
                    if (buildTool) {
                      void placeBuilding(x, y);
                    } else if (amenityBuildTool) {
                      placeAmenity(snapshot, x, y);
                    } else if (defenseBuildTool) {
                      placeDefense(snapshot, x, y);
                    } else {
                      playPixelSfx('click', sfxEnabled);
                      selectAmenity(null);
                      selectDefense(null);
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
                      : 'hover:ring-1 hover:ring-[#0F2942]/45 hover:ring-inset'
                  }`}
                >
                  <TerrainPixelSprite
                    sprite={terrainSprite}
                    alt={`${tile.terrain} (${x},${y})`}
                    animated={ambientEffectsEnabled}
                    animDelayMs={terrainDelay}
                  />

                  {walkwayMasks.has(`${x},${y}`) && (
                    <div className="pointer-events-none absolute inset-0 z-4">
                      <WalkwayPixelSprite mask={walkwayMasks.get(`${x},${y}`) ?? 0} />
                    </div>
                  )}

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

          {/* Layer 1.2: Soft Edge Transition Caps (Meadow <-> Concrete / Seawall Shadows) */}
          {terrainEdges.map((edge) => (
            <div
              key={edge.id}
              style={{
                left: edge.x * tileSize,
                top: edge.y * tileSize,
                width: tileSize,
                height: tileSize,
              }}
              className="pointer-events-none absolute z-6"
            >
              <TerrainEdgeSprite kind={edge.kind} side={edge.side} />
            </div>
          ))}

          {/* Layer 1.5: Deterministic Natural Clusters & Wind-Wave Props */}
          {mapProps.map((prop) => {
            const spec = getPropSprite(prop.type);
            const ratio = (spec.frameWidth ?? 32) / 64;
            const aspect = (spec.frameHeight ?? 32) / (spec.frameWidth ?? 32);
            const wPx = Math.round(tileSize * ratio * prop.scale * 1.45);
            const hPx = Math.round(wPx * aspect);
            const isNightLamp = prop.type === 'streetlight_night';
            const windWaveDelay = prop.windWave ? -((prop.x + prop.y) * 220) : 0;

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
                  animated={ambientEffectsEnabled}
                  animDelayMs={windWaveDelay}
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
                  if (suppressNextClickRef.current) return;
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
                className={`pt-map-entity group absolute z-10 flex flex-col items-center justify-center p-0.5 ${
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
                  <span className="font-mono-num bg-[#0F2942]/90 px-1 text-[8px] font-black text-[#67E8F9]">
                    L{building.level}
                  </span>
                  {building.status !== 'active' && (
                    <span
                      className={`inline-flex items-center gap-0.5 border px-1 font-mono-num text-[8px] font-black ${statusCfg.cls}`}
                    >
                      <StatusIcon className="h-2.5 w-2.5" />
                      <span>{statusCfg.label}</span>
                    </span>
                  )}
                </div>

                <span
                  className={`pointer-events-none absolute bottom-0.5 max-w-[90%] truncate bg-[#0F2942]/88 px-1.5 text-[9px] font-bold text-white transition-opacity ${
                    showBuildingLabels || isSelected
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {meta.labelTh}
                </span>
              </button>
            );
          })}

          {/* Layer 2.5: Living Campus Amenity Venues */}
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
                  if (suppressNextClickRef.current) return;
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
                className={`pt-map-entity group absolute z-12 flex flex-col items-center justify-center p-0.5 ${
                  isSelected ? 'ring-2 ring-[#06B6D4] ring-offset-1' : ''
                } ${effectiveIsNight ? 'pt-night-lamp-glow' : ''}`}
              >
                <AmenityPixelSprite
                  type={venue.type}
                  className="h-full w-full"
                  animated
                  animDelayMs={delay}
                />

                {/* Warm Door Glow & Meal Table Set when venue is active/occupied */}
                {(visitors > 0 || effectiveIsNight) &&
                  (venue.type === 'restaurant' || venue.type === 'cafe' || venue.type === 'tech_mart') && (
                    <div className="pointer-events-none absolute bottom-1 left-1/2 z-11 -translate-x-1/2 opacity-80">
                      <PropPixelSprite
                        type="door_glow_warm"
                        widthPx={Math.round(tileSize * 0.34)}
                        heightPx={Math.round(tileSize * 0.34)}
                      />
                    </div>
                  )}

                {visitors > 0 && (venue.type === 'restaurant' || venue.type === 'cafe') && (
                  <div className="pointer-events-none absolute right-1 bottom-0.5 z-13">
                    <PropPixelSprite
                      type="table_meal_set"
                      widthPx={Math.round(tileSize * 0.34)}
                      heightPx={Math.round(tileSize * 0.34)}
                      animated={ambientEffectsEnabled}
                    />
                  </div>
                )}

                {visitors > 0 && (
                  <span className="font-mono-num pointer-events-none absolute top-1 right-1 bg-[#F59E0B] px-1 text-[8px] font-black text-[#0F2942]">
                    {visitors} พักเบรก
                  </span>
                )}

                <span
                  className={`pointer-events-none absolute bottom-0.5 max-w-[92%] truncate border border-[#0F2942]/30 bg-white/95 px-1.5 text-[9px] font-extrabold text-[#0F2942] transition-opacity ${
                    showBuildingLabels || isSelected
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {meta.labelTh}
                </span>
              </button>
            );
          })}

          {/* Layer 2.6: Disaster Defense Structures (Tsunami Wall, Volcano Shield, EMP Jammer) */}
          {defenses.map((def) => {
            const meta = DEFENSE_META[def.type];
            const isSelected = selectedDefenseId === def.id;
            const delay = getTileAnimDelayMs(def.x, def.y, 1000);
            return (
              <button
                key={def.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressNextClickRef.current) return;
                  playPixelSfx('click', sfxEnabled);
                  selectDefense(def.id);
                }}
                style={{
                  left: def.x * tileSize,
                  top: def.y * tileSize,
                  width: tileSize,
                  height: tileSize,
                }}
                className={`pt-map-entity group absolute z-14 flex flex-col items-center justify-center p-0.5 ${
                  isSelected ? 'ring-2 ring-[#06B6D4] ring-offset-1' : ''
                } ${effectiveIsNight ? 'pt-night-building-glow' : ''}`}
              >
                <DefensePixelSprite
                  type={def.type}
                  className="h-full w-full"
                  animated
                  animDelayMs={delay}
                />
                <span
                  className={`pointer-events-none absolute bottom-0.5 max-w-[92%] truncate border border-[#0F2942]/40 bg-[#ECFEFF]/95 px-1.5 text-[9px] font-black text-[#0E7490] transition-opacity ${
                    showBuildingLabels || isSelected
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {meta.labelTh}
                </span>
              </button>
            );
          })}

          {/* Build Placement Footprint Preview Ghost with Explicit Reason */}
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
                  className="h-[75%] w-[82%] opacity-85"
                />
              ) : hoverPlacement.kind === 'amenity' ? (
                <AmenityPixelSprite
                  type={hoverPlacement.type}
                  animated={false}
                  className="h-[75%] w-[75%] opacity-90"
                />
              ) : (
                <DefensePixelSprite
                  type={hoverPlacement.type}
                  animated={false}
                  className="h-[75%] w-[75%] opacity-90"
                />
              )}
              <span
                className={`border px-1.5 py-0.5 text-[10px] font-black ${
                  hoverPlacement.valid
                    ? 'border-[#10B981] bg-white text-[#047857]'
                    : 'border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]'
                }`}
              >
                {hoverPlacement.valid
                  ? 'วางที่นี่ได้'
                  : formatShortPlacementError(hoverPlacement.reason)}
              </span>
            </div>
          )}

          {/* Layer 2.8: Parked Scooters beside Shops (Clickable with Tooltip) */}
          {parkedScooters.map((sc) => {
            const isSelected = selectedScooterId === sc.id;
            return (
              <div
                key={sc.id}
                style={{ left: sc.x * tileSize, top: sc.y * tileSize }}
                className="absolute z-28 -translate-x-1/2 -translate-y-1/2"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playPixelSfx('click', sfxEnabled);
                    selectScooter(isSelected ? null : sc.id);
                  }}
                  title={`E-Scooter ของ ${sc.ownerName} — จอดพักที่ ${sc.venueLabel}`}
                  className="pt-map-entity block"
                >
                  <PropPixelSprite
                    type="parked_scooter"
                    widthPx={Math.round(tileSize * 0.34)}
                    heightPx={Math.round(tileSize * 0.34)}
                  />
                </button>
                {isSelected && (
                  <div className="absolute bottom-full left-1/2 z-50 mb-1 w-44 -translate-x-1/2 border-2 border-[#0F2942] bg-[#0F2942] p-2 text-left text-[10px] text-white shadow-[2px_2px_0_#06B6D4]">
                    <div className="flex items-center gap-1 font-mono-num font-black text-[#67E8F9]">
                      <Sparkles className="h-3 w-3 shrink-0" />
                      <span>E-Scooter ({sc.ownerName})</span>
                    </div>
                    <div className="mt-0.5 text-[#E2E8F0]">จอดพักที่ {sc.venueLabel}</div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Layer 3: Animated 4-Frame NPCs (8 Actions + Scooter Riders + Staged Boarding) */}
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
            const isBoarded = Boolean(routine?.boarded);
            const ridingDir = routine?.ridingScooter ?? null;

            const spriteState =
              employee.state === 'evacuating'
                ? 'evacuating'
                : (routine?.actionState ?? employee.state);

            const activeEmote: EmoteType | null =
              dayPhase === 'night'
                ? 'sleep'
                : dayPhase === 'dusk_commute'
                  ? 'home'
                  : moraleActive
                    ? 'happy'
                    : (routine?.emote ?? (employee.state === 'working' ? 'code' : null));

            const moveMs = routine?.moveDurationMs ?? 650;

            return (
              <button
                key={employee.employeeId}
                type="button"
                title={`${employee.name} — ${routine?.statusText ?? employee.state}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressNextClickRef.current) return;
                  playPixelSfx('click', sfxEnabled);
                  selectAmenity(null);
                  selectVehicle(null);
                  selectScooter(null);
                  selectEmployee(employee.employeeId);
                }}
                style={{
                  left: 0,
                  top: 0,
                  transform: `translate3d(${Math.round(leftPx)}px, ${Math.round(topPx)}px, 0) translate(-50%, -50%) scale(${isBoarded ? 0 : 1})`,
                  transition: `transform ${moveMs}ms linear, opacity 260ms ease`,
                  willChange: 'transform',
                }}
                className={`pt-map-entity absolute z-30 p-0.5 ${
                  isSelected ? 'bg-[#06B6D4]/25 ring-2 ring-[#06B6D4]' : ''
                } ${isFocused ? 'pt-focus-ping z-35' : ''} ${
                  isBoarded ? 'pointer-events-none opacity-0' : dayPhase === 'night' ? 'opacity-80' : ''
                }`}
              >
                <div className="relative flex flex-col items-center">
                  <div className="-mb-1 flex items-center gap-0.5">
                    {showEmotes && activeEmote && (
                      <EmotePixelSprite type={activeEmote} sizePx={18} />
                    )}
                    <span className="bg-[#0F2942]/90 px-1 font-mono-num text-[8px] font-bold whitespace-nowrap text-[#F8FAFC]">
                      {employee.name}
                    </span>
                  </div>
                  {ridingDir ? (
                    <div className="relative" style={{ width: npcSizePx, height: npcSizePx }}>
                      <VehiclePixelSprite type="scooter" direction={ridingDir} sizePx={npcSizePx} />
                      <div className="pointer-events-none absolute inset-0">
                        <NpcRiderOverlaySprite
                          role={employee.role}
                          direction={ridingDir}
                          sizePx={npcSizePx}
                        />
                      </div>
                    </div>
                  ) : (
                    <NpcPixelSprite
                      role={employee.role}
                      state={spriteState}
                      seedIndex={idx}
                      sizePx={npcSizePx}
                    />
                  )}
                </div>
              </button>
            );
          })}

          {/* Layer 3.5: Commute Vehicles on Road Tiles (Brake Glow + Headlight Cone + Suspension Dip) */}
          {vehicles.map((veh) => {
            const isSelected = selectedVehicleId === veh.id;
            return (
              <div
                key={veh.id}
                style={{
                  left: 0,
                  top: 0,
                  transform: `translate3d(${Math.round(veh.x * tileSize)}px, ${Math.round(veh.y * tileSize)}px, 0) translate(-50%, -50%)`,
                  transition: `transform 950ms ${veh.easing === 'ease-in' ? 'ease-in' : veh.easing === 'ease-out' ? 'ease-out' : 'linear'}`,
                  willChange: 'transform',
                }}
                className="absolute z-32"
              >
                {/* Headlight Cone at Dusk / Dawn */}
                {veh.headlights && (
                  <div
                    className="pointer-events-none absolute top-1/2 z-31 -translate-y-1/2 opacity-80"
                    style={{
                      left: veh.direction === 'left' ? -Math.round(vehicleSizePx * 1.1) : Math.round(vehicleSizePx * 0.65),
                      transform: veh.direction === 'left' ? 'translateY(-50%) scaleX(-1)' : 'translateY(-50%)',
                    }}
                  >
                    <PropPixelSprite
                      type="headlight_cone"
                      widthPx={Math.round(vehicleSizePx * 1.2)}
                      heightPx={Math.round(vehicleSizePx * 0.6)}
                    />
                  </div>
                )}

                {/* Red Brake Glow when stopping for pickup/dropoff */}
                {veh.braking && (
                  <div
                    className="pointer-events-none absolute top-1/2 z-33 -translate-y-1/2"
                    style={{
                      left: veh.direction === 'left' ? Math.round(vehicleSizePx * 0.72) : -6,
                    }}
                  >
                    <PropPixelSprite type="brake_glow" widthPx={16} heightPx={16} />
                  </div>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playPixelSfx('click', sfxEnabled);
                    selectVehicle(isSelected ? null : veh.id);
                  }}
                  title={`${veh.labelTh} — ${veh.statusTh}`}
                  className={`pt-map-entity relative flex flex-col items-center ${
                    veh.bouncing ? 'pt-vehicle-dip' : ''
                  }`}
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

          {/* Layer 4: Ambient Lighting Overlay */}
          <div
            className={`pointer-events-none absolute inset-0 z-35 transition-colors duration-700 ${timeOverlayCls}`}
          />

          {/* Layer 4.2: Soft Translucent Pixel Cloud Shadows (opacity 0.11, never dims buildings!) */}
          {effectiveIsDay && ambientEffectsEnabled && (
            <div className="pointer-events-none absolute inset-0 z-36 overflow-hidden">
              <div className="pt-cloud-drift absolute top-[10%] left-0 w-full opacity-[0.12]">
                <PropPixelSprite
                  type="cloud_shadow_soft"
                  widthPx={Math.round(tileSize * 2.4)}
                  heightPx={Math.round(tileSize * 1.2)}
                />
              </div>
              <div className="pt-cloud-drift-slow absolute top-[55%] left-0 w-full opacity-[0.10]">
                <PropPixelSprite
                  type="cloud_shadow_soft"
                  widthPx={Math.round(tileSize * 2.0)}
                  heightPx={Math.round(tileSize * 1.0)}
                />
              </div>
            </div>
          )}

          {/* Layer 4.5: World-Space Particles, Wind Streaks, Roof Smoke, Seagulls & Night Halos */}
          <CampusParticlesLayer
            snapshot={snapshot}
            amenities={amenities}
            mapProps={mapProps}
            tileSize={tileSize}
            isNight={effectiveIsNight}
            enabled={ambientEffectsEnabled}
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
    </div>
  );
}
