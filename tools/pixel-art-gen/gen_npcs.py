"""Animated 4-frame NPC sprite strip generator (40 animated strips + 20 rider overlays = 60 PNGs)."""

from __future__ import annotations

from pathlib import Path
import palette as P
from primitives import PixelCanvas, pack_strip

ROLES = {
    "software_engineer": {
        "outfit": P.BLUE_MID,
        "outfit_hi": P.BLUE_LIGHT,
        "outfit_sh": P.BLUE_DARK,
        "hat": None,
        "hair": P.NAVY,
        "glasses": P.STEEL_DARK,
        "prop": "laptop",
    },
    "hardware_researcher": {
        "outfit": P.WHITE_BRIGHT,
        "outfit_hi": P.ICE_WHITE,
        "outfit_sh": P.WHITE_SHADOW,
        "hat": None,
        "hair": P.EARTH_SHADOW,
        "glasses": P.CYAN_MID,
        "prop": "pcb",
    },
    "grid_technician": {
        "outfit": P.ALERT_YELLOW,
        "outfit_hi": P.SAND_FOAM,
        "outfit_sh": P.ALERT_ORANGE,
        "hat": P.BLUE_MID,
        "hair": P.NAVY,
        "glasses": None,
        "prop": "wrench",
    },
    "systems_analyst": {
        "outfit": P.NAVY,
        "outfit_hi": P.BLUE_DARK,
        "outfit_sh": P.STEEL_DARK,
        "hat": None,
        "hair": P.EARTH_DARK,
        "glasses": P.CYAN_LIGHT,
        "prop": "clipboard",
    },
    "factory_technician": {
        "outfit": P.ALERT_ORANGE,
        "outfit_hi": P.ALERT_YELLOW,
        "outfit_sh": P.EARTH_MID,
        "hat": P.WHITE_BRIGHT,
        "hair": P.STEEL_DARK,
        "glasses": None,
        "prop": "tool",
    },
}

STATES = (
    "working",
    "commuting",
    "resting",
    "evacuating",
    "eating",
    "drinking",
    "sitting",
    "carrying",
)

RIDER_DIRS = ("up", "down", "left", "right")


def _draw_head(c: PixelCanvas, spec: dict, ox: int, oy: int, facing: str = "down") -> None:
    c.fill_rect(11 + ox, 8 + oy, 10, 8, P.SAND_FOAM)
    c.hline(11 + ox, 15 + oy, 10, P.EARTH_LIGHT)

    if facing == "down":
        c.set(13 + ox, 12 + oy, P.NAVY)
        c.set(18 + ox, 12 + oy, P.NAVY)
    elif facing == "left":
        c.set(12 + ox, 12 + oy, P.NAVY)
    elif facing == "right":
        c.set(19 + ox, 12 + oy, P.NAVY)

    if spec["hat"] is not None:
        c.fill_rect(10 + ox, 6 + oy, 12, 4, spec["hat"])
        c.hline(11 + ox, 5 + oy, 10, spec["hat"])
        c.hline(10 + ox, 9 + oy, 12, P.WHITE_SHADOW)
    else:
        c.fill_rect(10 + ox, 7 + oy, 12, 3, spec["hair"])
        c.hline(11 + ox, 6 + oy, 10, spec["hair"])
        if facing == "up":
            c.fill_rect(11 + ox, 9 + oy, 10, 5, spec["hair"])

    if spec["glasses"] is not None and facing != "up":
        if facing == "down":
            c.hline(12 + ox, 11 + oy, 3, spec["glasses"])
            c.hline(17 + ox, 11 + oy, 3, spec["glasses"])
            c.set(15 + ox, 11 + oy, spec["glasses"])
        elif facing == "left":
            c.hline(11 + ox, 11 + oy, 3, spec["glasses"])
        elif facing == "right":
            c.hline(18 + ox, 11 + oy, 3, spec["glasses"])


def _draw_npc_frame(role_key: str, state: str, frame: int) -> PixelCanvas:
    spec = ROLES[role_key]
    c = PixelCanvas(32, 32)

    bob = 0
    left_leg_y = 24
    right_leg_y = 24
    left_arm_dy = 0
    right_arm_dy = 0
    lean_x = 0

    if state in ("commuting", "carrying"):
        if frame == 0:
            bob, left_leg_y, right_leg_y, left_arm_dy, right_arm_dy = 0, 23, 25, -1, 1
        elif frame == 1:
            bob, left_leg_y, right_leg_y, left_arm_dy, right_arm_dy = -1, 24, 24, 0, 0
        elif frame == 2:
            bob, left_leg_y, right_leg_y, left_arm_dy, right_arm_dy = 0, 25, 23, 1, -1
        else:
            bob, left_leg_y, right_leg_y, left_arm_dy, right_arm_dy = 0, 24, 24, 0, 1
    elif state == "working":
        if frame == 0:
            bob, left_arm_dy, right_arm_dy = 0, 0, 0
        elif frame == 1:
            bob, left_arm_dy, right_arm_dy = 0, 0, -1
        elif frame == 2:
            bob, left_arm_dy, right_arm_dy = 1, -1, 0
        else:
            bob, left_arm_dy, right_arm_dy = 0, -1, -1
    elif state == "resting":
        bob = 1 if frame in (2, 3) else 0
    elif state == "eating":
        bob = 1 if frame == 2 else 0
        right_arm_dy = -3 if frame in (1, 2) else 0
        left_arm_dy = -1 if frame == 3 else 0
    elif state == "drinking":
        bob = -1 if frame == 1 else (1 if frame == 3 else 0)
        right_arm_dy = -4 if frame in (1, 2) else 0
    elif state == "sitting":
        bob = 2 + (1 if frame in (2, 3) else 0)
        left_leg_y = 25
        right_leg_y = 25
        left_arm_dy = 1 if frame == 1 else 0
        right_arm_dy = -1 if frame == 3 else 0
    elif state == "evacuating":
        if frame == 0:
            lean_x, bob, left_leg_y, right_leg_y = 1, -1, 22, 25
        elif frame == 1:
            lean_x, bob, left_leg_y, right_leg_y = 0, -1, 23, 24
        elif frame == 2:
            lean_x, bob, left_leg_y, right_leg_y = 1, 0, 25, 22
        else:
            lean_x, bob, left_leg_y, right_leg_y = 0, 0, 24, 23

    # Ground shadow oval
    c.fill_ellipse(16, 28, 6, 2, P.NAVY)

    ox = lean_x
    oy = bob

    # Legs (tucked forward if sitting)
    if state == "sitting":
        c.fill_rect(11 + ox, 24, 4, 3, P.STEEL_DARK)
        c.fill_rect(17 + ox, 24, 4, 3, P.STEEL_DARK)
    else:
        c.fill_rect(12 + ox, left_leg_y, 3, 4, P.STEEL_DARK)
        c.fill_rect(17 + ox, right_leg_y, 3, 4, P.STEEL_DARK)

    # Torso / Outfit
    c.fill_rect(11 + ox, 16 + oy, 10, 8, spec["outfit"])
    c.vline(11 + ox, 16 + oy, 8, spec["outfit_hi"])
    c.vline(20 + ox, 16 + oy, 8, spec["outfit_sh"])
    c.hline(11 + ox, 23 + oy, 10, spec["outfit_sh"])

    # Arms
    if state == "evacuating":
        raise_dy = -1 if frame in (1, 3) else 0
        c.fill_rect(8 + ox, 12 + oy + raise_dy, 3, 6, spec["outfit"])
        c.fill_rect(21 + ox, 12 + oy - raise_dy, 3, 6, spec["outfit"])
    else:
        c.fill_rect(8 + ox, 17 + oy + left_arm_dy, 3, 5, spec["outfit"])
        c.fill_rect(21 + ox, 17 + oy + right_arm_dy, 3, 5, spec["outfit"])

    # Head
    _draw_head(c, spec, ox, oy, "down")

    # Role signature prop / State indicator
    if state == "working":
        prop_y = 18 + right_arm_dy
        if spec["prop"] == "laptop":
            c.fill_rect(22, prop_y, 6, 4, P.STEEL_SHADOW)
            c.fill_rect(23, prop_y + 1, 4, 2, P.ICE_WHITE if frame == 2 else P.CYAN_LIGHT)
        elif spec["prop"] == "pcb":
            c.fill_rect(22, prop_y, 5, 5, P.GREEN_SHADOW)
            c.set(24, prop_y + 2, P.ICE_WHITE if frame == 2 else P.ALERT_YELLOW)
        elif spec["prop"] == "clipboard":
            c.fill_rect(22, prop_y - 1, 5, 6, P.CYAN_MID)
            c.hline(23, prop_y + 1, 3, P.ICE_WHITE if frame % 2 == 0 else P.CYAN_LIGHT)
        else:
            c.fill_rect(22, prop_y, 5, 2, P.STEEL_LIGHT)
            c.set(26, prop_y - 1, P.ICE_WHITE if frame == 2 else P.STEEL_LIGHT)
        if frame == 1:
            c.set(24, 13, P.CYAN_LIGHT)
        elif frame == 2:
            c.set(24, 12, P.CYAN_LIGHT)
            c.set(26, 13, P.ALERT_YELLOW)
        elif frame == 3:
            c.set(25, 10, P.ICE_WHITE)
            c.set(24, 11, P.CYAN_LIGHT)
            c.set(26, 11, P.ALERT_YELLOW)
    elif state == "resting":
        c.fill_rect(22, 19 + oy, 4, 4, P.WHITE_BRIGHT)
        c.stroke_rect(22, 19 + oy, 4, 4, P.NAVY)
        c.set(23 + (frame % 2), 16 + oy, P.WHITE_MID)
        c.set(24 - (frame % 2), 14 + oy, P.ICE_WHITE)
    elif state == "eating":
        # Bowl of hot food + lifting spoon + steam
        c.fill_rect(22, 20 + oy, 6, 4, P.ALERT_ORANGE)
        c.hline(23, 19 + oy, 4, P.SAND_FOAM)
        spoon_y = 14 + oy if frame in (1, 2) else 18 + oy
        c.vline(24, spoon_y, 3, P.STEEL_LIGHT)
        c.set(24 + (frame % 2), 15 + oy - (frame // 2), P.ICE_WHITE)
    elif state == "drinking":
        # Iced Thai tea / coffee cup raised toward mouth
        cup_y = 14 + oy if frame in (1, 2) else 19 + oy
        c.fill_rect(22, cup_y, 4, 5, P.EARTH_MID)
        c.hline(22, cup_y, 4, P.WHITE_BRIGHT)
        c.vline(24, cup_y - 2, 2, P.CYAN_LIGHT)
        if frame == 2:
            c.set(20, 12 + oy, P.ICE_WHITE)
    elif state == "sitting":
        # Relaxed sitting posture with tiny chill sparkle
        if frame == 1:
            c.set(23, 11 + oy, P.CYAN_LIGHT)
        elif frame == 2:
            c.set(24, 10 + oy, P.ALERT_YELLOW)
        elif frame == 3:
            c.set(22, 12 + oy, P.ICE_WHITE)
    elif state == "carrying":
        # Holding Tech Mart shopping bag swinging gently with walk cycle
        bag_y = 20 + right_arm_dy
        c.fill_rect(22, bag_y, 6, 6, P.CYAN_MID)
        c.hline(23, bag_y - 1, 4, P.WHITE_BRIGHT)
        c.fill_rect(24, bag_y + 2, 2, 2, P.ALERT_YELLOW)
    elif state == "evacuating":
        alert_col = P.ALERT_RED if frame % 2 == 0 else P.ALERT_YELLOW
        alert_y = 1 if frame in (1, 3) else 2
        c.fill_rect(15 + ox, alert_y, 2, 3, alert_col)
        c.set(15 + ox, alert_y + 4, alert_col)
        if frame == 2:
            c.set(8, 26, P.WHITE_MID)
        elif frame == 3:
            c.set(7, 25, P.WHITE_BRIGHT)
            c.set(9, 26, P.WHITE_MID)

    c.add_selective_outline(P.NAVY, margin=1)
    return c


def _draw_rider_overlay(role_key: str, direction: str, frame: int) -> PixelCanvas:
    """2-frame animated upper-body + head rider overlay (32x32) synced to scooter_{dir}.png."""
    spec = ROLES[role_key]
    c = PixelCanvas(32, 32)
    oy = -3 + frame
    ox = -1 if direction == "left" else (1 if direction == "right" else 0)

    # Upper torso leaning slightly forward on handlebars
    c.fill_rect(12 + ox, 15 + oy, 8, 6, spec["outfit"])
    c.vline(12 + ox, 15 + oy, 6, spec["outfit_hi"])
    c.vline(19 + ox, 15 + oy, 6, spec["outfit_sh"])

    # Arms reaching to scooter handlebars
    if direction == "left":
        c.fill_rect(8 + ox, 16 + oy, 4, 3, spec["outfit"])
    elif direction == "right":
        c.fill_rect(20 + ox, 16 + oy, 4, 3, spec["outfit"])
    else:
        c.fill_rect(9 + ox, 16 + oy, 3, 4, spec["outfit"])
        c.fill_rect(20 + ox, 16 + oy, 3, 4, spec["outfit"])

    _draw_head(c, spec, ox, oy, direction)
    # Subtle breeze hair/collar pixel on frame 1
    if frame == 1:
        breeze_x = 21 + ox if direction == "left" else 10 + ox
        c.set(breeze_x, 9 + oy, spec["outfit_hi"])
    c.add_selective_outline(P.NAVY, margin=1)
    return c


def generate_all_npcs(out_dir: Path) -> list[dict]:
    entries: list[dict] = []
    for role_key in ROLES:
        for state in STATES:
            frames = [_draw_npc_frame(role_key, state, f) for f in range(4)]
            strip = pack_strip(frames)
            name = f"{role_key}_{state}.png"
            strip.save(out_dir / name)
            entries.append(
                {
                    "path": f"npcs/{name}",
                    "frames": 4,
                    "frameWidth": 32,
                    "frameHeight": 32,
                    "durationMs": 720,
                }
            )
        for direction in RIDER_DIRS:
            name = f"{role_key}_rider_{direction}.png"
            pack_strip([_draw_rider_overlay(role_key, direction, f) for f in range(2)]).save(
                out_dir / name
            )
            entries.append(
                {
                    "path": f"npcs/{name}",
                    "frames": 2,
                    "frameWidth": 32,
                    "frameHeight": 32,
                    "durationMs": 320,
                }
            )
    return entries
