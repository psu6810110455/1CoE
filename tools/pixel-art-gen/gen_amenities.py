"""64x64 4-frame animated Amenity building sprites (256x64 strips, 4 PNGs)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def _draw_pad(c: PixelCanvas, x: int = 6, y: int = 50, w: int = 50, h: int = 8) -> None:
    c.fill_rect(x + 2, y + 3, w, h, P.NAVY)
    c.fill_rect(x, y, w, h, P.STEEL_LIGHT)
    c.hline(x, y, w, P.WHITE_BRIGHT)
    c.hline(x, y + h - 1, w, P.WHITE_DARK)
    c.vline(x, y, h, P.WHITE_BRIGHT)
    c.vline(x + w - 1, y, h, P.WHITE_SHADOW)


def _draw_cafe_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    _draw_pad(c, 6, 50, 50, 8)

    # Cozy white-cream cafe building body
    c.fill_rect(10, 26, 44, 24, P.WHITE_BRIGHT)
    c.fill_rect(48, 26, 6, 24, P.WHITE_MID)
    c.beveled_roof(9, 13, 46, 13, P.EARTH_MID, P.EARTH_LIGHT, P.EARTH_DARK)

    # Striped white-blue / warm-orange front awning
    for idx, ax in enumerate(range(10, 52, 6)):
        stripe_col = P.BLUE_MID if idx % 3 == 0 else (P.WHITE_BRIGHT if idx % 3 == 1 else P.ALERT_ORANGE)
        c.fill_rect(ax, 26, 6, 6, stripe_col)
        c.hline(ax, 31, 6, P.NAVY)

    # Storefront window + warm interior twinkle + glass door
    c.glass_window(13, 35, 16, 10, lit=True)
    if frame in (1, 3):
        c.fill_rect(16, 38, 4, 3, P.SAND_FOAM)
    else:
        c.fill_rect(22, 38, 4, 3, P.ALERT_YELLOW)
    c.fill_rect(33, 36, 10, 14, P.EARTH_SHADOW)
    c.fill_rect(35, 37, 6, 13, P.CYAN_LIGHT if frame % 2 == 0 else P.SAND_FOAM)

    # Warm string lamps under awning (twinkling 4 frames)
    for i, lx in enumerate((14, 24, 34, 44)):
        col = P.ICE_WHITE if (i + frame) % 4 == 0 else P.ALERT_YELLOW
        c.fill_rect(lx, 32, 2, 2, col)

    # Rooftop pixel coffee cup sign + rising steam (4 frames)
    c.fill_rect(24, 15, 14, 9, P.NAVY)
    c.fill_rect(26, 17, 8, 6, P.WHITE_BRIGHT)
    c.fill_rect(34, 18, 2, 4, P.WHITE_MID)
    steam_x = 28 + (frame % 2)
    steam_y = 9 - (frame % 3)
    c.fill_rect(steam_x, max(4, steam_y), 2, 3, P.WHITE_BRIGHT)
    c.fill_rect(steam_x + 3, max(4, steam_y + 2), 2, 2, P.ICE_WHITE)

    # Two front patio umbrella tables (kept above base row y=54)
    for tx in (12, 42):
        c.fill_rect(tx, 46, 8, 3, P.BLUE_LIGHT)
        c.hline(tx + 1, 45, 6, P.WHITE_BRIGHT)
        c.vline(tx + 4, 49, 4, P.EARTH_DARK)
        c.hline(tx + 2, 51, 5, P.EARTH_MID)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _draw_restaurant_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    _draw_pad(c, 6, 50, 50, 8)

    # Modern clean canteen walls
    c.fill_rect(9, 25, 46, 25, P.WHITE_MID)
    c.fill_rect(49, 25, 6, 25, P.WHITE_SHADOW)
    c.beveled_roof(8, 12, 48, 13, P.WHITE_BRIGHT, P.ICE_WHITE, P.WHITE_SHADOW, P.STEEL_LIGHT)

    # Warm accent band & glowing menu board
    c.fill_rect(9, 24, 46, 3, P.ALERT_ORANGE)
    c.fill_rect(14, 15, 22, 7, P.NAVY)
    menu_hi = P.ALERT_YELLOW if frame % 2 == 0 else P.SAND_FOAM
    c.hline(16, 17, 10, menu_hi)
    c.hline(16, 19, 16, P.CYAN_LIGHT if frame in (1, 2) else P.WHITE_BRIGHT)

    # Open serving counter + seating zone
    c.fill_rect(13, 31, 22, 11, P.STEEL_DARK)
    c.fill_rect(14, 32, 20, 4, P.SAND_FOAM if frame % 2 == 0 else P.ALERT_YELLOW)
    c.fill_rect(13, 41, 22, 4, P.EARTH_MID)
    c.hline(13, 41, 22, P.EARTH_LIGHT)

    # Dining glass window + warm lights
    c.glass_window(38, 31, 13, 12, lit=True)
    c.fill_rect(41 + (frame % 3), 35, 3, 3, P.ALERT_YELLOW)

    # Kitchen exhaust chimney with rising fragrant steam/smoke (4 frames)
    c.fill_rect(42, 7, 7, 8, P.STEEL_SHADOW)
    c.hline(42, 7, 7, P.STEEL_LIGHT)
    sy = 5 - (frame % 2)
    c.fill_rect(43 + (frame % 2), max(3, sy), 5, 2, P.WHITE_BRIGHT)
    if frame in (1, 3):
        c.fill_rect(46, 3, 3, 2, P.ICE_WHITE)

    # Front stools
    for sx in (15, 21, 27):
        c.fill_rect(sx, 47, 3, 3, P.ALERT_RED)
        c.vline(sx + 1, 50, 2, P.STEEL_DARK)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _draw_tech_mart_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    _draw_pad(c, 6, 50, 50, 8)

    # Sleek 24h convenience & tech shop
    c.fill_rect(9, 25, 46, 25, P.WHITE_BRIGHT)
    c.fill_rect(49, 25, 6, 25, P.STEEL_LIGHT)
    c.beveled_roof(9, 11, 46, 14, P.STEEL_LIGHT, P.WHITE_BRIGHT, P.WHITE_DARK)

    # 24h Neon Cyan-Blue running marquee banner
    c.fill_rect(10, 21, 44, 6, P.NAVY)
    for i, mx in enumerate(range(12, 52, 4)):
        lit = (i + frame) % 4 == 0
        c.fill_rect(mx, 23, 3, 2, P.ICE_WHITE if lit else (P.CYAN_LIGHT if i % 2 == 0 else P.BLUE_LIGHT))

    # Rooftop AC unit + 24h sign box
    c.fill_rect(14, 13, 14, 6, P.BLUE_MID)
    c.hline(16, 15, 10, P.CYAN_LIGHT if frame % 2 == 0 else P.ICE_WHITE)
    c.fill_rect(36, 14, 12, 6, P.STEEL_SHADOW)
    c.hline(38, 16, 8, P.STEEL_LIGHT)

    # Left panoramic glass showing illuminated shelves & drink coolers
    c.fill_rect(12, 31, 18, 15, P.CYAN_DARK)
    c.fill_rect(13, 32, 16, 13, P.CYAN_MID)
    # Shelves inside
    c.hline(14, 36, 14, P.WHITE_BRIGHT)
    c.hline(14, 41, 14, P.WHITE_BRIGHT)
    c.fill_rect(15, 34, 3, 2, P.ALERT_YELLOW)
    c.fill_rect(20, 34, 3, 2, P.GREEN_MID)
    c.fill_rect(24, 39, 3, 2, P.ALERT_ORANGE)

    # Right automatic sliding glass door (subtly opens & closes across 4 frames)
    c.fill_rect(34, 32, 14, 18, P.NAVY)
    door_gap = (0, 2, 4, 2)[frame]
    half_w = max(2, 6 - door_gap // 2)
    c.fill_rect(35, 33, half_w, 16, P.CYAN_LIGHT)
    c.fill_rect(47 - half_w, 33, half_w, 16, P.CYAN_LIGHT)
    if door_gap > 0:
        c.fill_rect(35 + half_w, 34, door_gap, 14, P.ICE_WHITE)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _draw_lounge_park_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    _draw_pad(c, 6, 50, 50, 8)

    # Bright stone plaza courtyard
    c.fill_rect(8, 14, 48, 38, P.WHITE_MID)
    c.stroke_rect(8, 14, 48, 38, P.WHITE_SHADOW)
    c.fill_rect(12, 18, 40, 30, P.GREEN_LIGHT)

    # Corner trimmed campus trees
    for (tx, ty) in [(13, 19), (47, 19), (13, 43), (47, 43)]:
        c.fill_ellipse(tx, ty, 5, 4, P.GREEN_SHADOW)
        c.fill_ellipse(tx - 1, ty - 1, 3, 2, P.GREEN_MID)
        c.set(tx - 2, ty - 2, P.GREEN_LIGHT)

    # Wooden park benches (top & bottom)
    for by in (20, 44):
        c.fill_rect(25, by, 14, 4, P.EARTH_MID)
        c.hline(25, by, 14, P.EARTH_LIGHT)
        c.hline(25, by + 3, 14, P.EARTH_DARK)

    # Central pixel water fountain basin
    c.fill_ellipse(32, 33, 10, 7, P.STEEL_LIGHT)
    c.fill_ellipse(32, 33, 8, 5, P.SEA_MID)
    # 4-frame animated fountain splash & expanding ripples
    ripple_r = (3, 5, 7, 5)[frame]
    c.fill_ellipse(32, 33, ripple_r, max(2, ripple_r // 2), P.CYAN_LIGHT)
    c.fill_ellipse(32, 33, max(1, ripple_r - 2), max(1, ripple_r // 2 - 1), P.SEA_SHADOW)

    # Center fountain jet rising & sparkling
    jet_h = (5, 7, 8, 6)[frame]
    c.fill_rect(31, 33 - jet_h, 2, jet_h, P.ICE_WHITE)
    c.set(30 - (frame % 2), 33 - jet_h + 1, P.WHITE_BRIGHT)
    c.set(33 + (frame % 2), 33 - jet_h + 1, P.CYAN_LIGHT)
    if frame in (1, 2):
        c.set(28, 30, P.ICE_WHITE)
        c.set(36, 30, P.ICE_WHITE)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


AMENITY_DRAWERS = {
    "cafe": (_draw_cafe_frame, 1300),
    "restaurant": (_draw_restaurant_frame, 1300),
    "tech_mart": (_draw_tech_mart_frame, 1100),
    "lounge_park": (_draw_lounge_park_frame, 1000),
}


def generate_all_amenities(out_dir: Path) -> list[dict]:
    entries: list[dict] = []
    for name, (drawer, duration_ms) in AMENITY_DRAWERS.items():
        strip = pack_strip([drawer(f) for f in range(4)])
        filename = f"{name}.png"
        strip.save(out_dir / filename)
        entries.append(
            {
                "path": f"amenities/{filename}",
                "frames": 4,
                "frameWidth": 64,
                "frameHeight": 64,
                "durationMs": duration_ms,
            }
        )
    return entries
