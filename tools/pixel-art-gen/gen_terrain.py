"""Terrain tile generator (64x64 static + 256x64 animated coast & hazard 4-frame strips)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def gen_land(variant: int) -> PixelCanvas:
    c = PixelCanvas(64, 64, P.GREEN_LIGHT)
    for y in range(0, 64, 4):
        for x in range(0, 64, 4):
            h = (x * 17 + y * 31 + variant * 53) % 29
            if h < 4:
                c.set(x, y, P.GREEN_MID)
                c.set(x + 1, y, P.GREEN_MID)
            elif h == 5:
                c.set(x, y, P.WHITE_BRIGHT)
    if variant == 1:
        for (px, py) in [(10, 12), (44, 18), (22, 46), (50, 50)]:
            c.fill_rect(px, py, 4, 3, P.WHITE_MID)
            c.hline(px, py, 4, P.WHITE_BRIGHT)
            c.hline(px, py + 2, 4, P.WHITE_SHADOW)
    elif variant == 2:
        for (px, py) in [(14, 22), (46, 12), (34, 48)]:
            c.set(px, py, P.GREEN_SHADOW)
            c.set(px + 1, py - 1, P.GREEN_MID)
            c.set(px + 2, py, P.GREEN_SHADOW)
    return c


def gen_road(mask: int) -> PixelCanvas:
    """4-bit road bitmask: N=1, E=2, S=4, W=8."""
    n = bool(mask & 1)
    e = bool(mask & 2)
    s = bool(mask & 4)
    w = bool(mask & 8)

    c = gen_land(mask % 3)

    def draw_sidewalk_box(x0: int, y0: int, x1: int, y1: int) -> None:
        c.fill_rect(x0, y0, x1 - x0, y1 - y0, P.STEEL_LIGHT)
        c.stroke_rect(x0, y0, x1 - x0, y1 - y0, P.WHITE_SHADOW)

    draw_sidewalk_box(12, 12, 52, 52)
    if n:
        draw_sidewalk_box(12, 0, 52, 16)
    if s:
        draw_sidewalk_box(12, 48, 52, 64)
    if w:
        draw_sidewalk_box(0, 12, 16, 52)
    if e:
        draw_sidewalk_box(48, 12, 64, 52)

    c.fill_rect(13, 13, 38, 38, P.STEEL_LIGHT)
    if n:
        c.fill_rect(13, 0, 38, 15, P.STEEL_LIGHT)
    if s:
        c.fill_rect(13, 49, 38, 15, P.STEEL_LIGHT)
    if w:
        c.fill_rect(0, 13, 15, 38, P.STEEL_LIGHT)
    if e:
        c.fill_rect(49, 13, 15, 38, P.STEEL_LIGHT)

    for i in range(0, 64, 8):
        if n and i < 16:
            c.hline(13, i, 4, P.WHITE_MID)
            c.hline(47, i, 4, P.WHITE_MID)
        if s and i >= 48:
            c.hline(13, i, 4, P.WHITE_MID)
            c.hline(47, i, 4, P.WHITE_MID)
        if w and i < 16:
            c.vline(i, 13, 4, P.WHITE_MID)
            c.vline(i, 47, 4, P.WHITE_MID)
        if e and i >= 48:
            c.vline(i, 13, 4, P.WHITE_MID)
            c.vline(i, 47, 4, P.WHITE_MID)

    c.fill_rect(17, 17, 30, 30, P.STEEL_SHADOW)
    if n:
        c.fill_rect(17, 0, 30, 19, P.STEEL_SHADOW)
        c.vline(16, 0, 17, P.WHITE_DARK)
        c.vline(47, 0, 17, P.WHITE_BRIGHT)
    else:
        c.hline(17, 16, 30, P.WHITE_DARK)
    if s:
        c.fill_rect(17, 45, 30, 19, P.STEEL_SHADOW)
        c.vline(16, 47, 17, P.WHITE_DARK)
        c.vline(47, 47, 17, P.WHITE_BRIGHT)
    else:
        c.hline(17, 47, 30, P.WHITE_BRIGHT)
    if w:
        c.fill_rect(0, 17, 19, 30, P.STEEL_SHADOW)
        c.hline(0, 16, 17, P.WHITE_DARK)
        c.hline(0, 47, 17, P.WHITE_BRIGHT)
    else:
        c.vline(16, 17, 30, P.WHITE_DARK)
    if e:
        c.fill_rect(45, 17, 19, 30, P.STEEL_SHADOW)
        c.hline(47, 16, 17, P.WHITE_DARK)
        c.hline(47, 47, 17, P.WHITE_BRIGHT)
    else:
        c.vline(47, 17, 30, P.WHITE_BRIGHT)

    for y in range(2, 62, 6):
        for x in range(2, 62, 6):
            if c.get(x, y) == P.STEEL_SHADOW and ((x + y) % 12 == 0):
                c.set(x, y, P.STEEL_MID)

    if n:
        for y in range(2, 16, 7):
            c.fill_rect(31, y, 2, 4, P.WHITE_BRIGHT)
    if s:
        for y in range(48, 62, 7):
            c.fill_rect(31, y, 2, 4, P.WHITE_BRIGHT)
    if w:
        for x in range(2, 16, 7):
            c.fill_rect(x, 31, 4, 2, P.WHITE_BRIGHT)
    if e:
        for x in range(48, 62, 7):
            c.fill_rect(x, 31, 4, 2, P.WHITE_BRIGHT)

    if (n and s) and not (e or w):
        for y in range(20, 44, 8):
            c.fill_rect(31, y, 2, 4, P.WHITE_BRIGHT)
    elif (e and w) and not (n or s):
        for x in range(20, 44, 8):
            c.fill_rect(x, 31, 4, 2, P.WHITE_BRIGHT)

    degree = int(n) + int(e) + int(s) + int(w)
    if degree >= 3:
        if n:
            for x in range(19, 45, 5):
                c.fill_rect(x, 14, 3, 4, P.WHITE_BRIGHT)
        if s:
            for x in range(19, 45, 5):
                c.fill_rect(x, 46, 3, 4, P.WHITE_BRIGHT)
        if w:
            for y in range(19, 45, 5):
                c.fill_rect(14, y, 4, 3, P.WHITE_BRIGHT)
        if e:
            for y in range(19, 45, 5):
                c.fill_rect(46, y, 4, 3, P.WHITE_BRIGHT)

    return c


def gen_industrial(variant: int) -> PixelCanvas:
    c = PixelCanvas(64, 64, P.STEEL_LIGHT)
    c.hline(0, 0, 64, P.WHITE_BRIGHT)
    c.vline(0, 0, 64, P.WHITE_BRIGHT)
    c.hline(0, 31, 64, P.WHITE_SHADOW)
    c.hline(0, 32, 64, P.WHITE_BRIGHT)
    c.vline(31, 0, 64, P.WHITE_SHADOW)
    c.vline(32, 0, 64, P.WHITE_BRIGHT)
    c.hline(0, 63, 64, P.WHITE_SHADOW)
    c.vline(63, 0, 64, P.WHITE_SHADOW)

    gx, gy = (42, 42) if variant == 0 else (10, 42)
    c.fill_rect(gx, gy, 12, 10, P.STEEL_SHADOW)
    for x in range(gx + 2, gx + 10, 2):
        c.vline(x, gy + 1, 8, P.STEEL_MID)
    c.stroke_rect(gx, gy, 12, 10, P.WHITE_DARK)

    for i in range(6):
        c.set(3 + i, 3, P.ALERT_YELLOW if (i % 2 == 0) else P.STEEL_DARK)
        c.set(3, 3 + i, P.ALERT_YELLOW if (i % 2 == 0) else P.STEEL_DARK)
    return c


def _gen_coast_frame(variant: int, frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64, P.SEA_MID)
    c.fill_rect(26, 0, 38, 64, P.SEA_SHADOW)
    c.dither_rect(22, 0, 6, 64, P.SEA_MID, P.SEA_SHADOW, phase=frame % 2)
    c.fill_rect(48, 0, 16, 64, P.SEA_DARK)
    c.dither_rect(44, 0, 5, 64, P.SEA_SHADOW, P.SEA_DARK, phase=(frame + 1) % 2)

    # Sandy shoreline & concrete seawall on left edge
    c.fill_rect(0, 0, 10, 64, P.SAND_FOAM)
    c.fill_rect(0, 0, 4, 64, P.STEEL_LIGHT)
    c.vline(4, 0, 64, P.WHITE_SHADOW)

    # Gentle advancing/receding white foam along shoreline (4-frame loop: 0, +1, +2, +1)
    foam_surge = (0, 1, 2, 1)[frame]
    for y in range(64):
        wobble = ((y + variant * 7 + frame * 3) // 6) % 3
        fx = 9 + wobble + foam_surge
        c.set(fx, y, P.WHITE_BRIGHT)
        c.set(fx + 1, y, P.ICE_WHITE)
        if frame in (1, 2) and (y % 7 == 0):
            c.set(fx - 1, y, P.ICE_WHITE)

    # Gently drifting sunlit pixel wave ripples
    base_waves = [
        [(22, 12), (38, 28), (28, 48), (52, 16)],
        [(24, 18), (42, 36), (22, 54), (50, 10)],
        [(20, 24), (34, 14), (44, 46), (54, 30)],
    ][variant % 3]
    for idx, (wx, wy) in enumerate(base_waves):
        dx = (-1, 0, 1, 0)[(frame + idx) % 4]
        col_top = P.ICE_WHITE if (frame + idx) % 2 == 0 else P.WHITE_BRIGHT
        c.hline(wx + dx, wy, 7, col_top)
        c.hline(wx + dx + 2, wy + 1, 5, P.CYAN_LIGHT)
    return c


def _gen_hazard_frame(variant: int, frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64, P.WHITE_MID)
    c.fill_rect(6, 6, 52, 52, P.STEEL_LIGHT)

    # Diagonal yellow-navy hazard border
    for y in range(64):
        for x in range(64):
            if x < 6 or x >= 58 or y < 6 or y >= 58:
                stripe = ((x + y + variant * 3) // 4) % 2
                c.set(x, y, P.ALERT_YELLOW if stripe == 0 else P.NAVY)

    # Center warning diamond with subtle pulse
    cx, cy = 32, 32
    fill_col = P.ALERT_YELLOW if frame == 2 else P.ALERT_ORANGE
    for dy in range(-12, 13):
        span = 12 - abs(dy)
        for dx in range(-span, span + 1):
            col = P.ALERT_RED if abs(dx) == span or abs(dy) == 12 else fill_col
            c.set(cx + dx, cy + dy, col)
    c.fill_rect(31, 25, 2, 8, P.WHITE_BRIGHT)
    c.fill_rect(31, 35, 2, 2, P.WHITE_BRIGHT)

    # Slow rotating corner warning beacons (4 distinct frames clockwise)
    corners = [(8, 8), (52, 8), (52, 52), (8, 52)]
    for idx, (bx, by) in enumerate(corners):
        is_primary = idx == frame
        is_trail = (idx + 1) % 4 == frame
        if is_primary:
            c.fill_rect(bx, by, 4, 4, P.ALERT_RED)
            c.fill_rect(bx + 1, by + 1, 2, 2, P.WHITE_BRIGHT if frame % 2 == 0 else P.ALERT_YELLOW)
        elif is_trail:
            c.fill_rect(bx, by, 4, 4, P.ALERT_ORANGE)
            c.fill_rect(bx + 1, by + 1, 2, 2, P.ALERT_YELLOW)
        else:
            c.fill_rect(bx, by, 4, 4, P.ALERT_DARK)
    return c


def generate_all_terrain(out_dir: Path) -> list[dict]:
    entries: list[dict] = []
    for i in range(3):
        name = f"land_{i}.png"
        gen_land(i).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0}
        )

    for mask in range(16):
        name = f"road_{mask}.png"
        gen_road(mask).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0}
        )

    for i in range(2):
        name = f"industrial_{i}.png"
        gen_industrial(i).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0}
        )

    for i in range(3):
        name = f"coast_{i}.png"
        pack_strip([_gen_coast_frame(i, f) for f in range(4)]).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 4, "frameWidth": 64, "frameHeight": 64, "durationMs": 1900}
        )

    for i in range(2):
        name = f"hazard_{i}.png"
        pack_strip([_gen_hazard_frame(i, f) for f in range(4)]).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 4, "frameWidth": 64, "frameHeight": 64, "durationMs": 1800}
        )

    return entries
