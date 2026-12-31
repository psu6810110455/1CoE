"""Automated QA validator for 1CoE: Tech Empire 64x64 animated & static pixel art assets."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from PIL import Image
import palette as P


def check_asset(
    path: Path,
    frames: int,
    frame_w: int,
    frame_h: int,
    is_building: bool = False,
    require_opaque: bool = False,
    allow_translucent: bool = False,
) -> list[str]:
    errors: list[str] = []
    if not path.exists():
        return [f"MISSING: {path}"]

    expected_size = (frame_w * frames, frame_h)
    img = Image.open(path).convert("RGBA")
    if img.size != expected_size:
        errors.append(f"{path.name}: expected size {expected_size}, got {img.size}")
        return errors

    px = img.load()
    w, h = img.size
    semi_transparent = 0
    transparent_count = 0
    invalid_colors: set[P.RGBA] = set()

    for y in range(h):
        for x in range(w):
            c = px[x, y]
            if c[3] == 0:
                transparent_count += 1
            elif c[3] == 255:
                if c not in P.MASTER_PALETTE:
                    invalid_colors.add(c)
            else:
                if not allow_translucent:
                    semi_transparent += 1
                elif (c[0], c[1], c[2]) not in P.MASTER_RGB_SET:
                    invalid_colors.add(c)

    if semi_transparent > 0:
        errors.append(f"{path.name}: found {semi_transparent} semi-transparent AA pixels")
    if require_opaque and transparent_count > 0:
        errors.append(f"{path.name}: found {transparent_count} transparent pixels in opaque terrain tile")
    if invalid_colors:
        errors.append(
            f"{path.name}: found {len(invalid_colors)} out-of-palette colors (sample: {next(iter(invalid_colors))})"
        )

    frame_imgs = [img.crop((i * frame_w, 0, (i + 1) * frame_w, frame_h)) for i in range(frames)]
    if frames > 1:
        unique_bytes = {f.tobytes() for f in frame_imgs}
        if len(unique_bytes) < frames:
            errors.append(
                f"{path.name}: only {len(unique_bytes)}/{frames} unique animation frames"
            )

    if is_building:
        for idx, fimg in enumerate(frame_imgs):
            fpx = fimg.load()
            margin_failed = False
            for y in range(frame_h):
                for x in range(frame_w):
                    if fpx[x, y][3] > 0 and (y < 2 or x < 2 or x >= frame_w - 2):
                        errors.append(
                            f"{path.name}[f{idx}]: pixel at ({x},{y}) violates 2px top/left/right margin"
                        )
                        margin_failed = True
                        break
                if margin_failed:
                    break

        if frames > 1:
            base_rows = [
                tuple(fimg.load()[x, 54] for x in range(frame_w))
                for fimg in frame_imgs
            ]
            if len(set(base_rows)) > 1:
                errors.append(f"{path.name}: base foundation row y=54 shifted/jittered across frames")

    return errors


def run_qa(assets_root: Path) -> bool:
    manifest_path = assets_root / "manifest.json"
    if not manifest_path.exists():
        print(f"[QA FAIL] Missing manifest: {manifest_path}")
        return False

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    all_errors: list[str] = []
    checked = 0
    animated_count = 0

    section_rules = [
        ("buildings", True, False),
        ("amenities", True, False),
        ("defenses", True, False),
        ("terrain", False, True),
        ("npcs", False, False),
        ("disasters", False, False),
        ("vehicles", False, False),
        ("props", False, False),
        ("emotes", False, False),
        ("ui", False, False),
    ]

    for section, is_building, default_opaque in section_rules:
        for rel, meta in manifest.get(section, {}).items():
            require_opaque = meta.get("opaque", default_opaque)
            allow_translucent = bool(meta.get("translucent", False))
            all_errors.extend(
                check_asset(
                    assets_root / rel,
                    frames=meta["frames"],
                    frame_w=meta["frameWidth"],
                    frame_h=meta["frameHeight"],
                    is_building=is_building,
                    require_opaque=require_opaque,
                    allow_translucent=allow_translucent,
                )
            )
            checked += 1
            if meta["frames"] > 1:
                animated_count += 1

    if all_errors:
        print(f"[QA FAIL] {len(all_errors)} issues across {checked} assets:")
        for err in all_errors[:30]:
            print("  -", err)
        return False

    print(
        f"[QA PASS] All {checked} assets ({animated_count} animated sprite strips) passed "
        "dimensions, alpha/translucency, curated CoE+Meadow palette, margin, unique-frame, and base-stability checks."
    )
    return True


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2] / "apps" / "web" / "public" / "assets" / "tech-empire"
    ok = run_qa(root)
    sys.exit(0 if ok else 1)
