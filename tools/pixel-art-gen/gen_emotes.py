"""Animated 4-frame 16x16 NPC Emote speech balloon strips (6 PNGs, 64x16 each)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def _bubble_base() -> PixelCanvas:
    c = PixelCanvas(16, 16)
    c.fill_rect(2, 1, 12, 11, P.WHITE_BRIGHT)
    c.fill_rect(1, 2, 14, 9, P.WHITE_BRIGHT)
    c.hline(2, 1, 12, P.NAVY)
    c.hline(2, 11, 12, P.NAVY)
    c.vline(1, 2, 9, P.NAVY)
    c.vline(14, 2, 9, P.NAVY)
    c.fill_rect(6, 12, 3, 2, P.WHITE_BRIGHT)
    c.set(5, 12, P.NAVY)
    c.set(6, 13, P.NAVY)
    c.set(7, 14, P.NAVY)
    c.set(8, 13, P.NAVY)
    c.set(9, 12, P.NAVY)
    return c


def _emote_coffee(frame: int) -> PixelCanvas:
    c = _bubble_base()
    c.fill_rect(5, 5, 5, 5, P.EARTH_MID)
    c.fill_rect(6, 6, 3, 3, P.EARTH_LIGHT)
    c.vline(10, 6, 3, P.EARTH_DARK)
    # 4-frame rising steam + cup highlight
    steam = [
        [(6, 4), (8, 3)],
        [(7, 3), (9, 4)],
        [(6, 3), (8, 2)],
        [(7, 4), (9, 3)],
    ][frame]
    for sx, sy in steam:
        c.set(sx, sy, P.CYAN_MID if (frame % 2 == 0) else P.CYAN_LIGHT)
    if frame == 2:
        c.set(6, 6, P.WHITE_BRIGHT)
    return c


def _emote_food(frame: int) -> PixelCanvas:
    c = _bubble_base()
    dy = -1 if frame == 2 else 0
    c.fill_rect(4, 7 + dy, 8, 3, P.ALERT_ORANGE)
    c.fill_rect(5, 9 + dy, 6, 1, P.ALERT_RED)
    c.fill_rect(5, 5 + dy, 6, 2, P.ALERT_YELLOW)
    # 4-frame rising warm aroma steam
    steam_x = (6, 7, 8, 9)[frame]
    c.set(steam_x, 3, P.WHITE_SHADOW)
    c.set(14 - steam_x, 4, P.CYAN_LIGHT if frame in (1, 3) else P.WHITE_SHADOW)
    return c


def _emote_code(frame: int) -> PixelCanvas:
    c = _bubble_base()
    c.set(4, 5, P.BLUE_MID)
    c.set(3, 6, P.BLUE_MID)
    c.set(4, 7, P.BLUE_MID)
    c.line(6, 8, 7, 4, P.CYAN_MID if frame % 2 == 0 else P.BLUE_LIGHT)
    c.set(9, 5, P.BLUE_MID)
    c.set(10, 6, P.BLUE_MID)
    c.set(9, 7, P.BLUE_MID)
    # 4-frame blinking terminal cursor dot
    cursor_cols = (P.CYAN_MID, P.ALERT_YELLOW, P.GREEN_MID, P.BLUE_LIGHT)
    c.fill_rect(11, 6 + (frame % 2), 2, 2, cursor_cols[frame])
    return c


def _emote_home(frame: int) -> PixelCanvas:
    c = _bubble_base()
    dy = -1 if frame == 1 else 0
    c.line(4, 6 + dy, 7, 3 + dy, P.BLUE_MID)
    c.line(8, 3 + dy, 11, 6 + dy, P.BLUE_MID)
    c.hline(5, 5 + dy, 6, P.BLUE_LIGHT)
    c.fill_rect(5, 6, 6, 4, P.EARTH_LIGHT)
    c.fill_rect(7, 7, 2, 3, P.ALERT_YELLOW if frame in (2, 3) else P.EARTH_SHADOW)
    if frame == 3:
        c.set(11, 3, P.CYAN_LIGHT)
    return c


def _emote_sleep(frame: int) -> PixelCanvas:
    c = _bubble_base()
    # Floating Z's across 4 frames
    y1 = 5 - (frame % 2)
    c.hline(4, y1, 4, P.BLUE_DARK)
    c.line(7, y1, 4, y1 + 3, P.BLUE_MID)
    c.hline(4, y1 + 3, 4, P.BLUE_DARK)
    if frame >= 1:
        y2 = 6 - (frame // 2)
        c.hline(9, y2, 3, P.CYAN_DARK)
        c.set(10, y2 + 1, P.CYAN_MID)
        c.hline(9, y2 + 2, 3, P.CYAN_DARK)
    if frame == 3:
        c.set(12, 3, P.CYAN_LIGHT)
    return c


def _emote_happy(frame: int) -> PixelCanvas:
    c = _bubble_base()
    dy = -1 if frame in (1, 2) else 0
    col = P.ALERT_RED if frame != 2 else P.ALERT_ORANGE
    c.fill_rect(4, 4 + dy, 3, 3, col)
    c.fill_rect(9, 4 + dy, 3, 3, col)
    c.fill_rect(5, 6 + dy, 6, 2, col)
    c.fill_rect(6, 8 + dy, 4, 1, col)
    c.fill_rect(7, 9 + dy, 2, 1, col)
    c.set(5, 5 + dy, P.WHITE_BRIGHT)
    # Corner sparkles cycling
    if frame == 1:
        c.set(3, 3, P.ALERT_YELLOW)
    elif frame == 2:
        c.set(12, 3, P.ALERT_YELLOW)
        c.set(3, 9, P.CYAN_LIGHT)
    elif frame == 3:
        c.set(12, 9, P.ALERT_YELLOW)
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
        pack_strip([drawer(f) for f in range(4)]).save(out_dir / filename)
        entries.append(
            {
                "path": f"emotes/{filename}",
                "frames": 4,
                "frameWidth": 16,
                "frameHeight": 16,
                "durationMs": 960,
            }
        )
    return entries
