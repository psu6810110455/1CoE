"""Animated 4-frame Disaster overlay strip generator (256x64 = four 64x64 frames, 3 PNGs)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def _draw_tsunami_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    shift = frame * 6
    # Advancing turquoise-blue pixel wave crest from right to left
    for y in range(6, 58):
        wave_x = 42 - shift + ((y * 3 + frame * 5) % 7) - 3
        for x in range(max(2, wave_x), 62):
            if x < wave_x + 4:
                c.set(x, y, P.WHITE_BRIGHT if (y + frame) % 2 == 0 else P.ICE_WHITE)
            elif x < wave_x + 12:
                c.set(x, y, P.SEA_MID)
            elif (x + y) % 2 == 0:
                c.set(x, y, P.SEA_SHADOW)
    # Foam spray droplets
    for i in range(6):
        dx = max(4, 34 - shift - i * 2)
        dy = (10 + i * 9 + frame * 4) % 54 + 4
        c.fill_rect(dx, dy, 2, 2, P.ICE_WHITE)
    return c


def _draw_volcano_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    # Glowing magma cracks at bottom base
    c.line(8, 56, 22, 48, P.ALERT_RED)
    c.line(22, 48, 36, 54, P.ALERT_ORANGE)
    c.line(36, 54, 54, 46, P.ALERT_RED)
    c.line(22, 48, 28, 38, P.ALERT_YELLOW if frame % 2 == 0 else P.ALERT_ORANGE)

    # Falling incandescent embers
    embers = [(14, 10), (30, 6), (48, 14), (22, 24), (44, 28), (12, 36)]
    for ex, ey in embers:
        ny = (ey + frame * 8) % 54 + 4
        c.fill_rect(ex, ny, 2, 2, P.ALERT_YELLOW if (ex + frame) % 2 == 0 else P.ALERT_ORANGE)
        c.set(ex, max(2, ny - 1), P.ALERT_RED)

    # Drifting charcoal ash puffs
    for ax, ay in [(16, 16), (38, 12), (28, 30)]:
        nx = (ax + frame * 4) % 52 + 4
        c.fill_rect(nx, ay, 8, 5, P.STEEL_DARK)
        c.hline(nx + 1, ay, 6, P.STEEL_SHADOW)
    return c


def _draw_alien_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    # Pulsing dithered neon cyan-emerald tractor beam cone
    for y in range(4, 60):
        half_w = 8 + (y * 16) // 60
        x0 = 32 - half_w
        x1 = 32 + half_w
        for x in range(x0, x1):
            if ((x + y + frame) & 1) == 0:
                if abs(x - 32) < half_w // 2:
                    c.set(x, y, P.CYAN_LIGHT)
                else:
                    c.set(x, y, P.GREEN_MID)
    # Descending energy rings
    for r in range(3):
        ry = (8 + r * 18 + frame * 5) % 54 + 4
        rw = 8 + (ry * 16) // 60
        c.hline(32 - rw, ry, rw * 2, P.ICE_WHITE)
        c.hline(32 - rw + 2, ry + 1, max(2, rw * 2 - 4), P.CYAN_MID)
    return c


def generate_all_disasters(out_dir: Path) -> list[str]:
    generators = {
        "tsunami": _draw_tsunami_frame,
        "volcano": _draw_volcano_frame,
        "alien": _draw_alien_frame,
    }
    files: list[str] = []
    for name, fn in generators.items():
        frames = [fn(f) for f in range(4)]
        strip = pack_strip(frames)
        out_name = f"{name}.png"
        strip.save(out_dir / out_name)
        files.append(out_name)
    return files
