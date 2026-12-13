# R18-T007: Executable Demo Documentation & Walkthrough Verification

## Target
- **Page:** `javascript/introduction-to-js-1/troubleshooting/number-game-errors.html`
- **Source anchor:** `#guessField`
- **Documentation:** `javascript/introduction-to-js-1/troubleshooting/README.md`
- **Test script:** `tests/course/r18-t007.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t007.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- Fresh Playwright browser context (`1280x800`), filling `#guessField` with `"50"` and clicking `.guessSubmit`.

## Baseline & Walkthrough Behavior
`number-game-errors.html` is an intentional MDN troubleshooting exercise ("What went wrong? Troubleshooting JavaScript"). Its intentional bugs were preserved so the teaching purpose remains intact, and its exact behavior is documented in `javascript/introduction-to-js-1/troubleshooting/README.md` and verified by `tests/course/r18-t007.mjs`:

| Check | Expected (Documented) | Actual |
| :--- | :--- | :--- |
| On-load `pageerror` | Exactly 1 intentional `TypeError` (`guessSubmit.addeventListener is not a function`); any other error fails. | `["guessSubmit.addeventListener is not a function"]`. |
| `#guessField` & `.guessSubmit` DOM/layout | `<h1>Number guessing game</h1>`, `labelCount: 1`, enabled, non-overlapping (`#guessField` left of `.guessSubmit`), no overflow. | `guessFieldRect` (`427.63..580.63`), `guessSubmitRect` (`585.08..681.84`), `docScrollWidth: 1280 === innerWidth: 1280`. |
| Interaction (`fill("50")` + click `.guessSubmit`) | `#guessField.value === "50"`; `.guesses`, `.lastResult`, `.lowOrHi` remain empty because listener attachment failed. | `{ guesses: "", lastResult: "", lowOrHi: "" }`. |
| Test exit code | `0`. | `0`. |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t007.mjs`
- Output: [baseline-and-regression-output.json](baseline-and-regression-output.json)
- Screenshot: [walkthrough.png](walkthrough.png)
