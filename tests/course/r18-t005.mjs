import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/html/forms/your-first-HTML-form/first-form.html';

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
      const reqPath = (req.url || '/').split('?')[0];

      // Explicit local fixture for the form's POST action="/my-handling-form-page"
      if (req.method === 'POST' && reqPath === '/my-handling-form-page') {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks).toString('utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html><html lang="en-US"><body><main id="fixture-result">${body}</main></body></html>`);
        return;
      }

      try {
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

async function runInFreshContext(browser, baseUrl, pageUrl, screenshotPath, allPageErrors, contextLabel) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'en-US',
    timezoneId: 'UTC',
  });

  try {
    const page = await context.newPage();
    page.on('pageerror', (err) => allPageErrors.push(`${contextLabel}: ${err.message}`));

    // Ensure no external network dependency: abort any non-localhost request
    await page.route('**/*', async (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith(baseUrl)) {
        await route.continue();
      } else {
        await route.abort();
      }
    });

    await page.goto(pageUrl, { waitUntil: 'load' });

    const domState = await page.evaluate(() => {
      const form = document.querySelector('form');
      const name = document.querySelector('#name');
      const mail = document.querySelector('#mail');
      const msg = document.querySelector('#msg');
      const btn = document.querySelector('button[type="submit"]');

      const info = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return {
          tag: el.tagName.toLowerCase(),
          type: el.getAttribute('type') || null,
          name: el.getAttribute('name') || null,
          labelCount: el.labels ? el.labels.length : 0,
          left: Math.round(r.left * 100) / 100,
          right: Math.round(r.right * 100) / 100,
          top: Math.round(r.top * 100) / 100,
          bottom: Math.round(r.bottom * 100) / 100,
          width: Math.round(r.width * 100) / 100,
          height: Math.round(r.height * 100) / 100,
          display: s.display,
          fontFamily: s.fontFamily,
          fontSize: s.fontSize,
        };
      };

      return {
        action: form?.getAttribute('action') || null,
        method: form?.getAttribute('method') || null,
        innerWidth: window.innerWidth,
        docScrollWidth: document.documentElement.scrollWidth,
        name: info(name),
        mail: info(mail),
        msg: info(msg),
        submitButton: info(btn),
        submitButtonText: btn?.textContent?.trim() || null,
      };
    });

    assert.equal(domState.action, '/my-handling-form-page');
    assert.equal(domState.method, 'post');
    assert.equal(domState.name?.labelCount, 1, 'Expected #name to have 1 label');
    assert.equal(domState.mail?.labelCount, 1, 'Expected #mail to have 1 label');
    assert.equal(domState.msg?.labelCount, 1, 'Expected #msg to have 1 label');
    assert.equal(domState.mail?.type, 'email', 'Expected #mail to be type="email"');
    assert.equal(domState.submitButtonText, 'Send your message');

    // Strict assertions for computed layout of #name, #mail, #msg, and submit button
    assert.ok(
      domState.docScrollWidth <= domState.innerWidth,
      `Horizontal overflow: docScrollWidth=${domState.docScrollWidth} > innerWidth=${domState.innerWidth}`
    );
    for (const [label, ctrl] of [
      ['#name', domState.name],
      ['#mail', domState.mail],
      ['#msg', domState.msg],
      ['button[type="submit"]', domState.submitButton],
    ]) {
      assert.ok(ctrl && ctrl.width > 0 && ctrl.height > 0, `Expected ${label} to have non-zero size`);
      assert.ok(
        ctrl.left >= 0 && ctrl.right <= domState.innerWidth,
        `Expected ${label} within viewport: left=${ctrl.left}, right=${ctrl.right}, innerWidth=${domState.innerWidth}`
      );
      assert.notEqual(ctrl.display, 'none', `Expected ${label} to be displayed`);
    }
    assert.ok(domState.name.bottom <= domState.mail.top, 'Expected #name above #mail');
    assert.ok(domState.mail.bottom <= domState.msg.top, 'Expected #mail above #msg');
    assert.ok(domState.msg.bottom <= domState.submitButton.top, 'Expected #msg above submit button');

    // Verify email constraint validation + valid form fill & local POST submission
    await page.fill('#name', 'Ada Lovelace');
    await page.fill('#mail', 'not-an-email');
    const invalidMail = await page.$eval('#mail', (el) => el.checkValidity());
    assert.equal(invalidMail, false, 'Expected invalid email to fail HTML5 validation');

    await page.fill('#mail', 'ada@example.com');
    await page.fill('#msg', 'Hello from R18-T005');
    const validForm = await page.$eval('form', (el) => el.checkValidity());
    assert.equal(validForm, true, 'Expected valid inputs to pass HTML5 validation');

    if (screenshotPath) {
      await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
      await page.screenshot({ path: screenshotPath, fullPage: true });
    }

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load' }),
      page.click('button[type="submit"]'),
    ]);

    const submittedBody = await page.$eval('#fixture-result', (el) => el.textContent);
    assert.equal(
      submittedBody,
      'user_name=Ada+Lovelace&user_mail=ada%40example.com&user_message=Hello+from+R18-T005',
      'Expected deterministic POST payload at local fixture'
    );

    return { domState, submittedBody };
  } finally {
    await context.close().catch(() => {});
  }
}

async function run() {
  const { server, baseUrl } = await startStaticServer(REPO_ROOT);
  const pageUrl = `${baseUrl}${TARGET_PATH}`;
  const allPageErrors = [];
  let browser;

  try {
    await waitForServerReady(pageUrl);
    browser = await launchBrowser();

    const screenshotPath = process.env.R18_SCREENSHOT_PATH || '';
    const ctx1 = await runInFreshContext(browser, baseUrl, pageUrl, screenshotPath, allPageErrors, 'context1');
    const ctx2 = await runInFreshContext(browser, baseUrl, pageUrl, '', allPageErrors, 'context2');

    assert.deepEqual(ctx1, ctx2, 'Two fresh browser contexts must produce identical DOM state and submission output');
    assert.deepEqual(allPageErrors, [], `Unexpected page errors across run: ${allPageErrors.join('; ')}`);

    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          url: TARGET_PATH,
          pageErrors: allPageErrors,
          context1: ctx1,
          context2: ctx2,
        },
        null,
        2
      )
    );
  } finally {
    assert.deepEqual(allPageErrors, [], `Unexpected page errors across run: ${allPageErrors.join('; ')}`);
    await browser?.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err.message || err);
  process.exitCode = 1;
});
