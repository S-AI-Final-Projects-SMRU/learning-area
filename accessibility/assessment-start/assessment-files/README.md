# Accessibility assessment example

This wildlife page is an accessibility teaching example. The comments toggle and form support keyboard interaction; the page still contains other assessment material.

## Run locally

From the repository root, with Python 3 installed:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory accessibility/assessment-start/assessment-files
```

Open <http://127.0.0.1:8000/index.html>. Stop the server with Ctrl+C in the terminal.

## Keyboard use

Use Tab to move forward and Shift+Tab to move backward. Links, buttons and inputs show a black focus outline. Enter activates links and the search submit control; search submits the query but this demo has no search backend. The audio player uses the browser's native keyboard controls.

Tab to **Show comments** and press Enter or Space to open or close the comments. When open, Tab through **Your name**, **Your comment**, and **Submit comment**. Type in both fields and press Enter on the submit control to add a comment and clear the inputs. Closing the comments removes their inputs from the Tab sequence. Comments are held in the current page only and disappear on reload.

## Automated check

From the repository root:

```sh
npm ci --prefix tests/course
npm exec --prefix tests/course -- playwright install chromium
node tests/course/r18-t001.mjs
```

See the [course test README](../../../tests/course/README.md) for prerequisites, the Node 22 browser-install fallback, Linux system dependencies, test scope, and native audio exclusions. The automated test starts and stops its own server; the Python server above is only for browsing the example manually.
