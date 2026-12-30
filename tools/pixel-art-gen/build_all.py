"""Build all 1CoE: Tech Empire 64x64 pixel art assets, manifest.json, preview.html, and run QA."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from gen_buildings import generate_all_buildings
from gen_disasters import generate_all_disasters
from gen_npcs import generate_all_npcs
from gen_terrain import generate_all_terrain
from qa_check import run_qa


def _card_html(rel: str, meta: dict) -> str:
    frames = meta["frames"]
    fw = meta["frameWidth"]
    fh = meta["frameHeight"]
    dur = meta["durationMs"]
    badge = f"{frames}f · {dur}ms" if frames > 1 else "1f static"
    anim_cls = "strip-img anim" if frames > 1 else "strip-img"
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
    buildings_html = "\n".join(_card_html(rel, m) for rel, m in manifest["buildings"].items())
    terrain_html = "\n".join(_card_html(rel, m) for rel, m in manifest["terrain"].items())
    npcs_html = "\n".join(_card_html(rel, m) for rel, m in manifest["npcs"].items())
    disasters_html = "\n".join(_card_html(rel, m) for rel, m in manifest["disasters"].items())

    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>1CoE Tech Empire · 64x64 Animated Pixel Art Workbench</title>
  <style>
    :root {{ --bg: #F8FAFC; }}
    body {{ font-family: system-ui, sans-serif; background: #F1F5F9; color: #0F2942; margin: 0; padding: 20px; }}
    .bar {{ position: sticky; top: 8px; z-index: 20; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 16px; background: rgba(255,255,255,0.96); padding: 12px; border-radius: 12px; border: 1px solid #CBD5E1; box-shadow: 0 2px 8px rgba(15,41,66,0.08); }}
    button {{ padding: 6px 12px; border-radius: 8px; border: 1px solid #93C5FD; background: #EFF6FF; color: #1D4ED8; font-weight: 700; cursor: pointer; }}
    button.active {{ background: #1D4ED8; color: #fff; border-color: #1D4ED8; }}
    .grid {{ display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }}
    .card {{ background: var(--bg); border: 1px solid #CBD5E1; border-radius: 10px; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 6px; }}
    .viewport {{ overflow: hidden; position: relative; }}
    .strip-img {{ display: block; height: 100%; max-width: none; image-rendering: pixelated; }}
    .strip-img.anim {{ animation: strip4 1s steps(4, end) infinite; }}
    body.paused .strip-img.anim {{ animation: none !important; }}
    @keyframes strip4 {{ from {{ transform: translateX(0%); }} to {{ transform: translateX(-100%); }} }}
    .lbl {{ font-family: monospace; font-size: 11px; color: #334155; background: rgba(255,255,255,0.9); padding: 2px 6px; border-radius: 4px; }}
    .lbl span {{ color: #1D4ED8; font-weight: 700; }}
  </style>
</head>
<body>
  <div class="bar">
    <strong>1CoE Pixel Art Workbench</strong>
    <button onclick="setZoom(1.125)">75% (72px)</button>
    <button onclick="setZoom(1.5)">100% (96px)</button>
    <button onclick="setZoom(2.09375)">140% (134px)</button>
    <button onclick="setBg('#F8FAFC')">BG: CoE White</button>
    <button onclick="setBg('url(terrain/land_0.png)')">BG: Land Tile</button>
    <button onclick="setBg('#0F2942')">BG: CoE Navy</button>
    <button id="playBtn" class="active" onclick="togglePlay()">⏸ Pause</button>
    <button onclick="stepFrame(-1)">◀ Frame</button>
    <button onclick="stepFrame(1)">Frame ▶</button>
    <span id="frameLbl" style="font-family:monospace;font-size:12px;font-weight:700;">Playing</span>
  </div>
  <h2>Buildings (30 · 24 Animated 4-Frame + 6 Static Paused)</h2><div class="grid">{buildings_html}</div>
  <h2>Terrain Tiles (26 · 5 Animated Coast/Hazard + 21 Static)</h2><div class="grid">{terrain_html}</div>
  <h2>NPC Sprite Strips (20 · 4-Frame)</h2><div class="grid">{npcs_html}</div>
  <h2>Disaster Overlays (3 · 4-Frame)</h2><div class="grid">{disasters_html}</div>
  <script>
    let paused = false;
    let manualFrame = 0;
    function setZoom(s) {{
      document.querySelectorAll('.viewport').forEach((vp) => {{
        const fw = Number(vp.dataset.fw);
        const fh = Number(vp.dataset.fh);
        const mult = fw === 32 ? s * 1.5 : s;
        vp.style.width = Math.round(fw * mult) + 'px';
        vp.style.height = Math.round(fh * mult) + 'px';
      }});
    }}
    function setBg(bg) {{ document.documentElement.style.setProperty('--bg', bg); }}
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
      document.getElementById('playBtn').textContent = paused ? '▶ Play' : '⏸ Pause';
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


def main() -> int:
    repo_root = Path(__file__).resolve().parents[2]
    out_root = repo_root / "apps" / "web" / "public" / "assets" / "tech-empire"

    building_entries = generate_all_buildings(out_root / "buildings")
    terrain_entries = generate_all_terrain(out_root / "terrain")
    npc_files = generate_all_npcs(out_root / "npcs")
    disaster_files = generate_all_disasters(out_root / "disasters")

    manifest = {
        "schemaVersion": 2,
        "tileSize": 64,
        "buildings": {
            e["path"]: {
                "frames": e["frames"],
                "frameWidth": e["frameWidth"],
                "frameHeight": e["frameHeight"],
                "durationMs": e["durationMs"],
            }
            for e in building_entries
        },
        "terrain": {
            e["path"]: {
                "frames": e["frames"],
                "frameWidth": e["frameWidth"],
                "frameHeight": e["frameHeight"],
                "durationMs": e["durationMs"],
            }
            for e in terrain_entries
        },
        "npcs": {
            f"npcs/{name}": {
                "frames": 4,
                "frameWidth": 32,
                "frameHeight": 32,
                "durationMs": 720,
            }
            for name in npc_files
        },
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
        f"Generated {len(building_entries)} buildings, {len(terrain_entries)} terrain, "
        f"{len(npc_files)} npcs, {len(disaster_files)} disasters."
    )
    ok = run_qa(out_root)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
