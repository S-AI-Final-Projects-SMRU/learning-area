import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/javascript/oojs/tasks/json/json1.html';
const SAMPLE_JSON_PATH = path.join(REPO_ROOT, 'javascript/oojs/tasks/json/sample.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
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

async function collectViewportMetrics(browser, pageUrl, sampleJson, viewport) {
  const context = await browser.newContext({ viewport });
  const pageErrors = [];
  try {
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Stub external sample.json fetch to local fixture for deterministic offline regression
    await page.route('https://mdn.github.io/learning-area/javascript/oojs/tasks/json/sample.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: sampleJson,
      });
    });

    await page.goto(pageUrl, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const p = document.querySelector('.preview p');
      return p && p.textContent.includes('The mother cats are called');
    });

    const metrics = await page.evaluate(() => {
      const docEl = document.documentElement;
      const body = document.body;
      const preview = document.querySelector('.preview');
      const textarea = document.querySelector('textarea.playable-js');
      const reset = document.querySelector('#reset');
      const viewportMeta = document.querySelector('meta[name="viewport"]');

      const rectOf = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          left: Math.round(r.left * 100) / 100,
          right: Math.round(r.right * 100) / 100,
          top: Math.round(r.top * 100) / 100,
          bottom: Math.round(r.bottom * 100) / 100,
          width: Math.round(r.width * 100) / 100,
          height: Math.round(r.height * 100) / 100,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        };
      };

      return {
        hasViewportMeta: !!viewportMeta,
        innerWidth: window.innerWidth,
        docScrollWidth: docEl.scrollWidth,
        bodyScrollWidth: body.scrollWidth,
        preview: rectOf(preview),
        textarea: rectOf(textarea),
        reset: rectOf(reset),
        previewText: preview?.textContent?.trim() || '',
      };
    });

    // Exercise #reset interaction before asserting so all errors/effects are captured
    const originalCode = await page.$eval('textarea.playable-js', (el) => el.value);
    await page.fill('textarea.playable-js', "section.textContent = 'Modified preview';");
    const modifiedPreview = await page.$eval('.preview', (el) => el.textContent.trim());

    await page.click('#reset');
    await page.waitForFunction(() => {
      const p = document.querySelector('.preview p');
      return p && p.textContent.includes('The mother cats are called');
    });
    const restoredCode = await page.$eval('textarea.playable-js', (el) => el.value);

    if (process.env.R18_SCREENSHOT_DIR) {
      await fs.mkdir(process.env.R18_SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(process.env.R18_SCREENSHOT_DIR, `viewport-${viewport.width}x${viewport.height}.png`),
        fullPage: true,
      });
    }

    return {
      ...metrics,
      modifiedPreview,
      resetRestoredCode: restoredCode === originalCode,
      pageErrors,
    };
  } finally {
    await context.close().catch(() => {});
  }
}

function assertViewportMetrics(metrics, viewport) {
  assert.ok(metrics.hasViewportMeta, 'Expected <meta name="viewport"> for responsive layout');
  assert.ok(
    metrics.docScrollWidth <= metrics.innerWidth,
    `Horizontal overflow at ${viewport.width}x${viewport.height}: docScrollWidth=${metrics.docScrollWidth} > innerWidth=${metrics.innerWidth}`
  );
  assert.ok(
    metrics.bodyScrollWidth <= metrics.innerWidth,
    `Body horizontal overflow at ${viewport.width}x${viewport.height}: bodyScrollWidth=${metrics.bodyScrollWidth} > innerWidth=${metrics.innerWidth}`
  );

  for (const [name, rect] of [
    ['.preview', metrics.preview],
    ['textarea.playable-js', metrics.textarea],
    ['#reset', metrics.reset],
  ]) {
    assert.ok(rect && rect.width > 0 && rect.height > 0, `Expected ${name} to be visible`);
    assert.ok(
      rect.left >= 0 && rect.right <= metrics.innerWidth,
      `Expected ${name} not to clip horizontally at ${viewport.width}x${viewport.height}: left=${rect.left}, right=${rect.right}, innerWidth=${metrics.innerWidth}`
    );
  }

  assert.ok(
    metrics.preview.bottom <= metrics.textarea.top + 1,
    `Expected .preview above textarea: preview.bottom=${metrics.preview.bottom}, textarea.top=${metrics.textarea.top}`
  );
  assert.ok(
    metrics.textarea.bottom <= metrics.reset.top + 1,
    `Expected textarea above #reset: textarea.bottom=${metrics.textarea.bottom}, reset.top=${metrics.reset.top}`
  );

  assert.equal(metrics.modifiedPreview, 'Modified preview', 'Editing textarea must update .preview');
  assert.equal(metrics.resetRestoredCode, true, 'Clicking #reset must restore original starter code');
  assert.deepEqual(metrics.pageErrors, [], `Unexpected page errors: ${metrics.pageErrors.join('; ')}`);
}

async function run() {
  const { server, baseUrl } = await startStaticServer(REPO_ROOT);
  const pageUrl = `${baseUrl}${TARGET_PATH}`;
  let browser;
  try {
    await waitForServerReady(pageUrl);
    const sampleJson = await fs.readFile(SAMPLE_JSON_PATH, 'utf8');
    browser = await launchBrowser();

    const viewports = [
      { width: 360, height: 800 },
      { width: 1280, height: 800 },
    ];
    const results = {};
    for (const vp of viewports) {
      results[`${vp.width}x${vp.height}`] = await collectViewportMetrics(browser, pageUrl, sampleJson, vp);
    }

    const failures = [];
    for (const vp of viewports) {
      try {
        assertViewportMetrics(results[`${vp.width}x${vp.height}`], vp);
      } catch (err) {
        failures.push(`${vp.width}x${vp.height}: ${err.message}`);
      }
    }

    const report = {
      status: failures.length === 0 ? 'PASS' : 'FAIL',
      url: TARGET_PATH,
      failures,
      viewports: results,
    };
    console.log(JSON.stringify(report, null, 2));

    if (failures.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser?.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err.message || err);
  process.exitCode = 1;
});
