# Video Player Example (`javascript/apis/video-audio`)

## Running & Testing

1. Serve the repository root over HTTP (for example, `npx serve .` or `python3 -m http.server`) and open `/javascript/apis/video-audio/start/index.html`.
2. Run the Playwright feature-support regression check from the repository root:

```bash
node tests/course/r18-t006.mjs
```

This verifies both the supported HTML5 `<video>` path and the stubbed unsupported `canPlayType` fallback path (visible `.video-fallback` status with download link and disabled `.controls button` elements).
