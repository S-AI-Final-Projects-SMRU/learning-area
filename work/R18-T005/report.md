# R18-T005: Deterministic Local Fixtures & Two-Context Equivalence Verification

## Target
- **Page:** `html/forms/your-first-HTML-form/first-form.html`
- **Source anchors:** `#name`, `#mail`, `#msg`
- **Test script:** `tests/course/r18-t005.mjs`
- **Documentation:** `html/forms/your-first-HTML-form/README.md`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2` (pinned in `package.json` `devDependencies` and locked in `package-lock.json`)
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs & Local Fixtures
- Local HTTP server started by `tests/course/r18-t005.mjs` on `127.0.0.1` (ephemeral port), serving repository root and handling `POST /my-handling-form-page` with a deterministic local HTML fixture response.
- Two fresh Playwright browser contexts (`context1`, `context2`) with locked `viewport: 1280x800`, `deviceScaleFactor: 1`, `locale: 'en-US'`, `timezoneId: 'UTC'`, and all non-localhost network requests aborted via `page.route`.
- Form inputs: `#name = "Ada Lovelace"`, `#mail = "ada@example.com"` (after verifying `"not-an-email"` fails `checkValidity()`), `#msg = "Hello from R18-T005"`.
- No permission or hardware feature applies to this form, so no stubbing is needed.

## Baseline, Deliberate Failure & Regression Behavior
`html/forms/your-first-HTML-form/first-form.html` is a static HTML form example and is already correct for its teaching purpose; no source defect was manufactured.

| Check | Expected | Actual |
| :--- | :--- | :--- |
| Labels & types (`#name`, `#mail`, `#msg`) | Each has `labelCount: 1`; `#mail` has `type="email"`. | `#name` (`153x21`), `#mail` (`153x21`, `type="email"`), `#msg` (`182x36`), all `labelCount: 1`. |
| Computed layout & stacking order | Non-zero sizes, within `1280px` viewport, no overflow, `#name` above `#mail` above `#msg` above submit button. | `docScrollWidth: 1280 <= innerWidth: 1280`; `#name` (`top: 16, bottom: 37`), `#mail` (`top: 53, bottom: 74`), `#msg` (`top: 90, bottom: 126`), `button[type="submit"]` (`134.56x21`, `top: 146, bottom: 167`). |
| HTML5 validation | Invalid email fails `checkValidity()`; valid form passes. | `"not-an-email"` -> `false`; `"ada@example.com"` -> `true`. |
| Local `POST /my-handling-form-page` | Deterministic encoded payload echoed by local fixture. | `user_name=Ada+Lovelace&user_mail=ada%40example.com&user_message=Hello+from+R18-T005`. |
| Two-context equivalence | `deepEqual(context1, context2)` passes. | `context1` and `context2` identical across all DOM, font, computed layout, and submission fields. |
| Uncaught `pageerror` (whole run) | `allPageErrors` empty across both contexts and `finally`. | `pageErrors: []`. |
| Deliberate failure check | Changing expected button text to `'Wrong expected button text'` fails non-zero. | `EXIT_CODE=1` (`'Send your message'` !== `'Wrong expected button text'`). |
| Passing test exit code | `0`. | `0`. |

## Verification Command & Artifacts
- Install & run: `npm ci && npx playwright install chromium && node tests/course/r18-t005.mjs`
- Passing output: [baseline-and-regression-output.json](baseline-and-regression-output.json)
- Deliberate failure output: [deliberate-failure-output.txt](deliberate-failure-output.txt)
- Screenshot: [form-filled.png](form-filled.png)
