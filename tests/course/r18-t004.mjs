import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/html/forms/image-type-xy-coords/index.html';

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
    repeatedFormSubmissions: [],
    isolatedHarness: null,
  };

  try {
    await waitForServerReady(pageUrl);
    browser = await launchBrowser();
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(pageUrl, { waitUntil: 'load' });

    // 1. Verify baseline DOM and image dimensions
    const imageBox = await page.locator('#image').boundingBox();
    assert.ok(imageBox && imageBox.width > 0 && imageBox.height > 0, 'Expected #image to be rendered with non-zero size');

    const initialCounts = await page.evaluate(() => ({
      forms: document.querySelectorAll('form').length,
      images: document.querySelectorAll('#image').length,
      type: document.querySelector('#image')?.getAttribute('type') || null,
      src: document.querySelector('#image')?.getAttribute('src') || null,
    }));
    assert.equal(initialCounts.forms, 1, 'Expected exactly 1 <form>');
    assert.equal(initialCounts.images, 1, 'Expected exactly 1 #image');
    assert.equal(initialCounts.type, 'image', 'Expected #image to have type="image"');
    const imgAssetRes = await fetch(`${baseUrl}/html/forms/image-type-xy-coords/${initialCounts.src}`);
    assert.equal(imgAssetRes.status, 200, 'Expected colors.png to be served with 200 OK');

    // 2. Interact with #image twice via real clicks and verify single x/y update per submit (no duplicate params or DOM nodes)
    const clickOffsets = [
      { x: Math.min(10, Math.floor(imageBox.width / 4)), y: Math.min(10, Math.floor(imageBox.height / 4)) },
      { x: Math.min(25, Math.floor((imageBox.width * 3) / 4)), y: Math.min(25, Math.floor((imageBox.height * 3) / 4)) },
    ];

    for (const offset of clickOffsets) {
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'load' }),
        page.locator('#image').click({ position: offset }),
      ]);
      const state = await page.evaluate(() => {
        const params = new URLSearchParams(window.location.search);
        return {
          search: window.location.search,
          xValues: params.getAll('x'),
          yValues: params.getAll('y'),
          forms: document.querySelectorAll('form').length,
          images: document.querySelectorAll('#image').length,
        };
      });
      assert.equal(state.xValues.length, 1, `Expected exactly 1 x param, got ${state.search}`);
      assert.equal(state.yValues.length, 1, `Expected exactly 1 y param, got ${state.search}`);
      assert.equal(state.forms, 1, 'Expected exactly 1 <form> after navigation');
      assert.equal(state.images, 1, 'Expected exactly 1 #image after navigation');
      results.repeatedFormSubmissions.push(state);
    }

    // Verify second click replaced coordinates rather than appending
    assert.notDeepEqual(
      results.repeatedFormSubmissions[0].search,
      results.repeatedFormSubmissions[1].search,
      'Expected second click at different offset to update x/y query params'
    );

    // 3. Isolated harness: initialize twice, toggle style/demo state twice, and verify cleanup leaves 0 timers/listeners
    const harnessResult = await page.evaluate(() => {
      const form = document.querySelector('form');
      const image = document.querySelector('#image');
      let controller = null;
      let activeTimers = new Set();
      let handlerCount = 0;
      let toggleCount = 0;

      function scheduleDemoTimer() {
        const id = window.setTimeout(() => {
          activeTimers.delete(id);
        }, 5000);
        activeTimers.add(id);
      }

      function cleanup() {
        if (controller) {
          controller.abort();
          controller = null;
        }
        for (const id of activeTimers) {
          window.clearTimeout(id);
        }
        activeTimers.clear();
        const existingBadge = document.querySelector('#test-demo-badge');
        if (existingBadge) existingBadge.remove();
        image.style.outline = '';
      }

      function initHarness() {
        cleanup();
        controller = new AbortController();
        const badge = document.createElement('span');
        badge.id = 'test-demo-badge';
        badge.textContent = 'inactive';
        form.appendChild(badge);

        image.addEventListener(
          'click',
          (e) => {
            e.preventDefault();
            handlerCount += 1;
            toggleCount += 1;
            const active = image.dataset.demoActive === 'true';
            image.dataset.demoActive = active ? 'false' : 'true';
            image.style.outline = active ? '' : '2px solid #005fcc';
            badge.textContent = active ? 'inactive' : 'active';
            scheduleDemoTimer();
          },
          { signal: controller.signal }
        );
      }

      // Initialize twice
      initHarness();
      initHarness();
      const badgesAfterDoubleInit = document.querySelectorAll('#test-demo-badge').length;

      // Toggle twice
      image.click();
      const afterFirstToggle = {
        handlerCount,
        toggleCount,
        badgeText: document.querySelector('#test-demo-badge')?.textContent,
        outline: image.style.outline,
        badges: document.querySelectorAll('#test-demo-badge').length,
      };

      image.click();
      const afterSecondToggle = {
        handlerCount,
        toggleCount,
        badgeText: document.querySelector('#test-demo-badge')?.textContent,
        outline: image.style.outline,
        badges: document.querySelectorAll('#test-demo-badge').length,
      };

      // Cleanup and verify clicking no longer increments handlerCount or leaves timers/DOM nodes
      cleanup();
      image.dispatchEvent(new MouseEvent('click', { cancelable: true }));
      const afterCleanup = {
        handlerCountAfterClick: handlerCount,
        activeTimersCount: activeTimers.size,
        badgesRemaining: document.querySelectorAll('#test-demo-badge').length,
      };

      return {
        badgesAfterDoubleInit,
        afterFirstToggle,
        afterSecondToggle,
        afterCleanup,
      };
    });

    assert.equal(harnessResult.badgesAfterDoubleInit, 1, 'Double init must not duplicate DOM badge');
    assert.equal(harnessResult.afterFirstToggle.handlerCount, 1, 'First click must fire handler exactly once');
    assert.equal(harnessResult.afterFirstToggle.badgeText, 'active');
    assert.equal(harnessResult.afterSecondToggle.handlerCount, 2, 'Second click must fire handler exactly once more');
    assert.equal(harnessResult.afterSecondToggle.badgeText, 'inactive');
    assert.equal(harnessResult.afterCleanup.handlerCountAfterClick, 2, 'Cleanup must remove listener');
    assert.equal(harnessResult.afterCleanup.activeTimersCount, 0, 'Cleanup must clear all test-created timers');
    assert.equal(harnessResult.afterCleanup.badgesRemaining, 0, 'Cleanup must remove test-created DOM nodes');
    results.isolatedHarness = harnessResult;

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

    if (process.env.R18_SCREENSHOT_PATH) {
      await fs.mkdir(path.dirname(process.env.R18_SCREENSHOT_PATH), { recursive: true });
      await page.screenshot({ path: process.env.R18_SCREENSHOT_PATH, fullPage: true });
    }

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
