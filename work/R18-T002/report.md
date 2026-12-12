# R18-T002: Responsive Layout, Overflow & `#reset` Control Verification

## Target
- **Page:** `javascript/oojs/tasks/json/json1.html`
- **Linked assets:** `javascript/oojs/tasks/styles.css`, `javascript/oojs/tasks/playable.js`
- **Source anchor:** `#reset` (`<input id="reset" type="button" value="Reset" />`)
- **Test script:** `tests/course/r18-t002.mjs`
- **Documentation:** `javascript/oojs/tasks/json/README.md`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2` (declared in `package.json` `devDependencies`, locked in `package-lock.json`)
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t002.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- External `fetch('https://mdn.github.io/learning-area/javascript/oojs/tasks/json/sample.json')` stubbed via Playwright `page.route` to serve local `javascript/oojs/tasks/json/sample.json` for deterministic offline regression.
- Fresh Playwright browser contexts at `360x800` and `1280x800`.

## Baseline vs Changed Behavior

| Check | Baseline (Before Fix) | Changed (After Fix) |
| :--- | :--- | :--- |
| Viewport meta | Missing `<meta name="viewport">` (`hasViewportMeta: false` at `360x800` and `1280x800`). | Added `<meta name="viewport" content="width=device-width, initial-scale=1" />` (`hasViewportMeta: true`). |
| Runtime `pageerror` | `["Failed to set the 'textContent' property on 'HTMLScriptElement': Identifier 'section' has already been declared"]` at both viewports (`playable.js` `var section` collided with `const section` in `<script class="editable">`). | Wrapped `playable.js` in an IIFE `(function() { ... })();`; `pageErrors: []` at both viewports. |
| Horizontal overflow (`360x800`) | `docScrollWidth: 360 === innerWidth: 360`, `bodyScrollWidth: 360`. | `docScrollWidth: 360 === innerWidth: 360`, `bodyScrollWidth: 360`. |
| Horizontal overflow (`1280x800`) | `docScrollWidth: 1280 === innerWidth: 1280`, `bodyScrollWidth: 1280`. | `docScrollWidth: 1280 === innerWidth: 1280`, `bodyScrollWidth: 1280`. |
| Control clipping & content order | `.preview` (`0..324` @360, `0..700` @1280) -> `textarea.playable-js` -> `#reset` (`263.17..314` @360, `639.17..690` @1280). | Same non-overlapping vertical order and viewport-contained bounding boxes at both widths. |
| `#reset` activation | `modifiedPreview: "Modified preview"`, `resetRestoredCode: true` (with `pageerror` above). | `modifiedPreview: "Modified preview"`, `resetRestoredCode: true` (`0` page errors). |
| Test exit code | `1` (failed on `hasViewportMeta` and `pageErrors`). | `0` (all assertions passed at both `360x800` and `1280x800`). |

## Verification Command & Artifacts
- Install & run: `npm install && npx playwright install chromium && node tests/course/r18-t002.mjs`
- Baseline output (no absolute local paths): [baseline-test-output.txt](baseline-test-output.txt)
- Passing output: [after-test-output.json](after-test-output.json)
- Screenshots: [viewport-360x800.png](viewport-360x800.png), [viewport-1280x800.png](viewport-1280x800.png)
