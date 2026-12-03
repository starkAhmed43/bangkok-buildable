# src/ui/tokens.ts
One place for the colours and sizes that both the 3D scene and the CSS use.

## Inputs and outputs

| Name | Holds |
|---|---|
| `BRAND` | accent, pass, fail, warn, envelope, envelopeLine, core, pick, zone colours |
| `ZONE_FILL_OPACITY` | 0.12, the zone fill opacity on the map and in the map key |
| `USE_STYLE`, `USE_KINDS` | label and colour for each floor use (residential, hotel, office, retail, parking, lobby) |
| `PLANE_STYLE`, `PLANE_KINDS` | label and colour for setback, height plane and clearance |
| `PANEL_W` | 400 px desktop panel width |
| `SHEET` | phone sheet heights: peek 0.4, middle 0.6, full 0.88 of the screen |
| `PHONE_MAX_W` | 767 px |
| `applyTokens(root?)` | copies the values to CSS variables on `:root` |

## How it works
1. `applyTokens` runs once in `main.tsx`.
2. It sets `--accent`, `--pass` and so on (camelCase turns into kebab-case), `--use-<kind>`, `--plane-<kind>`, `--zone-fill` (12%), `--panel-w`.
3. It sets `--sheet-peek` as `max(40dvh, 18rem)`, so a short screen keeps room for the Draw button and one sample. `--sheet-middle` and `--sheet-full` are 60dvh and 88dvh.

## Rules and decisions
- Decision 44: CSS design tokens.
- Decision 32: light theme only.
- O53: three sheet heights.

## Used by and uses
- Used by: `src/main.tsx`, `src/App.tsx`, `src/ui/MapView.tsx`, `MapKey.tsx`, `DesignsTab.tsx`, `EnvelopeTab.tsx`, `src/map/designMesh.ts`, `src/map/envelopeMesh.ts`
- Uses: `src/types.ts` (`FloorUse`, `RulePlane`)
- Pairs with `src/styles/tokens.css` (grey, space, type and radius tokens).

## Limits and known issues
- `PHONE_MAX_W` (767) must match the `@media (max-width: 767px)` rule in `src/styles/app.css`. The two are not linked.
- `PANEL_W` 400 is repeated as a fallback in `app.css`.
- No test.
