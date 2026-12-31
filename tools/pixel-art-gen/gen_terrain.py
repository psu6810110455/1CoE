"""Remade Terrain tile generator: Rich Meadow Grass, Roads, Walkways, Industrial, Coast, Hazard & Edge Caps."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def _ihash(x: int, y: int, seed: int) -> int:
    n = (x * 374761393 + y * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return (n ^ (n >> 16)) & 0xFFFFFFFF


def gen_land(variant: int) -> PixelCanvas:
    """Rich Campus Meadow Green (5 organic variants, zero repetitive gray dashes)."""
    c = PixelCanvas(64, 64, P.MEADOW_BASE_1)

    # 1. Soft organic meadow patches using low-frequency blob centers
    patch_centers = [
        (14 + (variant * 9) % 24, 16 + (variant * 7) % 20, 14, 10, P.MEADOW_BASE_2),
        (46 - (variant * 7) % 20, 44 - (variant * 5) % 18, 15, 11, P.MEADOW_BASE_2),
        (22 + (variant * 11) % 26, 48 - (variant * 9) % 20, 12, 8, P.MEADOW_SHADOW),
        (48 - (variant * 5) % 18, 14 + (variant * 13) % 22, 11, 8, P.MEADOW_SHADOW),
    ]
    for y in range(64):
        for x in range(64):
            for cx, cy, rx, ry, col in patch_centers:
                dx = (x - cx) / rx
                dy = (y - cy) / ry
                dist2 = dx * dx + dy * dy
                if dist2 <= 0.72:
                    c.set(x, y, col)
                elif dist2 <= 1.0 and ((x + y) & 1) == 0:
                    c.set(x, y, col)

    # 2. Organic micro-tufts (sunlit blades & deep shadow blades)
    for y in range(2, 62, 3):
        for x in range(2, 62, 3):
            h = _ihash(x, y, variant + 11) % 64
            if h < 4:
                c.set(x, y, P.MEADOW_HI)
                c.set(x + 1, y - 1, P.MEADOW_TIP if h == 0 else P.MEADOW_HI)
                c.set(x + 1, y, P.MEADOW_BASE_2)
            elif h in (7, 8):
                c.set(x, y, P.MEADOW_DEEP)
                c.set(x + 1, y, P.MEADOW_SHADOW)

    # 3. Variant-specific natural accents
    if variant == 1:
        # Subtle trodden sandy footpath pebbles
        for (px, py) in [(18, 22), (24, 25), (30, 29), (38, 34), (44, 38)]:
            c.fill_rect(px, py, 3, 2, P.STONE_MID)
            c.set(px, py, P.STONE_LIGHT)
            c.set(px + 2, py + 1, P.STONE_SHADOW)
    elif variant == 2:
        # Tiny white & pale-yellow campus wildflowers
        flowers = [(14, 18, P.WHITE_BRIGHT), (17, 20, P.ALERT_YELLOW), (46, 42, P.WHITE_BRIGHT), (49, 44, P.ICE_WHITE)]
        for fx, fy, fcol in flowers:
            c.set(fx, fy + 1, P.MEADOW_DEEP)
            c.set(fx - 1, fy + 1, P.MEADOW_SHADOW)
            c.set(fx + 1, fy + 1, P.MEADOW_SHADOW)
            c.set(fx, fy, fcol)
    elif variant == 3:
        # Sunlit clover meadow tuft cluster
        for (tx, ty) in [(12, 42), (34, 16), (50, 28)]:
            c.set(tx, ty, P.MEADOW_DEEP)
            c.set(tx + 1, ty - 1, P.MEADOW_HI)
            c.set(tx + 2, ty, P.MEADOW_TIP)
            c.set(tx + 3, ty, P.MEADOW_SHADOW)
    elif variant == 4:
        # Soft blue-white meadow blossoms + warm stone fleck
        for (fx, fy, fcol) in [(20, 48, P.CYAN_LIGHT), (23, 46, P.WHITE_BRIGHT), (42, 16, P.ALERT_YELLOW), (45, 18, P.WHITE_BRIGHT)]:
            c.set(fx, fy + 1, P.MEADOW_DEEP)
            c.set(fx, fy, fcol)
        c.fill_rect(12, 14, 4, 2, P.STONE_LIGHT)
        c.hline(12, 16, 4, P.STONE_SHADOW)

    return c


def gen_road(mask: int) -> PixelCanvas:
    """4-bit road bitmask (N=1, E=2, S=4, W=8) with textured asphalt, uniform lane dashes, and beveled sidewalks."""
    n = bool(mask & 1)
    e = bool(mask & 2)
    s = bool(mask & 4)
    w = bool(mask & 8)

    c = gen_land(mask % 5)

    # Thick beveled sidewalk (10..54) with meadow shadow rim beneath
    def draw_sidewalk_base(x0: int, y0: int, x1: int, y1: int) -> None:
        # Soft grass shadow rim around sidewalk
        c.fill_rect(max(0, x0 - 1), max(0, y0 - 1), min(64, x1 + 1) - max(0, x0 - 1), min(64, y1 + 1) - max(0, y0 - 1), P.MEADOW_DEEP)
        c.fill_rect(x0, y0, x1 - x0, y1 - y0, P.STEEL_LIGHT)

    draw_sidewalk_base(10, 10, 54, 54)
    if n:
        draw_sidewalk_base(10, 0, 54, 14)
    if s:
        draw_sidewalk_base(10, 50, 54, 64)
    if w:
        draw_sidewalk_base(0, 10, 14, 54)
    if e:
        draw_sidewalk_base(50, 10, 64, 54)

    # Fill clean sidewalk interior & top-left bevel highlight
    c.fill_rect(11, 11, 42, 42, P.STEEL_LIGHT)
    if n:
        c.fill_rect(11, 0, 42, 13, P.STEEL_LIGHT)
    if s:
        c.fill_rect(11, 51, 42, 13, P.STEEL_LIGHT)
    if w:
        c.fill_rect(0, 11, 13, 42, P.STEEL_LIGHT)
    if e:
        c.fill_rect(51, 11, 13, 42, P.STEEL_LIGHT)

    # Sidewalk stone tile joints every 8px
    for i in range(0, 64, 8):
        if n and i < 16:
            c.hline(11, i, 5, P.WHITE_MID)
            c.hline(48, i, 5, P.WHITE_MID)
        if s and i >= 48:
            c.hline(11, i, 5, P.WHITE_MID)
            c.hline(48, i, 5, P.WHITE_MID)
        if w and i < 16:
            c.vline(i, 11, 5, P.WHITE_MID)
            c.vline(i, 48, 5, P.WHITE_MID)
        if e and i >= 48:
            c.vline(i, 11, 5, P.WHITE_MID)
            c.vline(i, 48, 5, P.WHITE_MID)

    # Asphalt road surface (17..47 = 30px wide)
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

    # Fine multi-tone asphalt grain texture
    for y in range(64):
        for x in range(64):
            if c.get(x, y) == P.STEEL_SHADOW:
                h = _ihash(x, y, 77) % 29
                if h == 0:
                    c.set(x, y, P.STEEL_DARK)
                elif h == 1:
                    c.set(x, y, P.STEEL_MID)

    # Uniform 8px-period white dashed centerlines (seamless across tile boundaries!)
    degree = int(n) + int(e) + int(s) + int(w)
    if n:
        for y in range(2, 16, 8):
            c.fill_rect(31, y, 2, 4, P.WHITE_BRIGHT)
    if s:
        for y in range(50, 64, 8):
            c.fill_rect(31, y, 2, 4, P.WHITE_BRIGHT)
    if w:
        for x in range(2, 16, 8):
            c.fill_rect(x, 31, 4, 2, P.WHITE_BRIGHT)
    if e:
        for x in range(50, 64, 8):
            c.fill_rect(x, 31, 4, 2, P.WHITE_BRIGHT)

    if (n and s) and not (e or w):
        for y in range(18, 46, 8):
            c.fill_rect(31, y, 2, 4, P.WHITE_BRIGHT)
    elif (e and w) and not (n or s):
        for x in range(18, 46, 8):
            c.fill_rect(x, 31, 4, 2, P.WHITE_BRIGHT)

    # Crosswalks at 3-way & 4-way intersections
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


def gen_walkway(mask: int) -> PixelCanvas:
    """4-bit stone walkway overlay (transparent RGBA) linking building doors to roads."""
    n = bool(mask & 1)
    e = bool(mask & 2)
    s = bool(mask & 4)
    w = bool(mask & 8)

    c = PixelCanvas(64, 64)

    def draw_stone_strip(x0: int, y0: int, x1: int, y1: int) -> None:
        c.fill_rect(x0, y0, x1 - x0, y1 - y0, P.STONE_SHADOW)
        c.fill_rect(x0 + 1, y0 + 1, max(1, x1 - x0 - 2), max(1, y1 - y0 - 2), P.WHITE_MID)

    draw_stone_strip(22, 22, 42, 42)
    if n:
        draw_stone_strip(22, 0, 42, 24)
    if s:
        draw_stone_strip(22, 40, 42, 64)
    if w:
        draw_stone_strip(0, 22, 24, 42)
    if e:
        draw_stone_strip(40, 22, 64, 42)

    # Stone paver seams & warm highlights
    for y in range(0, 64, 6):
        for x in range(0, 64, 6):
            if c.get(x + 2, y + 2) == P.WHITE_MID:
                c.hline(x, y, 5, P.WHITE_BRIGHT)
                c.set(x + 5, y + 2, P.WHITE_SHADOW)
    return c


def gen_industrial(variant: int) -> PixelCanvas:
    """Clean cohesive concrete plaza (3 variants) with subtle joints, bay lines, drain, and corner meadow tufts."""
    c = PixelCanvas(64, 64, P.STEEL_LIGHT)

    # Subtle concrete grain
    for y in range(64):
        for x in range(64):
            h = _ihash(x, y, 200 + variant) % 37
            if h == 0:
                c.set(x, y, P.WHITE_MID)
            elif h == 1:
                c.set(x, y, P.WHITE_SHADOW)

    # Thin clean expansion joints (no heavy black borders)
    c.hline(0, 31, 64, P.WHITE_SHADOW)
    c.hline(0, 32, 64, P.WHITE_MID)
    c.vline(31, 0, 64, P.WHITE_SHADOW)
    c.vline(32, 0, 64, P.WHITE_MID)

    if variant == 0:
        # Clean drainage grate + tiny grass tuft at seam
        c.fill_rect(42, 42, 10, 8, P.STEEL_SHADOW)
        for gx in range(44, 51, 2):
            c.vline(gx, 43, 6, P.STEEL_MID)
        c.stroke_rect(42, 42, 10, 8, P.WHITE_DARK)
        c.set(2, 60, P.MEADOW_SHADOW)
        c.set(3, 59, P.MEADOW_HI)
        c.set(4, 60, P.MEADOW_BASE_1)
    elif variant == 1:
        # Clean parking / walkway bay stripe
        c.hline(8, 12, 18, P.WHITE_BRIGHT)
        c.hline(8, 22, 18, P.WHITE_BRIGHT)
        c.vline(8, 12, 11, P.WHITE_BRIGHT)
        c.set(58, 4, P.MEADOW_SHADOW)
        c.set(59, 3, P.MEADOW_HI)
    else:
        # Utility hatch + subtle edge grass
        c.fill_rect(12, 40, 12, 12, P.WHITE_MID)
        c.stroke_rect(12, 40, 12, 12, P.WHITE_SHADOW)
        c.hline(14, 46, 8, P.WHITE_DARK)
        c.set(30, 30, P.MEADOW_SHADOW)
        c.set(31, 29, P.MEADOW_BASE_2)

    return c


def _gen_coast_frame(variant: int, frame: int) -> PixelCanvas:
    """Natural Southern Coast: 3-tier ocean depth, seawall/boardwalk or curved sandy beach + rocks, animated foam."""
    c = PixelCanvas(64, 64, P.SEA_MID)
    # 3-tier sea depth (shallow turquoise -> mid sea -> deep sea)
    c.fill_rect(28, 0, 36, 64, P.SEA_SHADOW)
    c.dither_rect(24, 0, 6, 64, P.SEA_MID, P.SEA_SHADOW, phase=frame % 2)
    c.fill_rect(48, 0, 16, 64, P.SEA_DARK)
    c.dither_rect(44, 0, 5, 64, P.SEA_SHADOW, P.SEA_DARK, phase=(frame + 1) % 2)

    foam_surge = (0, 1, 2, 1)[frame]

    if variant == 1:
        # Stone boardwalk / coastal seawall on left edge
        c.fill_rect(0, 0, 10, 64, P.STEEL_LIGHT)
        c.fill_rect(0, 0, 3, 64, P.MEADOW_BASE_1)
        c.vline(3, 0, 64, P.MEADOW_DEEP)
        for y in range(0, 64, 8):
            c.hline(4, y, 6, P.WHITE_SHADOW)
        c.vline(10, 0, 64, P.WHITE_DARK)
        c.vline(11, 0, 64, P.SEA_DARK)
        shore_base = 12
    else:
        # Organic curved sandy beach + warm wet sand
        for y in range(64):
            curve = int(((y - 32) * (y - 32)) / 260) if variant == 0 else (2 if (y // 16) % 2 == 0 else 0)
            sand_w = 12 - curve
            c.hline(0, y, max(4, sand_w), P.SAND_FOAM)
            c.hline(max(4, sand_w), y, 2, P.STONE_LIGHT)
        # Coastal rocks on variant 2
        if variant == 2:
            c.fill_ellipse(12, 20, 4, 3, P.WHITE_DARK)
            c.fill_ellipse(11, 19, 2, 2, P.STEEL_LIGHT)
            c.fill_ellipse(10, 48, 3, 2, P.STEEL_SHADOW)
            c.set(9, 47, P.WHITE_SHADOW)
        shore_base = 13

    # Advancing/receding white pixel wave foam
    for y in range(64):
        wobble = ((y + variant * 7 + frame * 3) // 6) % 3
        fx = shore_base + wobble + foam_surge
        c.set(fx, y, P.WHITE_BRIGHT)
        c.set(fx + 1, y, P.ICE_WHITE)
        if frame in (1, 2) and (y % 6 == 0):
            c.set(fx - 1, y, P.CYAN_LIGHT)

    # Sunlit drifting pixel wave ripples
    base_waves = [
        [(24, 12), (38, 28), (30, 48), (52, 16)],
        [(26, 18), (42, 36), (24, 54), (50, 10)],
        [(22, 24), (36, 14), (44, 46), (54, 30)],
    ][variant % 3]
    for idx, (wx, wy) in enumerate(base_waves):
        dx = (-1, 0, 1, 0)[(frame + idx) % 4]
        col_top = P.ICE_WHITE if (frame + idx) % 2 == 0 else P.WHITE_BRIGHT
        c.hline(wx + dx, wy, 7, col_top)
        c.hline(wx + dx + 2, wy + 1, 5, P.CYAN_LIGHT)
    return c


def _gen_hazard_frame(variant: int, frame: int) -> PixelCanvas:
    """Crisp transparent RGBA hazard border framing (no opaque gray box covering coastal waves!)."""
    c = PixelCanvas(64, 64)

    # Slim 4px diagonal yellow-navy warning tape frame around edges
    for y in range(64):
        for x in range(64):
            if x < 4 or x >= 60 or y < 4 or y >= 60:
                stripe = ((x + y + variant * 3) // 4) % 2
                c.set(x, y, P.ALERT_YELLOW if stripe == 0 else P.NAVY)

    # Subtle rotating corner beacons (4 distinct frames clockwise)
    corners = [(6, 6), (54, 6), (54, 54), (6, 54)]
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


def _gen_grass_edge(side: str) -> PixelCanvas:
    """Organic meadow grass edge cap encroaching softly onto concrete/sidewalk."""
    c = PixelCanvas(64, 64)
    for i in range(64):
        depth = 3 + (_ihash(i, ord(side), 33) % 5)
        for d in range(depth):
            col = P.MEADOW_HI if d == depth - 1 else (P.MEADOW_BASE_1 if d % 2 == 0 else P.MEADOW_SHADOW)
            if side == "n":
                c.set(i, d, col)
            elif side == "s":
                c.set(i, 63 - d, col)
            elif side == "w":
                c.set(d, i, col)
            else:
                c.set(63 - d, i, col)
    return c


def _gen_seawall_shadow(side: str) -> PixelCanvas:
    """Subtle translucent pixel shadow edge under seawalls/curbs."""
    c = PixelCanvas(64, 64)
    sh1 = (P.NAVY[0], P.NAVY[1], P.NAVY[2], 120)
    sh2 = (P.NAVY[0], P.NAVY[1], P.NAVY[2], 64)
    for i in range(64):
        for d in range(6):
            col = sh1 if d < 3 else sh2
            if side == "n":
                c.set(i, d, col)
            elif side == "s":
                c.set(i, 63 - d, col)
            elif side == "w":
                c.set(d, i, col)
            else:
                c.set(63 - d, i, col)
    return c


def generate_all_terrain(out_dir: Path) -> list[dict]:
    entries: list[dict] = []
    for i in range(5):
        name = f"land_{i}.png"
        gen_land(i).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0, "opaque": True}
        )

    for mask in range(16):
        name = f"road_{mask}.png"
        gen_road(mask).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0, "opaque": True}
        )

    for mask in range(16):
        name = f"walkway_{mask}.png"
        gen_walkway(mask).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0, "opaque": False}
        )

    for i in range(3):
        name = f"industrial_{i}.png"
        gen_industrial(i).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0, "opaque": True}
        )

    for i in range(3):
        name = f"coast_{i}.png"
        pack_strip([_gen_coast_frame(i, f) for f in range(4)]).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 4, "frameWidth": 64, "frameHeight": 64, "durationMs": 1900, "opaque": True}
        )

    for i in range(2):
        name = f"hazard_{i}.png"
        pack_strip([_gen_hazard_frame(i, f) for f in range(4)]).save(out_dir / name)
        entries.append(
            {"path": f"terrain/{name}", "frames": 4, "frameWidth": 64, "frameHeight": 64, "durationMs": 1800, "opaque": False}
        )

    edges_dir = out_dir / "edges"
    edges_dir.mkdir(parents=True, exist_ok=True)
    for side in ("n", "e", "s", "w"):
        name = f"grass_to_concrete_{side}.png"
        _gen_grass_edge(side).save(edges_dir / name)
        entries.append(
            {"path": f"terrain/edges/{name}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0, "opaque": False}
        )
        sname = f"seawall_shadow_{side}.png"
        _gen_seawall_shadow(side).save(edges_dir / sname)
        entries.append(
            {"path": f"terrain/edges/{sname}", "frames": 1, "frameWidth": 64, "frameHeight": 64, "durationMs": 0, "opaque": False, "translucent": True}
        )

    return entries
