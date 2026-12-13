import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const MAIN_PATH = '/css/web-fonts/google-font.html';
const COMPANION_PATH = '/css/web-fonts/google-font-text-preview.html';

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

async function stubGoogleFonts(page) {
  await page.route('https://fonts.googleapis.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/css; charset=utf-8',
      body: '/* local stub for Google Fonts */',
    });
  });
}

async function run() {
  const { server, baseUrl } = await startStaticServer(REPO_ROOT);
  const mainUrl = `${baseUrl}${MAIN_PATH}`;
  const companionUrl = `${baseUrl}${COMPANION_PATH}`;
  let browser;
  let context;
  const pageErrors = [];

  try {
    await waitForServerReady(mainUrl);
    await waitForServerReady(companionUrl);
    browser = await launchBrowser();

    // 1. Verify original google-font.html main rendered content region
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page1 = await context.newPage();
    page1.on('pageerror', (err) => pageErrors.push(err.message));
    await stubGoogleFonts(page1);

    await page1.goto(mainUrl, { waitUntil: 'load' });
    const mainInfo = await page1.evaluate(() => {
      const h1 = document.querySelector('h1');
      const h2s = Array.from(document.querySelectorAll('h2'));
      const ps = Array.from(document.querySelectorAll('p'));
      return {
        h1Text: h1?.textContent?.trim() || '',
        h1Font: h1 ? getComputedStyle(h1).fontFamily : '',
        h2Count: h2s.length,
        pCount: ps.length,
        pFont: ps[0] ? getComputedStyle(ps[0]).fontFamily : '',
        bodyWidth: Math.round(document.body.getBoundingClientRect().width),
      };
    });
    assert.equal(mainInfo.h1Text, 'Hipster ipsum is the best');
    assert.match(mainInfo.h1Font, /Lobster/i);
    assert.match(mainInfo.pFont, /Raleway/i);
    assert.equal(mainInfo.h2Count, 2);
    assert.equal(mainInfo.pCount, 5);
    await context.close();

    // 2. Verify isolated companion google-font-text-preview.html safe text rendering
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page2 = await context.newPage();
    page2.on('pageerror', (err) => pageErrors.push(err.message));
    await stubGoogleFonts(page2);

    await page2.goto(companionUrl, { waitUntil: 'load' });

    const payload = '<img src=x onerror="window.__xss=true"><script>window.__xss=true</script>Hello & "world"';
    await page2.fill('#preview-input', payload);

    const previewResult = await page2.evaluate(() => {
      const output = document.querySelector('#preview-output');
      return {
        textContent: output?.textContent || '',
        childElementCount: output?.children.length ?? -1,
        xssExecuted: Boolean(window.__xss),
        fontFamily: output ? getComputedStyle(output).fontFamily : '',
      };
    });

    assert.equal(previewResult.textContent, payload, 'Test string must appear as literal text');
    assert.equal(previewResult.childElementCount, 0, 'Test string must create no injected DOM elements');
    assert.equal(previewResult.xssExecuted, false, 'Test string must execute no inline handler or script');
    assert.match(previewResult.fontFamily, /Raleway/i);

    if (process.env.R18_SCREENSHOT_PATH) {
      await fs.mkdir(path.dirname(process.env.R18_SCREENSHOT_PATH), { recursive: true });
      await page2.screenshot({ path: process.env.R18_SCREENSHOT_PATH, fullPage: true });
    }

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          mainPage: mainInfo,
          companionPage: previewResult,
        },
        null,
        2
      )
    );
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
