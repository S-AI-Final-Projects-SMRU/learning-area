import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/javascript/apis/document-manipulation/dom-example.html';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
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
    states: {},
  };

  try {
    await waitForServerReady(pageUrl);
    browser = await launchBrowser();

    // 1. Healthy load
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(pageUrl, { waitUntil: 'load' });
    const healthy = await page.evaluate(() => {
      const img = document.querySelector('img');
      const link = document.querySelector('a');
      const fallback = document.querySelector('.asset-fallback');
      return {
        imgComplete: !!img?.complete,
        imgNaturalWidth: img?.naturalWidth || 0,
        imgHidden: !!img?.hidden,
        linkHref: link?.getAttribute('href') || null,
        linkText: link?.textContent?.trim() || null,
        fallbackVisible: fallback ? getComputedStyle(fallback).display !== 'none' && !fallback.hidden : false,
      };
    });
    assert.ok(healthy.imgComplete && healthy.imgNaturalWidth > 0, 'Expected dinosaur.png to load in healthy state');
    assert.equal(healthy.imgHidden, false, 'Expected img to be visible in healthy state');
    assert.equal(healthy.linkHref, 'https://www.mozilla.org/', 'Expected Mozilla link to be intact');
    assert.equal(healthy.fallbackVisible, false, 'Expected fallback not to be visible in healthy state');
    results.states.healthy = healthy;
    await context.close();

    // 2. Missing asset fixture (404 for dinosaur.png) + recovery when restored
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page2 = await context.newPage();
    page2.on('pageerror', (err) => pageErrors.push(err.message));

    let blockImage = true;
    await page2.route('**/dinosaur.png*', async (route) => {
      if (blockImage) {
        await route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' });
      } else {
        await route.continue();
      }
    });

    await page2.goto(pageUrl, { waitUntil: 'load' });
    await page2.waitForSelector('.asset-fallback:not([hidden])', { timeout: 3000 });

    const failedState = await page2.evaluate(() => {
      const img = document.querySelector('img');
      const link = document.querySelector('a');
      const fallback = document.querySelector('.asset-fallback');
      const retryBtn = document.querySelector('.asset-retry');
      return {
        imgNaturalWidth: img?.naturalWidth || 0,
        imgHidden: !!img?.hidden,
        fallbackVisible: fallback ? getComputedStyle(fallback).display !== 'none' && !fallback.hidden : false,
        fallbackRole: fallback?.getAttribute('role') || null,
        fallbackText: fallback?.textContent?.trim() || '',
        hasRetryButton: !!retryBtn,
        linkVisible: link ? link.getBoundingClientRect().width > 0 : false,
      };
    });
    assert.equal(failedState.imgNaturalWidth, 0, 'Expected naturalWidth === 0 when dinosaur.png returns 404');
    assert.equal(failedState.fallbackVisible, true, 'Expected readable .asset-fallback when image fails');
    assert.equal(failedState.fallbackRole, 'status', 'Expected role="status" on .asset-fallback');
    assert.ok(
      failedState.fallbackText.includes('Tyrannosaurus Rex') && failedState.fallbackText.includes('unavailable'),
      `Expected fallback text to explain unavailable image and include alt description, got: ${failedState.fallbackText}`
    );
    assert.equal(failedState.hasRetryButton, true, 'Expected .asset-retry button to allow recovery');
    assert.equal(failedState.linkVisible, true, 'Expected Mozilla link to remain visible in fallback state');
    results.states.missingAsset = failedState;

    if (process.env.R18_SCREENSHOT_DIR) {
      await fs.mkdir(process.env.R18_SCREENSHOT_DIR, { recursive: true });
      await page2.screenshot({
        path: path.join(process.env.R18_SCREENSHOT_DIR, 'fallback-state.png'),
        fullPage: true,
      });
    }

    // 3. Restore fixture and click retry to verify recovery
    blockImage = false;
    await page2.click('.asset-retry');
    await page2.waitForFunction(() => {
      const img = document.querySelector('img');
      return img && !img.hidden && img.complete && img.naturalWidth > 0;
    });

    const recoveredState = await page2.evaluate(() => {
      const img = document.querySelector('img');
      const fallback = document.querySelector('.asset-fallback');
      return {
        imgComplete: !!img?.complete,
        imgNaturalWidth: img?.naturalWidth || 0,
        imgHidden: !!img?.hidden,
        fallbackHidden: fallback ? fallback.hidden || getComputedStyle(fallback).display === 'none' : true,
      };
    });
    assert.ok(recoveredState.imgComplete && recoveredState.imgNaturalWidth > 0, 'Expected image to recover after fixture restored');
    assert.equal(recoveredState.imgHidden, false, 'Expected img to be visible after recovery');
    assert.equal(recoveredState.fallbackHidden, true, 'Expected fallback to hide after recovery');
    results.states.recovered = recoveredState;

    if (process.env.R18_SCREENSHOT_DIR) {
      await page2.screenshot({
        path: path.join(process.env.R18_SCREENSHOT_DIR, 'recovered-state.png'),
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
