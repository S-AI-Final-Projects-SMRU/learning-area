# R18-T001 human keyboard verification — student-reported results

The student supplied the results below in this conversation. These are student-reported human observations, not tests executed or independently witnessed by Codex. Automated Chromium results are separate evidence.

Browser: Chrome. Chrome version: not supplied. OS/version: not supplied. Actual testing date: not supplied. Results were recorded in this project session on 9 December 2026; this is not an assertion of when testing occurred. Additional observations: none reported.

| Student's reported check | Reported result |
| --- | --- |
| Navigation | PASS |
| Search | PASS |
| Audio playback | PASS |
| Audio subcontrols | PASS |
| Open comments | PASS |
| Close comments | PASS |
| Input fields | PASS |
| Submit comment | PASS |
| Verify submission | PASS |
| Reverse navigation | PASS |
| Related links | PASS |
| Hidden fields | PASS |

The aggregate audio-subcontrols PASS is preserved as supplied. Individual controls present, keys used, focus appearance per subcontrol and unavailable controls were not enumerated. Separate manual confirmation of both Enter and Space, exact submission strings/count/clearing, and visible focus throughout was not supplied; the automated regression verifies the authored-control behaviors independently. Do not invent those human details or identify the student's tested OS/browser version from the automation host. Clarification has been requested.

The instructions below remain a reproducible checklist; their example input strings are proposed inputs, not a claim that the student used those exact strings.

## Open the example

1. In a terminal at the repository root, run:

   ```sh
   python3 -m http.server 8000 --bind 127.0.0.1 --directory accessibility/assessment-start/assessment-files
   ```

2. In Chrome, Edge, Firefox or Safari, use the address bar to open `http://127.0.0.1:8000/index.html`. Press Enter and wait for the page to load. Reload before starting. Use the keyboard for all page interactions below. If Tab skips links, report the browser/OS keyboard-navigation setting rather than silently treating it as a pass.
3. Stop the server with Ctrl+C in the terminal after checking.

## Checklist

1. **Navigation/search:** Tab through Home, Our team, Projects, Blog, search, and Go. Confirm visible focus. Enter activates a navigation link (these links are placeholders). Type `bear facts` in search, Tab to Go and press Enter. Confirm the URL contains `q=bear+facts` or equivalent encoding; no results backend is expected. Reload the original URL for the remaining checks.
2. **Native audio:** Tab to the audio player. Try Space to play/pause; confirm actual playback or report any audio/device limitation. Tab through the available native controls. Where present, test mute, volume, seek, and menu with their keyboard interaction (Enter/Space to activate, arrows for sliders, Escape to dismiss menus). Report which controls exist, which keys worked, whether their focus is visible, and whether you can Tab out without a trap. Do not mark unavailable controls passed.
3. **Comments button:** Tab to Show comments. Check its black outline. Enter opens comments; Enter closes them. Space opens them; Space closes them. Confirm the label changes between Show comments and Hide comments. Open again.
4. **Inputs/submission:** Tab to Your name and type `Yuvraj manual`. Tab to Your comment and type `Manual keyboard check R18-T001`. Tab to Submit comment and press Enter. Confirm exactly one new comment shows those texts, existing comments remain, and both fields clear. Confirm visible focus throughout.
5. **Reverse navigation:** Use Shift+Tab to move backward through submit, comment, name, and the toggle (the starting point determines the first stop). Check related links are reachable and activate with Enter. Report any unexpected order or loss of focus.
6. **Collapsed inputs:** Return to the toggle, close comments, then press Tab. Focus should skip the hidden name/comment/submit controls and reach the first Related link. Shift+Tab should return to the toggle. Confirm no keyboard trap.

## Reply format

```text
Browser/version:
OS:
Date:
1 Navigation/search — PASS/FAIL + actual observation:
2 Audio — available controls, keys, focus, playback and any limitation:
3 Comments Enter/Space — PASS/FAIL + actual observation:
4 Inputs/submission — PASS/FAIL + actual observation:
5 Reverse Tab/related links — PASS/FAIL + actual observation:
6 Collapsed inputs — PASS/FAIL + actual observation:
```

The issue asks about actual interactive controls. Aggregate human audio-subcontrol PASS has now been reported, while per-control operation/focus details remain unspecified and requested. A missing browser-native control is recorded as unavailable for that browser, not as a tested pass. Any available control that cannot be reached/operated needs investigation before final submission readiness is claimed.
