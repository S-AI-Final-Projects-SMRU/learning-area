# R18-T010: Mutation Sensitivity & Layout Verification (`heroes.html`)

## Target
- **Page:** `javascript/oojs/json/heroes.html`
- **Linked style:** `javascript/oojs/json/style.css`
- **Source anchor:** Main rendered content region (`<header>`, `<section>`, `body` layout)
- **Test script:** `tests/course/r18-t010.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs & Stubs
- Local HTTP server started by `tests/course/r18-t010.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- External `https://fonts.googleapis.com/**` CSS request stubbed via `page.route`.
- Fresh Playwright browser contexts (`1280x800`):
  1. **Correct page:** Unmodified `heroes.html` + `style.css`.
  2. **Temporary mutated fixture:** `page.route('**/javascript/oojs/json/style.css', ...)` replacing `width: 800px;` with `width: 2000px;` in memory only (no repository file mutated).

## Baseline & Mutation Comparison

| Check | Correct State (`heroes.html` + `style.css`) | Mutated Fixture (`width: 2000px`) |
| :--- | :--- | :--- |
| `<header>` & `<section>` | Present (`hasHeader: true`, `hasSection: true`), `title: "Our superheroes"`. | Present. |
| `body` computed width & centering | `800px` wide, `marginLeft: 240`, `marginRight: 240`. | `2000px` wide (causes `docScrollWidth: 2000 > innerWidth: 1280`). |
| Assertion result | **PASS** (`0` page errors). | **REJECTED** (`Expected body width 800px from style.css, got 2000px`). |
| Test exit code | `0` (passes when correct passes AND mutation fails for the intended reason). | Verified via `assert.rejects`. |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t010.mjs`
- Output: [baseline-and-regression-output.json](baseline-and-regression-output.json)
- Screenshots: [correct-state.png](correct-state.png), [mutated-fixture-state.png](mutated-fixture-state.png)
