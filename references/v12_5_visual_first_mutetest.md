# V12.5 Visual-First "Mute-Test" Blueprint (`80%+` Global APV Architecture)

Created after analyzing real viewer retention (`~40%` → targeting `80%+`) and creator feedback (*"video harus terasa seru & langsung paham walaupun penonton gak ngerti bahasa Inggris"*). Validated across **Ep 14, Ep 15, and Ep 16** — all **`100/100` Auto-QA** (`10/10 PASS`, `0 WARN`, `0 FAIL`), full **`~65s`**, **zero `"EPISODE"` text**.

---

## 1. Core Shift: Legacy V11.0 vs V12.5 Visual-First

| Dimension | Legacy V11.0 (Ep 07–12) | **V12.5 Visual-First "Mute-Test" (Ep 14+)** |
| :--- | :--- | :--- |
| **Mute Readability** | Relied heavily on English text / checklist cards | **100% physical cause-and-effect** readable with sound OFF |
| **HUD Density** | Large 3-step live checklist + summary card walls | Minimal! Top pill badge + **big slamming `❌`/`✅`/`?` stamps** + tiny 1–2 word icon pills |
| **Cut Speed** | 16–18 beats (~3.8s avg) | **20 high-action kinetic cuts (`~3.25s` avg)** |
| **Retention Hook** | Single danger intro | **Frame-1 physical spectacle + `0:06` open-loop mystery (`⏱ 0:51`)** paid off near ending |
| **Failure Showcase** | Abstract arrows / talking explanation | **3 brutal visual FAIL animations** (`❌` + camera shake + dramatic SFX) |
| **Physics Proof** | Static labels | **3D side-by-side split-screen motion test** (`❌ SQUISH` vs `✅ RIGID`, `❌ SINKS` vs `✅ FLOATS`) |
| **Branding** | `@danielgomezz` FB only | Dual-platform **`911 • 3-SEC TUTORIAL`** (YT Shorts `3 Second Tutorial` + FB Reels `Daniel Gomezz`) |
| **Episode Numbers** | Sometimes shown | **STRICTLY ZERO `"EPISODE"` / `"EP."` text** on video, cover, titles, captions, comments |
| **Audio True Peak** | Standard `-14.0 LUFS` (`TP=-1.5` risked `-0.5 dBTP` AAC overs) | **`alimiter=0.79` → 2-pass `TP=-2.2` → `alimiter=0.80`** (+ `scripts/fix_tp.py` 4s remux safety net) |

---

## 2. Clean V12.5 Canvas HUD Helpers (Zero Clutter!)

- **`drawBigStamp(ctx, kind, cx, cy, popK, size)`** (`'X'` red circle, `'OK'` emerald circle, `'?'` amber circle) — springs in with `easeOutBack(clamp01(popK))` directly beside the physical failure/success moment!
- **`drawMiniIconPill(ctx, icon, val, accent, x, y)`** — compact `176×66` rounded pill (`⚙ 90 RPM`, `⏱ 0:51`, `☎ 911`, `✕ 2,000 LB`, `🌊 +3.2 FT`, `↻ 360°`, `💧 FREE!`).
  - **Safe Unicode glyphs on Windows Canvas:** `✕`, `✓`, `☎`, `⚙`, `⏱`, `⚠`, `↻`, `🔴`, `💧`, `🌊`.
  - **Avoid:** `⬇`, `↑`, `⬆`, `→` (render ultra-thin/clipped inside small badges).
- **`drawActiveCaption(ctx, t, y = 1245)`** — speaker-colored active-word karaoke (`narrator`: `#facc15`, `ranger911`: `#38bdf8`, `hero`: `#fb923c`).
- **`drawFbProgressBar(ctx, t, TOTAL_DUR)`** — sleek thin bar at top of Golden Safe Zone.
- **Strictly inside `x: 70..860, y: 270..1360` (`SAFE_CX = 465`).**

---

## 3. Production Gotchas & Verified Fixes

1. **`buildCutawayLabEnvV11` throws `PBR set not loaded: asphalt_02`:**
   - **Fix:** Always include `'asphalt_02'` inside `preloadRealAssetsV11({ pbr: [...] })`.
2. **Narrow 9:16 Horizontal FOV (`fov=42` ≈ `24°` horizontal!):**
   - Wide 3D split comparisons (`±0.68m`) need `fov=45`, `camera.position.z = 5.95–6.75m`.
   - Two-character rescue shots (rope throw, rescue plank) MUST be framed along a **diagonal 3/4 Z-axis**, never perpendicular side-on.
3. **Milky Glass Balustrade Veil (learned in Ep 15):**
   - Keep camera `|x|` strictly inside translucent side glass walls (`|cam.x| < glass.x`) so close-ups stay razor-sharp.
4. **Muddy Alpha Color Blend on Buttons (learned in Ep 15 `11_slam_stop`):**
   - Translucent green X-ray palm over glowing red `STOP` button blended into muddy brown. Always use an **opaque articulated 3D mesh** (palm + 4 capsule fingers + thumb + wrist + cuff).
5. **Hero Props Hidden Behind Top Red Badge (learned in Ep 14 cover & Ep 16 `06_fail_yank_car`):**
   - Top badge occupies `y ≈ 270..405`. Keep hero faces, cover subjects, and elevated 3D comparison props clearly below `y = 430`!
6. **AAC True Peak Overs (`-0.50 dBTP` → `90/100` QA WARN):**
   - Pre-master WAV with `alimiter=limit=0.79:attack=0.5:release=35:level=disabled` → 2-pass `loudnorm=I=-14.0:TP=-2.2:LRA=11` → `alimiter=limit=0.80:attack=0.5:release=25:level=disabled`.
   - Emergency 4-second fix on already-rendered MP4 (zero re-render!):
     ```powershell
     python scripts\fix_tp.py "C:\...\episode_14" 14
     ```
7. **Google Drive Shared-Project Rate Limit (`403 RATE_LIMIT_EXCEEDED`, project `1071006060591`):**
   - Rolling-minute quota resets strictly at **`:54` (`window_start_time % 60 === 54`)** and typically fills by `:36–:40`.
   - Do **NOT** upload a `70+ MB` MP4 while `render_3d.mjs` pegs CPU/GPU at 100% (slows chunking past the window reset). Wait for idle CPU → launch right at **`:55–:15` UTC** (`~43–59s` total for a `70–75 MB` MP4!).
   - **Always save `<FOLDER_ID>`** and retry ONLY remaining files — NEVER create duplicate folders! Use `schedule` tool to wait — NEVER shell `sleep`.
8. **Zero-Credit Duration Tuning:**
   - Keep `clips_vibi/*.mp3` cached forever. If mastered audio lands outside `62–68s`, adjust `PACE_MULT` (`atempo`) and rerun `build_audio_epXX.py` (`0` vibi.pro credits spent!).

---

## 4. Dual-Platform Upload Schedule (Tier-1 US Audience)

*Post natively to BOTH **YouTube Shorts (`3 Second Tutorial`)** and **Facebook Reels (`Daniel Gomezz`)** as separate clean direct uploads (NO cross-platform watermarks! Do NOT share to non-English groups!).*

- **Morning US:** `08:00 – 09:30 AM EST` → **`20:00 – 21:30 WIB`**
- **Lunch US ★:** `12:00 – 01:30 PM EST` → **`00:00 – 01:30 WIB`** *(peak viral physics/science)*
- **Dinner US ★:** `06:00 – 08:00 PM EST` → **`06:00 – 08:00 WIB`** *(peak family saves & shares)*

---

## 5. Verified Private Google Drive Archive (`ridhoard009@gmail.com` — 15/15 `100/100` QA)

| Ep | Engine / Style | Topic | Specs | Private Folder ID |
| :--- | :--- | :--- | :--- | :--- |
| **01** | V6 | Classic US Survival #1 | `100/100` | `1SDeyHI_A3y8GwGKdo8o4RQGlpJJs4V-F` |
| **02** | V6 | Classic US Survival #2 | `100/100` | `1w88iIS37pdVKwcY3pdBrrzY13y3enHoX` |
| **03** | V6 | Classic US Survival #3 | `100/100` | `1eO2IMp6wpXsG8Saqxu-ycw_KTlTPgPbH` |
| **04** | V7.5 | Classic US Survival #4 | `100/100` | `1_p0ncA0h1NdiuNY95dbkoKsqwPqKsgv0` |
| **05** | V8 PBR | US Survival #5 | `100/100` | `1pUI2jStI-wdk-7o9nNJ99tT5LgmIwIy6` |
| **06** | V9 Pixar | US Survival #6 | `100/100` | `18H3mlEF7kI9E3IkspQboCqwdXj5JGJGR` |
| **07** | V11.0 CC0 | Photoreal CC0 #7 | `100/100` | `1E96_0QcO4skFq6XQ9uNZ0Eb8K6OsrUTD` |
| **08** | V11.1 CC0 | Photoreal CC0 #8 | `100/100` | `11vFjKB-lSiHkhgAczigFxkaF7-TjqxWk` |
| **09** | V11.2 CC0 | Photoreal CC0 #9 | `100/100` | `1JgQeI3a3epOfPkRbdE3x5_YeI2vl62Zd` |
| **10** | V11.2 Loop | Choking Alone: 3-Sec Chair Trick | `66.41s`, `75.79 MB`, `-14.04 LUFS`, `100/100` | `1d18mXo9Qk5qD6MOd_37ol44a9OnxEa11` |
| **11** | V11.2 Loop | Power Line on Your Car! | `66.37s`, `131.52 MB`, `-14.05 LUFS`, `100/100` | `1FpfDE1D05QcnHKmVq4fH1iSfliKdiFTj` |
| **12** | V11.2 Loop | Carbon Monoxide: Silent Warning | `66.13s`, `66.33 MB`, `-14.03 LUFS`, `100/100` | `1Ueh-ohQpCAJ__XEvNJZmRJywNTZzuMcl` |
| **13** | *(Skipped)* | *(Skipped per explicit `"gas eps 14"`)* | — | — |
| **14** | **V12.5 Mute-Test** | **Frozen Lake Fall-In: Never Pull Up!** | `65.03s`, `69.32 MB`, `-14.04 LUFS / -1.42 dBTP`, `100/100` | `1fABgWMymSEyW-iZYLj_OoOIp1rRZDpXT` |
| **15** | **V12.5 Mute-Test** | **Escalator Trap: Loose Shoelace!** | `65.12s`, `70.32 MB`, `-14.06 LUFS / -2.12 dBTP`, `100/100` | `1JzYY7LLOHbTd0ld5do26OJxr5DJ5nETt` |
| **16** | **V12.5 Mute-Test** | **Quicksand Trap: You Actually Float!** | `65.06s`, `75.08 MB`, `-14.06 LUFS / -2.13 dBTP`, `100/100` | `1XhbTAkBPMycWwS4TZlnO2Z0XMB7vZcsj` |

- **Skill Backups Folder (PRIVATE):** `1RU6Xh_NWX6buSXezOWJWfQ-9z_XY_Nek`
  - **V11.2 ZIP:** `1wfbjv3dLM3wKy6Gd5C21vlWTwIXEINau`
  - **V12.5 ZIP (`2026-12-09`):** `danielgomezz-fb-us-toon3d_V12.5_20261209.zip`
