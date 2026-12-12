import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/javascript/oojs/json/heroes.html';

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

async function verifyHeroesPage(browser, pageUrl, { mutateStyle = false, screenshotPath = '' } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];

  try {
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.route('https://fonts.googleapis.com/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/css; charset=utf-8',
        body: '/* local stub for Google Fonts */',
      });
    });

    if (mutateStyle) {
      // Deliberate temporary fixture mutation: break body { width: 800px; } -> 2000px
      await page.route('**/javascript/oojs/json/style.css', async (route) => {
        const res = await route.fetch();
        const css = await res.text();
        const brokenCss = css.replace('width: 800px;', 'width: 2000px;');
        await route.fulfill({
          status: 200,
          contentType: 'text/css; charset=utf-8',
          body: brokenCss,
        });
      });
    }

    await page.goto(pageUrl, { waitUntil: 'load' });

    const metrics = await page.evaluate(() => {
      const header = document.querySelector('header');
      const section = document.querySelector('section');
      const bodyStyle = getComputedStyle(document.body);
      const bodyRect = document.body.getBoundingClientRect();
      return {
        title: document.title,
        hasHeader: !!header,
        hasSection: !!section,
        bodyWidth: Math.round(bodyRect.width),
        bodyMarginLeft: Math.round(parseFloat(bodyStyle.marginLeft) || 0),
        bodyMarginRight: Math.round(parseFloat(bodyStyle.marginRight) || 0),
        innerWidth: window.innerWidth,
        docScrollWidth: document.documentElement.scrollWidth,
      };
    });

    if (screenshotPath) {
      await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
      await page.screenshot({ path: screenshotPath, fullPage: true });
    }

    assert.equal(metrics.title, 'Our superheroes');
    assert.equal(metrics.hasHeader, true, 'Expected <header> region');
    assert.equal(metrics.hasSection, true, 'Expected <section> region');
    assert.equal(metrics.bodyWidth, 800, `Expected body width 800px from style.css, got ${metrics.bodyWidth}px`);
    assert.ok(
      Math.abs(metrics.bodyMarginLeft - metrics.bodyMarginRight) <= 1,
      `Expected centered body margins, got left=${metrics.bodyMarginLeft}, right=${metrics.bodyMarginRight}`
    );
    assert.ok(
      metrics.docScrollWidth <= metrics.innerWidth,
      `Expected no horizontal overflow, got docScrollWidth=${metrics.docScrollWidth} > innerWidth=${metrics.innerWidth}`
    );
    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

    return metrics;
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

    const screenshotDir = process.env.R18_SCREENSHOT_DIR || '';
    const correctMetrics = await verifyHeroesPage(browser, pageUrl, {
      mutateStyle: false,
      screenshotPath: screenshotDir ? path.join(screenshotDir, 'correct-state.png') : '',
    });

    let mutationFailureReason = null;
    await assert.rejects(
      async () => {
        await verifyHeroesPage(browser, pageUrl, {
          mutateStyle: true,
          screenshotPath: screenshotDir ? path.join(screenshotDir, 'mutated-fixture-state.png') : '',
        });
      },
      (err) => {
        mutationFailureReason = err.message;
        return /Expected body width 800px from style\.css, got 2000px/.test(err.message);
      },
      'Expected deliberate style.css mutation to fail with body width 2000px !== 800px'
    );

    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          url: TARGET_PATH,
          correctState: correctMetrics,
          mutatedFixtureRejected: true,
          mutationFailureReason,
        },
        null,
        2
      )
    );
  } finally {
    await browser?.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exitCode = 1;
});
