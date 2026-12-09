/**
 * Daniel Gomezz (@danielgomezz) — SEMI-REALISTIC 3D EXPLAINER ENGINE V10.0
 * Inspired by Zack D. Films / Blender Cycles / Unreal Engine 5 Survival Simulations.
 *
 * ANTI-PIXAR / ANTI-AI-SLOP DESIGN PRINCIPLES (Ep 01-06 untouched & backwards-compatible!):
 *  1. REAL ADULT HUMAN PROPORTIONS (~1.78 m tall, ~1:6.6 head-to-body ratio — NOT 1:4 bobblehead!).
 *  2. CHISELED ADULT HEAD SCULPT (`88 x 64` Gaussian + planar anatomy):
 *       - Natural adult eye size (R = 0.0175 m, realistic 1-eye spacing, NOT giant glossy anime eyes!)
 *       - Deep orbital sockets under strong brow ridge casting real directional shadow
 *       - Straight adult nose bridge, alar wings, subtle recessed nostrils & philtrum
 *       - Defined gonial jawline, squared-rounded adult chin, realistic cheek hollow (NO pink blush!)
 *       - Optional subtle 5-o'clock beard stubble shadow for mature characters (e.g. Ranger 911!)
 *       - Subtle dynamic forehead worry furrows on panic/urgent/wince
 *  3. AUTHENTIC MATTE PBR MICRO-TEXTURES (`512x512` procedural map + bump + roughness):
 *       - Skin pore bump + matte roughness (0.62-0.78, ZERO glossy vinyl/plastic AI sheen!)
 *       - Real woven fabric sets: 'twill' | 'denim' | 'ripstop' | 'knit' | 'neoprene' | 'leather'
 *       - Brushed longitudinal hair-strand fiber bump & matte sheen (0.74-0.88)
 *       - Linear brushed metal & gritty weathered asphalt/concrete/dirt sets
 *  4. FULL 5-FINGER ARTICULATED HANDS + 10 SEMANTIC HAND POSES (`relaxed`, `open`, `stop_palm`,
 *       `point`, `fist`, `grip`, `wave`, `thumbs_up`, `tense_splay`, `explain`)!
 *  5. 6 TAILORED ADULT WARDROBE PRESETS:
 *       - `casual_outdoor`, `driver_casual`, `beach_swimmer`
 *       - `ranger911_classic`, `ranger911_tactical`, `ranger911_beach`
 *  6. DUAL ANALYTIC IK:
 *       - EXACT `0.000000 mm` X+Z 2-Bone Foot-Plant IK (`measureFootIK` compatible, `SOLE_H = 0.082`)
 *       - 2-Bone Analytic Arm-Reach IK (`solveArmIK`) for grabbing props/steering/masks/hair!
 *       - Real-world 3D eye-contact gaze solver (`lookAtWorld`)!
 *  7. BLENDER CYCLES LIGHTING & CAMERA:
 *       - 5 presets: `studio_lab`, `overcast_storm` (w/ lightning flash hook!), `daylight_outdoor`,
 *         `night_highway`, `cabin_interior`
 *       - Natural 38-42 deg documentary FOV, handheld breathing micro-sway, damped camera trauma,
 *         subtle 2.4% optical film grain + restrained vignette (`drawCinemaGradeV10`, <0.4ms/frame!)
 *  8. SCIENTIFIC CUTAWAY HELPERS: Fresnel X-ray shader (`makeXrayMatV10`), 3D force vector arrows
 *       (`makeForceArrowV10`), seamless dark studio cyclorama (`makeStudioCycV10`).
 *  9. MODERN DOCUMENTARY BROADCAST HUD V10 (locked strictly inside FB Reels Golden Safe Zone
 *       `x: 70..860, y: 270..1360`, zero garish rainbow cartoon blocks!).
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export {
  THREE, RoundedBoxGeometry,
  W, H, SAFE_X1, SAFE_X2, SAFE_Y1, SAFE_Y2, SAFE_CX, FONT_FAM,
  clamp01, lerp, smoothstep, smootherstep, easeOutCubic, easeOutQuart, easeInOutCubic, easeOutBack, traumaShake,
  CONTACT_AO_TEX, measureFootIK,
  makeWaterRippleBumpTex, makeVolumetricCone,
  pbrClearcoatMat, pbrMetalMat, pbrRubberMat, pbrWaterMat, pbrGlassMat,
  drawFbProgressBar, drawTiltedBox, drawTopEpisodeBadge, drawNameBadge, drawKaraokeSubs,
  drawCountdownQuiz, drawLiveStepChecklist, drawSpeedGauge, drawTargetCallout,
  drawSummaryCtaCard, drawSpeedLines, drawVignette, getActiveShot, getSmoothLip, setCameraSmooth,
} from './pbr3d_v8_lib.mjs';

import {
  W, H, SAFE_X1, SAFE_X2, SAFE_Y1, SAFE_Y2, SAFE_CX, FONT_FAM,
  clamp01, lerp, smoothstep, smootherstep, easeOutCubic, easeOutBack,
  CONTACT_AO_TEX, pbrClearcoatMat, pbrMetalMat, pbrRubberMat, pbrWaterMat,
} from './pbr3d_v8_lib.mjs';

// =============================================================================
// 1. DETERMINISTIC PRNG & EASING UTILITIES
// =============================================================================
function makeRng(seed = 424242) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function springEase(u, freq = 1.65, decay = 5.2) {
  const x = clamp01(u);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 - Math.exp(-decay * x) * Math.cos(freq * Math.PI * 2 * x);
}

export function cameraHandheld(t, amp = 1.0, seed = 0) {
  return {
    dx: (Math.sin(t * 1.13 + seed) * 0.0045 + Math.sin(t * 2.71 + seed * 1.7) * 0.0018) * amp,
    dy: (Math.cos(t * 0.89 + seed * 0.6) * 0.0038 + Math.sin(t * 2.19 + seed) * 0.0014) * amp,
    roll: (Math.sin(t * 0.67 + seed * 2.1) * 0.0032) * amp,
  };
}

function gauss3(dx, dy, dz, sx, sy, sz) {
  return Math.exp(-((dx * dx) / (2 * sx * sx) + (dy * dy) / (2 * sy * sy) + (dz * dz) / (2 * sz * sz)));
}

// =============================================================================
// 2. HARDWARE PBR RENDERER & REALISTIC CYCLES-STYLE ENVIRONMENT PRESETS
// =============================================================================
export function createExplainerRendererV10(glCanvas, exposure = 1.02) {
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

const ENV_PRESETS = {
  studio_lab: {
    bgHex: 0x10151d,
    fogHex: 0x10151d, fogDensity: 0.014,
    skyTop: '#0f1722', skyMid: '#243244', horizon: '#3b4c63', ground: '#141b24',
    softA: '#f6f8fc', softB: '#a8cbe8', softC: '#d8dee8', softAlpha: 0.85,
    hemiSky: 0xd0e0f2, hemiGnd: 0x353c48, hemiInt: 0.86,
    keyCol: 0xfff6eb, keyInt: 2.05, keyPos: [4.2, 4.4, 6.8],
    rimCol: 0x93c5fd, rimInt: 1.35, rimPos: [-4.6, 4.4, -5.6],
    fillCol: 0xb2c6dc, fillInt: 0.78, fillPos: [-5.2, 2.2, 5.2],
    exposure: 1.04, clouds: false,
  },
  overcast_storm: {
    bgHex: 0x222c38,
    fogHex: 0x26313e, fogDensity: 0.018,
    skyTop: '#161f2b', skyMid: '#303f52', horizon: '#607082', ground: '#212933',
    softA: '#dce6f0', softB: '#8ea6bd', softC: '#a8b6c4', softAlpha: 0.65,
    hemiSky: 0xb4c6da, hemiGnd: 0x353e48, hemiInt: 0.92,
    keyCol: 0xe4eef8, keyInt: 1.75, keyPos: [4.6, 5.4, 6.4],
    rimCol: 0xbae6fd, rimInt: 1.45, rimPos: [-5.0, 4.8, -6.2],
    fillCol: 0x8ea2b8, fillInt: 0.68, fillPos: [-4.8, 2.4, 5.0],
    exposure: 1.02, clouds: true, stormClouds: true,
  },
  daylight_outdoor: {
    bgHex: 0x7da4c9,
    fogHex: 0x9cb8d4, fogDensity: 0.0085,
    skyTop: '#2b5f94', skyMid: '#6899c4', horizon: '#cfdce8', ground: '#53594f',
    softA: '#fffdf8', softB: '#d4e8fa', softC: '#f2e8d8', softAlpha: 0.82,
    hemiSky: 0xd8e8f8, hemiGnd: 0x626258, hemiInt: 0.88,
    keyCol: 0xfff6e8, keyInt: 2.20, keyPos: [5.6, 6.8, 6.8],
    rimCol: 0xdbeafe, rimInt: 1.05, rimPos: [-5.6, 4.6, -6.0],
    fillCol: 0xb0c8e0, fillInt: 0.72, fillPos: [-5.8, 2.8, 5.0],
    exposure: 0.98, clouds: true, stormClouds: false,
  },
  night_highway: {
    bgHex: 0x0b111b,
    fogHex: 0x0f1724, fogDensity: 0.021,
    skyTop: '#060a12', skyMid: '#121d2f', horizon: '#273449', ground: '#0d1118',
    softA: '#e2ecff', softB: '#f6d198', softC: '#6482a8', softAlpha: 0.72,
    hemiSky: 0x7892b5, hemiGnd: 0x222832, hemiInt: 0.68,
    keyCol: 0xffe8c6, keyInt: 1.95, keyPos: [4.2, 5.0, 6.2],
    rimCol: 0x7dd3fc, rimInt: 1.65, rimPos: [-4.6, 4.2, -5.8],
    fillCol: 0x6b829e, fillInt: 0.58, fillPos: [-5.2, 2.2, 4.8],
    exposure: 1.06, clouds: false,
  },
  cabin_interior: {
    bgHex: 0x141b24,
    fogHex: 0x141b24, fogDensity: 0.012,
    skyTop: '#1b2430', skyMid: '#2a3646', horizon: '#425063', ground: '#1c212a',
    softA: '#f5f8fc', softB: '#fde0b2', softC: '#a8c2dc', softAlpha: 0.78,
    hemiSky: 0xc8d8ea, hemiGnd: 0x363b42, hemiInt: 0.82,
    keyCol: 0xf4f7fc, keyInt: 1.85, keyPos: [3.2, 4.6, 5.8],
    rimCol: 0xfbbf24, rimInt: 0.90, rimPos: [-3.6, 3.4, -4.6],
    fillCol: 0xaab8c8, fillInt: 0.68, fillPos: [-4.4, 2.2, 4.6],
    exposure: 1.03, clouds: false,
  },
};

function makeProceduralSkyTex(p) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.00, p.skyTop);
  bg.addColorStop(0.38, p.skyMid);
  bg.addColorStop(0.50, p.horizon);
  bg.addColorStop(0.55, p.ground);
  bg.addColorStop(1.00, p.ground);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);

  if (p.clouds) {
    const rnd = makeRng(p.stormClouds ? 9917 : 3341);
    for (let i = 0; i < (p.stormClouds ? 58 : 34); i++) {
      const cx = rnd() * 512;
      const cy = 26 + rnd() * 94;
      const rx = 28 + rnd() * (p.stormClouds ? 68 : 48);
      const ry = 7 + rnd() * (p.stormClouds ? 20 : 12);
      const col = p.stormClouds
        ? (rnd() > 0.35 ? 'rgba(20,28,38,0.42)' : 'rgba(130,148,168,0.22)')
        : 'rgba(248,251,255,0.28)';
      g.save();
      g.translate(cx, cy); g.scale(1, ry / rx);
      const rg = g.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createExplainerEnvV10(renderer, scene, presetName = 'studio_lab', opts = {}) {
  const base = ENV_PRESETS[presetName] || ENV_PRESETS.studio_lab;
  const p = { ...base, ...opts };
  const shadowSize = opts.shadowSize ?? 2048;
  const shadowExtent = opts.shadowExtent ?? 9.5;

  renderer.toneMappingExposure = p.exposure;
  scene.background = new THREE.Color(p.bgHex);
  if (p.fogDensity > 0) scene.fog = new THREE.FogExp2(p.fogHex, p.fogDensity);

  // Clean softbox HDR-like reflection map (restrained realism — crisp metal & subtle cornea pinpoints!)
  const ec = document.createElement('canvas'); ec.width = 512; ec.height = 256;
  const eg = ec.getContext('2d');
  const ebg = eg.createLinearGradient(0, 0, 0, 256);
  ebg.addColorStop(0.00, p.skyTop);
  ebg.addColorStop(0.40, p.skyMid);
  ebg.addColorStop(0.50, p.horizon);
  ebg.addColorStop(0.56, p.ground);
  ebg.addColorStop(1.00, p.ground);
  eg.fillStyle = ebg; eg.fillRect(0, 0, 512, 256);

  function rectSoftbox(x, y, w, h, col, alpha) {
    eg.save(); eg.globalAlpha = alpha;
    eg.fillStyle = col;
    eg.fillRect(x - w / 2, y - h / 2, w, h);
    eg.restore();
  }
  // Sharp softbox strips -> looks like real Blender Cycles studio/skybox reflections!
  rectSoftbox(148, 52, 118, 26, p.softA, p.softAlpha);
  rectSoftbox(384, 64, 92, 22, p.softB, p.softAlpha * 0.72);
  rectSoftbox(256, 22, 180, 14, '#ffffff', p.softAlpha * 0.55);
  rectSoftbox(76, 116, 70, 10, p.softC, p.softAlpha * 0.45);
  rectSoftbox(436, 118, 70, 10, p.softC, p.softAlpha * 0.40);

  const etex = new THREE.CanvasTexture(ec);
  etex.mapping = THREE.EquirectangularReflectionMapping;
  etex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envMap = pmrem.fromEquirectangular(etex).texture;
  etex.dispose(); pmrem.dispose();
  scene.environment = envMap;

  // Optional atmospheric sky dome
  let skyDome = null;
  if (opts.addSkyDome !== false) {
    const sTex = makeProceduralSkyTex(p);
    const sMat = new THREE.MeshBasicMaterial({ map: sTex, side: THREE.BackSide, depthWrite: false, fog: false });
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(opts.skyRadius ?? 78, 32, 18), sMat);
    scene.add(skyDome);
  }

  // 3-Point Documentary / Cycles Light Rig (rich directional shadow contrast!)
  const hemi = new THREE.HemisphereLight(p.hemiSky, p.hemiGnd, p.hemiInt);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(p.keyCol, p.keyInt);
  key.position.set(p.keyPos[0], p.keyPos[1], p.keyPos[2]);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 42;
  key.shadow.camera.left = -shadowExtent;
  key.shadow.camera.right = shadowExtent;
  key.shadow.camera.top = shadowExtent;
  key.shadow.camera.bottom = -shadowExtent;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.020;
  key.shadow.radius = 2.4;
  scene.add(key); scene.add(key.target);

  const rim = new THREE.DirectionalLight(p.rimCol, p.rimInt);
  rim.position.set(p.rimPos[0], p.rimPos[1], p.rimPos[2]);
  scene.add(rim); scene.add(rim.target);

  const fill = new THREE.DirectionalLight(p.fillCol, p.fillInt);
  fill.position.set(p.fillPos[0], p.fillPos[1], p.fillPos[2]);
  scene.add(fill); scene.add(fill.target);

  const baseBg = new THREE.Color(p.bgHex);
  const flashBg = new THREE.Color(0xcbdff5);
  const baseKeyCol = new THREE.Color(p.keyCol);
  const flashKeyCol = new THREE.Color(0xe6f2ff);

  function setLightningFlash(amt = 0) {
    const k = clamp01(amt);
    key.intensity = p.keyInt + k * 5.2;
    key.color.copy(baseKeyCol).lerp(flashKeyCol, k * 0.85);
    rim.intensity = p.rimInt + k * 3.8;
    hemi.intensity = p.hemiInt + k * 1.4;
    scene.background.copy(baseBg).lerp(flashBg, k * 0.65);
    if (scene.fog) scene.fog.color.copy(scene.background);
  }

  function focusLightsAt(x, y = 0.9, z = 0) {
    key.target.position.set(x, y, z);
    key.position.set(x + p.keyPos[0], y + p.keyPos[1], z + p.keyPos[2]);
    rim.target.position.set(x, y, z);
    rim.position.set(x + p.rimPos[0], y + p.rimPos[1], z + p.rimPos[2]);
    fill.target.position.set(x, y, z);
    fill.position.set(x + p.fillPos[0], y + p.fillPos[1], z + p.fillPos[2]);
  }

  return { hemi, key, rim, fill, envMap, skyDome, setLightningFlash, focusLightsAt, preset: p };
}

// =============================================================================
// 3. HIGH-RES PROCEDURAL MATTE PBR TEXTURE SETS (Anti-Plastic / Anti-AI!)
// =============================================================================
let _skinPbrCache = null;
export function getSkinPbrSetV10() {
  if (_skinPbrCache) return _skinPbrCache;
  const sz = 512;
  const bc = document.createElement('canvas'); bc.width = bc.height = sz;
  const bg = bc.getContext('2d');
  const rc = document.createElement('canvas'); rc.width = rc.height = sz;
  const rg = rc.getContext('2d');

  bg.fillStyle = '#808080'; bg.fillRect(0, 0, sz, sz);
  rg.fillStyle = '#b4b4b4'; rg.fillRect(0, 0, sz, sz); // ~0.70 matte human skin roughness!

  const rnd = makeRng(202610);
  // Broad organic micro-skin tone undulation
  for (let i = 0; i < 420; i++) {
    const x = rnd() * sz, y = rnd() * sz, rad = 10 + rnd() * 26;
    const v = 166 + Math.floor((rnd() - 0.5) * 28);
    rg.fillStyle = `rgba(${v},${v},${v},0.16)`;
    rg.beginPath(); rg.arc(x, y, rad, 0, Math.PI * 2); rg.fill();
  }
  // Fine dermal pores & natural micro-grain
  for (let i = 0; i < 18000; i++) {
    const x = rnd() * sz, y = rnd() * sz;
    const bv = 128 + Math.floor((rnd() - 0.5) * 44);
    bg.fillStyle = `rgb(${bv},${bv},${bv})`;
    bg.fillRect(x, y, 1.5, 1.5);
    if (i % 3 === 0) {
      const rv = 172 + Math.floor((rnd() - 0.5) * 46);
      rg.fillStyle = `rgb(${rv},${rv},${rv})`;
      rg.fillRect(x, y, 2, 2);
    }
  }
  const bumpMap = new THREE.CanvasTexture(bc);
  const roughnessMap = new THREE.CanvasTexture(rc);
  for (const t of [bumpMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  }
  _skinPbrCache = { bumpMap, roughnessMap };
  return _skinPbrCache;
}

const _fabricCache = {};
export function getFabricPbrSetV10(kind = 'twill', repeat = 7) {
  const key = `${kind}_${repeat}`;
  if (_fabricCache[key]) return _fabricCache[key];
  const sz = 256;
  const bc = document.createElement('canvas'); bc.width = bc.height = sz;
  const bg = bc.getContext('2d');
  const rc = document.createElement('canvas'); rc.width = rc.height = sz;
  const rg = rc.getContext('2d');
  const rnd = makeRng(kind.charCodeAt(0) * 997 + repeat);

  bg.fillStyle = '#808080'; bg.fillRect(0, 0, sz, sz);
  const baseRough = kind === 'leather' ? 128 : kind === 'neoprene' ? 168 : 220;
  rg.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  rg.fillRect(0, 0, sz, sz);

  if (kind === 'twill' || kind === 'denim') {
    const step = kind === 'denim' ? 3 : 4;
    for (let y = 0; y < sz; y += step) {
      for (let x = 0; x < sz; x += step) {
        const diag = ((x + y) / step) % 4;
        const bv = diag < 2 ? 156 : 102;
        bg.fillStyle = `rgb(${bv},${bv},${bv})`;
        bg.fillRect(x, y, step, step);
        const rv = baseRough + (diag < 2 ? -14 : 12);
        rg.fillStyle = `rgb(${rv},${rv},${rv})`;
        rg.fillRect(x, y, step, step);
      }
    }
    if (kind === 'denim') {
      for (let i = 0; i < 600; i++) {
        const y = Math.floor(rnd() * sz);
        bg.fillStyle = rnd() > 0.5 ? 'rgba(200,200,200,0.16)' : 'rgba(60,60,60,0.16)';
        bg.fillRect(rnd() * sz, y, 12 + rnd() * 26, 1.5);
      }
    }
  } else if (kind === 'ripstop') {
    // Authentic tactical rescue ripstop micro-grid!
    for (let y = 0; y < sz; y += 2) {
      for (let x = 0; x < sz; x += 2) {
        const v = 124 + (((x ^ y) & 2) ? 10 : -10);
        bg.fillStyle = `rgb(${v},${v},${v})`; bg.fillRect(x, y, 2, 2);
      }
    }
    bg.fillStyle = 'rgba(220,220,220,0.45)';
    rg.fillStyle = 'rgba(180,180,180,0.5)';
    for (let k = 0; k < sz; k += 16) {
      bg.fillRect(k, 0, 2, sz); bg.fillRect(0, k, sz, 2);
      rg.fillRect(k, 0, 2, sz); rg.fillRect(0, k, sz, 2);
    }
  } else if (kind === 'knit') {
    for (let x = 0; x < sz; x += 6) {
      bg.fillStyle = '#9e9e9e'; bg.fillRect(x, 0, 3, sz);
      bg.fillStyle = '#626262'; bg.fillRect(x + 3, 0, 3, sz);
    }
    for (let y = 0; y < sz; y += 4) {
      bg.fillStyle = 'rgba(128,128,128,0.28)'; bg.fillRect(0, y, sz, 1.5);
    }
  } else if (kind === 'leather') {
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * sz, y = rnd() * sz, rad = 1.5 + rnd() * 3.5;
      const v = 108 + Math.floor(rnd() * 42);
      bg.fillStyle = `rgba(${v},${v},${v},0.45)`;
      bg.beginPath(); bg.arc(x, y, rad, 0, Math.PI * 2); bg.fill();
      const rv = 108 + Math.floor(rnd() * 48);
      rg.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
      rg.beginPath(); rg.arc(x, y, rad, 0, Math.PI * 2); rg.fill();
    }
  } else {
    // neoprene subtle micro-dot matte texture
    for (let i = 0; i < 6500; i++) {
      const v = 112 + Math.floor(rnd() * 32);
      bg.fillStyle = `rgb(${v},${v},${v})`;
      bg.fillRect(rnd() * sz, rnd() * sz, 2, 2);
    }
  }

  // Subtle fabric fuzz noise
  for (let i = 0; i < 3200; i++) {
    const v = 128 + Math.floor((rnd() - 0.5) * 32);
    bg.fillStyle = `rgba(${v},${v},${v},0.22)`;
    bg.fillRect(rnd() * sz, rnd() * sz, 2, 2);
  }

  const bumpMap = new THREE.CanvasTexture(bc);
  const roughnessMap = new THREE.CanvasTexture(rc);
  for (const t of [bumpMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  }
  _fabricCache[key] = { bumpMap, roughnessMap };
  return _fabricCache[key];
}

let _hairPbrCache = null;
export function getHairPbrSetV10() {
  if (_hairPbrCache) return _hairPbrCache;
  const sz = 256;
  const bc = document.createElement('canvas'); bc.width = bc.height = sz;
  const bg = bc.getContext('2d');
  const rc = document.createElement('canvas'); rc.width = rc.height = sz;
  const rg = rc.getContext('2d');
  const rnd = makeRng(7711);

  bg.fillStyle = '#808080'; bg.fillRect(0, 0, sz, sz);
  rg.fillStyle = '#c8c8c8'; rg.fillRect(0, 0, sz, sz); // ~0.78 natural matte adult hair!
  for (let x = 0; x < sz; x += 2) {
    const bv = 86 + Math.floor(rnd() * 88);
    const rv = 178 + Math.floor(rnd() * 52);
    bg.fillStyle = `rgb(${bv},${bv},${bv})`; bg.fillRect(x, 0, 2, sz);
    rg.fillStyle = `rgb(${rv},${rv},${rv})`; rg.fillRect(x, 0, 2, sz);
  }
  const bumpMap = new THREE.CanvasTexture(bc);
  const roughnessMap = new THREE.CanvasTexture(rc);
  for (const t of [bumpMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1);
  }
  _hairPbrCache = { bumpMap, roughnessMap };
  return _hairPbrCache;
}

let _brushedMetalCache = null;
export function getBrushedMetalPbrSetV10() {
  if (_brushedMetalCache) return _brushedMetalCache;
  const sz = 256;
  const bc = document.createElement('canvas'); bc.width = bc.height = sz;
  const bg = bc.getContext('2d');
  const rnd = makeRng(5531);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, sz, sz);
  for (let y = 0; y < sz; y++) {
    const v = 104 + Math.floor(rnd() * 48);
    bg.fillStyle = `rgb(${v},${v},${v})`; bg.fillRect(0, y, sz, 1);
  }
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(2, 2);
  _brushedMetalCache = { bumpMap };
  return _brushedMetalCache;
}

export function getGroundPbrSetV10(kind = 'asphalt', repeat = 6) {
  const sz = 512;
  const cc = document.createElement('canvas'); cc.width = cc.height = sz;
  const cg = cc.getContext('2d');
  const bc = document.createElement('canvas'); bc.width = bc.height = sz;
  const bg = bc.getContext('2d');
  const rc = document.createElement('canvas'); rc.width = rc.height = sz;
  const rg = rc.getContext('2d');
  const rnd = makeRng(kind === 'concrete' ? 111 : kind === 'dirt' ? 222 : 333);

  const base = kind === 'concrete' ? [128, 131, 134] : kind === 'dirt' ? [98, 86, 70] : [48, 52, 58];
  cg.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; cg.fillRect(0, 0, sz, sz);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, sz, sz);
  rg.fillStyle = kind === 'asphalt' ? '#d4d4d4' : '#e0e0e0'; rg.fillRect(0, 0, sz, sz);

  // Broad weathering blotches
  for (let i = 0; i < 120; i++) {
    const x = rnd() * sz, y = rnd() * sz, r = 18 + rnd() * 58;
    const d = Math.floor((rnd() - 0.5) * 24);
    cg.fillStyle = `rgba(${base[0] + d},${base[1] + d},${base[2] + d},0.22)`;
    cg.beginPath(); cg.arc(x, y, r, 0, Math.PI * 2); cg.fill();
    const rv = 190 + Math.floor((rnd() - 0.5) * 55);
    rg.fillStyle = `rgba(${rv},${rv},${rv},0.25)`;
    rg.beginPath(); rg.arc(x, y, r, 0, Math.PI * 2); rg.fill();
  }
  // Gritty mineral aggregate
  for (let i = 0; i < 24000; i++) {
    const x = rnd() * sz, y = rnd() * sz, s = 1 + rnd() * 2.2;
    const d = Math.floor((rnd() - 0.5) * 38);
    cg.fillStyle = `rgb(${Math.max(8, base[0] + d)},${Math.max(8, base[1] + d)},${Math.max(8, base[2] + d)})`;
    cg.fillRect(x, y, s, s);
    const bv = 128 + d * 2;
    bg.fillStyle = `rgb(${Math.max(0, Math.min(255, bv))},${Math.max(0, Math.min(255, bv))},${Math.max(0, Math.min(255, bv))})`;
    bg.fillRect(x, y, s, s);
  }
  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bc);
  const roughnessMap = new THREE.CanvasTexture(rc);
  for (const t of [map, bumpMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  }
  return { map, bumpMap, roughnessMap };
}

export function realClothMatV10(hex, kind = 'twill', opts = {}) {
  const pbr = getFabricPbrSetV10(kind, opts.repeat ?? 7);
  const c = new THREE.Color(hex);
  const isLeather = kind === 'leather';
  return new THREE.MeshPhysicalMaterial({
    color: c,
    bumpMap: pbr.bumpMap,
    bumpScale: opts.bumpScale ?? (kind === 'ripstop' ? 0.0042 : kind === 'denim' ? 0.0038 : 0.0028),
    roughnessMap: pbr.roughnessMap,
    roughness: opts.roughness ?? (isLeather ? 0.52 : 0.88),
    metalness: opts.metalness ?? 0.0,
    sheen: opts.sheen ?? (isLeather ? 0.08 : 0.28),
    sheenRoughness: opts.sheenRoughness ?? 0.82,
    sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.22),
    envMapIntensity: opts.envMapIntensity ?? (isLeather ? 0.65 : 0.35),
  });
}

export function realBrushedMetalMatV10(hex = 0xc8d0d8, opts = {}) {
  const { bumpMap } = getBrushedMetalPbrSetV10();
  return new THREE.MeshStandardMaterial({
    color: hex,
    bumpMap,
    bumpScale: opts.bumpScale ?? 0.0022,
    metalness: opts.metalness ?? 0.88,
    roughness: opts.roughness ?? 0.30,
    envMapIntensity: opts.envMapIntensity ?? 1.0,
  });
}

// =============================================================================
// 4. SCIENTIFIC EXPLAINER / CUTAWAY HELPERS (Zack D. Films Signature Look!)
// =============================================================================
export function makeXrayMatV10(hex = 0x38bdf8, opts = {}) {
  const col = new THREE.Color(hex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: col },
      uOpacity: { value: opts.opacity ?? 0.55 },
      uPower: { value: opts.power ?? 2.4 },
      uCore: { value: opts.core ?? 0.08 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPower;
      uniform float uCore;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float fres = pow(1.0 - ndv, uPower);
        float a = clamp(uCore + fres * uOpacity, 0.0, 0.92);
        vec3 c = uColor * (0.65 + fres * 1.15);
        gl_FragColor = vec4(c, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

export function makeForceArrowV10(length = 0.85, colorHex = 0xef4444, opts = {}) {
  const shaftR = opts.shaftR ?? 0.028;
  const headR = opts.headR ?? 0.072;
  const headL = Math.min(length * 0.45, opts.headL ?? 0.22);
  const shaftL = Math.max(0.05, length - headL);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: opts.emissiveIntensity ?? 0.28,
    roughness: 0.34,
    metalness: 0.12,
  });
  const grp = new THREE.Group();
  // Oriented along +Z from origin (0,0,0) -> (0,0,length) for easy .lookAt()!
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftR, shaftR, shaftL, 14), mat);
  shaft.rotation.x = Math.PI / 2; shaft.position.z = shaftL * 0.5;
  const head = new THREE.Mesh(new THREE.ConeGeometry(headR, headL, 16), mat);
  head.rotation.x = Math.PI / 2; head.position.z = shaftL + headL * 0.5;
  shaft.castShadow = head.castShadow = opts.castShadow ?? false;
  grp.add(shaft, head);
  return grp;
}

export function makeStudioCycV10(opts = {}) {
  const width = opts.width ?? 18;
  const depth = opts.depth ?? 16;
  const height = opts.height ?? 11;
  const radius = opts.radius ?? 3.4;
  const grp = new THREE.Group();

  // Seamless curved cyclorama mesh from z=+depth/2 back to -depth/2 curving up to y=height
  const pts = [];
  const zFront = depth * 0.5;
  const zCurve = -depth * 0.5 + radius;
  pts.push(new THREE.Vector2(zFront, 0));
  pts.push(new THREE.Vector2(zCurve, 0));
  const segs = 14;
  for (let i = 1; i <= segs; i++) {
    const a = (i / segs) * (Math.PI * 0.5);
    pts.push(new THREE.Vector2(zCurve - Math.sin(a) * radius, radius - Math.cos(a) * radius));
  }
  pts.push(new THREE.Vector2(-depth * 0.5, height));

  const verts = [], uvs = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const v = i / (pts.length - 1);
    verts.push(-width * 0.5, p.y, p.x, width * 0.5, p.y, p.x);
    uvs.push(0, v, 1, v);
    if (i < pts.length - 1) {
      const a = i * 2, b = a + 1, c = a + 3, d = a + 2;
      idx.push(a, c, b, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const floorTex = new THREE.CanvasTexture((() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const colA = opts.floorHex || '#1c2430';
    const colB = opts.wallHex || '#111722';
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, colA); gr.addColorStop(0.55, colA); gr.addColorStop(1, colB);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    if (opts.grid !== false) {
      g.strokeStyle = opts.gridColor || 'rgba(148,163,184,0.10)';
      g.lineWidth = 1;
      for (let k = 0; k <= 512; k += 32) {
        g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 290); g.stroke();
        if (k <= 290) { g.beginPath(); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
      }
    }
    return c;
  })());
  floorTex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: floorTex, roughness: opts.roughness ?? 0.86, metalness: 0.04, envMapIntensity: 0.35,
  });
  const cyc = new THREE.Mesh(geo, mat);
  cyc.receiveShadow = true;
  grp.add(cyc);
  return grp;
}

// =============================================================================
// 5. REALISTIC ADULT EYE IRIS TEXTURE (Restrained, Natural — NOT Giant Anime!)
// =============================================================================
function makeRealIrisTexV10(irisHex = '#3b5d7a', irisMidHex = '#5f84a2', limbalHex = '#192633') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const cx = 128, cy = 128;
  g.fillStyle = limbalHex; g.fillRect(0, 0, 256, 256);

  const rg = g.createRadialGradient(cx, cy, 18, cx, cy, 124);
  rg.addColorStop(0.00, '#050608');
  rg.addColorStop(0.32, '#050608');
  rg.addColorStop(0.38, irisHex);
  rg.addColorStop(0.68, irisMidHex);
  rg.addColorStop(0.86, irisHex);
  rg.addColorStop(0.95, limbalHex);
  rg.addColorStop(1.00, '#0f141c');
  g.fillStyle = rg;
  g.beginPath(); g.arc(cx, cy, 125, 0, Math.PI * 2); g.fill();

  // Authentic organic radial iris fibers (fine, muted, subtle)
  const rnd = makeRng(8841);
  g.save(); g.translate(cx, cy);
  for (let i = 0; i < 96; i++) {
    g.rotate((Math.PI * 2) / 96);
    g.strokeStyle = rnd() > 0.45 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.22)';
    g.lineWidth = 1.0 + rnd() * 1.4;
    g.beginPath(); g.moveTo(42, 0); g.lineTo(114, 0); g.stroke();
  }
  g.restore();

  // Subtle natural amber/hazel heterochromia collarette ring
  g.save(); g.globalAlpha = 0.16;
  g.strokeStyle = '#9c7c4e'; g.lineWidth = 10;
  g.beginPath(); g.arc(cx, cy, 54, 0, Math.PI * 2); g.stroke();
  g.restore();

  // Subtle upper eyelid ambient cast shadow
  const sh = g.createLinearGradient(0, 0, 0, 128);
  sh.addColorStop(0.0, 'rgba(0,0,0,0.52)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0.14)');
  sh.addColorStop(1.0, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.beginPath(); g.arc(cx, cy, 125, 0, Math.PI * 2); g.fill();

  // Realistic adult-proportioned pupil (34% of iris radius — NOT huge cartoon dilation!)
  g.fillStyle = '#040507';
  g.beginPath(); g.arc(cx, cy, 42, 0, Math.PI * 2); g.fill();

  // Single crisp realistic corneal pinpoint catchlight (NOT giant Pixar anime oval!)
  g.fillStyle = 'rgba(255,255,255,0.88)';
  g.beginPath(); g.arc(cx - 24, cy - 26, 9.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath(); g.arc(cx + 22, cy + 20, 4.0, 0, Math.PI * 2); g.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBadgeTexV10(bg, fg, border, line1, line2 = '') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(8, 8, 240, 112);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (line2) {
    g.font = `800 36px ${FONT_FAM}`; g.fillText(line1, 128, 45);
    g.font = `900 44px ${FONT_FAM}`; g.fillText(line2, 128, 89);
  } else {
    g.font = `900 74px ${FONT_FAM}`; g.fillText(line1, 128, 66);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// =============================================================================
// 6. CHISELED ADULT HEAD SCULPT (`88 x 64` — Realistic Blender/Zack D. Anatomy!)
//    Bare skull height: 0.260 m | width: 0.184 m | depth: 0.212 m | Front = +Z
// =============================================================================
function buildRealAdultHeadGeo(baseSkinHex = 0xdcb092, aoHex = 0x8d5b44, stubbleAmt = 0.0) {
  const geo = new THREE.SphereGeometry(1, 88, 64);
  const pos = geo.attributes.position;
  const colArr = new Float32Array(pos.count * 3);

  const cBase = new THREE.Color(baseSkinHex);
  const cWarm = cBase.clone().lerp(new THREE.Color(0xc46e5a), 0.22); // restrained natural capillary warmth!
  const cAo = new THREE.Color(aoHex);
  const cHi = cBase.clone().lerp(new THREE.Color(0xf4e4d6), 0.10);
  const cStubble = cBase.clone().lerp(new THREE.Color(0x3a322d), 0.34);
  const tmp = new THREE.Color();
  const rnd = makeRng(4492);

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    let rx = 0.091;
    let ry = 0.130;
    let rz = 0.106;

    // Realistic adult cranial vault & balanced masculine jawline (smooth, healthy — NEVER gaunt!)
    if (uy > 0.10) {
      const k = smoothstep((uy - 0.10) / 0.72);
      rx *= 1.0 + 0.025 * k;
      if (uz < 0) rz *= 1.0 + 0.10 * k * (-uz);
      if (Math.abs(ux) > 0.72 && uz > 0.10) {
        rx *= 1.0 - 0.032 * smoothstep((Math.abs(ux) - 0.72) / 0.26) * smoothstep((uz - 0.10) / 0.45);
      }
    } else {
      const k = smoothstep((-uy + 0.10) / 0.90);
      rx *= 1.0 - 0.21 * Math.pow(k, 1.55); // strong healthy adult jaw!
      rz *= 1.0 - 0.10 * Math.pow(k, 1.80);
    }

    let x = ux * rx;
    let y = uy * ry;
    let z = uz * rz;

    tmp.copy(cBase);

    if (uz > -0.1) {
      const ax = Math.abs(x);

      // 1. SMOOTH NATURAL ORBITAL EYE SOCKETS (y = +0.006, x = ±0.033 — never deep skull holes!)
      const eyeSock = gauss3(ax - 0.033, y - 0.006, uz - 0.90, 0.022, 0.017, 0.36);
      z -= eyeSock * 0.0135;

      // 2. NATURAL SUPRAORBITAL BROW RIDGE (broad smooth gradient)
      const brow = gauss3(ax - 0.032, y - 0.034, uz - 0.90, 0.030, 0.014, 0.36);
      const glabella = gauss3(x, y - 0.030, uz - 0.96, 0.018, 0.012, 0.28);
      z += brow * 0.0062 + glabella * 0.0038;

      // 3. HEALTHY SMOOTH ADULT CHEEK PLANES (broad zygomatic fullness, ZERO gaunt ridge slash!)
      const cheekBone = gauss3(ax - 0.050, y + 0.018, uz - 0.74, 0.038, 0.030, 0.46);
      z += cheekBone * 0.0052;
      x += Math.sign(x) * cheekBone * 0.0032;
      const lowerCheek = gauss3(ax - 0.052, y + 0.056, uz - 0.62, 0.036, 0.028, 0.46);
      z += lowerCheek * 0.0020;

      // 4. CLEAN SCULPTED ADULT NOSE (smooth bridge -> balanced rounded tip -> soft alar wings!)
      const nasion = gauss3(x, y - 0.012, uz - 0.96, 0.014, 0.011, 0.26);
      z -= nasion * 0.0022;
      const nBridge = gauss3(x, y + 0.008, uz - 0.96, 0.0105, 0.024, 0.28) * smoothstep((0.026 - y) / 0.024);
      const nTip = gauss3(x, y + 0.032, uz - 0.96, 0.0132, 0.0118, 0.28);
      const nWing = gauss3(ax - 0.0135, y + 0.036, uz - 0.94, 0.0088, 0.0068, 0.26);
      z += nBridge * 0.0125 + nTip * 0.0205 + nWing * 0.0085;

      // Subtle philtrum dimple between nose and upper lip
      const philtrum = gauss3(x, y + 0.052, uz - 0.94, 0.0055, 0.0075, 0.22);
      z -= philtrum * 0.0012;

      // 5. NATURAL ADULT MUZZLE, SOFT LABIOMENTAL HOLLOW & BALANCED SQUARED CHIN
      const muzzle = gauss3(x, y + 0.065, uz - 0.88, 0.038, 0.022, 0.38);
      z += muzzle * 0.0065;
      const mouthSlot = gauss3(x, y + 0.067, uz - 0.90, 0.028, 0.007, 0.26);
      z -= mouthSlot * 0.0016;
      const labio = gauss3(x, y + 0.088, uz - 0.86, 0.028, 0.010, 0.32);
      z -= labio * 0.0032;
      const chin = gauss3(x, y + 0.109, uz - 0.72, 0.034, 0.018, 0.46);
      const chinFlat = gauss3(ax - 0.015, y + 0.109, uz - 0.72, 0.018, 0.014, 0.42);
      z += chin * 0.0082 + chinFlat * 0.0040;

      // 6. BALANCED MASCULINE GONIAL JAW CORNERS
      const jawCorner = gauss3(ax - 0.068, y + 0.072, uz - 0.22, 0.028, 0.028, 0.48);
      x += Math.sign(x) * jawCorner * 0.0065;
      z += jawCorner * 0.003;

      // 7. CLEAN REALISTIC VERTEX COLOR ZONES (soft natural depth, ZERO muddy black smudges!)
      const fhHi = gauss3(x, y - 0.072, uz - 0.80, 0.052, 0.030, 0.42);
      tmp.lerp(cHi, fhHi * 0.22 + nBridge * 0.10);
      const warmW = gauss3(ax - 0.044, y + 0.024, uz - 0.76, 0.034, 0.024, 0.42) * 0.16 + nTip * 0.12;
      tmp.lerp(cWarm, clamp01(warmW));

      // Gentle warm-brown AO strictly inside crease recesses
      const sockAo = gauss3(ax - 0.033, y - 0.014, uz - 0.90, 0.021, 0.009, 0.32) * 0.18;
      const underNoseAo = gauss3(x, y + 0.042, uz - 0.95, 0.014, 0.0048, 0.22) * 0.16;
      const nostrilDark = gauss3(ax - 0.0082, y + 0.0405, uz - 0.95, 0.0030, 0.0020, 0.14) * 0.36;
      const hollowAo = labio * 0.12;
      tmp.lerp(cAo, clamp01(sockAo + underNoseAo + hollowAo));
      if (nostrilDark > 0.02) tmp.lerp(new THREE.Color(0x523125), clamp01(nostrilDark));

      // Subtle authentic 5-o'clock beard stubble mask (blended cleanly across jaw/chin/upper lip!)
      if (stubbleAmt > 0.01 && uz > 0.08) {
        const jawMask = smoothstep((-y - 0.052) / 0.030) * smoothstep((uz - 0.08) / 0.30) * (1 - smoothstep((ax - 0.074) / 0.016));
        const stacheMask = gauss3(x, y + 0.055, uz - 0.92, 0.025, 0.007, 0.26);
        const chinMask = gauss3(x, y + 0.098, uz - 0.80, 0.036, 0.024, 0.40);
        const lipClear = 1 - gauss3(x, y + 0.067, uz - 0.92, 0.029, 0.0085, 0.24);
        const grain = 0.88 + rnd() * 0.22;
        const sW = clamp01(Math.max(jawMask * 0.42, stacheMask * 0.48, chinMask * 0.54) * lipClear * stubbleAmt * grain);
        tmp.lerp(cStubble, sW);
      }
    }

    if (y < -0.098) {
      tmp.lerp(cAo, smoothstep((-y - 0.098) / 0.034) * 0.22);
    }

    pos.setXYZ(i, x, y, z);
    colArr[i * 3 + 0] = tmp.r;
    colArr[i * 3 + 1] = tmp.g;
    colArr[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// 7. CLEAN TAPERED HAIR STRAND & DYNAMIC REALISTIC LIP BUILDERS
// =============================================================================
function makeHairLockGeo(points, widthMax = 0.024, thickMax = 0.012, segs = 14) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segs, false);
  const ringPts = 10;
  const verts = [], uvs = [], indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const pt = curve.getPointAt(u);
    const wEnv = Math.pow(Math.sin(Math.pow(u, 0.66) * Math.PI), 0.70) * (1.0 - 0.10 * u) + (u < 0.16 ? (0.16 - u) * 1.4 : 0);
    const tEnv = Math.sin(Math.pow(u, 0.64) * Math.PI) * 0.90 + 0.05 * (1 - u);
    const w = Math.max(0.0014, widthMax * clamp01(wEnv));
    const th = Math.max(0.0012, thickMax * clamp01(tEnv));

    const out = pt.clone().sub(new THREE.Vector3(0, 0.025, -0.01)).normalize();
    const tang = frames.tangents[i];
    const side = new THREE.Vector3().crossVectors(tang, out).normalize();
    const norm = new THREE.Vector3().crossVectors(side, tang).normalize();

    for (let j = 0; j < ringPts; j++) {
      const a = (j / ringPts) * Math.PI * 2;
      const sx = Math.cos(a) * w;
      const sy = Math.sin(a) * th;
      verts.push(
        pt.x + side.x * sx + norm.x * sy,
        pt.y + side.y * sx + norm.y * sy,
        pt.z + side.z * sx + norm.z * sy
      );
      uvs.push(j / ringPts, u);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ringPts; j++) {
      const jn = (j + 1) % ringPts;
      const a = i * ringPts + j, b = i * ringPts + jn, c = (i + 1) * ringPts + jn, d = (i + 1) * ringPts + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeTaperedArcGeo(points, rMax = 0.0055, segs = 12, flatZ = 0.58) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segs, false);
  const ring = 8;
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPointAt(u);
    const env = Math.pow(Math.sin(u * Math.PI), 0.52) * (1.10 - 0.36 * u);
    const r = Math.max(0.0008, rMax * env);
    const n = frames.normals[i], b = frames.binormals[i];
    for (let j = 0; j < ring; j++) {
      const a = (j / ring) * Math.PI * 2;
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r * flatZ;
      verts.push(p.x + n.x * ca + b.x * sa, p.y + n.y * ca + b.y * sa, p.z + n.z * ca + b.z * sa);
      uvs.push(j / ring, u);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ring; j++) {
      const jn = (j + 1) % ring;
      const a = i * ring + j, b = i * ring + jn, c = (i + 1) * ring + jn, d = (i + 1) * ring + j;
      idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeDynamicLipV10(mat, segs = 14, ring = 6) {
  const count = (segs + 1) * ring;
  const pos = new Float32Array(count * 3);
  const idx = [];
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ring; j++) {
      const jn = (j + 1) % ring;
      const a = i * ring + j, b = i * ring + jn, c = (i + 1) * ring + jn, d = (i + 1) * ring + j;
      idx.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);

  function update(halfW, yCenter, yCorner, bowDip, rCenter, zOffset, curveK = 8.4) {
    const arr = geo.attributes.position.array;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const s = u * 2.0 - 1.0;
      const x = s * halfW;
      const arch = 1.0 - s * s;
      const bow = bowDip * Math.exp(-(s * s) / 0.09) * (1 - 2.2 * s * s);
      const y = lerp(yCorner, yCenter, Math.pow(Math.max(0, arch), 0.78)) - bow;
      const z = zOffset - (x * x) * curveK;
      const r = Math.max(0.0008, rCenter * Math.pow(Math.sin(u * Math.PI), 0.65));
      for (let j = 0; j < ring; j++) {
        const a = (j / ring) * Math.PI * 2;
        const k = (i * ring + j) * 3;
        arr[k + 0] = x;
        arr[k + 1] = y + Math.sin(a) * r;
        arr[k + 2] = z + Math.cos(a) * r * 0.82;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { mesh, update };
}

// =============================================================================
// 8. SEMANTIC 5-FINGER HAND POSE LIBRARY (Eliminates Stiff Mitten Hands!)
//    Each entry: [idxP, idxD, midP, midD, rngP, rngD, pnkP, pnkD, spread, thbCurl, thbAbd]
//    Note: positive finger curl bends FORWARD (+Z palm-side -> rotation.x = -curl in local -Y arm)
// =============================================================================
export const HAND_POSES_V10 = {
  relaxed:     [0.24, 0.28, 0.30, 0.34, 0.38, 0.42, 0.46, 0.48, 0.05, 0.22, 0.48],
  open:        [0.06, 0.06, 0.06, 0.06, 0.08, 0.08, 0.10, 0.10, 0.14, 0.06, 0.62],
  stop_palm:   [0.02, 0.02, 0.02, 0.02, 0.03, 0.03, 0.04, 0.04, 0.04, 0.04, 0.56],
  point:       [0.03, 0.03, 1.32, 1.18, 1.38, 1.22, 1.42, 1.24, 0.03, 0.72, 0.24],
  fist:        [1.38, 1.25, 1.42, 1.28, 1.44, 1.28, 1.46, 1.28, 0.00, 0.96, 0.20],
  grip:        [0.98, 0.92, 1.02, 0.96, 1.06, 0.98, 1.10, 1.00, 0.03, 0.68, 0.36],
  wave:        [0.08, 0.08, 0.07, 0.07, 0.10, 0.10, 0.14, 0.14, 0.18, 0.10, 0.66],
  thumbs_up:   [1.40, 1.24, 1.44, 1.26, 1.45, 1.26, 1.46, 1.26, 0.00, -0.18, 0.92],
  tense_splay: [0.34, 0.42, 0.36, 0.44, 0.40, 0.46, 0.44, 0.48, 0.26, 0.20, 0.78],
  explain:     [0.14, 0.14, 0.18, 0.18, 0.26, 0.28, 0.34, 0.34, 0.13, 0.12, 0.60],
};

// =============================================================================
// 9. SEMI-REALISTIC ADULT 3D CHARACTER (`createRealCharV10`)
//    Standing height: ~1.78 m | Ratio: ~1:6.6 (adult human!)
//    Outfits: 'casual_outdoor' | 'driver_casual' | 'beach_swimmer'
//             'ranger911_classic' | 'ranger911_tactical' | 'ranger911_beach'
//    Exact 0.000000 mm X+Z 2-Bone Analytic Foot-Plant IK!
// =============================================================================
export function createRealCharV10(cfg = {}) {
  const skinHex = cfg.skinHex ?? 0xdab092;
  const aoHex = cfg.aoHex ?? 0x8a5b45;
  const outfit = cfg.outfit || (cfg.role === 'ranger911' ? 'ranger911_tactical' : 'casual_outdoor');
  const isRanger = cfg.role === 'ranger911' || outfit.startsWith('ranger911');
  const stubble = cfg.stubble ?? (isRanger ? 0.48 : 0.0);

  const irisHex = cfg.irisColor || (isRanger ? '#4a3728' : '#3d5f7d');
  const irisMidHex = cfg.irisLight || (isRanger ? '#6c513c' : '#658aa8');
  const limbalHex = cfg.limbalColor || (isRanger ? '#1f150e' : '#182633');
  const hairHex = cfg.hairHex ?? (isRanger ? 0x261f1b : 0x2d2219);
  const hairStyle = cfg.hairStyle || 'short_taper'; // 'short_taper' | 'textured_crop' | 'buzz'

  const isShortSleeve = outfit === 'beach_swimmer' || outfit === 'ranger911_beach';
  const isShorts = outfit === 'beach_swimmer' || outfit === 'ranger911_beach';
  const headgear = cfg.headgear || (
    outfit === 'ranger911_classic' ? 'helmet_911'
      : outfit === 'ranger911_tactical' ? 'tactical_helmet'
        : outfit === 'ranger911_beach' ? 'rescue_cap'
          : 'hair'
  );

  // Restrained, realistic Cycles-grade wardrobe palettes (NO neon candy saturation!)
  const defaultTop = outfit === 'ranger911_classic' ? 0x991b1b
    : outfit === 'ranger911_tactical' ? 0x8f1d21
      : outfit === 'ranger911_beach' ? 0xb42327
        : outfit === 'driver_casual' ? 0x334155
          : outfit === 'beach_swimmer' ? 0x1e3a5f
            : 0x2f433b; // muted olive-slate outdoor jacket/henley!
  const defaultBot = outfit === 'ranger911_classic' || outfit === 'ranger911_tactical' ? 0x1b222c
    : outfit === 'ranger911_beach' ? 0x1e293b
      : outfit === 'driver_casual' ? 0x6b6052 // muted khaki chino
        : outfit === 'beach_swimmer' ? 0x9a4a2a
          : 0x2a3b4e; // realistic dark indigo denim!

  const topHex = cfg.topHex ?? defaultTop;
  const sleeveHex = cfg.sleeveHex ?? (outfit === 'beach_swimmer' ? 0x26547c : topHex);
  const bottomHex = cfg.bottomHex ?? defaultBot;
  const innerTeeHex = cfg.innerTeeHex ?? 0xcfd5dc;
  const shoeHex = cfg.shoeHex ?? (isRanger ? 0x181b20 : 0x2d3238);
  const soleHex = cfg.soleHex ?? (isRanger ? 0x111317 : 0xd4d4d0);

  // Authentic matte skin PBR (ZERO shiny plastic AI glow!)
  const skinPbr = getSkinPbrSetV10();
  const headSkinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    bumpMap: skinPbr.bumpMap,
    bumpScale: 0.0011,
    roughnessMap: skinPbr.roughnessMap,
    roughness: 0.92, // multiplied by ~0.70 map -> ~0.64 matte natural skin!
    metalness: 0.0,
    sheen: 0.14,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xe6b49d),
    clearcoat: 0.0,
    envMapIntensity: 0.36,
  });
  const skinSolidMat = new THREE.MeshPhysicalMaterial({
    color: skinHex,
    bumpMap: skinPbr.bumpMap,
    bumpScale: 0.0010,
    roughnessMap: skinPbr.roughnessMap,
    roughness: 0.94,
    metalness: 0.0,
    sheen: 0.12,
    sheenRoughness: 0.80,
    sheenColor: new THREE.Color(0xe6b49d),
    envMapIntensity: 0.34,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).lerp(new THREE.Color(aoHex), 0.45),
    roughness: 0.78, envMapIntensity: 0.25,
  });

  const hairPbr = getHairPbrSetV10();
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: hairHex,
    bumpMap: hairPbr.bumpMap,
    bumpScale: 0.0018,
    roughnessMap: hairPbr.roughnessMap,
    roughness: 1.0, // * ~0.80 -> natural soft matte hair without sharp polygon glint!
    metalness: 0.0,
    sheen: 0.18,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(hairHex).lerp(new THREE.Color(0xcab9a8), 0.22),
    envMapIntensity: 0.28,
  });

  const topKind = isRanger ? 'ripstop' : outfit === 'beach_swimmer' ? 'neoprene' : 'twill';
  const botKind = isRanger ? 'ripstop' : outfit === 'casual_outdoor' ? 'denim' : outfit === 'beach_swimmer' ? 'neoprene' : 'twill';
  const topMat = realClothMatV10(topHex, topKind, { repeat: 8 });
  const topDarkMat = realClothMatV10(new THREE.Color(topHex).multiplyScalar(0.72), topKind, { repeat: 8 });
  const sleeveMat = realClothMatV10(sleeveHex, topKind, { repeat: 7 });
  const teeMat = realClothMatV10(innerTeeHex, 'knit', { repeat: 9 });
  const bottomMat = realClothMatV10(bottomHex, botKind, { repeat: 8 });
  const leatherMat = realClothMatV10(0x231d19, 'leather', { repeat: 4, roughness: 0.56 });
  const shoeMat = realClothMatV10(shoeHex, isRanger ? 'leather' : 'ripstop', { repeat: 4, roughness: isRanger ? 0.52 : 0.74 });
  const soleMat = pbrRubberMat(soleHex, { roughness: 0.84 });
  const steelMat = realBrushedMetalMatV10(0xcbd5e1, { roughness: 0.28, metalness: 0.88 });
  const brassMat = realBrushedMetalMatV10(0xc9a24b, { roughness: 0.26, metalness: 0.86 });
  const darkMetalMat = realBrushedMetalMatV10(0x272d36, { roughness: 0.36, metalness: 0.75 });
  const reflectLimeMat = new THREE.MeshStandardMaterial({
    color: 0xd4d840, roughness: 0.34, metalness: 0.25, emissive: 0xb8be28, emissiveIntensity: 0.06,
  });
  const reflectSilverMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6, roughness: 0.24, metalness: 0.65,
  });

  const root = new THREE.Group();

  // Ground contact AO discs (anchors weight realistically onto pavement/dirt/studio floor!)
  const aoMat = new THREE.MeshBasicMaterial({ map: CONTACT_AO_TEX, transparent: true, opacity: 0.42, depthWrite: false });
  const aoDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.68), aoMat);
  aoDisc.rotation.x = -Math.PI / 2; aoDisc.position.y = 0.005; root.add(aoDisc);

  const footAoLMat = new THREE.MeshBasicMaterial({ map: CONTACT_AO_TEX, transparent: true, opacity: 0.68, depthWrite: false });
  const footAoL = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.34), footAoLMat);
  footAoL.rotation.x = -Math.PI / 2; footAoL.position.set(-0.095, 0.007, 0.056); root.add(footAoL);

  const footAoRMat = new THREE.MeshBasicMaterial({ map: CONTACT_AO_TEX, transparent: true, opacity: 0.68, depthWrite: false });
  const footAoR = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.34), footAoRMat);
  footAoR.rotation.x = -Math.PI / 2; footAoR.position.set(0.095, 0.007, 0.056); root.add(footAoR);

  // EXACT ADULT SKELETON HEIGHT MATH:
  // 0.920 - 0.028 - 0.415 - 0.395 - 0.082 = 0.000000 m EXACT! (SOLE_H = 0.082 for measureFootIK!)
  const LEG_L1 = 0.415, LEG_L2 = 0.395, SOLE_H = 0.082, HIP_OFF_Y = -0.028;
  const STAND_PELVIS_Y = -HIP_OFF_Y + LEG_L1 + LEG_L2 + SOLE_H; // 0.920 m
  const ARM_L1 = 0.295, ARM_L2 = 0.268;

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.y = STAND_PELVIS_Y;
  root.add(pelvisPivot);

  // Realistic tailored adult pelvis / hips block
  const pelPts = [
    new THREE.Vector2(0.010, -0.092), new THREE.Vector2(0.148, -0.082),
    new THREE.Vector2(0.166, -0.005), new THREE.Vector2(0.156,  0.068),
    new THREE.Vector2(0.010,  0.075),
  ];
  const pelvisMesh = new THREE.Mesh(new THREE.LatheGeometry(pelPts, 28), bottomMat);
  pelvisMesh.scale.set(1.04, 1.0, 0.69);
  pelvisMesh.castShadow = true; pelvisMesh.receiveShadow = true;
  pelvisPivot.add(pelvisMesh);

  // Leather / tactical duty belt + brushed buckle + belt loops (or surf drawstring)
  if (outfit !== 'beach_swimmer') {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.016, 10, 32), isRanger ? pbrRubberMat(0x14171c, { roughness: 0.48 }) : leatherMat);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1.04, 0.70, 1.0); belt.position.y = 0.052;
    pelvisPivot.add(belt);
    const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.032, 0.014, 2, 0.003), isRanger ? brassMat : steelMat);
    buckle.position.set(0, 0.052, 0.112); pelvisPivot.add(buckle);
    for (const a of [-0.65, 0.65, -2.3, 2.3]) {
      const lp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.040, 0.010), bottomMat);
      lp.position.set(Math.sin(a) * 0.162, 0.052, Math.cos(a) * 0.111);
      lp.rotation.y = a; pelvisPivot.add(lp);
    }
    if (isRanger) {
      // Compact utility pouch on right hip
      const pouch = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.082, 0.036, 2, 0.006), realClothMatV10(0x14181f, 'ripstop'));
      pouch.position.set(0.168, 0.018, 0.018); pouch.castShadow = true; pelvisPivot.add(pouch);
    }
  } else {
    const wb = new THREE.Mesh(new THREE.TorusGeometry(0.154, 0.015, 8, 28), realClothMatV10(0x182536, 'neoprene'));
    wb.rotation.x = Math.PI / 2; wb.scale.set(1.04, 0.70, 1.0); wb.position.y = 0.052;
    pelvisPivot.add(wb);
  }

  // === REALISTIC ADULT TORSO (height 0.52 m, broad realistic shoulders 0.43 m!) ===
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.030;
  pelvisPivot.add(torsoPivot);

  const tPts = [
    new THREE.Vector2(0.010, 0.000),
    new THREE.Vector2(0.150, 0.006), // waist
    new THREE.Vector2(0.158, 0.115), // abdomen/obliques
    new THREE.Vector2(0.178, 0.245), // lower ribcage
    new THREE.Vector2(0.204, 0.375), // adult chest/lat spread
    new THREE.Vector2(0.210, 0.440), // deltoid shelf
    new THREE.Vector2(0.148, 0.492), // natural sloped trapezius
    new THREE.Vector2(0.072, 0.518), // collar root
    new THREE.Vector2(0.010, 0.518),
  ];
  const torsoGeo = new THREE.LatheGeometry(tPts, 38);
  const tp = torsoGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    let x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
    z *= 0.62;
    if (z > 0 && y > 0.24 && y < 0.46) {
      const k = Math.sin(((y - 0.24) / 0.22) * Math.PI);
      z += k * 0.019 * (1 - Math.min(1, Math.abs(x) / 0.21) * 0.32);
    }
    // Natural thoracic spine & lumbar curve in back
    if (z < 0 && y > 0.05 && y < 0.25) {
      z += Math.sin(((y - 0.05) / 0.20) * Math.PI) * 0.011;
    }
    if (z < 0 && y > 0.28 && y < 0.47) {
      z -= Math.sin(((y - 0.28) / 0.19) * Math.PI) * 0.009;
    }
    // Subtle realistic cloth-drape fold waves near waist
    if (y > 0.02 && y < 0.14) {
      const fold = Math.sin(Math.atan2(z, x) * 7.0 + y * 24.0) * 0.0022 * (1 - (y - 0.02) / 0.12);
      x += Math.sign(x || 1) * fold;
      z += Math.sign(z || 1) * fold * 0.6;
    }
    tp.setXYZ(i, x, y, z);
  }
  torsoGeo.computeVertexNormals();
  const torsoMesh = new THREE.Mesh(torsoGeo, topMat);
  torsoMesh.castShadow = true; torsoMesh.receiveShadow = true;
  torsoPivot.add(torsoMesh);

  // Helper computing exact curved front Z of torsoMesh at any (x, y) -> ZERO chest clipping!
  function getTorsoFrontZ(x, y) {
    let r = 0.150;
    for (let k = 0; k < tPts.length - 1; k++) {
      const a = tPts[k], b = tPts[k + 1];
      if (y >= a.y && y <= b.y) {
        const u = (b.y - a.y) > 1e-5 ? (y - a.y) / (b.y - a.y) : 0;
        r = lerp(a.x, b.x, u);
        break;
      }
    }
    const zBase = Math.sqrt(Math.max(0.0001, r * r - x * x)) * 0.62;
    let pec = 0;
    if (y > 0.24 && y < 0.46) {
      pec = Math.sin(((y - 0.24) / 0.22) * Math.PI) * 0.019 * (1 - Math.min(1, Math.abs(x) / 0.21) * 0.32);
    }
    return zBase + pec;
  }

  function makeTorsoFittedStrip(xCenter, width, yBot, yTop, zLift, thickness, mat, segY = 18) {
    const geo = new THREE.BoxGeometry(width, yTop - yBot, thickness, 4, segY, 1);
    const p = geo.attributes.position;
    const yMid = (yBot + yTop) * 0.5;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i);
      const wy = yMid + ly;
      const wx = xCenter + lx;
      const fz = getTorsoFrontZ(wx, Math.max(0.006, Math.min(0.505, wy)));
      p.setXYZ(i, wx, wy, fz + zLift + lz);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  // Tailored jacket/shirt bottom hem wrapping slightly over waistband
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.153, 0.012, 8, 32), topDarkMat);
  hem.rotation.x = Math.PI / 2; hem.scale.set(1.01, 0.64, 1.0); hem.position.y = 0.014;
  torsoPivot.add(hem);

  // Subtle tucked shoulder blend pads (natural sloped tailored jacket — NOT football pads!)
  for (const sx of [-1, 1]) {
    const shPad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), sleeveMat);
    shPad.scale.set(0.92, 0.86, 0.84);
    shPad.position.set(sx * 0.176, 0.426, -0.002);
    shPad.rotation.z = sx * -0.26;
    shPad.castShadow = true; torsoPivot.add(shPad);
  }

  // Tailored 3D Outfit Details fitted smoothly onto exact curved chest surface!
  if (isRanger) {
    // High standing rescue zip collar
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.079, 0.046, 26, 1, true), topDarkMat);
    col.material = col.material.clone(); col.material.side = THREE.DoubleSide;
    col.position.set(0, 0.520, 0.002); torsoPivot.add(col);
    const colRim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.0085, 8, 26), topDarkMat);
    colRim.rotation.x = Math.PI / 2; colRim.position.set(0, 0.542, 0.002); torsoPivot.add(colRim);

    // Seamless curved storm-flap center zipper placket hugging full chest!
    torsoPivot.add(makeTorsoFittedStrip(0, 0.030, 0.018, 0.502, 0.005, 0.010, topDarkMat, 20));
    const zPull = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.025, 0.009, 1, 0.002), steelMat);
    zPull.position.set(0, 0.468, getTorsoFrontZ(0, 0.468) + 0.013); torsoPivot.add(zPull);

    // Realistic triple-stripe NFPA reflective silver-lime turnout/SAR bands
    const bands = outfit === 'ranger911_beach' ? [[0.14, 0.162]] : [[0.10, 0.158], [0.22, 0.175]];
    for (const [by, rad] of bands) {
      const bOut = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.014, 8, 36), reflectLimeMat);
      bOut.rotation.x = Math.PI / 2; bOut.scale.set(1.0, 0.64, 1.0); bOut.position.y = by;
      const bIn = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.002, 0.006, 6, 36), reflectSilverMat);
      bIn.rotation.x = Math.PI / 2; bIn.scale.set(1.0, 0.64, 1.0); bIn.position.y = by;
      torsoPivot.add(bOut, bIn);
    }

    // Tactical chest utility pockets positioned cleanly on curved front Z
    if (outfit !== 'ranger911_beach') {
      for (const sx of [-1, 1]) {
        const py = 0.302, px = sx * 0.092;
        const pk = new THREE.Mesh(new RoundedBoxGeometry(0.082, 0.068, 0.016, 2, 0.004), topDarkMat);
        pk.position.set(px, py, getTorsoFrontZ(px, py) + 0.005); pk.rotation.y = sx * 0.28; pk.castShadow = true;
        const flap = new THREE.Mesh(new RoundedBoxGeometry(0.086, 0.020, 0.009, 2, 0.003), topMat);
        flap.position.set(0, 0.026, 0.007); pk.add(flap);
        torsoPivot.add(pk);
      }
    }

    // Embroidered-style matte "RANGER 911" chest patch
    const bBlk = new THREE.Mesh(new RoundedBoxGeometry(0.100, 0.046, 0.010, 2, 0.003), realClothMatV10(0x11161f, 'ripstop'));
    bBlk.position.set(0.088, 0.396, getTorsoFrontZ(0.088, 0.396) + 0.004); bBlk.rotation.y = 0.28;
    const bFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.092, 0.040),
      new THREE.MeshStandardMaterial({ map: makeBadgeTexV10('#11161f', '#eab308', '#ca8a04', 'RANGER', '911'), roughness: 0.55 })
    );
    bFace.position.z = 0.006; bBlk.add(bFace); torsoPivot.add(bBlk);

    // US EMS / Rescue Cross patch
    const crBlk = new THREE.Mesh(new RoundedBoxGeometry(0.050, 0.050, 0.009, 2, 0.005), realClothMatV10(0xeef2f6, 'twill'));
    crBlk.position.set(-0.088, 0.396, getTorsoFrontZ(-0.088, 0.396) + 0.004); crBlk.rotation.y = -0.28;
    const crH = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.010, 0.004), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 }));
    const crV = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.030, 0.004), crH.material);
    crH.position.z = crV.position.z = 0.005; crBlk.add(crH, crV); torsoPivot.add(crBlk);

    // Shoulder PTT walkie-talkie + metal antenna
    const radio = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.074, 0.028, 2, 0.006), pbrRubberMat(0x141820, { roughness: 0.48 }));
    radio.position.set(-0.136, 0.464, 0.068); radio.rotation.set(-0.24, -0.32, 0.16);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 8), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    led.position.set(0.012, 0.022, 0.014); radio.add(led);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0036, 0.11, 6), darkMetalMat);
    ant.position.set(-0.010, 0.086, 0); radio.add(ant);
    torsoPivot.add(radio);

    if (outfit === 'ranger911_beach') {
      const lan = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.056, 0.515, 0.048), new THREE.Vector3(-0.036, 0.415, 0.146),
        new THREE.Vector3( 0.000, 0.340, 0.156), new THREE.Vector3( 0.036, 0.415, 0.146),
        new THREE.Vector3( 0.056, 0.515, 0.048),
      ]);
      torsoPivot.add(new THREE.Mesh(new THREE.TubeGeometry(lan, 18, 0.0036, 6, false), realClothMatV10(0x14171c, 'twill')));
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.024, 12), steelMat);
      wh.rotation.z = Math.PI / 2; wh.position.set(0, 0.332, 0.160); torsoPivot.add(wh);
    }
  } else if (outfit === 'driver_casual' || outfit === 'casual_outdoor') {
    // Seamless curved inner knit crew tee + crisp open jacket front plackets (ZERO clipping!)
    torsoPivot.add(makeTorsoFittedStrip(0, 0.072, 0.018, 0.500, 0.0055, 0.007, teeMat, 26));
    const teeCol = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.010, 8, 24), teeMat);
    teeCol.rotation.x = Math.PI / 2 + 0.14; teeCol.position.set(0, 0.506, 0.007); torsoPivot.add(teeCol);

    for (const sx of [-1, 1]) {
      torsoPivot.add(makeTorsoFittedStrip(sx * 0.044, 0.020, 0.016, 0.496, 0.0105, 0.011, topDarkMat, 26));
      const lapel = new THREE.Mesh(new RoundedBoxGeometry(0.038, 0.082, 0.010, 2, 0.003), topMat);
      lapel.position.set(sx * 0.058, 0.474, getTorsoFrontZ(sx * 0.058, 0.474) + 0.008);
      lapel.rotation.set(-0.36, sx * 0.36, sx * -0.14); torsoPivot.add(lapel);
      if (outfit === 'casual_outdoor' && sx === 1) {
        const pk = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.064, 0.010, 2, 0.003), topDarkMat);
        pk.position.set(0.098, 0.342, getTorsoFrontZ(0.098, 0.342) + 0.004); pk.rotation.y = 0.32; torsoPivot.add(pk);
      }
      const sp = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.088, 0.009, 1, 0.002), topDarkMat);
      sp.position.set(sx * 0.112, 0.125, getTorsoFrontZ(sx * 0.112, 0.125) + 0.004); sp.rotation.set(0, sx * 0.52, sx * 0.18); torsoPivot.add(sp);
    }
    const cBack = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 10, 24, Math.PI * 1.42), topDarkMat);
    cBack.rotation.x = Math.PI / 2 + 0.08; cBack.rotation.z = Math.PI * 0.79;
    cBack.position.set(0, 0.514, -0.004); torsoPivot.add(cBack);
  } else {
    const cRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 24), topDarkMat);
    cRing.rotation.x = Math.PI / 2 + 0.10; cRing.position.set(0, 0.512, 0.004); torsoPivot.add(cRing);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.194, 0.012, 8, 32), realClothMatV10(0xdce6f0, 'neoprene'));
    stripe.rotation.x = Math.PI / 2; stripe.scale.set(1.0, 0.68, 1.0); stripe.position.y = 0.31;
    torsoPivot.add(stripe);
  }

  // === 2-JOINT ARTICULATED NECK (realistic chin tuck & natural adult head lean!) ===
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.514, 0.002);
  torsoPivot.add(neckPivot);

  const neckPts = [
    new THREE.Vector2(0.063, -0.010),
    new THREE.Vector2(0.056,  0.032),
    new THREE.Vector2(0.053,  0.082),
    new THREE.Vector2(0.055,  0.118),
  ];
  const neckMesh = new THREE.Mesh(new THREE.LatheGeometry(neckPts, 24), skinSolidMat);
  neckMesh.scale.set(0.96, 1.0, 1.04);
  neckMesh.rotation.x = 0.05;
  neckMesh.castShadow = true; neckMesh.receiveShadow = true;
  neckPivot.add(neckMesh);

  // Subtle Adam's apple + sternocleidomastoid contour
  const adam = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), skinSolidMat);
  adam.scale.set(0.8, 0.7, 0.65); adam.position.set(0, 0.052, 0.052);
  neckPivot.add(adam);

  // === CHISELED REALISTIC ADULT HEAD (NO 1:4 Pixar bobblehead!) ===
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.152, 0.008);
  const headScale = cfg.headScale ?? 1.00; // exact ~1:6.6 adult human proportion!
  headPivot.scale.setScalar(headScale);
  neckPivot.add(headPivot);

  const headGeo = buildRealAdultHeadGeo(skinHex, aoHex, stubble);
  const headMesh = new THREE.Mesh(headGeo, headSkinMat);
  headMesh.castShadow = true; headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Realistic multi-part adult ears (spanning brow to nose base: ~0.056 m tall)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(sx * 0.090, -0.008, -0.008);
    ear.rotation.set(0.04, sx * 0.24, sx * -0.08);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), skinSolidMat);
    outer.scale.set(0.36, 1.15, 0.68); outer.castShadow = true;
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), earInnerMat);
    inner.scale.set(0.28, 0.82, 0.46); inner.position.set(sx * 0.0038, -0.001, 0.005);
    const helix = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0036, 6, 16, Math.PI * 1.35), skinSolidMat);
    helix.rotation.y = Math.PI / 2; helix.rotation.z = -0.4; helix.scale.set(0.75, 1.18, 0.8);
    helix.position.set(sx * 0.002, 0.001, -0.001);
    ear.add(outer, inner, helix);
    headPivot.add(ear);
  }

  // === NATURAL ADULT EYES (R = 0.0175 m — deep-set, realistic white sclera, calm!) ===
  const irisTex = makeRealIrisTexV10(irisHex, irisMidHex, limbalHex);
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xeeeff2, // natural muted off-white (NEVER glowing #ffffff cartoon!)
    roughness: 0.16, metalness: 0.0,
    clearcoat: 0.55, clearcoatRoughness: 0.08, envMapIntensity: 0.35,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    map: irisTex, roughness: 0.28, metalness: 0.0, envMapIntensity: 0.16,
  });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.65 });
  const caruncleMat = new THREE.MeshStandardMaterial({ color: 0xb97c74, roughness: 0.45 });
  const lidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(skinHex).lerp(new THREE.Color(aoHex), 0.06),
    bumpMap: skinPbr.bumpMap, bumpScale: 0.0005,
    roughness: 0.72, sheen: 0.08, envMapIntensity: 0.30,
  });

  function makeAdultEye(side) {
    const eg = new THREE.Group();
    eg.position.set(side * 0.033, 0.006, 0.0815);
    eg.rotation.y = side * 0.14;
    eg.scale.set(1.06, 0.94, 0.96);

    const R_EYE = 0.0170;
    const ball = new THREE.Group();
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(R_EYE, 24, 18), scleraMat));

    // Realistic adult iris cap (TH = 0.56 rad -> ~50% width, clear white sclera on sides!)
    const R_IRIS = R_EYE + 0.0006;
    const TH = 0.56;
    const MXY = R_IRIS * Math.sin(TH);
    const irisGeo = new THREE.SphereGeometry(R_IRIS, 28, 10, 0, Math.PI * 2, 0, TH);
    irisGeo.rotateX(Math.PI / 2);
    const ip = irisGeo.attributes.position, iu = irisGeo.attributes.uv;
    for (let vi = 0; vi < ip.count; vi++) {
      iu.setXY(vi, 0.5 + ip.getX(vi) / (2 * MXY), 0.5 + ip.getY(vi) / (2 * MXY));
    }
    iu.needsUpdate = true;
    ball.add(new THREE.Mesh(irisGeo, irisMat));
    eg.add(ball);

    // Subtle tear-duct inner corner dot
    const tear = new THREE.Mesh(new THREE.SphereGeometry(0.0020, 8, 6), caruncleMat);
    tear.position.set(-side * 0.0138, -0.0008, 0.010);
    eg.add(tear);

    // Upper eyelid shell + subtle natural lash line (no harsh low-res self-shadow blob!)
    const upLid = new THREE.Group();
    const upCap = new THREE.Mesh(
      new THREE.SphereGeometry(R_EYE + 0.0018, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      lidMat
    );
    upCap.castShadow = false; upLid.add(upCap);
    const lPts = [];
    for (let k = 0; k <= 8; k++) {
      const a = lerp(-Math.PI * 0.42, Math.PI * 0.42, k / 8);
      lPts.push(new THREE.Vector3(Math.sin(a) * (R_EYE + 0.0022), 0.0002, Math.cos(a) * (R_EYE + 0.0022)));
    }
    upLid.add(new THREE.Mesh(makeTaperedArcGeo(lPts, 0.0014, 10, 0.65), lashMat));
    eg.add(upLid);

    // Lower eyelid shell
    const loLid = new THREE.Group();
    const loCap = new THREE.Mesh(
      new THREE.SphereGeometry(R_EYE + 0.0015, 22, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
      lidMat
    );
    loCap.castShadow = false; loLid.add(loCap);
    eg.add(loLid);

    headPivot.add(eg);
    return { eg, ball, upLid, loLid };
  }
  const eyeL = makeAdultEye(-1);
  const eyeR = makeAdultEye(1);

  // === TEXTURED SCULPTED ADULT EYEBROWS (Straight-Arch Natural Masculine!) ===
  function makeAdultBrow(side) {
    const bg = new THREE.Group();
    bg.position.set(side * 0.033, 0.031, 0.0975);
    bg.rotation.y = side * 0.17;
    const pts = [
      new THREE.Vector3(-side * 0.022, -0.0008,  0.004),
      new THREE.Vector3( 0.003 * side,  0.0028,  0.005),
      new THREE.Vector3( side * 0.023, -0.0024, -0.004),
    ];
    const bm = new THREE.Mesh(makeTaperedArcGeo(pts, 0.0065, 12, 0.48), hairMat);
    bm.castShadow = false; bg.add(bm);
    headPivot.add(bg);
    return bg;
  }
  const browL = makeAdultBrow(-1);
  const browR = makeAdultBrow(1);

  // Dynamic forehead worry lines (subtle crease appearing ONLY during panic/wince!)
  const furrowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).lerp(new THREE.Color(aoHex), 0.24),
    roughness: 0.88, transparent: true, opacity: 0.0,
  });
  const furrows = [];
  for (const fy of [0.052, 0.062]) {
    const fPts = [
      new THREE.Vector3(-0.026, fy - 0.0012, 0.092),
      new THREE.Vector3( 0.000, fy + 0.0012, 0.097),
      new THREE.Vector3( 0.026, fy - 0.0012, 0.092),
    ];
    const fm = new THREE.Mesh(makeTaperedArcGeo(fPts, 0.0009, 10, 0.38), furrowMat);
    fm.visible = false; headPivot.add(fm); furrows.push(fm);
  }

  // === RESTRAINED NATURAL ADULT LIPS & MOUTH (Flush on muzzle — NO sunken slot!) ===
  const mouthGrp = new THREE.Group();
  mouthGrp.position.set(0, -0.066, 0.0955);
  headPivot.add(mouthGrp);

  const lipUpMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).lerp(new THREE.Color(0x6e3a32), 0.40),
    roughness: 0.64, envMapIntensity: 0.20,
  });
  const lipLoMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).lerp(new THREE.Color(0x884c42), 0.34),
    roughness: 0.58, envMapIntensity: 0.22,
  });
  const cavityMat = new THREE.MeshStandardMaterial({ color: 0x2a0f14, roughness: 0.92 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xece8df, roughness: 0.34 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xb35d64, roughness: 0.58 });

  const lipUp = makeDynamicLipV10(lipUpMat, 16, 6);
  const lipLo = makeDynamicLipV10(lipLoMat, 16, 6);
  mouthGrp.add(lipUp.mesh, lipLo.mesh);

  function makeCurvedOval(rx, ry, zBias, curveK = 5.8) {
    const g = new THREE.CircleGeometry(1.0, 22);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i) * rx, vy = p.getY(i) * ry;
      p.setXYZ(i, vx, vy, zBias - vx * vx * curveK);
    }
    g.computeVertexNormals();
    return g;
  }
  const mCavity = new THREE.Mesh(makeCurvedOval(0.025, 0.011, 0.0018), cavityMat);
  const mTeethUp = new THREE.Mesh(makeCurvedOval(0.020, 0.0040, 0.0030), toothMat);
  const mTeethLo = new THREE.Mesh(makeCurvedOval(0.018, 0.0034, 0.0027), toothMat);
  const mTongue = new THREE.Mesh(makeCurvedOval(0.014, 0.0042, 0.0028), tongueMat);
  mouthGrp.add(mCavity, mTeethUp, mTeethLo, mTongue);

  // Subtle realistic sweatdrop bead (NOT oversized anime teardrop!)
  const swPts = [
    new THREE.Vector2(0.0005, -0.008), new THREE.Vector2(0.0048, -0.005),
    new THREE.Vector2(0.0052, -0.001), new THREE.Vector2(0.0025,  0.005),
    new THREE.Vector2(0.0003,  0.011),
  ];
  const sweatMesh = new THREE.Mesh(
    new THREE.LatheGeometry(swPts, 12),
    pbrWaterMat(0xdbeafe, { opacity: 0.78 })
  );
  sweatMesh.visible = false;
  headPivot.add(sweatMesh);

  // === CLEAN ADULT HAIR MASS + DIRECTIONAL TAPERED LOCKS (Zero Disney Pancakes!) ===
  const skullHairGeo = new THREE.SphereGeometry(0.100, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.45);
  skullHairGeo.scale(0.97, 1.24, 1.12);
  const baseCap = new THREE.Mesh(skullHairGeo, hairMat);
  baseCap.position.set(0, 0.022, -0.014); baseCap.rotation.x = -0.34;
  baseCap.castShadow = true; headPivot.add(baseCap);

  // Back/nape realistic short fade centered STRICTLY on -Z (phi = 1.5*PI!)
  const napeGeo = new THREE.SphereGeometry(0.097, 26, 16, Math.PI * 1.12, Math.PI * 0.76, Math.PI * 0.22, Math.PI * 0.58);
  napeGeo.scale(0.95, 1.20, 1.12);
  const napeCap = new THREE.Mesh(napeGeo, hairMat);
  napeCap.position.set(0, 0.004, -0.010); headPivot.add(napeCap);

  // Crisp adult tapered sideburns flush beside ears
  for (const sx of [-1, 1]) {
    const sb = new THREE.Mesh(makeHairLockGeo([
      new THREE.Vector3(sx * 0.089, 0.068, 0.018),
      new THREE.Vector3(sx * 0.091, 0.032, 0.015),
      new THREE.Vector3(sx * 0.088, 0.002, 0.010),
    ], 0.011, 0.006, 8), hairMat);
    headPivot.add(sb);
  }

  // Secondary hair group (also supports static-electricity standing-up hair via `staticAmt` for Lightning Storm Ep!)
  const hairBounceGrp = new THREE.Group();
  headPivot.add(hairBounceGrp);
  const staticStrands = [];

  if (headgear === 'hair' && hairStyle !== 'buzz') {
    const locks = [
      // Clean high masculine hairline base bridges
      { pts: [[-0.080, 0.092, 0.030], [-0.028, 0.116, 0.082], [0.036, 0.112, 0.088], [0.084, 0.084, 0.044]], w: 0.034, t: 0.015 },
      { pts: [[-0.082, 0.110, 0.002], [-0.030, 0.132, 0.062], [0.032, 0.128, 0.072], [0.082, 0.100, 0.024]], w: 0.036, t: 0.015 },
      // Natural side-part short textured top locks
      { pts: [[-0.056, 0.124, 0.004], [-0.018, 0.140, 0.056], [0.036, 0.126, 0.092], [0.076, 0.088, 0.076]], w: 0.025, t: 0.012 },
      { pts: [[-0.026, 0.134, -0.012], [0.016, 0.144, 0.048], [0.064, 0.118, 0.080], [0.090, 0.076, 0.056]], w: 0.024, t: 0.012 },
      { pts: [[-0.068, 0.112, 0.024], [-0.040, 0.124, 0.074], [0.004, 0.106, 0.098], [0.042, 0.082, 0.090]], w: 0.020, t: 0.010 },
      { pts: [[-0.074, 0.102, 0.036], [-0.062, 0.100, 0.078], [-0.032, 0.084, 0.094], [-0.010, 0.072, 0.094]], w: 0.017, t: 0.009 },
      { pts: [[0.000, 0.136, -0.028], [0.004, 0.148, 0.024], [0.026, 0.136, 0.076], [0.062, 0.102, 0.090]], w: 0.028, t: 0.013 },
      { pts: [[-0.048, 0.130, -0.040], [-0.068, 0.132, 0.014], [-0.056, 0.116, 0.068], [-0.018, 0.094, 0.094]], w: 0.024, t: 0.011 },
      { pts: [[0.048, 0.128, -0.040], [0.076, 0.124, 0.016], [0.094, 0.092, 0.040], [0.095, 0.048, 0.020]], w: 0.022, t: 0.010 },
      // Close-cropped temple & back taper locks
      { pts: [[-0.064, 0.112, -0.058], [-0.094, 0.082, -0.014], [-0.097, 0.036, -0.008], [-0.090, -0.012, -0.020]], w: 0.022, t: 0.010 },
      { pts: [[ 0.064, 0.112, -0.058], [ 0.094, 0.082, -0.014], [ 0.097, 0.036, -0.008], [ 0.090, -0.012, -0.020]], w: 0.022, t: 0.010 },
      { pts: [[ 0.000, 0.134, -0.056], [ 0.000, 0.112, -0.108], [ 0.000, 0.045, -0.118], [ 0.000, -0.036, -0.100]], w: 0.034, t: 0.014 },
      { pts: [[-0.042, 0.124, -0.056], [-0.064, 0.096, -0.100], [-0.070, 0.032, -0.108], [-0.058, -0.034, -0.088]], w: 0.026, t: 0.012 },
      { pts: [[ 0.042, 0.124, -0.056], [ 0.064, 0.096, -0.100], [ 0.070, 0.032, -0.108], [ 0.058, -0.034, -0.088]], w: 0.026, t: 0.012 },
    ];
    for (const lk of locks) {
      const m = new THREE.Mesh(
        makeHairLockGeo(lk.pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), lk.w, lk.t, 10),
        hairMat
      );
      m.castShadow = true; hairBounceGrp.add(m);
    }

    // Fine realistic static-charge crown flyaways (gently arched & thin, never stiff spikes!)
    const sRnd = makeRng(9117);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + sRnd() * 0.25;
      const rr = 0.015 + sRnd() * 0.068;
      const sx = Math.cos(a) * rr * 0.92;
      const sz = Math.sin(a) * rr * 1.04 - 0.010;
      const sy = 0.125 - (rr * rr) * 2.6;
      const sg = new THREE.Group();
      sg.position.set(sx, sy, sz);
      const len = 0.036 + sRnd() * 0.036;
      const swayX = (sRnd() - 0.5) * 0.018;
      const swayZ = (sRnd() - 0.5) * 0.018;
      const sp = new THREE.Mesh(
        makeTaperedArcGeo([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(sx * 0.22 + swayX * 0.4, len * 0.52, sz * 0.22 + swayZ * 0.4),
          new THREE.Vector3(sx * 0.62 + swayX, len, sz * 0.62 + swayZ),
        ], 0.0014, 7, 0.8),
        hairMat
      );
      sg.add(sp);
      sg.visible = false;
      headPivot.add(sg);
      staticStrands.push({ sg, baseA: a, phase: sRnd() * 6.28 });
    }
  } else if (headgear === 'rescue_cap') {
    const capGrp = new THREE.Group();
    capGrp.position.set(0, 0.068, -0.008); capGrp.rotation.x = -0.14;
    const capMat = realClothMatV10(0xa31c21, 'ripstop', { repeat: 5 });
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.105, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.50), capMat);
    crown.scale.set(0.98, 1.12, 1.16); crown.castShadow = true; capGrp.add(crown);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.101, 0.0042, 8, 32), reflectLimeMat);
    trim.rotation.x = Math.PI / 2; trim.scale.set(0.98, 1.14, 1.0); trim.position.y = 0.008; capGrp.add(trim);
    const billGeo = new THREE.CylinderGeometry(0.104, 0.112, 0.008, 24, 1, false, -Math.PI * 0.30, Math.PI * 0.60);
    billGeo.scale(0.98, 1.0, 1.50);
    const bill = new THREE.Mesh(billGeo, realClothMatV10(0x7f161a, 'twill', { repeat: 4 }));
    bill.position.set(0, 0.002, 0.038); bill.castShadow = true; capGrp.add(bill);
    const shBlk = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.044, 0.011, 2, 0.004), brassMat);
    shBlk.position.set(0, 0.060, 0.110); shBlk.rotation.x = -0.30;
    const shFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.060, 0.036),
      new THREE.MeshStandardMaterial({ map: makeBadgeTexV10('#fef9c3', '#881317', '#92400e', '911'), roughness: 0.34 })
    );
    shFace.position.z = 0.0065; shBlk.add(shFace); capGrp.add(shBlk);
    headPivot.add(capGrp);
  } else if (headgear === 'tactical_helmet' || headgear === 'helmet_911') {
    const isTac = headgear === 'tactical_helmet';
    const hMat = isTac
      ? new THREE.MeshPhysicalMaterial({ color: 0x991b1b, roughness: 0.34, metalness: 0.10, clearcoat: 0.32, clearcoatRoughness: 0.28 })
      : pbrClearcoatMat(0xb01e23, { roughness: 0.18, metalness: 0.16, clearcoat: 0.85 });
    const hGrp = new THREE.Group();
    hGrp.position.set(0, 0.062, -0.006);
    hGrp.rotation.x = -0.08;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.112, 34, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), hMat);
    dome.scale.set(0.99, 1.12, 1.16); dome.castShadow = true; hGrp.add(dome);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.112, isTac ? 0.009 : 0.014, 10, 36), isTac ? darkMetalMat : hMat);
    brim.rotation.x = Math.PI / 2; brim.scale.set(1.01, 1.19, 0.52); brim.position.set(0, 0.004, -0.006); hGrp.add(brim);

    if (!isTac) {
      const crest = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.048, 0.175, 2, 0.007), hMat);
      crest.position.set(0, 0.112, -0.010); hGrp.add(crest);
    } else {
      // Tactical SAR reflective band + side headlamp mount + clear raised visor shield!
      const sBand = new THREE.Mesh(new THREE.TorusGeometry(0.111, 0.0055, 6, 36), reflectLimeMat);
      sBand.rotation.x = Math.PI / 2; sBand.scale.set(1.0, 1.16, 1.0); sBand.position.set(0, 0.028, -0.004); hGrp.add(sBand);
      const lamp = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.022, 0.024, 2, 0.004), darkMetalMat);
      lamp.position.set(0.098, 0.036, 0.046); lamp.rotation.y = 0.52;
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.004, 12), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
      lens.rotation.x = Math.PI / 2; lens.position.z = 0.012; lamp.add(lens);
      hGrp.add(lamp);
      // Tinted raised polycarb rescue goggles resting cleanly above forehead
      const visMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.08, metalness: 0.35, clearcoat: 1.0, transparent: true, opacity: 0.82 });
      const visGeo = new THREE.CylinderGeometry(0.118, 0.118, 0.036, 22, 1, true, -Math.PI * 0.28, Math.PI * 0.56);
      const vis = new THREE.Mesh(visGeo, visMat);
      vis.position.set(0, 0.032, 0.018); vis.rotation.x = -0.18; hGrp.add(vis);
      // Chin strap anchoring cleanly along cheeks
      const stCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.096, 0.002, 0.002), new THREE.Vector3(-0.082, -0.086, 0.020),
        new THREE.Vector3( 0.000, -0.168, 0.032), new THREE.Vector3( 0.082, -0.086, 0.020),
        new THREE.Vector3( 0.096, 0.002, 0.002),
      ]);
      hGrp.add(new THREE.Mesh(new THREE.TubeGeometry(stCurve, 18, 0.0038, 6, false), pbrRubberMat(0x181c22)));
    }

    // Crisp embossed brass "911" front shield
    const shBlk = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.056, 0.012, 2, 0.004), brassMat);
    shBlk.position.set(0, isTac ? 0.082 : 0.068, 0.118); shBlk.rotation.x = isTac ? -0.44 : -0.26;
    const shFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.058, 0.046),
      new THREE.MeshStandardMaterial({ map: makeBadgeTexV10('#fef9c3', '#881317', '#92400e', '911'), roughness: 0.30 })
    );
    shFace.position.z = 0.007; shBlk.add(shFace); hGrp.add(shBlk);
    headPivot.add(hGrp);
  }

  // === REALISTIC TAPERED ARMS + FULL 5-FINGER ARTICULATED HANDS! ===
  const upArmPts = [
    new THREE.Vector2(0.046, -ARM_L1),
    new THREE.Vector2(0.054, -ARM_L1 * 0.62), new THREE.Vector2(0.060, -ARM_L1 * 0.28),
    new THREE.Vector2(0.064,  0.000),
  ];
  const upArmGeo = new THREE.LatheGeometry(upArmPts, 20);
  const loArmPts = [
    new THREE.Vector2(0.032, -ARM_L2),
    new THREE.Vector2(0.040, -ARM_L2 * 0.64), new THREE.Vector2(0.048, -ARM_L2 * 0.22),
    new THREE.Vector2(0.046,  0.000),
  ];
  const loArmGeo = new THREE.LatheGeometry(loArmPts, 20);

  const useGloves = cfg.gloves ?? (outfit === 'ranger911_tactical' || outfit === 'ranger911_classic');
  const handMat = useGloves ? realClothMatV10(cfg.gloveHex ?? 0x1b2028, 'leather', { roughness: 0.62 }) : skinSolidMat;

  function makeAdultArm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.200, 0.426, -0.002);

    if (isShortSleeve) {
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.065, 0.165, 22), sleeveMat);
      slv.position.y = -0.076; slv.castShadow = true; sh.add(slv);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.006, 8, 22), isRanger ? reflectLimeMat : topDarkMat);
      cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.156; sh.add(cuff);
      const up = new THREE.Mesh(upArmGeo, skinSolidMat);
      up.castShadow = true; up.receiveShadow = true; sh.add(up);
    } else {
      const up = new THREE.Mesh(upArmGeo, sleeveMat);
      up.scale.set(1.10, 1.0, 1.10); up.castShadow = true; up.receiveShadow = true; sh.add(up);
    }

    const el = new THREE.Group(); el.position.y = -ARM_L1; sh.add(el);
    const elMat = isShortSleeve ? skinSolidMat : sleeveMat;
    const elSphere = new THREE.Mesh(new THREE.SphereGeometry(isShortSleeve ? 0.046 : 0.0506, 16, 12), elMat);
    el.add(elSphere);
    const lo = new THREE.Mesh(loArmGeo, elMat);
    if (!isShortSleeve) lo.scale.set(1.10, 1.0, 1.10);
    lo.castShadow = true; lo.receiveShadow = true; el.add(lo);

    if (!isShortSleeve) {
      // Crisp tailored sleeve cuff + reflective strip for Ranger 911
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 8, 20), topDarkMat);
      cuff.rotation.x = Math.PI / 2; cuff.position.y = -ARM_L2 + 0.012; el.add(cuff);
      if (isRanger) {
        const rb = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.008, 6, 20), reflectLimeMat);
        rb.rotation.x = Math.PI / 2; rb.position.y = -ARM_L2 + 0.046; el.add(rb);
      }
    }

    // Subtle matte steel wristwatch on left wrist
    if (side === -1 && !useGloves) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.005, 8, 18), pbrRubberMat(0x161a20));
      band.rotation.x = Math.PI / 2; band.position.y = -ARM_L2 + 0.032; el.add(band);
      const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.007, 14), darkMetalMat);
      caseM.rotation.z = Math.PI / 2; caseM.position.set(-0.034, -ARM_L2 + 0.032, 0.003); el.add(caseM);
    }

    // FULL 5-FINGER ARTICULATED ANATOMICAL HAND!
    const hand = new THREE.Group();
    hand.position.y = -ARM_L2;
    el.add(hand);

    // Wrist bridge
    const wr = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), handMat);
    wr.scale.set(1.05, 0.72, 0.68); hand.add(wr);

    // Sculpted palm (slight taper from wrist to knuckles)
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.078, 0.028, 3, 0.010), handMat);
    palm.position.set(0, -0.040, 0); palm.castShadow = true; hand.add(palm);

    // 4 articulated 2-segment tapered fingers: index (closest to -side thumb!), middle, ring, pinky
    const fSpecs = [
      { name: 'idx', ox: -0.025, oy: -0.076, l1: 0.034, l2: 0.026, r: 0.0072 },
      { name: 'mid', ox: -0.008, oy: -0.079, l1: 0.038, l2: 0.029, r: 0.0074 },
      { name: 'rng', ox:  0.009, oy: -0.077, l1: 0.035, l2: 0.026, r: 0.0070 },
      { name: 'pnk', ox:  0.025, oy: -0.072, l1: 0.027, l2: 0.021, r: 0.0061 },
    ];
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const sp = fSpecs[i];
      const prox = new THREE.Group();
      // Mirror across X using `side` so index finger is ALWAYS on the inner (thumb) side!
      prox.position.set(side * sp.ox, sp.oy, 0.001);
      const pMesh = new THREE.Mesh(new THREE.CapsuleGeometry(sp.r, Math.max(0.006, sp.l1 - sp.r), 4, 8), handMat);
      pMesh.position.y = -sp.l1 * 0.5; pMesh.castShadow = true; prox.add(pMesh);

      const dist = new THREE.Group();
      dist.position.y = -sp.l1;
      const dMesh = new THREE.Mesh(new THREE.CapsuleGeometry(sp.r * 0.84, Math.max(0.004, sp.l2 - sp.r * 0.8), 4, 8), handMat);
      dMesh.position.y = -sp.l2 * 0.48; dMesh.castShadow = true; dist.add(dMesh);
      prox.add(dist);
      hand.add(prox);
      fingers.push({ prox, dist, spreadSign: side * (-1.5 + i) });
    }

    // Articulated 2-segment thumb on inner (-side) edge
    const thBase = new THREE.Group();
    thBase.position.set(-side * 0.033, -0.030, 0.008);
    const thP = new THREE.Mesh(new THREE.CapsuleGeometry(0.0090, 0.020, 4, 8), handMat);
    thP.position.y = -0.015; thP.castShadow = true; thBase.add(thP);
    const thDist = new THREE.Group(); thDist.position.y = -0.029;
    const thD = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.016, 4, 8), handMat);
    thD.position.y = -0.012; thD.castShadow = true; thDist.add(thD);
    thBase.add(thDist);
    hand.add(thBase);

    function applyHandArr(arr) {
      for (let i = 0; i < 4; i++) {
        fingers[i].prox.rotation.set(-arr[i * 2], 0, fingers[i].spreadSign * arr[8]);
        fingers[i].dist.rotation.set(-arr[i * 2 + 1], 0, 0);
      }
      thBase.rotation.set(-0.28 - arr[9] * 0.45, side * 0.45, side * arr[10]);
      thDist.rotation.set(-Math.max(-0.2, arr[9] * 0.72), 0, 0);
    }
    applyHandArr(HAND_POSES_V10.relaxed);

    torsoPivot.add(sh);
    return { sh, el, hand, fingers, thBase, thDist, applyHandArr, side };
  }
  const armL = makeAdultArm(-1);
  const armR = makeAdultArm(1);

  // === REALISTIC ADULT LEGS & LUGGED BOOTS / SNEAKERS (EXACT SOLE_H = 0.082!) ===
  const thighPts = [
    new THREE.Vector2(0.059, -LEG_L1),
    new THREE.Vector2(0.072, -LEG_L1 * 0.62), new THREE.Vector2(0.084, -LEG_L1 * 0.22),
    new THREE.Vector2(0.087,  0.000),
  ];
  const thighGeo = new THREE.LatheGeometry(thighPts, 20);
  const calfPts = [
    new THREE.Vector2(0.044, -LEG_L2),
    new THREE.Vector2(0.054, -LEG_L2 * 0.62), new THREE.Vector2(0.064, -LEG_L2 * 0.30),
    new THREE.Vector2(0.059,  0.000),
  ];
  const calfGeo = new THREE.LatheGeometry(calfPts, 20);

  function makeAdultLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, HIP_OFF_Y, 0);

    if (isShorts) {
      const shLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.082, 0.285, 22), bottomMat);
      shLeg.position.y = -0.138; shLeg.castShadow = true; hip.add(shLeg);
      const th = new THREE.Mesh(thighGeo, skinSolidMat);
      th.scale.set(0.92, 1.0, 0.92); th.castShadow = true; th.receiveShadow = true; hip.add(th);
    } else {
      const th = new THREE.Mesh(thighGeo, bottomMat);
      th.scale.set(1.07, 1.0, 1.07); th.castShadow = true; th.receiveShadow = true; hip.add(th);
      if (isRanger) {
        // Side cargo pocket on tactical trousers
        const cp = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.115, 0.092, 2, 0.004), bottomMat);
        cp.position.set(side * 0.088, -0.225, 0.006); cp.castShadow = true; hip.add(cp);
      }
    }

    const knee = new THREE.Group(); knee.position.y = -LEG_L1; hip.add(knee);
    const kMat = isShorts ? skinSolidMat : bottomMat;
    knee.add(new THREE.Mesh(new THREE.SphereGeometry(isShorts ? 0.059 : 0.063, 16, 12), kMat));
    const shin = new THREE.Mesh(calfGeo, kMat);
    if (!isShorts) shin.scale.set(1.08, 1.0, 1.08);
    shin.castShadow = true; shin.receiveShadow = true; knee.add(shin);

    if (!isShorts) {
      // Subtle trouser cuff crease at ankle + NFPA reflective hem for Ranger classic
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 8, 20), bottomMat);
      cuff.rotation.x = Math.PI / 2; cuff.position.y = -LEG_L2 + 0.022; knee.add(cuff);
      if (outfit === 'ranger911_classic') {
        const rb = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.010, 6, 20), reflectLimeMat);
        rb.rotation.x = Math.PI / 2; rb.position.y = -LEG_L2 + 0.068; knee.add(rb);
      }
    }

    // Realistic sculpted boot / trail sneaker (bottom of sole EXACTLY y = -0.082!)
    const foot = new THREE.Group(); foot.position.y = -LEG_L2; knee.add(foot);
    const ankleCol = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.058, 18), shoeMat);
    ankleCol.position.set(0, -0.024, -0.004); ankleCol.castShadow = true; foot.add(ankleCol);
    const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.054, 18, 12), shoeMat);
    vamp.scale.set(0.94, 0.62, 1.85); vamp.position.set(0, -0.040, 0.072); vamp.castShadow = true; foot.add(vamp);
    const toeBump = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), soleMat);
    toeBump.scale.set(1.02, 0.44, 0.66); toeBump.position.set(0, -0.058, 0.156); foot.add(toeBump);
    const laceMat = realClothMatV10(isRanger ? 0x111318 : 0x6b7280, 'twill');
    for (const lz of [0.042, 0.064, 0.086, 0.106]) {
      const lc = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.006, 0.007, 1, 0.002), laceMat);
      lc.position.set(0, -0.012 - (lz - 0.042) * 0.18, lz); foot.add(lc);
    }
    // Midsole + lug outsole: center y = -0.070, height = 0.024 -> exact bottom = -0.082!
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.024, 20), soleMat);
    sole.scale.set(0.96, 1.0, 1.98); sole.position.set(0, -0.070, 0.062);
    sole.castShadow = true; sole.receiveShadow = true; foot.add(sole);

    pelvisPivot.add(hip);
    return { hip, knee, foot };
  }
  const legL = makeAdultLeg(-1);
  const legR = makeAdultLeg(1);

  // === REALISTIC FACIAL EXPRESSION & NATURAL LIP-SYNC CONTROLLER ===
  function drawFace(opts = {}) {
    const {
      expr = 'neutral', mouth = 'auto', mouthOpen = 0.0,
      gazeX = 0, gazeY = 0, blinkAmt = 0.0,
      sweat = false, sweatSlide = 0.0,
      browAsym = 0.0, staticCharge = 0.0, t = 0.0,
    } = opts;

    const mo = clamp01(mouthOpen);
    const bl = clamp01(blinkAmt);

    // Subtle natural adult eye micro-saccades
    const sacX = Math.sin(t * 1.9 + (cfg.blinkOffset || 0)) * 0.028 + Math.sin(t * 5.3) * 0.012;
    const sacY = Math.cos(t * 1.5) * 0.016;
    const gx = Math.max(-1, Math.min(1, gazeX + sacX));
    const gy = Math.max(-1, Math.min(1, gazeY + sacY));
    eyeL.ball.rotation.set(-gy * 0.24, gx * 0.32, 0);
    eyeR.ball.rotation.set(-gy * 0.24, gx * 0.32, 0);

    // Restrained realistic adult eyelid aperture (upper lid rests slightly across top of iris!)
    let upBase = -0.58, loBase = 0.46;
    let bY = 0.032, bTiltL = 0.02, bTiltR = -0.02, furrowOp = 0.0;

    if (expr === 'shock') {
      upBase = -0.84; loBase = 0.62;
      bY = 0.040; bTiltL = 0.14; bTiltR = -0.14; furrowOp = 0.35;
    } else if (expr === 'panic' || expr === 'worried') {
      const k = expr === 'panic' ? 1.0 : 0.65;
      upBase = lerp(-0.58, -0.78, k); loBase = lerp(0.46, 0.52, k);
      bY = lerp(0.031, 0.038, k); bTiltL = 0.22 * k; bTiltR = -0.22 * k; furrowOp = 0.44 * k;
    } else if (expr === 'urgent' || expr === 'serious' || expr === 'determined') {
      upBase = -0.48; loBase = 0.38;
      bY = 0.027; bTiltL = -0.18; bTiltR = 0.18; furrowOp = 0.0;
    } else if (expr === 'focused' || expr === 'thinking') {
      upBase = -0.50; loBase = 0.40;
      bY = 0.029; bTiltL = expr === 'thinking' ? 0.10 : -0.10; bTiltR = -0.12; furrowOp = 0.0;
    } else if (expr === 'wince') {
      upBase = -0.26; loBase = 0.22;
      bY = 0.026; bTiltL = -0.24; bTiltR = 0.24; furrowOp = 0.48;
    } else if (expr === 'happy' || expr === 'calm_smile' || expr === 'relieved' || expr === 'proud') {
      upBase = -0.56; loBase = 0.24; // subtle natural Duchenne lower-lid crinkle!
      bY = 0.035; bTiltL = 0.05; bTiltR = -0.05;
    }

    const talkLift = mo * 0.0038;
    eyeL.upLid.rotation.x = lerp(upBase, 0.34, bl);
    eyeR.upLid.rotation.x = lerp(upBase, 0.34, bl);
    eyeL.loLid.rotation.x = lerp(loBase, -0.12, bl);
    eyeR.loLid.rotation.x = lerp(loBase, -0.12, bl);

    browL.position.y = bY + talkLift + Math.max(0, browAsym) * 0.0055;
    browR.position.y = bY + talkLift + Math.max(0, -browAsym) * 0.0055;
    browL.rotation.z = bTiltL + browAsym * 0.14;
    browR.rotation.z = bTiltR + browAsym * 0.14;

    furrowMat.opacity = furrowOp;
    for (const fm of furrows) fm.visible = furrowOp > 0.05;

    // Static-electricity standing hair (e.g., Lightning Storm episode!)
    const sc = clamp01(staticCharge);
    for (const st of staticStrands) {
      st.sg.visible = sc > 0.04;
      if (st.sg.visible) {
        const s = 0.25 + sc * 0.85;
        const vib = Math.sin(t * 22.0 + st.phase) * 0.06 * sc;
        st.sg.scale.set(1, s, 1);
        st.sg.rotation.set(vib, 0, Math.cos(t * 19.0 + st.phase) * 0.06 * sc);
      }
    }

    // Restrained natural adult lips (NO rubbery cartoon gaping!)
    const mMode = mouth === 'auto'
      ? (mo > 0.08
          ? ((expr === 'happy' || expr === 'calm_smile' || expr === 'relieved') ? 'smile_open'
            : (expr === 'panic' || expr === 'shock') ? 'tense_talk' : 'talk')
          : ((expr === 'happy' || expr === 'calm_smile' || expr === 'relieved' || expr === 'proud') ? 'smile'
            : (expr === 'panic' || expr === 'shock' || expr === 'worried') ? 'tense'
              : expr === 'wince' ? 'grit' : 'closed'))
      : mouth;

    const phW = 0.92 + 0.12 * Math.sin(t * 17.5);
    const phH = 0.88 + 0.16 * Math.cos(t * 13.1);
    mCavity.visible = mTeethUp.visible = mTeethLo.visible = mTongue.visible = false;
    mouthGrp.rotation.z = 0;

    if (mMode === 'smile') {
      lipUp.update(0.030, 0.0006, 0.0052, 0.0012, 0.0031, 0.0060, 5.8);
      lipLo.update(0.029, -0.0026, 0.0049, 0.0, 0.0038, 0.0055, 5.8);
    } else if (mMode === 'closed') {
      lipUp.update(0.026, 0.0008, 0.0001, 0.0011, 0.0030, 0.0060, 5.8);
      lipLo.update(0.025, -0.0021, -0.0001, 0.0, 0.0037, 0.0055, 5.8);
    } else if (mMode === 'tense' || mMode === 'panic_closed') {
      lipUp.update(0.027, 0.0020, -0.0032, 0.0008, 0.0029, 0.0060, 5.8);
      lipLo.update(0.026, -0.0011, -0.0035, 0.0, 0.0035, 0.0055, 5.8);
    } else if (mMode === 'smile_open') {
      const o = Math.max(0.22, mo);
      const hw = 0.031 + o * 0.003;
      lipUp.update(hw, 0.0048, 0.0066, 0.0011, 0.0030, 0.0062, 5.8);
      lipLo.update(hw, -0.0064 - o * 0.0064, 0.0062, 0.0, 0.0038, 0.0056, 5.8);
      mCavity.visible = mTeethUp.visible = true;
      mCavity.scale.set((hw * 0.84) / 0.025, 0.36 + o * 0.34, 1.0);
      mCavity.position.set(0, -0.0008 - o * 0.0018, 0.0010);
      mTeethUp.scale.set((hw * 0.78) / 0.020, 0.78, 1.0);
      mTeethUp.position.set(0, 0.0022, 0.0014);
    } else if (mMode === 'grit') {
      lipUp.update(0.029, 0.0052, -0.0008, 0.0009, 0.0030, 0.0062, 5.8);
      lipLo.update(0.028, -0.0052, -0.0012, 0.0, 0.0036, 0.0056, 5.8);
      mCavity.visible = mTeethUp.visible = mTeethLo.visible = true;
      mCavity.scale.set(0.92, 0.48, 1.0); mCavity.position.set(0, 0, 0.0010);
      mTeethUp.scale.set(1.02, 0.85, 1.0); mTeethUp.position.set(0, 0.0023, 0.0014);
      mTeethLo.scale.set(0.98, 0.82, 1.0); mTeethLo.position.set(0, -0.0023, 0.0012);
    } else if (mMode === 'open_big' || mMode === 'gasp') {
      const o = mMode === 'gasp' ? 0.56 : (0.62 + mo * 0.32);
      const hw = (mMode === 'gasp' ? 0.022 : 0.025) * phW;
      lipUp.update(hw, 0.0074 * o, -0.0022, 0.0008, 0.0031, 0.0062, 5.8);
      lipLo.update(hw, -0.0124 * o, -0.0026, 0.0, 0.0037, 0.0056, 5.8);
      mCavity.visible = mTeethUp.visible = mTongue.visible = true;
      mCavity.scale.set((hw * 0.84) / 0.025, 0.82 * o, 1.0); mCavity.position.set(0, -0.0024 * o, 0.0010);
      mTeethUp.scale.set(0.76, 0.72, 1.0); mTeethUp.position.set(0, 0.0038 * o, 0.0014);
      mTongue.scale.set(0.78, 0.68, 1.0); mTongue.position.set(0, -0.0068 * o, 0.0012);
    } else if (mMode === 'tense_talk' || mMode === 'panic_wobble') {
      const o = Math.max(0.24, mo) * phH;
      const hw = 0.026 * phW;
      lipUp.update(hw, 0.0060 + o * 0.0032, -0.0036, 0.0008, 0.0030, 0.0062, 5.8);
      lipLo.update(hw, -0.0060 - o * 0.0068, -0.0040, 0.0, 0.0036, 0.0056, 5.8);
      mCavity.visible = mTeethUp.visible = mTongue.visible = true;
      mCavity.scale.set((hw * 0.82) / 0.025, 0.48 + o * 0.46, 1.0); mCavity.position.set(0, -0.0012 - o * 0.002, 0.0010);
      mTeethUp.scale.set(0.80, 0.72, 1.0); mTeethUp.position.set(0, 0.0034 + o * 0.0012, 0.0014);
      mTongue.scale.set(0.76, 0.64, 1.0); mTongue.position.set(0, -0.0048 - o * 0.003, 0.0012);
      mouthGrp.rotation.z = Math.sin(t * 21.0) * 0.024;
    } else {
      const o = Math.max(0.10, mo) * phH;
      const hw = (0.022 + o * 0.006) * phW;
      lipUp.update(hw, 0.0036 + o * 0.0036, 0.0008, 0.0010, 0.0030, 0.0062, 5.8);
      lipLo.update(hw, -0.0038 - o * 0.0072, 0.0004, 0.0, 0.0037, 0.0056, 5.8);
      mCavity.visible = mTeethUp.visible = true;
      mCavity.scale.set((hw * 0.82) / 0.025, 0.28 + o * 0.56, 1.0); mCavity.position.set(0, -0.0008 - o * 0.0018, 0.0010);
      mTeethUp.scale.set((hw * 0.74) / 0.020, 0.72, 1.0); mTeethUp.position.set(0, 0.0022 + o * 0.0012, 0.0014);
      if (o > 0.36) { mTongue.visible = true; mTongue.scale.set(0.74, 0.62, 1.0); mTongue.position.set(0, -0.0044 - o * 0.003, 0.0012); }
    }

    sweatMesh.visible = Boolean(sweat);
    if (sweatMesh.visible) {
      const s = ((sweatSlide % 1.0) + 1.0) % 1.0;
      sweatMesh.position.set(0.068, lerp(0.044, 0.008, s), 0.072);
      sweatMesh.rotation.set(0.08, 0.68, -0.06);
      sweatMesh.scale.setScalar(0.85 + Math.sin(s * Math.PI) * 0.16);
    }
  }

  // Real-world 3D eye-contact gaze solver (call AFTER applyPose & root transform!)
  const _tmpW = new THREE.Vector3();
  function computeGazeToWorld(targetWorldVec3) {
    root.updateMatrixWorld(true);
    _tmpW.copy(targetWorldVec3);
    headPivot.worldToLocal(_tmpW);
    const zPos = Math.max(0.05, _tmpW.z);
    return {
      gazeX: Math.max(-1, Math.min(1, Math.atan2(_tmpW.x, zPos) / 0.52)),
      gazeY: Math.max(-1, Math.min(1, Math.atan2(_tmpW.y - 0.006, zPos) / 0.42)),
    };
  }

  // === EXACT 2-BONE ANALYTIC FOOT-PLANT IK (0.000000 mm X+Z slide!) ===
  function solveLegIK(targetDz, targetAnkleY, hipWorldY, desiredFootWorldPitch = 0) {
    const dy = hipWorldY - targetAnkleY;
    const d = Math.min(LEG_L1 + LEG_L2 - 0.0002, Math.max(0.12, Math.hypot(targetDz, dy)));
    const cosK = Math.max(-1, Math.min(1, (d * d - LEG_L1 * LEG_L1 - LEG_L2 * LEG_L2) / (2 * LEG_L1 * LEG_L2)));
    const kneeX = Math.acos(cosK);
    const phi = Math.atan2(targetDz, dy);
    const beta = Math.atan2(LEG_L2 * Math.sin(kneeX), LEG_L1 + LEG_L2 * Math.cos(kneeX));
    const hipX = -(phi + beta);
    const footX = -(hipX + kneeX) + desiredFootWorldPitch;
    return { hipX, kneeX, footX };
  }

  // === 2-BONE ANALYTIC ARM-REACH IK (grab steering wheels, masks, rails, hair!) ===
  const _shLocal = new THREE.Vector3();
  const _elDir = new THREE.Vector3();
  const _xAx = new THREE.Vector3();
  const _yAx = new THREE.Vector3();
  const _zAx = new THREE.Vector3();
  const _rotM = new THREE.Matrix4();
  const _qSh = new THREE.Quaternion();
  function solveArmIK(side, targetWorldVec3, poleHintWorld = null) {
    const arm = side < 0 ? armL : armR;
    root.updateMatrixWorld(true);
    // Express target in torsoPivot local space relative to shoulder position
    _shLocal.copy(targetWorldVec3);
    torsoPivot.worldToLocal(_shLocal).sub(arm.sh.position);
    const rawD = _shLocal.length();
    const maxR = ARM_L1 + ARM_L2 - 0.002;
    const d = Math.max(0.08, Math.min(maxR, rawD));
    const dir = _shLocal.clone().normalize();

    // Cosine law bend angle (elbow bends forward toward pole!)
    const cosA = Math.max(-1, Math.min(1, (ARM_L1 * ARM_L1 + d * d - ARM_L2 * ARM_L2) / (2 * ARM_L1 * d)));
    const cosE = Math.max(-1, Math.min(1, (ARM_L1 * ARM_L1 + ARM_L2 * ARM_L2 - d * d) / (2 * ARM_L1 * ARM_L2)));
    const elbowBend = Math.PI - Math.acos(cosE); // >= 0

    // Pole vector in torso local space (defaults to slightly outward + backward = natural human elbow!)
    if (poleHintWorld) {
      _elDir.copy(poleHintWorld);
      torsoPivot.worldToLocal(_elDir).sub(arm.sh.position);
    } else {
      _elDir.set(side * 0.45, -0.35, -0.55);
    }
    // Project pole orthogonal to shoulder->target vector
    _elDir.addScaledVector(dir, -_elDir.dot(dir));
    if (_elDir.lengthSq() < 1e-5) _elDir.set(side, 0, -1).normalize();
    else _elDir.normalize();

    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const upperDir = dir.clone().multiplyScalar(cosA).addScaledVector(_elDir, sinA).normalize();

    // Local arm rest axis is -Y, elbow bends around +X with negative angle (-elbowBend moves forearm +Z!)
    _yAx.copy(upperDir).negate(); // +Y points opposite upper arm
    // Plane normal (local +X): cross(upperDir, -poleDir) so forearm folds toward target (-_elDir side)
    const bendDir = dir.clone().multiplyScalar(cosA).addScaledVector(_elDir, -sinA);
    _zAx.copy(bendDir).addScaledVector(upperDir, -bendDir.dot(upperDir)).normalize();
    _xAx.crossVectors(_yAx, _zAx).normalize();
    _zAx.crossVectors(_xAx, _yAx).normalize();

    _rotM.makeBasis(_xAx, _yAx, _zAx);
    _qSh.setFromRotationMatrix(_rotM);
    arm.sh.quaternion.copy(_qSh);
    arm.el.rotation.set(-elbowBend, 0, 0);
  }

  function evalFootCycle(distMeters, legOffset, stepLen, stanceFrac, liftH) {
    const stride = 2.0 * stepLen;
    const u = ((distMeters / stride + legOffset) % 1.0 + 1.0) % 1.0;
    const halfSpan = 0.5 * stanceFrac * stride;
    if (u <= stanceFrac) return { dz: halfSpan - u * stride, lift: 0.0, pitch: 0.0, planted: true };
    const v = (u - stanceFrac) / (1.0 - stanceFrac);
    return {
      dz: lerp(-halfSpan, halfSpan, smootherstep(v)),
      lift: Math.pow(Math.sin(v * Math.PI), 0.88) * liftH,
      pitch: Math.sin(v * Math.PI * 2.0) * 0.22,
      planted: false,
    };
  }

  // === GROUNDED, BELIEVABLE ADULT MOTION LIBRARY (Zero Rubbery Cartoon Wobble!) ===
  function samplePose(mode, t, phase = 0, extra = 0.0) {
    const off = cfg.blinkOffset || 0;
    const br = Math.sin(t * 2.1 + off);
    const sway = Math.sin(t * 0.92 + off * 1.6);
    const lag = Math.sin((t - 0.16) * 0.92 + off * 1.6);

    const p = {
      pelvisY: STAND_PELVIS_Y - 0.005, pelvisX: 0, pelvisZ: 0,
      pelvisYaw: 0.025 * sway, pelvisRoll: 0.018 + sway * 0.010,
      torsoPitch: 0.015 + br * 0.008, torsoYaw: -0.03 * sway, torsoRoll: -0.020 - sway * 0.011,
      neckPitch: 0.01, neckYaw: 0, neckRoll: 0,
      headPitch: -0.015 - br * 0.006, headYaw: 0.025 * lag, headRoll: 0.014 + lag * 0.012,
      lShX: 0.04 + br * 0.012, lShY: 0.06, lShZ: -0.10 - br * 0.010, lElX: -0.22 - sway * 0.025, lElZ: 0.02, lWrX: 0.04, lWrY: 0.15, lWrZ: 0.04,
      rShX: 0.01 - br * 0.012, rShY: -0.06, rShZ:  0.11 + br * 0.010, rElX: -0.26 + sway * 0.025, rElZ: -0.02, rWrX: 0.05, rWrY: -0.15, rWrZ: -0.04,
      lHipX: -0.025, lKneeX: 0.055, lFootX: -0.030, lHipZ: -0.025,
      rHipX:  0.020, rKneeX: 0.025, rFootX: -0.045, rHipZ:  0.030,
      lFootDz: 0, lFootLift: 0, rFootDz: 0, rFootLift: 0,
      squashY: 1.0 + br * 0.0035, // realistic subtle ribcage expansion (NOT balloon squash!)
      lHand: 'relaxed', rHand: 'relaxed',
      hideGroundAo: 0, isWalk: 0,
    };

    if (mode === 'walk' || mode === 'hurry_walk') {
      const isHurry = mode === 'hurry_walk';
      const distM = phase;
      const stepLen = isHurry ? 0.56 : 0.44;
      const stanceFrac = isHurry ? 0.52 : 0.57;
      const liftH = isHurry ? 0.145 : 0.095;
      const stride = 2.0 * stepLen;
      const uBase = ((distM / stride) % 1.0 + 1.0) % 1.0;
      const bob01 = 0.5 - 0.5 * Math.cos(4.0 * Math.PI * uBase);
      const pelvisY = isHurry ? lerp(0.848, 0.892, bob01) : lerp(0.874, 0.908, bob01);
      const hipY = pelvisY + HIP_OFF_Y;
      const fL = evalFootCycle(distM, 0.0, stepLen, stanceFrac, liftH);
      const fR = evalFootCycle(distM, 0.5, stepLen, stanceFrac, liftH);
      const ikL = solveLegIK(fL.dz, SOLE_H + fL.lift, hipY, fL.pitch);
      const ikR = solveLegIK(fR.dz, SOLE_H + fR.lift, hipY, fR.pitch);
      p.pelvisY = pelvisY; p.pelvisYaw = 0; p.pelvisRoll = 0; // LOCKED for EXACT 0.000000 mm IK!
      p.pelvisX = Math.sin(2.0 * Math.PI * uBase) * (isHurry ? 0.014 : 0.010);
      const aw = Math.cos(2.0 * Math.PI * uBase);
      const al = Math.cos(2.0 * Math.PI * (uBase - 0.06));
      p.torsoPitch = isHurry ? 0.10 : 0.04;
      p.torsoYaw = -aw * (isHurry ? 0.16 : 0.10);
      p.torsoRoll = Math.sin(2.0 * Math.PI * uBase) * (isHurry ? -0.032 : -0.018);
      p.headPitch = isHurry ? -0.06 : -0.025;
      p.headYaw = al * (isHurry ? 0.09 : 0.05);
      p.headRoll = -p.torsoRoll * 0.65;
      p.lHipX = ikL.hipX; p.lKneeX = ikL.kneeX; p.lFootX = ikL.footX; p.lHipZ = 0;
      p.rHipX = ikR.hipX; p.rKneeX = ikR.kneeX; p.rFootX = ikR.footX; p.rHipZ = 0;
      p.lFootDz = fL.dz; p.lFootLift = fL.lift; p.rFootDz = fR.dz; p.rFootLift = fR.lift;
      const amp = isHurry ? 0.58 : 0.36;
      p.lShX =  aw * amp; p.lElX = isHurry ? -0.72 - Math.max(0, -al) * 0.24 : -0.22 - Math.max(0, -al) * 0.18; p.lShZ = -0.09;
      p.rShX = -aw * amp; p.rElX = isHurry ? -0.72 - Math.max(0,  al) * 0.24 : -0.22 - Math.max(0,  al) * 0.18; p.rShZ =  0.09;
      p.lHand = isHurry ? 'fist' : 'relaxed'; p.rHand = isHurry ? 'fist' : 'relaxed';
      p.isWalk = 1;
    } else if (mode === 'stop_hand') {
      const e = extra || 1.0;
      p.torsoPitch = -0.03 * e; p.torsoYaw = -0.18 * e; p.headYaw = 0.16 * e;
      p.rShX = lerp(0.02, -1.46, e); p.rShZ = 0.14; p.rElX = -0.14; p.rWrX = -0.82 * e; p.rWrY = 0;
      p.lShX = lerp(0.04, -0.22, e); p.lShZ = -0.24; p.lElX = -0.48; p.lElZ = 0.22;
      p.rHand = 'stop_palm'; p.lHand = 'relaxed';
    } else if (mode === 'point_right') {
      const e = extra || 1.0;
      p.torsoYaw = -0.20 * e; p.headYaw = 0.18 * e;
      p.rShX = lerp(0.02, -1.32, e); p.rShZ = 0.22; p.rElX = -0.16; p.rWrY = -0.2;
      p.lShX = 0.04; p.lShZ = -0.22; p.lElX = -0.32;
      p.rHand = e > 0.25 ? 'point' : 'relaxed';
    } else if (mode === 'no_cross') {
      const s = Math.sin(phase), sl = Math.sin(phase - 0.4);
      p.torsoYaw = -0.09 + s * 0.04; p.headYaw = 0.08 - sl * 0.06;
      p.rShX = -1.14; p.rShZ = 0.26 + s * 0.18; p.rElX = -0.58; p.rWrZ = sl * 0.20; p.rHand = 'point';
      p.lShX = -0.32; p.lShZ = -0.26; p.lElX = -0.55; p.lHand = 'relaxed';
    } else if (mode === 'talk_explain') {
      const g1 = Math.sin(t * 3.1 + off), g2 = Math.cos(t * 2.4 + off);
      p.torsoYaw = g2 * 0.08; p.torsoPitch = 0.03; p.headYaw = -g2 * 0.06; p.headRoll = -g1 * 0.028;
      p.lShX = -0.48 + g1 * 0.15; p.lShZ = -0.26 - Math.abs(g2) * 0.08; p.lElX = -0.82 + g2 * 0.14; p.lWrX = -0.26; p.lWrY = 0.55;
      p.rShX = -0.56 - g2 * 0.16; p.rShZ =  0.28 + Math.abs(g1) * 0.10; p.rElX = -0.78 - g1 * 0.14; p.rWrX = -0.26; p.rWrY = -0.55;
      p.lHand = 'explain'; p.rHand = 'explain';
    } else if (mode === 'panic_hands') {
      const s = Math.sin(phase), sl = Math.sin(phase - 0.45);
      p.torsoPitch = -0.05; p.torsoRoll = s * 0.035; p.headRoll = -sl * 0.03;
      p.lShX = -0.92 + s * 0.12; p.lShZ = -0.58 + s * 0.10; p.lElX = -0.96; p.lWrX = -0.35; p.lHand = 'tense_splay';
      p.rShX = -0.92 - s * 0.12; p.rShZ =  0.58 - s * 0.10; p.rElX = -0.96; p.rWrX = -0.35; p.rHand = 'tense_splay';
    } else if (mode === 'lightning_crouch') {
      // Real NWS/emergency crouch (feet together, crouched low, head tucked, both hands cupped over ears!)
      p.pelvisY = 0.470; p.pelvisYaw = 0; p.pelvisRoll = 0;
      p.torsoPitch = 0.56; p.neckPitch = 0.22; p.headPitch = 0.18;
      p.lHipX = -1.62; p.lKneeX = 2.08; p.lFootX = -0.46; p.lHipZ = 0.03;
      p.rHipX = -1.62; p.rKneeX = 2.08; p.rFootX = -0.46; p.rHipZ = -0.03;
      p.lShX = -1.72; p.lShY =  0.22; p.lShZ = -0.34; p.lElX = -1.92; p.lElZ =  0.26; p.lHand = 'open';
      p.rShX = -1.72; p.rShY = -0.22; p.rShZ =  0.34; p.rElX = -1.92; p.rElZ = -0.26; p.rHand = 'open';
    } else if (mode === 'seated_drive' || mode === 'seated_brace') {
      const isBrace = mode === 'seated_brace';
      p.pelvisY = 0.560; p.pelvisYaw = 0; p.pelvisRoll = 0;
      p.lHipX = -1.52; p.lKneeX = 1.48; p.lFootX = 0.04;
      p.rHipX = -1.52; p.rKneeX = 1.48; p.rFootX = 0.04;
      if (isBrace) {
        p.torsoPitch = 0.74; p.headPitch = 0.34;
        p.lShX = -1.78; p.lShZ = -0.24; p.lElX = -0.92; p.lHand = 'open';
        p.rShX = -1.78; p.rShZ =  0.24; p.rElX = -0.92; p.rHand = 'open';
      } else {
        p.torsoPitch = -0.08; p.headPitch = 0.06;
        p.lShX = -0.95; p.lShZ = -0.14; p.lElX = -0.52; p.lHand = 'grip';
        p.rShX = -0.95; p.rShZ =  0.14; p.rElX = -0.52; p.rHand = 'grip';
      }
      p.hideGroundAo = 1;
    } else if (mode === 'touch_hair') {
      // Shocked character raising right hand near scalp feeling static-charged hair!
      p.torsoPitch = -0.02; p.headPitch = -0.10; p.headRoll = -0.08;
      p.rShX = -1.82; p.rShZ = 0.42; p.rElX = -1.52; p.rWrX = 0.15; p.rHand = 'tense_splay';
      p.lShX = -0.32; p.lShZ = -0.22; p.lElX = -0.62; p.lHand = 'open';
    } else if (mode === 'hero_hips') {
      p.torsoPitch = -0.02; p.lShZ = -0.44; p.lElX = -0.18; p.lElZ = 0.78; p.lHand = 'fist';
      p.rShZ = 0.44; p.rElX = -0.18; p.rElZ = -0.78; p.rHand = 'fist';
    } else if (mode === 'thumbs_up') {
      const e = clamp01(extra ?? 1.0);
      p.torsoYaw = -0.10 * e; p.headYaw = 0.09 * e;
      p.rShX = lerp(0.02, -0.98, e); p.rShZ = 0.24; p.rElX = -0.68; p.rWrY = -0.45; p.rHand = 'thumbs_up';
      p.lShZ = -0.14; p.lElX = -0.28; p.lHand = 'relaxed';
    } else if (mode === 'arms_crossed') {
      p.torsoPitch = -0.02;
      p.lShX = -0.56; p.lShZ = -0.16; p.lElX = -1.24; p.lElZ = 0.88; p.lHand = 'relaxed';
      p.rShX = -0.62; p.rShZ =  0.16; p.rElX = -1.28; p.rElZ = -0.88; p.rHand = 'relaxed';
    }
    return p;
  }

  function applyPose(p, talkAmt = 0, t = 0) {
    const tk = clamp01(talkAmt);
    const nod = tk * Math.sin(t * 11.5) * 0.024;
    const tilt = tk * Math.cos(t * 7.2) * 0.018;
    const gest = p.isWalk > 0.5 ? 0 : tk * Math.sin(t * 8.4) * 0.058;

    // pelvisPivot.x === 0 GUARANTEES exact 0.000000 mm IK slide!
    pelvisPivot.position.set(0, p.pelvisY, p.pelvisZ || 0);
    pelvisPivot.rotation.set(0, p.pelvisYaw || 0, p.pelvisRoll || 0);

    const invSq = 1.0 / Math.sqrt(Math.max(0.90, p.squashY));
    torsoPivot.position.set(p.pelvisX || 0, 0.030, 0);
    torsoPivot.scale.set(invSq, p.squashY, invSq);
    torsoPivot.rotation.set((p.torsoPitch || 0) + tk * 0.014, p.torsoYaw || 0, p.torsoRoll || 0);

    neckPivot.rotation.set((p.neckPitch || 0) + nod * 0.35, p.neckYaw || 0, (p.neckRoll || 0) + tilt * 0.35);
    headPivot.rotation.set((p.headPitch || 0) + nod * 0.65, p.headYaw || 0, (p.headRoll || 0) + tilt * 0.65);

    hairBounceGrp.rotation.set(Math.sin(t * 5.2 - 0.5) * 0.006, 0, Math.cos(t * 4.1 - 0.4) * 0.006);

    armL.sh.rotation.set(p.lShX - gest * 0.45, p.lShY || 0, p.lShZ);
    armL.el.rotation.set(p.lElX - gest * 0.75, 0, p.lElZ || 0);
    armL.hand.rotation.set((p.lWrX || 0) + gest * 0.9, p.lWrY || 0, p.lWrZ || 0);

    armR.sh.rotation.set(p.rShX + gest * 0.50, p.rShY || 0, p.rShZ);
    armR.el.rotation.set(p.rElX + gest * 0.75, 0, p.rElZ || 0);
    armR.hand.rotation.set((p.rWrX || 0) - gest * 0.9, p.rWrY || 0, p.rWrZ || 0);

    const lArr = Array.isArray(p.lHand) ? p.lHand : (HAND_POSES_V10[p.lHand] || HAND_POSES_V10.relaxed);
    const rArr = Array.isArray(p.rHand) ? p.rHand : (HAND_POSES_V10[p.rHand] || HAND_POSES_V10.relaxed);
    armL.applyHandArr(lArr);
    armR.applyHandArr(rArr);

    legL.hip.rotation.set(p.lHipX, 0, p.lHipZ || 0); legL.knee.rotation.set(p.lKneeX, 0, 0); legL.foot.rotation.set(p.lFootX, 0, 0);
    legR.hip.rotation.set(p.rHipX, 0, p.rHipZ || 0); legR.knee.rotation.set(p.rKneeX, 0, 0); legR.foot.rotation.set(p.rFootX, 0, 0);

    const showAo = (p.hideGroundAo || 0) < 0.5;
    aoDisc.visible = footAoL.visible = footAoR.visible = showAo;
    if (showAo) {
      const hLift = Math.max(0, root.position.y);
      aoDisc.position.y = 0.005 - root.position.y;
      aoDisc.scale.setScalar(Math.max(0.65, 1.0 - hLift * 0.65));
      aoMat.opacity = clamp01(0.42 - hLift * 0.55);

      const lL = (p.lFootLift || 0) + hLift;
      footAoL.position.set(-0.095, 0.007 - root.position.y, (p.lFootDz || 0) + 0.058);
      footAoL.scale.setScalar(1.0 + lL * 1.4);
      footAoLMat.opacity = clamp01(0.68 - lL * 3.4);

      const rL = (p.rFootLift || 0) + hLift;
      footAoR.position.set(0.095, 0.007 - root.position.y, (p.rFootDz || 0) + 0.058);
      footAoR.scale.setScalar(1.0 + rL * 1.4);
      footAoRMat.opacity = clamp01(0.68 - rL * 3.4);
    }
  }

  function blendPoses(a, b, alpha) {
    const k = smoothstep(alpha);
    const out = {};
    for (const key of Object.keys(a)) {
      if (key === 'lHand' || key === 'rHand') {
        const va = Array.isArray(a[key]) ? a[key] : (HAND_POSES_V10[a[key]] || HAND_POSES_V10.relaxed);
        const vb = Array.isArray(b[key]) ? b[key] : (HAND_POSES_V10[b[key]] || HAND_POSES_V10.relaxed);
        out[key] = va.map((x, idx) => lerp(x, vb[idx], k));
      } else {
        out[key] = lerp(a[key], b[key] ?? a[key], k);
      }
    }
    return out;
  }

  function getBlink(t) {
    const per = cfg.blinkPeriod || 3.6;
    const m = ((t + (cfg.blinkOffset || 0)) % per + per) % per;
    return m < per - 0.13 ? 0 : Math.sin(((m - (per - 0.13)) / 0.13) * Math.PI);
  }

  drawFace();
  return {
    root, pelvisPivot, torsoPivot, neckPivot, headPivot,
    armL, armR, legL, legR,
    STAND_PELVIS_Y, LEG_L1, LEG_L2, SOLE_H,
    drawFace, computeGazeToWorld, solveArmIK,
    samplePose, applyPose, blendPoses, getBlink,
  };
}

// =============================================================================
// 10. FAST OPTICAL FILM GRAIN & CINEMA GRADE OVERLAY (< 0.4ms / frame!)
//     Eliminates sterile glossy "AI video" smoothness -> looks like Blender Cycles!
// =============================================================================
let _grainPatternCanvas = null;
function getGrainCanvas() {
  if (_grainPatternCanvas) return _grainPatternCanvas;
  const c = document.createElement('canvas'); c.width = c.height = 192;
  const g = c.getContext('2d');
  const img = g.createImageData(192, 192);
  const rnd = makeRng(102026);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + Math.floor((rnd() - 0.5) * 96);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  _grainPatternCanvas = c;
  return c;
}

export function drawCinemaGradeV10(ctx, t = 0, opts = {}) {
  const vig = opts.vignette ?? 0.34;
  const grain = opts.grain ?? 0.026;
  const flash = opts.flash ?? 0.0;

  // Optical lens vignette
  if (vig > 0) {
    const rg = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.34, W * 0.5, H * 0.5, H * 0.68);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.70, `rgba(6,10,16,${(vig * 0.38).toFixed(3)})`);
    rg.addColorStop(1, `rgba(4,7,12,${vig.toFixed(3)})`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }

  // Subtle shifting film grain (real camera / Cycles denoiser micro-texture!)
  if (grain > 0) {
    const gc = getGrainCanvas();
    const ox = Math.floor(((t * 60 * 53) % 192 + 192) % 192);
    const oy = Math.floor(((t * 60 * 97) % 192 + 192) % 192);
    ctx.save();
    ctx.globalAlpha = grain;
    ctx.globalCompositeOperation = 'overlay';
    const pat = ctx.createPattern(gc, 'repeat');
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pat;
    ctx.fillRect(ox, oy, W, H);
    ctx.restore();
  }

  if (flash > 0.005) {
    ctx.fillStyle = `rgba(232,244,255,${clamp01(flash * 0.55).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// =============================================================================
// 11. MODERN DOCUMENTARY BROADCAST HUD V10 (Strict FB Reels Safe Zone!)
//     Clean Zack D. Films / NatGeo dark translucent glass — ZERO cartoon blocks!
// =============================================================================
function rRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawTopBadgeV10(ctx, epText = 'EPISODE 07 • SURVIVAL 60 FPS', subBanner = '', accent = '#ef4444') {
  ctx.save();
  ctx.font = `800 22px ${FONT_FAM}`;
  const tw = ctx.measureText(epText).width;
  const bw = Math.min(SAFE_X2 - SAFE_X1 - 24, tw + 46);
  const bx = SAFE_CX - bw / 2;
  const by = SAFE_Y1 + 10;

  rRect(ctx, bx, by, bw, 40, 8);
  ctx.fillStyle = 'rgba(10, 15, 24, 0.84)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'; ctx.lineWidth = 1.5; ctx.stroke();

  // Left live-accent pill dot
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(bx + 18, by + 20, 5, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#f1f5f9';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(epText, SAFE_CX + 6, by + 21);

  if (subBanner) {
    ctx.font = `900 29px ${FONT_FAM}`;
    const sw = Math.min(SAFE_X2 - SAFE_X1 - 16, ctx.measureText(subBanner).width + 44);
    const sx = SAFE_CX - sw / 2;
    const sy = by + 50;
    rRect(ctx, sx, sy, sw, 48, 8);
    ctx.fillStyle = accent; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    rRect(ctx, sx, sy, sw, 20, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(subBanner, SAFE_CX, sy + 25);
  }
  ctx.restore();
}

export function drawNameTagV10(ctx, name, role, x = SAFE_X1 + 18, y = SAFE_Y2 - 118, accent = '#38bdf8') {
  ctx.save();
  ctx.font = `900 26px ${FONT_FAM}`;
  const w1 = ctx.measureText(name).width;
  ctx.font = `700 17px ${FONT_FAM}`;
  const w2 = ctx.measureText(role).width;
  const bw = Math.max(w1, w2) + 42;
  const bx = Math.max(SAFE_X1 + 6, Math.min(SAFE_X2 - bw - 6, x));
  const by = Math.max(SAFE_Y1 + 6, Math.min(SAFE_Y2 - 70, y));

  rRect(ctx, bx, by, bw, 62, 6);
  ctx.fillStyle = 'rgba(10, 15, 24, 0.86)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(bx, by + 6, 5, 50);

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc'; ctx.font = `900 25px ${FONT_FAM}`;
  ctx.fillText(name, bx + 18, by + 23);
  ctx.fillStyle = '#94a3b8'; ctx.font = `700 16px ${FONT_FAM}`;
  ctx.fillText(role, bx + 18, by + 46);
  ctx.restore();
}

export function drawCaptionV10(ctx, words, activeIdx, y = 1235, accentHex = '#facc15') {
  if (!words || !words.length) return;
  ctx.save();
  const maxW = SAFE_X2 - SAFE_X1 - 24;
  ctx.font = `900 44px ${FONT_FAM}`;
  const upper = words.map((w) => String(w).toUpperCase());
  const sp = 14;
  let totalW = upper.reduce((s, w) => s + ctx.measureText(w).width, 0) + sp * (upper.length - 1);
  const scale = totalW > maxW ? maxW / totalW : 1.0;

  ctx.translate(SAFE_CX, Math.min(SAFE_Y2 - 44, Math.max(SAFE_Y1 + 120, y)));
  ctx.scale(scale, scale);

  // Subtle dark readable scrim behind text line
  rRect(ctx, -totalW * 0.5 - 22, -34, totalW + 44, 68, 10);
  ctx.fillStyle = 'rgba(7, 11, 18, 0.58)'; ctx.fill();

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  let cx = -totalW * 0.5;
  for (let i = 0; i < upper.length; i++) {
    const ww = ctx.measureText(upper[i]).width;
    const isAct = i === activeIdx;
    ctx.save();
    ctx.translate(cx + ww * 0.5, 0);
    if (isAct) ctx.scale(1.08, 1.08);
    ctx.lineWidth = 8; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4, 7, 12, 0.94)';
    ctx.strokeText(upper[i], -ww * 0.5, 1);
    ctx.fillStyle = isAct ? accentHex : '#f8fafc';
    ctx.fillText(upper[i], -ww * 0.5, 1);
    ctx.restore();
    cx += ww + sp;
  }
  ctx.restore();
}

export function drawTelemetryGaugeV10(ctx, valueStr, unitStr, labelStr, frac01 = 0.7, opts = {}) {
  const x = opts.x ?? (SAFE_X2 - 156);
  const y = opts.y ?? (SAFE_Y1 + 118);
  const accent = opts.accent || '#ef4444';
  ctx.save();
  rRect(ctx, x, y, 146, 98, 8);
  ctx.fillStyle = 'rgba(10, 15, 24, 0.86)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94a3b8'; ctx.font = `800 14px ${FONT_FAM}`;
  ctx.fillText(labelStr.toUpperCase(), x + 73, y + 18);

  ctx.fillStyle = '#ffffff'; ctx.font = `900 40px ${FONT_FAM}`;
  ctx.fillText(valueStr, x + 73, y + 50);
  ctx.fillStyle = accent; ctx.font = `800 15px ${FONT_FAM}`;
  ctx.fillText(unitStr.toUpperCase(), x + 73, y + 74);

  // Sharp telemetry progress bar along bottom edge
  rRect(ctx, x + 12, y + 85, 122, 6, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  rRect(ctx, x + 12, y + 85, Math.max(6, 122 * clamp01(frac01)), 6, 3);
  ctx.fillStyle = accent; ctx.fill();
  ctx.restore();
}

export function drawQuizV10(ctx, countSec, maxSec, options, revealIdx = -1, pAnim = 1.0) {
  ctx.save();
  const topY = SAFE_Y1 + 16;

  // Header
  rRect(ctx, SAFE_CX - 220, topY, 440, 44, 8);
  ctx.fillStyle = 'rgba(185, 28, 28, 0.94)'; ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 25px ${FONT_FAM}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('DECIDE IN 3 SECONDS', SAFE_CX, topY + 23);

  // Circular countdown arc ring
  const cy = topY + 96;
  const r = 38;
  const frac = clamp01(countSec / Math.max(0.01, maxSec));
  ctx.beginPath(); ctx.arc(SAFE_CX, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 15, 24, 0.88)'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.stroke();

  ctx.beginPath();
  ctx.arc(SAFE_CX, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
  ctx.strokeStyle = countSec <= 1.2 ? '#ef4444' : '#f59e0b';
  ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.stroke();

  ctx.fillStyle = '#ffffff'; ctx.font = `900 36px ${FONT_FAM}`;
  ctx.fillText(String(Math.max(1, Math.ceil(countSec))), SAFE_CX, cy + 2);

  // Crisp dark glass A / B / C cards inside SAFE_X1..SAFE_X2
  const cw = 680;
  const cx = SAFE_CX - cw / 2;
  const letters = ['A', 'B', 'C'];
  const lCols = ['#ef4444', '#f59e0b', '#10b981'];
  for (let i = 0; i < options.length; i++) {
    const u = clamp01((pAnim - i * 0.14) / 0.35);
    if (u <= 0) continue;
    const ease = easeOutCubic(u);
    const oy = topY + 154 + i * 74;
    const isRev = revealIdx === i;
    ctx.save();
    ctx.globalAlpha = ease;
    ctx.translate((1 - ease) * -28, 0);
    rRect(ctx, cx, oy, cw, 62, 8);
    ctx.fillStyle = isRev ? 'rgba(16, 185, 129, 0.28)' : 'rgba(10, 15, 24, 0.88)';
    ctx.fill();
    ctx.strokeStyle = isRev ? '#10b981' : 'rgba(255,255,255,0.20)';
    ctx.lineWidth = isRev ? 2.8 : 1.5; ctx.stroke();

    rRect(ctx, cx + 10, oy + 10, 42, 42, 6);
    ctx.fillStyle = lCols[i] || '#38bdf8'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `900 26px ${FONT_FAM}`;
    ctx.textAlign = 'center'; ctx.fillText(letters[i], cx + 31, oy + 32);

    ctx.fillStyle = '#f8fafc'; ctx.font = `800 25px ${FONT_FAM}`;
    ctx.textAlign = 'left'; ctx.fillText(options[i], cx + 68, oy + 32);
    ctx.restore();
  }
  ctx.restore();
}

export function drawChecklistV10(ctx, title, steps, doneCount, activeIdx = -1, opts = {}) {
  ctx.save();
  const bw = opts.width ?? 540;
  const bx = opts.x ?? (SAFE_X1 + 14);
  const by = opts.y ?? (SAFE_Y1 + 118); // safely below drawTopBadgeV10 + subBanner!
  const bh = 52 + steps.length * 48 + 10;

  rRect(ctx, bx, by, bw, bh, 9);
  ctx.fillStyle = 'rgba(10, 15, 24, 0.86)'; ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)'; ctx.lineWidth = 1.6; ctx.stroke();

  rRect(ctx, bx, by, bw, 42, 9);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.90)'; ctx.fill();
  ctx.fillStyle = '#052e16'; ctx.font = `900 20px ${FONT_FAM}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), bx + 16, by + 22);

  for (let i = 0; i < steps.length; i++) {
    const sy = by + 54 + i * 48;
    const isDone = i < doneCount;
    const isAct = i === activeIdx;
    rRect(ctx, bx + 12, sy, 32, 32, 6);
    ctx.fillStyle = isDone ? '#10b981' : isAct ? '#f59e0b' : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.fillStyle = isDone || isAct ? '#0b111b' : '#cbd5e1';
    ctx.font = `900 19px ${FONT_FAM}`; ctx.textAlign = 'center';
    ctx.fillText(isDone ? '✓' : String(i + 1), bx + 28, sy + 17);

    ctx.textAlign = 'left';
    ctx.fillStyle = isDone ? '#a7f3d0' : isAct ? '#ffffff' : '#94a3b8';
    ctx.font = `${isAct ? 900 : 700} 21px ${FONT_FAM}`;
    ctx.fillText(steps[i], bx + 56, sy + 17);
  }
  ctx.restore();
}

export function drawSummaryCardV10(ctx, headline, subline, items, stampText = 'SAVE & SHARE', pAnim = 1.0) {
  ctx.save();
  const cw = 720;
  const cx = SAFE_CX - cw / 2;
  const cy = SAFE_Y1 + 22;
  const ch = 398; // Compact upper safe zone (y: 292..690) -> BOTH adult faces stay 100% visible below!

  rRect(ctx, cx, cy, cw, ch, 12);
  ctx.fillStyle = 'rgba(9, 14, 22, 0.90)'; ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'; ctx.lineWidth = 2; ctx.stroke();

  rRect(ctx, cx, cy, cw, 82, 12);
  ctx.fillStyle = '#0f2942'; ctx.fill();
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx, cy + 79, cw, 3);

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 30px ${FONT_FAM}`;
  ctx.fillText(headline.toUpperCase(), SAFE_CX, cy + 32);
  ctx.fillStyle = '#93c5fd'; ctx.font = `700 17px ${FONT_FAM}`;
  ctx.fillText(subline.toUpperCase(), SAFE_CX, cy + 60);

  for (let i = 0; i < Math.min(3, items.length); i++) {
    const iy = cy + 102 + i * 80;
    rRect(ctx, cx + 22, iy, cw - 44, 68, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = 'rgba(16,185,129,0.40)'; ctx.lineWidth = 1.2; ctx.stroke();

    ctx.beginPath(); ctx.arc(cx + 56, iy + 34, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981'; ctx.fill();
    ctx.fillStyle = '#052e16'; ctx.font = `900 21px ${FONT_FAM}`;
    ctx.textAlign = 'center'; ctx.fillText(String(i + 1), cx + 56, iy + 35);

    const it = typeof items[i] === 'string' ? { title: items[i], sub: '' } : items[i];
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc'; ctx.font = `900 22px ${FONT_FAM}`;
    ctx.fillText(it.title, cx + 90, it.sub ? iy + 24 : iy + 35);
    if (it.sub) {
      ctx.fillStyle = '#94a3b8'; ctx.font = `600 16px ${FONT_FAM}`;
      ctx.fillText(it.sub, cx + 90, iy + 47);
    }
  }

  if (stampText && pAnim > 0.25) {
    const su = easeOutBack(clamp01((pAnim - 0.25) / 0.35));
    ctx.save();
    ctx.translate(SAFE_CX, cy + ch - 24);
    ctx.scale(su, su);
    rRect(ctx, -135, -20, 270, 40, 8);
    ctx.fillStyle = '#ef4444'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `900 21px ${FONT_FAM}`;
    ctx.textAlign = 'center'; ctx.fillText(stampText, 0, 1);
    ctx.restore();
  }
  ctx.restore();
}
