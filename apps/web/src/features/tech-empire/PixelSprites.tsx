import type { TechEmpireV1 } from '@1coe/shared';
import { type CSSProperties, useState } from 'react';
import {
  type AmenityType,
  type DefenseType,
  type EmoteType,
  getAmenitySprite,
  getBuildingSprite,
  getDefenseSprite,
  getDisasterSpriteUrl,
  getEmoteSpriteUrl,
  getNpcRiderSpriteUrl,
  getNpcSpriteUrl,
  getPropSprite,
  getTerrainEdgeSpriteUrl,
  getUiIconUrl,
  getVehicleSprite,
  getWalkwaySpriteUrl,
  type NpcActionState,
  type PropType,
  type SpriteDescriptor,
  type TerrainEdgeKind,
  type TerrainEdgeSide,
  type UiIconName,
  type VehicleDirection,
  type VehicleType,
} from './spriteManifest';

export function PixelIcon({
  name,
  size = 16,
  className = '',
  alt = '',
}: {
  name: UiIconName;
  size?: number;
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src={getUiIconUrl(name)}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      className={`px-icon ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

interface SpriteCSSProperties extends CSSProperties {
  '--sprite-w'?: string;
}

interface BuildingSpriteProps {
  type: TechEmpireV1.Building['type'];
  status?: TechEmpireV1.Building['status'];
  className?: string;
  animated?: boolean;
  animDelayMs?: number;
}

function LegacyBuildingSvg({
  type,
  className,
}: {
  type: TechEmpireV1.Building['type'];
  className: string;
}) {
  const isWide = type === 'power_plant' || type === 'factory' || type === 'data_center';
  return (
    <svg viewBox={isWide ? '0 0 48 32' : '0 0 32 32'} className={`${className} pixelated`}>
      <rect x="4" y="8" width={isWide ? 40 : 24} height="18" fill="#1D4ED8" />
      <rect x="8" y="12" width={isWide ? 32 : 16} height="8" fill="#67E8F9" />
    </svg>
  );
}

export function BuildingPixelSprite({
  type,
  status = 'active',
  className = 'h-14 w-14',
  animated = true,
  animDelayMs = 0,
}: BuildingSpriteProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const { src, frames, durationMs } = getBuildingSprite(type, status);

  if (failedSrc === src) {
    return <LegacyBuildingSvg type={type} className={className} />;
  }

  const shouldAnimate = animated && frames > 1 && durationMs > 0;

  return (
    <div className={`${className} relative overflow-hidden select-none`}>
      <img
        src={src}
        alt={`${type} ${status}`}
        draggable={false}
        onError={() => setFailedSrc(src)}
        className={`pixelated block h-full max-w-none select-none ${
          shouldAnimate ? 'animate-strip-4' : ''
        }`}
        style={{
          width: `${frames * 100}%`,
          animationDuration: shouldAnimate ? `${durationMs}ms` : undefined,
          animationDelay: shouldAnimate && animDelayMs !== 0 ? `${animDelayMs}ms` : undefined,
        }}
      />
    </div>
  );
}

interface TerrainSpriteProps {
  sprite: SpriteDescriptor;
  alt: string;
  animated?: boolean;
  animDelayMs?: number;
}

export function TerrainPixelSprite({
  sprite,
  alt,
  animated = true,
  animDelayMs = 0,
}: TerrainSpriteProps) {
  const shouldAnimate = animated && sprite.frames > 1 && sprite.durationMs > 0;
  return (
    <div className="pointer-events-none relative h-full w-full overflow-hidden select-none">
      <img
        src={sprite.src}
        alt={alt}
        draggable={false}
        className={`pixelated block h-full max-w-none select-none ${
          shouldAnimate ? 'animate-strip-4' : ''
        }`}
        style={{
          width: `${sprite.frames * 100}%`,
          animationDuration: shouldAnimate ? `${sprite.durationMs}ms` : undefined,
          animationDelay: shouldAnimate && animDelayMs !== 0 ? `${animDelayMs}ms` : undefined,
        }}
      />
    </div>
  );
}

interface NpcSpriteProps {
  state: NpcActionState;
  role?: string;
  seedIndex?: number;
  sizePx?: number;
  animated?: boolean;
}

const FALLBACK_SHIRTS = ['#1D4ED8', '#06B6D4', '#FACC15', '#0F2942', '#F97316'];

export function NpcPixelSprite({
  state,
  role = 'software_engineer',
  seedIndex = 0,
  sizePx = 36,
  animated = true,
}: NpcSpriteProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = getNpcSpriteUrl(role, state);

  if (failedUrl === url) {
    const shirt = FALLBACK_SHIRTS[seedIndex % FALLBACK_SHIRTS.length];
    return (
      <svg
        viewBox="0 0 16 18"
        style={{ width: sizePx, height: sizePx }}
        className="pixelated drop-shadow-xs"
      >
        <rect x="5" y="2" width="6" height="5" fill="#FEF3C7" />
        <rect x="4" y="7" width="8" height="6" fill={shirt} />
        <rect x="5" y="13" width="2" height="3" fill="#0F2942" />
        <rect x="9" y="13" width="2" height="3" fill="#0F2942" />
      </svg>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${role} ${state}`}
      className="relative shrink-0 overflow-hidden select-none"
      style={{ width: sizePx, height: sizePx }}
    >
      <img
        src={url}
        alt={`${role} ${state}`}
        draggable={false}
        onError={() => setFailedUrl(url)}
        className={`pixelated block h-full max-w-none select-none ${
          animated ? 'animate-strip-4' : ''
        }`}
        style={{
          width: '400%',
          animationDuration: animated ? (state === 'evacuating' ? '480ms' : '680ms') : undefined,
          animationDelay: animated ? `-${(seedIndex * 170) % 680}ms` : undefined,
        }}
      />
    </div>
  );
}

interface DisasterOverlaySpriteProps {
  type: TechEmpireV1.Snapshot['activeEvents'][number]['type'];
  sizePx: number;
}

export function DisasterOverlaySprite({ type, sizePx }: DisasterOverlaySpriteProps) {
  const url = getDisasterSpriteUrl(type);
  const spriteStyle: SpriteCSSProperties = {
    '--sprite-w': `${sizePx}px`,
    backgroundImage: `url("${url}")`,
    backgroundSize: `${sizePx * 4}px ${sizePx}px`,
    backgroundRepeat: 'no-repeat',
  };

  return (
    <div
      aria-hidden="true"
      className="pixelated animate-sprite-4 pointer-events-none h-full w-full"
      style={spriteStyle}
    />
  );
}

interface AmenitySpriteProps {
  type: AmenityType;
  className?: string;
  animated?: boolean;
  animDelayMs?: number;
}

export function AmenityPixelSprite({
  type,
  className = 'h-full w-full',
  animated = true,
  animDelayMs = 0,
}: AmenitySpriteProps) {
  const { src, frames, durationMs } = getAmenitySprite(type);
  const shouldAnimate = animated && frames > 1 && durationMs > 0;
  return (
    <div className={`${className} relative overflow-hidden select-none`}>
      <img
        src={src}
        alt={type}
        draggable={false}
        className={`pixelated block h-full max-w-none select-none ${
          shouldAnimate ? 'animate-strip-4' : ''
        }`}
        style={{
          width: `${frames * 100}%`,
          animationDuration: shouldAnimate ? `${durationMs}ms` : undefined,
          animationDelay: shouldAnimate && animDelayMs !== 0 ? `${animDelayMs}ms` : undefined,
        }}
      />
    </div>
  );
}

interface DefenseSpriteProps {
  type: DefenseType;
  className?: string;
  animated?: boolean;
  animDelayMs?: number;
}

export function DefensePixelSprite({
  type,
  className = 'h-full w-full',
  animated = true,
  animDelayMs = 0,
}: DefenseSpriteProps) {
  const { src, frames, durationMs } = getDefenseSprite(type);
  const shouldAnimate = animated && frames > 1 && durationMs > 0;
  return (
    <div className={`${className} relative overflow-hidden select-none`}>
      <img
        src={src}
        alt={type}
        draggable={false}
        className={`pixelated block h-full max-w-none select-none ${
          shouldAnimate ? 'animate-strip-4' : ''
        }`}
        style={{
          width: `${frames * 100}%`,
          animationDuration: shouldAnimate ? `${durationMs}ms` : undefined,
          animationDelay: shouldAnimate && animDelayMs !== 0 ? `${animDelayMs}ms` : undefined,
        }}
      />
    </div>
  );
}

interface VehicleSpriteProps {
  type: VehicleType;
  direction: VehicleDirection;
  sizePx?: number;
  animated?: boolean;
}

export function VehiclePixelSprite({
  type,
  direction,
  sizePx = 36,
  animated = true,
}: VehicleSpriteProps) {
  const { src, frames, durationMs } = getVehicleSprite(type, direction);
  const shouldAnimate = animated && frames > 1 && durationMs > 0;
  return (
    <div
      className="relative overflow-hidden select-none"
      style={{ width: sizePx, height: sizePx }}
    >
      <img
        src={src}
        alt={`${type} ${direction}`}
        draggable={false}
        className={`pixelated block h-full max-w-none select-none ${
          shouldAnimate ? 'animate-strip-2' : ''
        }`}
        style={{
          width: `${frames * 100}%`,
          animationDuration: shouldAnimate ? `${durationMs}ms` : undefined,
        }}
      />
    </div>
  );
}

interface PropSpriteProps {
  type: PropType;
  widthPx: number;
  heightPx: number;
  className?: string;
  animated?: boolean;
  animDelayMs?: number;
}

export function PropPixelSprite({
  type,
  widthPx,
  heightPx,
  className = '',
  animated = true,
  animDelayMs = 0,
}: PropSpriteProps) {
  const { src, frames, durationMs } = getPropSprite(type);
  const shouldAnimate = animated && frames > 1 && durationMs > 0;
  return (
    <div
      className={`pointer-events-none relative overflow-hidden select-none ${className}`}
      style={{ width: widthPx, height: heightPx }}
    >
      <img
        src={src}
        alt={type}
        draggable={false}
        className={`pixelated block h-full max-w-none select-none ${
          shouldAnimate ? (frames === 2 ? 'animate-strip-2' : 'animate-strip-4') : ''
        }`}
        style={{
          width: `${frames * 100}%`,
          animationDuration: shouldAnimate ? `${durationMs}ms` : undefined,
          animationDelay: shouldAnimate && animDelayMs !== 0 ? `${animDelayMs}ms` : undefined,
        }}
      />
    </div>
  );
}

export function NpcRiderOverlaySprite({
  role,
  direction,
  sizePx = 36,
  animated = true,
}: {
  role: string;
  direction: VehicleDirection;
  sizePx?: number;
  animated?: boolean;
}) {
  return (
    <div
      className="pointer-events-none relative overflow-hidden select-none"
      style={{ width: sizePx, height: sizePx }}
    >
      <img
        src={getNpcRiderSpriteUrl(role, direction)}
        alt={`${role} rider ${direction}`}
        draggable={false}
        className={`pixelated block h-full max-w-none select-none ${
          animated ? 'animate-strip-2' : ''
        }`}
        style={{
          width: '200%',
          animationDuration: animated ? '320ms' : undefined,
        }}
      />
    </div>
  );
}

export function WalkwayPixelSprite({ mask }: { mask: number }) {
  return (
    <img
      src={getWalkwaySpriteUrl(mask)}
      alt=""
      draggable={false}
      className="pixelated pointer-events-none block h-full w-full select-none"
    />
  );
}

export function TerrainEdgeSprite({
  kind,
  side,
}: {
  kind: TerrainEdgeKind;
  side: TerrainEdgeSide;
}) {
  return (
    <img
      src={getTerrainEdgeSpriteUrl(kind, side)}
      alt=""
      draggable={false}
      className="pixelated pointer-events-none block h-full w-full select-none"
    />
  );
}

interface EmoteSpriteProps {
  type: EmoteType;
  sizePx?: number;
  animated?: boolean;
}

export function EmotePixelSprite({ type, sizePx = 20, animated = true }: EmoteSpriteProps) {
  return (
    <div
      className="relative shrink-0 overflow-hidden select-none"
      style={{ width: sizePx, height: sizePx }}
    >
      <img
        src={getEmoteSpriteUrl(type)}
        alt={type}
        draggable={false}
        className={`pixelated block h-full max-w-none select-none ${
          animated ? 'animate-strip-4' : ''
        }`}
        style={{
          width: '400%',
          animationDuration: animated ? '960ms' : undefined,
        }}
      />
    </div>
  );
}
