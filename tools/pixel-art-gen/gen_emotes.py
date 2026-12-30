"""16x16 NPC Emote speech balloon sprites (6 PNGs, white bubble with #0F2942 outline)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas


def _bubble_base() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    # Crisp pixel speech balloon
    c.fill_rect(2, 1, 12, 11, P.WHITE_BRIGHT)
    c.fill_rect(1, 2, 14, 9, P.WHITE_BRIGHT)
    # Outline in Deep CoE Navy (#0F2942)
    c.hline(2, 1, 12, P.NAVY)
    c.hline(2, 11, 12, P.NAVY)
    c.vline(1, 2, 9, P.NAVY)
    c.vline(14, 2, 9, P.NAVY)
    # Speech pointer tail at bottom
    c.fill_rect(6, 12, 3, 2, P.WHITE_BRIGHT)
    c.set(5, 12, P.NAVY)
    c.set(6, 13, P.NAVY)
    c.set(7, 14, P.NAVY)
    c.set(8, 13, P.NAVY)
    c.set(9, 12, P.NAVY)
    return c


def _emote_coffee() -> PixelCanvas:
    c = _bubble_base()
    # Cup
    c.fill_rect(5, 5, 5, 5, P.EARTH_MID)
    c.fill_rect(6, 6, 3, 3, P.EARTH_LIGHT)
    c.vline(10, 6, 3, P.EARTH_DARK)
    # Steam
    c.set(6, 3, P.CYAN_MID)
    c.set(8, 3, P.CYAN_MID)
    return c


def _emote_food() -> PixelCanvas:
    c = _bubble_base()
    # Bowl + warm food
    c.fill_rect(4, 7, 8, 3, P.ALERT_ORANGE)
    c.fill_rect(5, 9, 6, 1, P.ALERT_RED)
    c.fill_rect(5, 5, 6, 2, P.ALERT_YELLOW)
    c.set(7, 3, P.WHITE_SHADOW)
    c.set(9, 3, P.WHITE_SHADOW)
    return c


def _emote_code() -> PixelCanvas:
    c = _bubble_base()
    # '< />' pixel code brackets
    c.set(5, 5, P.BLUE_MID)
    c.set(4, 6, P.BLUE_MID)
    c.set(5, 7, P.BLUE_MID)
    c.line(7, 8, 8, 4, P.CYAN_MID)
    c.set(10, 5, P.BLUE_MID)
    c.set(11, 6, P.BLUE_MID)
    c.set(10, 7, P.BLUE_MID)
    return c


def _emote_home() -> PixelCanvas:
    c = _bubble_base()
    # Mini roof + house
    c.line(4, 6, 7, 3, P.BLUE_MID)
    c.line(8, 3, 11, 6, P.BLUE_MID)
    c.hline(5, 5, 6, P.BLUE_LIGHT)
    c.fill_rect(5, 6, 6, 4, P.EARTH_LIGHT)
    c.fill_rect(7, 7, 2, 3, P.EARTH_SHADOW)
    return c


def _emote_sleep() -> PixelCanvas:
    c = _bubble_base()
    # Pixel 'Z z'
    c.hline(4, 4, 4, P.BLUE_DARK)
    c.line(7, 4, 4, 8, P.BLUE_MID)
    c.hline(4, 8, 4, P.BLUE_DARK)
    c.hline(9, 6, 3, P.CYAN_DARK)
    c.set(10, 7, P.CYAN_MID)
    c.hline(9, 8, 3, P.CYAN_DARK)
    return c


def _emote_happy() -> PixelCanvas:
    c = _bubble_base()
    # Crisp pixel heart
    c.fill_rect(4, 4, 3, 3, P.ALERT_RED)
    c.fill_rect(9, 4, 3, 3, P.ALERT_RED)
    c.fill_rect(5, 6, 6, 2, P.ALERT_RED)
    c.fill_rect(6, 8, 4, 1, P.ALERT_RED)
    c.fill_rect(7, 9, 2, 1, P.ALERT_RED)
    c.set(5, 5, P.WHITE_BRIGHT)
    return c


EMOTE_DRAWERS = {
    "emote_coffee": _emote_coffee,
    "emote_food": _emote_food,
    "emote_code": _emote_code,
    "emote_home": _emote_home,
    "emote_sleep": _emote_sleep,
    "emote_happy": _emote_happy,
}


def generate_all_emotes(out_dir: Path) -> list[dict]:
    entries: list[dict] = []
    for name, drawer in EMOTE_DRAWERS.items():
        filename = f"{name}.png"
        drawer().save(out_dir / filename)
        entries.append(
            {
                "path": f"emotes/{filename}",
                "frames": 1,
                "frameWidth": 16,
                "frameHeight": 16,
                "durationMs": 0,
            }
        )
    return entries
