# R18-T002: Responsive Layout, Overflow & `#reset` Control Verification

## Target
- **Page:** `javascript/oojs/tasks/json/json1.html`
- **Linked assets:** `javascript/oojs/tasks/styles.css`, `javascript/oojs/tasks/playable.js`
- **Source anchor:** `#reset` (`<input id="reset" type="button" value="Reset" />`)
- **Test script:** `tests/course/r18-t002.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t002.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- External `fetch('https://mdn.github.io/learning-area/javascript/oojs/tasks/json/sample.json')` stubbed via Playwright `page.route` to serve local `javascript/oojs/tasks/json/sample.json` for deterministic offline regression.
- Fresh Playwright browser contexts at `360x800` and `1280x800`.

## Baseline vs Changed Behavior

| Check | Baseline (Before Fix) | Changed (After Fix) |
| :--- | :--- | :--- |
| Viewport meta | Missing `<meta name="viewport">` in `json1.html` (mobile browsers default to ~980px layout viewport). | Added `<meta name="viewport" content="width=device-width, initial-scale=1" />`. |
| Runtime `pageerror` | `playable.js` declared `var section` in global scope, colliding with `const section` in `<script class="editable">` (`Identifier 'section' has already been declared`). | Wrapped `playable.js` in an IIFE `(function() { ... })();`; zero `pageerror`s on load, edit, and `#reset`. |
| Horizontal overflow (`360x800` & `1280x800`) | Baseline failed before layout metrics due to missing viewport meta. | `docScrollWidth === innerWidth` and `bodyScrollWidth === innerWidth` at both `360x800` (`360 === 360`) and `1280x800` (`1280 === 1280`). |
| Control clipping & content order | — | `.preview` -> `textarea.playable-js` -> `#reset` in non-overlapping vertical order; all bounding boxes within viewport width (`0..324` at `360px`, `0..700` at `1280px`). |
| `#reset` activation | — | Editing `textarea.playable-js` updates `.preview`; clicking `#reset` restores starter code and re-renders `.preview`. |
| Test exit code | `1` (failed on `hasViewportMeta`). | `0` (all assertions passed at both `360x800` and `1280x800`). |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t002.mjs`
- Baseline output: [baseline-test-output.txt](baseline-test-output.txt)
- Passing output: [after-test-output.json](after-test-output.json)
- Screenshots: [viewport-360x800.png](viewport-360x800.png), [viewport-1280x800.png](viewport-1280x800.png)
