"""32x32 2-frame animated Vehicle sprites (64x32 strips, 3 types x 4 directions = 12 PNGs)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip

DIRECTIONS = ("up", "down", "left", "right")


def _draw_tech_car(direction: str, frame: int) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    bob = frame  # 0 or 1 subtle suspension vibration

    if direction in ("left", "right"):
        # Ground shadow
        c.fill_ellipse(16, 23, 11, 3, P.NAVY)
        # Body
        c.fill_rect(6, 13 + bob, 20, 8, P.WHITE_BRIGHT)
        c.hline(6, 13 + bob, 20, P.ICE_WHITE)
        c.fill_rect(6, 18 + bob, 20, 3, P.BLUE_MID)
        # Cabin roof & glass
        c.fill_rect(10, 9 + bob, 12, 5, P.CYAN_MID)
        c.hline(11, 10 + bob, 9, P.ICE_WHITE)
        # Wheels with 2-frame spin
        for wx in (9, 20):
            c.fill_rect(wx, 19, 4, 4, P.STEEL_DARK)
            c.set(wx + 1 + frame, 20, P.STEEL_LIGHT)
        # Headlights & taillights
        if direction == "right":
            c.fill_rect(25, 15 + bob, 2, 3, P.ALERT_YELLOW)
            c.fill_rect(5, 15 + bob, 2, 3, P.ALERT_RED)
        else:
            c.fill_rect(5, 15 + bob, 2, 3, P.ALERT_YELLOW)
            c.fill_rect(25, 15 + bob, 2, 3, P.ALERT_RED)
    else:
        c.fill_ellipse(16, 25, 7, 3, P.NAVY)
        c.fill_rect(9, 6 + bob, 14, 19, P.WHITE_BRIGHT)
        c.vline(9, 6 + bob, 19, P.ICE_WHITE)
        c.vline(22, 6 + bob, 19, P.WHITE_SHADOW)
        # Blue racing stripe
        c.fill_rect(14, 6 + bob, 4, 19, P.BLUE_MID)
        # Windshield
        c.fill_rect(11, 10 + bob, 10, 5, P.CYAN_MID)
        c.hline(12, 11 + bob, 7, P.ICE_WHITE)
        # Wheels
        c.fill_rect(7, 9 + (frame % 2), 2, 4, P.STEEL_DARK)
        c.fill_rect(23, 9 + (frame % 2), 2, 4, P.STEEL_DARK)
        c.fill_rect(7, 18 - (frame % 2), 2, 4, P.STEEL_DARK)
        c.fill_rect(23, 18 - (frame % 2), 2, 4, P.STEEL_DARK)
        # Headlights / taillights
        front_y = 5 + bob if direction == "up" else 24 + bob
        back_y = 24 + bob if direction == "up" else 5 + bob
        c.fill_rect(10, front_y, 3, 2, P.ALERT_YELLOW)
        c.fill_rect(19, front_y, 3, 2, P.ALERT_YELLOW)
        c.fill_rect(10, back_y, 3, 2, P.ALERT_RED)
        c.fill_rect(19, back_y, 3, 2, P.ALERT_RED)

    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _draw_campus_shuttle(direction: str, frame: int) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    bob = frame

    if direction in ("left", "right"):
        c.fill_ellipse(16, 24, 12, 3, P.NAVY)
        # Minibus tall body
        c.fill_rect(4, 9 + bob, 24, 13, P.WHITE_BRIGHT)
        c.hline(4, 9 + bob, 24, P.ICE_WHITE)
        # CoE Blue + Yellow stripe
        c.fill_rect(4, 17 + bob, 24, 2, P.BLUE_MID)
        c.fill_rect(4, 19 + bob, 24, 2, P.ALERT_YELLOW)
        # Passenger windows
        for wx in (6, 12, 18, 23):
            c.fill_rect(wx, 11 + bob, 4, 5, P.CYAN_MID)
            c.set(wx + 1, 12 + bob, P.ICE_WHITE)
        # Wheels
        for wx in (7, 21):
            c.fill_rect(wx, 20, 4, 4, P.STEEL_DARK)
            c.set(wx + 1 + frame, 21, P.STEEL_LIGHT)
        if direction == "right":
            c.fill_rect(27, 16 + bob, 2, 3, P.ALERT_YELLOW)
            c.fill_rect(3, 16 + bob, 2, 3, P.ALERT_RED)
        else:
            c.fill_rect(3, 16 + bob, 2, 3, P.ALERT_YELLOW)
            c.fill_rect(27, 16 + bob, 2, 3, P.ALERT_RED)
    else:
        c.fill_ellipse(16, 26, 8, 3, P.NAVY)
        c.fill_rect(8, 4 + bob, 16, 22, P.WHITE_BRIGHT)
        c.fill_rect(8, 12 + bob, 16, 3, P.BLUE_MID)
        c.fill_rect(8, 15 + bob, 16, 2, P.ALERT_YELLOW)
        # Windshield
        ws_y = 6 + bob if direction == "up" else 19 + bob
        c.fill_rect(10, ws_y, 12, 5, P.CYAN_MID)
        c.hline(11, ws_y + 1, 9, P.ICE_WHITE)
        # Wheels
        c.fill_rect(6, 7 + frame, 2, 5, P.STEEL_DARK)
        c.fill_rect(24, 7 + frame, 2, 5, P.STEEL_DARK)
        c.fill_rect(6, 18 - frame, 2, 5, P.STEEL_DARK)
        c.fill_rect(24, 18 - frame, 2, 5, P.STEEL_DARK)
        front_y = 3 + bob if direction == "up" else 25 + bob
        back_y = 25 + bob if direction == "up" else 3 + bob
        c.fill_rect(9, front_y, 3, 2, P.ALERT_YELLOW)
        c.fill_rect(20, front_y, 3, 2, P.ALERT_YELLOW)
        c.fill_rect(9, back_y, 3, 2, P.ALERT_RED)
        c.fill_rect(20, back_y, 3, 2, P.ALERT_RED)

    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _draw_scooter(direction: str, frame: int) -> PixelCanvas:
    c = PixelCanvas(32, 32)
    bob = frame

    if direction in ("left", "right"):
        c.fill_ellipse(16, 23, 8, 2, P.NAVY)
        # Deck & wheels
        c.fill_rect(9, 19, 3, 4, P.STEEL_DARK)
        c.fill_rect(20, 19, 3, 4, P.STEEL_DARK)
        c.set(10 + frame, 20, P.STEEL_LIGHT)
        c.set(21 - frame, 20, P.STEEL_LIGHT)
        c.fill_rect(10, 17 + bob, 12, 3, P.CYAN_MID)
        # Handlebar & seat
        stem_x = 20 if direction == "right" else 10
        seat_x = 11 if direction == "right" else 18
        c.fill_rect(stem_x, 10 + bob, 2, 8, P.WHITE_BRIGHT)
        c.fill_rect(seat_x, 14 + bob, 4, 3, P.BLUE_DARK)
        # Headlight & taillight
        head_x = 22 if direction == "right" else 8
        tail_x = 8 if direction == "right" else 22
        c.fill_rect(head_x, 12 + bob, 2, 2, P.ALERT_YELLOW)
        c.fill_rect(tail_x, 17 + bob, 2, 2, P.ALERT_RED)
    else:
        c.fill_ellipse(16, 24, 5, 2, P.NAVY)
        c.fill_rect(13, 9 + bob, 6, 13, P.CYAN_MID)
        c.fill_rect(11, 11 + bob, 10, 2, P.WHITE_BRIGHT)  # handlebars
        c.fill_rect(14, 15 + bob, 4, 5, P.BLUE_DARK)  # seat
        c.fill_rect(15, 7 + frame, 2, 3, P.STEEL_DARK)
        c.fill_rect(15, 21 - frame, 2, 3, P.STEEL_DARK)
        if direction == "up":
            c.fill_rect(15, 8 + bob, 2, 2, P.ALERT_YELLOW)
            c.fill_rect(15, 21 + bob, 2, 2, P.ALERT_RED)
        else:
            c.fill_rect(15, 21 + bob, 2, 2, P.ALERT_YELLOW)
            c.fill_rect(15, 8 + bob, 2, 2, P.ALERT_RED)

    c.add_selective_outline(P.NAVY, margin=1)
    return c


VEHICLE_DRAWERS = {
    "tech_car": _draw_tech_car,
    "campus_shuttle": _draw_campus_shuttle,
    "scooter": _draw_scooter,
}


def generate_all_vehicles(out_dir: Path) -> list[dict]:
    entries: list[dict] = []
    for vtype, drawer in VEHICLE_DRAWERS.items():
        for direction in DIRECTIONS:
            strip = pack_strip([drawer(direction, f) for f in range(2)])
            filename = f"{vtype}_{direction}.png"
            strip.save(out_dir / filename)
            entries.append(
                {
                    "path": f"vehicles/{filename}",
                    "frames": 2,
                    "frameWidth": 32,
                    "frameHeight": 32,
                    "durationMs": 320,
                }
            )
    return entries
