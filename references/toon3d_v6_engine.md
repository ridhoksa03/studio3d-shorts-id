# Toon-3D V6 Visual Engine, Sculpted Props & Anti-Bug Specs

Every new `@danielgomezz` episode imports **`./toon3d_v6_lib.mjs`** so the core cel-shader, 2-Bone IK rig, `RANGER 911` mascot, and Facebook Reels HUD stay 100% consistent — allowing maximum engineering effort on **gorgeous sculpted 3D hero props, environments, and cinematic camera framing!**

---

## 1. The V6 Sculpted Prop Standard (Fixing Primitive/Boxy Look Forever!)

**Banned:** Single flat `BoxGeometry` phones, stick-bar scissors, un-textured monotone blocks, or `addHullOutline()` on curved `TubeGeometry`.

**Required for EVERY Hero Prop:**
1. **`RoundedBoxGeometry`** (`./node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js`) for all chamfered bodies, chassis, cushions, helmets, doors, dashboard consoles, and screens.
2. **Multi-Part Silhouettes (`>= 8–15` distinct sub-meshes per hero prop):**
   - *Example — Mountain Bike (Ep #103):* Front & rear toroidal knobby tires (`TorusGeometry` + radial rubber tread lugs!), metallic rims, hubs, brake discs, spoke lines, telescoping front suspension fork w/ stanchions + sliders, sloped tubular diamond frame (`TubeGeometry` / `CylinderGeometry` w/ concentric ink outlines!), crankset + chainring + pedals + chain, sculpted racing saddle + seatpost, riser handlebars + textured rubber grips + **articulated brake levers** + **curved dangling snapped brake cable**!
   - *Example — US Car / SUV (Ep #104):* Layered `RoundedBoxGeometry` lower body + sloped cabin/greenhouse (`ExtrudeGeometry` side profile!), translucent tinted windows (`opacity: 0.42`, breakable tempered glass shard grid on side window!), openable hinged door, wheel wells + 4 treaded tires w/ alloy rims, glowing headlights + taillights, side mirrors, US license plate, interior seats + steering wheel + headrest with metal prongs!
3. **Concentric Tube Outlines:** NEVER call `addHullOutline()` on a curved `TubeGeometry` (scaling around origin offsets a floating black ghost tube!). Use **`addTubeWithOutline(parent, curve, segs, radius, mat, outlinePad = 0.007)`** from `toon3d_v6_lib.mjs`.
4. **Handle-Grip Origin for Hand-Held Props:** Place local `(0, 0, 0)` **right where the character's palm grips the handle** (lever, flashlight, rescue hammer, broom, bear spray, handlebar grip) and cancel parent arm pitch `-(p.torsoPitch + p.rShX + p.rElX)` in `applyPose()`!
5. **`LatheGeometry` Back-Half Cutaway Rule:** Three.js maps `x = r * sin(phi), z = r * cos(phi)`. For a back-half (`z <= 0`) open cutaway facing the `+Z` camera, **ALWAYS use `phiStart = Math.PI / 2, phiLength = Math.PI`**!
6. **Organic Flames & Capped Explosions:** Use `makeFlameGeo(rad, h)` from `toon3d_v6_lib.mjs`. For camera-facing multi-layer jet flames, flatten slightly in Z (`scale.z = 0.30..0.42`) and stagger orange → yellow → white cores forward in `+Z`. **Always cap explosion scale** and pull the camera back so the sky/lab backdrop remains crisp around the silhouette.

---

## 2. Mandatory Prop Close-Up Audit (`prop_audit.png`)
Every scene HTML MUST expose `window.renderPropAudit(index)` (or capture angles in `capture_preview.mjs`) showing each hero prop well-lit on a clean backdrop:
- View 0: Hero 3/4 establishing angle
- View 1: Side profile silhouette
- View 2: Close-up mechanism detail (e.g., snapped brake lever & frayed cable, window glass crack)
Inspect `prop_audit.png` with `read_file` **BEFORE** auditing full 16 episode shots. If a prop looks crude or boxy, sculpt more detail immediately!

---

## 3. The `>= 80%` Front / 3-Quarter Face Camera Rule
Viewers bond with **faces & emotions**, NOT the backs of characters' heads!
- At least **80% of all character shots** MUST frame the character's expressive eyes, eyebrows, sweat drops, and lip-synced mouth clearly (front `0°` or dynamic 3/4 `±25°..±55°`).
- **Two-shot distance in 9:16 (`FOV = 44°`):** Horizontal FOV is only `~24.5°`! For two characters spaced `0.92m` apart (`x = ±0.46`), place camera **`>= 3.75m` away** so both full heads & shoulders sit completely uncropped inside `x: 70..860`.
- **Top Helmet Clearance:** Keep `RANGER 911`'s helmet crest + `911` shield **strictly BELOW `y = 335`** (clear of top hook/step pill badges!).
- **Seated / Riding Pose Alignment:** When a character rides a bike, sits in a car, or paddles a raft, parent a dedicated `riderMount` (or match hip/hand/foot anchors mathematically to the saddle, handlebars, and pedals) so hands actually touch grips and shoes actually sit on pedals!

---

## 4. Exact `0.000000 mm` X+Z 2-Bone Analytic Foot-Plant IK
Already built into `createToonCharV6()` (`toon3d_v6_lib.mjs`):
- `LEG_L1 = 0.26`, `LEG_L2 = 0.255`, `SOLE_H = 0.082`.
- `pelvisPivot.position.set(0, p.pelvisY, 0)` (NEVER shift `pelvisPivot.x` during stride!). Sideways weight sway `p.pelvisX` flows into `torsoPivot.position.x` instead.
- Pass **strict real-world cumulative world displacement in meters** as `phase` to `samplePose('walk' | 'hurry_walk', t, distM)`. **NEVER** add `+ t * speed`!
- Lock `root.rotation.y = Math.atan2(dx, dz)` for the entire stride; pivot smoothly **only AFTER** horizontal motion finishes (`moveP === 1.0`).
- Verify `maxSlide === 0.000000 mm` & `maxYErr === 0.000000 mm` with `window.__DEBUG_IK__(t, who)`.

---

## 5. Lighting, Color & Stylized Material Polish
- **Renderer:** Native `1080×1920`, `antialias: true`, `PCFSoftShadowMap` (`1024×1024`), `ACESFilmicToneMapping`, `toneMappingExposure = 1.12`, `SRGBColorSpace`.
- **5-Band Soft-Cel Gradient:** `[102, 148, 194, 232, 255]` (`NearestFilter`, zero harsh flat banding!).
- **Warm Healthy Skin Guarantee:** Always keep `keyLight` warm daylight/amber (`0xfff2dc` outdoor sun, `0xfff0d4` indoor warm) — never tint characters pale blue/grey! Use a contrasting **cool sky/moon rim light** (`0x60a5fa` / `0x7dd3fc` / `0x818cf8`) behind subjects to carve razor-sharp comic silhouettes.
- **Depth & Atmosphere:** Use layered distant backgrounds (canyon mesas, pine silhouettes, volumetric speed lines during `40 mph` downhill, drifting dust/rain/spark particles, mild exponential fog) so every outdoor world feels vast & cinematic!


---

## Toon-3D V7 Ultra-Detail Upgrade (Post-Ep 01 Standards)
1. **Materials & Lighting:** Use `glossyMat` (`MeshPhysicalMaterial` clearcoat) for painted vehicle panels & rescue helmets, `metalMat` for brushed steel/chrome, `glassMat` for translucent reflective automotive glass, `waterMat` for animated specular lake/underwater surfaces, `softMat` for plush fabrics/terrain, and `createStudioLightRig(scene, { shadowSize: 2048 })` (4-point Key + Hemi + Rim + Warm Bounce Fill).
2. **Organic Rich Environments (ZERO Flat Striped Walls / Polka-Dot Grounds):** Always layer distant mountains/ridges, sculpted 3D puffy toon clouds, volumetric diagonal sunbeam shafts, organic textured terrain/shoreline props, animated caustics, and crisp 3D faceted particles (glass shards, water splash rings, glossy specular air bubbles — NEVER fuzzy pink glow spheres over hero props!).
3. **Pixar-Style Natural Expressions (`drawFace` V7):** Always pass `t` into `drawFace({ expr, mouth, mouthOpen, t, ... })` for phoneme-varied organic lip-sync. Features: warm sunlit peach subsurface cheek/nose glow, almond eyes w/ glossy colored irises + upper-eyelid shadow + dual catchlights, Duchenne lower-lid smile lift, sculpted tapered curved eyebrows w/ glabella worry creases & speech lift, `hold_breath` puffed cheeks, `smile_open`, `panic_wobble`.
4. **Diagonal 3/4 Walk Entry:** Ranger 911 MUST walk diagonally toward camera (`yaw = Math.atan2(dx, dz)` around `±0.5..0.7 rad`) so his face shows from frame 1 (NEVER `-Math.PI/2` back-of-head walk!).
5. **Zero-Occlusion CTA Card & Leader-Line Callouts:** ALWAYS call `drawSummaryCtaCard(..., { compactTop: true })` so smiling heroes appear 100% unobstructed below `y=790`! Use V7 `drawTargetCallout(..., { leader: true })` so labels connect directly to targets with no ambiguous floating pills. Never slice road signs at `x=0` or `x=1080`!
6. **Mandatory 5-Gate Bug-Hunter Audit (`scripts/audit_v7_bughunter.mjs`):** Inspect `prop_audit.png` (4 angles), `grid_a.png` + `grid_b.png` (16 shots), AND `scrub_audit.png` (`p=0.14, 0.50, 0.86` intra-shot scrub on every critical moving/walk/macro/CTA shot!), plus Gate D IK `< 0.05 mm` and Gate E `0` console/page errors!
