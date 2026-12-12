# R18-T008: Safe Text Rendering & Web Font Companion Verification

## Target
- **Main page (preserved unchanged):** `css/web-fonts/google-font.html` (with `css/web-fonts/google-font.css`)
- **Isolated companion page:** `css/web-fonts/google-font-text-preview.html`
- **Test script:** `tests/course/r18-t008.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs & Stubs
- Local HTTP server started by `tests/course/r18-t008.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- External `https://fonts.googleapis.com/**` CSS request stubbed via `page.route` to avoid external network dependency.
- Test payload inserted into `#preview-input` on `google-font-text-preview.html`:
  `<img src=x onerror="window.__xss=true"><script>window.__xss=true</script>Hello & "world"`

## Baseline & Regression Behavior
`css/web-fonts/google-font.html` is a static web-font example with no text input, so its markup was left untouched and an isolated companion (`css/web-fonts/google-font-text-preview.html`) using `textContent` was added.

| Check | Expected | Actual |
| :--- | :--- | :--- |
| Main page (`google-font.html`) | `h1` uses `Lobster`, `p` uses `Raleway`, `body` max-width `800px`, 2 `h2`s, 5 `p`s. | `h1Font: "Lobster, cursive"`, `pFont: "Raleway, sans-serif"`, `bodyWidth: 800`, `h2Count: 2`, `pCount: 5`. |
| Companion text output | Exact payload appears as literal `textContent`. | `textContent` matches payload verbatim. |
| DOM injection & handler execution | `childElementCount === 0` and `window.__xss === false`. | `childElementCount: 0`, `xssExecuted: false`. |
| Uncaught `pageerror` | None (`[]`). | None (`[]`). |
| Test exit code | `0`. | `0`. |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t008.mjs`
- Output: [baseline-and-regression-output.json](baseline-and-regression-output.json)
- Screenshot: [companion-text-preview.png](companion-text-preview.png)
