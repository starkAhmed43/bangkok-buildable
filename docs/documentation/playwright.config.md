# playwright.config.ts

Sets how Playwright runs the end-to-end tests in `tests/e2e/`.

## Inputs and outputs

- `testDir: 'tests/e2e'`.
- `timeout` is 60 s for each test, so the 30 s expect timeouts in `water.spec.ts` fail with their own message.
- `baseURL` is `http://localhost:4173/bangkok-buildable/`, the same base path as `vite.config.ts`.
- `webServer` starts `npm run preview` on port 4173 (strict). Outside CI it runs `npm run build` first. In CI the build is a separate earlier step, so the server only serves `dist`.
- `reuseExistingServer` is true outside CI, so a running preview is reused.

## Used by and uses

- Used by: `npm run e2e`, `npm run check`, the `test` job in `.github/workflows/ci.yml`
- Uses: `tests/e2e/smoke.spec.ts`, `tests/e2e/water.spec.ts`, `dist/`
- See also: `vite.config.md`

## Limits and known issues

- Only Chromium is installed (`npx playwright install chromium`). No other browser runs.
