# src/map/highlight.ts
The data type and pure helpers for the map highlight. They hold no three.js code, so tests run fast.

## Inputs and outputs
- Type `Hover`: `{ edge?, water?, planes: string[], slice? }`. `edge` is a plot edge number from 0. `planes` are rule plane ids. `slice` is an envelope slice index.
- `edgeHover(edge, water)`: a road or water edge with its setback plane `setback-<edge>`.
- `planesForRule(ruleId, planes)`: the plane ids behind a rule row id. `setback-<i>` and `clearance` match the plane with that id. `water-<i>` matches `setback-<i>`. `height-plane` matches every height plane. Any other id gives an empty list.
- `ruleHover(ruleId, planes)`: a `Hover` for the row, or null when it has no plane. A `setback-<i>` or `water-<i>` row also sets `edge`.
- `describeHover(hover)`: text for the `data-highlight` test signal, such as `edge=0 water planes=setback-0`. Null gives undefined.

## How it works
1. The engine gives a water setback plane the id `setback-<i>`, the same form as a road setback plane. A rule row for water has the id `water-<i>`. `planesForRule` joins the two.
2. Only ids that exist in the result are returned, so a row with no plane (for example a road with no setback) does nothing.

## Rules and decisions
- Decision 54: what the panel highlights on the map.

## Used by and uses
- Used by: `src/App.tsx`, `src/map/hoverMesh.ts`, `src/ui/Frontages.tsx`, `RulesTab.tsx`, `BindingCard.tsx`, `src/ui/hover.ts`
- Uses: `src/types.ts`

## Limits and known issues
- A height plane has no edge mark. Rows for the height plane and the clearance plane (one plane, id `clearance`) show the plane only.
- Tests: `src/map/highlight.test.ts`.
