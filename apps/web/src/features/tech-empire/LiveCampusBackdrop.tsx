import {
  AmenityPixelSprite,
  BuildingPixelSprite,
  PropPixelSprite,
  TerrainPixelSprite,
  VehiclePixelSprite,
} from './PixelSprites';
import { getTerrainSprite, type TerrainType } from './spriteManifest';

const MINI_W = 8;
const MINI_H = 6;

const MINI_TILES: TerrainType[][] = [
  ['land', 'land', 'road', 'land', 'land', 'land', 'coast', 'coast'],
  ['land', 'land', 'road', 'land', 'land', 'land', 'coast', 'coast'],
  ['road', 'road', 'road', 'road', 'road', 'road', 'coast', 'coast'],
  ['land', 'land', 'road', 'industrial', 'industrial', 'land', 'coast', 'coast'],
  ['land', 'land', 'road', 'industrial', 'industrial', 'land', 'coast', 'coast'],
  ['land', 'land', 'road', 'land', 'land', 'land', 'coast', 'coast'],
];

const TILE_LOOKUP = new Map<string, { x: number; y: number; terrain: TerrainType }>();
for (let y = 0; y < MINI_H; y += 1) {
  for (let x = 0; x < MINI_W; x += 1) {
    TILE_LOOKUP.set(`${x},${y}`, { x, y, terrain: MINI_TILES[y][x] });
  }
}

export function LiveCampusBackdrop() {
  const tilePx = 96;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#1E324A]"
    >
      {/* Subtle Pixel Sky & Coastal Horizon Gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(56,189,248,0.18) 0%, rgba(20,34,51,0.88) 76%)',
        }}
      />

      {/* Living Miniature Rich Campus 2D Map */}
      <div className="absolute inset-0 flex items-center justify-center opacity-55 blur-[1px]">
        <div
          className="relative shrink-0 overflow-hidden border-4 border-[#142233] bg-[#5BA652] shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
          style={{
            width: MINI_W * tilePx,
            height: MINI_H * tilePx,
            transform: 'scale(1.18)',
          }}
        >
          {/* Animated Terrain Layer */}
          {Array.from({ length: MINI_H }).map((_, y) =>
            Array.from({ length: MINI_W }).map((__, x) => {
              const terrain = MINI_TILES[y][x];
              const sprite = getTerrainSprite(terrain, x, y, TILE_LOOKUP);
              return (
                <div
                  key={`${x}-${y}`}
                  className="absolute"
                  style={{ left: x * tilePx, top: y * tilePx, width: tilePx, height: tilePx }}
                >
                  <TerrainPixelSprite
                    sprite={sprite}
                    alt={terrain}
                    animated
                    animDelayMs={-((x * 230 + y * 310) % 1800)}
                  />
                </div>
              );
            }),
          )}

          {/* Animated Showcase Buildings & Amenities */}
          <div className="absolute" style={{ left: 0 * tilePx, top: 0 * tilePx, width: tilePx, height: tilePx }}>
            <BuildingPixelSprite type="office" status="active" animated className="h-full w-full" />
          </div>
          <div className="absolute" style={{ left: 1 * tilePx, top: 1 * tilePx, width: tilePx, height: tilePx }}>
            <BuildingPixelSprite type="research_lab" status="active" animated className="h-full w-full" />
          </div>
          <div className="absolute" style={{ left: 3 * tilePx, top: 0 * tilePx, width: tilePx * 2, height: tilePx }}>
            <BuildingPixelSprite type="power_plant" status="active" animated className="h-full w-full" />
          </div>
          <div className="absolute" style={{ left: 3 * tilePx, top: 3 * tilePx, width: tilePx * 2, height: tilePx }}>
            <BuildingPixelSprite type="factory" status="active" animated className="h-full w-full" />
          </div>
          <div className="absolute" style={{ left: 3 * tilePx, top: 4 * tilePx, width: tilePx * 2, height: tilePx }}>
            <BuildingPixelSprite type="data_center" status="active" animated className="h-full w-full" />
          </div>
          <div className="absolute" style={{ left: 0 * tilePx, top: 3 * tilePx, width: tilePx, height: tilePx }}>
            <BuildingPixelSprite type="mine" status="active" animated className="h-full w-full" />
          </div>
          <div className="absolute" style={{ left: 1 * tilePx, top: 3 * tilePx, width: tilePx, height: tilePx }}>
            <AmenityPixelSprite type="cafe" animated className="h-full w-full" />
          </div>
          <div className="absolute" style={{ left: 1 * tilePx, top: 4 * tilePx, width: tilePx, height: tilePx }}>
            <AmenityPixelSprite type="lounge_park" animated className="h-full w-full" />
          </div>

          {/* Wind-Swaying Nature Props */}
          <div className="absolute" style={{ left: 5 * tilePx + 18, top: 1 * tilePx + 8 }}>
            <PropPixelSprite type="palm_sway" widthPx={64} heightPx={82} animated />
          </div>
          <div className="absolute" style={{ left: 5 * tilePx + 20, top: 4 * tilePx + 8 }}>
            <PropPixelSprite type="palm_sway" widthPx={64} heightPx={82} animated animDelayMs={-700} />
          </div>
          <div className="absolute" style={{ left: 0 * tilePx + 14, top: 4 * tilePx + 14 }}>
            <PropPixelSprite type="tree_campus_sway_0" widthPx={56} heightPx={64} animated />
          </div>
          <div className="absolute" style={{ left: 6 * tilePx + 16, top: 1 * tilePx + 24 }}>
            <PropPixelSprite type="coastal_boat" widthPx={72} heightPx={36} animated />
          </div>

          {/* Animated Campus Shuttle on Main Avenue */}
          <div className="absolute" style={{ left: 3.4 * tilePx, top: 2.2 * tilePx }}>
            <VehiclePixelSprite type="campus_shuttle" direction="right" sizePx={48} animated />
          </div>

          {/* Drifting Pixel Clouds */}
          <div className="pt-cloud-drift absolute top-8 left-0 opacity-20">
            <PropPixelSprite type="cloud_shadow_soft" widthPx={192} heightPx={96} animated={false} />
          </div>
          <div
            className="pt-cloud-drift absolute top-56 left-0 opacity-15"
            style={{ animationDelay: '-14s' }}
          >
            <PropPixelSprite type="cloud_shadow_soft" widthPx={224} heightPx={112} animated={false} />
          </div>
        </div>
      </div>

      {/* Vignette Overlay for High-Contrast Foreground Panel */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(20,34,51,0.38) 0%, rgba(15,28,46,0.82) 100%)',
        }}
      />
    </div>
  );
}
