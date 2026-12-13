import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const TARGET_PATH = '/accessibility/assessment-start/assessment-files/index.html';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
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

async function getActiveElementInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) {
      return null;
    }
    const style = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      id: el.id || null,
      type: el.getAttribute('type') || null,
      className: el.className || null,
      text: (el.textContent || el.getAttribute('value') || '').trim().slice(0, 60),
      matchesFocusVisible:
        el.matches(':focus-visible') ||
        (el.tagName.toLowerCase() === 'audio' && el.matches(':focus-within')),
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth) || 0,
      outlineColor: style.outlineColor,
      boxShadow: style.boxShadow,
      visibleInLayout: rect.width > 0 && rect.height > 0,
    };
  });
}

function assertVisibleFocus(info, label) {
  assert.ok(info, `Expected an active element for ${label}`);
  assert.ok(info.visibleInLayout, `Expected ${label} to have non-zero bounding box`);
  assert.ok(info.matchesFocusVisible, `Expected ${label} to match :focus-visible`);
  const hasOutline = info.outlineStyle !== 'none' && info.outlineWidth > 0;
  const hasBoxShadow = info.boxShadow && info.boxShadow !== 'none';
  assert.ok(
    hasOutline || hasBoxShadow,
    `Expected visible focus indicator on ${label}, got outline=${info.outlineStyle} ${info.outlineWidth}px, boxShadow=${info.boxShadow}`
  );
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
    checks: [],
    tabOrder: [],
  };

  try {
    await waitForServerReady(pageUrl);
    browser = await launchBrowser();
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });

    // 1. No positive tabindex anywhere in the DOM
    const positiveTabIndexCount = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('[tabindex]')).filter(
        (el) => parseInt(el.getAttribute('tabindex') || '0', 10) > 0
      ).length;
    });
    assert.equal(positiveTabIndexCount, 0, 'Page must not introduce any positive tabindex');
    results.checks.push({ name: 'no_positive_tabindex', passed: true });

    // 2. Verify programmatic labels exist for #name and #comment
    const labelCheck = await page.evaluate(() => {
      const nameInput = document.querySelector('#name');
      const commentInput = document.querySelector('#comment');
      return {
        nameLabels: nameInput?.labels ? nameInput.labels.length : 0,
        commentLabels: commentInput?.labels ? commentInput.labels.length : 0,
      };
    });
    assert.equal(labelCheck.nameLabels, 1, 'Expected #name to have 1 associated <label>');
    assert.equal(labelCheck.commentLabels, 1, 'Expected #comment to have 1 associated <label>');
    results.checks.push({ name: 'form_labels_associated', passed: true });

    // 3. Tab traversal from top of page to .show-hide
    let reachedShowHide = null;
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      const info = await getActiveElementInfo(page);
      if (!info) break;
      results.tabOrder.push(`${info.tag}${info.id ? `#${info.id}` : ''}${info.className ? `.${info.className}` : ''}`);
      assertVisibleFocus(info, `tab step ${i + 1} (${info.tag})`);
      if (info.className && info.className.split(/\s+/).includes('show-hide')) {
        reachedShowHide = info;
        break;
      }
    }
    assert.ok(reachedShowHide, 'Keyboard Tab traversal must reach .show-hide toggle control');
    assert.equal(reachedShowHide.tag, 'button', '.show-hide must be a native <button> element');
    results.checks.push({ name: 'tab_reaches_show_hide_button', passed: true });

    // 4. Verify .comment-wrapper is initially hidden, then activate .show-hide with Enter
    const initialDisplay = await page.$eval('.comment-wrapper', (el) => getComputedStyle(el).display);
    assert.equal(initialDisplay, 'none', '.comment-wrapper should be hidden initially');

    await page.keyboard.press('Enter');
    const expandedDisplay = await page.$eval('.comment-wrapper', (el) => getComputedStyle(el).display);
    assert.equal(expandedDisplay, 'block', '.comment-wrapper must open when .show-hide is activated with Enter');
    const toggleText = await page.$eval('.show-hide', (el) => el.textContent.trim());
    assert.equal(toggleText, 'Hide comments', '.show-hide text must update to "Hide comments"');
    results.checks.push({ name: 'keyboard_activate_show_comments', passed: true });

    // 5. Tab to #name, #comment, and Submit comment; submit via Enter
    await page.keyboard.press('Tab');
    const nameFocus = await getActiveElementInfo(page);
    assert.equal(nameFocus?.id, 'name', 'Tab after .show-hide must focus #name');
    assertVisibleFocus(nameFocus, '#name');
    await page.keyboard.type('Ada Lovelace');

    await page.keyboard.press('Tab');
    const commentFocus = await getActiveElementInfo(page);
    assert.equal(commentFocus?.id, 'comment', 'Tab after #name must focus #comment');
    assertVisibleFocus(commentFocus, '#comment');
    await page.keyboard.type('Keyboard navigation works!');

    await page.keyboard.press('Tab');
    const submitFocus = await getActiveElementInfo(page);
    assert.equal(submitFocus?.tag, 'input', 'Tab after #comment must focus submit input');
    assert.equal(submitFocus?.type, 'submit', 'Focused element must be input[type="submit"]');
    assertVisibleFocus(submitFocus, 'Submit comment button');

    await page.keyboard.press('Enter');
    const comments = await page.$$eval('.comment-container li', (items) =>
      items.map((li) => Array.from(li.querySelectorAll('p')).map((p) => p.textContent.trim()))
    );
    assert.equal(comments.length, 2, 'Submitting comment via Enter must append a new comment');
    assert.deepEqual(comments[1], ['Ada Lovelace', 'Keyboard navigation works!']);
    const clearedValues = await page.evaluate(() => ({
      name: document.querySelector('#name').value,
      comment: document.querySelector('#comment').value,
    }));
    assert.deepEqual(clearedValues, { name: '', comment: '' }, 'Form inputs must clear after submission');
    results.checks.push({ name: 'keyboard_comment_submission', passed: true });

    // 6. Tab forward to reach .secondary Related links
    let relatedCount = 0;
    for (let i = 0; i < 10; i += 1) {
      await page.keyboard.press('Tab');
      const info = await getActiveElementInfo(page);
      if (!info) break;
      const inSecondary = await page.evaluate(() => !!document.activeElement?.closest('.secondary'));
      if (inSecondary) {
        assertVisibleFocus(info, `related link ${relatedCount + 1}`);
        relatedCount += 1;
      }
    }
    assert.equal(relatedCount, 5, 'All 5 Related links in .secondary must be reachable via Tab');
    results.checks.push({ name: 'tab_reaches_related_links', passed: true });

    // 7. Re-focus .show-hide and collapse with Space
    await page.focus('.show-hide');
    await page.keyboard.press('Space');
    const collapsedDisplay = await page.$eval('.comment-wrapper', (el) => getComputedStyle(el).display);
    assert.equal(collapsedDisplay, 'none', 'Space on .show-hide must collapse .comment-wrapper');
    results.checks.push({ name: 'keyboard_collapse_comments_space', passed: true });

    // 8. Reject unexpected page errors
    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);
    results.checks.push({ name: 'no_page_errors', passed: true });

    if (process.env.R18_SCREENSHOT_PATH) {
      await page.focus('.show-hide');
      await page.keyboard.press('Enter');
      await page.focus('#name');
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
