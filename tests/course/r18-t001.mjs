import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Resolve from this file, so running from another directory also works.
const here = dirname(fileURLToPath(import.meta.url));
const example = resolve(here, '../../accessibility/assessment-start/assessment-files');
const { version } = JSON.parse(await readFile(resolve(here, 'node_modules/playwright/package.json'), 'utf8'));
const inputs = { name: 'Yuvraj', comment: 'R18-T001 keyboard regression <b>plain text</b>' };
const pageErrors = [];
let browserServer;
let browser;
let context;
let failed = false;

// Serve only the assigned example, on a free loopback port.
const server = createServer(async (req, res) => {
  try {
    const path = resolve(example, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!path.startsWith(example + sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(path);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});

try {
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
  const port = server.address().port;
  const origin = `http://127.0.0.1:${port}`;
  const url = `${origin}/index.html`;
  console.log(`RESOURCE server ${port}`);
  assert.equal((await fetch(url, { signal: AbortSignal.timeout(5000) })).status, 200, 'Server is ready');

  // launchServer exposes the owned browser PID for independent cleanup validation.
  // No executable override: use the Chromium installed by this Playwright version.
  browserServer = await chromium.launchServer({ headless: true, timeout: 30000 });
  console.log(`RESOURCE browser ${browserServer.process().pid}`);
  browser = await chromium.connect(browserServer.wsEndpoint());
  console.log(`VERSIONS ${JSON.stringify({ node: process.version, playwright: version, chromium: browser.version() })}`);
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(10000);
  page.on('pageerror', error => pageErrors.push(error.message));
  // Google Fonts is decorative; isolate tests from external network availability.
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto(url, { waitUntil: 'load' });

  async function focused(selector) {
    assert.equal(await page.locator(selector).evaluate(el => el === document.activeElement), true, `Keyboard focus: ${selector}`);
    const style = await page.locator(selector).evaluate(el => {
      const css = getComputedStyle(el), rect = el.getBoundingClientRect();
      return { visible: el.matches(':focus-visible'), outline: css.outlineStyle, width: parseFloat(css.outlineWidth), color: css.outlineColor, offset: css.outlineOffset, rect: { width: rect.width, height: rect.height }, inViewport: rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth };
    });
    assert.equal(style.visible, true, `Focus indicator applies: ${selector}`);
    assert.notEqual(style.outline, 'none', `Outline is drawn: ${selector}`);
    assert.ok(style.width > 0 && style.color !== 'rgba(0, 0, 0, 0)', `Nontransparent focus outline: ${selector}`);
    assert.ok(style.rect.width > 0 && style.rect.height > 0 && style.inViewport, `Rendered focus target: ${selector}`);
    if (selector !== 'audio') {
      assert.equal(style.width, 3, `Authored focus width: ${selector}`);
      assert.equal(style.color, 'rgb(0, 0, 0)', `Authored focus color: ${selector}`);
      assert.equal(style.offset, '3px', `Authored focus gap: ${selector}`);
    }
  }
  async function tabTo(selector, key = 'Tab') {
    await page.keyboard.press(key);
    await focused(selector);
  }
  async function expanded(expected) {
    assert.equal(await page.locator('.show-hide').getAttribute('aria-expanded'), String(expected), 'Expanded attribute agrees with expected state');
    assert.equal(await page.locator('.comment-wrapper').isVisible(), expected, 'Rendered comments agree with expanded state');
    assert.equal(await page.locator('.show-hide').textContent(), expected ? 'Hide comments' : 'Show comments');
    const geometry = await page.locator('.comment-wrapper').evaluate(el => ({ display: getComputedStyle(el).display, height: el.getBoundingClientRect().height }));
    if (expected) {
      assert.notEqual(geometry.display, 'none');
      assert.ok(geometry.height > 0, 'Expanded comments occupy layout space');
    } else {
      assert.equal(geometry.display, 'none');
      assert.equal(geometry.height, 0, 'Collapsed comments occupy no layout space');
    }
  }
  async function noPositiveTabindex() {
    assert.deepEqual(await page.locator('[tabindex]').evaluateAll(els => els.filter(el => Number(el.getAttribute('tabindex')) > 0).map(el => el.outerHTML)), [], 'No positive tabindex');
  }

  // Observe real click events without replacing their default link behavior.
  await page.evaluate(() => {
    window.keyboardLinks = [];
    document.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link) window.keyboardLinks.push({ text: link.textContent, detail: event.detail });
    });
  });
  for (let i = 1; i <= 4; i++) {
    const selector = `.nav li:nth-child(${i}) a`;
    await tabTo(selector);
    const count = await page.evaluate(() => window.keyboardLinks.length);
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.keyboardLinks.length), count + 1);
    assert.equal(await page.evaluate(() => window.keyboardLinks.at(-1).detail), 0, 'Link activated by keyboard');
    assert.equal(new URL(page.url()).pathname, '/index.html', 'Placeholder link remains in the demo');
  }
  await tabTo('.search input[type="search"]');
  await page.keyboard.type('bear facts');
  await tabTo('.search input[type="submit"]');
  await Promise.all([
    page.waitForURL(value => value.searchParams.get('q') === 'bear facts'),
    page.keyboard.press('Enter'),
  ]);
  assert.equal(new URL(page.url()).searchParams.get('q'), 'bear facts', 'Search Go submits exact query');
  console.log('PASS navigation: four links activated by Enter; search Go submits q=bear facts.');

  // A fresh load resets sequential keyboard focus after search navigation.
  await page.goto(url, { waitUntil: 'load' });
  await noPositiveTabindex();
  for (const selector of ['.nav li:nth-child(1) a', '.nav li:nth-child(2) a', '.nav li:nth-child(3) a', '.nav li:nth-child(4) a', '.search input[type="search"]', '.search input[type="submit"]']) await tabTo(selector);
  await tabTo('audio');
  assert.equal(await page.locator('audio').getAttribute('controls'), '', 'Native audio controls retained');
  await page.waitForFunction(() => document.querySelector('audio').readyState >= 1);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !document.querySelector('audio').paused);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelector('audio').paused);
  let audioStops = 1;
  // The number of native audio subcontrols varies with browser/platform.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const active = await page.evaluate(() => document.activeElement.matches('.show-hide') ? 'toggle' : document.activeElement.tagName);
    if (active === 'toggle') break;
    assert.equal(active, 'AUDIO', 'Audio traversal must reach the comments button before later controls');
    audioStops++;
  }
  await focused('.show-hide');
  await expanded(false);
  console.log(`PASS audio: keyboard play/pause; ${audioStops} native Tab stops before comments. Internal seek/volume/menu activation is outside this check.`);

  assert.equal(await page.locator('.show-hide').evaluate(el => el.tagName), 'BUTTON', 'Native keyboard button');
  assert.equal(await page.locator('.show-hide').getAttribute('type'), 'button');
  for (const [key, expected] of [['Enter', true], ['Enter', false], ['Space', true], ['Space', false], ['Enter', true]]) {
    await page.keyboard.press(key);
    await expanded(expected);
    await focused('.show-hide');
  }
  await tabTo('#name');
  assert.equal(await page.locator('#name').evaluate(el => el.labels[0]?.textContent.trim()), 'Your name:');
  await page.keyboard.type(inputs.name);
  await tabTo('#comment');
  assert.equal(await page.locator('#comment').evaluate(el => el.labels[0]?.textContent.trim()), 'Your comment:');
  await page.keyboard.type(inputs.comment);
  await tabTo('.comment-form input[type="submit"]');
  const before = await page.locator('.comment-container li').allTextContents();
  await page.keyboard.press('Enter');
  const items = page.locator('.comment-container li');
  assert.equal(await items.count(), before.length + 1, 'Exactly one comment added');
  assert.deepEqual((await items.allTextContents()).slice(0, -1), before, 'Existing comments preserved');
  assert.deepEqual(await items.last().locator('p').allTextContents(), [inputs.name, inputs.comment], 'Exact submitted text');
  assert.equal(await items.last().locator('b').count(), 0, 'Comment is text, not injected markup');
  assert.equal(await page.locator('#name').inputValue(), '');
  assert.equal(await page.locator('#comment').inputValue(), '');
  assert.equal(new URL(page.url()).search, '', 'Comment submission did not navigate');
  console.log(`PASS comments: Enter/Space state and layout; logical form order; exactly one comment; cleared fields. INPUTS ${JSON.stringify(inputs)}`);

  await page.evaluate(() => {
    window.relatedActivations = 0;
    document.querySelector('.secondary').addEventListener('click', event => {
      if (event.target.closest('a') && event.detail === 0) window.relatedActivations++;
    });
  });
  for (let i = 1; i <= 5; i++) {
    await tabTo(`.secondary li:nth-child(${i}) a`);
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.relatedActivations), i);
  }
  // Reverse order must work too. Collapse, then confirm hidden inputs are skipped.
  for (let i = 4; i >= 1; i--) await tabTo(`.secondary li:nth-child(${i}) a`, 'Shift+Tab');
  for (const selector of ['.comment-form input[type="submit"]', '#comment', '#name', '.show-hide']) await tabTo(selector, 'Shift+Tab');
  await page.keyboard.press('Space');
  await expanded(false);
  await tabTo('.secondary li:nth-child(1) a');
  await tabTo('.show-hide', 'Shift+Tab');
  await noPositiveTabindex();
  console.log('PASS related links, reverse Tab order, collapsed form skipped, visible computed focus, no positive tabindex.');
} catch (error) {
  failed = true;
  console.error(`FAIL R18-T001: ${error.stack}`);
} finally {
  // Independent attempts ensure one cleanup failure cannot skip other resources.
  for (const [name, close] of [
    ['context', () => context?.close()],
    ['browser connection', () => browser?.close()],
    ['browser process', () => browserServer?.close()],
    ['HTTP server', () => new Promise((done, reject) => {
      if (!server.listening) { done(); return; }
      server.close(error => error ? reject(error) : done());
      server.closeAllConnections();
    })],
  ]) {
    try { await close(); } catch (error) { failed = true; console.error(`FAIL cleanup ${name}: ${error.message}`); }
  }
  if (pageErrors.length) { failed = true; console.error(`FAIL unexpected page errors: ${JSON.stringify(pageErrors)}`); }
  const child = browserServer?.process();
  if (child && child.exitCode === null && child.signalCode === null) { failed = true; console.error('FAIL browser process still running'); }
  if (server.listening) { failed = true; console.error('FAIL HTTP server still listening'); }
  console.log(`CLEANUP ${JSON.stringify({ serverClosed: !server.listening, browserClosed: !child || child.exitCode !== null || child.signalCode !== null, pageErrors })}`);
  process.exitCode = failed ? 1 : 0;
  if (!failed) console.log('PASS R18-T001');
}
