# R18-T001 — final evidence and submission preparation

Status: technical implementation, documentation and automated regression PASS locally. The student reports all 12 supplied human categories PASS in Chrome. Missing environment/per-control details are disclosed below; no full WCAG conformance is claimed. Nothing is staged, committed, pushed, or updated on GitHub by this finalization.

## Changes and instructor requirements

- Original issue: https://github.com/S-AI-Final-Projects-SMRU/learning-area/issues/1
- Instructor feedback / existing PR: https://github.com/S-AI-Final-Projects-SMRU/learning-area/pull/11
- Existing HTML: native type=button with aria-expanded=false; associated name/comment labels.
- JavaScript: three aria-expanded updates, initially/collapsed false and expanded true.
- CSS: one 3px black focus-visible outline rule with a 3px gap for links/buttons/inputs.
- Required test, exact locked dependency, example README and all mandatory baseline/final/negative evidence exist locally. Commit/push/PR-description publication and review request remain pending authorization.
- Branch R18-T001; original college main 21973263ba859ff3477919087b488157f9d618a6 is its ancestor (verified earlier; no branch/history changes since). Prior committed HTML is included in the full source comparison; no unrelated tracked source changes exist.

## Latest automated verification

```sh
node tests/course/r18-t001.mjs > work/R18-T001/final-regression.log 2>&1
```

Actual exit 0. Actual output:

```text
RESOURCE server 62370
RESOURCE browser 21384
VERSIONS {"node":"v26.9.0","playwright":"1.58.2","chromium":"145.0.7632.6"}
PASS navigation: four links activated by Enter; search Go submits q=bear facts.
PASS audio: keyboard play/pause; 6 native Tab stops before comments. Internal seek/volume/menu activation is outside this check.
PASS comments: Enter/Space state and layout; logical form order; exactly one comment; cleared fields. INPUTS {"name":"Yuvraj","comment":"R18-T001 keyboard regression <b>plain text</b>"}
PASS related links, reverse Tab order, collapsed form skipped, visible computed focus, no positive tabindex.
CLEANUP {"serverClosed":true,"browserClosed":true,"pageErrors":[]}
PASS R18-T001
```

`git diff --check` exits 0. Complete production diff contains only button/labels, three ARIA calls and one focus rule. New course files and the example README are scoped to this issue. No node_modules, credentials, local AGENTS.md, PDF or private review report is in the proposed inventory. No file is staged. The exact final inventory and local exclusions are below; the consolidated local requirement matrix is in REVIEW-R18-T001.md (not for submission).

## Student-reported human observations

Browser: Chrome. Student reports PASS for navigation, search, audio playback, audio subcontrols, open comments, close comments, input fields, submit comment, verify submission, reverse navigation, related links and hidden fields. Additional observations: none reported. These are user-supplied results, not Codex-executed or independently witnessed manual tests. See MANUAL-CHECKLIST.md for the exact category table and reproducible instructions.

Chrome version, OS/version and actual test date were not supplied. Available audio subcontrols, keys and focus behavior per control were not enumerated. The manual report did not separately confirm both Enter and Space, exact submitted strings/count/clearing or visible focus throughout. Automation verifies the authored-control details, but not native seek/volume/menu operation or individual shadow-DOM focus. These missing manual details remain labelled NOT SUPPLIED, with clarification requested. Do not infer a student's tested OS/browser from the automation host. Aggregate PASS and unknown details are different evidence levels.

No human failure has been reported. Detailed native-focus/operation confirmation is still needed before making a comprehensive per-control human-coverage claim. Publication authorization is a separate gate. No direct assignment PDF review is claimed; the supervisor's supplied rules are followed.

## Curated evidence and preservation

The previous proposal had 42 files (nine source/test/docs, 33 evidence files). The final proposal has 21 files: the same nine core files and 12 evidence files. The HTML file is already committed; its inclusion in targeted staging makes the branch inventory explicit without producing a new delta.

Retained evidence: raw original/HTML-only/JS baseline JSON and changed CSS-state JSON, three representative original/final screenshots, latest automated output, exact consolidated historical validation outputs with statuses, independent cleanup JSON and reproduction helper, current evidence summary and student manual record. This preserves inputs, expected/actual observations, tool versions, negative failure detection and reproduction instructions.

Exclusions remain on disk: duplicate source/test diffs (the actual PR already supplies the authoritative diff), intermediate success/install logs and snapshots, five additional screenshots that duplicate states covered by raw JSON/three retained images, obsolete machine-specific diagnostic/temporary lockfile, and historical stage reports. No historical evidence has been deleted. Historical validation outputs are copied verbatim into validation-results.log with labelled case/status headers and the original independent-validation summary. Its constituent logs and validation JSON are unchanged.

Submitted documentation now links only to retained artifacts; historical excluded reports are local-only snapshots and are not linked from submitted documentation. All URLs in the PR draft explicitly use the student's fork and branch; after a final commit is pushed, replace /blob/R18-T001/ with /blob/<actual-final-SHA>/ for immutable evidence. No SHA is invented before a commit exists. Not-yet-pushed new files are expected to become available only after the authorized push.

## Final proposed commit files

- `accessibility/assessment-start/assessment-files/index.html`
- `accessibility/assessment-start/assessment-files/main.js`
- `accessibility/assessment-start/assessment-files/style.css`
- `accessibility/assessment-start/assessment-files/README.md`
- `tests/course/.gitignore`
- `tests/course/package.json`
- `tests/course/package-lock.json`
- `tests/course/README.md`
- `tests/course/r18-t001.mjs`
- `work/R18-T001/README.md`
- `work/R18-T001/MANUAL-CHECKLIST.md`
- `work/R18-T001/STAGE6.md`
- `work/R18-T001/before-css.json`
- `work/R18-T001/after-css.json`
- `work/R18-T001/before-css-original-main-keyboard-focus.png`
- `work/R18-T001/after-css-html-js-css-keyboard-focus.png`
- `work/R18-T001/after-css-html-js-css-comment-focus.png`
- `work/R18-T001/final-regression.log`
- `work/R18-T001/validation-results.log`
- `work/R18-T001/stage5-validation.json`
- `work/R18-T001/validate-regression.mjs`

## Current task files to remain local

- `REVIEW-R18-T001-HISTORY.md`
- `REVIEW-R18-T001.md`
- `work/R18-T001/STAGE5.md`
- `work/R18-T001/after-css.log`
- `work/R18-T001/before-css-html-js-before-css-comment-focus.png`
- `work/R18-T001/before-css-html-js-before-css-keyboard-focus.png`
- `work/R18-T001/before-css-html-only-comment-focus.png`
- `work/R18-T001/before-css-html-only-keyboard-focus.png`
- `work/R18-T001/before-css-original-main-comment-focus.png`
- `work/R18-T001/before-css.log`
- `work/R18-T001/browser-tools-package-lock.json`
- `work/R18-T001/observe-browser.mjs`
- `work/R18-T001/source-changes.diff`
- `work/R18-T001/stage5-controlled-assertion.log`
- `work/R18-T001/stage5-different-cwd.log`
- `work/R18-T001/stage5-final-run.log`
- `work/R18-T001/stage5-first-run.log`
- `work/R18-T001/stage5-git-status.txt`
- `work/R18-T001/stage5-npm-ci.log`
- `work/R18-T001/stage5-original-html.log`
- `work/R18-T001/stage5-original-main.log`
- `work/R18-T001/stage5-page-error.log`
- `work/R18-T001/stage5-stale-aria.log`
- `work/R18-T001/stage5-success.log`
- `work/R18-T001/stage5-test-and-dependencies.diff`
- `work/R18-T001/stage5-validation.log`
- `work/R18-T001/stage6-regression.log`
- `work/R18-T001/stage6-source-test-docs.diff`
- `work/R18-T001/stage6-technical-audit.json`

Also exclude any assignment PDF, local AGENTS.md, tests/course/node_modules/, ignored .DS_Store files, .git metadata and external temporary/browser caches. No local AGENTS.md or assignment PDF currently exists here. Private review packets under /private/tmp remain local. Older review packets are historical and must not be mistaken for this curated inventory.

## Exact proposed staging command — NOT EXECUTED

```sh
git add -- \
  accessibility/assessment-start/assessment-files/index.html \
  accessibility/assessment-start/assessment-files/main.js \
  accessibility/assessment-start/assessment-files/style.css \
  accessibility/assessment-start/assessment-files/README.md \
  tests/course/.gitignore \
  tests/course/package.json \
  tests/course/package-lock.json \
  tests/course/README.md \
  tests/course/r18-t001.mjs \
  work/R18-T001/README.md \
  work/R18-T001/MANUAL-CHECKLIST.md \
  work/R18-T001/STAGE6.md \
  work/R18-T001/before-css.json \
  work/R18-T001/after-css.json \
  work/R18-T001/before-css-original-main-keyboard-focus.png \
  work/R18-T001/after-css-html-js-css-keyboard-focus.png \
  work/R18-T001/after-css-html-js-css-comment-focus.png \
  work/R18-T001/final-regression.log \
  work/R18-T001/validation-results.log \
  work/R18-T001/stage5-validation.json \
  work/R18-T001/validate-regression.mjs
```

After approval, inspect `git diff --cached --name-status` and `git diff --cached --check` before committing. Never use git add . for this task.

Proposed commit message: `R18-T001: make comments keyboard accessible and add regression coverage`

Proposed push after a reviewed/approved commit: `git push origin R18-T001`. origin is the student's fork; the existing college PR remains the only PR destination. No duplicate or MDN PR.

## Final proposed PR title and description — NOT APPLIED

Title: `R18-T001: verify keyboard accessibility of the comments form`

Resolves #1

The original comments toggle was a DIV skipped by Tab. Replace it with a native button, associate the name/comment labels with their inputs, synchronize aria-expanded with the visible comments state, and add a visible keyboard focus outline. Preserve the assessment's educational content and existing comment functionality.

Add a pinned Playwright regression and lockfile, local run/test documentation, and baseline/final evidence. The check asserts real keyboard order, computed focus and layout, Enter/Space activation, matching expanded/visible state, exactly one submitted comment, preserved existing comments, cleared inputs, navigation/search behavior, native audio play/pause, and no positive tabindex or unexpected page errors.

Validation:
- `node tests/course/r18-t001.mjs` — latest exit 0; Node v26.9.0, Playwright 1.58.2, matching Chromium 145.0.7632.6. Browser/server cleanup passed; no page errors.
- Historical isolated validation: two successful cases exit 0 and five deliberately broken cases exit 1; independent TCP/PID probes confirm cleanup after each. Original HTML isolation detects the skipped keyboard toggle.
- `git diff --check` — exit 0.
- Student-reported Chrome manual results: PASS for navigation, search, audio playback, audio subcontrols, opening/closing comments, input fields, submission and verification, reverse navigation, related links, and hidden fields. No additional observations reported. Codex did not execute or witness these human checks.

Limits: Chrome/OS versions and testing date were not supplied. Individual audio controls/keys/focus details, manual confirmation of both Enter and Space, and exact manual submission inputs were not enumerated. The automated check covers audio play/pause and traversal but excludes individual native seek/volume/menu activation and shadow-DOM focus indicators. The student reports aggregate audio-subcontrol PASS; more specific details have been requested. Decorative Google Fonts CSS is substituted for test isolation. This is not a claim of full WCAG conformance or wider browser/device coverage.

- [Regression](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/tests/course/r18-t001.mjs)
- [Test setup](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/tests/course/README.md)
- [Example README](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/accessibility/assessment-start/assessment-files/README.md)
- [Baseline/final evidence](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/work/R18-T001/README.md)
- [Latest automated output](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/work/R18-T001/final-regression.log)
- [Negative validation output](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/work/R18-T001/validation-results.log)
- [Exit/cleanup evidence](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/work/R18-T001/stage5-validation.json)
- [Student-reported manual results](https://github.com/yuvrajpatelair/learning-area/blob/R18-T001/work/R18-T001/MANUAL-CHECKLIST.md)

Base: S-AI-Final-Projects-SMRU/learning-area, main. Existing PR #11 only; instructor reviews and merges.

## Requirement status and remaining gates

| Requirement | Status | Evidence |
| --- | --- | --- |
| Scope, exact branch/Task ID, preserve teaching content | PASS locally | Source diff and scoped inventory |
| Keyboard/comments state, focus, form submission | PASS automated; student-reported PASS | Regression and MANUAL-CHECKLIST.md |
| Human native audio subcontrols | PASS as aggregate student report; detail NOT SUPPLIED | Manual record; no invented per-control result |
| Native focus/keys and human environment metadata | NOT SUPPLIED; clarification requested | Manual record limitations |
| Baseline/final inputs, actual/expected, versions, screenshots | PASS locally | README, before-css.json, after-css.json, three PNGs, final-regression.log |
| Strict Playwright test, server readiness, fresh context, DOM/event/layout | PASS | Mandatory regression |
| Nonzero assertion/page-error failures and cleanup | PASS historical validation | validation-results.log, stage5-validation.json, helper |
| Exact dependency lock and run/test documentation | PASS locally | Course package/lock/README and example README |
| No unrelated edits / excluded private files / whitespace | PASS pre-submission checks | Curated inventory and git diff --check |
| Commit/push, PR publication and instructor review/merge | PENDING authorization/action | Not executed; existing PR #11 only |

The task is ready for an explicit submission decision with the manual-detail limitations disclosed. It is not fully completed or merged. No known technical failure remains. More manual detail is required before asserting full per-control native coverage; user authorization is required before any staging, commit, push, PR update or review request.
