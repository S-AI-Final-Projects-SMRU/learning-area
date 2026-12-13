# Your First HTML Form (`html/forms/your-first-HTML-form`)

## Running & Testing

1. Install test dependencies and Chromium from the repository root:

```bash
npm install
npx playwright install chromium
```

2. Run the Playwright regression check:

```bash
node tests/course/r18-t005.mjs
```

This starts a local HTTP server (including a local fixture for `POST /my-handling-form-page`), blocks non-localhost network requests, and verifies in two fresh browser contexts that `#name`, `#mail`, and `#msg` render with valid layout, labels, HTML5 validation, deterministic form submission, and zero page errors.
