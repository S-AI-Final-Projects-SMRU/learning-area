# R18-T006: Feature-Support Fallback Verification (`video`, `button`, `a`)

## Target
- **Page:** `javascript/apis/video-audio/start/index.html`
- **Source anchors:** `video`, `button`, `a`
- **Test script:** `tests/course/r18-t006.mjs`
- **Documentation:** `javascript/apis/video-audio/README.md`

## Tool Versions
- **Node.js:** `v26.9.0`
- **npm:** `11.19.1`
- **Playwright:** `1.65.2`
- **Browser (Chromium / Chrome headless):** `158.0.8127.108`

## Inputs
- Local HTTP server started by `tests/course/r18-t006.mjs` on `127.0.0.1` (ephemeral port), serving repository root.
- Fresh Playwright browser contexts (`1280x800`):
  1. **Feature-present path:** Native HTML5 `<video>` and `canPlayType('video/mp4')` / `canPlayType('video/webm')` supported.
  2. **Feature-absent path:** `HTMLMediaElement.prototype.canPlayType` stubbed via `page.addInitScript` to return `''` (no supported video format).

## Baseline vs Changed Behavior

| Check | Baseline (Before Fix) | Changed (After Fix) |
| :--- | :--- | :--- |
| `<video>` inner fallback | Only `<!-- fallback content here -->` comment; no fallback link or text. | `<p>Your browser doesn't support HTML video. Here is a <a href="video/sintel-short.mp4">link to the video</a> instead.</p>`. |
| Feature-present path | `<video controls>` active, 4 buttons enabled, no `.video-fallback` element. | `<video controls>` active, 4 buttons enabled (`disabledButtonsCount: 0`), `.video-fallback` hidden, copyright link intact. |
| Feature-absent path (`canPlayType => ''`) | No fallback message shown; custom `.controls button` elements remain enabled. | `.video-fallback` (`role="status"`) visible with download link (`video/sintel-short.mp4`); all 4 `.controls button` elements disabled (`disabledButtonsCount: 4`). |
| Uncaught `pageerror` | None (`[]`). | None (`[]`). |
| Test exit code | `1` (failed on `videoInnerFallbackLink: false !== true`). | `0` (both `featurePresent` and `featureAbsent` paths passed). |

## Verification Command & Artifacts
- Command: `node tests/course/r18-t006.mjs`
- Baseline output: [baseline-test-output.txt](baseline-test-output.txt)
- Passing output: [after-test-output.json](after-test-output.json)
- Screenshots: [feature-present.png](feature-present.png), [feature-absent.png](feature-absent.png)
