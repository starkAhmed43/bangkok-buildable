# src/ui/Frontages.tsx
The "Road frontages" and "Water edges" lists in the Site tab. The user edits the width of each road edge, removes edges and adds edges by hand. The user also marks edges as water.

## Inputs and outputs
- Default export `Frontages({ edgeCount, frontages, onChange, onRemoved, noRoadData })`.
- Named export `WaterContext`: `{ edges: WaterEdge[], lost: boolean, onChange }`. `App.tsx` provides it, so `SiteTab.tsx` and `Panel.tsx` need no new props.
- `onChange(next)` gets the whole new list. `onRemoved()` lets the parent move focus.

## How it works
1. Each frontage row shows "Edge N: road name", a width box, a Remove button, the width source and a warning near a limit.
2. `WidthInput` keeps the typed text. It uses `parseWidth` and `widthProblem` from `width.ts`. A valid text calls `onValid`. An invalid one shows the problem and the last valid width stays in use.
3. An edit sets `widthSrc: 'user'`.
4. `nearLimit` warns when the width is within 1 m of 6, 10, 12, 16, 18, 20 or 30 m.
5. "Add a frontage" lists edges that are not marked. A new frontage has width 8 m (`MANUAL_WIDTH_M`), source `user`, no name.
6. Below the road list, "Water edges" shows the hint "Is there a canal along the plot? Add it here. The tool cannot find canals by itself." Each water edge shows "Edge N", a type select ("Canal or river" or "Lake, marsh or sea"), a Remove button and, for a canal, a width box (`WidthInput` with the label "Water"). A line gives the setback in m. If the edge is also a road frontage, the line says the water setback replaces the road setback.
6a. A `role="status"` region sits above the water list. When `lost` is true, it shows "A water edge was removed because the plot changed. Add it again if the water is still there."
7. "Add a water edge" lists edges that are not water. A new water edge is a canal of 5 m (`DEFAULT_CANAL_M`). A road edge can be picked.
8. With no frontages it says "No road data here. Add frontages by hand." or "No road found along the plot edges."

## Rules and decisions
- Decision 17: flag widths near the 6/10/12/16/18/20/30 m thresholds. The user can edit the width.
- Decision 19: the user can adjust detected frontages.
- O66: text box with its own parse, range 1 to 200 m.
- MR 55 ข้อ 42: water setback. See the water setback decision in decisions.md.
- O62: the "by hand" message when road data is missing.

## Used by and uses
- Used by: `src/ui/SiteTab.tsx`, `src/App.tsx` (`WaterContext`)
- Uses: `src/ui/width.ts`, `src/ui/hover.ts`, `src/map/highlight.ts`, `src/rules/widthSource.ts`, `src/rules/y10.ts`, `src/types.ts`

## Limits and known issues
- Each road and water row highlights its edge and its setback plane on mouse over and on focus (`useHoverProps`, `edgeHover`). Road is yellow, water is blue. A road row on a water edge passes the water flag, so it shows blue. The mark clears on leave, on blur and on Remove. Water and road setback planes share the id `setback-<i>`.
- The map does not draw water edges when no row is hovered.
- Only edges with no frontage can be added. There is no measure tool on the map.
- Test: `tests/e2e/smoke.spec.ts` (road width test). Water edges: `tests/e2e/water.spec.ts`. Hover: `tests/e2e/hover.spec.ts`. Parsing is in `src/ui/width.test.ts`.
