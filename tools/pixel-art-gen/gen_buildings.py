"""3/4 Top-Down 64x64 (1x1) & 128x64 (2x1) Building sprite generator (24 animated 4-frame strips + 6 static paused)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip

BUILDING_SPECS: dict[str, tuple[int, int]] = {
    "office": (64, 64),
    "mine": (64, 64),
    "research_lab": (64, 64),
    "power_plant": (128, 64),
    "factory": (128, 64),
    "data_center": (128, 64),
}

STATES = ("active", "construction", "paused", "damaged", "repair")

STATE_TIMING_MS: dict[str, int] = {
    "construction": 1100,
    "damaged": 700,
    "repair": 700,
    "paused": 0,
}

ACTIVE_TIMING_MS: dict[str, int] = {
    "office": 1400,
    "research_lab": 1400,
    "mine": 1100,
    "power_plant": 1000,
    "factory": 1000,
    "data_center": 1100,
}


def get_building_timing(btype: str, status: str) -> tuple[int, int]:
    """Returns (frames, duration_ms)."""
    if status == "paused":
        return (1, 0)
    if status == "active":
        return (4, ACTIVE_TIMING_MS[btype])
    return (4, STATE_TIMING_MS[status])


def _draw_base_pad(c: PixelCanvas, x: int, y: int, w: int, h: int) -> None:
    c.fill_rect(x + 2, y + 3, w, h, P.NAVY)
    c.fill_rect(x, y, w, h, P.STEEL_LIGHT)
    c.hline(x, y, w, P.WHITE_BRIGHT)
    c.hline(x, y + h - 1, w, P.WHITE_DARK)
    c.vline(x, y, h, P.WHITE_BRIGHT)
    c.vline(x + w - 1, y, h, P.WHITE_SHADOW)


def _draw_office_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    _draw_base_pad(c, 8, 50, 46, 8)
    # Main facade
    c.fill_rect(10, 26, 42, 26, P.WHITE_MID)
    c.vline(10, 26, 26, P.WHITE_BRIGHT)
    c.vline(51, 26, 26, P.WHITE_SHADOW)
    c.fill_rect(46, 26, 6, 26, P.STEEL_LIGHT)

    # CoE Blue vertical accent stripe
    c.fill_rect(14, 26, 5, 26, P.BLUE_MID)
    c.vline(14, 26, 26, P.BLUE_LIGHT)
    c.vline(18, 26, 26, P.BLUE_DARK)

    # Recessed glass windows with subtle blinking office screens
    win_coords = [(22, 30), (31, 30), (40, 30), (22, 38), (31, 38), (40, 38)]
    for idx, (col_x, row_y) in enumerate(win_coords):
        c.glass_window(col_x, row_y, 7, 5, lit=True)
        if (idx + frame) % 4 == 0:
            c.fill_rect(col_x + 2, row_y + 2, 3, 2, P.ICE_WHITE)

    # Glass lobby awning + entrance doors
    c.fill_rect(25, 45, 16, 7, P.NAVY)
    c.fill_rect(27, 46, 5, 6, P.CYAN_LIGHT if frame % 2 == 0 else P.ICE_WHITE)
    c.fill_rect(34, 46, 5, 6, P.CYAN_MID)
    c.fill_rect(23, 44, 20, 2, P.BLUE_LIGHT)
    c.hline(23, 43, 20, P.WHITE_BRIGHT)

    # Beveled Roof Plane
    c.beveled_roof(10, 10, 42, 16, P.WHITE_BRIGHT, P.ICE_WHITE, P.WHITE_SHADOW, P.WHITE_MID)

    # Rooftop solar array with sweeping diagonal glint (4 frames)
    c.fill_rect(14, 13, 15, 9, P.BLUE_DARK)
    c.fill_rect(15, 14, 13, 7, P.BLUE_MID)
    for sx in (19, 23):
        c.vline(sx, 14, 7, P.BLUE_LIGHT)
    c.hline(15, 17, 13, P.CYAN_LIGHT)
    glint_x = 15 + frame * 3
    for i in range(4):
        if glint_x + i <= 27:
            c.set(glint_x + i, 14 + i, P.ICE_WHITE)

    # Rooftop HVAC spinning fan (right) + compact garden edge
    c.fill_rect(34, 14, 9, 8, P.STEEL_SHADOW)
    c.fill_rect(35, 15, 7, 6, P.STEEL_DARK)
    if frame == 0:
        c.hline(36, 18, 5, P.CYAN_LIGHT)
        c.vline(38, 16, 4, P.STEEL_LIGHT)
    elif frame == 1:
        c.line(36, 16, 40, 20, P.CYAN_LIGHT)
        c.line(40, 16, 36, 20, P.STEEL_LIGHT)
    elif frame == 2:
        c.vline(38, 16, 4, P.CYAN_LIGHT)
        c.hline(36, 18, 5, P.STEEL_LIGHT)
    else:
        c.line(40, 16, 36, 20, P.CYAN_LIGHT)
        c.line(36, 16, 40, 20, P.STEEL_LIGHT)
    c.fill_rect(44, 14, 4, 8, P.GREEN_SHADOW)
    c.fill_rect(45, 15, 2, 5, P.GREEN_MID)

    # Antenna mast with gentle status blink
    c.vline(31, 5, 7, P.STEEL_SHADOW)
    c.set(31, 4, P.ICE_WHITE if frame in (1, 2) else P.CYAN_MID)
    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _draw_mine_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    _draw_base_pad(c, 6, 49, 50, 9)
    # Terraced open-pit earth mound
    c.fill_rect(8, 22, 46, 29, P.EARTH_MID)
    c.fill_rect(11, 14, 40, 12, P.EARTH_SHADOW)
    c.beveled_roof(13, 11, 36, 9, P.EARTH_MID, P.EARTH_LIGHT, P.EARTH_DARK)

    # Terraced pit shaft
    c.fill_rect(15, 25, 32, 22, P.EARTH_DARK)
    c.fill_rect(18, 28, 26, 17, P.STEEL_DARK)
    c.hline(15, 25, 32, P.EARTH_LIGHT)
    c.hline(18, 28, 26, P.EARTH_SHADOW)

    # Hoist gantry frame
    c.fill_rect(20, 9, 3, 22, P.ALERT_ORANGE)
    c.fill_rect(39, 9, 3, 22, P.ALERT_ORANGE)
    c.fill_rect(18, 8, 26, 4, P.ALERT_YELLOW)
    c.hline(18, 11, 26, P.EARTH_SHADOW)

    # Animated hoist bucket moving smoothly up/down (4 frames loop: 0, +2, +4, +2)
    bucket_offsets = (0, 2, 4, 2)
    by = 25 + bucket_offsets[frame]
    c.vline(31, 12, by - 12, P.STEEL_LIGHT)
    c.fill_rect(28, by, 6, 5, P.STEEL_MID)
    c.hline(28, by, 6, P.WHITE_BRIGHT)
    if frame in (0, 1):
        c.fill_rect(29, by + 1, 4, 2, P.CYAN_LIGHT)

    # Rising pixel dust / smoke from pit & exhaust
    dust_y = 18 - frame * 2
    c.fill_rect(24 + (frame % 2), dust_y, 3, 2, P.WHITE_MID)
    c.fill_rect(35 - (frame % 2), dust_y - 2, 3, 2, P.STEEL_LIGHT)
    if frame % 2 == 1:
        c.set(29, 13 - frame, P.WHITE_BRIGHT)

    # Ore cart rails
    c.vline(26, 44, 12, P.STEEL_LIGHT)
    c.vline(36, 44, 12, P.STEEL_LIGHT)
    for ry in (46, 49, 52, 55):
        c.hline(25, ry, 13, P.EARTH_SHADOW)

    # Sparkling silicon & amber ore piles (glint cycles across 4 frames)
    c.fill_rect(11, 41, 11, 9, P.EARTH_SHADOW)
    c.fill_rect(13, 39, 7, 6, P.CYAN_MID)
    glint_pts_left = [(14, 40), (16, 41), (18, 40), (15, 43)]
    gx, gy = glint_pts_left[frame]
    c.set(gx, gy, P.ICE_WHITE)
    c.set(gx + 1, gy, P.CYAN_LIGHT)

    c.fill_rect(42, 40, 10, 10, P.EARTH_SHADOW)
    c.fill_rect(44, 38, 6, 6, P.ALERT_YELLOW)
    glint_pts_right = [(45, 39), (47, 40), (48, 39), (46, 42)]
    rx, ry = glint_pts_right[frame]
    c.set(rx, ry, P.WHITE_BRIGHT)

    c.add_selective_outline(P.EARTH_DARK, margin=2)
    return c


def _draw_research_lab_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 64)
    _draw_base_pad(c, 8, 50, 46, 8)
    # Cleanroom main base wing
    c.fill_rect(10, 30, 42, 22, P.WHITE_BRIGHT)
    c.fill_rect(45, 30, 7, 22, P.WHITE_MID)
    c.hline(10, 30, 42, P.ICE_WHITE)

    # Panoramic lab visor with shifting interior light bar
    c.glass_window(14, 34, 28, 7, lit=True)
    scan_x = 16 + frame * 5
    c.fill_rect(scan_x, 35, 6, 4, P.ICE_WHITE)
    c.fill_rect(16 + ((frame + 2) % 4) * 5, 36, 4, 2, P.CYAN_LIGHT)

    # Entry airlock
    c.fill_rect(26, 44, 12, 8, P.BLUE_DARK)
    c.fill_rect(28, 45, 8, 7, P.BLUE_LIGHT)
    c.vline(32, 45, 7, P.NAVY)

    # Stepped dome roof
    c.beveled_roof(12, 20, 38, 11, P.WHITE_MID, P.WHITE_BRIGHT, P.WHITE_SHADOW)
    c.beveled_roof(17, 13, 28, 9, P.WHITE_BRIGHT, P.ICE_WHITE, P.WHITE_SHADOW)

    # Pulsing cyan dome energy skylight (4-frame pulse)
    dome_cols = [P.CYAN_MID, P.CYAN_LIGHT, P.ICE_WHITE, P.CYAN_LIGHT]
    c.fill_rect(22, 15, 18, 5, dome_cols[frame])
    c.hline(23, 15, 16, P.ICE_WHITE)
    if frame in (1, 2):
        c.fill_rect(26, 16, 10, 3, P.ICE_WHITE)
    else:
        c.fill_rect(24, 17, 14, 2, P.CYAN_MID)

    # Scanning rooftop dish antenna (rotates across 4 positions)
    c.vline(43, 7, 9, P.STEEL_SHADOW)
    if frame == 0:
        c.fill_rect(38, 5, 8, 4, P.WHITE_BRIGHT)
        c.hline(38, 8, 8, P.BLUE_MID)
        c.set(41, 4, P.CYAN_LIGHT)
    elif frame == 1:
        c.fill_rect(39, 5, 8, 4, P.WHITE_BRIGHT)
        c.hline(39, 8, 8, P.BLUE_MID)
        c.set(43, 4, P.ICE_WHITE)
    elif frame == 2:
        c.fill_rect(41, 5, 8, 4, P.WHITE_BRIGHT)
        c.hline(41, 8, 8, P.BLUE_MID)
        c.set(45, 4, P.CYAN_LIGHT)
    else:
        c.fill_rect(40, 5, 8, 4, P.WHITE_BRIGHT)
        c.hline(40, 8, 8, P.BLUE_MID)
        c.set(44, 4, P.CYAN_MID)

    c.fill_rect(12, 33, 2, 16, P.BLUE_MID)
    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _draw_power_plant_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(128, 64)
    _draw_base_pad(c, 8, 50, 110, 8)

    # Left Wing: Turbine Hall
    c.fill_rect(10, 26, 54, 26, P.WHITE_MID)
    c.fill_rect(58, 26, 6, 26, P.WHITE_SHADOW)
    c.beveled_roof(10, 13, 54, 14, P.STEEL_LIGHT, P.WHITE_BRIGHT, P.WHITE_DARK, P.WHITE_MID)
    # Blue-steel intake louvers + running turbine status LEDs
    for idx, lx in enumerate((15, 29, 43)):
        c.fill_rect(lx, 31, 10, 12, P.BLUE_DARK)
        for ly in range(32, 42, 2):
            c.hline(lx + 1, ly, 8, P.BLUE_LIGHT)
        led_col = P.GREEN_MID if (idx + frame) % 3 == 0 else P.CYAN_LIGHT
        c.fill_rect(lx + 3, 45, 4, 2, led_col)

    # Glowing lightning emblem on roof
    c.fill_rect(28, 16, 16, 7, P.NAVY)
    bolt_col = P.ICE_WHITE if frame == 2 else P.ALERT_YELLOW
    c.fill_rect(34, 17, 4, 2, bolt_col)
    c.fill_rect(32, 19, 6, 2, P.ALERT_YELLOW)
    c.fill_rect(35, 21, 3, 2, P.SAND_FOAM)

    # Right Wing: Twin Cooling Towers with rising steam plumes (4 frames)
    for idx, tx in enumerate((70, 95)):
        c.fill_rect(tx, 14, 18, 38, P.WHITE_BRIGHT)
        c.fill_rect(tx + 12, 14, 6, 38, P.WHITE_SHADOW)
        c.fill_rect(tx - 1, 12, 20, 4, P.ALERT_ORANGE)
        c.hline(tx - 1, 12, 20, P.ALERT_YELLOW)
        # Rising white steam puffs
        f = (frame + idx * 2) % 4
        sy1 = 8 - f
        c.fill_rect(tx + 4 + (f % 2), sy1, 8, 3, P.WHITE_BRIGHT)
        if f in (1, 2):
            c.fill_rect(tx + 6, max(3, sy1 - 3), 6, 3, P.ICE_WHITE)
        elif f == 3:
            c.fill_rect(tx + 8, 3, 5, 2, P.WHITE_MID)

    # Capacitor coils with cycling cyan-gold sparks
    for cx in (65, 89):
        c.fill_rect(cx, 32, 5, 18, P.STEEL_DARK)
        for row_idx, cy in enumerate((34, 38, 42, 46)):
            active_band = (row_idx + frame) % 4 == 0
            col = P.ICE_WHITE if active_band else (P.CYAN_LIGHT if row_idx % 2 == 0 else P.ALERT_YELLOW)
            c.hline(cx, cy, 5, col)

    # High-voltage pylon with pulsing arc
    c.vline(115, 18, 34, P.STEEL_SHADOW)
    c.hline(111, 22, 9, P.STEEL_MID)
    c.set(111, 21, P.ICE_WHITE if frame % 2 == 0 else P.CYAN_LIGHT)
    c.set(119, 21, P.ICE_WHITE if frame % 2 == 1 else P.CYAN_LIGHT)
    if frame in (1, 3):
        c.hline(113, 20, 5, P.CYAN_LIGHT)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _draw_factory_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(128, 64)
    _draw_base_pad(c, 8, 50, 110, 8)

    # Main Industrial Hall
    c.fill_rect(10, 26, 86, 26, P.WHITE_MID)
    c.fill_rect(90, 26, 6, 26, P.WHITE_SHADOW)

    # Sawtooth skylight roof
    for bx in (10, 38, 66):
        c.beveled_roof(bx, 14, 28, 13, P.STEEL_LIGHT, P.WHITE_BRIGHT, P.WHITE_DARK)
        c.fill_rect(bx + 3, 17, 22, 5, P.CYAN_MID)
        c.hline(bx + 4, 17, 18, P.ICE_WHITE)

    # Dual loading docks with production flash & moving crate
    for idx, dx in enumerate((16, 48)):
        c.fill_rect(dx, 35, 22, 17, P.STEEL_DARK)
        c.fill_rect(dx + 1, 36, 20, 4, P.STEEL_MID)
        c.hline(dx, 34, 22, P.ALERT_YELLOW)
        # Orange/cyan production flash inside bay
        if (frame + idx) % 2 == 0:
            c.fill_rect(dx + 2, 41, 18, 3, P.ALERT_ORANGE if idx == 0 else P.CYAN_MID)
        # Moving crate on conveyor
        crate_shift = (frame % 4) * 2
        c.fill_rect(dx + 2 + crate_shift, 45, 6, 6, P.EARTH_MID)
        c.stroke_rect(dx + 2 + crate_shift, 45, 6, 6, P.EARTH_DARK)
        c.fill_rect(dx + 12, 46, 5, 5, P.EARTH_LIGHT)
        c.stroke_rect(dx + 12, 46, 5, 5, P.EARTH_SHADOW)

    # Control window
    c.glass_window(76, 33, 12, 7, lit=True)

    # Right Wing: Moving Robotic Yellow Gantry Arm + Rhythmic Exhaust Stacks
    c.fill_rect(98, 22, 18, 30, P.STEEL_LIGHT)
    c.beveled_roof(98, 20, 18, 6, P.BLUE_MID, P.BLUE_LIGHT, P.BLUE_DARK)

    # Robotic gantry arm moves across 4 positions
    arm_ext = (0, 2, 4, 2)[frame]
    c.fill_rect(101, 29, 3, 18, P.ALERT_YELLOW)
    c.fill_rect(101, 29, 10 + arm_ext, 3, P.ALERT_YELLOW)
    c.fill_rect(108 + arm_ext, 32, 3, 6 + (frame % 2) * 2, P.ALERT_ORANGE)
    c.set(109 + arm_ext, 38 + (frame % 2) * 2, P.ICE_WHITE if frame in (1, 2) else P.CYAN_LIGHT)

    # Exhaust stacks with rhythmic steam puffs
    for idx, ex in enumerate((100, 109)):
        c.fill_rect(ex, 9, 5, 12, P.STEEL_SHADOW)
        c.hline(ex, 9, 5, P.ALERT_ORANGE)
        f = (frame + idx * 2) % 4
        c.fill_rect(ex + (f % 2), 6 - f, 5, 2, P.WHITE_BRIGHT if f < 2 else P.WHITE_MID)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _draw_data_center_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(128, 64)
    _draw_base_pad(c, 8, 50, 110, 8)

    # Left Fortress Block
    c.fill_rect(10, 24, 68, 28, P.WHITE_BRIGHT)
    c.fill_rect(72, 24, 6, 28, P.WHITE_SHADOW)
    c.beveled_roof(10, 10, 68, 15, P.STEEL_LIGHT, P.WHITE_BRIGHT, P.WHITE_DARK, P.WHITE_MID)

    # Vertical server rack slits with streaming cyan/green data LEDs
    for col_idx, rx in enumerate((16, 29, 42, 55)):
        c.fill_rect(rx, 28, 8, 20, P.NAVY)
        c.stroke_rect(rx, 28, 8, 20, P.STEEL_MID)
        for row_idx, ly in enumerate(range(30, 46, 3)):
            phase = (row_idx + col_idx + frame) % 4
            if phase == 0:
                led = P.ICE_WHITE
            elif phase == 1:
                led = P.CYAN_LIGHT
            elif phase == 2:
                led = P.GREEN_MID
            else:
                led = P.CYAN_DARK
            c.hline(rx + 2, ly, 4, led)

    # Heavy rooftop cooling fan array spinning (4 angles)
    for fx in (16, 34, 52):
        c.fill_rect(fx, 13, 12, 9, P.STEEL_SHADOW)
        c.fill_rect(fx + 2, 15, 8, 5, P.STEEL_DARK)
        if frame == 0:
            c.hline(fx + 3, 17, 6, P.CYAN_LIGHT)
            c.vline(fx + 6, 15, 5, P.STEEL_LIGHT)
        elif frame == 1:
            c.line(fx + 3, 15, fx + 9, 19, P.CYAN_LIGHT)
            c.line(fx + 9, 15, fx + 3, 19, P.STEEL_LIGHT)
        elif frame == 2:
            c.vline(fx + 6, 15, 5, P.CYAN_LIGHT)
            c.hline(fx + 3, 17, 6, P.STEEL_LIGHT)
        else:
            c.line(fx + 9, 15, fx + 3, 19, P.CYAN_LIGHT)
            c.line(fx + 3, 15, fx + 9, 19, P.STEEL_LIGHT)

    # Glass entrance sky-bridge with gentle pulse
    bridge_glow = (P.CYAN_MID, P.CYAN_LIGHT, P.ICE_WHITE, P.CYAN_LIGHT)[frame]
    c.fill_rect(78, 30, 12, 14, P.CYAN_MID)
    c.hline(78, 30, 12, P.ICE_WHITE)
    c.hline(78, 43, 12, P.BLUE_DARK)
    c.fill_rect(80, 33, 8, 6, bridge_glow)

    # Right Wing: Compute Core Tower
    c.fill_rect(90, 20, 26, 32, P.BLUE_DARK)
    c.fill_rect(90, 20, 21, 32, P.BLUE_MID)
    c.beveled_roof(90, 8, 26, 13, P.BLUE_LIGHT, P.ICE_WHITE, P.BLUE_DARK)
    c.glass_window(94, 25, 14, 9, lit=True)
    # Entrance door
    c.fill_rect(96, 42, 10, 10, P.NAVY)
    c.fill_rect(98, 43, 6, 9, P.CYAN_LIGHT if frame % 2 == 0 else P.CYAN_MID)
    # Comm spire
    c.vline(103, 3, 7, P.WHITE_BRIGHT)
    c.set(103, 3, P.GREEN_LIGHT if frame in (1, 2) else P.GREEN_MID)
    c.add_selective_outline(P.NAVY, margin=2)
    return c


ACTIVE_DRAWERS = {
    "office": _draw_office_frame,
    "mine": _draw_mine_frame,
    "research_lab": _draw_research_lab_frame,
    "power_plant": _draw_power_plant_frame,
    "factory": _draw_factory_frame,
    "data_center": _draw_data_center_frame,
}


def _make_construction_frame(w: int, h: int, frame: int) -> PixelCanvas:
    c = PixelCanvas(w, h)
    pad_w = w - 16
    _draw_base_pad(c, 8, 50, pad_w, 8)

    c.fill_rect(12, 42, pad_w - 8, 9, P.WHITE_MID)
    c.hline(12, 42, pad_w - 8, P.WHITE_BRIGHT)
    step = 18 if w == 64 else 22
    for gx in range(14, w - 14, step):
        c.fill_rect(gx, 16, 3, 34, P.STEEL_MID)
        c.vline(gx, 16, 34, P.STEEL_LIGHT)
    for gy in (18, 30, 42):
        c.fill_rect(12, gy, pad_w - 8, 3, P.STEEL_MID)
        c.hline(12, gy, pad_w - 8, P.STEEL_LIGHT)

    # Scaffolding poles + cross braces
    c.vline(10, 14, 38, P.ALERT_YELLOW)
    c.vline(w - 13, 14, 38, P.ALERT_YELLOW)
    c.hline(10, 26, pad_w - 4, P.ALERT_YELLOW)
    c.line(12, 27, 26, 41, P.ALERT_ORANGE)
    c.line(w - 15, 27, w - 29, 41, P.ALERT_ORANGE)

    # Blue tarp
    c.fill_rect(16, 29, 18, 13, P.BLUE_MID)
    c.hline(16, 29, 18, P.BLUE_LIGHT)
    c.vline(24, 29, 13, P.BLUE_DARK)

    # Animated crane arm + hoisting hook lifting gently (4 frames)
    crane_x = w - 22
    c.fill_rect(crane_x, 6, 3, 16, P.ALERT_YELLOW)
    c.fill_rect(crane_x - 16, 6, 20, 3, P.ALERT_YELLOW)
    cable_len = (7, 10, 13, 10)[frame]
    c.vline(crane_x - 14, 9, cable_len, P.STEEL_DARK)
    c.fill_rect(crane_x - 16, 9 + cable_len, 5, 3, P.EARTH_MID)

    # Blinking yellow warning beacon on crane top
    beacon = P.ICE_WHITE if frame == 1 else (P.ALERT_YELLOW if frame in (0, 2) else P.ALERT_ORANGE)
    c.fill_rect(crane_x, 4, 3, 2, beacon)

    # Floating construction dust flecks
    c.set(20 + frame * 3, 47 - frame, P.WHITE_MID)
    c.set(w - 26 - frame * 2, 46 - (frame % 3), P.SAND_FOAM)

    # Safety cones
    for cx in (14, w - 20):
        c.fill_rect(cx, 51, 4, 4, P.ALERT_ORANGE)
        c.hline(cx + 1, 51, 2, P.WHITE_BRIGHT)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _make_paused(base: PixelCanvas) -> PixelCanvas:
    c = base.clone()
    c.remap(P.PAUSED_REMAP)
    bx = c.w - 16
    by = 6
    c.fill_rect(bx, by, 10, 10, P.STEEL_DARK)
    c.stroke_rect(bx, by, 10, 10, P.WHITE_SHADOW)
    c.fill_rect(bx + 2, by + 2, 2, 6, P.STEEL_LIGHT)
    c.fill_rect(bx + 6, by + 2, 2, 6, P.STEEL_LIGHT)
    return c


def _make_damaged_frame(base: PixelCanvas, frame: int) -> PixelCanvas:
    c = base.clone()
    mid_x = c.w // 2
    # Jagged cracks
    c.line(mid_x - 10, 14, mid_x - 4, 26, P.NAVY)
    c.line(mid_x - 4, 26, mid_x - 9, 36, P.NAVY)
    c.line(mid_x - 9, 36, mid_x - 2, 46, P.ALERT_DARK)
    c.line(mid_x + 8, 18, mid_x + 14, 30, P.NAVY)

    # Scorched patches
    c.fill_rect(mid_x - 14, 31, 8, 6, P.STEEL_DARK)
    c.fill_rect(mid_x + 6, 36, 9, 7, P.STEEL_DARK)

    # Flickering orange-red sparks & flames (4 frames)
    flame_h = (2, 4, 3, 5)[frame]
    for idx, (sx, sy) in enumerate([(mid_x - 8, 34), (mid_x + 10, 38), (mid_x - 3, 25)]):
        fh = max(2, flame_h - (idx % 2))
        c.fill_rect(sx, sy - fh + 3, 3, fh, P.ALERT_RED)
        c.fill_rect(sx + 1, sy - fh + 2, 2, max(1, fh - 1), P.ALERT_ORANGE)
        if (frame + idx) % 2 == 0:
            c.set(sx + 1, sy - fh + 1, P.ALERT_YELLOW)

    # Continuously rising dark charcoal smoke plumes (kept >= 2px from top)
    puffs = [
        (mid_x - 12 + (frame % 2), 9 - frame, 8, 4),
        (mid_x - 6 - (frame % 2), 14 - frame * 2, 9, 5),
        (mid_x + 7 + (frame % 2), 11 - frame, 7, 4),
    ]
    for px, py, rw, rh in puffs:
        py_clamped = max(3, py)
        c.fill_rect(px, py_clamped, rw, rh, P.STEEL_SHADOW)
        c.hline(px + 1, py_clamped, rw - 2, P.STEEL_MID)

    # Debris at base (kept inside pad, base row y=54 untouched)
    c.fill_rect(mid_x - 16, 48, 6, 3, P.STEEL_SHADOW)
    c.fill_rect(mid_x + 10, 49, 7, 2, P.EARTH_SHADOW)
    return c


def _make_repair_frame(base: PixelCanvas, frame: int) -> PixelCanvas:
    c = base.clone()
    mid_x = c.w // 2
    # Welding steel patch plate
    c.fill_rect(mid_x - 10, 28, 14, 10, P.STEEL_LIGHT)
    c.stroke_rect(mid_x - 10, 28, 14, 10, P.STEEL_SHADOW)
    c.set(mid_x - 8, 30, P.NAVY)
    c.set(mid_x + 1, 30, P.NAVY)
    c.set(mid_x - 8, 35, P.NAVY)
    c.set(mid_x + 1, 35, P.NAVY)

    # Repair scaffolding on right wing
    sx = c.w - 20
    c.vline(sx, 16, 34, P.ALERT_YELLOW)
    c.vline(sx + 9, 16, 34, P.ALERT_YELLOW)
    for sy in (22, 34, 46):
        c.hline(sx, sy, 10, P.ALERT_YELLOW)

    # Rhythmic cyan-white welding flash + flying sparks (4 frames)
    wx, wy = mid_x + 3, 32
    if frame == 0:
        c.set(wx, wy, P.CYAN_LIGHT)
        c.set(wx + 2, wy - 1, P.ALERT_YELLOW)
    elif frame == 1:
        c.fill_rect(wx - 1, wy - 1, 3, 3, P.ICE_WHITE)
        c.set(wx - 3, wy - 2, P.CYAN_LIGHT)
        c.set(wx + 3, wy - 2, P.ALERT_YELLOW)
        c.set(wx + 3, wy + 2, P.ALERT_ORANGE)
    elif frame == 2:
        c.set(wx, wy, P.ICE_WHITE)
        c.set(wx - 4, wy + 1, P.ALERT_YELLOW)
        c.set(wx + 4, wy - 1, P.CYAN_LIGHT)
        c.set(sx + 4, 28, P.ICE_WHITE)
    else:
        c.set(wx + 1, wy + 1, P.ALERT_ORANGE)
        c.set(sx + 4, 27, P.ALERT_YELLOW)
        c.set(sx + 6, 29, P.CYAN_LIGHT)

    # Blinking orange safety beacon on top of scaffolding
    beacon_col = P.ALERT_YELLOW if frame % 2 == 0 else P.ALERT_ORANGE
    c.fill_rect(sx + 3, 14, 3, 2, beacon_col)

    # Safety barrier tape along curb (y=51..52, keeping y=54 steady)
    for bx in range(12, c.w - 14, 4):
        c.fill_rect(bx, 51, 2, 2, P.ALERT_ORANGE)
        c.fill_rect(bx + 2, 51, 2, 2, P.ALERT_YELLOW)
    return c


def generate_all_buildings(out_dir: Path) -> list[dict]:
    entries: list[dict] = []
    for btype, (w, h) in BUILDING_SPECS.items():
        active_frames = [ACTIVE_DRAWERS[btype](f) for f in range(4)]
        base_static = active_frames[0]

        outputs: dict[str, PixelCanvas] = {
            "active": pack_strip(active_frames),
            "construction": pack_strip([_make_construction_frame(w, h, f) for f in range(4)]),
            "paused": _make_paused(base_static),
            "damaged": pack_strip([_make_damaged_frame(base_static, f) for f in range(4)]),
            "repair": pack_strip([_make_repair_frame(base_static, f) for f in range(4)]),
        }

        for status, canvas in outputs.items():
            frames, duration_ms = get_building_timing(btype, status)
            name = f"{btype}_{status}.png"
            canvas.save(out_dir / name)
            entries.append(
                {
                    "path": f"buildings/{name}",
                    "type": btype,
                    "status": status,
                    "frames": frames,
                    "frameWidth": w,
                    "frameHeight": h,
                    "durationMs": duration_ms,
                }
            )
    return entries
