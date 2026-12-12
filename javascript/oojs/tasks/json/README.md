# JSON Task 1 (`javascript/oojs/tasks/json`)

## Running & Testing

1. Install test dependencies and Chromium from the repository root:

```bash
npm install
npx playwright install chromium
```

2. Run the Playwright layout and `#reset` regression check:

```bash
node tests/course/r18-t002.mjs
```

This starts a local HTTP server, stubs `sample.json` with the local fixture, verifies `360x800` and `1280x800` viewports for unintended horizontal overflow, clipped controls, content order (`.preview` -> `textarea.playable-js` -> `#reset`), `#reset` restoration, and zero uncaught page errors.
