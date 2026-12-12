import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/javascript/asynchronous/sequencing-animations/start/index.html';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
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

async function checkScenario(browser, pageUrl, viewport, reducedMotion) {
  const context = await browser.newContext({ viewport, reducedMotion });
  const pageErrors = [];

  try {
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(pageUrl, { waitUntil: 'load' });

    const state = await page.evaluate(() => {
      const container = document.querySelector('#alice-container');
      const imgs = ['#alice1', '#alice2', '#alice3'].map((sel) => {
        const el = document.querySelector(sel);
        const r = el?.getBoundingClientRect();
        return {
          id: el?.id || null,
          complete: !!el?.complete,
          naturalWidth: el?.naturalWidth || 0,
          alt: el?.getAttribute('alt') || '',
          role: el?.getAttribute('role') || null,
          width: r ? Math.round(r.width * 100) / 100 : 0,
          height: r ? Math.round(r.height * 100) / 100 : 0,
          top: r ? Math.round(r.top * 100) / 100 : 0,
          left: r ? Math.round(r.left * 100) / 100 : 0,
        };
      });
      const positiveTabIndex = Array.from(document.querySelectorAll('[tabindex]')).filter(
        (el) => parseInt(el.getAttribute('tabindex') || '0', 10) > 0
      ).length;

      return {
        prefersReducedMotionMatch: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        activeAnimationsCount: document.getAnimations().length,
        containerDisplay: container ? getComputedStyle(container).display : null,
        imgs,
        positiveTabIndex,
      };
    });

    assert.equal(
      state.prefersReducedMotionMatch,
      reducedMotion === 'reduce',
      `Expected prefers-reduced-motion=${reducedMotion}`
    );
    // Starter page is nonanimated: document that no motion is present
    assert.equal(state.activeAnimationsCount, 0, 'Starter demo should have 0 active animations');
    assert.equal(state.containerDisplay, 'grid', 'Expected #alice-container to use CSS Grid');
    assert.equal(state.positiveTabIndex, 0, 'Page must not introduce positive tabindex');

    for (const img of state.imgs) {
      assert.ok(img.complete && img.naturalWidth > 0, `Expected ${img.id} SVG to load`);
      assert.ok(img.width > 0 && img.height > 0, `Expected ${img.id} to have non-zero layout box`);
      assert.equal(img.role, 'img');
      assert.ok(img.alt.length > 0, `Expected non-empty alt text on ${img.id}`);
    }

    // Diagonal grid order: alice1 top-left, alice2 center, alice3 bottom-right
    assert.ok(state.imgs[0].top < state.imgs[1].top && state.imgs[1].top < state.imgs[2].top, 'Expected vertical order a1 < a2 < a3');
    assert.ok(state.imgs[0].left < state.imgs[1].left && state.imgs[1].left < state.imgs[2].left, 'Expected horizontal diagonal order a1 < a2 < a3');

    // Verify keyboard focus indicator visibility in an isolated test-only control (since page is static)
    const focusInfo = await page.evaluate(() => {
      const btn = document.createElement('button');
      btn.id = 'r18-focus-probe';
      btn.type = 'button';
      btn.textContent = 'Focus probe';
      document.body.appendChild(btn);
      return true;
    });
    assert.equal(focusInfo, true);
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      const s = el ? getComputedStyle(el) : null;
      const result = {
        id: el?.id || null,
        matchesFocusVisible: !!el?.matches(':focus-visible'),
        outlineStyle: s?.outlineStyle || null,
        outlineWidth: s ? parseFloat(s.outlineWidth) || 0 : 0,
      };
      document.getElementById('r18-focus-probe')?.remove();
      return result;
    });
    assert.equal(focused.id, 'r18-focus-probe');
    assert.equal(focused.matchesFocusVisible, true, 'Expected :focus-visible on keyboard Tab');
    assert.ok(focused.outlineStyle !== 'none' && focused.outlineWidth > 0, 'Expected visible focus outline');

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

    if (process.env.R18_SCREENSHOT_DIR && reducedMotion === 'reduce') {
      await fs.mkdir(process.env.R18_SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(process.env.R18_SCREENSHOT_DIR, `reduced-motion-${viewport.width}x${viewport.height}.png`),
        fullPage: true,
      });
    }

    return { ...state, focusProbe: focused };
  } finally {
    await context.close().catch(() => {});
  }
}

async function run() {
  const { server, baseUrl } = await startStaticServer(REPO_ROOT);
  const pageUrl = `${baseUrl}${TARGET_PATH}`;
  let browser;

  try {
    await waitForServerReady(pageUrl);
    browser = await launchBrowser();

    const results = {};
    for (const vp of [
      { width: 360, height: 800 },
      { width: 1280, height: 800 },
    ]) {
      for (const rm of ['no-preference', 'reduce']) {
        results[`${vp.width}x${vp.height}_${rm}`] = await checkScenario(browser, pageUrl, vp, rm);
      }
    }

    console.log(JSON.stringify({ status: 'PASS', url: TARGET_PATH, scenarios: results }, null, 2));
  } finally {
    await browser?.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exitCode = 1;
});
