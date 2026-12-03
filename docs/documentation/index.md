# index.html
The single HTML page. It holds the root element, a small loading shell and the script tag for `src/main.tsx`.

## How it works
1. The `<head>` has the title "Bangkok Buildable", the viewport tag and a small inline style block.
2. `#root` holds a loading shell ("Bangkok Buildable", "Loading map…"). React replaces it when it mounts.
3. The inline style gives the shell a background and a system font, so it shows before any CSS file loads.
4. `<script type="module" src="/src/main.tsx">` starts the app.

## Rules and decisions
- Decision 30: English UI (`lang="en"`).
- Decision 42: a light first load. The shell needs no extra file.

## Used by and uses
- Used by: Vite (`vite.config.ts`, base `/bangkok-buildable/`) and Playwright tests
- Uses: `src/main.tsx`

## Limits and known issues
- The shell colours (`#eef0f3`, `#1f2933`) repeat the grey tokens. They do not come from `tokens.css`.
- Covered by `tests/e2e/smoke.spec.ts` and `tests/e2e/water.spec.ts`.
