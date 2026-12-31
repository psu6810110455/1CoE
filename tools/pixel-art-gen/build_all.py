"""Build all 1CoE: Tech Empire 64x64 pixel art assets, manifest.json, preview.html, and run QA."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from gen_amenities import generate_all_amenities
from gen_buildings import generate_all_buildings
from gen_defenses import generate_all_defenses
from gen_disasters import generate_all_disasters
from gen_emotes import generate_all_emotes
from gen_npcs import generate_all_npcs
from gen_props import generate_all_props
from gen_terrain import generate_all_terrain
from gen_ui import generate_all_ui
from gen_vehicles import generate_all_vehicles
from qa_check import run_qa


def _card_html(rel: str, meta: dict) -> str:
    frames = meta["frames"]
    fw = meta["frameWidth"]
    fh = meta["frameHeight"]
    dur = meta["durationMs"]
    badge = f"{frames}f · {dur}ms" if frames > 1 else f"1f · {fw}×{fh}"
    anim_cls = f"strip-img anim-{frames}" if frames > 1 else "strip-img"
    style = f"width:{frames * 100}%; animation-duration:{dur}ms;" if frames > 1 else "width:100%;"
    return (
        f'<div class="card">'
        f'<div class="viewport" data-fw="{fw}" data-fh="{fh}" data-frames="{frames}">'
        f'<img class="{anim_cls}" src="{rel}" style="{style}" />'
        f'</div>'
        f'<div class="lbl">{rel} <span>({badge})</span></div>'
        f'</div>'
    )


def write_preview_html(out_root: Path, manifest: dict) -> None:
    total_assets = sum(
        len(manifest[k])
        for k in ("buildings", "amenities", "defenses", "terrain", "vehicles", "props", "emotes", "npcs", "disasters", "ui")
    )
    sections = [
        (f"Pixel Game UI — 9-Slice Frames, Buttons & 16×16 Icons ({len(manifest['ui'])})", "ui"),
        (f"Meadow Grass, Roads, Walkways, Coast & Edge Caps ({len(manifest['terrain'])})", "terrain"),
        (f"Disaster Defenses — Seawall, Ash Dome & EMP Jammer ({len(manifest['defenses'])})", "defenses"),
        (f"Wind-Swaying Nature, Wildlife & Night Lighting Props ({len(manifest['props'])})", "props"),
        (f"NPC Actions — Work, Dining, Carrying, Sitting & Riders ({len(manifest['npcs'])})", "npcs"),
        (f"Buildings — 6 Types × 5 States ({len(manifest['buildings'])})", "buildings"),
        (f"Amenities — Shops & Lounge ({len(manifest['amenities'])})", "amenities"),
        (f"Vehicles — 4 Directions ({len(manifest['vehicles'])})", "vehicles"),
        (f"NPC Emote Balloons ({len(manifest['emotes'])})", "emotes"),
        (f"Disaster Overlays ({len(manifest['disasters'])})", "disasters"),
    ]

    sections_html = "\n".join(
        f'<h2>{title}</h2><div class="grid">'
        + "\n".join(_card_html(rel, m) for rel, m in manifest[key].items())
        + "</div>"
        for title, key in sections
    )

    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>1CoE Tech Empire · Pixel-Tech Asset Workbench ({total_assets} PNGs)</title>
  <style>
    :root {{ --bg: #5BA652; --page-bg: #F1F5F9; --ink: #0F2942; }}
    body.night-mode {{ --bg: #0B1730; --page-bg: #070E1F; --ink: #E2E8F0; }}
    body {{ font-family: system-ui, sans-serif; background: var(--page-bg); color: var(--ink); margin: 0; padding: 20px; transition: background 0.2s; }}
    .bar {{ position: sticky; top: 8px; z-index: 20; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 16px; background: #0F2942; color: #fff; padding: 12px; border: 2px solid #06B6D4; box-shadow: 3px 3px 0 #06B6D4; }}
    button {{ padding: 6px 10px; border: 2px solid #0F2942; background: #EFF6FF; color: #0F2942; font-weight: 800; cursor: pointer; }}
    button.active {{ background: #06B6D4; color: #0F2942; }}
    .grid {{ display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }}
    .card {{ background: var(--bg); border: 2px solid #0F2942; box-shadow: 2px 2px 0 #0F2942; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 6px; }}
    .viewport {{ overflow: hidden; position: relative; }}
    .strip-img {{ display: block; height: 100%; max-width: none; image-rendering: pixelated; }}
    .strip-img.anim-4 {{ animation: stripSlide 1s steps(4, end) infinite; }}
    .strip-img.anim-2 {{ animation: stripSlide 0.4s steps(2, end) infinite; }}
    body.paused .strip-img {{ animation: none !important; }}
    @keyframes stripSlide {{ from {{ transform: translateX(0%); }} to {{ transform: translateX(-100%); }} }}
    .lbl {{ font-family: monospace; font-size: 11px; color: #0F2942; background: rgba(255,255,255,0.92); padding: 2px 6px; border: 1px solid #0F2942; }}
    .lbl span {{ color: #1D4ED8; font-weight: 800; }}
  </style>
</head>
<body>
  <div class="bar">
    <strong>1CoE Pixel-Tech Workbench ({total_assets} PNGs)</strong>
    <button onclick="setZoom(1.125)">75% (72px)</button>
    <button onclick="setZoom(1.5)">100% (96px)</button>
    <button onclick="setZoom(2.09375)">140% (134px)</button>
    <button onclick="setBg('url(terrain/land_0.png)', false)">BG: Meadow Grass</button>
    <button onclick="setBg('#F8FAFC', false)">BG: Day White</button>
    <button onclick="setBg('#0B1730', true)">BG: Night Mode</button>
    <button id="playBtn" class="active" onclick="togglePlay()">Pause</button>
    <button onclick="stepFrame(-1)">&lt; Frame</button>
    <button onclick="stepFrame(1)">Frame &gt;</button>
    <span id="frameLbl" style="font-family:monospace;font-size:12px;font-weight:700;color:#67E8F9;">Playing</span>
  </div>
  {sections_html}
  <script>
    let paused = false;
    let manualFrame = 0;
    function setZoom(s) {{
      document.querySelectorAll('.viewport').forEach((vp) => {{
        const fw = Number(vp.dataset.fw);
        const fh = Number(vp.dataset.fh);
        const mult = fw <= 16 ? s * 2.5 : (fw <= 32 ? s * 1.5 : s);
        vp.style.width = Math.round(fw * mult) + 'px';
        vp.style.height = Math.round(fh * mult) + 'px';
      }});
    }}
    function setBg(bg, isNight) {{
      document.body.classList.toggle('night-mode', Boolean(isNight));
      document.documentElement.style.setProperty('--bg', bg);
    }}
    function applyManualFrame() {{
      document.querySelectorAll('.viewport').forEach((vp) => {{
        const frames = Number(vp.dataset.frames);
        const img = vp.querySelector('img');
        if (frames > 1) {{
          img.style.transform = paused ? `translateX(-${{(manualFrame % frames) * (100 / frames)}}%)` : '';
        }}
      }});
      document.getElementById('frameLbl').textContent = paused ? `Paused (Frame ${{(manualFrame % 4) + 1}}/4)` : 'Playing';
    }}
    function togglePlay() {{
      paused = !paused;
      document.body.classList.toggle('paused', paused);
      document.getElementById('playBtn').textContent = paused ? 'Play' : 'Pause';
      applyManualFrame();
    }}
    function stepFrame(delta) {{
      if (!paused) togglePlay();
      manualFrame = (manualFrame + delta + 4) % 4;
      applyManualFrame();
    }}
    setZoom(1.5);
  </script>
</body>
</html>
"""
    (out_root / "preview.html").write_text(html, encoding="utf-8")


def _index_entries(entries: list[dict]) -> dict[str, dict]:
    indexed: dict[str, dict] = {}
    for e in entries:
        meta = {
            "frames": e["frames"],
            "frameWidth": e["frameWidth"],
            "frameHeight": e["frameHeight"],
            "durationMs": e["durationMs"],
        }
        if "opaque" in e:
            meta["opaque"] = e["opaque"]
        if e.get("translucent"):
            meta["translucent"] = True
        indexed[e["path"]] = meta
    return indexed


def main() -> int:
    repo_root = Path(__file__).resolve().parents[2]
    out_root = repo_root / "apps" / "web" / "public" / "assets" / "tech-empire"

    building_entries = generate_all_buildings(out_root / "buildings")
    amenity_entries = generate_all_amenities(out_root / "amenities")
    defense_entries = generate_all_defenses(out_root / "defenses")
    terrain_entries = generate_all_terrain(out_root / "terrain")
    vehicle_entries = generate_all_vehicles(out_root / "vehicles")
    prop_entries = generate_all_props(out_root / "props")
    emote_entries = generate_all_emotes(out_root / "emotes")
    npc_entries = generate_all_npcs(out_root / "npcs")
    disaster_files = generate_all_disasters(out_root / "disasters")
    ui_entries = generate_all_ui(out_root / "ui")

    manifest = {
        "schemaVersion": 5,
        "tileSize": 64,
        "buildings": _index_entries(building_entries),
        "amenities": _index_entries(amenity_entries),
        "defenses": _index_entries(defense_entries),
        "terrain": _index_entries(terrain_entries),
        "vehicles": _index_entries(vehicle_entries),
        "props": _index_entries(prop_entries),
        "emotes": _index_entries(emote_entries),
        "npcs": _index_entries(npc_entries),
        "ui": _index_entries(ui_entries),
        "disasters": {
            f"disasters/{name}": {
                "frames": 4,
                "frameWidth": 64,
                "frameHeight": 64,
                "durationMs": 720,
            }
            for name in disaster_files
        },
    }

    (out_root / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    write_preview_html(out_root, manifest)

    print(
        f"Generated {len(building_entries)} buildings, {len(amenity_entries)} amenities, "
        f"{len(defense_entries)} defenses, {len(terrain_entries)} terrain, "
        f"{len(vehicle_entries)} vehicles, {len(prop_entries)} props, "
        f"{len(emote_entries)} emotes, {len(npc_entries)} npcs, "
        f"{len(disaster_files)} disasters, {len(ui_entries)} UI assets."
    )
    ok = run_qa(out_root)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
