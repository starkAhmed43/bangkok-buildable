# src/styles/app.css
All component styles for the app, in one file of about 1,080 lines. It uses the variables from `tokens.css` and `src/ui/tokens.ts`.

## Inputs and outputs
- No exports. `main.tsx` imports it after `fonts.css` and `tokens.css`.

## How it works
Sections, in file order:
1. Reset and layout: `.app` is a flex row. `.map` fills the rest.
2. Panel: width `var(--panel-w, 400px)`, header, tabs, tab body.
3. Text, controls, empty state and samples, collapsible rows, label and value rows.
4. Badges and checks.
4a. Map key: `.map-key` sits in a MapLibre control (`.map-key-host`). The phone rule hides it above the peek height.
5. Frontages, Rules, Envelope, Designs (cards, sliders, floor list, legend).
6. States: spinner, skeleton shimmer, error block. Animations stop under `prefers-reduced-motion`.
7. Map controls: MapLibre control placement.
8. Phone: under `max-width: 767px` the panel is a bottom sheet. `data-sheet` (peek, middle, full) sets its height from `--sheet-*`. Touch targets are at least 44 px. The start screen (`.site-tab[data-start="true"]`) gets a compact layout.
9. `.crash` styles for the error fallback.

## Rules and decisions
- Decision 31: full-height map with a tabbed right panel.
- Decision 32: light theme only.
- Decision 33, O53: phone bottom sheet with three heights. Touch targets of 44 px under 768 px.
- Decision 44: CSS design tokens.

## Used by and uses
- Used by: `src/main.tsx`
- Uses: variables from `src/styles/tokens.css` and `applyTokens` in `src/ui/tokens.ts`

## Limits and known issues
- The breakpoint 767 px is written twice: in this file and as `PHONE_MAX_W` in `src/ui/tokens.ts`.
- The file is large and has no split by component.
- Tested only through `tests/e2e/smoke.spec.ts` (phone test).
