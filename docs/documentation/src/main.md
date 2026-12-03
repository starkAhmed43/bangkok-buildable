# src/main.tsx
The browser entry point. It loads styles, sets the colour variables and mounts the app.

## How it works
1. Imports MapLibre CSS, then `fonts.css`, `tokens.css` and `app.css`.
2. Calls `applyTokens()`, which writes the colour and size variables to `:root`.
3. Renders `<App />` inside `<ErrorBoundary>` and `<StrictMode>` in `#root`.

## Used by and uses
- Used by: `index.html` (script tag)
- Uses: `src/App.tsx`, `src/ui/ErrorBoundary.tsx`, `src/ui/tokens.ts`, `src/styles/fonts.css`, `tokens.css`, `app.css`

## Limits and known issues
- No unit test. `tests/e2e/smoke.spec.ts` ("page loads with map and tabs") covers it.
