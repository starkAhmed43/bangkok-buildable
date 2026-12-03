# src/map/draw.ts
Wraps Terra Draw so the user can draw and edit one plot polygon on the map.

## Inputs and outputs
- Interface `PlotDraw`: `start()`, `clear()`, `setPlot(ring)`, `stop()`.
- `createDraw(map, onPlot): PlotDraw`. `onPlot(ring | null)` runs when drawing ends, after each edit, and with null on start and clear.
- A ring is an array of [lng, lat] without the closing point.

## How it works
1. It starts Terra Draw with a polygon mode (`pointerDistance` 8 px) and a select mode that allows moving the polygon, dragging corners, adding midpoints and deleting corners.
2. `start` clears the map, calls `onPlot(null)` and enters polygon mode.
3. When a draw finishes, it removes any other polygon, switches to select mode on the new one and calls `onPlot(ring)`. An edit finish calls `onPlot` again.
4. `setPlot` rounds coordinates to 9 decimals, clears, adds the polygon, selects it and calls `onPlot`. An invalid polygon throws.
5. `clear` empties the map and goes to static mode. `stop` stops Terra Draw.

## Rules and decisions
- Decision 18: draw and edit with Terra Draw.
- O55: the 60-corner limit sits in `App.tsx` and `src/engine/plot.ts`, not here. The 8 px distance keeps round plots possible, because the default 40 px closes the polygon too early.

## Used by and uses
- Used by: `src/ui/MapView.tsx` (dynamic import)
- Uses: `terra-draw`, `terra-draw-maplibre-gl-adapter`, `src/types.ts`

## Limits and known issues
- `setPlot` throws for an invalid polygon. Sample plots are valid.
- Tests: `tests/e2e/smoke.spec.ts` (drawn circle with 30 corners).
