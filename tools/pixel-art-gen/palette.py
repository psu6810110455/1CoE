"""CoE Daylight Master Palette + Rich Campus Meadow & Stone Extension for 1CoE: Tech Empire."""

from __future__ import annotations

RGBA = tuple[int, int, int, int]


def hex_to_rgba(hex_color: str, alpha: int = 255) -> RGBA:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


TRANSPARENT: RGBA = (0, 0, 0, 0)

# CoE Tech Blue
NAVY = hex_to_rgba("#0F2942")        # Darkest outline / deep shadow
BLUE_DARK = hex_to_rgba("#1E3A8A")   # Shadow
BLUE_MID = hex_to_rgba("#1D4ED8")    # Midtone (CoE Primary)
BLUE_LIGHT = hex_to_rgba("#60A5FA")  # Highlight

# Glass / Hologram
CYAN_DARK = hex_to_rgba("#0E7490")
CYAN_MID = hex_to_rgba("#06B6D4")
CYAN_LIGHT = hex_to_rgba("#67E8F9")
ICE_WHITE = hex_to_rgba("#ECFEFF")

# Architectural White
WHITE_DARK = hex_to_rgba("#64748B")
WHITE_SHADOW = hex_to_rgba("#94A3B8")
WHITE_MID = hex_to_rgba("#E2E8F0")
WHITE_BRIGHT = hex_to_rgba("#F8FAFC")

# Industrial Steel
STEEL_DARK = hex_to_rgba("#1E293B")
STEEL_SHADOW = hex_to_rgba("#334155")
STEEL_MID = hex_to_rgba("#64748B")
STEEL_LIGHT = hex_to_rgba("#CBD5E1")

# Campus Foliage (Legacy CoE accents)
GREEN_DARK = hex_to_rgba("#14532D")
GREEN_SHADOW = hex_to_rgba("#15803D")
GREEN_MID = hex_to_rgba("#4ADE80")
GREEN_LIGHT = hex_to_rgba("#BBF7D0")

# Rich Campus Meadow Green (High-contrast ground so White-Blue CoE buildings pop)
MEADOW_DEEP = hex_to_rgba("#3C7843")
MEADOW_SHADOW = hex_to_rgba("#498E48")
MEADOW_BASE_1 = hex_to_rgba("#5BA652")
MEADOW_BASE_2 = hex_to_rgba("#66B257")
MEADOW_HI = hex_to_rgba("#82C963")
MEADOW_TIP = hex_to_rgba("#A1DB73")

# Warm Earth / Campus Stone Walkways
STONE_SHADOW = hex_to_rgba("#9E8D72")
STONE_MID = hex_to_rgba("#B5A486")
STONE_LIGHT = hex_to_rgba("#C8B89A")

# Southern Coast Sea
SEA_DARK = hex_to_rgba("#0369A1")
SEA_SHADOW = hex_to_rgba("#0284C7")
SEA_MID = hex_to_rgba("#38BDF8")
SAND_FOAM = hex_to_rgba("#FEF3C7")

# Earth / Silicon Mine
EARTH_DARK = hex_to_rgba("#451A03")
EARTH_SHADOW = hex_to_rgba("#78350F")
EARTH_MID = hex_to_rgba("#B45309")
EARTH_LIGHT = hex_to_rgba("#FDE68A")

# Energy / Hazard / Alert
ALERT_DARK = hex_to_rgba("#7F1D1D")
ALERT_RED = hex_to_rgba("#DC2626")
ALERT_ORANGE = hex_to_rgba("#F97316")
ALERT_YELLOW = hex_to_rgba("#FACC15")

# CoE Slate & Sky Paper UI Palette
UI_INK = hex_to_rgba("#142233")          # Outer Pixel Ink (deep slate-navy, never #000000)
UI_DARK_BASE = hex_to_rgba("#1E324A")    # Dark HUD Frame base
UI_DARK_MID = hex_to_rgba("#2B4666")     # Dark HUD Frame midtone
UI_DARK_HI = hex_to_rgba("#4A709C")      # Dark HUD Frame top-left highlight
UI_LIGHT_BG = hex_to_rgba("#EBF0F5")     # Light Panel surface
UI_LIGHT_SLOT = hex_to_rgba("#D4DDE7")   # Inset slot surface
UI_PURE_WHITE = hex_to_rgba("#FFFFFF")   # 1px crisp top-left bevel highlight
UI_LIGHT_SHADOW = hex_to_rgba("#9EB0C4") # Light Panel bottom-right shadow
UI_GOLD_HI = hex_to_rgba("#FBBF24")      # Gold CTA top bevel
UI_GOLD_MID = hex_to_rgba("#F59E0B")     # Gold CTA midtone
UI_GOLD_DARK = hex_to_rgba("#B45309")    # Gold CTA bottom shadow
UI_BLUE_MID = hex_to_rgba("#2563EB")     # Blue CTA midtone
UI_GREEN_MID = hex_to_rgba("#16A34A")    # Green OK / Progress midtone

MASTER_PALETTE: set[RGBA] = {
    TRANSPARENT,
    NAVY, BLUE_DARK, BLUE_MID, BLUE_LIGHT,
    CYAN_DARK, CYAN_MID, CYAN_LIGHT, ICE_WHITE,
    WHITE_DARK, WHITE_SHADOW, WHITE_MID, WHITE_BRIGHT,
    STEEL_DARK, STEEL_SHADOW, STEEL_MID, STEEL_LIGHT,
    GREEN_DARK, GREEN_SHADOW, GREEN_MID, GREEN_LIGHT,
    MEADOW_DEEP, MEADOW_SHADOW, MEADOW_BASE_1, MEADOW_BASE_2, MEADOW_HI, MEADOW_TIP,
    STONE_SHADOW, STONE_MID, STONE_LIGHT,
    SEA_DARK, SEA_SHADOW, SEA_MID, SAND_FOAM,
    EARTH_DARK, EARTH_SHADOW, EARTH_MID, EARTH_LIGHT,
    ALERT_DARK, ALERT_RED, ALERT_ORANGE, ALERT_YELLOW,
    UI_INK, UI_DARK_BASE, UI_DARK_MID, UI_DARK_HI,
    UI_LIGHT_BG, UI_LIGHT_SLOT, UI_PURE_WHITE, UI_LIGHT_SHADOW,
    UI_GOLD_HI, UI_GOLD_MID, UI_GOLD_DARK, UI_BLUE_MID, UI_GREEN_MID,
}

MASTER_RGB_SET: set[tuple[int, int, int]] = {
    (c[0], c[1], c[2]) for c in MASTER_PALETTE if c[3] == 255
}

# Dimming / paused shift map (strictly within the curated palette)
PAUSED_REMAP: dict[RGBA, RGBA] = {
    WHITE_BRIGHT: WHITE_MID,
    WHITE_MID: STEEL_LIGHT,
    STEEL_LIGHT: WHITE_SHADOW,
    WHITE_SHADOW: STEEL_MID,
    BLUE_LIGHT: BLUE_MID,
    BLUE_MID: BLUE_DARK,
    CYAN_LIGHT: STEEL_DARK,
    ICE_WHITE: STEEL_SHADOW,
    CYAN_MID: STEEL_DARK,
    CYAN_DARK: STEEL_DARK,
    GREEN_LIGHT: GREEN_SHADOW,
    GREEN_MID: GREEN_DARK,
    MEADOW_TIP: MEADOW_BASE_1,
    MEADOW_HI: MEADOW_SHADOW,
    MEADOW_BASE_2: MEADOW_SHADOW,
    MEADOW_BASE_1: MEADOW_DEEP,
    ALERT_YELLOW: WHITE_SHADOW,
    ALERT_ORANGE: STEEL_MID,
    ALERT_RED: STEEL_SHADOW,
    EARTH_LIGHT: EARTH_MID,
    EARTH_MID: EARTH_SHADOW,
    SAND_FOAM: WHITE_MID,
}
