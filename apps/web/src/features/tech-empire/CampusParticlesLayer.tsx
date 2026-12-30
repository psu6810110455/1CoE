import type { TechEmpireV1 } from '@1coe/shared';
import { useMemo } from 'react';
import type { AmenityVenue, MapPropInstance } from './campusLivingStore';
import { PropPixelSprite } from './PixelSprites';

interface CampusParticlesLayerProps {
  snapshot: TechEmpireV1.Snapshot;
  amenities: AmenityVenue[];
  mapProps: MapPropInstance[];
  tileSize: number;
  isNight: boolean;
  enabled: boolean;
}

/**
 * Lightweight GPU-composited world-space particle & atmosphere overlay (~40-55 elements max).
 * Strictly pointer-events-none and respects prefers-reduced-motion via CSS.
 */
export function CampusParticlesLayer({
  snapshot,
  amenities,
  mapProps,
  tileSize,
  isNight,
  enabled,
}: CampusParticlesLayerProps) {
  const { map, buildings } = snapshot.city;
  const activeDisaster = snapshot.activeEvents[0];

  const coastTiles = useMemo(
    () => map.tiles.filter((t) => t.terrain === 'coast'),
    [map.tiles],
  );

  const treeProps = useMemo(
    () =>
      mapProps
        .filter((p) => p.type.startsWith('tree_campus_sway') || p.type === 'palm_sway')
        .slice(0, 6),
    [mapProps],
  );

  const nightLamps = useMemo(
    () => (isNight ? mapProps.filter((p) => p.type === 'streetlight_night').slice(0, 8) : []),
    [mapProps, isNight],
  );

  const boatProps = useMemo(
    () => mapProps.filter((p) => p.type === 'coastal_boat'),
    [mapProps],
  );

  if (!enabled) return null;

  const mapW = map.width * tileSize;
  const mapH = map.height * tileSize;

  return (
    <div className="pointer-events-none absolute inset-0 z-37 overflow-hidden">
      {/* 1. Diagonal Wind Streaks (4 crisp 1-2px translucent lines) */}
      {!isNight &&
        [0, 1, 2, 3].map((idx) => (
          <div
            key={`wind-${idx}`}
            className="pt-wind-streak absolute"
            style={{
              left: `${(idx * 23) % 78}%`,
              top: `${12 + idx * 21}%`,
              width: Math.round(tileSize * (0.65 + (idx % 2) * 0.3)),
              height: idx % 2 === 0 ? 1 : 2,
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.45) 55%, rgba(186,230,253,0) 100%)',
              animationDelay: `${idx * -0.9}s`,
            }}
          />
        ))}

      {/* 2. Drifting Leaves & Blossom Petals from Swaying Trees */}
      {!isNight &&
        treeProps.map((tree, idx) => (
          <span
            key={`leaf-${tree.id}`}
            className="pt-wind-leaf absolute block"
            style={{
              left: (tree.x + tree.offsetXRatio) * tileSize,
              top: (tree.y + tree.offsetYRatio) * tileSize,
              width: 2,
              height: 2,
              backgroundColor: idx % 3 === 0 ? '#FDE68A' : idx % 3 === 1 ? '#A1DB73' : '#F8FAFC',
              animationDelay: `${idx * -0.75}s`,
            }}
          />
        ))}

      {/* 3. Building Roof Smoke, Cooling Steam, Damaged Sparks & Welding Flashes */}
      {buildings.map((b, idx) => {
        const cx = (b.x + b.footprint.w * 0.5) * tileSize;
        const topY = b.y * tileSize + 8;

        if (b.status === 'damaged') {
          return (
            <div key={`bpart-${b.buildingId}`}>
              <span
                className="pt-particle-rise absolute block bg-[#1E293B]"
                style={{ left: cx - 6, top: topY, width: 5, height: 5, animationDelay: `${idx * -0.4}s` }}
              />
              <span
                className="pt-particle-rise absolute block bg-[#F97316]"
                style={{ left: cx + 4, top: topY + 6, width: 3, height: 3, animationDelay: `${idx * -0.9}s` }}
              />
            </div>
          );
        }

        if (b.status === 'repair') {
          return (
            <span
              key={`bpart-${b.buildingId}`}
              className="pt-particle-rise absolute block bg-[#67E8F9]"
              style={{ left: cx, top: topY + 8, width: 3, height: 3, animationDelay: `${idx * -0.3}s` }}
            />
          );
        }

        if (b.status === 'active' && (b.type === 'factory' || b.type === 'power_plant' || b.type === 'mine')) {
          const puffColor = b.type === 'power_plant' ? '#ECFEFF' : '#CBD5E1';
          return (
            <div key={`bpart-${b.buildingId}`}>
              <span
                className="pt-particle-rise absolute block"
                style={{
                  left: cx + (b.footprint.w > 1 ? 14 : 4),
                  top: topY,
                  width: 5,
                  height: 5,
                  backgroundColor: puffColor,
                  animationDelay: `${idx * -0.6}s`,
                }}
              />
              <span
                className="pt-particle-rise absolute block"
                style={{
                  left: cx + (b.footprint.w > 1 ? 22 : -4),
                  top: topY + 2,
                  width: 4,
                  height: 4,
                  backgroundColor: puffColor,
                  animationDelay: `${idx * -0.6 - 1.2}s`,
                }}
              />
            </div>
          );
        }
        return null;
      })}

      {/* 4. Fountain Water Mist at Lounge Parks */}
      {amenities
        .filter((a) => a.type === 'lounge_park')
        .map((park, idx) => (
          <span
            key={`mist-${park.id}`}
            className="pt-particle-rise absolute block bg-[#ECFEFF]"
            style={{
              left: (park.x + 0.5) * tileSize,
              top: (park.y + 0.42) * tileSize,
              width: 3,
              height: 3,
              animationDelay: `${idx * -0.5}s`,
            }}
          />
        ))}

      {/* 5. Coastal Boat Wakes & Gliding Seagulls */}
      {boatProps.map((boat) => (
        <div
          key={`wake-${boat.id}`}
          className="absolute -translate-x-1/2 -translate-y-1/2 opacity-80"
          style={{
            left: (boat.x + boat.offsetXRatio) * tileSize - 10,
            top: (boat.y + boat.offsetYRatio) * tileSize + 8,
          }}
        >
          <PropPixelSprite
            type="boat_wake"
            widthPx={Math.round(tileSize * 0.58)}
            heightPx={Math.round(tileSize * 0.29)}
          />
        </div>
      ))}

      {!isNight && coastTiles.length > 0 && (
        <div
          className="pt-seagull-fly absolute"
          style={{
            left: Math.min(mapW - 24, (coastTiles[0].x + 0.65) * tileSize),
            top: Math.max(8, coastTiles[0].y * tileSize),
          }}
        >
          <PropPixelSprite type="seagull" widthPx={22} heightPx={22} />
        </div>
      )}

      {/* 6. Night Streetlight Halos & Warm Fireflies */}
      {isNight &&
        nightLamps.map((lamp, idx) => (
          <div key={`halo-${lamp.id}`}>
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 opacity-75"
              style={{
                left: (lamp.x + lamp.offsetXRatio + 0.08) * tileSize,
                top: (lamp.y + lamp.offsetYRatio + 0.14) * tileSize,
              }}
            >
              <PropPixelSprite
                type="street_halo_warm"
                widthPx={Math.round(tileSize * 0.9)}
                heightPx={Math.round(tileSize * 0.9)}
              />
            </div>
            <span
              className="pt-firefly absolute block bg-[#FDE68A]"
              style={{
                left: (lamp.x + 0.25) * tileSize,
                top: (lamp.y + 0.3) * tileSize,
                width: 2,
                height: 2,
                animationDelay: `${idx * -0.55}s`,
              }}
            />
          </div>
        ))}

      {/* 7. Active Disaster World Particles */}
      {activeDisaster &&
        [0, 1, 2, 3, 4, 5].map((idx) => {
          const color =
            activeDisaster.type === 'volcano'
              ? idx % 2 === 0
                ? '#F97316'
                : '#1E293B'
              : activeDisaster.type === 'tsunami'
                ? '#ECFEFF'
                : '#4ADE80';
          return (
            <span
              key={`dis-${idx}`}
              className="pt-particle-rise absolute block"
              style={{
                left: `${12 + idx * 15}%`,
                top: `${Math.min(82, 20 + ((idx * 19) % 60))}%`,
                width: 4,
                height: 4,
                backgroundColor: color,
                animationDelay: `${idx * -0.35}s`,
              }}
            />
          );
        })}

      {/* Subtle Deep Ocean Fade on Right Coastal Border */}
      {coastTiles.length > 0 && (
        <div
          className="absolute top-0 right-0 bottom-0 w-6"
          style={{
            background: 'linear-gradient(90deg, rgba(3,105,161,0) 0%, rgba(15,41,66,0.32) 100%)',
          }}
        />
      )}
      <div className="sr-only" aria-hidden="true">
        {mapW}x{mapH}
      </div>
    </div>
  );
}
