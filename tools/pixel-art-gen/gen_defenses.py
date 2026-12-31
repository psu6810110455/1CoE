"""Animated 4-frame Disaster Defense structure sprites (256x64 = four 64x64 frames, 3 PNGs)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def _gen_tsunami_wall_frame(frame: int) -> PixelCanvas:
    """Reinforced coastal tsunami barrier wall with active hydraulic floodgate & blue beacon."""
    c = PixelCanvas(64, 64)
    # Stable foundation pad (y=50..56, base row y=54 constant)
    c.fill_rect(6, 50, 52, 7, P.STEEL_SHADOW)
    c.hline(6, 50, 52, P.STEEL_LIGHT)
    c.hline(6, 54, 52, P.STEEL_DARK)

    # Sloped concrete wave-deflector bulkhead
    c.fill_rect(8, 22, 48, 29, P.WHITE_MID)
    c.fill_rect(8, 22, 48, 6, P.WHITE_BRIGHT)
    c.fill_rect(10, 44, 44, 7, P.WHITE_SHADOW)
    # Reinforced vertical steel ribs
    for rx in (12, 24, 36, 48):
        c.fill_rect(rx, 24, 4, 26, P.STEEL_MID)
        c.vline(rx, 24, 26, P.STEEL_LIGHT)
        c.vline(rx + 3, 24, 26, P.STEEL_DARK)

    # Hydraulic energy-barrier crest (4-frame animated cyan water-repel shimmer)
    c.fill_rect(10, 16, 44, 6, P.BLUE_DARK)
    c.hline(10, 16, 44, P.BLUE_LIGHT)
    bar_x = 12 + frame * 9
    c.fill_rect(bar_x, 18, 12, 2, P.CYAN_LIGHT)
    c.hline(bar_x + 2, 18, 8, P.ICE_WHITE)

    # Corner warning hydro-beacons
    b_col = P.CYAN_LIGHT if frame in (0, 2) else P.ALERT_YELLOW
    c.fill_rect(9, 12, 4, 4, P.NAVY)
    c.fill_rect(10, 13, 2, 2, b_col)
    c.fill_rect(51, 12, 4, 4, P.NAVY)
    c.fill_rect(52, 13, 2, 2, P.ICE_WHITE if frame == 1 else b_col)

    # Water splash deflected at bottom-right (frames 1 & 3)
    if frame == 1:
        c.set(54, 46, P.CYAN_LIGHT)
        c.set(55, 44, P.ICE_WHITE)
    elif frame == 2:
        c.set(55, 45, P.CYAN_LIGHT)
        c.set(56, 43, P.WHITE_BRIGHT)
    elif frame == 3:
        c.set(54, 47, P.SEA_MID)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _gen_volcano_shield_frame(frame: int) -> PixelCanvas:
    """Thermal ash-filtration dome with heat-dissipating vents & orange-cyan cooling ring."""
    c = PixelCanvas(64, 64)
    # Stable octagonal base pad (y=50..56)
    c.fill_rect(8, 50, 48, 7, P.STEEL_SHADOW)
    c.hline(8, 50, 48, P.STEEL_LIGHT)
    c.hline(8, 54, 48, P.STEEL_DARK)

    # Lower armored thermal collar
    c.fill_rect(10, 38, 44, 13, P.STEEL_MID)
    c.hline(10, 38, 44, P.STEEL_LIGHT)
    for vx in (15, 25, 35, 45):
        c.fill_rect(vx, 42, 5, 5, P.STEEL_DARK)
        c.hline(vx + 1, 44, 3, P.ALERT_ORANGE if (frame + vx) % 2 == 0 else P.CYAN_MID)

    # Geodesic protective dome
    c.fill_ellipse(32, 34, 21, 17, P.WHITE_MID)
    c.fill_ellipse(30, 31, 17, 13, P.WHITE_BRIGHT)
    c.fill_ellipse(32, 33, 12, 9, P.CYAN_DARK)
    c.fill_ellipse(31, 31, 9, 6, P.CYAN_MID)
    # Pulsing thermal shield core (4 distinct frames)
    core_cols = (P.CYAN_LIGHT, P.ICE_WHITE, P.CYAN_LIGHT, P.BLUE_LIGHT)
    c.fill_ellipse(31, 30, 5 + (frame % 2), 3, core_cols[frame])

    # Top exhaust purifier chimney releasing clean cool mist
    c.fill_rect(28, 12, 8, 6, P.STEEL_SHADOW)
    c.hline(28, 12, 8, P.WHITE_BRIGHT)
    mist_x = (30, 31, 32, 33)[frame]
    c.fill_rect(mist_x, 7 - (frame % 2), 3, 2, P.ICE_WHITE)
    c.set(mist_x + 1, 5, P.CYAN_LIGHT)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _gen_alien_jammer_frame(frame: int) -> PixelCanvas:
    """High-tech EMP anti-alien dish & twin plasma coils emitting jamming pulses."""
    c = PixelCanvas(64, 64)
    # Stable base pad (y=50..56)
    c.fill_rect(8, 50, 48, 7, P.STEEL_SHADOW)
    c.hline(8, 50, 48, P.STEEL_LIGHT)
    c.hline(8, 54, 48, P.STEEL_DARK)

    # Central command bunker
    c.fill_rect(14, 34, 36, 17, P.NAVY)
    c.fill_rect(16, 36, 32, 13, P.BLUE_DARK)
    c.hline(14, 34, 36, P.BLUE_LIGHT)
    c.glass_window(22, 39, 20, 7, lit=True)

    # Twin side EMP coils
    for cx in (12, 46):
        c.fill_rect(cx, 24, 6, 26, P.STEEL_MID)
        c.vline(cx, 24, 26, P.STEEL_LIGHT)
        for ry in (28, 34, 40):
            c.hline(cx, ry, 6, P.CYAN_LIGHT if (frame % 2 == 0) else P.GREEN_MID)

    # Central spire & rotating jamming emitter ring
    c.fill_rect(30, 14, 4, 20, P.STEEL_LIGHT)
    c.fill_rect(26, 22, 12, 4, P.BLUE_MID)
    c.fill_rect(29, 10, 6, 5, P.CYAN_MID)
    c.fill_rect(30, 11, 4, 3, P.ICE_WHITE if frame in (1, 3) else P.CYAN_LIGHT)

    # Expanding 4-frame EMP pulse rings above spire
    ring_r = 5 + frame * 3
    ring_col = P.GREEN_MID if frame in (1, 3) else P.CYAN_LIGHT
    c.hline(max(4, 32 - ring_r), 6 + (frame % 2), min(56, ring_r * 2), ring_col)
    if frame >= 2:
        c.set(32 - ring_r + 1, 8, P.ICE_WHITE)
        c.set(32 + ring_r - 1, 8, P.ICE_WHITE)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def generate_all_defenses(out_dir: Path) -> list[dict]:
    out_dir.mkdir(parents=True, exist_ok=True)
    specs = [
        ("tsunami_wall.png", _gen_tsunami_wall_frame, 1000),
        ("volcano_shield.png", _gen_volcano_shield_frame, 1100),
        ("alien_jammer.png", _gen_alien_jammer_frame, 900),
    ]
    entries: list[dict] = []
    for name, fn, dur in specs:
        pack_strip([fn(f) for f in range(4)]).save(out_dir / name)
        entries.append(
            {
                "path": f"defenses/{name}",
                "frames": 4,
                "frameWidth": 64,
                "frameHeight": 64,
                "durationMs": dur,
            }
        )
    return entries
