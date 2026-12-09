/**
 * Daniel Gomezz (@danielgomezz) — Toon-3D V6 Shared Engine Library (ES Module)
 * Native 1080x1920 @ 60 FPS CFR | US/Global Facebook Reels Golden Safe Zone (x:70..860, y:270..1360)
 *
 * Includes:
 *   - Math, easing & traumaShake utilities
 *   - 5-band soft-cel MeshToonMaterial + comic hull/edge ink outlines
 *   - Sculpted prop helpers: makeRoundedMesh (RoundedBoxGeometry), addTubeWithOutline (ZERO ghost tubes!), makeFlameGeo
 *   - createToonCharV6(): pelvis-rooted gap-free rig, exact 0.000000 mm X+Z 2-Bone Analytic Foot-Plant IK,
 *     per-shoe ground contact AO, US RANGER 911 helmet/turnout gear, MTB helmet, expressive continuous lip-sync
 *   - Facebook Reels Safe-Zone HUD Kit: progress bar, top episode badge, countdown quiz A/B/C (3s/4s),
 *     live 3-step checklist UI, imperial MPH gauge, comic speed lines, karaoke captions, CTA summary card
 */

import * as THREE from './node_modules/three/build/three.module.js';
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { THREE, RoundedBoxGeometry };

export const W = 1080;
export const H = 1920;
// Facebook Reels strict Golden Safe Zone: x: 70..860, y: 270..1360
export const FB_SAFE = { x1: 70, y1: 270, x2: 860, y2: 1360, cx: 465, w: 790 };
export const SAFE_CX = FB_SAFE.cx;
export const FONT_FAM = '"Segoe UI", Arial, "DejaVu Sans", sans-serif';

// =============================================================================
// 1. MATH, EASING & CAMERA TRAUMA SHAKE
// =============================================================================
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const smootherstep = (x) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOutCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeOutQuart = (x) => 1 - Math.pow(1 - clamp01(x), 4);
export const easeInOutCubic = (x) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeOutBack = (x, s = 1.6) => {
  const t = clamp01(x);
  const c3 = s + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
};
export function traumaShake(t, hitTime, amp = 0.042, decay = 9.5) {
  const dt = t - hitTime;
  if (dt < 0 || dt > 1.1) return { x: 0, y: 0, roll: 0 };
  const env = Math.exp(-dt * decay) * amp;
  return {
    x: (Math.sin(dt * 88) * 0.6 + Math.cos(dt * 143) * 0.4) * env,
    y: (Math.cos(dt * 96) * 0.6 + Math.sin(dt * 157) * 0.4) * env,
    roll: Math.sin(dt * 72) * env * 0.42,
  };
}

// =============================================================================
// 2. RENDERER, 5-BAND SOFT-CEL SHADER & SCULPTED PROP HELPERS
// =============================================================================
export function createV6Renderer(glCanvas, exposure = 1.12) {
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

function _buildToonGradient() {
  // V7 Ultra: smooth 8-band warm-bright soft-cel ramp (eliminates muddy grey banding!)
  const data = new Uint8Array([
    116, 114, 122, 255,
    144, 142, 148, 255,
    172, 170, 174, 255,
    198, 196, 198, 255,
    220, 219, 218, 255,
    238, 237, 235, 255,
    249, 248, 246, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 8, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const TOON_GRAD = _buildToonGradient();
export const toonMat = (params) => new THREE.MeshToonMaterial({ gradientMap: TOON_GRAD, ...params });
// V7 PBR-Hybrid Stylized Materials (Pixar / Zack D. Films sheen + crisp cel outlines!)
export const glossyMat = (params = {}) => new THREE.MeshPhysicalMaterial({
  roughness: 0.24, metalness: 0.08, clearcoat: 0.85, clearcoatRoughness: 0.14, ...params,
});
export const metalMat = (params = {}) => new THREE.MeshStandardMaterial({
  roughness: 0.24, metalness: 0.86, ...params,
});
export const glassMat = (params = {}) => new THREE.MeshPhysicalMaterial({
  color: 0xcffafe, transparent: true, opacity: 0.34, roughness: 0.05, metalness: 0.04,
  clearcoat: 1.0, clearcoatRoughness: 0.04, reflectivity: 0.96, side: THREE.DoubleSide, depthWrite: false, ...params,
});
export const waterMat = (params = {}) => new THREE.MeshPhongMaterial({
  color: 0x0ea5e9, specular: 0xe0f7ff, shininess: 150, transparent: true, opacity: 0.72,
  side: THREE.DoubleSide, depthWrite: false, ...params,
});
export const softMat = (params = {}) => new THREE.MeshStandardMaterial({
  roughness: 0.64, metalness: 0.0, ...params,
});

export function createStudioEnvMap(renderer, { top = '#e0f2fe', mid = '#fff7ed', bot = '#1e293b', accent = '#38bdf8' } = {}) {
  // V7.5 Cinema: procedural HDR-style studio reflection map so brushed steel, chrome, brass & clearcoat GLEAM!
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.00, top);
  bg.addColorStop(0.45, mid);
  bg.addColorStop(0.55, '#475569');
  bg.addColorStop(1.00, bot);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  // Crisp softbox studio highlight panels for liquid metallic specular streaks!
  g.fillStyle = 'rgba(255, 255, 255, 0.92)';
  g.fillRect(58, 22, 118, 56);
  g.fillRect(310, 18, 134, 48);
  g.fillStyle = 'rgba(254, 243, 199, 0.78)';
  g.fillRect(195, 76, 92, 34);
  g.fillStyle = accent; g.globalAlpha = 0.55;
  g.fillRect(20, 108, 472, 16);
  g.globalAlpha = 1.0;
  const eq = new THREE.CanvasTexture(c);
  eq.mapping = THREE.EquirectangularReflectionMapping;
  eq.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTex = pmrem.fromEquirectangular(eq).texture;
  eq.dispose(); pmrem.dispose();
  return envTex;
}

export function createStudioLightRig(scene, { shadowSize = 2048, shadowExtent = 9.0 } = {}) {
  const hemi = new THREE.HemisphereLight(0xdff2ff, 0x6b4c38, 1.08);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff2dc, 1.72);
  key.position.set(5.5, 11.0, 6.5);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 42;
  key.shadow.camera.left = -shadowExtent; key.shadow.camera.right = shadowExtent;
  key.shadow.camera.top = shadowExtent; key.shadow.camera.bottom = -shadowExtent;
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.020; key.shadow.radius = 2.6;
  scene.add(key); scene.add(key.target);
  const rim = new THREE.DirectionalLight(0x7dd3fc, 1.18);
  rim.position.set(-6.5, 6.2, -7.5);
  scene.add(rim); scene.add(rim.target);
  const fill = new THREE.DirectionalLight(0xffdfc4, 0.52);
  fill.position.set(-4.5, 2.5, 5.5);
  scene.add(fill); scene.add(fill.target);
  return { hemi, key, rim, fill };
}

export const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x110e16, side: THREE.BackSide });
export const EDGE_MAT = new THREE.LineBasicMaterial({ color: 0x16121c, transparent: true, opacity: 0.58 });

export function addHullOutline(mesh, scale = 1.04) {
  const out = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
  if (typeof scale === 'number') out.scale.setScalar(scale);
  else out.scale.set(scale[0], scale[1], scale[2]);
  mesh.add(out);
  return out;
}

export function addInkEdges(mesh, threshold = 24) {
  const line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, threshold), EDGE_MAT);
  mesh.add(line);
  return line;
}

/**
 * ALWAYS use this for curved TubeGeometry (cables, hoses, bike frames, handlebars)!
 * NEVER call addHullOutline() on curved TubeGeometry (it offsets a floating ghost tube).
 */
export function addTubeWithOutline(parent, curve, tubularSegs, radius, material, radialSegs = 10, outlinePad = 0.007, castShadow = true) {
  const inner = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false), material);
  inner.castShadow = castShadow;
  const outer = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegs, radius + outlinePad, radialSegs, false), OUTLINE_MAT);
  parent.add(inner, outer);
  return { inner, outer };
}

/**
 * Chamfered sculpted box using Three.js RoundedBoxGeometry (replaces ugly sharp flat boxes!).
 */
export function makeRoundedMesh(w, h, d, radius, material, { segments = 3, outline = 0, edges = false, castShadow = true, receiveShadow = true } = {}) {
  const r = Math.min(radius, Math.min(w, h, d) * 0.45);
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segments, r), material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (outline) addHullOutline(mesh, outline);
  if (edges) addInkEdges(mesh, typeof edges === 'number' ? edges : 28);
  return mesh;
}

/**
 * Sculpted organic teardrop LatheGeometry flame (replaces stiff cones!).
 */
export function makeFlameGeo(rad, h, segs = 12) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    const r = rad * Math.sin(Math.pow(s, 0.60) * Math.PI) * (1.0 - s * 0.24);
    pts.push(new THREE.Vector2(Math.max(0.002, r), s * h));
  }
  return new THREE.LatheGeometry(pts, segs);
}

export function makeRadialTex(c0, c1) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(128, 128, 8, 128, 128, 122);
  rg.addColorStop(0, c0); rg.addColorStop(0.5, c1); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const CONTACT_AO_TEX = makeRadialTex('rgba(10, 8, 14, 0.72)', 'rgba(10, 8, 14, 0.26)');

// =============================================================================
// 3. TOON-3D V6 CHARACTER RIG — EXACT 0.000000 mm X+Z 2-BONE ANALYTIC LEG IK!
//    headgear: 'hair' | 'mtb_helmet' | 'ranger911' | 'cap'
//    outfit:   'ranger911' | 'trail_rider' | 'casual' (or pass custom drawTorsoFn(tg))
// =============================================================================
export function createToonCharV6(cfg = {}) {
  const role = cfg.role || 'hero';
  const headgear = cfg.headgear || (role === 'ranger911' ? 'ranger911' : 'hair');
  const outfit = cfg.outfit || (role === 'ranger911' ? 'ranger911' : 'casual');
  const root = new THREE.Group();

  // Body soft AO + per-shoe contact AO discs locked under ±0.132 X!
  const aoMat = new THREE.MeshBasicMaterial({ map: CONTACT_AO_TEX, transparent: true, opacity: 0.34, depthWrite: false });
  const aoDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.72), aoMat);
  aoDisc.rotation.x = -Math.PI / 2; aoDisc.position.y = 0.010; root.add(aoDisc);

  const footAoLMat = new THREE.MeshBasicMaterial({ map: CONTACT_AO_TEX, transparent: true, opacity: 0.82, depthWrite: false });
  const footAoL = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.36), footAoLMat);
  footAoL.rotation.x = -Math.PI / 2; footAoL.position.set(-0.132, 0.012, 0.05); root.add(footAoL);

  const footAoRMat = new THREE.MeshBasicMaterial({ map: CONTACT_AO_TEX, transparent: true, opacity: 0.82, depthWrite: false });
  const footAoR = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.36), footAoRMat);
  footAoR.rotation.x = -Math.PI / 2; footAoR.position.set(0.132, 0.012, 0.05); root.add(footAoR);

  const skinHex = cfg.skinHex ?? (role === 'ranger911' ? 0xf0be95 : 0xffcaa4);
  const skinCss = cfg.skin || (role === 'ranger911' ? '#f0be95' : '#ffcaa4');
  const irisCss = cfg.irisColor || (role === 'ranger911' ? '#4a2e1d' : '#2563eb');
  const irisLightCss = cfg.irisLight || (role === 'ranger911' ? '#92623f' : '#60a5fa');
  const hairHex = cfg.hairHex ?? 0x2b1e16;
  const hairCss = cfg.hair || '#2b1e16';
  const skinMat = cfg.pbrSkin ? softMat({ color: skinHex, roughness: 0.56 }) : toonMat({ color: skinHex });
  const hairMat = toonMat({ color: hairHex });
  const sleeveMat = toonMat({ color: cfg.sleeveHex ?? (role === 'ranger911' ? 0xdc2626 : 0x0284c7) });
  const longSleeve = cfg.longSleeve ?? true;
  const forearmMat = longSleeve ? sleeveMat : skinMat;
  const pantMat = toonMat({ color: cfg.pantHex ?? 0x1e293b });
  const shoeMat = toonMat({ color: cfg.shoeHex ?? 0x0f172a });
  const soleMat = toonMat({ color: cfg.soleHex ?? (role === 'ranger911' ? 0xfacc15 : 0xf8fafc) });

  const fc = document.createElement('canvas'); fc.width = 1024; fc.height = 1024;
  const fg = fc.getContext('2d');
  const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace;

  const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024;
  const tg = tc.getContext('2d');
  tg.fillStyle = cfg.shirt || (role === 'ranger911' ? '#dc2626' : '#0284c7');
  tg.fillRect(0, 0, 1024, 1024);

  if (typeof cfg.drawTorsoFn === 'function') {
    cfg.drawTorsoFn(tg);
  } else if (outfit === 'ranger911') {
    // Iconic US RANGER 911 / RESCUE 911 hi-vis turnout coat!
    tg.fillStyle = '#991b1b'; tg.fillRect(486, 0, 52, 1024);
    tg.strokeStyle = '#181312'; tg.lineWidth = 8;
    tg.beginPath(); tg.moveTo(512, 0); tg.lineTo(512, 1024); tg.stroke();
    for (const ry of [430, 770]) {
      tg.fillStyle = '#fde047'; tg.fillRect(0, ry, 1024, 92);
      tg.fillStyle = '#e2e8f0'; tg.fillRect(0, ry + 27, 1024, 38);
      tg.strokeStyle = '#181312'; tg.lineWidth = 6;
      tg.beginPath(); tg.moveTo(0, ry); tg.lineTo(1024, ry); tg.stroke();
      tg.beginPath(); tg.moveTo(0, ry + 92); tg.lineTo(1024, ry + 92); tg.stroke();
    }
    tg.fillStyle = '#0f172a'; tg.strokeStyle = '#fde047'; tg.lineWidth = 8;
    tg.beginPath(); tg.roundRect(542, 184, 168, 92, 14); tg.fill(); tg.stroke();
    tg.fillStyle = '#fde047'; tg.font = `900 26px ${FONT_FAM}`; tg.textAlign = 'center'; tg.textBaseline = 'middle';
    tg.fillText('RANGER', 626, 214);
    tg.fillStyle = '#ffffff'; tg.font = `900 34px ${FONT_FAM}`;
    tg.fillText('911', 626, 250);
    // Radio mic tab on left chest
    tg.fillStyle = '#1e293b'; tg.strokeStyle = '#141110'; tg.lineWidth = 6;
    tg.fillRect(344, 200, 92, 70); tg.strokeRect(344, 200, 92, 70);
    tg.fillStyle = '#38bdf8'; tg.fillRect(360, 216, 60, 14);
    // Cargo utility pockets
    tg.fillStyle = '#1e293b';
    tg.fillRect(352, 585, 118, 92); tg.strokeRect(352, 585, 118, 92);
    tg.fillRect(554, 585, 118, 92); tg.strokeRect(554, 585, 118, 92);
  } else if (outfit === 'trail_rider') {
    // Athletic US mountain biker jersey + chevron racing stripes + hydration pack straps!
    tg.fillStyle = '#0f172a'; tg.fillRect(0, 740, 1024, 284);
    tg.fillStyle = '#f97316'; tg.fillRect(0, 380, 1024, 58);
    tg.fillStyle = '#fef08a'; tg.fillRect(0, 438, 1024, 22);
    // Front zipper line
    tg.strokeStyle = '#0f172a'; tg.lineWidth = 8;
    tg.beginPath(); tg.moveTo(512, 0); tg.lineTo(512, 340); tg.stroke();
    // Backpack / hydration straps over shoulders
    tg.fillStyle = '#1e293b'; tg.strokeStyle = '#0f172a'; tg.lineWidth = 6;
    for (const sx of [366, 618]) {
      tg.fillRect(sx, 0, 40, 820); tg.strokeRect(sx, 0, 40, 820);
    }
    // Chest buckle strap
    tg.fillRect(366, 312, 292, 26); tg.strokeRect(366, 312, 292, 26);
    // Rider number patch
    tg.fillStyle = '#f8fafc'; tg.strokeStyle = '#0f172a'; tg.lineWidth = 7;
    tg.beginPath(); tg.roundRect(434, 495, 156, 86, 14); tg.fill(); tg.stroke();
    tg.fillStyle = '#0f172a'; tg.font = `italic 900 44px ${FONT_FAM}`; tg.textAlign = 'center'; tg.textBaseline = 'middle';
    tg.fillText(cfg.badgeText || 'TRAIL', 512, 538);
  } else if (outfit === 'driver_hoodie') {
    // V7 US casual layered zip hoodie w/ soft shading folds, white drawstrings & ribbed hem!
    const fGrad = tg.createLinearGradient(0, 0, 0, 1024);
    fGrad.addColorStop(0, 'rgba(255,255,255,0.10)');
    fGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
    fGrad.addColorStop(1, 'rgba(15,23,42,0.22)');
    tg.fillStyle = fGrad; tg.fillRect(0, 0, 1024, 1024);
    // Subtle chest color-block stripe
    tg.fillStyle = cfg.accent || '#f59e0b'; tg.fillRect(0, 360, 1024, 54);
    tg.fillStyle = '#ffffff'; tg.fillRect(0, 414, 1024, 18);
    // Center matte-silver zipper seam + zipper teeth ticks
    tg.strokeStyle = '#0f172a'; tg.lineWidth = 10;
    tg.beginPath(); tg.moveTo(512, 0); tg.lineTo(512, 920); tg.stroke();
    tg.strokeStyle = '#cbd5e1'; tg.lineWidth = 4; tg.setLineDash([8, 8]);
    tg.beginPath(); tg.moveTo(512, 0); tg.lineTo(512, 920); tg.stroke();
    tg.setLineDash([]);
    // White hoodie drawstrings w/ dark metal aglets
    tg.strokeStyle = '#f8fafc'; tg.lineWidth = 11; tg.lineCap = 'round';
    tg.beginPath(); tg.moveTo(466, 40); tg.quadraticCurveTo(458, 175, 468, 285); tg.stroke();
    tg.beginPath(); tg.moveTo(558, 40); tg.quadraticCurveTo(566, 175, 556, 285); tg.stroke();
    tg.fillStyle = '#334155';
    tg.fillRect(461, 278, 14, 26); tg.fillRect(549, 278, 14, 26);
    // Kangaroo split front pockets w/ topstitch
    tg.fillStyle = 'rgba(15, 23, 42, 0.22)'; tg.strokeStyle = 'rgba(15, 23, 42, 0.65)'; tg.lineWidth = 6;
    tg.beginPath(); tg.roundRect(338, 560, 150, 170, 18); tg.fill(); tg.stroke();
    tg.beginPath(); tg.roundRect(536, 560, 150, 170, 18); tg.fill(); tg.stroke();
    // Embroidered left chest emblem
    tg.fillStyle = '#0f172a'; tg.strokeStyle = '#ffffff'; tg.lineWidth = 5;
    tg.beginPath(); tg.roundRect(558, 210, 96, 62, 12); tg.fill(); tg.stroke();
    tg.fillStyle = '#fde047'; tg.font = `italic 900 28px ${FONT_FAM}`; tg.textAlign = 'center'; tg.textBaseline = 'middle';
    tg.fillText(cfg.badgeText || 'USA', 606, 242);
    // Ribbed dark waist hem + subtle vertical fabric folds
    tg.fillStyle = '#0f172a'; tg.fillRect(0, 865, 1024, 159);
    tg.strokeStyle = 'rgba(255,255,255,0.08)'; tg.lineWidth = 4;
    for (let x = 0; x < 1024; x += 28) { tg.beginPath(); tg.moveTo(x, 865); tg.lineTo(x, 1024); tg.stroke(); }
  } else if (outfit === 'office_casual') {
    // V7.5 crisp US smart-casual sweater vest over collared dress shirt + tie + ID lanyard!
    const fGrad = tg.createLinearGradient(0, 0, 0, 1024);
    fGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
    fGrad.addColorStop(0.55, 'rgba(0,0,0,0)');
    fGrad.addColorStop(1, 'rgba(15,23,42,0.24)');
    tg.fillStyle = fGrad; tg.fillRect(0, 0, 1024, 1024);
    // Crisp white dress shirt V-neck cutout
    tg.fillStyle = '#f8fafc';
    tg.beginPath(); tg.moveTo(418, 0); tg.lineTo(606, 0); tg.lineTo(512, 290); tg.closePath(); tg.fill();
    tg.strokeStyle = '#0f172a'; tg.lineWidth = 7; tg.stroke();
    // Striped amber-navy necktie!
    tg.fillStyle = cfg.accent || '#f59e0b';
    tg.beginPath(); tg.moveTo(492, 24); tg.lineTo(532, 24); tg.lineTo(524, 246); tg.lineTo(512, 282); tg.lineTo(500, 246); tg.closePath(); tg.fill();
    tg.strokeStyle = '#0f172a'; tg.lineWidth = 5; tg.stroke();
    // Subtle vertical knit ribs on sweater
    tg.strokeStyle = 'rgba(255,255,255,0.06)'; tg.lineWidth = 4;
    for (let x = 0; x < 1024; x += 26) { tg.beginPath(); tg.moveTo(x, 0); tg.lineTo(x, 860); tg.stroke(); }
    // Office lanyard strap + glossy security badge (`ID 40`)
    tg.strokeStyle = '#38bdf8'; tg.lineWidth = 10;
    tg.beginPath(); tg.moveTo(430, 0); tg.quadraticCurveTo(445, 290, 512, 415); tg.quadraticCurveTo(579, 290, 594, 0); tg.stroke();
    tg.fillStyle = '#ffffff'; tg.strokeStyle = '#0f172a'; tg.lineWidth = 6;
    tg.beginPath(); tg.roundRect(466, 412, 92, 118, 10); tg.fill(); tg.stroke();
    tg.fillStyle = '#0284c7'; tg.fillRect(470, 416, 84, 28);
    tg.fillStyle = '#0f172a'; tg.font = `900 22px ${FONT_FAM}`; tg.textAlign = 'center'; tg.textBaseline = 'middle';
    tg.fillText(cfg.badgeText || 'ALEX', 512, 474);
    tg.fillStyle = '#64748b'; tg.fillRect(482, 500, 60, 10);
    // Leather belt + brass buckle at bottom
    tg.fillStyle = '#3b2416'; tg.fillRect(0, 865, 1024, 72);
    tg.fillStyle = '#0f172a'; tg.fillRect(0, 937, 1024, 87);
    tg.fillStyle = '#fbbf24'; tg.strokeStyle = '#0f172a'; tg.lineWidth = 5;
    tg.beginPath(); tg.roundRect(472, 874, 80, 54, 8); tg.fill(); tg.stroke();
  } else {
    tg.fillStyle = cfg.accent || '#38bdf8'; tg.fillRect(0, 420, 1024, 42);
    tg.fillStyle = '#1e293b'; tg.fillRect(0, 860, 1024, 164);
  }
  const torsoTex = new THREE.CanvasTexture(tc); torsoTex.colorSpace = THREE.SRGBColorSpace;

  // Shared pelvis pivot (BOTH torso & legs attach here -> ZERO floating gap!)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.616, 0);
  root.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 18), pantMat);
  pelvisMesh.scale.set(1.06, 0.58, 0.90); pelvisMesh.position.set(0, 0.01, 0);
  pelvisMesh.castShadow = true; addHullOutline(pelvisMesh, [1.05, 1.07, 1.05]);
  pelvisPivot.add(pelvisMesh);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.04, 0);
  pelvisPivot.add(torsoPivot);

  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const s = i / 20;
    const y = lerp(-0.04, 0.64, s);
    let r;
    if (s < 0.12) r = lerp(0.26, 0.325, smoothstep(s / 0.12));
    else if (s < 0.78) r = lerp(0.33, 0.265, (s - 0.12) / 0.66) + Math.sin(s * Math.PI) * 0.032;
    else r = lerp(0.285, 0.115, smoothstep((s - 0.78) / 0.22));
    pts.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 32, -Math.PI, Math.PI * 2), toonMat({ map: torsoTex }));
  torsoMesh.castShadow = true; addHullOutline(torsoMesh, [1.042, 1.024, 1.042]);
  torsoPivot.add(torsoMesh);

  if (outfit === 'trail_rider') {
    // Sculpted 3D hydration backpack on back!
    const pack = makeRoundedMesh(0.36, 0.44, 0.16, 0.055, toonMat({ color: 0x1e293b }), { outline: 1.06 });
    pack.position.set(0, 0.32, -0.32);
    torsoPivot.add(pack);
    const stripe = makeRoundedMesh(0.28, 0.07, 0.03, 0.01, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    stripe.position.set(0, 0.42, -0.40);
    torsoPivot.add(stripe);
  }

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.046, 12, 24), toonMat({ color: cfg.collarHex ?? (role === 'ranger911' ? 0x991b1b : 0x0369a1) }));
  collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.615, 0);
  addHullOutline(collar, 1.12); torsoPivot.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.108, 0.16, 16), skinMat);
  neck.position.set(0, 0.68, 0); addHullOutline(neck, [1.10, 1.01, 1.10]); torsoPivot.add(neck);

  // === HEAD PIVOT ===
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.94, 0);
  torsoPivot.add(headPivot);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.318, 36, 28, -Math.PI / 2, Math.PI * 2),
    toonMat({ map: faceTex })
  );
  headMesh.scale.set(1.03, 0.97, 0.98); headMesh.castShadow = true;
  addHullOutline(headMesh, 1.038); headPivot.add(headMesh);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), skinMat);
    ear.position.set(sx * 0.318, -0.015, -0.01); ear.scale.set(0.52, 0.94, 0.65);
    addHullOutline(ear, 1.15); headPivot.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat);
  nose.scale.set(0.95, 0.85, 1.15); nose.position.set(0, -0.015, 0.310);
  addHullOutline(nose, 1.14); headPivot.add(nose);

  if (headgear === 'ranger911') {
    // V7 Glossy clearcoat American fire/rescue 911 helmet!
    const helmRed = glossyMat({ color: cfg.helmetHex ?? 0xdc2626, roughness: 0.20, clearcoat: 0.92 });
    const helmYel = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const hDome = new THREE.Mesh(new THREE.SphereGeometry(0.356, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.46), helmRed);
    hDome.position.set(0, 0.118, -0.01); hDome.rotation.x = -0.14; hDome.castShadow = true;
    addHullOutline(hDome, 1.045); headPivot.add(hDome);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.042, 10, 32), helmRed);
    brim.rotation.x = Math.PI / 2 - 0.14; brim.scale.set(1.02, 1.18, 0.72);
    brim.position.set(0, 0.188, -0.02); addHullOutline(brim, 1.07); headPivot.add(brim);
    const hBand = new THREE.Mesh(new THREE.TorusGeometry(0.372, 0.018, 8, 32), helmYel);
    hBand.rotation.x = Math.PI / 2 - 0.14; hBand.position.set(0, 0.228, -0.01); headPivot.add(hBand);
    const crest = makeRoundedMesh(0.088, 0.14, 0.48, 0.025, helmRed, { outline: 1.08 });
    crest.position.set(0, 0.455, -0.04); crest.rotation.x = -0.12; headPivot.add(crest);
    const sc = document.createElement('canvas'); sc.width = 128; sc.height = 128;
    const sg = sc.getContext('2d');
    sg.fillStyle = '#fde047'; sg.fillRect(0, 0, 128, 128);
    sg.strokeStyle = '#0f172a'; sg.lineWidth = 10; sg.strokeRect(5, 5, 118, 118);
    sg.fillStyle = '#dc2626'; sg.font = `900 54px ${FONT_FAM}`; sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.fillText('911', 64, 68);
    const sTex = new THREE.CanvasTexture(sc); sTex.colorSpace = THREE.SRGBColorSpace;
    const shield = makeRoundedMesh(0.18, 0.165, 0.045, 0.012, new THREE.MeshBasicMaterial({ map: sTex }), { edges: true });
    shield.position.set(0, 0.318, 0.315); shield.rotation.x = -0.22; headPivot.add(shield);
  } else if (headgear === 'mtb_helmet') {
    // Sleek sculpted US mountain-bike trail helmet with visor, vents & chin strap (sits HIGH above eyebrows!)
    const shellCol = toonMat({ color: cfg.helmetHex ?? 0x0f172a });
    const trimCol = toonMat({ color: cfg.helmetAccentHex ?? 0xf97316 });
    const hShell = new THREE.Mesh(new THREE.SphereGeometry(0.354, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.48), shellCol);
    hShell.scale.set(1.03, 0.96, 1.14); hShell.position.set(0, 0.095, -0.04); hShell.rotation.x = -0.22;
    hShell.castShadow = true; addHullOutline(hShell, 1.04); headPivot.add(hShell);
    // Bright orange aero racing stripe along crest
    const hStripe = makeRoundedMesh(0.085, 0.06, 0.56, 0.02, trimCol, { outline: 1.06 });
    hStripe.position.set(0, 0.39, -0.05); hStripe.rotation.x = -0.18; headPivot.add(hStripe);
    // Aggressive angled MTB sun visor
    const visor = makeRoundedMesh(0.38, 0.026, 0.22, 0.010, trimCol, { outline: 1.07 });
    visor.position.set(0, 0.25, 0.32); visor.rotation.x = -0.16; headPivot.add(visor);
    // Air vents (crisp silver/dark recesses on top sides)
    for (const sx of [-1, 1]) {
      const vent = makeRoundedMesh(0.065, 0.032, 0.22, 0.01, new THREE.MeshBasicMaterial({ color: 0x334155 }));
      vent.position.set(sx * 0.145, 0.365, 0.02); vent.rotation.z = -sx * 0.42; headPivot.add(vent);
    }
    // Hair tuft peeking at nape/temples
    for (const sx of [-1, 1]) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), hairMat);
      tuft.position.set(sx * 0.25, 0.16, 0.14); tuft.scale.set(0.7, 0.65, 1.0); headPivot.add(tuft);
    }
  } else {
    const hCap = new THREE.Mesh(new THREE.SphereGeometry(0.328, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat);
    hCap.position.set(0, 0.066, -0.02); hCap.rotation.x = -0.35; hCap.scale.set(1.04, 0.98, 1.03);
    addHullOutline(hCap, 1.04); headPivot.add(hCap);
    for (const [qx, qy, qz, sx, sy, sz, rz] of [
      [ 0.03, 0.35, 0.14, 0.155, 0.10, 0.135, -0.24],
      [-0.11, 0.32, 0.16, 0.135, 0.09, 0.120,  0.24],
      [ 0.16, 0.28, 0.14, 0.118, 0.08, 0.105, -0.42],
      [-0.21, 0.24, 0.10, 0.095, 0.07, 0.096,  0.46],
      [ 0.22, 0.24, 0.09, 0.090, 0.07, 0.095, -0.48],
    ]) {
      const tf = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), hairMat);
      tf.position.set(qx, qy, qz); tf.scale.set(sx, sy, sz); tf.rotation.z = rz;
      addHullOutline(tf, 1.08); headPivot.add(tf);
    }
  }

  // === FULL SLEEVED ARMS + SPHERICAL JOINTS + HANDS ===
  function makeArm(side) {
    const sh = new THREE.Group(); sh.position.set(side * 0.295, 0.495, 0.01);
    const shBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), sleeveMat);
    shBall.castShadow = true; addHullOutline(shBall, 1.09); sh.add(shBall);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.070, 0.24, 16), sleeveMat);
    upper.position.y = -0.12; upper.castShadow = true; addHullOutline(upper, [1.10, 1.02, 1.10]); sh.add(upper);

    if (!longSleeve) {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.071, 0.016, 8, 18), toonMat({ color: cfg.collarHex ?? 0x0369a1 }));
      cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.225; sh.add(cuff);
    }

    const el = new THREE.Group(); el.position.y = -0.24; sh.add(el);
    const elBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), forearmMat);
    elBall.castShadow = true; addHullOutline(elBall, 1.09); el.add(elBall);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.054, 0.23, 14), forearmMat);
    lower.position.y = -0.115; lower.castShadow = true; addHullOutline(lower, [1.11, 1.02, 1.11]); el.add(lower);

    if (outfit === 'ranger911') {
      const rf = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.016, 8, 18), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      rf.rotation.x = Math.PI / 2; rf.position.y = -0.19; el.add(rf);
    }

    const hand = new THREE.Group(); hand.position.y = -0.245; el.add(hand);
    const handMat = cfg.gloveHex ? toonMat({ color: cfg.gloveHex }) : skinMat;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), handMat);
    palm.scale.set(0.95, 1.08, 0.85); palm.castShadow = true; addHullOutline(palm, 1.11); hand.add(palm);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.036, 6, 8), handMat);
    thumb.position.set(-side * 0.048, -0.005, 0.036); thumb.rotation.set(0.3, 0, side * 0.65);
    addHullOutline(thumb, 1.15); hand.add(thumb);
    const pointFinger = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.076, 6, 8), handMat);
    pointFinger.position.set(0, -0.090, 0.015); addHullOutline(pointFinger, 1.16); pointFinger.visible = false; hand.add(pointFinger);

    torsoPivot.add(sh);
    return { sh, el, hand, pointFinger };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // === PELVIS-PARENTED ARTICULATED LEGS + ROUNDED SHOES ===
  function makeLeg(side) {
    const hip = new THREE.Group(); hip.position.set(side * 0.132, -0.02, 0);
    hip.add(new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 14), pantMat));
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.27, 16), pantMat);
    thigh.position.y = -0.13; thigh.castShadow = true; addHullOutline(thigh, [1.09, 1.02, 1.09]); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.26; hip.add(knee);
    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.079, 14, 12), pantMat);
    addHullOutline(kneeBall, 1.09); knee.add(kneeBall);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.064, 0.26, 16), pantMat);
    shin.position.y = -0.13; shin.castShadow = true; addHullOutline(shin, [1.10, 1.02, 1.10]); knee.add(shin);
    if (outfit === 'ranger911') {
      const ankRf = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.015, 8, 18), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      ankRf.rotation.x = Math.PI / 2; ankRf.position.y = -0.21; knee.add(ankRf);
    }
    const foot = new THREE.Group(); foot.position.y = -0.255; knee.add(foot);
    foot.add(new THREE.Mesh(new THREE.SphereGeometry(0.063, 12, 10), pantMat));
    const shoeHeel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.070, 0.068, 16), shoeMat);
    shoeHeel.position.set(0, -0.032, 0); shoeHeel.castShadow = true; addHullOutline(shoeHeel, 1.08); foot.add(shoeHeel);
    const shoeToe = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), shoeMat);
    shoeToe.scale.set(0.98, 0.62, 1.48); shoeToe.position.set(0, -0.038, 0.070); shoeToe.castShadow = true; addHullOutline(shoeToe, 1.07); foot.add(shoeToe);
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.024, 18), soleMat);
    sole.scale.set(0.98, 1.0, 1.62); sole.position.set(0, -0.070, 0.052); sole.castShadow = true; addHullOutline(sole, [1.06, 1.16, 1.05]); foot.add(sole);
    pelvisPivot.add(hip);
    return { hip, knee, foot };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Expressive face texture painter
  function drawFace(opts = {}) {
    const {
      expr = 'neutral', mouth = 'auto', mouthOpen = 0.0,
      gazeX = 0, gazeY = 0, blinkAmt = 0.0,
      sweat = false, sweatSlide = 0.0, blush = false,
      browAsym = 0.0, t = 0.0, bubbles = false,
    } = opts;

    // 1. Warm sunlit skin base + subtle subsurface peach-rose depth (ZERO muddy/olive flat skin!)
    fg.fillStyle = skinCss; fg.fillRect(0, 0, 1024, 1024);
    const fHi = fg.createRadialGradient(512, 415, 24, 512, 445, 290);
    fHi.addColorStop(0, 'rgba(255, 246, 232, 0.24)');
    fHi.addColorStop(1, 'rgba(255, 246, 232, 0)');
    fg.fillStyle = fHi; fg.fillRect(200, 200, 624, 520);

    const chinG = fg.createLinearGradient(0, 560, 0, 920);
    chinG.addColorStop(0, 'rgba(145, 68, 36, 0)');
    chinG.addColorStop(0.65, 'rgba(145, 68, 36, 0.10)');
    chinG.addColorStop(1, 'rgba(110, 44, 22, 0.22)');
    fg.fillStyle = chinG; fg.fillRect(0, 560, 1024, 360);

    // Subtle warm under-nose shadow & temple framing shadow
    const nsG = fg.createRadialGradient(512, 548, 4, 512, 552, 34);
    nsG.addColorStop(0, 'rgba(138, 66, 38, 0.22)'); nsG.addColorStop(1, 'rgba(138, 66, 38, 0)');
    fg.fillStyle = nsG; fg.fillRect(465, 515, 94, 72);

    // 2. Hairline & natural temple fringe shadow
    fg.fillStyle = hairCss;
    fg.fillRect(0, 0, 1024, 278);
    fg.fillRect(0, 268, 272, 265);
    fg.fillRect(752, 268, 272, 265);
    // Subtle hair sheen highlight arc on crown
    fg.fillStyle = 'rgba(255, 255, 255, 0.08)';
    fg.beginPath(); fg.ellipse(512, 165, 220, 42, -0.05, 0, Math.PI * 2); fg.fill();
    fg.fillStyle = skinCss;
    fg.beginPath(); fg.ellipse(512, 388, 246, 134, 0, Math.PI, Math.PI * 2); fg.fill();
    // Soft ambient shadow cast onto upper forehead below hairline/helmet brim
    const brG = fg.createLinearGradient(0, 265, 0, 355);
    brG.addColorStop(0, 'rgba(82, 38, 20, 0.18)'); brG.addColorStop(1, 'rgba(82, 38, 20, 0)');
    fg.fillStyle = brG; fg.fillRect(260, 265, 504, 90);

    // 3. Always-on subtle healthy rosy cheek subsurface flush (boosted on panic/happy/hold_breath!)
    const isHold = expr === 'hold_breath' || mouth === 'hold_breath';
    const isHappy = expr === 'happy' || expr === 'relieved' || mouth === 'smile_open';
    const blushA = isHold ? 0.42 : blush ? 0.34 : isHappy ? 0.25 : 0.14;
    for (const cx of [388, 636]) {
      const rx = isHold ? 58 : 48, ry = isHold ? 38 : 26;
      const cg = fg.createRadialGradient(cx, 568, 4, cx, 568, rx);
      cg.addColorStop(0, `rgba(244, 96, 96, ${blushA.toFixed(2)})`);
      cg.addColorStop(0.6, `rgba(244, 114, 114, ${(blushA * 0.45).toFixed(2)})`);
      cg.addColorStop(1, 'rgba(244, 114, 114, 0)');
      fg.fillStyle = cg;
      fg.save(); fg.translate(cx, 568); fg.scale(1.0, ry / rx);
      fg.beginPath(); fg.arc(0, 0, rx, 0, Math.PI * 2); fg.fill();
      fg.restore();
    }
    // Warm bridge-of-nose tint
    const nbG = fg.createRadialGradient(512, 526, 2, 512, 526, 36);
    nbG.addColorStop(0, 'rgba(244, 114, 96, 0.14)'); nbG.addColorStop(1, 'rgba(244, 114, 96, 0)');
    fg.fillStyle = nbG; fg.fillRect(470, 495, 84, 62);

    const OL = '#1a1112';
    const mo = clamp01(mouthOpen);
    const gx = gazeX * 19, gy = gazeY * 12;

    // 4. PIXAR-STYLE NATURAL EXPRESSIVE EYES (almond contour, glossy iris, eyelid shadow, Duchenne lift!)
    for (const side of [-1, 1]) {
      const ex = 512 + side * 76, ey = 490;
      const isShock = expr === 'shock' || expr === 'panic';
      const isEffort = expr === 'effort' || expr === 'focused';
      const eb = isShock ? 0 : clamp01(blinkAmt);

      // Soft warm eye-socket ambient shading
      const skG = fg.createRadialGradient(ex, ey - 8, 12, ex, ey - 4, 58);
      skG.addColorStop(0, 'rgba(130, 62, 34, 0.13)'); skG.addColorStop(1, 'rgba(130, 62, 34, 0)');
      fg.fillStyle = skG; fg.beginPath(); fg.arc(ex, ey - 4, 58, 0, Math.PI * 2); fg.fill();

      fg.save();
      fg.translate(ex, ey);
      fg.lineCap = 'round'; fg.lineJoin = 'round';

      if (eb > 0.72) {
        // Warm natural curved blink arc + subtle eyelid crease above
        fg.strokeStyle = 'rgba(120, 56, 30, 0.35)'; fg.lineWidth = 5;
        fg.beginPath(); fg.moveTo(-28, -8); fg.quadraticCurveTo(0, -18, 28, -8); fg.stroke();
        fg.strokeStyle = OL; fg.lineWidth = 12;
        fg.beginPath(); fg.moveTo(-36, 4); fg.quadraticCurveTo(0, isHappy ? -10 : 18, 36, 4); fg.stroke();
      } else {
        const rx = isShock ? 43 : isHappy ? 41 : 40;
        const ry = (isShock ? 47 : isEffort ? 34 : isHappy ? 38 : 39) * Math.max(0.18, 1.0 - eb * 0.84);

        // Clip inside organic slightly-almond eyeball path
        const buildEyePath = () => {
          fg.beginPath();
          fg.moveTo(-rx, 3);
          fg.bezierCurveTo(-rx, -ry * 1.06, rx * 0.95, -ry * 1.06, rx, 2);
          fg.bezierCurveTo(rx, ry * 0.92, -rx, ry * 0.92, -rx, 3);
          fg.closePath();
        };

        // Sclera fill (warm soft off-white, not harsh digital pure white at bottom!)
        buildEyePath();
        const scG = fg.createLinearGradient(0, -ry, 0, ry);
        scG.addColorStop(0, '#dde5f0'); // upper eyelid shadow cast onto sclera!
        scG.addColorStop(0.28, '#ffffff');
        scG.addColorStop(0.88, '#ffffff');
        scG.addColorStop(1, '#e8eef5');
        fg.fillStyle = scG; fg.fill();

        fg.save();
        buildEyePath(); fg.clip();

        // Multi-layered glossy colored iris!
        const ix = gx * 0.65, iy = gy * 0.55 + (isShock ? 2 : 0);
        const irisR = isShock ? 17.5 : isHappy ? 25.5 : 23.5;
        const pupilR = isShock ? 9.5 : isHappy ? 13.5 : 12.2;

        // Outer dark limbal ring + gradient iris fill
        const irG = fg.createRadialGradient(ix, iy + irisR * 0.28, 2, ix, iy, irisR);
        irG.addColorStop(0, irisLightCss);
        irG.addColorStop(0.65, irisCss);
        irG.addColorStop(1, '#140f12');
        fg.fillStyle = irG;
        fg.beginPath(); fg.arc(ix, iy, irisR, 0, Math.PI * 2); fg.fill();

        // Warm bottom iris bounce crescent (Pixar eye glow!)
        fg.fillStyle = 'rgba(255, 255, 255, 0.22)';
        fg.beginPath(); fg.ellipse(ix, iy + irisR * 0.48, irisR * 0.46, irisR * 0.22, 0, 0, Math.PI * 2); fg.fill();

        // Deep dark pupil
        fg.fillStyle = '#0d090b';
        fg.beginPath(); fg.arc(ix, iy, pupilR, 0, Math.PI * 2); fg.fill();

        // Dual crisp white specular catchlights (brings instant life to the eyes!)
        fg.fillStyle = '#ffffff';
        fg.beginPath(); fg.ellipse(ix - irisR * 0.34, iy - irisR * 0.34, isShock ? 5.2 : 7.8, isShock ? 4.4 : 6.4, -0.35, 0, Math.PI * 2); fg.fill();
        fg.fillStyle = 'rgba(255,255,255,0.88)';
        fg.beginPath(); fg.arc(ix + irisR * 0.30, iy + irisR * 0.28, isShock ? 2.4 : 3.4, 0, Math.PI * 2); fg.fill();

        // Soft upper-eyelid shadow band across top of eyeball & iris
        fg.fillStyle = 'rgba(30, 41, 59, 0.16)';
        fg.fillRect(-rx - 6, -ry - 6, (rx + 6) * 2, ry * 0.36);

        // Angled upper eyelid for serious / focused / effort / chill / urgent / hold_breath
        if (expr === 'serious' || expr === 'focused' || expr === 'effort' || expr === 'chill' || expr === 'urgent') {
          const dropOut = expr === 'chill' ? -10 : expr === 'effort' ? -14 : -17;
          const dropIn = expr === 'chill' ? -10 : (expr === 'serious' || expr === 'urgent') ? -5 : -9;
          const yL = side < 0 ? dropOut : dropIn;
          const yR = side < 0 ? dropIn : dropOut;
          fg.fillStyle = skinCss;
          fg.beginPath();
          fg.moveTo(-rx - 8, -ry - 14); fg.lineTo(rx + 8, -ry - 14);
          fg.lineTo(rx + 8, yR); fg.quadraticCurveTo(0, (yL + yR) * 0.5 + 3, -rx - 8, yL);
          fg.closePath(); fg.fill();
          fg.strokeStyle = OL; fg.lineWidth = 10;
          fg.beginPath(); fg.moveTo(-rx - 4, yL); fg.quadraticCurveTo(0, (yL + yR) * 0.5 + 3, rx + 4, yR); fg.stroke();
        }

        // Duchenne lower-eyelid cheek push-up when smiling, relieved, holding breath, or intense effort!
        if (isHappy || isHold || expr === 'effort') {
          const lift = isHappy ? ry * 0.42 : isHold ? ry * 0.34 : ry * 0.24;
          const ly = ry - lift;
          fg.fillStyle = skinCss;
          fg.beginPath();
          fg.moveTo(-rx - 8, ry + 14); fg.lineTo(rx + 8, ry + 14);
          fg.lineTo(rx + 8, ly + 8); fg.quadraticCurveTo(0, ly - 9, -rx - 8, ly + 8);
          fg.closePath(); fg.fill();
          fg.strokeStyle = OL; fg.lineWidth = 6.5;
          fg.beginPath(); fg.moveTo(-rx + 2, ly + 5); fg.quadraticCurveTo(0, ly - 8, rx - 2, ly + 5); fg.stroke();
        }
        fg.restore();

        // Crisp subtle lower outline + thicker tapered upper lash line!
        buildEyePath();
        fg.strokeStyle = OL; fg.lineWidth = 5.5; fg.stroke();
        fg.strokeStyle = OL; fg.lineWidth = 12.5;
        fg.beginPath();
        fg.moveTo(-rx - 2, 1);
        fg.bezierCurveTo(-rx * 0.95, -ry * 1.07, rx * 0.92, -ry * 1.07, rx + 2, 0);
        fg.stroke();

        // Natural soft upper-eyelid fold crease line above eye!
        fg.strokeStyle = 'rgba(115, 54, 28, 0.36)'; fg.lineWidth = 4.2;
        fg.beginPath();
        fg.moveTo(-rx * 0.62, -ry - 8);
        fg.quadraticCurveTo(0, -ry - 17, rx * 0.62, -ry - 8);
        fg.stroke();
      }
      fg.restore();
    }

    // 5. SCULPTED TAPERED CURVED EYEBROWS (organic bezier shapes + auto speech lift + worry creases!)
    const talkBrow = mo * -11; // eyebrows naturally lift slightly on stressed spoken syllables!
    for (const side of [-1, 1]) {
      const bx = 512 + side * 78;
      const asym = side * browAsym * 14;
      const col = hairCss;
      fg.save();
      fg.translate(bx, talkBrow + asym);
      let xIn = -side * 34, yIn = 420, xMid = 0, yMid = 408, xOut = side * 38, yOut = 422;
      if (expr === 'shock') {
        yIn = 392; yMid = 368; yOut = 398;
      } else if (expr === 'panic') {
        // Authentic human fear/panic: INNER brows pinched UP, OUTER brows drooping DOWN!
        yIn = 382; yMid = 396; yOut = 420;
      } else if (expr === 'serious' || expr === 'urgent') {
        yIn = 434; yMid = 414; yOut = 404;
      } else if (expr === 'focused' || expr === 'effort') {
        yIn = 430; yMid = 416; yOut = 410;
      } else if (expr === 'happy' || expr === 'relieved') {
        yIn = 412; yMid = 394; yOut = 412;
      } else if (isHold) {
        yIn = 404; yMid = 394; yOut = 412;
      }
      // Draw soft drop shadow + sculpted thick-to-thin organic tapered brow!
      const drawTaperBrow = (dy, fillStyle) => {
        fg.fillStyle = fillStyle;
        fg.beginPath();
        fg.moveTo(xIn, yIn - 9 + dy);
        fg.quadraticCurveTo(xMid, yMid - 10 + dy, xOut, yOut - 4 + dy);
        fg.quadraticCurveTo(xOut + side * 4, yOut + dy, xOut, yOut + 4 + dy);
        fg.quadraticCurveTo(xMid, yMid + 7 + dy, xIn, yIn + 9 + dy);
        fg.quadraticCurveTo(xIn - side * 5, yIn + dy, xIn, yIn - 9 + dy);
        fg.closePath(); fg.fill();
      };
      drawTaperBrow(5, 'rgba(95, 44, 22, 0.20)');
      drawTaperBrow(0, col);
      fg.strokeStyle = OL; fg.lineWidth = 3.5; fg.stroke();
      fg.restore();
    }

    // Subtle glabella worry / concentration crease lines between inner brows!
    if (expr === 'panic' || expr === 'shock' || expr === 'urgent' || expr === 'focused' || expr === 'effort') {
      fg.strokeStyle = 'rgba(118, 54, 28, 0.42)'; fg.lineWidth = 4.2; fg.lineCap = 'round';
      for (const s of [-1, 1]) {
        fg.beginPath();
        fg.moveTo(512 + s * 11, 412 + talkBrow);
        fg.quadraticCurveTo(512 + s * 8, 427 + talkBrow, 512 + s * 11, 439 + talkBrow);
        fg.stroke();
      }
      if (expr === 'panic') {
        // Forehead tension wave lines
        fg.lineWidth = 3.5;
        fg.beginPath(); fg.moveTo(476, 366); fg.quadraticCurveTo(512, 358, 548, 366); fg.stroke();
      }
    }

    // 6. ORGANIC PHONEME-VARIED EXPRESSIVE MOUTH (cavity gradient, teeth arc, tongue, lower-lip glint!)
    fg.strokeStyle = OL; fg.lineWidth = 10.5; fg.lineCap = 'round'; fg.lineJoin = 'round';
    const my = 598;
    const drawLowerLipHighlight = (yPos, w = 22) => {
      fg.fillStyle = 'rgba(255, 226, 208, 0.48)';
      fg.beginPath(); fg.ellipse(512, yPos, w, 5.5, 0, 0, Math.PI * 2); fg.fill();
      fg.strokeStyle = 'rgba(128, 58, 34, 0.24)'; fg.lineWidth = 3.8;
      fg.beginPath(); fg.moveTo(512 - w * 0.7, yPos + 10); fg.quadraticCurveTo(512, yPos + 14, 512 + w * 0.7, yPos + 10); fg.stroke();
    };

    if (mouth === 'hold_breath' || expr === 'hold_breath') {
      // Adorable natural underwater puffed cheeks + tight pursed mouth!
      fg.strokeStyle = OL; fg.lineWidth = 9.5;
      fg.beginPath(); fg.moveTo(472, my + 4); fg.quadraticCurveTo(512, my - 4, 552, my + 4); fg.stroke();
      // Puffed cheek parenthetical arcs at corners!
      fg.lineWidth = 7;
      fg.beginPath(); fg.arc(466, my + 3, 17, Math.PI * 0.62, Math.PI * 1.38); fg.stroke();
      fg.beginPath(); fg.arc(558, my + 3, 17, -Math.PI * 0.38, Math.PI * 0.38); fg.stroke();
      drawLowerLipHighlight(my + 15, 16);
    } else if (mouth === 'grit') {
      // Natural curved clenched-jaw grimace (NOT a stiff square rectangle!)
      const gw = 50, gh = 20 + mo * 8;
      fg.save(); fg.translate(512, my + 6);
      fg.beginPath();
      fg.moveTo(-gw, 2);
      fg.bezierCurveTo(-gw * 0.65, -gh * 1.05, gw * 0.65, -gh * 1.05, gw, 2);
      fg.bezierCurveTo(gw * 0.75, gh * 1.05, -gw * 0.75, gh * 1.05, -gw, 2);
      fg.closePath();
      fg.fillStyle = '#f8fafc'; fg.fill(); fg.strokeStyle = OL; fg.lineWidth = 9.5; fg.stroke();
      fg.clip();
      fg.lineWidth = 5; fg.strokeStyle = '#334155';
      fg.beginPath(); fg.moveTo(-gw, 2); fg.quadraticCurveTo(0, -1, gw, 2); fg.stroke();
      fg.strokeStyle = '#94a3b8'; fg.lineWidth = 3.5;
      for (const tx of [-28, -10, 10, 28]) { fg.beginPath(); fg.moveTo(tx, -gh); fg.lineTo(tx, gh); fg.stroke(); }
      fg.restore();
      drawLowerLipHighlight(my + 33, 20);
    } else if (mouth === 'smile_open' || (isHappy && mo > 0.25 && mouth === 'smile')) {
      // Warm beaming open Pixar grin!
      const rw = 46, rh = 24 + mo * 16;
      fg.save(); fg.translate(512, my - 2);
      fg.beginPath();
      fg.moveTo(-rw, 0);
      fg.quadraticCurveTo(0, 8, rw, 0);
      fg.bezierCurveTo(rw * 0.85, rh * 1.55, -rw * 0.85, rh * 1.55, -rw, 0);
      fg.closePath();
      const mG = fg.createLinearGradient(0, 0, 0, rh * 1.3);
      mG.addColorStop(0, '#360912'); mG.addColorStop(1, '#7f1d2e');
      fg.fillStyle = mG; fg.fill();
      fg.save(); fg.clip();
      fg.fillStyle = '#ffffff'; fg.fillRect(-rw, -2, rw * 2, 13);
      fg.fillStyle = '#fb7185'; fg.beginPath(); fg.ellipse(0, rh * 1.02, rw * 0.56, rh * 0.42, 0, 0, Math.PI * 2); fg.fill();
      fg.restore();
      fg.strokeStyle = OL; fg.lineWidth = 8.5; fg.stroke();
      fg.restore();
      drawLowerLipHighlight(my + rh + 14, 20);
    } else if (mo > 0.07 || mouth === 'open_big' || mouth === 'open_mid' || mouth === 'panic_wobble') {
      const lv = mouth === 'open_big' ? Math.max(0.84, mo) : mouth === 'panic_wobble' ? Math.max(0.68, mo) : mouth === 'open_mid' ? Math.max(0.46, mo) : mo;
      // Continuous organic phoneme width/roundness variation ('A' wide vs 'O' round vs 'E' stretched)!
      const ph = mouth === 'auto' ? Math.sin(t * 14.3) * 0.24 : (mouth === 'panic_wobble' ? Math.sin(t * 28.0) * 0.14 : 0);
      const isFrownOpen = expr === 'panic' || expr === 'shock' || expr === 'urgent' || mouth === 'panic_wobble';
      const rw = lerp(24, 44, lv) * (1.0 + ph);
      const rh = lerp(9, 36, lv) * (1.0 - ph * 0.35);

      fg.save(); fg.translate(512, my + 8);
      fg.beginPath();
      if (isFrownOpen) {
        // Inverted D / trembling gasp curve (looks genuinely frightened instead of happy O!)
        fg.moveTo(-rw, rh * 0.35);
        fg.bezierCurveTo(-rw * 0.72, -rh * 1.05, rw * 0.72, -rh * 1.05, rw, rh * 0.35);
        fg.bezierCurveTo(rw * 0.65, rh * 0.92, -rw * 0.65, rh * 0.92, -rw, rh * 0.35);
      } else {
        // Natural organic speaking D-shape with gently rounded corners!
        fg.moveTo(-rw, -rh * 0.22);
        fg.quadraticCurveTo(0, -rh * 0.52, rw, -rh * 0.22);
        fg.bezierCurveTo(rw * 0.95, rh * 1.08, -rw * 0.95, rh * 1.08, -rw, -rh * 0.22);
      }
      fg.closePath();
      const mG = fg.createLinearGradient(0, -rh, 0, rh);
      mG.addColorStop(0, '#2a070e'); mG.addColorStop(0.55, '#591120'); mG.addColorStop(1, '#7f1d2e');
      fg.fillStyle = mG; fg.fill();

      fg.save(); fg.clip();
      if (rh > 13) {
        fg.fillStyle = '#f8fafc';
        fg.beginPath(); fg.roundRect(-rw * 0.72, -rh * (isFrownOpen ? 0.92 : 0.62), rw * 1.44, Math.min(13, rh * 0.42), 5); fg.fill();
        fg.fillStyle = '#fb7185';
        fg.beginPath(); fg.ellipse(0, rh * 0.68, rw * 0.62, rh * 0.44, 0, 0, Math.PI * 2); fg.fill();
        fg.fillStyle = 'rgba(255, 228, 230, 0.28)';
        fg.beginPath(); fg.ellipse(-rw * 0.14, rh * 0.56, rw * 0.26, rh * 0.14, -0.2, 0, Math.PI * 2); fg.fill();
      }
      fg.restore();
      fg.strokeStyle = OL; fg.lineWidth = 9.0; fg.stroke();
      fg.restore();
      drawLowerLipHighlight(my + rh + 16, Math.max(14, rw * 0.52));
    } else if (mouth === 'smile') {
      fg.strokeStyle = OL; fg.lineWidth = 9.5;
      fg.beginPath(); fg.moveTo(476, my - 2); fg.quadraticCurveTo(512, my + 24, 548, my - 2); fg.stroke();
      // Subtle warm smile corner dimples
      fg.lineWidth = 4.5; fg.strokeStyle = 'rgba(120, 54, 30, 0.42)';
      fg.beginPath(); fg.arc(472, my - 4, 7, Math.PI * 0.7, Math.PI * 1.3); fg.stroke();
      fg.beginPath(); fg.arc(552, my - 4, 7, -Math.PI * 0.3, Math.PI * 0.3); fg.stroke();
      drawLowerLipHighlight(my + 20, 18);
    } else if (mouth === 'frown') {
      fg.strokeStyle = OL; fg.lineWidth = 9.5;
      fg.beginPath(); fg.moveTo(480, my + 16); fg.quadraticCurveTo(512, my - 6, 544, my + 16); fg.stroke();
      drawLowerLipHighlight(my + 18, 15);
    } else {
      fg.strokeStyle = OL; fg.lineWidth = 9.0;
      fg.beginPath(); fg.moveTo(482, my + 6); fg.quadraticCurveTo(512, my + 9, 542, my + 6); fg.stroke();
      drawLowerLipHighlight(my + 18, 16);
    }

    // 7. Glistening sweat drop or tiny underwater cheek micro-bubbles
    if (sweat) {
      const sy = 378 + (sweatSlide % 1.0) * 58;
      fg.save(); fg.globalAlpha = clamp01(1.0 - Math.max(0, (sweatSlide % 1.0) - 0.75) * 4.0);
      const swG = fg.createLinearGradient(624, sy, 664, sy + 64);
      swG.addColorStop(0, '#bae6fd'); swG.addColorStop(0.5, '#38bdf8'); swG.addColorStop(1, '#0284c7');
      fg.fillStyle = swG; fg.strokeStyle = OL; fg.lineWidth = 6.5;
      fg.beginPath(); fg.moveTo(646, sy); fg.quadraticCurveTo(672, sy + 44, 646, sy + 62); fg.quadraticCurveTo(620, sy + 44, 646, sy); fg.fill(); fg.stroke();
      fg.fillStyle = '#ffffff'; fg.beginPath(); fg.ellipse(639, sy + 39, 4.8, 10.5, -0.22, 0, Math.PI * 2); fg.fill();
      fg.restore();
    }
    if (bubbles) {
      for (const [bx, by, br] of [[440, 588, 10], [422, 560, 7], [586, 594, 9], [600, 566, 6]]) {
        fg.fillStyle = 'rgba(224, 247, 255, 0.55)'; fg.strokeStyle = 'rgba(255,255,255,0.9)'; fg.lineWidth = 3;
        fg.beginPath(); fg.arc(bx, by - ((t * 45) % 28), br, 0, Math.PI * 2); fg.fill(); fg.stroke();
      }
    }
    faceTex.needsUpdate = true;
  }

  // Exact 2-Bone Analytic Leg IK (0.000000 mm X+Z slide / exact y = 0.000 flat sole!)
  const LEG_L1 = 0.26, LEG_L2 = 0.255, SOLE_H = 0.082;
  function solveLegIK(targetDz, targetAnkleY, hipY, desiredFootWorldPitch = 0) {
    const dy = Math.max(0.08, hipY - targetAnkleY);
    const rawD = Math.hypot(targetDz, dy);
    const d = Math.max(Math.abs(LEG_L1 - LEG_L2) + 0.02, Math.min(LEG_L1 + LEG_L2 - 0.003, rawD));
    const cosK = Math.max(-1, Math.min(1, (d * d - LEG_L1 * LEG_L1 - LEG_L2 * LEG_L2) / (2 * LEG_L1 * LEG_L2)));
    const kneeX = Math.acos(cosK);
    const phi = Math.atan2(targetDz, dy);
    const beta = Math.atan2(LEG_L2 * Math.sin(kneeX), LEG_L1 + LEG_L2 * Math.cos(kneeX));
    const hipX = -(phi + beta);
    const footX = -(hipX + kneeX) + desiredFootWorldPitch;
    return { hipX, kneeX, footX };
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
      pitch: Math.sin(v * Math.PI * 2.0) * 0.24,
      planted: false,
    };
  }

  function samplePose(mode, t, phase = 0, extra = 0.0) {
    const br = Math.sin(t * 2.5 + (cfg.blinkOffset || 0));
    const p = {
      pelvisY: 0.616, pelvisX: 0, pelvisZ: 0, pelvisYaw: 0, pelvisRoll: 0,
      torsoPitch: 0, torsoYaw: 0, torsoRoll: 0,
      headPitch: 0, headYaw: 0, headRoll: 0,
      lShX: 0.04, lShY: 0, lShZ: -0.14 - br * 0.02, lElX: -0.14, lElZ: 0,
      rShX: 0.04, rShY: 0, rShZ:  0.14 + br * 0.02, rElX: -0.14, rElZ: 0,
      lHipX: 0, lKneeX: 0, lFootX: 0, lHipZ: 0,
      rHipX: 0, rKneeX: 0, rFootX: 0, rHipZ: 0,
      lFootDz: 0, lFootLift: 0, rFootDz: 0, rFootLift: 0,
      squashY: 1.0 + br * 0.012,
      pointR: 0, pointL: 0, hideGroundAo: 0,
    };
    if (mode === 'walk' || mode === 'hurry_walk') {
      const isHurry = mode === 'hurry_walk';
      const distM = phase; // STRICT cumulative real-world meters!
      const stepLen = isHurry ? 0.42 : 0.34;
      const stanceFrac = isHurry ? 0.52 : 0.56;
      const liftH = isHurry ? 0.135 : 0.088;
      const stride = 2.0 * stepLen;
      const uBase = ((distM / stride) % 1.0 + 1.0) % 1.0;
      const bob01 = 0.5 - 0.5 * Math.cos(4.0 * Math.PI * uBase);
      const pelvisY = isHurry ? lerp(0.548, 0.588, bob01) : lerp(0.570, 0.602, bob01);
      const hipY = pelvisY - 0.02;
      const fL = evalFootCycle(distM, 0.0, stepLen, stanceFrac, liftH);
      const fR = evalFootCycle(distM, 0.5, stepLen, stanceFrac, liftH);
      const ikL = solveLegIK(fL.dz, SOLE_H + fL.lift, hipY, fL.pitch);
      const ikR = solveLegIK(fR.dz, SOLE_H + fR.lift, hipY, fR.pitch);
      p.pelvisY = pelvisY;
      p.pelvisX = Math.sin(2.0 * Math.PI * uBase) * (isHurry ? 0.018 : 0.014);
      const armWave = Math.cos(2.0 * Math.PI * uBase);
      p.torsoPitch = isHurry ? 0.14 : 0.05;
      p.torsoYaw = -armWave * (isHurry ? 0.17 : 0.12);
      p.torsoRoll = Math.sin(2.0 * Math.PI * uBase) * (isHurry ? -0.042 : -0.025);
      p.headPitch = isHurry ? -0.10 : -0.03;
      p.headYaw = armWave * (isHurry ? 0.10 : 0.06);
      p.lHipX = ikL.hipX; p.lKneeX = ikL.kneeX; p.lFootX = ikL.footX;
      p.rHipX = ikR.hipX; p.rKneeX = ikR.kneeX; p.rFootX = ikR.footX;
      p.lFootDz = fL.dz; p.lFootLift = fL.lift;
      p.rFootDz = fR.dz; p.rFootLift = fR.lift;
      const aAmp = isHurry ? 0.70 : 0.44;
      p.lShX =  armWave * aAmp; p.lElX = isHurry ? -0.78 - Math.max(0, -armWave) * 0.25 : -0.22 - Math.max(0, -armWave) * 0.25; p.lShZ = isHurry ? -0.17 : -0.14;
      p.rShX = -armWave * aAmp; p.rElX = isHurry ? -0.78 - Math.max(0,  armWave) * 0.25 : -0.22 - Math.max(0,  armWave) * 0.25; p.rShZ = isHurry ?  0.17 :  0.14;
    } else if (mode === 'ride_bike') {
      // `extra` (0..1): 0 = upright normal seat, 1 = hips dropped low behind saddle (attack position!)
      const wb = clamp01(extra);
      const ped = Math.sin(phase) * 0.18;
      p.pelvisY = lerp(0.56, 0.46, wb);
      p.pelvisZ = lerp(0.0, -0.24, wb);
      p.torsoPitch = lerp(0.32, 0.48, wb);
      p.headPitch = lerp(-0.26, -0.40, wb);
      p.lShX = lerp(-1.18, -1.52, wb); p.lShZ = -0.18; p.lElX = lerp(-0.42, -0.12, wb);
      p.rShX = lerp(-1.18, -1.52, wb); p.rShZ =  0.18; p.rElX = lerp(-0.42, -0.12, wb);
      p.lHipX = lerp(-0.92 + ped, -0.68, wb); p.lKneeX = lerp(1.08 - ped, 0.92, wb); p.lFootX = -0.16; p.lHipZ = -0.14;
      p.rHipX = lerp(-0.76 - ped, -0.78, wb); p.rKneeX = lerp(0.92 + ped, 0.98, wb); p.rFootX = -0.16; p.rHipZ =  0.14;
      p.hideGroundAo = 1;
    } else if (mode === 'drag_feet') {
      p.pelvisY = 0.54; p.torsoPitch = 0.22; p.headPitch = -0.18;
      p.lShX = -1.20; p.lShZ = -0.20; p.lElX = -0.30;
      p.rShX = -1.20; p.rShZ =  0.20; p.rElX = -0.30;
      p.lHipX = -0.32; p.lKneeX = 0.22; p.lHipZ = -0.42; p.lFootX = 0.12;
      p.rHipX = -0.32; p.rKneeX = 0.22; p.rHipZ =  0.42; p.rFootX = 0.12;
      p.hideGroundAo = 1;
    } else if (mode === 'ragdoll_tumble') {
      const s = Math.sin(phase);
      p.torsoPitch = s * 0.35; p.torsoRoll = Math.cos(phase) * 0.25;
      p.lShX = -1.8 + s * 0.6; p.lShZ = -1.1; p.lElX = -0.5;
      p.rShX = -1.2 - s * 0.6; p.rShZ =  1.2; p.rElX = -0.6;
      p.lHipX = -0.8 + s * 0.5; p.lKneeX = 1.1;
      p.rHipX = -0.4 - s * 0.5; p.rKneeX = 0.9;
      p.hideGroundAo = 1;
    } else if (mode === 'stop_hand') {
      const e = extra || 1.0;
      p.torsoPitch = -0.04 * e; p.torsoYaw = -0.18 * e; p.headYaw = 0.16 * e;
      p.rShX = lerp(0.04, -1.55, e); p.rShZ = 0.22; p.rElX = -0.18;
      p.lShX = lerp(0.04, -0.50, e); p.lShZ = -0.42; p.lElX = -0.52;
    } else if (mode === 'no_cross') {
      const s = Math.sin(phase);
      p.torsoRoll = s * 0.03;
      p.rShX = -1.25; p.rShZ = 0.35 + s * 0.28; p.rElX = -0.45;
      p.lShX = -0.95; p.lShZ = -0.55; p.lElX = -0.45;
      p.pointR = 1;
    } else if (mode === 'point_right') {
      const e = extra || 1.0;
      p.torsoYaw = -0.20 * e; p.headYaw = 0.18 * e;
      p.rShX = lerp(0.04, -1.46, e); p.rShZ = 0.14; p.rElX = -0.08;
      p.lShX = 0.14; p.lShZ = -0.28; p.lElX = -0.38;
      p.pointR = e > 0.3 ? 1 : 0;
    } else if (mode === 'panic_hands') {
      // Pure Z-axis flared V-arms (ZERO face overlap!)
      const s = Math.sin(phase);
      p.torsoRoll = s * 0.05; p.headRoll = -s * 0.035;
      p.lShX = -0.16; p.lShZ = -2.36 + s * 0.14; p.lElX = 0; p.lElZ =  0.22;
      p.rShX = -0.16; p.rShZ =  2.36 - s * 0.14; p.rElX = 0; p.rElZ = -0.22;
    } else if (mode === 'hero_hips') {
      p.torsoPitch = -0.02;
      p.lShX = 0.06; p.lShZ = -0.58; p.lElX = -0.18; p.lElZ =  0.85;
      p.rShX = 0.06; p.rShZ =  0.58; p.rElX = -0.18; p.rElZ = -0.85;
    } else if (mode === 'sit_drive') {
      const st = Math.sin(phase) * (extra || 0.12);
      p.pelvisY = 0.36; p.torsoPitch = 0.08; p.torsoRoll = st * 0.25;
      p.headRoll = -st * 0.18;
      p.lShX = -1.12 + st * 0.5; p.lShZ = -0.12; p.lElX = -0.34;
      p.rShX = -1.12 - st * 0.5; p.rShZ =  0.12; p.rElX = -0.34;
      p.lHipX = -1.48; p.lKneeX = 1.40; p.lFootX = 0.08; p.lHipZ = -0.08;
      p.rHipX = -1.48; p.rKneeX = 1.38; p.rFootX = 0.10; p.rHipZ =  0.08;
      p.hideGroundAo = 1;
    } else if (mode === 'push_door') {
      const str = Math.sin(phase) * 0.08;
      p.pelvisY = 0.36; p.torsoYaw = -0.45; p.torsoRoll = -0.18 - str; p.headYaw = 0.32;
      p.lShX = -1.15; p.lShZ = -0.78 - str; p.lElX = -0.25;
      p.rShX = -1.05; p.rShZ = -0.35 - str; p.rElX = -0.45;
      p.lHipX = -1.42; p.lKneeX = 1.36; p.rHipX = -1.42; p.rKneeX = 1.36;
      p.hideGroundAo = 1;
    } else if (mode === 'unbuckle') {
      const e = clamp01(extra || 1.0);
      p.pelvisY = 0.36; p.torsoPitch = 0.12 * e; p.torsoYaw = 0.18 * e; p.headPitch = 0.12 * e;
      p.rShX = lerp(-0.85, -0.58, e); p.rShZ = lerp(0.18, -0.22, e); p.rElX = lerp(-0.35, -0.82, e);
      p.lShX = lerp(-0.85, -0.72, e); p.lShZ = -0.18; p.lElX = -0.48;
      p.lHipX = -1.46; p.lKneeX = 1.38; p.rHipX = -1.46; p.rKneeX = 1.38;
      p.hideGroundAo = 1;
    } else if (mode === 'smash_window') {
      // `extra` 0..1: 0 = wind-up holding headrest steel prongs, 1 = crisp strike at side window corner!
      const e = clamp01(extra || 0.5);
      p.pelvisY = 0.36; p.torsoYaw = lerp(0.35, -0.42, e); p.torsoRoll = lerp(0.10, -0.16, e);
      p.headYaw = lerp(-0.22, 0.28, e);
      p.lShX = lerp(-1.85, -1.22, e); p.lShZ = lerp(-0.12, -0.78, e); p.lElX = lerp(-0.65, -0.12, e);
      p.rShX = lerp(-1.55, -1.08, e); p.rShZ = lerp(0.28, -0.48, e); p.rElX = lerp(-0.52, -0.18, e);
      p.lHipX = -1.44; p.lKneeX = 1.36; p.rHipX = -1.44; p.rKneeX = 1.36;
      p.hideGroundAo = 1;
    } else if (mode === 'swim_up') {
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      p.pelvisY = 0.54; p.torsoPitch = 0.25; p.torsoRoll = s * 0.10; p.headPitch = -0.35;
      p.lShX = -2.25 + s * 0.65; p.lShZ = -0.55 - Math.abs(c) * 0.35; p.lElX = -0.25;
      p.rShX = -2.25 - s * 0.65; p.rShZ =  0.55 + Math.abs(c) * 0.35; p.rElX = -0.25;
      p.lHipX =  0.30 + s * 0.45; p.lKneeX = 0.32 + Math.max(0, -s) * 0.35;
      p.rHipX =  0.30 - s * 0.45; p.rKneeX = 0.32 + Math.max(0,  s) * 0.35;
      p.hideGroundAo = 1;
    } else if (mode === 'thumbs_up') {
      const e = clamp01(extra ?? 1.0);
      p.torsoPitch = -0.02; p.torsoRoll = -0.03 * e; p.headRoll = 0.04 * e;
      p.rShX = lerp(0.05, -1.18, e); p.rShZ = 0.34; p.rElX = -0.72; p.pointR = 0;
      p.lShX = 0.08; p.lShZ = -0.52; p.lElX = -0.20; p.lElZ = 0.78;
    } else if (mode === 'float_zero_g') {
      const s = Math.sin(phase), c = Math.cos(phase * 0.8);
      p.pelvisY = 0.62 + s * 0.04; p.torsoPitch = -0.08 + c * 0.06; p.torsoRoll = s * 0.08;
      p.headRoll = -s * 0.06;
      p.lShX = -0.35 + c * 0.25; p.lShZ = -1.95 + s * 0.22; p.lElX = -0.35;
      p.rShX = -0.35 - c * 0.25; p.rShZ =  1.95 - s * 0.22; p.rElX = -0.35;
      p.lHipX = -0.45 + s * 0.22; p.lKneeX = 0.75 + c * 0.18; p.lFootX = 0.22;
      p.rHipX = -0.30 - s * 0.22; p.rKneeX = 0.60 - c * 0.18; p.rFootX = 0.22;
      p.hideGroundAo = 1;
    } else if (mode === 'crouch_brace') {
      const s = Math.sin(phase) * (extra || 0.04);
      p.pelvisY = 0.42 + s; p.torsoPitch = 0.30; p.headPitch = -0.22;
      p.lShX = -0.85; p.lShZ = -0.42; p.lElX = -0.55;
      p.rShX = -0.85; p.rShZ =  0.42; p.rElX = -0.55;
      p.lHipX = -1.08; p.lKneeX = 1.62; p.lFootX = -0.54;
      p.rHipX = -1.08; p.rKneeX = 1.62; p.rFootX = -0.54;
    } else if (mode === 'jump_air') {
      p.pelvisY = 0.66; p.torsoPitch = 0.06;
      p.lShX = -1.85; p.lShZ = -0.72; p.lElX = -0.35;
      p.rShX = -1.85; p.rShZ =  0.72; p.rElX = -0.35;
      p.lHipX = -0.55; p.lKneeX = 0.92; p.lFootX = 0.35;
      p.rHipX = -0.42; p.rKneeX = 0.80; p.rFootX = 0.35;
      p.hideGroundAo = 1;
    } else if (mode === 'lie_flat') {
      // Designed to be paired with root.rotation.x = -Math.PI/2 (or side yaw) lying flat on back!
      // `extra` 0 = arms spread wide relaxing spine; 1 = one arm behind head + one forearm shielding face!
      const shield = clamp01(extra || 0);
      p.pelvisY = 0.60; p.torsoPitch = 0; p.headPitch = 0.08 * shield;
      // Left arm slides comfortably behind head as cushion
      p.lShX = lerp(-0.15, -2.55, shield); p.lShZ = lerp(-0.85, -0.52, shield); p.lElX = lerp(-0.15, -0.55, shield); p.lElZ = lerp(0, 0.82, shield);
      // Right arm angles safely above forehead (keeps expressive eyes VISIBLE to camera!)
      p.rShX = lerp(-0.15, -2.15, shield); p.rShZ = lerp( 0.85,  0.45, shield); p.rElX = lerp(-0.15, -0.75, shield); p.rElZ = lerp(0, -0.65, shield);
      p.lHipX = -0.06; p.lKneeX = 0.10; p.lHipZ = -0.14;
      p.rHipX = -0.06; p.rKneeX = 0.10; p.rHipZ =  0.14;
      p.hideGroundAo = 1;
    } else if (mode === 'press_btn') {
      const e = clamp01(extra ?? 1.0);
      p.torsoYaw = -0.22 * e; p.headYaw = 0.16 * e;
      p.rShX = lerp(0.05, -1.48, e); p.rShZ = 0.12; p.rElX = -0.14; p.pointR = 1;
      p.lShX = 0.10; p.lShZ = -0.35; p.lElX = -0.35;
    }
    return p;
  }

  function applyPose(p, talkAmt = 0, t = 0) {
    const tb = talkAmt * Math.sin(t * 17.5) * 0.038;
    const tt = talkAmt * Math.cos(t * 11.2) * 0.022;
    // pelvisPivot.x === 0 GUARANTEES 0.000000 mm slide in BOTH X & Z!
    pelvisPivot.position.set(0, p.pelvisY, p.pelvisZ || 0);
    pelvisPivot.rotation.set(0, p.pelvisYaw, p.pelvisRoll);

    const invSq = 1.0 / Math.sqrt(Math.max(0.7, p.squashY));
    torsoPivot.position.set(p.pelvisX, 0.04, 0);
    torsoPivot.scale.set(invSq, p.squashY, invSq);
    torsoPivot.rotation.set(p.torsoPitch, p.torsoYaw, p.torsoRoll);
    headPivot.rotation.set(p.headPitch + tb, p.headYaw, p.headRoll + tt);

    armL.sh.rotation.set(p.lShX, p.lShY, p.lShZ); armL.el.rotation.set(p.lElX, 0, p.lElZ);
    armL.pointFinger.visible = p.pointL > 0.5;
    armR.sh.rotation.set(p.rShX, p.rShY, p.rShZ); armR.el.rotation.set(p.rElX, 0, p.rElZ);
    armR.pointFinger.visible = p.pointR > 0.5;

    legL.hip.rotation.set(p.lHipX, 0, p.lHipZ || 0); legL.knee.rotation.set(p.lKneeX, 0, 0); legL.foot.rotation.set(p.lFootX, 0, 0);
    legR.hip.rotation.set(p.rHipX, 0, p.rHipZ || 0); legR.knee.rotation.set(p.rKneeX, 0, 0); legR.foot.rotation.set(p.rFootX, 0, 0);

    const showAo = (p.hideGroundAo || 0) < 0.5;
    aoDisc.visible = footAoL.visible = footAoR.visible = showAo;
    if (showAo) {
      const hLift = Math.max(0, root.position.y);
      aoDisc.position.y = 0.010 - root.position.y;
      aoDisc.scale.setScalar(Math.max(0.65, 1.0 - hLift * 0.65));
      aoMat.opacity = clamp01(0.34 - hLift * 0.55);

      const lL = (p.lFootLift || 0) + hLift;
      footAoL.position.set(-0.132, 0.012 - root.position.y, (p.lFootDz || 0) + 0.05);
      footAoL.scale.setScalar(1.0 + lL * 1.6);
      footAoLMat.opacity = clamp01(0.84 - lL * 3.8);

      const rL = (p.rFootLift || 0) + hLift;
      footAoR.position.set(0.132, 0.012 - root.position.y, (p.rFootDz || 0) + 0.05);
      footAoR.scale.setScalar(1.0 + rL * 1.6);
      footAoRMat.opacity = clamp01(0.84 - rL * 3.8);
    }
  }

  function blendPoses(a, b, alpha) {
    const k = smoothstep(alpha);
    const out = {};
    for (const key of Object.keys(a)) out[key] = lerp(a[key], b[key] ?? a[key], k);
    return out;
  }

  function getBlink(t) {
    const per = cfg.blinkPeriod || 3.3;
    const m = ((t + (cfg.blinkOffset || 0)) % per + per) % per;
    return m < per - 0.14 ? 0 : Math.sin(((m - (per - 0.14)) / 0.14) * Math.PI);
  }

  drawFace();
  return { root, pelvisPivot, torsoPivot, headPivot, armL, armR, legL, legR, drawFace, samplePose, applyPose, blendPoses, getBlink };
}

export function measureFootIK(scene, char, t) {
  scene.updateMatrixWorld(true);
  const vL = new THREE.Vector3(0, -0.082, 0).applyMatrix4(char.legL.foot.matrixWorld);
  const vR = new THREE.Vector3(0, -0.082, 0).applyMatrix4(char.legR.foot.matrixWorld);
  return { t, root: char.root.position.toArray(), yaw: char.root.rotation.y, soleL: vL.toArray(), soleR: vR.toArray() };
}

// =============================================================================
// 4. FACEBOOK REELS US GOLDEN SAFE-ZONE HUD KIT (x:70..860, y:270..1360)
// =============================================================================
export function drawFbProgressBar(ctx, t, totalDur) {
  const x = 80, y = 276, w = 770, h = 9;
  const prog = clamp01(t / Math.max(0.1, totalDur));
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 1.5; ctx.stroke();
  const fw = Math.max(10, w * prog);
  const gr = ctx.createLinearGradient(x, y, x + w, y);
  gr.addColorStop(0, '#ef4444'); gr.addColorStop(0.55, '#f59e0b'); gr.addColorStop(1, '#22c55e');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(x, y, fw, h, 5); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + fw, y + h / 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawTiltedBox(ctx, cx, cy, text, fontStr, bgHex, fgHex, angleDeg = -1.6, padX = 22, padY = 10, pop = 1.0, maxW = 730) {
  if (pop <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.font = fontStr; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const bw = tw + padX * 2;
  const fit = bw > maxW ? maxW / bw : 1.0;
  ctx.scale(pop * fit, pop * fit);
  const bh = parseInt(fontStr.match(/(\d+)px/)[1], 10) + padY * 2;
  ctx.fillStyle = '#07090e';
  ctx.beginPath(); ctx.roundRect(-bw / 2 + 6, -bh / 2 + 7, bw, bh, 13); ctx.fill();
  ctx.fillStyle = bgHex; ctx.strokeStyle = '#0d1016'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 13); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fgHex; ctx.fillText(text, 0, 2);
  ctx.restore();
}

export function drawTopEpisodeBadge(ctx, epLabel = 'EPISODE 103 • SURVIVAL 60 FPS', pop = 1.0) {
  drawTiltedBox(ctx, SAFE_CX, 324, epLabel, `italic 800 26px ${FONT_FAM}`, '#0f172a', '#fde047', -1.4, 20, 8, pop, 710);
}

export function drawNameBadge(ctx, name, role, accentHex = '#38bdf8', pop = 1.0) {
  if (pop <= 0.01) return;
  ctx.save();
  ctx.translate(lerp(-220, 275, easeOutQuart(clamp01(pop))), 1316);
  ctx.rotate((-2.0 * Math.PI) / 180);
  ctx.font = `italic 900 34px ${FONT_FAM}`;
  const nw = Math.max(185, ctx.measureText(name).width + 40);
  ctx.fillStyle = '#07090e'; ctx.beginPath(); ctx.roundRect(-nw / 2 + 5, -46 + 5, nw, 52, 9); ctx.fill();
  ctx.fillStyle = accentHex; ctx.strokeStyle = '#0d1016'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-nw / 2, -46, nw, 52, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0d1016'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, 0, -19);

  ctx.font = `800 21px ${FONT_FAM}`;
  const rw = Math.max(265, ctx.measureText(role).width + 34);
  ctx.fillStyle = '#07090e'; ctx.beginPath(); ctx.roundRect(-rw / 2 + 13, 11, rw, 34, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0d1016'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(-rw / 2 + 8, 7, rw, 34, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0d1016'; ctx.fillText(role, 8, 25);
  ctx.restore();
}

export function drawKaraokeSubs(ctx, t, allChunks, speakerColors = {}) {
  const ch = allChunks.find((c) => t >= c.s && t < c.e);
  if (!ch) return;
  const pop = easeOutBack(clamp01((t - ch.s) / 0.11), 1.4);
  const baseColor = speakerColors[ch.speaker] || (ch.speaker === 'ranger911' ? '#fde047' : ch.speaker === 'hero' ? '#7dd3fc' : '#ffffff');
  const hiColor = ch.speaker === 'narrator' ? '#fde047' : '#ffffff';

  ctx.save();
  ctx.translate(SAFE_CX, 1205); // Strictly above FB bottom caption bar (y=1380)!
  ctx.rotate((-1.3 * Math.PI) / 180);
  ctx.font = `italic 900 54px ${FONT_FAM}`;
  ctx.textBaseline = 'middle';

  const words = ch.words && ch.words.length ? ch.words : [{ w: ch.text, s: ch.s, e: ch.e }];
  const spaceW = 24;
  const widths = words.map((wd) => ctx.measureText(wd.w).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, words.length - 1);
  const fit = totalW > 700 ? 700 / totalW : 1.0;
  const sc = (0.90 + 0.10 * pop) * fit;
  ctx.scale(sc, sc);

  let cx = -totalW / 2;
  for (let i = 0; i < words.length; i++) {
    const wd = words[i], ww = widths[i];
    const isAct = t >= wd.s && t < wd.e;
    const wPop = isAct ? 1.0 + 0.11 * Math.sin(clamp01((t - wd.s) / Math.max(0.08, wd.e - wd.s)) * Math.PI) : 1.0;
    ctx.save();
    ctx.translate(cx + ww / 2, 0); ctx.scale(wPop, wPop);
    ctx.textAlign = 'center';
    ctx.lineWidth = 17; ctx.lineJoin = 'round'; ctx.strokeStyle = '#07090e';
    ctx.fillStyle = '#07090e'; ctx.fillText(wd.w, 5, 7);
    ctx.strokeText(wd.w, 0, 0);
    ctx.fillStyle = isAct ? hiColor : baseColor; ctx.fillText(wd.w, 0, 0);
    ctx.restore();
    cx += ww + spaceW;
  }
  ctx.restore();
}

export function drawCountdownQuiz(ctx, t, lt, cs, ce, opts, headerTxt = 'SURVIVAL QUIZ!', totalCount = 3) {
  const rem = clamp01((ce - t) / Math.max(0.5, ce - cs));
  const num = t < cs ? totalCount : Math.max(1, Math.ceil(rem * totalCount));
  const beatFrac = t < cs ? 0 : ((t - cs) / ((ce - cs) / totalCount)) % 1.0;
  const pulse = 1.0 + (1.0 - easeOutCubic(clamp01(beatFrac / 0.35))) * 0.22;

  drawTiltedBox(ctx, SAFE_CX, 326, headerTxt, `italic 900 32px ${FONT_FAM}`, '#dc2626', '#ffffff', -1.5, 22, 9, 1.0, 680);

  ctx.save();
  ctx.translate(SAFE_CX, 424); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#07090e'; ctx.beginPath(); ctx.arc(5, 6, 48, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = num === 1 ? '#dc2626' : '#ea580c';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = `italic 900 58px ${FONT_FAM}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(num), 0, 4);
  ctx.restore();

  const bw = 350, bh = 12, bx = SAFE_CX - bw / 2, by = 488;
  ctx.fillStyle = 'rgba(10, 14, 24, 0.86)'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 6); ctx.fill();
  ctx.fillStyle = num === 1 ? '#ef4444' : '#facc15';
  ctx.beginPath(); ctx.roundRect(bx + 2, by + 2, Math.max(8, (bw - 4) * rem), bh - 4, 4); ctx.fill();

  for (let i = 0; i < opts.length; i++) {
    const o = opts[i];
    const pop = easeOutBack(clamp01((lt - (o.d || 0)) / 0.26), 1.3);
    if (pop <= 0.02) continue;
    const cy = 572 + i * 90;
    ctx.save();
    ctx.translate(SAFE_CX, cy); ctx.scale(pop, pop);
    const cw = 620, ch = 72;
    ctx.fillStyle = 'rgba(7, 9, 14, 0.85)'; ctx.beginPath(); ctx.roundRect(-cw / 2 + 5, -ch / 2 + 6, cw, ch, 15); ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.93)'; ctx.strokeStyle = o.bd || '#38bdf8'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = o.bd || '#38bdf8'; ctx.beginPath(); ctx.roundRect(-cw / 2 + 11, -25, 50, 50, 10); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.font = `900 32px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(o.k, -cw / 2 + 36, 1);
    ctx.fillStyle = '#ffffff'; ctx.font = `800 28px ${FONT_FAM}`; ctx.textAlign = 'left';
    ctx.fillText(o.txt, -cw / 2 + 78, 2);
    ctx.restore();
  }
}

/**
 * Live ticking 3-step checklist UI shown at top of safe zone during Act 5!
 * activeStep: 1 | 2 | 3 (completedStepCount: items < activeStep are checked green, activeStep glows gold/green!)
 */
export function drawLiveStepChecklist(ctx, activeStep, labels, yTop = 368) {
  const w = 510, rowH = 44, pad = 10, x = 92;
  const boxH = labels.length * rowH + pad * 2;
  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 18, 0.84)';
  ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x, yTop, w, boxH, 14); ctx.fill(); ctx.stroke();
  for (let i = 0; i < labels.length; i++) {
    const stepNo = i + 1;
    const done = stepNo < activeStep;
    const active = stepNo === activeStep;
    const ry = yTop + pad + i * rowH + rowH / 2;
    ctx.fillStyle = done ? '#22c55e' : active ? '#fde047' : '#334155';
    ctx.beginPath(); ctx.roundRect(x + 12, ry - 14, 28, 28, 6); ctx.fill();
    ctx.fillStyle = (done || active) ? '#0f172a' : '#94a3b8';
    ctx.font = `900 20px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(done ? '✓' : String(stepNo), x + 26, ry + 1);
    ctx.fillStyle = active ? '#fde047' : done ? '#86efac' : '#94a3b8';
    ctx.font = `${active ? '900' : '700'} 22px ${FONT_FAM}`; ctx.textAlign = 'left';
    ctx.fillText(labels[i], x + 52, ry + 1);
  }
  ctx.restore();
}

export function drawSpeedGauge(ctx, value, unit = 'MPH', dangerAt = 35, cx = 758, cy = 420) {
  const isHot = value >= dangerAt;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
  ctx.strokeStyle = isHot ? '#ef4444' : '#22c55e'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-78, -50, 156, 100, 18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = isHot ? '#fde047' : '#86efac';
  ctx.font = `italic 900 46px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(value)), 0, -8);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 20px ${FONT_FAM}`;
  ctx.fillText(unit, 0, 29);
  ctx.restore();
}

export function drawTargetCallout(ctx, camera, worldPos, label, pop, t, {
  color = '#ef4444', bg = '#dc2626', radius = 84, dx = 0, dy = -118, warnTriangle = false, leader = true,
} = {}) {
  if (pop <= 0.01) return;
  camera.updateMatrixWorld();
  const v = worldPos.clone().project(camera);
  if (v.z > 1) return;
  const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
  const sc = easeOutBack(clamp01(pop)), pulse = 1.0 + Math.sin(t * 12) * 0.07;

  const lx = Math.max(225, Math.min(705, sx + dx));
  const ly = Math.max(410, Math.min(1115, sy + dy));
  // V7 Crisp leader pointer line whenever label is offset from target circle (ZERO floating mystery pills!)
  if (label && leader && Math.hypot(lx - sx, ly - sy) > radius + 34) {
    const ang = Math.atan2(ly - sy, lx - sx);
    const x0 = sx + Math.cos(ang) * (radius * sc * 0.96);
    const y0 = sy + Math.sin(ang) * (radius * sc * 0.96);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#07090e'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.restore();
  }

  ctx.save(); ctx.translate(sx, sy); ctx.scale(sc * pulse, sc * pulse);
  ctx.strokeStyle = '#07090e'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 7.5; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -t * 95;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
  if (warnTriangle) {
    ctx.setLineDash([]);
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(30, 22); ctx.lineTo(-30, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.font = `900 36px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 4);
  }
  ctx.restore();
  if (label) {
    drawTiltedBox(ctx, lx, ly, label, `italic 900 26px ${FONT_FAM}`, bg, '#ffffff', -1.8, 18, 8, sc, 410);
  }
}

/**
 * V7 Water-Pressure / Force Horizontal Bar + Numeric Readout Gauge (inside FB Safe Zone!)
 */
export function drawPressureGauge(ctx, lbs, unit = 'LBS FORCE', dangerAt = 400, cx = 750, cy = 434) {
  const isHot = lbs >= dangerAt;
  const frac = clamp01(lbs / 1200);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(7, 11, 22, 0.90)';
  ctx.strokeStyle = isHot ? '#ef4444' : '#38bdf8'; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.roundRect(-86, -54, 172, 108, 18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = isHot ? '#fde047' : '#bae6fd';
  ctx.font = `italic 900 38px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(Math.round(lbs).toLocaleString('en-US'), 0, -14);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 16px ${FONT_FAM}`;
  ctx.fillText(unit, 0, 16);
  // Crisp pressure bar
  ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.roundRect(-66, 30, 132, 12, 6); ctx.fill();
  ctx.fillStyle = isHot ? '#ef4444' : '#22c55e';
  ctx.beginPath(); ctx.roundRect(-64, 32, Math.max(8, 128 * frac), 8, 4); ctx.fill();
  ctx.restore();
}

export function drawSummaryCtaCard(ctx, title, subtitle, rows, slideP, stampPop, stampText = 'SAVE & SHARE!', accentHex = '#dc2626', { compactTop = false } = {}) {
  if (slideP <= 0.01) return;
  const s = easeOutBack(clamp01(slideP), 1.25);
  ctx.save();
  if (compactTop) {
    // V7 ZERO-FACE-OCCLUSION LAYOUT: sleek card strictly inside y = 296..790 so smiling characters shine 100% unobstructed below!
    ctx.translate(SAFE_CX, lerp(-280, 542, s));
    ctx.rotate((-0.9 * Math.PI) / 180);
    ctx.scale(0.88 + 0.12 * s, 0.88 + 0.12 * s);
    const pw = 660, ph = 442;
    ctx.fillStyle = 'rgba(5, 8, 16, 0.86)'; ctx.beginPath(); ctx.roundRect(-pw / 2 + 10, -ph / 2 + 12, pw, ph, 26); ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 24); ctx.fill(); ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.beginPath(); ctx.roundRect(-pw / 2 + 10, -ph / 2 + 10, pw - 20, 82, [16, 16, 0, 0]); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `italic 900 28px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 0, -ph / 2 + 37);
    ctx.fillStyle = '#fef08a'; ctx.font = `800 18px ${FONT_FAM}`;
    ctx.fillText(subtitle, 0, -ph / 2 + 68);

    for (let i = 0; i < rows.length; i++) {
      const ry = -84 + i * 86;
      ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(-pw / 2 + 26, ry - 33, pw - 52, 70, 13); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(-pw / 2 + 66, ry + 2, 21, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#052e16'; ctx.font = `900 26px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.fillText('✓', -pw / 2 + 66, ry + 3);
      ctx.fillStyle = '#ffffff'; ctx.font = `800 23px ${FONT_FAM}`; ctx.textAlign = 'left';
      ctx.fillText(rows[i][0], -pw / 2 + 100, ry - 9);
      ctx.fillStyle = '#cbd5e1'; ctx.font = `700 17px ${FONT_FAM}`;
      ctx.fillText(rows[i][1], -pw / 2 + 100, ry + 16);
    }
    if (stampPop > 0.01) {
      drawTiltedBox(ctx, 0, 174, stampText, `italic 900 32px ${FONT_FAM}`, '#fde047', '#0f172a', -2.5, 26, 10, easeOutBack(clamp01(stampPop), 1.9), 480);
    }
    ctx.restore();
    return;
  }

  ctx.translate(SAFE_CX, lerp(1800, 770, s));
  ctx.rotate((-1.3 * Math.PI) / 180);
  ctx.scale(0.86 + 0.14 * s, 0.86 + 0.14 * s);

  const pw = 610, ph = 636;
  ctx.fillStyle = 'rgba(5, 8, 15, 0.85)'; ctx.beginPath(); ctx.roundRect(-pw / 2 + 12, -ph / 2 + 14, pw, ph, 32); ctx.fill();
  ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 30); ctx.fill(); ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.beginPath(); ctx.roundRect(-pw / 2 + 12, -ph / 2 + 12, pw - 24, 114, [20, 20, 0, 0]); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `italic 900 31px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, -ph / 2 + 52);
  ctx.fillStyle = '#fef08a'; ctx.font = `800 21px ${FONT_FAM}`;
  ctx.fillText(subtitle, 0, -ph / 2 + 92);

  for (let i = 0; i < rows.length; i++) {
    const ry = -118 + i * 122;
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-pw / 2 + 32, ry - 44, pw - 64, 94, 15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(-pw / 2 + 80, ry + 3, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#052e16'; ctx.font = `900 32px ${FONT_FAM}`; ctx.textAlign = 'center'; ctx.fillText('✓', -pw / 2 + 80, ry + 5);
    ctx.fillStyle = '#ffffff'; ctx.font = `800 25px ${FONT_FAM}`; ctx.textAlign = 'left';
    ctx.fillText(rows[i][0], -pw / 2 + 122, ry - 11);
    ctx.fillStyle = '#cbd5e1'; ctx.font = `700 19px ${FONT_FAM}`;
    ctx.fillText(rows[i][1], -pw / 2 + 122, ry + 21);
  }

  if (stampPop > 0.01) {
    drawTiltedBox(ctx, 0, 240, stampText, `italic 900 38px ${FONT_FAM}`, '#fde047', '#0f172a', -3.0, 28, 12, easeOutBack(clamp01(stampPop), 2.0), 510);
  }
  ctx.restore();
}

export function drawSpeedLines(ctx, t, intensity = 0.0) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.translate(W / 2, H * 0.48);
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.30 * intensity).toFixed(3)})`;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + Math.sin(t * 20 + i) * 0.015;
    const r0 = 360 + ((i * 79 + Math.floor(t * 48) * 37) % 180);
    const r1 = 1150;
    ctx.lineWidth = 2 + (i % 3) * 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawVignette(ctx, strength = 0.34, redTint = 0.0) {
  const vg = ctx.createRadialGradient(W / 2, H / 2, 400, W / 2, H / 2, 1240);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(${Math.round(lerp(8, 165, redTint))}, ${Math.round(lerp(10, 14, redTint))}, ${Math.round(lerp(22, 16, redTint))}, ${strength})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

export function getActiveShot(timeline, t) {
  for (let i = timeline.length - 1; i >= 0; i--) {
    if (t >= timeline[i].start - 0.008) return timeline[i];
  }
  return timeline[0];
}

export function getSmoothLip(lipSync, totalDur, t, role, activeSpeaker) {
  if (role !== activeSpeaker || !lipSync || lipSync.length === 0) return 0.0;
  const fx = clamp01(t / Math.max(0.01, totalDur)) * (lipSync.length - 1);
  const i0 = Math.floor(fx), i1 = Math.min(lipSync.length - 1, i0 + 1);
  return lerp(lipSync[i0] || 0, lipSync[i1] || 0, fx - i0);
}

export function setCameraSmooth(camera, px, py, pz, lx, ly, lz, t, drift = 0.009, shake = null) {
  camera.position.set(
    px + Math.sin(t * 1.3) * drift + (shake ? shake.x : 0),
    py + Math.cos(t * 1.7) * drift * 0.72 + (shake ? shake.y : 0),
    pz
  );
  camera.lookAt(lx, ly, lz);
  if (shake && shake.roll) camera.rotation.z += shake.roll;
}
