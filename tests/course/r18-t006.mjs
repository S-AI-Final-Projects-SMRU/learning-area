import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/javascript/apis/video-audio/start/index.html';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.json': 'application/json; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqPath = (req.url || '/').split('?')[0];
        const safeRel = path.normalize(decodeURIComponent(reqPath)).replace(/^(\.\.[/\\])+/, '');
        let filePath = path.join(rootDir, safeRel === '/' ? 'index.html' : safeRel);
        const stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        const data = await fs.readFile(filePath);
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function waitForServerReady(url) {
  const res = await fetch(url);
  assert.equal(res.status, 200, `Expected 200 OK from ${url}, got ${res.status}`);
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    if (err && /Executable doesn't exist/i.test(err.message)) {
      return await chromium.launch({ headless: true, channel: 'chrome' });
    }
    throw err;
  }
}

async function run() {
  const { server, baseUrl } = await startStaticServer(REPO_ROOT);
  const pageUrl = `${baseUrl}${TARGET_PATH}`;
  let browser;
  let context;
  const pageErrors = [];
  const results = {
    url: TARGET_PATH,
    featurePresent: null,
    featureAbsent: null,
  };

  try {
    await waitForServerReady(pageUrl);
    browser = await launchBrowser();

    // 1. Feature-present path (native HTML5 <video> and canPlayType supported)
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    const supported = await page.evaluate(() => {
      const video = document.querySelector('video');
      const buttons = Array.from(document.querySelectorAll('.controls button'));
      const copyrightLink = document.querySelector('body > p a');
      const fallback = document.querySelector('.video-fallback');
      return {
        hasVideo: !!video,
        hasControlsAttr: !!video?.hasAttribute('controls'),
        sourcesCount: video ? video.querySelectorAll('source').length : 0,
        videoInnerFallbackLink: !!video?.querySelector('a[href]'),
        buttonsCount: buttons.length,
        disabledButtonsCount: buttons.filter((b) => b.disabled).length,
        copyrightHref: copyrightLink?.getAttribute('href') || null,
        fallbackVisible: fallback ? !fallback.hidden && getComputedStyle(fallback).display !== 'none' : false,
      };
    });

    assert.equal(supported.hasVideo, true, 'Expected <video> element');
    assert.equal(supported.hasControlsAttr, true, 'Expected native controls attribute on <video>');
    assert.equal(supported.sourcesCount, 2, 'Expected 2 <source> elements (mp4 and webm)');
    assert.equal(supported.videoInnerFallbackLink, true, 'Expected fallback link inside <video>');
    assert.equal(supported.buttonsCount, 4, 'Expected 4 custom control buttons');
    assert.equal(supported.disabledButtonsCount, 0, 'Expected buttons enabled when video feature is present');
    assert.equal(supported.copyrightHref, 'https://studio.blender.org/films/sintel/');
    assert.equal(supported.fallbackVisible, false, 'Expected .video-fallback hidden when video is supported');
    results.featurePresent = supported;

    if (process.env.R18_SCREENSHOT_DIR) {
      await fs.mkdir(process.env.R18_SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(process.env.R18_SCREENSHOT_DIR, 'feature-present.png'),
        fullPage: true,
      });
    }
    await context.close();

    // 2. Feature-absent path (stub HTMLMediaElement.prototype.canPlayType to return '')
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page2 = await context.newPage();
    page2.on('pageerror', (err) => pageErrors.push(err.message));

    await page2.addInitScript(() => {
      HTMLMediaElement.prototype.canPlayType = function () {
        return '';
      };
    });

    await page2.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    const unsupported = await page2.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('.controls button'));
      const fallback = document.querySelector('.video-fallback');
      return {
        buttonsCount: buttons.length,
        disabledButtonsCount: buttons.filter((b) => b.disabled).length,
        fallbackExists: !!fallback,
        fallbackVisible: fallback ? !fallback.hidden && getComputedStyle(fallback).display !== 'none' : false,
        fallbackRole: fallback?.getAttribute('role') || null,
        fallbackText: fallback?.textContent?.trim() || '',
        fallbackDownloadLink: !!fallback?.querySelector('a[href]'),
      };
    });

    assert.equal(unsupported.fallbackExists, true, 'Expected .video-fallback element when video is unsupported');
    assert.equal(unsupported.fallbackVisible, true, 'Expected .video-fallback to be visible when canPlayType is absent/empty');
    assert.equal(unsupported.fallbackRole, 'status', 'Expected role="status" on .video-fallback');
    assert.equal(unsupported.fallbackDownloadLink, true, 'Expected download link in .video-fallback');
    assert.equal(unsupported.disabledButtonsCount, unsupported.buttonsCount, 'Expected all control buttons disabled when video is unsupported');
    results.featureAbsent = unsupported;

    if (process.env.R18_SCREENSHOT_DIR) {
      await page2.screenshot({
        path: path.join(process.env.R18_SCREENSHOT_DIR, 'feature-absent.png'),
        fullPage: true,
      });
    }

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);
    console.log(JSON.stringify({ status: 'PASS', ...results }, null, 2));
  } finally {
    await context?.close().catch(() => {});
    await browser?.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exitCode = 1;
});
