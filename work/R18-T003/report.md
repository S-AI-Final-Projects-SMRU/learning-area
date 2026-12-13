# R18-T003: Missing Asset Fallback & Recovery Verification

## Target
- **Page:** `javascript/apis/document-manipulation/dom-example.html`
- **Source anchors:** `img`, `a`
- **Test script:** `tests/course/r18-t003.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t003.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- Fresh Playwright browser contexts (`1280x800`):
  1. Healthy load (`dinosaur.png` returns `200 OK`).
  2. Failed asset fixture (`**/dinosaur.png*` intercepted via `page.route` to return `404 Not Found`).
  3. Restored fixture (route unblocked to `200 OK` and `.asset-retry` clicked).

## Baseline vs Changed Behavior

| Check | Baseline (Before Fix) | Changed (After Fix) |
| :--- | :--- | :--- |
| Healthy load (`dinosaur.png` 200) | `img` loads (`naturalWidth: 240`), `a` intact. | `img` loads (`naturalWidth: 240`), `.asset-fallback` hidden, `a` intact. |
| Missing asset (`dinosaur.png` 404) | Broken image icon only; no readable `.asset-fallback` status or retry control. | `img` hidden; `.asset-fallback` (`role="status"`) visible with `"Image unavailable (dinosaur.png): ..."` and `.asset-retry` button; `a` remains visible. |
| Recovery after fixture restored | No built-in retry/recovery UI. | Clicking `.asset-retry` reloads `dinosaur.png` (`naturalWidth: 240`), shows `img`, hides `.asset-fallback`. |
| Uncaught `pageerror` | None. | None (`[]`). |
| Test exit code | `1` (timed out waiting for `.asset-fallback:not([hidden])`). | `0` (all assertions passed across healthy, missing-asset, and recovered states). |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t003.mjs`
- Baseline output: [baseline-test-output.txt](baseline-test-output.txt)
- Passing output: [after-test-output.json](after-test-output.json)
- Screenshots: [fallback-state.png](fallback-state.png), [recovered-state.png](recovered-state.png)
