# Troubleshooting JavaScript Example (`javascript/introduction-to-js-1/troubleshooting`)

## Entry Point
- **Page:** `/javascript/introduction-to-js-1/troubleshooting/number-game-errors.html`
- **Primary control anchor:** `#guessField` (`<input type="text" id="guessField" class="guessField" />` paired with `<label for="guessField">Enter a guess: </label>` and `<input type="submit" value="Submit guess" class="guessSubmit" />`)

## Setup & Run
1. Serve the repository root over HTTP (for example, `npx serve .` or `python3 -m http.server`) and open `/javascript/introduction-to-js-1/troubleshooting/number-game-errors.html`.
2. Run the Playwright walkthrough check from the repository root:

```bash
node tests/course/r18-t007.mjs
```

## Walkthrough & Expected Results
Because `number-game-errors.html` is an intentional troubleshooting exercise, the unmodified page demonstrates the following exact behavior:
1. **On load:** The inline script throws `TypeError: guessSubmit.addeventListener is not a function` at `guessSubmit.addeventListener("click", checkGuess)`.
2. **Rendered DOM & layout (`1280x800`):** `<h1>Number guessing game</h1>`, `<label for="guessField">`, `#guessField`, and `.guessSubmit` render visibly without clipping inside `body`.
3. **Interaction on `#guessField`:** Focusing and typing `50` into `#guessField` updates its input value to `"50"`, and clicking `.guessSubmit` leaves `.guesses`, `.lastResult`, and `.lowOrHi` empty because the click listener was never attached.
