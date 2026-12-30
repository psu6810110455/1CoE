---
name: tech-empire-pixel-art
description: Generate, QA-verify, and integrate crisp 64x64 (1x1) and 128x64 (2x1) 2D Top-Down pixel art assets for 1CoE Tech Empire (buildings, terrains with road auto-tiling, animated NPC sprite strips, and disaster overlays) matching the White-Blue CoE UI theme and TechEmpireV1 contract.
---

# 1CoE: Tech Empire — 64×64 2D Pixel Art Production Skill

Use this skill whenever creating, refining, auditing, or wiring 2D Pixel Art assets for `apps/web/src/features/tech-empire/`.

## 1. Visual & Technical North Star

- **Projection:** Classic 2D **3/4 Top-Down** (orthographic grid-aligned `(x, y)` like *Game Dev Story* / *Stardew Valley* / *Advance Wars* — **NEVER isometric 45°**).
- **Tile Density:** Base `1×1 tile = 64×64 px`, `2×1 tile = 128×64 px`, `NPC frame = 32×32 px` (strictly 1:1 pixel density with buildings — **NO mix-pixel**).
- **Lighting:** Single consistent directional light from **Top-Left**. Roofs and top-left bevels catch crisp bright highlights; bottom-right facades carry cool hue-shifted shadows; ground contact shadows offset `+2px X, +3px Y`.
- **Rendering Rules (Hard Constraints):**
  - Strictly integer 1×1 pixel grid. **Zero anti-aliasing, zero blur, zero smooth CSS/canvas gradients.**
  - **Selective Colored Outlines:** Outer silhouettes use Deep CoE Navy (`#0F2942`) or dark hue-shifted tones; inner seams use mid-dark material tones. **NEVER wrap everything in pure `#000000`.**
  - **RGBA PNG** with crisp transparent background for Buildings, NPCs, and Disasters. Opaque seamless edges for Terrain tiles.
  - Readable at `CityGridCanvas` tile sizes: `72px` (`75%`), `96px` (`100%`), and `134px` (`140%`) using `image-rendering: pixelated`.

## 2. CoE Daylight Master Palette (32 Curated Colors)

Harmonized with the White-Blue CoE UI (`#F8FAFC` bg, `#1D4ED8` primary, `#0F2942` ink). Use **Hue Shifting** (shadows shift cooler toward indigo/navy; highlights shift warmer toward ivory/ice-white).

| Group | Darkest (Outline/Deep Shadow) | Shadow | Midtone (Base) | Highlight |
|---|---|---|---|---|
| **CoE Tech Blue** | `#0F2942` | `#1E3A8A` | `#1D4ED8` | `#60A5FA` |
| **Glass / Hologram** | `#0E7490` | `#06B6D4` | `#67E8F9` | `#ECFEFF` |
| **Architectural White** | `#64748B` | `#94A3B8` | `#E2E8F0` | `#F8FAFC` |
| **Industrial Steel** | `#1E293B` | `#334155` | `#64748B` | `#CBD5E1` |
| **Campus Foliage** | `#14532D` | `#15803D` | `#4ADE80` | `#BBF7D0` |
| **Southern Coast Sea** | `#0369A1` | `#0284C7` | `#38BDF8` | `#FEF3C7` *(sand/foam)* |
| **Earth / Silicon Mine** | `#451A03` | `#78350F` | `#B45309` | `#FDE68A` |
| **Energy / Hazard / Alert** | `#7F1D1D` | `#DC2626` | `#F97316` | `#FACC15` |

## 3. Anti-Ugly Architectural Rules (Mandatory Detail Standards)

NEVER generate flat single-color rectangles. Every building sprite MUST include all 4 architectural layers:
1. **Base Pad & Ground Contact Shadow** (bottom 6–10 px): Concrete/stone foundation curb, entry walkway, subtle shadow cast to bottom-right.
2. **Front Facade (22–28 px tall):** Recessed windows with 1px inner shadow + diagonal cyan/white pixel glass reflections, entrance canopy/doors, wall paneling, vents, or pillars.
3. **Beveled Roof Plane (18–24 px tall):** 1px bright bevel on Top & Left edges, dark bevel on Bottom & Right, plus rooftop hardware (solar arrays, HVAC fans, satellite dishes, skylights, chimneys, server chillers).
4. **Distinct Silhouette & Signature Prop:** Every building must be recognizable at `75%` zoom by silhouette alone. For `2×1` (`128×64`) buildings, design **asymmetric multi-wing complexes** (never a horizontally stretched 1×1 box).

## 4. Complete Asset Specification (`TechEmpireV1`)

Output directory: `apps/web/public/assets/tech-empire/`

### 4.1 Buildings — 30 Files (`buildings/{type}_{status}.png`)
- `office` (`64×64`, 1×1): Modern CoE white-glass tech HQ, blue vertical accent stripe, glass lobby awning, rooftop solar panel + small garden planter.
- `mine` (`64×64`, 1×1): Open-pit silicon/mineral quarry with terraced earth walls, wooden/steel hoist gantry, ore cart rails, sparkling blue-amber crystal/silicon ore pile.
- `research_lab` (`64×64`, 1×1): Futuristic rounded/stepped white dome & cleanroom wing, glowing cyan skylight, rooftop dish antenna, subtle CoE badge accent.
- `power_plant` (`128×64`, 2×1): Left wing clean turbine hall with blue-steel louvers; right wing twin cooling towers + glowing cyan-gold capacitor coils + high-voltage pylons.
- `factory` (`128×64`, 2×1): Sawtooth industrial skylight roof, dual loading docks with crate stacks, robotic yellow gantry arm, clean exhaust stacks with subtle pixel steam puffs.
- `data_center` (`128×64`, 2×1): Sleek white-navy fortress block, vertical server rack window slits with glowing `#67E8F9` / `#4ADE80` status LEDs, heavy rooftop cooling fan array, glass entrance bridge.

**5 Mandatory Visual States per Building:**
1. `active`: Full vibrant CoE daylight colors, lit windows/LEDs, crisp rooftop detail, subtle active indicators (e.g., glowing coils, steam puff, screen glow).
2. `construction`: Partially built steel frame (`#64748B`), wooden/yellow scaffolding poles (`#FACC15`), blue tarp / crane arm, concrete foundation exposed, orange safety cones.
3. `paused`: Desaturated/dimmed lighting (shift midtones darker by 1 step), turned-off dark navy windows (`#1E293B`), closed shutter doors, small subtle corner sleep/pause beacon (`#94A3B8`).
4. `damaged`: Visible dark jagged pixel cracks across roof/facade, broken dark window panes, tilted antenna/debris pile, orange-red sparks (`#F97316` / `#DC2626`), rising charcoal pixel smoke plumes.
5. `repair`: Base building with visible repair patches/welding plates, scaffolding on damaged wing, glowing cyan-yellow welding sparks (`#FACC15` / `#67E8F9`), orange safety barrier tape.

### 4.2 Terrain Tiles — `64×64 px` (`terrain/{name}.png`)
- `land_0.png`, `land_1.png`, `land_2.png`: Bright clean campus lawn & subtle paved walk flecks (low-contrast texture so buildings pop cleanly).
- `road_0.png` .. `road_15.png`: Complete **4-bit neighbor bitmask** (`N=1, E=2, S=4, W=8`) asphalt road (`#475569`) with crisp light-gray sidewalks (`#CBD5E1`), curb bevels, dashed white lane markings (`#F8FAFC`), and crosswalks at intersections.
- `industrial_0.png`, `industrial_1.png`: Light concrete panels (`#CBD5E1` / `#94A3B8`) with panel seams, subtle drainage grates, and corner yellow-black industrial markings.
- `coast_0.png`, `coast_1.png`, `coast_2.png`: Southern Thailand / CoE coastal vibe — sunlit turquoise shallow water (`#38BDF8` / `#0284C7`), animated white pixel wave ripples, warm sandy edge (`#FEF3C7`) / clean concrete boardwalk seawall.
- `hazard_0.png`, `hazard_1.png`: Warning zone concrete with crisp diagonal yellow-black hazard border framing and subtle red/amber warning markers.

### 4.3 NPC Employees — 20 Animated Sprite Strips (`npcs/{role}_{state}.png`)
- Format: **4-frame horizontal sprite sheet = `128×32 px`** (`32×32 px` per frame, crisp chibi-proportioned 3/4 top-down character, ~18–24 px tall with ground shadow oval).
- **5 Roles (Distinct Silhouette + Equipment):**
  1. `software_engineer`: CoE Cobalt hoodie (`#1D4ED8`), dark glasses, glowing cyan laptop/tablet.
  2. `hardware_researcher`: White lab coat (`#F8FAFC`), cyan visor/goggles (`#06B6D4`), green/gold circuit board prop.
  3. `grid_technician`: High-vis yellow vest (`#FACC15`), blue hard hat (`#1D4ED8`), wrench/meter tool.
  4. `systems_analyst`: Navy blazer (`#0F2942`), headset, glowing holographic clipboard.
  5. `factory_technician`: Safety orange coveralls (`#F97316`), white hard hat (`#F8FAFC`), mechanical tool.
- **4 States (4 Frames Each):**
  1. `working`: Focused posture, typing/tinkering arm motion + tiny floating pixel spark/code icon.
  2. `commuting`: Smooth 4-frame walk cycle (left step, neutral bob +1px, right step, neutral).
  3. `resting`: Relaxed standing idle with subtle breathing bob + coffee mug & tiny rising steam pixel.
  4. `evacuating`: Fast sprint lean, wide leg stride, raised arms + blinking red/yellow `!` alert icon above head.

### 4.4 Disaster Overlays — 3 Animated Sprite Strips (`disasters/{type}.png`)
- Format: **4-frame horizontal sprite sheet = `256×64 px`** (`64×64 px` per frame, transparent RGBA overlay).
- `tsunami.png`: Rolling turquoise-blue pixel wave crest (`#0284C7` / `#38BDF8`) with white foam spray (`#F8FAFC`) advancing across the tile.
- `volcano.png`: Glowing magma cracks at base (`#DC2626` / `#F97316`), falling incandescent embers (`#FACC15`), and dark drifting ash puffs (`#1E293B`).
- `alien.png`: Translucent-look dithered neon cyan-emerald tractor beam rings (`#06B6D4` / `#4ADE80` / `#ECFEFF`) pulsing downward with floating pixel sparkles.

## 5. Production Pipeline & Workflow Rules

1. **Deterministic Modular Python Engine (`tools/pixel-art-gen/`):**
   - Build reusable drawing primitives in `primitives.py` (beveled 3/4 roofs, glass-reflection windows, dither patterns, selective outline pass, state compositors for scaffolding/damage/repair, sprite-strip packer).
   - Every asset must be generated reproducibly via `python tools/pixel-art-gen/build_all.py`.
2. **Golden Sample Gate:** Verify visual quality on key sprites + `preview.html` at `75%`, `100%`, and `140%`.
3. **Automated QA (`qa_check.py`) — Must Pass 100%:**
   - Exact pixel dimensions (`64×64`, `128×64`, `128×32`, `256×64`).
   - Zero semi-transparent anti-aliased edge artifacts (alpha must be `0` or `255`).
   - Building sprites have at least `2px` margin on Top/Left/Right so silhouettes never clip.
   - Palette compliance check & `manifest.json` integrity check.
4. **Visual Inspection Workbench (`public/assets/tech-empire/preview.html`):**
   - Display every asset with `image-rendering: pixelated` at `72px` (`75%`), `96px` (`100%`), and `134px` (`140%`).
   - Include background switchers (`#F8FAFC` CoE White, `land_0` Grass Tile, `#0F2942` Dark) and live CSS `steps(4)` playback for NPCs & Disasters.

## 6. Frontend Integration Contract (`apps/web/src/features/tech-empire/`)

- **Do NOT add Phaser 3** (M2 renders via React + CSS/HTML with `image-rendering: pixelated`).
- Create `spriteManifest.ts` mapping `TechEmpireV1` keys (`building.type`, `building.status`, `tile.terrain`, `employee.role`, `employee.state`, `disaster.type`) to `/assets/tech-empire/...` URLs + a pure `getRoadBitmask(grid, x, y)` helper and deterministic `getTileVariant(x, y, count)` hash.
- Upgrade `PixelSprites.tsx` to render `<img className="pixelated" ... />` for buildings/terrains and CSS background-position `steps(4)` animated divs for NPCs & Disasters, keeping an `onError` graceful fallback to the legacy SVG.
- Update `CityGridCanvas.tsx` to render:
  1. Terrain layer (with road auto-tiling and deterministic grass/industrial/coast variation),
  2. Building layer properly spanning `1×1` or `2×1` footprint cells,
  3. Animated NPC layer anchored cleanly over their assigned/commuting tile,
  4. Animated Disaster overlay layer when active.
- Run `npm run typecheck` and `npm run build` inside `apps/web/` to confirm zero regressions.
