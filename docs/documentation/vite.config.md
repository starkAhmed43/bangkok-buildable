# vite.config.ts

Sets the Vite build and the Vitest test run.

## Inputs and outputs

Default export from `defineConfig` (from `vitest/config`):

- `base: '/bangkok-buildable/'`. All asset and data URLs sit under this path. This is the GitHub Pages path. `import.meta.env.BASE_URL` gives the same value to `src/data/cells.ts`.
- `plugins: [react()]`.
- `test.include: ['src/**/*.test.ts']`. Vitest runs only unit tests in `src`. Playwright tests in `tests/e2e` are separate.

## Used by and uses

- Used by: `npm run dev`, `npm run build`, `npm run preview`, `npm test`
- Uses: `@vitejs/plugin-react`, `vitest`
- See also: `playwright.config.md`

## Limits and known issues

- The base path is fixed. Hosting at another path needs a code change.
- `.test.tsx` files are not matched.
