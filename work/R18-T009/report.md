# R18-T009: Reduced-Motion, Static Layout & Focus Verification

## Target
- **Page:** `javascript/asynchronous/sequencing-animations/start/index.html`
- **Linked assets:** `javascript/asynchronous/sequencing-animations/start/main.js`, `javascript/asynchronous/sequencing-animations/start/style.css`
- **Source anchors:** `#alice-container`, `#alice1`, `#alice2`, `#alice3`
- **Test script:** `tests/course/r18-t009.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t009.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- Fresh Playwright browser contexts across 4 matrix combinations:
  - `360x800` (`no-preference`, `reduce`)
  - `1280x800` (`no-preference`, `reduce`)

## Baseline & Regression Behavior
`javascript/asynchronous/sequencing-animations/start/index.html` is the starter template for the MDN Sequencing Animations lesson: `main.js` defines `aliceTumbling`, `aliceTiming`, and element references without calling `.animate()`, so **no motion is present** (`document.getAnimations().length === 0`). The existing static CSS Grid layout is already correct for its teaching purpose, so no source defect was manufactured.

| Check | Expected | Actual |
| :--- | :--- | :--- |
| Motion presence | `document.getAnimations().length === 0` (nonanimated starter). | `0` active animations in all 4 scenarios. |
| `prefers-reduced-motion` | `matchMedia('(prefers-reduced-motion: reduce)').matches` matches emulated setting; layout & images remain usable. | Matches `false` for `no-preference`, `true` for `reduce`. |
| `#alice-container`, `#alice1`, `#alice2`, `#alice3` | CSS Grid layout with diagonal order (`a1 < a2 < a3`), SVG loaded (`naturalWidth: 150`), `role="img"`, non-empty `alt`. | All 3 images loaded (`150px` naturalWidth), diagonal grid order verified at both `360x800` and `1280x800`. |
| Positive `tabindex` & focus visibility | `0` positive `tabindex`; `:focus-visible` outline visible on keyboard `Tab` at both widths. | `positiveTabIndex: 0`; isolated focus probe showed `:focus-visible: true` with non-zero outline at both `360x800` and `1280x800`. |
| Uncaught `pageerror` | None (`[]`). | None (`[]`). |
| Test exit code | `0`. | `0`. |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t009.mjs`
- Output: [baseline-and-regression-output.json](baseline-and-regression-output.json)
- Screenshots: [reduced-motion-360x800.png](reduced-motion-360x800.png), [reduced-motion-1280x800.png](reduced-motion-1280x800.png)
