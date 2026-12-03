# src/ui/ErrorBoundary.tsx
A React error boundary around the whole app. After a render error it shows a short message and a Reload button.

## Inputs and outputs
- Default export class `ErrorBoundary` with `children`.
- On error it renders an alert with "Something went wrong. Reload the page to try again.", a Reload button and the error message under "Details".

## How it works
1. `getDerivedStateFromError` stores the error. `componentDidCatch` logs it to the console.
2. Reload calls `location.reload()`.
3. Test hook: with `?test&crash` in the URL, the component renders a child that throws, so the fallback shows.

## Rules and decisions
- O5: the `?test` flag is for end-to-end tests. It changes nothing without it.

## Used by and uses
- Used by: `src/main.tsx`
- Uses: React only. Styles `.crash` in `src/styles/app.css`.

## Limits and known issues
- It does not catch errors in event handlers, async code or the engine worker. The app handles those with its own messages.
- Test: `tests/e2e/smoke.spec.ts` ("a render error shows the fallback with a reload button").
