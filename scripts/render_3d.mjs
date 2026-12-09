#!/usr/bin/env node
/**
 * Ruang Realita — Toon-3D V5 Multi-Worker Headless Three.js Shorts Renderer (60 FPS)
 * Supports auto hardware GPU acceleration (ANGLE D3D11/Metal/Vulkan — 20–45× faster than CPU)
 * with automatic fallback to SwiftShader CPU WebGL.
 * Output: 1080x1920 CFR H.264 High L4.2 CRF 18, true TV-range yuv420p / bt709, AAC 192k 48kHz stereo.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localBrowsers = path.join(__dirname, '.browsers');
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(localBrowsers)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
}
const { chromium } = await import('playwright');

const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const ROOT_DIR = path.resolve(getArg('--root', __dirname));
const SCENE_FILE = getArg('--scene', 'scene_ep01_toon3d_v5.html');
const OUT_MP4 = path.resolve(getArg('--out', path.join(ROOT_DIR, 'shorts_v5_60fps.mp4')));
const FPS = parseInt(getArg('--fps', '60'), 10);
const DURATION = parseFloat(getArg('--duration', '5.0'));
const BACKEND_REQ = getArg('--backend', 'auto').toLowerCase(); // auto | gpu | swiftshader
const WORKERS_ARG = getArg('--workers', '');
const PRESET = getArg('--preset', 'medium');
const CRF = getArg('--crf', '18');
const AUDIO_PATH = getArg('--audio', '');
const TOTAL_FRAMES = Math.round(FPS * DURATION);

function resolveFfmpeg() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const exeName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  for (const dir of pathDirs) {
    const cand = path.join(dir, exeName);
    if (fs.existsSync(cand)) return cand;
  }
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const link = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe');
    if (fs.existsSync(link)) return link;
    const pkgRoot = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(pkgRoot)) {
      for (const entry of fs.readdirSync(pkgRoot)) {
        if (!entry.startsWith('Gyan.FFmpeg')) continue;
        const subDir = path.join(pkgRoot, entry);
        for (const build of fs.readdirSync(subDir)) {
          const cand = path.join(subDir, build, 'bin', 'ffmpeg.exe');
          if (fs.existsSync(cand)) return cand;
        }
      }
    }
  }
  return 'ffmpeg';
}

const FFMPEG_BIN = resolveFfmpeg();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

function startStaticServer(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanUrl === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const relPath = cleanUrl === '/' ? SCENE_FILE : cleanUrl.replace(/^\/+/, '');
      const filePath = path.resolve(resolvedRoot, relPath);
      if (
        (filePath !== resolvedRoot && !filePath.startsWith(resolvedRoot + path.sep)) ||
        !fs.existsSync(filePath) ||
        fs.statSync(filePath).isDirectory()
      ) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

function getLaunchOptions(mode) {
  if (mode === 'gpu') {
    const angleBackend =
      process.platform === 'win32' ? 'd3d11' : process.platform === 'darwin' ? 'metal' : 'vulkan';
    return {
      headless: true,
      channel: 'chromium',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--use-gl=angle',
        `--use-angle=${angleBackend}`,
        '--enable-webgl',
        '--enable-gpu-rasterization',
        '--ignore-gpu-blocklist',
      ],
    };
  }
  return {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  };
}

async function detectBackend() {
  if (BACKEND_REQ === 'swiftshader') return { mode: 'swiftshader', renderer: 'SwiftShader (forced)' };
  try {
    const b = await chromium.launch(getLaunchOptions('gpu'));
    const p = await b.newPage({ viewport: { width: 64, height: 64 } });
    const info = await p.evaluate(() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return null;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    await b.close();
    if (info && !/swiftshader|llvmpipe|software|basic render/i.test(info)) {
      return { mode: 'gpu', renderer: info };
    }
    if (BACKEND_REQ === 'gpu') {
      throw new Error(`Hardware GPU not active (got: ${info || 'none'})`);
    }
  } catch (err) {
    if (BACKEND_REQ === 'gpu') throw err;
    console.log(`[3D Engine] GPU probe fallback -> SwiftShader (${err.message.split('\n')[0]})`);
  }
  return { mode: 'swiftshader', renderer: 'SwiftShader CPU' };
}

async function main() {
  const t0 = Date.now();
  fs.mkdirSync(path.dirname(OUT_MP4), { recursive: true });

  const { mode, renderer } = await detectBackend();
  const WORKERS = WORKERS_ARG
    ? Math.max(1, parseInt(WORKERS_ARG, 10))
    : mode === 'gpu' ? 2 : 3;

  const { server, port } = await startStaticServer(ROOT_DIR);
  const url = `http://127.0.0.1:${port}/${SCENE_FILE}`;

  console.log(`[3D Engine V5] Backend: ${mode.toUpperCase()} (${renderer})`);
  console.log(`[3D Engine V5] Launching ${WORKERS} Chromium worker(s) @ ${FPS}fps...`);
  const launchOpts = getLaunchOptions(mode);

  const pageErrors = [];
  const workers = await Promise.all(
    Array.from({ length: WORKERS }, async (_, idx) => {
      const browser = await chromium.launch(launchOpts);
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
      page.on('pageerror', (err) => {
        console.error(`[Worker ${idx} Page Error]`, err.message);
        pageErrors.push(err.message);
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          console.error(`[Worker ${idx} Console Error]`, msg.text());
          pageErrors.push(msg.text());
        }
      });
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__READY__ === true, { timeout: 30000 });
      return { browser, page };
    })
  );

  if (pageErrors.length > 0) {
    await Promise.all(workers.map((w) => w.browser.close()));
    server.close();
    throw new Error(`Aborting render due to scene startup errors: ${pageErrors.join(' | ')}`);
  }

  // Warmup 1 frame on GPU so shader compilation doesn't skew progress estimate
  if (mode === 'gpu') {
    await Promise.all(workers.map((w) => w.page.evaluate(() => window.renderFrame(0))));
  }

  // Build FFmpeg command: MJPEG stdin -> H.264 High (auto L4.2 <=62fps, L5.1 <=120fps, L5.2 >120fps) CRF 18, true TV-range yuv420p + full bt709 signaling
  const H264_LEVEL = FPS > 120 ? '5.2' : FPS > 62 ? '5.1' : '4.2';
  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(FPS),
    '-i', 'pipe:0',
  ];

  if (AUDIO_PATH && fs.existsSync(AUDIO_PATH)) {
    ffArgs.push('-i', AUDIO_PATH, '-shortest');
    if (args.includes('--raw-audio')) {
      ffArgs.push('-af', 'aresample=48000');
    } else {
      ffArgs.push('-af', 'loudnorm=I=-14:TP=-1.5:LRA=11');
    }
  } else {
    const expr =
      '0.14*sin(2*PI*110*t)*exp(-mod(t\\,0.5)*3)' +
      '+0.30*gte(t\\,1.50)*lte(t\\,1.75)*sin(2*PI*72*t)*exp(-(t-1.50)*10)' +
      '+0.22*gte(t\\,3.35)*(sin(2*PI*523.25*t)+0.6*sin(2*PI*659.25*t)+0.5*sin(2*PI*783.99*t))*exp(-(t-3.35)*1.2)';
    ffArgs.push(
      '-f', 'lavfi',
      '-i', `aevalsrc=${expr}:s=48000:d=${DURATION}`,
      '-af', 'aformat=channel_layouts=stereo,loudnorm=I=-14:TP=-1.5:LRA=11'
    );
  }

  ffArgs.push(
    '-vf', 'scale=in_range=full:out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv,format=yuv420p',
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-level', H264_LEVEL,
    '-preset', PRESET,
    '-crf', String(CRF),
    '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709',
    '-pix_fmt', 'yuv420p',
    '-color_range', 'tv',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-r', String(FPS),
    '-fps_mode', 'cfr',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-movflags', '+faststart',
    OUT_MP4
  );

  const ffmpeg = spawn(FFMPEG_BIN, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  ffmpeg.setMaxListeners(0);
  let ffErr = '';
  let ffDead = false;
  let ffExitCode = null;
  ffmpeg.on('error', (err) => {
    ffDead = true;
    ffExitCode = 1;
    ffErr += `\nFailed to spawn ${FFMPEG_BIN}: ${err.message}\n`;
  });
  ffmpeg.stderr.on('data', (d) => { ffErr += d.toString(); });
  ffmpeg.on('close', (code) => { ffDead = true; ffExitCode = code; });
  ffmpeg.stdin.on('error', () => { ffDead = true; });

  console.log(`[3D Engine V5] Rendering ${TOTAL_FRAMES} frames (${DURATION}s @ ${FPS}fps, 1080x1920)...`);
  const renderStart = Date.now();
  const logEvery = Math.max(FPS, 60);

  for (let base = 0; base < TOTAL_FRAMES; base += WORKERS) {
    if (ffDead) break;
    const count = Math.min(WORKERS, TOTAL_FRAMES - base);
    const dataUrls = await Promise.all(
      Array.from({ length: count }, (_, w) => {
        const frameIdx = base + w;
        return workers[w].page.evaluate((timeSec) => window.renderFrame(timeSec), frameIdx / FPS);
      })
    );

    for (let w = 0; w < count; w++) {
      if (ffDead) break;
      const buf = Buffer.from(dataUrls[w].split(',')[1], 'base64');
      if (!ffmpeg.stdin.write(buf)) {
        await new Promise((res) => {
          const onDrain = () => { ffmpeg.off('close', onClose); res(); };
          const onClose = () => { ffmpeg.stdin.off('drain', onDrain); res(); };
          ffmpeg.stdin.once('drain', onDrain);
          ffmpeg.once('close', onClose);
        });
      }
    }

    const doneFrames = Math.min(TOTAL_FRAMES, base + count);
    if (doneFrames % logEvery < WORKERS || doneFrames === TOTAL_FRAMES) {
      const elapsedSec = Math.max(0.01, (Date.now() - renderStart) / 1000);
      const fpsRate = (doneFrames / elapsedSec).toFixed(2);
      const etaSec = Math.max(0, (TOTAL_FRAMES - doneFrames) / (doneFrames / elapsedSec)).toFixed(0);
      console.log(`  Frame ${doneFrames}/${TOTAL_FRAMES} (${elapsedSec.toFixed(1)}s elapsed, ${fpsRate} render fps, ETA ${etaSec}s)`);
    }
  }

  if (!ffDead) ffmpeg.stdin.end();
  const exitCode = await new Promise((res) => {
    if (ffDead) res(ffExitCode ?? 1);
    else ffmpeg.on('close', res);
  });

  await Promise.all(workers.map((w) => w.browser.close()));
  server.close();

  if (exitCode !== 0) {
    console.error('FFmpeg failed:\n', ffErr.slice(-1800));
    process.exit(exitCode);
  }
  if (pageErrors.length > 0) {
    console.error('Page errors occurred during render:', pageErrors);
    process.exit(1);
  }

  const renderSec = (Date.now() - renderStart) / 1000;
  const totalSec = ((Date.now() - t0) / 1000).toFixed(2);
  const est45sMin = ((renderSec * (45 / DURATION)) / 60).toFixed(2);
  const sizeMB = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`[3D Engine V5] DONE in ${totalSec}s (loop: ${renderSec.toFixed(1)}s, size: ${sizeMB} MB) -> ${OUT_MP4}`);
  console.log(`[Benchmark] Avg ${(TOTAL_FRAMES / Math.max(0.01, renderSec)).toFixed(2)} render fps | Est. 45s @ ${FPS}fps: ~${est45sMin} min`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
