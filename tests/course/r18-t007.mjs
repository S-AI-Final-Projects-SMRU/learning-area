import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/javascript/introduction-to-js-1/troubleshooting/number-game-errors.html';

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

async function run() {
  const { server, baseUrl } = await startStaticServer(REPO_ROOT);
  const pageUrl = `${baseUrl}${TARGET_PATH}`;
  let browser;
  let context;
  const pageErrors = [];

  try {
    await waitForServerReady(pageUrl);
    browser = await launchBrowser();
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(pageUrl, { waitUntil: 'load' });

    // 1. Verify expected intentional teaching pageerror and reject any unexpected errors
    assert.equal(pageErrors.length, 1, `Expected exactly 1 documented pageerror, got: ${JSON.stringify(pageErrors)}`);
    assert.match(
      pageErrors[0],
      /addeventListener is not a function/,
      `Unexpected pageerror message: ${pageErrors[0]}`
    );

    // 2. Verify rendered DOM & computed layout for #guessField and .guessSubmit
    const dom = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const guessField = document.querySelector('#guessField');
      const guessSubmit = document.querySelector('.guessSubmit');
      const rect = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          left: Math.round(r.left * 100) / 100,
          right: Math.round(r.right * 100) / 100,
          top: Math.round(r.top * 100) / 100,
          bottom: Math.round(r.bottom * 100) / 100,
          width: Math.round(r.width * 100) / 100,
          height: Math.round(r.height * 100) / 100,
        };
      };
      return {
        heading: h1?.textContent?.trim() || null,
        guessFieldLabelCount: guessField?.labels ? guessField.labels.length : 0,
        guessFieldDisabled: !!guessField?.disabled,
        guessSubmitValue: guessSubmit?.getAttribute('value') || null,
        guessSubmitDisabled: !!guessSubmit?.disabled,
        guessFieldRect: rect(guessField),
        guessSubmitRect: rect(guessSubmit),
        innerWidth: window.innerWidth,
        docScrollWidth: document.documentElement.scrollWidth,
      };
    });

    assert.equal(dom.heading, 'Number guessing game');
    assert.equal(dom.guessFieldLabelCount, 1, 'Expected #guessField to have 1 associated <label>');
    assert.equal(dom.guessFieldDisabled, false);
    assert.equal(dom.guessSubmitValue, 'Submit guess');
    assert.equal(dom.guessSubmitDisabled, false);
    assert.ok(dom.guessFieldRect.width > 0 && dom.guessFieldRect.height > 0);
    assert.ok(dom.guessSubmitRect.width > 0 && dom.guessSubmitRect.height > 0);
    assert.ok(dom.guessFieldRect.right <= dom.guessSubmitRect.left + 1, 'Expected #guessField to the left of .guessSubmit');
    assert.ok(dom.docScrollWidth <= dom.innerWidth, 'Expected no horizontal overflow at 1280x800');

    // 3. Interact with #guessField and .guessSubmit and verify documented baseline effect
    await page.fill('#guessField', '50');
    assert.equal(await page.$eval('#guessField', (el) => el.value), '50');
    await page.click('.guessSubmit');

    const resultState = await page.evaluate(() => ({
      guesses: document.querySelector('.guesses')?.textContent?.trim() || '',
      lastResult: document.querySelector('.lastResult')?.textContent?.trim() || '',
      lowOrHi: document.querySelector('.lowOrHi')?.textContent?.trim() || '',
    }));
    assert.deepEqual(
      resultState,
      { guesses: '', lastResult: '', lowOrHi: '' },
      'Expected result paragraphs to remain empty due to intentional addeventListener bug'
    );

    if (process.env.R18_SCREENSHOT_PATH) {
      await fs.mkdir(path.dirname(process.env.R18_SCREENSHOT_PATH), { recursive: true });
      await page.screenshot({ path: process.env.R18_SCREENSHOT_PATH, fullPage: true });
    }

    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          url: TARGET_PATH,
          documentedPageErrors: pageErrors,
          dom,
          resultStateAfterSubmit: resultState,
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
