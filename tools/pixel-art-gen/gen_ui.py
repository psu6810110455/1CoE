"""Generate Pixel Game UI Assets (9-Slice PNG Frames, 3-State Buttons, and 16x16 Icons)
matching the 'CoE Slate & Sky Paper' palette for 1CoE: Tech Empire."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas


# ---------------------------------------------------------------------------
# 9-Slice Frame & Button Drawing Primitives (2px stepped pixel corners, 0 AA)
# ---------------------------------------------------------------------------

def _draw_stepped_box(
    c: PixelCanvas,
    fill: P.RGBA,
    ink: P.RGBA = P.UI_INK,
    open_bottom: bool = False,
) -> None:
    """Fill a 2px-stepped pixel-rounded box with 1px outer ink outline."""
    w, h = c.w, c.h
    # Interior fill
    c.fill_rect(2, 1, w - 4, h - (1 if open_bottom else 2), fill)
    c.fill_rect(1, 2, w - 2, h - (2 if open_bottom else 4), fill)

    # Outer 1px stepped outline (2px notched corners)
    c.hline(2, 0, w - 4, ink)
    if not open_bottom:
        c.hline(2, h - 1, w - 4, ink)
    c.vline(0, 2, h - (2 if open_bottom else 4), ink)
    c.vline(w - 1, 2, h - (2 if open_bottom else 4), ink)

    # Corner notch pixels
    c.set(1, 1, ink)
    c.set(w - 2, 1, ink)
    if not open_bottom:
        c.set(1, h - 2, ink)
        c.set(w - 2, h - 2, ink)


def _draw_inner_bevel(
    c: PixelCanvas,
    hi: P.RGBA,
    shadow: P.RGBA,
    inset: int = 1,
    bottom_thickness: int = 2,
    open_bottom: bool = False,
) -> None:
    """Draw 3D top-left highlight & bottom-right shadow bevel inside a stepped box."""
    w, h = c.w, c.h
    # Top highlight
    c.hline(inset + 1, inset, w - 2 * (inset + 1), hi)
    # Left highlight
    c.vline(inset, inset + 1, h - (inset + 1 if open_bottom else 2 * (inset + 1)), hi)
    # Right shadow
    c.vline(w - 1 - inset, inset + 1, h - (inset + 1 if open_bottom else 2 * (inset + 1)), shadow)
    # Bottom shadow (optional thicker lip for tactile 3D feel)
    if not open_bottom:
        for t in range(bottom_thickness):
            y = h - 1 - inset - t
            x0 = inset + (1 if t == 0 else 0)
            length = w - 2 * x0
            c.hline(x0, y, length, shadow)


def _draw_rivet(c: PixelCanvas, x: int, y: int, hi: P.RGBA, dark: P.RGBA) -> None:
    """Tiny 2x2 metallic rivet (top-left bright, bottom-right dark)."""
    c.set(x, y, hi)
    c.set(x + 1, y, dark)
    c.set(x, y + 1, dark)
    c.set(x + 1, y + 1, P.UI_INK)


# ---------------------------------------------------------------------------
# 1. 9-Slice Frames (ui/frames/)
# ---------------------------------------------------------------------------

def make_panel_dark() -> PixelCanvas:
    c = PixelCanvas(24, 24)
    _draw_stepped_box(c, P.UI_DARK_MID, P.UI_INK)
    # Outer metallic rim
    _draw_inner_bevel(c, P.UI_DARK_HI, P.UI_DARK_BASE, inset=1, bottom_thickness=2)
    # Inner dark HUD well
    c.fill_rect(3, 3, 18, 17, P.UI_DARK_BASE)
    c.hline(3, 3, 18, P.UI_INK)
    c.vline(3, 3, 17, P.UI_INK)
    c.hline(3, 19, 18, P.UI_DARK_HI)
    c.vline(20, 3, 17, P.UI_DARK_MID)
    # 4 corner rivets inside the 6px slice corners
    _draw_rivet(c, 3, 3, P.STEEL_LIGHT, P.UI_DARK_HI)
    _draw_rivet(c, 19, 3, P.STEEL_LIGHT, P.UI_DARK_HI)
    _draw_rivet(c, 3, 19, P.STEEL_LIGHT, P.UI_DARK_HI)
    _draw_rivet(c, 19, 19, P.STEEL_LIGHT, P.UI_DARK_HI)
    return c


def make_panel_light() -> PixelCanvas:
    c = PixelCanvas(24, 24)
    _draw_stepped_box(c, P.UI_LIGHT_BG, P.UI_INK)
    # Crisp 1px top-left pure white bevel & bottom-right slate shadow
    _draw_inner_bevel(c, P.UI_PURE_WHITE, P.UI_LIGHT_SHADOW, inset=1, bottom_thickness=2)
    # Subtle recessed inner seam groove
    c.stroke_rect(3, 3, 18, 17, P.UI_LIGHT_SLOT)
    # Tiny corner accent pins
    c.set(3, 3, P.UI_LIGHT_SHADOW)
    c.set(20, 3, P.UI_LIGHT_SHADOW)
    c.set(3, 19, P.UI_LIGHT_SHADOW)
    c.set(20, 19, P.UI_LIGHT_SHADOW)
    return c


def make_slot_inset() -> PixelCanvas:
    c = PixelCanvas(24, 24)
    _draw_stepped_box(c, P.UI_LIGHT_SLOT, P.UI_LIGHT_SHADOW)
    # Inverted bevel: dark top-left shadow, bright bottom-right rim -> recessed look
    c.hline(2, 1, 20, P.UI_LIGHT_SHADOW)
    c.vline(1, 2, 20, P.UI_LIGHT_SHADOW)
    c.hline(3, 2, 18, P.STEEL_LIGHT)
    c.vline(2, 3, 18, P.STEEL_LIGHT)
    c.hline(2, 22, 20, P.UI_PURE_WHITE)
    c.vline(22, 2, 20, P.UI_PURE_WHITE)
    # Subtle center surface slightly lighter than top groove
    c.fill_rect(4, 4, 16, 16, P.UI_LIGHT_BG)
    return c


def make_slot_selected() -> PixelCanvas:
    c = PixelCanvas(24, 24)
    _draw_stepped_box(c, P.UI_LIGHT_BG, P.SEA_DARK)
    # Glowing sky cyan inner frame
    _draw_inner_bevel(c, P.CYAN_LIGHT, P.SEA_MID, inset=1, bottom_thickness=1)
    c.stroke_rect(2, 2, 20, 20, P.SEA_MID)
    # Pixel corner targeting brackets (inside 6px corners)
    for (bx, by, dx, dy) in [(2, 2, 1, 1), (21, 2, -1, 1), (2, 21, 1, -1), (21, 21, -1, -1)]:
        c.set(bx, by, P.ICE_WHITE)
        c.set(bx + dx, by, P.CYAN_LIGHT)
        c.set(bx + 2 * dx, by, P.SEA_MID)
        c.set(bx, by + dy, P.CYAN_LIGHT)
        c.set(bx, by + 2 * dy, P.SEA_MID)
    return c


def make_alert_banner() -> PixelCanvas:
    c = PixelCanvas(24, 24)
    _draw_stepped_box(c, P.ALERT_DARK, P.UI_INK)
    # Hazard metal stripe border (top & bottom bands inside the 6px slice)
    for x in range(2, 22):
        c.set(x, 1, P.ALERT_YELLOW if (x % 4) < 2 else P.UI_INK)
        c.set(x, 2, P.ALERT_YELLOW if ((x + 1) % 4) < 2 else P.UI_INK)
        c.set(x, 21, P.ALERT_YELLOW if ((x + 1) % 4) < 2 else P.UI_INK)
        c.set(x, 22, P.ALERT_YELLOW if (x % 4) < 2 else P.UI_INK)
    # Side rivets & metal trim
    c.vline(1, 3, 18, P.ALERT_ORANGE)
    c.vline(2, 3, 18, P.ALERT_RED)
    c.vline(22, 3, 18, P.ALERT_DARK)
    c.vline(21, 3, 18, P.ALERT_RED)
    # Inner warning glow border
    c.hline(3, 3, 18, P.ALERT_ORANGE)
    c.hline(3, 20, 18, P.UI_INK)
    c.fill_rect(3, 4, 18, 16, P.ALERT_DARK)
    c.hline(4, 4, 16, P.ALERT_RED)
    return c


def make_tooltip_dark() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    _draw_stepped_box(c, P.UI_DARK_BASE, P.UI_INK)
    c.hline(2, 1, 12, P.UI_DARK_HI)
    c.vline(1, 2, 12, P.UI_DARK_HI)
    c.hline(2, 14, 12, P.UI_INK)
    c.vline(14, 2, 12, P.UI_DARK_MID)
    return c


def make_tab_active() -> PixelCanvas:
    c = PixelCanvas(24, 24)
    _draw_stepped_box(c, P.UI_LIGHT_BG, P.UI_INK, open_bottom=True)
    # Bright sky accent bar along the top edge
    c.hline(2, 1, 20, P.SEA_MID)
    c.hline(2, 2, 20, P.CYAN_LIGHT)
    # Left highlight & right shadow
    c.vline(1, 3, 21, P.UI_PURE_WHITE)
    c.vline(22, 3, 21, P.UI_LIGHT_SHADOW)
    return c


def make_tab_idle() -> PixelCanvas:
    c = PixelCanvas(24, 24)
    _draw_stepped_box(c, P.UI_DARK_MID, P.UI_INK, open_bottom=True)
    c.hline(2, 1, 20, P.UI_DARK_HI)
    c.vline(1, 2, 22, P.UI_DARK_HI)
    c.vline(22, 2, 22, P.UI_DARK_BASE)
    # Subtle bottom seam so inactive tab sits slightly behind panel
    c.hline(1, 23, 22, P.UI_DARK_BASE)
    return c


# ---------------------------------------------------------------------------
# 2. 9-Slice Buttons (ui/buttons/ — 5 variants x 3 states, 24x24)
# ---------------------------------------------------------------------------

def make_button(
    hi: P.RGBA,
    mid: P.RGBA,
    dark: P.RGBA,
    glint: P.RGBA,
    state: str,
) -> PixelCanvas:
    c = PixelCanvas(24, 24)
    if state == "normal":
        _draw_stepped_box(c, mid, P.UI_INK)
        _draw_inner_bevel(c, hi, dark, inset=1, bottom_thickness=3)
        # Subtle pixel specular glint at top-left
        c.hline(3, 2, 3, glint)
        c.set(2, 3, glint)
    elif state == "hover":
        _draw_stepped_box(c, hi, P.UI_INK)
        _draw_inner_bevel(c, glint, mid, inset=1, bottom_thickness=2)
        c.fill_rect(3, 3, 18, 17, mid)
        c.hline(3, 3, 18, hi)
        c.hline(3, 2, 4, glint)
        c.set(2, 3, glint)
    else:  # pressed
        # Shifted down 1px visually with recessed top bevel
        c.fill_rect(2, 2, 20, 21, mid)
        c.fill_rect(1, 3, 22, 19, mid)
        c.hline(2, 1, 20, P.UI_INK)
        c.hline(2, 23, 20, P.UI_INK)
        c.vline(0, 3, 19, P.UI_INK)
        c.vline(23, 3, 19, P.UI_INK)
        c.set(1, 2, P.UI_INK)
        c.set(22, 2, P.UI_INK)
        c.set(1, 22, P.UI_INK)
        c.set(22, 22, P.UI_INK)
        # Recessed shadow at top & left
        c.hline(2, 2, 20, dark)
        c.vline(1, 3, 19, dark)
        c.hline(2, 22, 20, hi)
        c.vline(22, 3, 19, dark)
    return c


BUTTON_SPECS: dict[str, tuple[P.RGBA, P.RGBA, P.RGBA, P.RGBA]] = {
    "btn_gold": (P.UI_GOLD_HI, P.UI_GOLD_MID, P.UI_GOLD_DARK, P.SAND_FOAM),
    "btn_blue": (P.BLUE_LIGHT, P.UI_BLUE_MID, P.BLUE_DARK, P.ICE_WHITE),
    "btn_slate": (P.UI_DARK_HI, P.UI_DARK_MID, P.UI_DARK_BASE, P.STEEL_LIGHT),
    "btn_light": (P.UI_PURE_WHITE, P.UI_LIGHT_BG, P.UI_LIGHT_SHADOW, P.UI_PURE_WHITE),
    "btn_danger": (P.ALERT_ORANGE, P.ALERT_RED, P.ALERT_DARK, P.SAND_FOAM),
}


# ---------------------------------------------------------------------------
# 3. Custom 16x16 Pixel Icons (ui/icons/)
# ---------------------------------------------------------------------------

def _outline_icon(c: PixelCanvas, outline: P.RGBA = P.UI_INK) -> PixelCanvas:
    """Add crisp 4-neighbor selective outline around non-transparent pixels."""
    out = c.clone()
    for y in range(c.h):
        for x in range(c.w):
            if c.get(x, y)[3] != 0:
                continue
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if c.get(nx, ny)[3] > 0:
                    out.set(x, y, outline)
                    break
    return out


def ico_gold() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_ellipse(8, 8, 5, 6, P.UI_GOLD_MID)
    c.fill_ellipse(7, 7, 4, 5, P.UI_GOLD_HI)
    c.fill_ellipse(8, 8, 3, 4, P.UI_GOLD_MID)
    # Shadow crescent bottom-right
    c.vline(12, 6, 5, P.UI_GOLD_DARK)
    c.hline(6, 13, 5, P.UI_GOLD_DARK)
    # Gleam top-left
    c.set(5, 4, P.SAND_FOAM)
    c.set(6, 4, P.SAND_FOAM)
    c.set(5, 5, P.SAND_FOAM)
    # Crisp 'G' / coin center bar
    c.hline(7, 5, 3, P.SAND_FOAM)
    c.vline(6, 6, 4, P.SAND_FOAM)
    c.hline(7, 10, 3, P.UI_GOLD_DARK)
    c.vline(9, 8, 2, P.UI_GOLD_DARK)
    c.set(8, 8, P.SAND_FOAM)
    return _outline_icon(c)


def ico_material() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Stacked silicon/mineral ore blocks
    # Bottom-left block
    c.fill_rect(2, 8, 6, 5, P.EARTH_MID)
    c.hline(2, 8, 6, P.EARTH_LIGHT)
    c.vline(2, 8, 5, P.EARTH_LIGHT)
    c.hline(2, 12, 6, P.EARTH_SHADOW)
    # Bottom-right block
    c.fill_rect(8, 8, 6, 5, P.STONE_MID)
    c.hline(8, 8, 6, P.STONE_LIGHT)
    c.hline(8, 12, 6, P.STONE_SHADOW)
    # Top block
    c.fill_rect(5, 3, 6, 5, P.EARTH_MID)
    c.hline(5, 3, 6, P.EARTH_LIGHT)
    c.vline(5, 3, 5, P.EARTH_LIGHT)
    c.hline(5, 7, 6, P.EARTH_SHADOW)
    # Cyan silicon crystal fleck
    c.set(7, 5, P.CYAN_LIGHT)
    c.set(8, 5, P.CYAN_MID)
    c.set(4, 10, P.CYAN_LIGHT)
    return _outline_icon(c)


def ico_energy() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Crisp lightning bolt
    pts = [
        (8, 2), (9, 2), (10, 2),
        (7, 3), (8, 3), (9, 3),
        (6, 4), (7, 4), (8, 4),
        (5, 5), (6, 5), (7, 5),
        (4, 6), (5, 6), (6, 6), (7, 6), (8, 6), (9, 6), (10, 6), (11, 6),
        (4, 7), (5, 7), (6, 7), (7, 7), (8, 7), (9, 7), (10, 7), (11, 7),
        (7, 8), (8, 8), (9, 8), (10, 8),
        (7, 9), (8, 9), (9, 9),
        (6, 10), (7, 10), (8, 10),
        (6, 11), (7, 11),
        (5, 12), (6, 12),
        (5, 13),
    ]
    for x, y in pts:
        c.set(x, y, P.ALERT_YELLOW)
    # Top-left bright core & bottom-right warm amber shadow
    for x, y in [(8, 2), (7, 3), (6, 4), (5, 5), (5, 6), (6, 6), (7, 6)]:
        c.set(x, y, P.SAND_FOAM)
    for x, y in [(11, 7), (10, 8), (9, 9), (8, 10), (7, 11), (6, 12)]:
        c.set(x, y, P.UI_GOLD_MID)
    return _outline_icon(c)


def ico_worker() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Hard hat dome
    c.fill_rect(4, 3, 8, 4, P.UI_BLUE_MID)
    c.hline(5, 2, 6, P.BLUE_LIGHT)
    c.hline(4, 3, 6, P.BLUE_LIGHT)
    c.vline(7, 2, 5, P.ICE_WHITE)
    # Hat brim
    c.hline(3, 7, 10, P.BLUE_DARK)
    c.hline(3, 6, 10, P.BLUE_LIGHT)
    # Face
    c.fill_rect(5, 8, 6, 3, P.SAND_FOAM)
    c.set(6, 9, P.UI_INK)
    c.set(9, 9, P.UI_INK)
    # High-vis shoulders
    c.fill_rect(3, 11, 10, 3, P.UI_GOLD_HI)
    c.vline(5, 11, 3, P.UI_BLUE_MID)
    c.vline(10, 11, 3, P.UI_BLUE_MID)
    c.hline(3, 13, 10, P.UI_GOLD_DARK)
    return _outline_icon(c)


def ico_research() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Flask rim & neck
    c.hline(5, 2, 6, P.STEEL_LIGHT)
    c.fill_rect(6, 3, 4, 3, P.UI_LIGHT_BG)
    c.vline(6, 3, 3, P.UI_PURE_WHITE)
    # Flask body (conical)
    c.fill_rect(5, 6, 6, 2, P.UI_LIGHT_BG)
    c.fill_rect(4, 8, 8, 2, P.CYAN_MID)
    c.fill_rect(3, 10, 10, 3, P.CYAN_MID)
    c.hline(4, 13, 8, P.CYAN_DARK)
    # Glowing liquid highlights & bubbles
    c.hline(4, 8, 8, P.CYAN_LIGHT)
    c.set(5, 10, P.ICE_WHITE)
    c.set(6, 11, P.CYAN_LIGHT)
    c.set(9, 9, P.ICE_WHITE)
    c.set(7, 6, P.CYAN_LIGHT)
    return _outline_icon(c)


def ico_component() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Precision gear
    c.fill_rect(4, 4, 8, 8, P.STEEL_LIGHT)
    # Gear teeth (N, S, E, W, diagonals)
    c.fill_rect(7, 2, 2, 2, P.UI_PURE_WHITE)
    c.fill_rect(7, 12, 2, 2, P.STEEL_MID)
    c.fill_rect(2, 7, 2, 2, P.UI_PURE_WHITE)
    c.fill_rect(12, 7, 2, 2, P.STEEL_MID)
    c.set(3, 3, P.UI_PURE_WHITE)
    c.set(12, 3, P.STEEL_LIGHT)
    c.set(3, 12, P.STEEL_LIGHT)
    c.set(12, 12, P.STEEL_MID)
    # Inner bevel & cyan core
    c.hline(4, 4, 8, P.UI_PURE_WHITE)
    c.hline(4, 11, 8, P.STEEL_MID)
    c.vline(11, 4, 8, P.STEEL_MID)
    c.fill_rect(6, 6, 4, 4, P.UI_BLUE_MID)
    c.set(6, 6, P.CYAN_LIGHT)
    c.set(7, 7, P.CYAN_MID)
    return _outline_icon(c)


def ico_data() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Server rack stack
    c.fill_rect(3, 2, 10, 12, P.UI_DARK_MID)
    c.hline(3, 2, 10, P.UI_DARK_HI)
    c.vline(3, 2, 12, P.UI_DARK_HI)
    c.vline(12, 2, 12, P.UI_DARK_BASE)
    # 3 rack units
    for y in (4, 8, 12):
        c.hline(4, y, 8, P.UI_INK)
    # Status LEDs
    c.set(5, 3, P.GREEN_MID)
    c.set(7, 3, P.CYAN_LIGHT)
    c.hline(9, 3, 2, P.STEEL_LIGHT)
    c.set(5, 6, P.CYAN_LIGHT)
    c.set(7, 6, P.GREEN_MID)
    c.hline(9, 6, 2, P.STEEL_LIGHT)
    c.set(5, 10, P.CYAN_LIGHT)
    c.set(7, 10, P.CYAN_MID)
    c.hline(9, 10, 2, P.STEEL_LIGHT)
    return _outline_icon(c)


def ico_sun() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_ellipse(8, 8, 3, 3, P.ALERT_YELLOW)
    c.fill_rect(6, 6, 3, 3, P.SAND_FOAM)
    c.set(10, 10, P.UI_GOLD_MID)
    # 8 sun rays
    for x, y in [
        (8, 2), (8, 3), (8, 13), (8, 14),
        (2, 8), (3, 8), (13, 8), (14, 8),
        (4, 4), (12, 4), (4, 12), (12, 12),
    ]:
        c.set(x, y, P.UI_GOLD_HI)
    return _outline_icon(c)


def ico_sunset() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Half sun dipping over coastal water
    c.fill_ellipse(8, 9, 4, 4, P.ALERT_ORANGE)
    c.fill_rect(6, 6, 4, 3, P.ALERT_YELLOW)
    c.set(7, 6, P.SAND_FOAM)
    # Rays
    for x, y in [(8, 3), (4, 5), (12, 5), (3, 8), (13, 8)]:
        c.set(x, y, P.UI_GOLD_HI)
    # Water horizon
    c.fill_rect(2, 10, 12, 4, P.SEA_SHADOW)
    c.hline(2, 10, 12, P.SEA_MID)
    c.hline(6, 11, 4, P.ALERT_YELLOW)
    c.hline(5, 13, 6, P.ALERT_ORANGE)
    return _outline_icon(c)


def ico_moon() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Crescent moon
    c.fill_ellipse(7, 8, 5, 5, P.UI_GOLD_HI)
    c.fill_ellipse(10, 6, 4, 4, P.TRANSPARENT)
    # Highlights
    c.set(4, 6, P.SAND_FOAM)
    c.set(4, 7, P.SAND_FOAM)
    c.set(5, 5, P.SAND_FOAM)
    # Stars
    c.set(12, 4, P.ICE_WHITE)
    c.set(11, 9, P.CYAN_LIGHT)
    return _outline_icon(c)


def ico_ap() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Glowing AP energy diamond crystal
    for dy in range(-5, 6):
        w = 5 - abs(dy)
        c.hline(8 - w, 8 + dy, w * 2 + 1, P.SEA_MID)
    for dy in range(-4, 0):
        w = 4 - abs(dy)
        c.hline(8 - w, 8 + dy, w + 1, P.CYAN_LIGHT)
    c.set(7, 5, P.ICE_WHITE)
    c.set(6, 6, P.ICE_WHITE)
    c.set(7, 6, P.ICE_WHITE)
    for dy in range(1, 5):
        w = 4 - dy
        c.hline(8, 8 + dy, w + 1, P.UI_BLUE_MID)
    return _outline_icon(c)


def ico_clock() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_ellipse(8, 8, 5, 5, P.UI_LIGHT_BG)
    c.fill_ellipse(8, 8, 4, 4, P.UI_PURE_WHITE)
    c.vline(8, 5, 4, P.UI_INK)
    c.hline(8, 8, 3, P.ALERT_RED)
    c.set(8, 8, P.UI_BLUE_MID)
    # Top button
    c.hline(7, 2, 3, P.UI_GOLD_HI)
    return _outline_icon(c)


def ico_warning() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    for row in range(11):
        y = 3 + row
        half = (row + 1) // 2
        c.hline(8 - half, y, half * 2 + 1, P.ALERT_YELLOW)
    # Inner shading
    c.hline(3, 13, 11, P.UI_GOLD_MID)
    # Exclamation mark
    c.vline(8, 6, 4, P.UI_INK)
    c.set(8, 11, P.UI_INK)
    return _outline_icon(c)


def ico_check() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_rect(2, 2, 12, 12, P.UI_GREEN_MID)
    c.hline(2, 2, 12, P.GREEN_MID)
    c.vline(2, 2, 12, P.GREEN_MID)
    c.hline(2, 13, 12, P.GREEN_DARK)
    c.vline(13, 2, 12, P.GREEN_DARK)
    # Crisp white checkmark
    for x, y in [(4, 8), (5, 9), (6, 10), (7, 9), (8, 8), (9, 7), (10, 6), (11, 5)]:
        c.set(x, y, P.UI_PURE_WHITE)
        c.set(x, y + 1, P.GREEN_LIGHT)
    return _outline_icon(c)


def ico_checkbox_empty() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_rect(2, 2, 12, 12, P.UI_LIGHT_SLOT)
    c.hline(2, 2, 12, P.UI_LIGHT_SHADOW)
    c.vline(2, 2, 12, P.UI_LIGHT_SHADOW)
    c.hline(2, 13, 12, P.UI_PURE_WHITE)
    c.vline(13, 2, 12, P.UI_PURE_WHITE)
    c.fill_rect(4, 4, 8, 8, P.UI_LIGHT_BG)
    return _outline_icon(c)


def ico_map() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # 3-fold campus map
    c.fill_rect(2, 4, 4, 9, P.MEADOW_BASE_1)
    c.fill_rect(6, 3, 4, 9, P.MEADOW_HI)
    c.fill_rect(10, 4, 4, 9, P.SEA_MID)
    # Road line across map
    c.hline(3, 8, 7, P.STONE_LIGHT)
    c.vline(7, 5, 5, P.STONE_LIGHT)
    # Location pin
    c.fill_rect(7, 4, 2, 2, P.ALERT_RED)
    c.set(7, 4, P.SAND_FOAM)
    return _outline_icon(c)


def ico_tech() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Gold pins
    for p in (5, 8, 10):
        c.set(p, 2, P.UI_GOLD_HI)
        c.set(p, 13, P.UI_GOLD_MID)
        c.set(2, p, P.UI_GOLD_HI)
        c.set(13, p, P.UI_GOLD_MID)
    # Chip body
    c.fill_rect(3, 3, 10, 10, P.UI_DARK_MID)
    c.hline(3, 3, 10, P.UI_DARK_HI)
    c.vline(3, 3, 10, P.UI_DARK_HI)
    # Glowing cyan circuit core
    c.fill_rect(5, 5, 6, 6, P.CYAN_DARK)
    c.fill_rect(6, 6, 4, 4, P.CYAN_MID)
    c.set(6, 6, P.ICE_WHITE)
    c.set(9, 9, P.CYAN_LIGHT)
    return _outline_icon(c)


def ico_market() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Rising bar chart + trend line
    c.fill_rect(2, 12, 12, 2, P.UI_DARK_MID)
    c.fill_rect(3, 9, 2, 3, P.BLUE_LIGHT)
    c.fill_rect(7, 6, 2, 6, P.CYAN_MID)
    c.fill_rect(11, 3, 2, 9, P.GREEN_MID)
    # Highlights
    c.set(3, 9, P.ICE_WHITE)
    c.set(7, 6, P.CYAN_LIGHT)
    c.set(11, 3, P.GREEN_LIGHT)
    # Gold coin badge top-left
    c.fill_rect(3, 3, 3, 3, P.UI_GOLD_HI)
    c.set(3, 3, P.SAND_FOAM)
    return _outline_icon(c)


def ico_trophy() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Cup body
    c.fill_rect(4, 3, 8, 5, P.UI_GOLD_HI)
    c.fill_rect(5, 8, 6, 2, P.UI_GOLD_MID)
    c.vline(5, 3, 5, P.SAND_FOAM)
    c.vline(11, 3, 5, P.UI_GOLD_DARK)
    # Handles
    c.vline(2, 4, 3, P.UI_GOLD_MID)
    c.set(3, 4, P.UI_GOLD_HI)
    c.set(3, 6, P.UI_GOLD_DARK)
    c.vline(13, 4, 3, P.UI_GOLD_MID)
    c.set(12, 4, P.UI_GOLD_HI)
    c.set(12, 6, P.UI_GOLD_DARK)
    # Stem & base
    c.fill_rect(7, 10, 2, 2, P.UI_GOLD_DARK)
    c.fill_rect(4, 12, 8, 2, P.UI_DARK_MID)
    c.hline(4, 12, 8, P.UI_GOLD_HI)
    return _outline_icon(c)


def ico_build() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Construction hammer
    c.fill_rect(3, 3, 8, 4, P.STEEL_LIGHT)
    c.hline(3, 3, 8, P.UI_PURE_WHITE)
    c.hline(3, 6, 8, P.STEEL_MID)
    c.fill_rect(11, 4, 2, 3, P.STEEL_MID)
    # Handle
    c.fill_rect(6, 7, 3, 7, P.EARTH_MID)
    c.vline(6, 7, 7, P.EARTH_LIGHT)
    c.vline(8, 7, 7, P.EARTH_SHADOW)
    return _outline_icon(c)


def ico_shield() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_rect(3, 2, 10, 6, P.UI_BLUE_MID)
    c.fill_rect(4, 8, 8, 3, P.UI_BLUE_MID)
    c.fill_rect(5, 11, 6, 2, P.BLUE_DARK)
    c.fill_rect(7, 13, 2, 1, P.BLUE_DARK)
    # Top-left bright bevel & cyan emblem
    c.hline(3, 2, 10, P.BLUE_LIGHT)
    c.vline(3, 2, 6, P.BLUE_LIGHT)
    c.fill_rect(6, 5, 4, 4, P.CYAN_LIGHT)
    c.set(6, 5, P.ICE_WHITE)
    return _outline_icon(c)


def ico_cafe() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Steam wisps
    c.set(6, 2, P.UI_LIGHT_BG)
    c.set(7, 3, P.UI_PURE_WHITE)
    c.set(10, 2, P.UI_LIGHT_BG)
    c.set(9, 3, P.UI_PURE_WHITE)
    # Cup body
    c.fill_rect(3, 5, 8, 7, P.UI_PURE_WHITE)
    c.hline(4, 5, 6, P.EARTH_MID)
    c.vline(3, 6, 6, P.UI_LIGHT_BG)
    c.vline(10, 6, 6, P.UI_LIGHT_SHADOW)
    c.hline(4, 12, 6, P.UI_LIGHT_SHADOW)
    # CoE blue stripe
    c.hline(3, 8, 8, P.SEA_MID)
    # Handle
    c.vline(12, 6, 4, P.UI_LIGHT_BG)
    c.set(11, 6, P.UI_PURE_WHITE)
    c.set(11, 9, P.UI_LIGHT_SHADOW)
    return _outline_icon(c)


def ico_projector() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Screen board
    c.fill_rect(2, 2, 12, 8, P.UI_DARK_BASE)
    c.fill_rect(3, 3, 10, 6, P.UI_LIGHT_BG)
    # Mini chart on screen
    c.vline(5, 6, 2, P.UI_BLUE_MID)
    c.vline(7, 5, 3, P.CYAN_MID)
    c.vline(9, 4, 4, P.GREEN_MID)
    # Tripod stand
    c.vline(8, 10, 3, P.STEEL_MID)
    c.set(6, 12, P.STEEL_MID)
    c.set(5, 13, P.STEEL_MID)
    c.set(10, 12, P.STEEL_MID)
    c.set(11, 13, P.STEEL_MID)
    return _outline_icon(c)


def ico_settings() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_rect(4, 4, 8, 8, P.UI_DARK_MID)
    for (x, y) in [(7, 2), (8, 2), (7, 13), (8, 13), (2, 7), (2, 8), (13, 7), (13, 8)]:
        c.set(x, y, P.UI_DARK_HI)
    for (x, y) in [(3, 3), (12, 3), (3, 12), (12, 12)]:
        c.set(x, y, P.UI_DARK_HI)
    c.hline(4, 4, 8, P.STEEL_LIGHT)
    c.fill_rect(6, 6, 4, 4, P.UI_LIGHT_BG)
    c.fill_rect(7, 7, 2, 2, P.UI_DARK_BASE)
    return _outline_icon(c)


def ico_close() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    for i in range(8):
        c.fill_rect(3 + i, 3 + i, 2, 2, P.ALERT_RED)
        c.fill_rect(10 - i, 3 + i, 2, 2, P.ALERT_RED)
    # Highlight on top arms
    c.set(3, 3, P.ALERT_ORANGE)
    c.set(4, 3, P.ALERT_ORANGE)
    c.set(11, 3, P.ALERT_ORANGE)
    c.set(10, 3, P.ALERT_ORANGE)
    return _outline_icon(c)


def ico_upgrade() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Upward double chevron arrow (emerald + bright highlight)
    for dy in range(4):
        c.hline(8 - dy, 3 + dy, dy * 2 + 1, P.GREEN_MID)
    c.set(8, 3, P.GREEN_LIGHT)
    c.set(7, 4, P.GREEN_LIGHT)
    # Shaft + lower chevron
    c.fill_rect(6, 7, 5, 6, P.UI_GREEN_MID)
    c.vline(6, 7, 6, P.GREEN_MID)
    c.vline(10, 7, 6, P.GREEN_DARK)
    c.hline(7, 9, 3, P.GREEN_LIGHT)
    return _outline_icon(c)


def ico_pause() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_rect(3, 3, 4, 10, P.UI_LIGHT_BG)
    c.fill_rect(9, 3, 4, 10, P.UI_LIGHT_BG)
    c.hline(3, 3, 4, P.UI_PURE_WHITE)
    c.hline(9, 3, 4, P.UI_PURE_WHITE)
    c.hline(3, 12, 4, P.UI_LIGHT_SHADOW)
    c.hline(9, 12, 4, P.UI_LIGHT_SHADOW)
    return _outline_icon(c)


def ico_play() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    for row in range(10):
        y = 3 + row
        dist = abs(row - 4.5)
        w = max(1, int(9 - dist * 1.8))
        c.hline(4, y, w, P.GREEN_MID)
    c.vline(4, 3, 10, P.GREEN_LIGHT)
    c.hline(4, 12, 2, P.GREEN_DARK)
    return _outline_icon(c)


ICON_BUILDERS = {
    # Resources
    "ico_gold": ico_gold,
    "ico_material": ico_material,
    "ico_energy": ico_energy,
    "ico_worker": ico_worker,
    "ico_research": ico_research,
    "ico_component": ico_component,
    "ico_data": ico_data,
    # Time & Status
    "ico_sun": ico_sun,
    "ico_sunset": ico_sunset,
    "ico_moon": ico_moon,
    "ico_ap": ico_ap,
    "ico_clock": ico_clock,
    "ico_warning": ico_warning,
    "ico_check": ico_check,
    "ico_checkbox_empty": ico_checkbox_empty,
    # Main Menu & Controls
    "ico_map": ico_map,
    "ico_tech": ico_tech,
    "ico_market": ico_market,
    "ico_trophy": ico_trophy,
    "ico_build": ico_build,
    "ico_shield": ico_shield,
    "ico_cafe": ico_cafe,
    "ico_projector": ico_projector,
    "ico_settings": ico_settings,
    "ico_close": ico_close,
    "ico_upgrade": ico_upgrade,
    "ico_pause": ico_pause,
    "ico_play": ico_play,
}


def generate_all_ui(out_dir: Path) -> list[dict]:
    frames_dir = out_dir / "frames"
    buttons_dir = out_dir / "buttons"
    icons_dir = out_dir / "icons"
    frames_dir.mkdir(parents=True, exist_ok=True)
    buttons_dir.mkdir(parents=True, exist_ok=True)
    icons_dir.mkdir(parents=True, exist_ok=True)

    entries: list[dict] = []

    frame_builders = {
        "panel_dark": (make_panel_dark, 24, 24),
        "panel_light": (make_panel_light, 24, 24),
        "slot_inset": (make_slot_inset, 24, 24),
        "slot_selected": (make_slot_selected, 24, 24),
        "alert_banner": (make_alert_banner, 24, 24),
        "tooltip_dark": (make_tooltip_dark, 16, 16),
        "tab_active": (make_tab_active, 24, 24),
        "tab_idle": (make_tab_idle, 24, 24),
    }

    for name, (fn, w, h) in frame_builders.items():
        canvas = fn()
        canvas.save(frames_dir / f"{name}.png")
        entries.append(
            {
                "path": f"ui/frames/{name}.png",
                "frames": 1,
                "frameWidth": w,
                "frameHeight": h,
                "durationMs": 0,
            }
        )

    for prefix, (hi, mid, dark, glint) in BUTTON_SPECS.items():
        for state in ("normal", "hover", "pressed"):
            canvas = make_button(hi, mid, dark, glint, state)
            canvas.save(buttons_dir / f"{prefix}_{state}.png")
            entries.append(
                {
                    "path": f"ui/buttons/{prefix}_{state}.png",
                    "frames": 1,
                    "frameWidth": 24,
                    "frameHeight": 24,
                    "durationMs": 0,
                }
            )

    for name, fn in ICON_BUILDERS.items():
        canvas = fn()
        canvas.save(icons_dir / f"{name}.png")
        entries.append(
            {
                "path": f"ui/icons/{name}.png",
                "frames": 1,
                "frameWidth": 16,
                "frameHeight": 16,
                "durationMs": 0,
            }
        )

    return entries
