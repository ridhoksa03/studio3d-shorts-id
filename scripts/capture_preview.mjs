#!/usr/bin/env node
/**
 * Ruang Realita — Toon-3D V5 Multi-Shot Preview Capturer
 * Uses auto hardware GPU (ANGLE D3D11/Metal/Vulkan) with automatic SwiftShader fallback.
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
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const ROOT_DIR = path.resolve(getArg('--root', __dirname));
const SCENE_FILE = getArg('--scene', 'scene_ep01_toon3d_v5.html');
const OUT_DIR = path.resolve(getArg('--outdir', path.join(ROOT_DIR, 'preview_frames')));
const BACKEND_REQ = getArg('--backend', 'auto').toLowerCase();
const TIMES = getArg('--times', '0.8,3.2,6.0,9.0,12.0,15.0,18.0,21.0,24.5,28.0,31.5,35.0,38.5,41.5,44.0,45.8')
  .split(',')
  .map((s) => parseFloat(s.trim()))
  .filter((n) => !Number.isNaN(n));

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
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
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

async function launchBrowser() {
  if (BACKEND_REQ !== 'swiftshader') {
    try {
      const b = await chromium.launch(getLaunchOptions('gpu'));
      const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
      const info = await p.evaluate(() => {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        if (!gl) return null;
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      });
      if (info && !/swiftshader|llvmpipe|software|basic render/i.test(info)) {
        console.log(`[Preview V5] GPU active: ${info}`);
        return { browser: b, page: p };
      }
      await b.close();
      if (BACKEND_REQ === 'gpu') throw new Error(`Hardware GPU inactive: ${info}`);
    } catch (err) {
      if (BACKEND_REQ === 'gpu') throw err;
      console.log(`[Preview V5] Fallback -> SwiftShader (${err.message.split('\n')[0]})`);
    }
  }
  const b = await chromium.launch(getLaunchOptions('swiftshader'));
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  console.log('[Preview V5] Backend: SwiftShader CPU');
  return { browser: b, page: p };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await startStaticServer(ROOT_DIR);
  const url = `http://127.0.0.1:${port}/${SCENE_FILE}`;

  const { browser, page } = await launchBrowser();
  const errors = [];
  page.on('pageerror', (err) => {
    console.error('[Page Error]', err.message);
    errors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error('[Console Error]', msg.text());
      errors.push(msg.text());
    }
  });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__READY__ === true, { timeout: 30000 });

  for (let i = 0; i < TIMES.length; i++) {
    const t = TIMES[i];
    const dataUrl = await page.evaluate((timeSec) => window.renderFrame(timeSec), t);
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
    if (buf.length < 3000) {
      errors.push(`Frame at t=${t} looks blank/tiny (${buf.length} bytes)`);
    }
    const outPath = path.join(OUT_DIR, `shot_${String(i + 1).padStart(2, '0')}_t${t.toFixed(2)}.jpg`);
    fs.writeFileSync(outPath, buf);
    console.log(`Captured ${path.basename(outPath)} (${(buf.length / 1024).toFixed(1)} KB)`);
  }

  await browser.close();
  server.close();
  if (errors.length > 0) {
    console.error('Errors encountered:', errors);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
