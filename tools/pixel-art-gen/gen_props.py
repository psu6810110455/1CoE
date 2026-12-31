"""Campus, Meadow Wind-Swaying Nature, Coastal Wildlife & Lighting Props generator (29 PNGs)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def _gen_streetlight(night: bool, frame: int = 0) -> PixelCanvas:
    c = PixelCanvas(32, 64)
    c.fill_ellipse(17, 58, 6, 2, P.NAVY)
    c.fill_rect(13, 52, 6, 6, P.STEEL_SHADOW)
    c.fill_rect(15, 14, 2, 39, P.STEEL_MID)
    c.vline(15, 14, 39, P.STEEL_LIGHT)
    c.fill_rect(15, 12, 10, 3, P.STEEL_SHADOW)
    c.hline(15, 12, 10, P.WHITE_BRIGHT)
    c.fill_rect(21, 15, 6, 3, (P.SAND_FOAM if frame == 2 else P.ALERT_YELLOW) if night else P.WHITE_MID)
    if night:
        for y in range(18, 42):
            span = 2 + (y - 18) // 3
            for x in range(max(2, 24 - span), min(30, 24 + span)):
                if ((x + y + (frame % 2)) & 1) == 0 and ((x * 3 + y) % 3 != 0):
                    c.set(x, y, P.SAND_FOAM if y < 28 else P.ALERT_YELLOW)
        # Tiny orbiting night firefly/moth near lamp head (4 distinct positions)
        moth_pos = [(20, 20), (27, 22), (25, 26), (19, 24)][frame]
        c.set(moth_pos[0], moth_pos[1], P.ICE_WHITE)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_tree_round() -> PixelCanvas:
    c = PixelCanvas(32, 48)
    c.fill_ellipse(17, 42, 8, 3, P.NAVY)
    c.fill_rect(14, 28, 4, 14, P.EARTH_SHADOW)
    c.vline(14, 28, 14, P.EARTH_MID)
    c.fill_ellipse(16, 20, 11, 11, P.MEADOW_DEEP)
    c.fill_ellipse(15, 18, 9, 9, P.MEADOW_SHADOW)
    c.fill_ellipse(13, 15, 6, 6, P.MEADOW_BASE_2)
    c.fill_ellipse(12, 13, 3, 3, P.MEADOW_HI)
    c.add_selective_outline(P.GREEN_DARK, margin=1)
    return c


def _gen_tree_palm() -> PixelCanvas:
    c = PixelCanvas(32, 48)
    c.fill_ellipse(16, 43, 7, 2, P.NAVY)
    for i, y in enumerate(range(18, 42, 3)):
        tx = 15 + (1 if i < 4 else 0)
        c.fill_rect(tx, y, 4, 3, P.EARTH_MID if i % 2 == 0 else P.EARTH_SHADOW)
        c.set(tx, y, P.EARTH_LIGHT)
    fronds = [
        (16, 16, 5, 12),
        (16, 16, 27, 12),
        (16, 16, 7, 22),
        (16, 16, 25, 22),
        (16, 15, 11, 7),
        (16, 15, 22, 7),
    ]
    for x0, y0, x1, y1 in fronds:
        c.line(x0, y0, x1, y1, P.MEADOW_SHADOW)
        c.line(x0, y0 - 1, x1, y1 - 1, P.MEADOW_BASE_2)
        c.set((x0 + x1) // 2, (y0 + y1) // 2 - 1, P.MEADOW_HI)
    c.fill_rect(14, 17, 2, 2, P.EARTH_DARK)
    c.fill_rect(17, 17, 2, 2, P.EARTH_DARK)
    c.add_selective_outline(P.GREEN_DARK, margin=1)
    return c


def _gen_bench() -> PixelCanvas:
    c = PixelCanvas(32, 32)
    c.fill_ellipse(16, 24, 11, 3, P.NAVY)
    c.fill_rect(7, 18, 2, 6, P.STEEL_DARK)
    c.fill_rect(23, 18, 2, 6, P.STEEL_DARK)
    c.fill_rect(5, 12, 22, 3, P.EARTH_MID)
    c.hline(5, 12, 22, P.EARTH_LIGHT)
    c.fill_rect(5, 16, 22, 4, P.EARTH_MID)
    c.hline(5, 16, 22, P.EARTH_LIGHT)
    c.hline(5, 19, 22, P.EARTH_DARK)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_vending_machine(frame: int = 0) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    c.fill_ellipse(17, 27, 8, 2, P.NAVY)
    c.fill_rect(8, 5, 16, 22, P.BLUE_MID)
    c.fill_rect(8, 5, 13, 22, P.WHITE_BRIGHT)
    c.hline(8, 5, 16, P.ICE_WHITE)
    c.fill_rect(10, 8, 9, 10, P.CYAN_LIGHT if frame == 2 else P.CYAN_MID)
    c.hline(11, 11, 7, P.WHITE_BRIGHT)
    c.hline(11, 15, 7, P.WHITE_BRIGHT)
    c.set(12, 9, P.ALERT_RED)
    c.set(14, 9, P.ALERT_YELLOW)
    c.set(16, 9, P.GREEN_MID)
    c.set(12, 13, P.BLUE_MID)
    c.set(15, 13, P.ALERT_ORANGE)
    # Animated keypad LED runner (4 frames)
    c.fill_rect(20, 11, 2, 5, P.CYAN_DARK)
    c.fill_rect(20, 11 + frame, 2, 2, P.ICE_WHITE if frame % 2 == 0 else P.ALERT_YELLOW)
    c.fill_rect(10, 20, 9, 4, P.STEEL_DARK)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_bus_stop(frame: int = 0) -> PixelCanvas:
    c = PixelCanvas(64, 48)
    c.fill_rect(8, 38, 48, 6, P.NAVY)
    c.fill_rect(6, 36, 48, 6, P.STEEL_LIGHT)
    c.hline(6, 36, 48, P.WHITE_BRIGHT)
    c.fill_rect(10, 16, 3, 22, P.STEEL_SHADOW)
    c.fill_rect(47, 16, 3, 22, P.STEEL_SHADOW)
    c.glass_window(14, 18, 32, 15, lit=True)
    # Moving digital timetable dot on back glass
    c.fill_rect(18 + frame * 6, 20, 5, 2, P.ICE_WHITE)
    c.fill_rect(16, 31, 24, 4, P.EARTH_MID)
    c.hline(16, 31, 24, P.EARTH_LIGHT)
    c.beveled_roof(6, 8, 48, 9, P.BLUE_MID, P.CYAN_LIGHT, P.BLUE_DARK)
    c.fill_rect(10, 11, 40, 3, P.CYAN_MID)
    c.hline(12 + frame * 4, 11, 14, P.ICE_WHITE)
    c.fill_rect(54, 12, 2, 26, P.STEEL_SHADOW)
    c.fill_rect(51, 8, 8, 7, P.ALERT_YELLOW)
    c.fill_rect(53, 10, 4, 3, P.CYAN_LIGHT if frame == 2 else P.BLUE_MID)
    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _gen_coastal_boat_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 32)
    bob = frame
    c.fill_ellipse(32, 24, 22, 4, P.ICE_WHITE if frame == 0 else P.CYAN_LIGHT)
    c.fill_ellipse(32, 24, 19, 3, P.SEA_MID)
    c.fill_rect(14, 16 + bob, 36, 7, P.WHITE_BRIGHT)
    c.fill_rect(12, 18 + bob, 40, 4, P.BLUE_MID)
    c.hline(14, 16 + bob, 36, P.ICE_WHITE)
    c.fill_rect(16, 21 + bob, 32, 2, P.ALERT_ORANGE)
    c.fill_rect(22, 10 + bob, 16, 7, P.WHITE_MID)
    c.glass_window(25, 12 + bob, 10, 4, lit=True)
    c.vline(38, 4 + bob, 12, P.STEEL_SHADOW)
    c.fill_rect(39, 5 + bob, 6, 4, P.ALERT_YELLOW if frame == 0 else P.CYAN_LIGHT)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_cloud_shadow() -> PixelCanvas:
    c = PixelCanvas(128, 64)
    blobs = [(40, 34, 26, 16), (68, 28, 30, 18), (92, 36, 22, 14), (54, 40, 28, 12)]
    for y in range(64):
        for x in range(128):
            if ((x + y) & 1) == 0:
                for cx, cy, rx, ry in blobs:
                    nx = (x - cx) / rx
                    ny = (y - cy) / ry
                    if nx * nx + ny * ny <= 1.0:
                        c.set(x, y, P.NAVY)
                        break
    return c


# --- NEW: Wind-Swaying Grass, Flowers & Trees ---

def _gen_grass_sway_frame(variant: int, frame: int) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    lean = (0, 1, 2, 1)[frame] if variant == 0 else (-1, 0, 1, 0)[frame]
    blades = [(8, 24, 9), (13, 25, 11), (18, 24, 10), (23, 25, 8)] if variant == 0 else [(7, 23, 8), (12, 26, 10), (19, 25, 11), (24, 23, 7)]
    for idx, (bx, by, h) in enumerate(blades):
        phase_offset = 1 if (frame == 3 and idx % 2 == 1) else (1 if (frame == 2 and idx % 2 == 0) else 0)
        tip_dx = lean + phase_offset
        c.line(bx, by, bx + tip_dx, by - h, P.MEADOW_SHADOW)
        c.line(bx + 1, by, bx + 1 + tip_dx, by - h + 1, P.MEADOW_HI)
        c.set(bx + tip_dx, by - h, P.MEADOW_TIP)
    return c


def _gen_flower_patch_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    lean = (0, 1, 1, 0)[frame]
    shift2 = (0, 0, 1, -1)[frame]
    flowers = [
        (9, 22, P.WHITE_BRIGHT, lean),
        (16, 20, P.ALERT_YELLOW, shift2),
        (22, 23, P.CYAN_LIGHT, lean),
        (13, 25, P.WHITE_BRIGHT, shift2),
    ]
    for fx, fy, col, dx in flowers:
        c.line(fx, fy + 4, fx + dx, fy, P.MEADOW_DEEP)
        c.set(fx - 1, fy + 3, P.MEADOW_SHADOW)
        c.set(fx + 1, fy + 3, P.MEADOW_HI)
        c.fill_rect(fx + dx - 1, fy - 1, 3, 2, col)
        c.set(fx + dx, fy, P.ALERT_ORANGE if col == P.WHITE_BRIGHT else P.WHITE_BRIGHT)
    return c


def _gen_tree_sway_frame(variant: int, frame: int) -> PixelCanvas:
    """Multi-layered lush canopy tree (48x56) with top-left light and wind-swaying crown."""
    c = PixelCanvas(48, 56)
    sway = (0, 1, 2, 1)[frame] if variant == 0 else (-1, 0, 1, 0)[frame]
    # Ground shadow
    c.fill_ellipse(25, 49, 13, 4, P.NAVY)
    # Textured trunk + roots
    c.fill_rect(21, 32, 6, 17, P.EARTH_SHADOW)
    c.vline(21, 32, 17, P.EARTH_MID)
    c.vline(22, 33, 15, P.EARTH_LIGHT)
    c.fill_rect(19, 46, 10, 3, P.EARTH_DARK)

    # Multi-cluster foliage crown (deep shadow -> mid -> sunlit clusters)
    if variant == 0:
        clusters = [
            (24 + sway // 2, 25, 16, 13, P.MEADOW_DEEP),
            (18 + sway, 20, 11, 10, P.MEADOW_SHADOW),
            (30 + sway, 22, 10, 9, P.MEADOW_SHADOW),
            (22 + sway, 15, 11, 9, P.MEADOW_BASE_2),
            (17 + sway, 14, 7, 6, P.MEADOW_HI),
            (26 + sway, 12, 5, 4, P.MEADOW_TIP),
        ]
    else:
        # Tiered ornamental campus tree
        clusters = [
            (24 + sway // 2, 29, 15, 9, P.MEADOW_DEEP),
            (24 + sway, 22, 13, 9, P.MEADOW_SHADOW),
            (22 + sway, 15, 10, 8, P.MEADOW_BASE_2),
            (20 + sway, 11, 6, 5, P.MEADOW_HI),
            (21 + sway + (frame % 2), 9, 3, 2, P.MEADOW_TIP),
        ]
    for cx, cy, rx, ry, col in clusters:
        c.fill_ellipse(cx, cy, rx, ry, col)

    # Rustling leaf pixel accents (4 distinct frames)
    c.set(14 + sway, 17 + (frame % 2), P.MEADOW_TIP)
    c.set(32 + sway, 24 - (frame // 2), P.MEADOW_HI)
    c.set(22 + sway + (1 if frame == 3 else 0), 13 + (1 if frame == 1 else 0), P.MEADOW_TIP)
    c.add_selective_outline(P.GREEN_DARK, margin=1)
    return c


def _gen_palm_sway_frame(frame: int) -> PixelCanvas:
    """Southern Thailand coastal palm (48x64) with sweeping swaying fronds."""
    c = PixelCanvas(48, 64)
    sway = (-1, 0, 2, 1)[frame]
    c.fill_ellipse(24, 57, 10, 3, P.NAVY)
    # Graceful curved ringed palm trunk
    for i in range(11):
        y = 54 - i * 3
        tx = 22 + (1 if i > 3 else 0) + (1 if i > 7 else 0) + (sway // 2 if i > 7 else 0)
        c.fill_rect(tx, y, 5, 3, P.EARTH_MID if i % 2 == 0 else P.EARTH_SHADOW)
        c.set(tx, y, P.EARTH_LIGHT)

    crown_x = 25 + sway
    crown_y = 20
    fronds = [
        (crown_x, crown_y, crown_x - 16, crown_y - 4 + (frame % 2)),
        (crown_x, crown_y, crown_x + 16, crown_y - 2 - (frame % 2)),
        (crown_x, crown_y, crown_x - 14, crown_y + 10 + (frame == 2)),
        (crown_x, crown_y, crown_x + 14, crown_y + 11 - (frame == 1)),
        (crown_x, crown_y - 1, crown_x - 8, crown_y - 12 + (frame % 2)),
        (crown_x, crown_y - 1, crown_x + 10, crown_y - 11),
    ]
    for x0, y0, x1, y1 in fronds:
        c.line(x0, y0, x1, y1, P.MEADOW_DEEP)
        c.line(x0, y0 - 1, x1, y1 - 1, P.MEADOW_BASE_2)
        c.line(x0, y0 - 2, (x0 + x1) // 2, (y0 + y1) // 2 - 2, P.MEADOW_HI)
        c.set(x1, y1 - 1, P.MEADOW_TIP)

    c.fill_rect(crown_x - 2, crown_y + 1, 2, 2, P.EARTH_DARK)
    c.fill_rect(crown_x + 1, crown_y + 1, 2, 2, P.EARTH_DARK)
    c.add_selective_outline(P.GREEN_DARK, margin=1)
    return c


def _gen_bush_frame(variant: int, frame: int) -> PixelCanvas:
    c = PixelCanvas(32, 24)
    dx = (0, 1, 0, -1)[frame] if variant == 0 else (1, 0, -1, 0)[frame]
    c.fill_ellipse(16, 19, 12, 3, P.NAVY)
    c.fill_ellipse(11, 14, 8, 6, P.MEADOW_DEEP)
    c.fill_ellipse(21, 14, 8, 6, P.MEADOW_DEEP)
    c.fill_ellipse(16 + dx, 12, 9, 6, P.MEADOW_SHADOW)
    c.fill_ellipse(14 + dx, 10, 6, 4, P.MEADOW_BASE_2)
    c.fill_ellipse(12 + dx, 9, 3, 2, P.MEADOW_HI)
    if variant == 1:
        # Decorative flowering bush
        c.set(11 + dx, 10 + (1 if frame == 3 else 0), P.WHITE_BRIGHT)
        c.set(18 + dx, 11, P.ALERT_YELLOW)
        c.set(22, 13 + (frame % 2), P.CYAN_LIGHT)
    else:
        c.set(19 + dx, 9 + (frame % 2), P.MEADOW_TIP)
        c.set(13 + dx, 12 - (frame // 2), P.MEADOW_HI)
    c.add_selective_outline(P.GREEN_DARK, margin=1)
    return c


def _gen_campus_planter(frame: int = 0) -> PixelCanvas:
    c = PixelCanvas(32, 24)
    dx = (0, 1, 0, -1)[frame]
    c.fill_rect(5, 19, 22, 3, P.NAVY)
    c.fill_rect(4, 12, 24, 8, P.WHITE_MID)
    c.hline(4, 12, 24, P.WHITE_BRIGHT)
    c.hline(4, 19, 24, P.WHITE_SHADOW)
    c.fill_rect(6, 14, 20, 4, P.BLUE_MID)
    # Lush flowers & shrub swaying gently in breeze
    c.fill_ellipse(16, 10, 10, 4, P.MEADOW_SHADOW)
    c.fill_ellipse(15 + dx, 9, 8, 3, P.MEADOW_HI)
    c.set(10 + dx, 8 - (1 if frame == 2 else 0), P.WHITE_BRIGHT)
    c.set(16 + dx, 7, P.ALERT_YELLOW)
    c.set(21 + dx, 8 - (1 if frame == 3 else 0), P.CYAN_LIGHT)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_garden_stone() -> PixelCanvas:
    c = PixelCanvas(32, 16)
    c.fill_ellipse(16, 12, 10, 3, P.MEADOW_DEEP)
    c.fill_ellipse(15, 9, 8, 4, P.WHITE_SHADOW)
    c.fill_ellipse(13, 8, 5, 2, P.STEEL_LIGHT)
    c.set(12, 7, P.WHITE_BRIGHT)
    c.fill_ellipse(23, 10, 4, 2, P.WHITE_DARK)
    c.set(22, 9, P.STEEL_LIGHT)
    c.set(7, 11, P.MEADOW_HI)
    c.set(8, 10, P.MEADOW_TIP)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_campus_gate(frame: int = 0) -> PixelCanvas:
    c = PixelCanvas(64, 48)
    c.fill_rect(4, 41, 56, 4, P.NAVY)
    c.fill_rect(6, 16, 9, 26, P.WHITE_MID)
    c.vline(6, 16, 26, P.WHITE_BRIGHT)
    c.fill_rect(8, 22, 5, 16, P.BLUE_MID)
    c.fill_rect(49, 16, 9, 26, P.WHITE_MID)
    c.vline(49, 16, 26, P.WHITE_BRIGHT)
    c.fill_rect(51, 22, 5, 16, P.BLUE_MID)
    c.beveled_roof(4, 6, 56, 11, P.NAVY, P.CYAN_MID, P.STEEL_DARK)
    c.fill_rect(8, 9, 48, 5, P.BLUE_DARK)
    # Scanning LED marquee pulse across gate sign (4 frames)
    c.hline(12, 11, 40, P.CYAN_MID)
    pulse_x = 12 + frame * 8
    c.hline(pulse_x, 11, 12, P.ICE_WHITE)
    c.hline(pulse_x + 2, 12, 8, P.CYAN_LIGHT)
    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _gen_cloud_shadow_soft() -> PixelCanvas:
    """Organic soft translucent pixel cloud shadow (192x96) — replaces harsh dark checkerboard."""
    c = PixelCanvas(192, 96)
    blobs = [
        (56, 52, 42, 24),
        (96, 42, 48, 28),
        (136, 54, 38, 22),
        (78, 60, 44, 20),
        (118, 60, 38, 18),
    ]
    inner_col = (P.NAVY[0], P.NAVY[1], P.NAVY[2], 56)
    outer_col = (P.NAVY[0], P.NAVY[1], P.NAVY[2], 28)
    for y in range(96):
        for x in range(192):
            best = 9.0
            for cx, cy, rx, ry in blobs:
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d < best:
                    best = d
            if best <= 0.68:
                c.set(x, y, inner_col)
            elif best <= 1.0:
                c.set(x, y, outer_col)
    return c


# --- NEW: Interactive Scene Props, Wildlife & Night Light Overlays ---

def _gen_table_meal_set_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    c.fill_ellipse(16, 25, 11, 3, P.NAVY)
    c.fill_rect(14, 18, 4, 7, P.STEEL_SHADOW)
    c.fill_ellipse(16, 15, 11, 6, P.EARTH_MID)
    c.fill_ellipse(16, 14, 10, 5, P.WHITE_BRIGHT)
    # Meal bowl + iced drink cup
    c.fill_ellipse(12, 14, 3, 2, P.ALERT_ORANGE)
    c.set(12, 13, P.SAND_FOAM)
    c.fill_rect(19, 11, 3, 4, P.CYAN_MID)
    c.set(20, 10, P.WHITE_BRIGHT)
    # Rising warm steam pixel (2-frame)
    c.set(11 + frame, 9 - frame, P.ICE_WHITE)
    c.set(13 - frame, 7, P.WHITE_MID)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_parked_scooter() -> PixelCanvas:
    c = PixelCanvas(32, 32)
    c.fill_ellipse(16, 24, 9, 2, P.NAVY)
    # Kickstand
    c.line(15, 21, 13, 25, P.STEEL_DARK)
    # Wheels & body
    c.fill_rect(7, 20, 5, 4, P.STEEL_DARK)
    c.fill_rect(20, 20, 5, 4, P.STEEL_DARK)
    c.fill_rect(10, 16, 13, 5, P.CYAN_MID)
    c.hline(10, 16, 13, P.CYAN_LIGHT)
    c.fill_rect(11, 13, 6, 3, P.NAVY)
    c.fill_rect(20, 10, 3, 8, P.WHITE_BRIGHT)
    c.fill_rect(22, 11, 2, 2, P.ALERT_YELLOW)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_seagull_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(16, 16)
    wing_y = (5, 8, 11, 7)[frame]
    body_y = 8 if frame in (0, 2) else (7 if frame == 1 else 9)
    # Body
    c.fill_rect(6, body_y, 5, 2, P.WHITE_BRIGHT)
    c.set(11, body_y, P.ALERT_ORANGE)
    # Wings flapping
    c.line(7, body_y, 2, wing_y, P.WHITE_MID)
    c.line(8, body_y, 13, wing_y, P.WHITE_MID)
    c.set(2, wing_y, P.STEEL_SHADOW)
    c.set(13, wing_y, P.STEEL_SHADOW)
    return c


def _gen_boat_wake_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 32)
    shift = frame * 3
    for i in range(6):
        x = 6 + i * 7 + (shift % 4)
        spread = 2 + i
        c.hline(x, 16 - spread, 4, P.ICE_WHITE if (i + frame) % 2 == 0 else P.WHITE_BRIGHT)
        c.hline(x, 16 + spread, 4, P.ICE_WHITE if (i + frame) % 2 == 1 else P.CYAN_LIGHT)
    return c


def _gen_door_glow_warm(frame: int = 0) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    g1 = (P.ALERT_YELLOW[0], P.ALERT_YELLOW[1], P.ALERT_YELLOW[2], 150 if frame == 0 else 125)
    g2 = (P.SAND_FOAM[0], P.SAND_FOAM[1], P.SAND_FOAM[2], 78 if frame == 0 else 56)
    for y in range(6, 30 - frame):
        span = 4 + (y - 6) // 2
        for x in range(max(2, 16 - span), min(30, 16 + span)):
            c.set(x, y, g1 if y < 18 else g2)
    return c


def _gen_headlight_cone() -> PixelCanvas:
    c = PixelCanvas(64, 32)
    g1 = (P.SAND_FOAM[0], P.SAND_FOAM[1], P.SAND_FOAM[2], 150)
    g2 = (P.ALERT_YELLOW[0], P.ALERT_YELLOW[1], P.ALERT_YELLOW[2], 78)
    for x in range(4, 60):
        half_h = 2 + (x - 4) // 4
        for y in range(max(1, 16 - half_h), min(31, 16 + half_h)):
            if x < 28 or ((x + y) & 1) == 0:
                c.set(x, y, g1 if x < 28 else g2)
    return c


def _gen_brake_glow() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    g1 = (P.ALERT_RED[0], P.ALERT_RED[1], P.ALERT_RED[2], 180)
    g2 = (P.ALERT_ORANGE[0], P.ALERT_ORANGE[1], P.ALERT_ORANGE[2], 90)
    for y in range(16):
        for x in range(16):
            d = (x - 8) ** 2 + (y - 8) ** 2
            if d <= 10:
                c.set(x, y, g1)
            elif d <= 36:
                c.set(x, y, g2)
    return c


def _gen_street_halo_warm(frame: int = 0) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    g1 = (P.SAND_FOAM[0], P.SAND_FOAM[1], P.SAND_FOAM[2], 130 if frame == 0 else 112)
    g2 = (P.ALERT_YELLOW[0], P.ALERT_YELLOW[1], P.ALERT_YELLOW[2], 68 if frame == 0 else 56)
    g3 = (P.ALERT_ORANGE[0], P.ALERT_ORANGE[1], P.ALERT_ORANGE[2], 32 if frame == 0 else 24)
    r_pad = 30 if frame == 1 else 0
    for y in range(64):
        for x in range(64):
            d = (x - 32) ** 2 + (y - 32) ** 2
            if d <= 100 + r_pad:
                c.set(x, y, g1)
            elif d <= 340 + r_pad * 2:
                c.set(x, y, g2)
            elif d <= 780 + r_pad * 2:
                c.set(x, y, g3)
    return c


def generate_all_props(out_dir: Path) -> list[dict]:
    items = [
        ("streetlight_day.png", _gen_streetlight(False), 1, 32, 64, 0, False),
        ("streetlight_night.png", pack_strip([_gen_streetlight(True, f) for f in range(4)]), 4, 32, 64, 1500, False),
        ("tree_campus_0.png", _gen_tree_round(), 1, 32, 48, 0, False),
        ("tree_campus_1.png", _gen_tree_palm(), 1, 32, 48, 0, False),
        ("bench.png", _gen_bench(), 1, 32, 32, 0, False),
        ("vending_machine.png", pack_strip([_gen_vending_machine(f) for f in range(4)]), 4, 32, 32, 1200, False),
        ("bus_stop.png", pack_strip([_gen_bus_stop(f) for f in range(4)]), 4, 64, 48, 1400, False),
        ("coastal_boat.png", pack_strip([_gen_coastal_boat_frame(0), _gen_coastal_boat_frame(1)]), 2, 64, 32, 1200, False),
        ("cloud_shadow.png", _gen_cloud_shadow(), 1, 128, 64, 0, False),
        # Wind-swaying grass, flowers, trees & nature
        ("grass_sway_0.png", pack_strip([_gen_grass_sway_frame(0, f) for f in range(4)]), 4, 32, 32, 1600, False),
        ("grass_sway_1.png", pack_strip([_gen_grass_sway_frame(1, f) for f in range(4)]), 4, 32, 32, 1700, False),
        ("flower_patch.png", pack_strip([_gen_flower_patch_frame(f) for f in range(4)]), 4, 32, 32, 1800, False),
        ("tree_campus_sway_0.png", pack_strip([_gen_tree_sway_frame(0, f) for f in range(4)]), 4, 48, 56, 2000, False),
        ("tree_campus_sway_1.png", pack_strip([_gen_tree_sway_frame(1, f) for f in range(4)]), 4, 48, 56, 2100, False),
        ("palm_sway.png", pack_strip([_gen_palm_sway_frame(f) for f in range(4)]), 4, 48, 64, 1800, False),
        ("bush_cluster_0.png", pack_strip([_gen_bush_frame(0, f) for f in range(4)]), 4, 32, 24, 1900, False),
        ("bush_cluster_1.png", pack_strip([_gen_bush_frame(1, f) for f in range(4)]), 4, 32, 24, 1900, False),
        ("campus_planter.png", pack_strip([_gen_campus_planter(f) for f in range(4)]), 4, 32, 24, 1900, False),
        ("garden_stone.png", _gen_garden_stone(), 1, 32, 16, 0, False),
        ("campus_gate.png", pack_strip([_gen_campus_gate(f) for f in range(4)]), 4, 64, 48, 1400, False),
        ("cloud_shadow_soft.png", _gen_cloud_shadow_soft(), 1, 192, 96, 0, True),
        # Interactive scene props, wildlife & night lighting
        ("table_meal_set.png", pack_strip([_gen_table_meal_set_frame(0), _gen_table_meal_set_frame(1)]), 2, 32, 32, 1100, False),
        ("parked_scooter.png", _gen_parked_scooter(), 1, 32, 32, 0, False),
        ("seagull.png", pack_strip([_gen_seagull_frame(f) for f in range(4)]), 4, 16, 16, 640, False),
        ("boat_wake.png", pack_strip([_gen_boat_wake_frame(0), _gen_boat_wake_frame(1)]), 2, 64, 32, 800, False),
        ("door_glow_warm.png", pack_strip([_gen_door_glow_warm(0), _gen_door_glow_warm(1)]), 2, 32, 32, 1400, True),
        ("headlight_cone.png", _gen_headlight_cone(), 1, 64, 32, 0, True),
        ("brake_glow.png", _gen_brake_glow(), 1, 16, 16, 0, True),
        ("street_halo_warm.png", pack_strip([_gen_street_halo_warm(0), _gen_street_halo_warm(1)]), 2, 64, 64, 1600, True),
    ]
    entries: list[dict] = []
    for name, canvas, frames, fw, fh, dur, translucent in items:
        canvas.save(out_dir / name)
        entry = {
            "path": f"props/{name}",
            "frames": frames,
            "frameWidth": fw,
            "frameHeight": fh,
            "durationMs": dur,
        }
        if translucent:
            entry["translucent"] = True
        entries.append(entry)
    return entries
