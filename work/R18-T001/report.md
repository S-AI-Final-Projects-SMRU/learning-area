# R18-T001: Keyboard Traversal, Visible Focus & Activation Verification

## Target
- **Page:** `accessibility/assessment-start/assessment-files/index.html`
- **Linked assets:** `accessibility/assessment-start/assessment-files/style.css`, `accessibility/assessment-start/assessment-files/main.js`
- **Source anchors:** `#name`, `#comment`
- **Test script:** `tests/course/r18-t001.mjs`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t001.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- Fresh Playwright browser context (`1280x800`), keyboard-only interaction (`Tab`, `Enter`, `Space`, typing into `#name` and `#comment`).

## Baseline vs Changed Behavior

| Check | Baseline (Before Fix) | Changed (After Fix) |
| :--- | :--- | :--- |
| `.show-hide` control | `<div class="show-hide">` — not focusable via `Tab`, cannot be activated via `Enter`/`Space`; `.comment-wrapper` (`#name`, `#comment`, `Submit comment`) is unreachable by keyboard. | `<button type="button" class="show-hide" aria-expanded="false">` — reachable via `Tab`, toggles `.comment-wrapper` with `Enter` and `Space`, updates `aria-expanded`. |
| `#name` & `#comment` labels | Plain text (`Your name:`, `Your comment:`); `input.labels.length === 0`. | `<label for="name">` and `<label for="comment">`; `input.labels.length === 1`. |
| Visible focus | No explicit `:focus-visible` rule; `.show-hide` had no focus ring. | `:focus-visible` (and `audio:focus-within`) `3px solid #ffbf47` outline with `2px` offset. |
| Positive `tabindex` | `0` elements with `tabindex > 0`. | `0` elements with `tabindex > 0`. |
| Test exit code | `1` (failed on `form_labels_associated`: `Expected #name to have 1 associated <label>, 0 !== 1`). | `0` (all 8 assertions passed, 0 page errors). |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t001.mjs`
- Baseline output: [baseline-test-output.txt](baseline-test-output.txt)
- Passing output: [after-test-output.json](after-test-output.json)
- Screenshot (comments expanded, `#name` focused): [after-comments-open.png](after-comments-open.png)
