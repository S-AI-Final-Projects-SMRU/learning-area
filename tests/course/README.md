# Course browser check: R18-T001

From the repository root, with Node.js 20 or newer and npm:

```sh
npm ci --prefix tests/course
npm exec --prefix tests/course -- playwright install chromium
node tests/course/r18-t001.mjs
```

On Linux machines that lack browser system libraries, use `playwright install --with-deps chromium` in the installation command (system package installation may require administrator access).

Node 22 LTS is recommended for installation. On this machine the Node 26 browser installer stalled during extraction; this repository-relative fallback succeeded:

```sh
npm exec --yes --package=node@22.16.0 -- node tests/course/node_modules/playwright/cli.js install chromium
```

This optional command runs the installer with Node 22 without adding Node as a project dependency. The regression itself was successfully run using the machine's Node 26.

Playwright is pinned to 1.58.2 in this directory's manifest and lockfile. The test uses its matching downloaded Chromium, not a system browser or a machine-specific executable path. No separate HTTP server is required: the test serves the assigned example on an available loopback port, confirms readiness, creates a fresh browser context, and closes all resources in a finally block. Exit status 0 means all assertions passed; failed assertions or page errors yield status 1. RESOURCE and CLEANUP lines support independent cleanup verification.

The check uses real Tab/Shift+Tab and Enter/Space input. It verifies navigation link activation, search query submission, native audio play/pause, comments state and layout, input labels and focus, exact comment insertion, preserved existing comments, cleared fields, related links, reverse traversal, and skipping collapsed inputs. It checks computed focus outlines and nonzero rendered control dimensions. It does not use screenshots as assertions or arbitrary delays.

Only the decorative Google Fonts stylesheet is replaced with an empty response, removing an external network dependency while retaining the local page, JavaScript, stylesheet, and media. Navigation and related links are demonstration `href="#"` placeholders: their native keyboard activation is checked, not destinations that the example does not implement. Search is a native GET form with no search backend: the check asserts the submitted query in the URL. The native audio play button is keyboard-operated; the check does not assert volume/seek/menu activation or the focus appearance of individual browser shadow-DOM controls. Their Tab stop count is deliberately not hardcoded. No microphone, permission, hardware, or external audio service is needed.

See the [example README](../../accessibility/assessment-start/assessment-files/README.md) for manually running the page. [Validation evidence](../../work/R18-T001/validation-results.log) preserves actual success and isolated negative outputs, with [exit and cleanup results](../../work/R18-T001/stage5-validation.json). [Stage 6 evidence](../../work/R18-T001/STAGE6.md) records final technical verification and student-reported human checks.
