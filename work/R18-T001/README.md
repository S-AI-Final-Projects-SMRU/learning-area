# R18-T001 evidence index

Current status: automated checks PASS; all 12 human categories supplied by the student are reported PASS in Chrome. Human results are not Codex-executed tests. Versions/OS/test date and specific native-control/keys/focus details were not supplied and have been requested. See [manual record](MANUAL-CHECKLIST.md) and [final stage report](STAGE6.md). No full WCAG conformance is claimed. Submission awaits explicit approval.

## Retained evidence

| Artifact | Purpose |
| --- | --- |
| [before-css.json](before-css.json) | Actual original college main, HTML-only fix and HTML+JS-before-CSS observations: Tab, activation, ARIA, inputs, computed focus, geometry, errors and tool versions |
| [after-css.json](after-css.json) | Actual historical changed HTML+JS+CSS assertions and computed focus/layout observations |
| [Original keyboard screenshot](before-css-original-main-keyboard-focus.png) | Tab skipped the original DIV toggle and reached a Related link |
| [Fixed button focus](after-css-html-js-css-keyboard-focus.png) | Actual historical visible keyboard outline on the native button |
| [Fixed comment focus](after-css-html-js-css-comment-focus.png) | Actual historical full comments panel with focused comment input |
| [Latest regression log](final-regression.log) | Newly executed required regression, actual output and versions; exit 0 |
| [Validation output](validation-results.log) | Verbatim historical success/negative output consolidated with actual statuses; includes independent validation summary |
| [Validation JSON](stage5-validation.json) | Seven historical cases, expected/actual exits, no forced signals, independent TCP/PID cleanup checks and unchanged working source hashes |
| [Validation helper](validate-regression.mjs) | Reproduction of success/failure/cleanup checks in isolated copies |
| [Student manual record](MANUAL-CHECKLIST.md) | Supplied PASS categories, attribution, unspecified details and exact instructions |
| [Final report](STAGE6.md) | Scope, latest output, curated inventory, exclusions, commands and accurate PR draft |

## Original and changed behavior

Original college main is commit 21973263ba859ff3477919087b488157f9d618a6 from S-AI-Final-Projects-SMRU/learning-area. A separate temporary clone was used before source changes. HTML-only state was exported from the existing branch commit 3e1f89f; it is not the original baseline. The before-css raw JSON distinguishes all three states. Working changes were preserved.

| Check | Original main actual | HTML-only actual | HTML+JS / changed CSS actual |
| --- | --- | --- | --- |
| Tab reaches comments toggle | No; DIV skipped | Yes, button | Yes |
| Enter/Space toggle comments | No keyboard access | Opens/closes | Opens/closes |
| aria-expanded | Absent | Incorrectly stays false | true when open, false when closed |
| Keyboard form submission | Works after diagnostic mouse opening | Works | Works |
| Authored form focus | Browser default 1px blue | Same default | After CSS: 3px black outline, 3px gap |
| Unexpected page errors / positive tabindex | None / 0 | None / 0 | None / 0 |

A baseline diagnostic used a mouse only to reveal the original inaccessible form; this is not a keyboard-only baseline pass. Baseline submission strings: Yuvraj / R18-T001 keyboard evidence. Latest regression strings: Yuvraj / R18-T001 keyboard regression <b>plain text</b>. Automated expected/actual: one exact comment appended, existing comments unchanged, literal text preserved, fields cleared. Student exact manual input strings were not supplied; do not substitute suggested checklist strings as actual results.

## Versions and limits

Historical baseline/CSS evidence: Node v26.9.0, Playwright 1.58.2 and explicitly selected Chromium 159.0.8154.6. Matching portable regression/failure-validation evidence: Node v26.9.0, Playwright 1.58.2, Chromium 145.0.7632.6. Headless macOS arm64, 1280x900; these are automation-environment facts, not the student's reported human OS/version. Historical and latest results are labelled separately. No screenshots are substituted for assertions.

Google Fonts requests were replaced with empty CSS consistently for automated isolation. Native audio play/pause and traversal are tested; individual seek/volume/menu activation and shadow-DOM focus are not asserted. Student reports aggregate audio-subcontrol PASS; exact controls/keys/focus remain unspecified. Links are native placeholder anchors; search is a native GET form without a backend. No microphone/permission/hardware stubbing is required for the regression.

## Reproduce

From the repository root:

```sh
npm ci --prefix tests/course
npm exec --prefix tests/course -- playwright install chromium
node tests/course/r18-t001.mjs
```

See [course instructions](../../tests/course/README.md) and the [example README](../../accessibility/assessment-start/assessment-files/README.md). The Node 26 browser installer stalled here; the documented Node 22 fallback succeeded. The test itself uses the normal node command and matching Playwright browser, without fixed home/temp/Mac paths.

For independent failure-path reproduction, use a separate disposable checkout of the final submitted commit with full history (the helper reads original commit 21973263ba859ff3477919087b488157f9d618a6). Install dependencies/browser there and run:

```sh
node work/R18-T001/validate-regression.mjs
```

The helper creates and cleans isolated negative copies, checks exit codes plus closed server port/absent browser PID, and verifies source hashes. It writes stage5-*.log and stage5-validation.json in that disposable checkout, so do not rerun it over preserved submitted history. The seven recorded cases include two successes and five expected exit-1 failures: controlled assertion, page error, stale ARIA, original main (missing authored focus style) and original HTML (keyboard-skipped DIV). The original-main focus failure does not prove its browser-default focus was invisible.

## Preservation and curation

Raw historical JSON, screenshots and logs are unchanged. Only three representative PNGs and essential data/output/reproduction artifacts are proposed for submission. Other historical reports, duplicate diffs, intermediate logs, extra five screenshots and obsolete machine-local helper/lock are retained locally, not deleted. Their exact exclusion list is in STAGE6.md. Submitted links target retained artifacts only; old local-only snapshots may contain superseded proposals.
