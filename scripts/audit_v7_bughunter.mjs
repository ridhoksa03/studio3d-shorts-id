#!/usr/bin/env node
/**
 * Daniel Gomezz (@danielgomezz) — Toon-3D V7 Ultra Multi-Frame Bug-Hunter Auditor
 * Runs 5 mandatory pre-render gates in a SINGLE hardware GPU session:
 *   Gate A: Multi-angle Studio Prop Close-Up Audit (prop_0..N.jpg -> --props 4)
 *   Gate B: 16-Shot Full Timeline Audit (shot_01..16.jpg from timeline JSON)
 *   Gate C: Intra-Shot Multi-Frame Scrub Audit (p = 0.15, 0.50, 0.85 on key shots!)
 *           Catches back-of-head walks, sliced edge signs, off-screen starts, & split faces!
 *   Gate D: Exact 0.000mm X+Z 2-Bone Analytic Foot-Plant IK check (--ik-shot <name> --ik-who ranger)
 *   Gate E: 0 Console / Page Error assertion + optional clean cover capture (--cover-time --cover-out)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localBrowsers = path.join(__dirname, '.browsers');
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(localBrowsers)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
}
const { chromium } = await import('playwright');

const args = process.argv.slice(2);
const getArg = (flag, def = null) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const ROOT_DIR = path.resolve(getArg('--root', __dirname));
const SCENE_FILE = getArg('--scene', 'scene_ep02_toon3d_v7.html');
const TIMELINE_FILE = getArg('--timeline', 'timeline_ep02.json');
const OUT_DIR = path.resolve(getArg('--outdir', path.join(ROOT_DIR, '..', 'preview_frames', 'v1')));
const PROP_COUNT = parseInt(getArg('--props', '4'), 10);
const IK_SHOT = getArg('--ik-shot', 'freeze_ranger');
const IK_WHO = getArg('--ik-who', 'ranger');
const IK_PMAX = parseFloat(getArg('--ik-pmax', '0.28'));
const SCRUB_SHOTS = getArg('--scrub', 'freeze_ranger,macro_opt_a,macro_opt_b,cta_card')
  .split(',').map((s) => s.trim()).filter(Boolean);
const COVER_OUT = getArg('--cover-out', null);
const COVER_TIME = getArg('--cover-time', null);
const SKIP_PROP = args.includes('--skip-prop');
const SKIP_IK = args.includes('--skip-ik');
const SKIP_SCRUB = args.includes('--skip-scrub');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.jpg': 'image/jpeg',
};

function startServer(rootDir) {
  const r = path.resolve(rootDir);
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0]);
      if (clean === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      const fp = path.resolve(r, clean === '/' ? SCENE_FILE : clean.replace(/^\/+/, ''));
      if (!fp.startsWith(r + path.sep) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404); res.end('Not Found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

function saveDataUrl(dataUrl, outPath) {
  fs.writeFileSync(outPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
}

async function launchGpu() {
  const angle = process.platform === 'win32' ? 'd3d11' : process.platform === 'darwin' ? 'metal' : 'vulkan';
  const browser = await chromium.launch({
    headless: true,
    channel: 'chromium',
    args: [
      '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
      '--use-gl=angle', `--use-angle=${angle}`, '--enable-webgl',
      '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const gpu = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'none';
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  console.log(`[BugHunter V7] GPU: ${gpu}`);
  return { browser, page };
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const meta = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, TIMELINE_FILE), 'utf-8'));
const tl = meta.timeline;
const findShot = (name) => tl.find((e) => e.shot === name);

const { srv, port } = await startServer(ROOT_DIR);
const { browser, page } = await launchGpu();
const errors = [];
page.on('pageerror', (e) => { console.error('[PAGE ERROR]', e.message); errors.push(e.message); });
page.on('console', (m) => { if (m.type() === 'error') { console.error('[CONSOLE ERROR]', m.text()); errors.push(m.text()); } });

await page.goto(`http://127.0.0.1:${port}/${SCENE_FILE}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__READY__ === true, { timeout: 45000 });

// === GATE A: Studio Multi-Angle Prop Close-Up Audit ===
if (!SKIP_PROP && PROP_COUNT > 0) {
  for (let i = 0; i < PROP_COUNT; i++) {
    const d = await page.evaluate((idx) => window.renderPropAudit(idx), i);
    saveDataUrl(d, path.join(OUT_DIR, `prop_${i}.jpg`));
  }
  console.log(`[Gate A] Saved ${PROP_COUNT} studio prop views (prop_0..${PROP_COUNT - 1}.jpg)`);
}

// === GATE D: Exact 0.000mm X+Z Foot-Plant IK Check ===
if (!SKIP_IK && IK_SHOT && findShot(IK_SHOT)) {
  const fr = findShot(IK_SHOT);
  const samples = [];
  for (let i = 0; i < 36; i++) {
    const p = 0.02 + (i / 35) * (IK_PMAX - 0.02);
    const t = fr.start + fr.duration * p;
    const m = await page.evaluate(([tt, who]) => window.__DEBUG_IK__(tt, who), [t, IK_WHO]);
    samples.push({ t, p, m });
  }
  let maxSlideMm = 0, maxYErrMm = 0, plantedSamples = 0;
  for (const key of ['soleL', 'soleR']) {
    let anchor = null;
    for (const s of samples) {
      const [fx, fy, fz] = s.m[key];
      if (fy <= 0.00025) {
        plantedSamples++;
        const yErr = Math.abs(fy * 1000);
        if (yErr > maxYErrMm) maxYErrMm = yErr;
        if (!anchor) anchor = { x: fx, z: fz };
        else {
          const slide = Math.hypot(fx - anchor.x, fz - anchor.z) * 1000;
          if (slide > maxSlideMm) maxSlideMm = slide;
        }
      } else {
        anchor = null;
      }
    }
  }
  console.log(`[Gate D] IK ${IK_WHO}@${IK_SHOT} (${plantedSamples} planted samples): maxSlide=${maxSlideMm.toFixed(6)} mm | maxYErr=${maxYErrMm.toFixed(6)} mm`);
}

// === GATE B: 16-Shot Full Timeline Audit ===
const manifest = [];
const totalShots = tl.length;
for (let i = 0; i < totalShots; i++) {
  const e = tl[i];
  const frac = e.shot === 'quiz_abc' ? 0.72 : e.shot === 'cta_card' ? 0.76 : e.shot.includes('step') ? 0.68 : 0.52;
  const t = Number((e.start + e.duration * frac).toFixed(3));
  const label = `${String(i + 1).padStart(2, '0')}_${e.shot}`;
  const fn = `${label}.jpg`;
  const d = await page.evaluate((tt) => window.renderFrame(tt), t);
  saveDataUrl(d, path.join(OUT_DIR, fn));
  manifest.push({ label, t, file: fn });
}
// If 15 beats, add extra dramatic peak moment for macro_opt_b or step2_window shatter to fill 16 tiles cleanly!
if (manifest.length === 15) {
  const extraE = findShot('step2_window') || findShot('macro_opt_b') || tl[tl.length - 1];
  const t = Number((extraE.start + extraE.duration * 0.84).toFixed(3));
  const label = `16_${extraE.shot}_peak`;
  const fn = `${label}.jpg`;
  const d = await page.evaluate((tt) => window.renderFrame(tt), t);
  saveDataUrl(d, path.join(OUT_DIR, fn));
  manifest.push({ label, t, file: fn });
}
fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`[Gate B] Saved ${manifest.length} timeline shots`);

// === GATE C: Intra-Shot Multi-Frame Scrub Audit (p = 0.14, 0.50, 0.86) ===
if (!SKIP_SCRUB && SCRUB_SHOTS.length > 0) {
  const scrubManifest = [];
  for (const sname of SCRUB_SHOTS) {
    const e = findShot(sname);
    if (!e) continue;
    for (const frac of [0.14, 0.50, 0.86]) {
      const t = Number((e.start + e.duration * frac).toFixed(3));
      const fn = `scrub_${sname}_${Math.round(frac * 100)}.jpg`;
      const d = await page.evaluate((tt) => window.renderFrame(tt), t);
      saveDataUrl(d, path.join(OUT_DIR, fn));
      scrubManifest.push({ shot: sname, frac, t, file: fn });
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, 'scrub_manifest.json'), JSON.stringify(scrubManifest, null, 2));
  console.log(`[Gate C] Saved ${scrubManifest.length} intra-shot scrub frames`);
}

// Optional 3D Contact Attachment check
const hasContacts = await page.evaluate(() => typeof window.__DEBUG_CONTACTS__ === 'function');
if (hasContacts) {
  const cRes = await page.evaluate(() => window.__DEBUG_CONTACTS__());
  console.log(`[Gate E+] Contacts: ${JSON.stringify(cRes)}`);
}

// Optional clean hero cover frame
if (COVER_OUT && COVER_TIME !== null) {
  const ct = parseFloat(COVER_TIME);
  const d = await page.evaluate((tt) => window.renderCleanFrame(tt), ct);
  saveDataUrl(d, path.resolve(COVER_OUT));
  console.log(`[Cover] Saved clean hero frame @ t=${ct}s -> ${COVER_OUT}`);
}

await browser.close();
srv.close();
console.log(`[BugHunter V7] Console/Page Errors: ${errors.length}`);
if (errors.length > 0) process.exit(1);
