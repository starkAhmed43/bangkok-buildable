# src/styles/tokens.css
Fixed design tokens as CSS variables on `:root`: greys, soft status colours, spacing, type sizes, radii, shadows, focus ring and font.

## Inputs and outputs

| Group | Variables |
|---|---|
| Greys and text | `--grey-50` to `--grey-800`, `--ink`, `--muted`, `--faint`, `--line`, `--surface`, `--surface-2` |
| Soft colours | `--accent-soft`, `--pass-soft`, `--fail-soft`, `--warn-soft`, `--warn-line` |
| Spacing | `--s-1` to `--s-6` (4 to 32 px) |
| Type | `--t-xs` to `--t-xl` (12 to 20 px) |
| Shape | `--r-sm`, `--r-md`, `--r-lg`, `--shadow-1`, `--shadow-2` |
| Focus and font | `--focus`, `--font` |

## How it works
1. Brand, use and plane colours are not here. `applyTokens()` in `src/ui/tokens.ts` sets `--accent`, `--pass`, `--fail`, `--use-*`, `--plane-*`, `--panel-w` and `--sheet-*` at start-up.
2. `--focus` uses `--accent`, so it needs `applyTokens` to run.

## Rules and decisions
- Decision 44: CSS design tokens.
- Decision 32: light theme only.

## Used by and uses
- Used by: `src/styles/app.css`, `src/main.tsx` (import)
- Uses: `src/ui/tokens.ts` (variables set at run time)

## Limits and known issues
- Before `applyTokens` runs, the accent-based variables are undefined. The app calls it before the first render.
- No test.
