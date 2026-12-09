# Photoreal-Grade CC0 3D Explainer Engine V11.0 (`real3d_v11_lib.mjs`)

Default production engine for **`@danielgomezz` Episode 07+** — upgrades beyond procedural Gaussian clay spheres & plain backgrounds using **100% `CC0 1.0 Universal` (Public Domain)** artist-sculpted human anatomy, photographic skin/eye/cloth PBR scans, and rich layered 3D environments.

## License & Meta Monetization Safety (`CC0 1.0 Universal`)
- **Human Head Mesh & FACS Morph Targets:** Official **MakeHuman / MPFB2** `hm08` assets (`base.obj`, `macrodetails`, `expression/units`, `eye_high.obj`, `brown_eye.png`, UV masks) — released under **CC0 1.0 Universal** (no attribution required, commercial monetization allowed).
- **Scanned PBR Textures & 2K Panoramic Skies:** Official **Poly Haven** (`polyhaven.org`) assets — **CC0 1.0 Universal**.
- **Reproducible Offline Setup:** Run once per PC (already installed locally under `engine\assets_cc0\`):
  ```powershell
  python scripts\fetch_cc0_assets_v11.py
  python -W ignore::DeprecationWarning scripts\compile_cc0_heads_v11.py
  ```

## Three Hard Visual Rules (V11.0+)
1. **Real Human Anatomy (Anti-Pixar / Anti-Clay / Anti-AI-Slop):** Use **`createRealHumanV11(assets, cfg)`** backed by compiled MakeHuman `.glb` heads (`alex`, `ranger`, `marcus` — `~8,520` tris each, `~1:6.6` adult `1.78 m` proportions), **`2048×2048`** 3D-projected skin Albedo + tangent-space Sobel Normal (`normalScale: 0.095` — real pores & follicles, NEVER over-cranked bark!) + T-zone Roughness + Laplacian curvature AO, cornea-free cropped photographic eyeballs (`eye_blue.jpg`, `eye_brown.jpg`, `eye_dark.jpg`), dense brushed eyebrow hairs, follicle-level 5-o'clock beard stubble, and **12 native GPU FACS morph targets** (`blinkL`, `blinkR`, `eyeWide`, `squint`, `browDown`, `browInnerUp`, `browUp`, `mouthOpen`, `smile`, `frown`, `mouthWide`, `mouthPucker`).
2. **Tactile Gritty Scanned PBR (Never Smooth Single-Hex Flat Plastic!):** Clothing, denim jeans, leather boots/gloves/belts, concrete, asphalt, rock, mud, and tree bark MUST use real **Poly Haven 1K `map` + `nor_gl` `normalMap` + `roughnessMap`** via `makeScannedPbrMatV11(assets, slug, opts)`, plus sculpted cloth wrinkles, metallic snap buttons, stitched badges, backpack straps, & subtle `3.6%` optical film grain (`drawCinemaGradeV11`).
3. **ZERO Plain Empty Backgrounds:** Every shot (including macro physics cutaways & beauty tests!) MUST sit inside a layered, textured 3D world using:
   - **`buildMountainStormEnvV11(scene, renderer, assets)`** — `approaching_storm` 2K photographic sky, `brown_mud_rocks_01` hiking trail (`y = 0.000` flat central IK walkway), jagged `aerial_rocks_01` alpine peaks, 22 weathered boulders, 24 multi-tier spruce pine trees (`bark_brown_02` + alpha needle sprays), split-rail wooden fence, scratched US National Park warning sign, branching 3D lightning bolt + flash hook `update(t, flash, rainAmt)`, 200 angled rain streaks, dry alpine grass.
   - **`buildHighwayEnvV11(scene, renderer, assets, { night })`** — `cloudy_cliffside_road` 2K sky (day) or starry midnight-navy twilight sky (night), cracked 4-lane `asphalt_02` Interstate, dirt shoulders, faded lane dashes, galvanized W-beam guardrails on timber posts, cobra-head highway lamp poles + night volumetric light cones, `SPEED LIMIT 70` sign, roadside pine lines.
   - **`buildCutawayLabEnvV11(scene, renderer, assets)`** — Scanned `brushed_concrete` floor & walls, steel structural I-beams, recessed ceiling LED softboxes, glowing waveform telemetry blueprint glass monitors, volumetric dust light shaft, floating ambient dust motes.

## Quick Usage
```js
import {
  createExplainerRendererV10, preloadRealAssetsV11, createRealHumanV11,
  buildMountainStormEnvV11, makeXrayMatV10, makeForceArrowV10,
  drawCinemaGradeV11, drawTopBadgeV10, drawCaptionV10, drawQuizV10,
  drawChecklistV10, drawTelemetryGaugeV10, drawSummaryCardV10, measureFootIK,
} from './real3d_v11_lib.mjs';

const renderer = createExplainerRendererV10(glCanvas, 1.02);
const assets = await preloadRealAssetsV11(renderer, { heads: ['alex', 'ranger', 'marcus'] });
const env = buildMountainStormEnvV11(scene, renderer, assets);
const alex = createRealHumanV11(assets, { profile: 'alex', outfit: 'casual_outdoor' });
const ranger = createRealHumanV11(assets, { profile: 'ranger', role: 'ranger911', outfit: 'ranger911_tactical' });
```

## Verified Benchmarks (Intel UHD D3D11, `1080×1920`)
- **Speed:** **`18.80 – 23.66 render fps`** with 3 full CC0 humans + mountain storm forest + rain + lightning simultaneously (`~5–6 min` for a 65s 60fps master!).
- **Dual Analytic IK:** Foot-Plant **`0.000000 mm`** (`2.7e-13 mm`, `SOLE_H = 0.082`) · Arm-Reach **`0.000000 mm`** (`2.3e-13 mm`).
- **Errors:** `0` console/page errors.
- **Note on `render_3d.mjs` / `audit_v7_bughunter.mjs`:** Local HTTP server MUST serve `.glb` (`model/gltf-binary`) and `.jpg` (`image/jpeg`) MIME types (verified — check before first Ep 07 render!).


## V11.1 Upgrade Changelog (Mouth, Viseme Lip-Sync, Organic Motion & Highway Scroll)
- **Dark Oral Cavity & Receding Tongue:** Replaced overly bright pink unoccluded tongue (`0xa6535b`) with deep-shadowed recessed tongue (`0x3b171c`, `envMapIntensity: 0.06`, drops dynamically as jaw opens), softly shadowed teeth (`0xc6beb2`, recessed `z`), and matte dark oral cavity interior backing (`0x120608`). Eliminates protruding pink-tongue & white-corner artifacts.
- **Text-Aware Phoneme Viseme Lip-Sync (`sampleLipVisemeV11`):** Reads exact per-word timestamps from `timeline_epXX.json` chunks + audio envelope (`lip_sync`) with a 3-tap 32ms Gaussian co-articulation filter: `B/M/P` bilabial closure, `F/V` lip tuck, `O/U/W/Q` pucker, `E/I/Y` wide smile, `A` open jaw. Natural jaw cap (`0.58`) + consonant closure gate (`mo < 0.045 -> 0`) so lips genuinely close between words/syllables (no forced wide-open `shock`/`panic` freeze!).
- **Smooth Spherical Deltoid Shoulder Caps (`makeArm`):** Rounded `SphereGeometry` cap at every shoulder pivot — zero flat cylinder sleeve edges on raised arms.
- **Organic Multi-Layered Human Motion (`samplePose` + `applyPose`):** Replaced rigid 11 Hz jitter with natural 2.1–3.8 Hz conversational head nods featuring `0.11s` neck-leads-head follow-through lag, asymmetric left/right arm phrasing (`+1.35 rad` offset), elbow-before-wrist secondary overlap, living breathing in all static poses, plus new **`seated_steer_fight`** & **`seated_grip_steady`** poses (Foot-Plant IK stays exact `0.000000 mm`).
- **Scrolling Highway `buildHighwayEnvV11(...).update(scrollDist)`:** Smoothly loops dashed lane lines, asphalt/shoulder PBR UVs, and roadside pine trees for authentic 70 MPH highway motion.
- **24 FPS Cinema Grain Cadence (`drawCinemaGradeV11`):** Authentic celluloid grain updated at 24fps (`grain: 0.022`) — slashes wasted H.264 noise bitrate by ~60%.
- **Standalone Title Rule:** STRICTLY ZERO `"EPISODE"` / `"EP."` text in video HUD, cover PNG, Reel title, captions, or pinned comment.


## V11.2 Upgrade Changelog (Organic Motion, Clavicle Rig, Curved Shoulders & Filmic Optical Bloom)
- **Sloping Anatomical Shoulders (`tPts`):** Resculpted upper torso trapezius-deltoid curve (`0.196 -> 0.176 -> 0.130`) + tucked shoulder pivot (`±0.188`) — eliminates stiff coat-hanger robot shoulder bars.
- **Dynamic Clavicle Elevation & Protraction (`applyPose`):** Shoulders automatically shrug UP (`+22 mm`) and roll FORWARD (`+16 mm`) whenever arms lift forward/sideways, plus breathing & speech micro-shrugs.
- **Alive 5-Finger Staggered Micro-Wave:** Per-finger index→pinky staggered curl modulation synced to breath & speech amplitude — zero frozen mannequin hands.
- **Warmer Living Skin Sheen (`headSkinMat` / `limbSkinMat`):** Boosted subsurface-like velvet peach sheen (`0.30`, `roughness 0.68`) for warm photographic skin response.
- **Real Filmic Optical Bloom + ARRI Split-Tone Grade (`drawCinemaGradeV11`):** Downsampled `180×320` Gaussian highlight halation bloom (`'screen'`), subtle warm-key / cool-shadow split-tone (`'soft-light'`), lifted matte film black floor (`rgba(11,15,24,0.14)` `'lighten'`), 24fps celluloid grain cadence, plus optional `cutFade` optical dip on scene cuts (`< 1.2 ms`/frame!).
- **Organic Cinema Gimbal & S-Curve Helpers:** Exported `cameraOrganicV11` (3-octave low-frequency breathing drift + subtle horizon roll), `easeShotCamV11` (silky acceleration/deceleration dolly curve), and `makeSoftSmokeTexV11` (feathered radial volumetric mist sprites — zero hard CG spheres!).
- **New Airline Cabin / Brace Poses:** `seated_relax`, `seated_panic_cabin`, `seated_brace_correct` (exact FAA crash-brace anatomy).
