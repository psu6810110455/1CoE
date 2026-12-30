"""Campus & Coastal decorative Props generator (9 PNGs)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip


def _gen_streetlight(night: bool) -> PixelCanvas:
    c = PixelCanvas(32, 64)
    # Shadow & pole base
    c.fill_ellipse(17, 58, 6, 2, P.NAVY)
    c.fill_rect(13, 52, 6, 6, P.STEEL_SHADOW)
    c.fill_rect(15, 14, 2, 39, P.STEEL_MID)
    c.vline(15, 14, 39, P.STEEL_LIGHT)
    # Modern arm
    c.fill_rect(15, 12, 10, 3, P.STEEL_SHADOW)
    c.hline(15, 12, 10, P.WHITE_BRIGHT)
    # Lamp head
    c.fill_rect(21, 15, 6, 3, P.ALERT_YELLOW if night else P.WHITE_MID)
    if night:
        # Crisp dithered warm glow cone (binary alpha, no AA!)
        for y in range(18, 42):
            span = 2 + (y - 18) // 3
            for x in range(max(2, 24 - span), min(30, 24 + span)):
                if ((x + y) & 1) == 0 and ((x * 3 + y) % 3 != 0):
                    c.set(x, y, P.SAND_FOAM if y < 28 else P.ALERT_YELLOW)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_tree_round() -> PixelCanvas:
    c = PixelCanvas(32, 48)
    c.fill_ellipse(17, 42, 8, 3, P.NAVY)
    # Trunk
    c.fill_rect(14, 28, 4, 14, P.EARTH_SHADOW)
    c.vline(14, 28, 14, P.EARTH_MID)
    # Layered leafy canopy (top-left highlight)
    c.fill_ellipse(16, 20, 11, 11, P.GREEN_DARK)
    c.fill_ellipse(15, 18, 9, 9, P.GREEN_SHADOW)
    c.fill_ellipse(13, 15, 6, 6, P.GREEN_MID)
    c.fill_ellipse(12, 13, 3, 3, P.GREEN_LIGHT)
    c.add_selective_outline(P.GREEN_DARK, margin=1)
    return c


def _gen_tree_palm() -> PixelCanvas:
    c = PixelCanvas(32, 48)
    c.fill_ellipse(16, 43, 7, 2, P.NAVY)
    # Curved Southern palm trunk
    for i, y in enumerate(range(18, 42, 3)):
        tx = 15 + (1 if i < 4 else 0)
        c.fill_rect(tx, y, 4, 3, P.EARTH_MID if i % 2 == 0 else P.EARTH_SHADOW)
        c.set(tx, y, P.EARTH_LIGHT)
    # Palm fronds
    fronds = [
        (16, 16, 5, 12),
        (16, 16, 27, 12),
        (16, 16, 7, 22),
        (16, 16, 25, 22),
        (16, 15, 11, 7),
        (16, 15, 22, 7),
    ]
    for x0, y0, x1, y1 in fronds:
        c.line(x0, y0, x1, y1, P.GREEN_SHADOW)
        c.line(x0, y0 - 1, x1, y1 - 1, P.GREEN_MID)
        c.set((x0 + x1) // 2, (y0 + y1) // 2 - 1, P.GREEN_LIGHT)
    # Coconuts
    c.fill_rect(14, 17, 2, 2, P.EARTH_DARK)
    c.fill_rect(17, 17, 2, 2, P.EARTH_DARK)
    c.add_selective_outline(P.GREEN_DARK, margin=1)
    return c


def _gen_bench() -> PixelCanvas:
    c = PixelCanvas(32, 32)
    c.fill_ellipse(16, 24, 11, 3, P.NAVY)
    # Metal legs
    c.fill_rect(7, 18, 2, 6, P.STEEL_DARK)
    c.fill_rect(23, 18, 2, 6, P.STEEL_DARK)
    # Wooden slats
    c.fill_rect(5, 12, 22, 3, P.EARTH_MID)
    c.hline(5, 12, 22, P.EARTH_LIGHT)
    c.fill_rect(5, 16, 22, 4, P.EARTH_MID)
    c.hline(5, 16, 22, P.EARTH_LIGHT)
    c.hline(5, 19, 22, P.EARTH_DARK)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_vending_machine() -> PixelCanvas:
    c = PixelCanvas(32, 32)
    c.fill_ellipse(17, 27, 8, 2, P.NAVY)
    c.fill_rect(8, 5, 16, 22, P.BLUE_MID)
    c.fill_rect(8, 5, 13, 22, P.WHITE_BRIGHT)
    c.hline(8, 5, 16, P.ICE_WHITE)
    # Illuminated drink showcase
    c.fill_rect(10, 8, 9, 10, P.CYAN_MID)
    c.hline(11, 11, 7, P.WHITE_BRIGHT)
    c.hline(11, 15, 7, P.WHITE_BRIGHT)
    c.set(12, 9, P.ALERT_RED)
    c.set(14, 9, P.ALERT_YELLOW)
    c.set(16, 9, P.GREEN_MID)
    c.set(12, 13, P.BLUE_MID)
    c.set(15, 13, P.ALERT_ORANGE)
    # Keypad & pickup slot
    c.fill_rect(20, 11, 2, 5, P.CYAN_LIGHT)
    c.fill_rect(10, 20, 9, 4, P.STEEL_DARK)
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_bus_stop() -> PixelCanvas:
    c = PixelCanvas(64, 48)
    # Ground shadow & concrete curb
    c.fill_rect(8, 38, 48, 6, P.NAVY)
    c.fill_rect(6, 36, 48, 6, P.STEEL_LIGHT)
    c.hline(6, 36, 48, P.WHITE_BRIGHT)

    # Support pillars
    c.fill_rect(10, 16, 3, 22, P.STEEL_SHADOW)
    c.fill_rect(47, 16, 3, 22, P.STEEL_SHADOW)
    # Back glass panel
    c.glass_window(14, 18, 32, 15, lit=True)
    # Bench inside shelter
    c.fill_rect(16, 31, 24, 4, P.EARTH_MID)
    c.hline(16, 31, 24, P.EARTH_LIGHT)

    # Glass-blue futuristic shelter roof
    c.beveled_roof(6, 8, 48, 9, P.BLUE_MID, P.CYAN_LIGHT, P.BLUE_DARK)
    c.fill_rect(10, 11, 40, 3, P.CYAN_MID)
    c.hline(12, 11, 20, P.ICE_WHITE)

    # Bus stop pole sign on right
    c.fill_rect(54, 12, 2, 26, P.STEEL_SHADOW)
    c.fill_rect(51, 8, 8, 7, P.ALERT_YELLOW)
    c.fill_rect(53, 10, 4, 3, P.BLUE_MID)

    c.add_selective_outline(P.NAVY, margin=2)
    return c


def _gen_coastal_boat_frame(frame: int) -> PixelCanvas:
    c = PixelCanvas(64, 32)
    bob = frame
    # Water ripple foam around hull
    c.fill_ellipse(32, 24, 22, 4, P.ICE_WHITE if frame == 0 else P.CYAN_LIGHT)
    c.fill_ellipse(32, 24, 19, 3, P.SEA_MID)

    # Hull
    c.fill_rect(14, 16 + bob, 36, 7, P.WHITE_BRIGHT)
    c.fill_rect(12, 18 + bob, 40, 4, P.BLUE_MID)
    c.hline(14, 16 + bob, 36, P.ICE_WHITE)
    c.fill_rect(16, 21 + bob, 32, 2, P.ALERT_ORANGE)

    # Small cabin + mast
    c.fill_rect(22, 10 + bob, 16, 7, P.WHITE_MID)
    c.glass_window(25, 12 + bob, 10, 4, lit=True)
    c.vline(38, 4 + bob, 12, P.STEEL_SHADOW)
    c.fill_rect(39, 5 + bob, 6, 4, P.ALERT_YELLOW if frame == 0 else P.CYAN_LIGHT)

    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _gen_cloud_shadow() -> PixelCanvas:
    c = PixelCanvas(128, 64)
    # Crisp dithered cloud silhouette (50% checkerboard in NAVY so terrain shows through!)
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


def generate_all_props(out_dir: Path) -> list[dict]:
    items = [
        ("streetlight_day.png", _gen_streetlight(False), 1, 32, 64, 0),
        ("streetlight_night.png", _gen_streetlight(True), 1, 32, 64, 0),
        ("tree_campus_0.png", _gen_tree_round(), 1, 32, 48, 0),
        ("tree_campus_1.png", _gen_tree_palm(), 1, 32, 48, 0),
        ("bench.png", _gen_bench(), 1, 32, 32, 0),
        ("vending_machine.png", _gen_vending_machine(), 1, 32, 32, 0),
        ("bus_stop.png", _gen_bus_stop(), 1, 64, 48, 0),
        (
            "coastal_boat.png",
            pack_strip([_gen_coastal_boat_frame(0), _gen_coastal_boat_frame(1)]),
            2,
            64,
            32,
            1200,
        ),
        ("cloud_shadow.png", _gen_cloud_shadow(), 1, 128, 64, 0),
    ]
    entries: list[dict] = []
    for name, canvas, frames, fw, fh, dur in items:
        canvas.save(out_dir / name)
        entries.append(
            {
                "path": f"props/{name}",
                "frames": frames,
                "frameWidth": fw,
                "frameHeight": fh,
                "durationMs": dur,
            }
        )
    return entries
