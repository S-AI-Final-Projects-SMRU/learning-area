# R18-T004: Repeated Interaction, Idempotency & Cleanup Verification

## Target
- **Page:** `html/forms/image-type-xy-coords/index.html`
- **Source anchor:** `#image` (`<input id="image" type="image" src="colors.png" alt="image of four colored squares">`)
- **Test script:** `tests/course/r18-t004.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t004.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- Fresh Playwright browser context (`1280x800`):
  1. Two consecutive real clicks on `#image` at `(10, 10)` and `(25, 25)`.
  2. Isolated test-only harness initializing a style/badge toggle twice, toggling twice, and running `cleanup()`.

## Baseline & Regression Behavior
`html/forms/image-type-xy-coords/index.html` is a static HTML form example and is already correct for its teaching purpose; no source defect was manufactured.

| Check | Expected | Actual |
| :--- | :--- | :--- |
| Repeated `#image` submit (click 1 & 2) | Single `x` & `y` query param per submit; 1 `<form>`, 1 `#image`. | Click 1: `?x=10&y=10` (`forms: 1, images: 1`); Click 2: `?x=25&y=25` (`forms: 1, images: 1`). |
| Double init in isolated harness | No duplicate DOM nodes or listeners (`badges: 1`, `handlerCount` increments by 1 per click). | `badgesAfterDoubleInit: 1`; click 1 -> `handlerCount: 1` (`active`); click 2 -> `handlerCount: 2` (`inactive`). |
| Cleanup in isolated harness | 0 active timers, 0 test DOM nodes, listener removed. | `activeTimersCount: 0`, `badgesRemaining: 0`, post-cleanup click left `handlerCountAfterClick: 2`. |
| Uncaught `pageerror` | None (`[]`). | None (`[]`). |
| Test exit code | `0`. | `0`. |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t004.mjs`
- Output: [baseline-and-regression-output.json](baseline-and-regression-output.json)
- Screenshot: [page-state.png](page-state.png)
