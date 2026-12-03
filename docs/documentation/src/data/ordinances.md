# src/data/ordinances.ts
Finds the special building-control areas (BMA ordinance areas) that a plot touches. The panel warns about them. The tool applies no limit from them.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `ordinancesAt` | plot | `Ordinance[]`: `{ code, name, thai, year, retail }`. `thai` has no year. |

`retail` is true for the 2548 ordinance on retail and wholesale buildings (code 7.1).

## Files loaded
- `public/data/ordinances.geojson`, built by `scripts/data/ordinances.py`. Properties `c`, `e`, `t`, `y`.

## How it works
1. The first call loads the file once. A failed load throws "Could not load the ordinance data." and a later call retries.
2. The plot outline becomes a polygon. Turf `booleanIntersects` tests it against each area, so a plot that touches an area at an edge or crosses it counts, even with no corner inside.
3. The result lists each ordinance once. The data holds one polygon per ordinance.

## Rules and decisions
- See the decision log entries for the ordinance warning (this slice).
- `Panel.tsx` imports this module with a dynamic `import()`. The module is a 0.5 kB chunk. It shares the lazy turf chunk (526 kB) with the site and 3D code, which load it when a plot exists.
- The data keeps only the zones that touch ย.10, so a plot outside ย.10 may get no warning even when it lies in a control area. Inside ย.10 the output matches the BMA layer.

## Used by and uses
- Used by: `src/ui/Panel.tsx`
- Uses: `@turf/turf`, `src/types.ts`

## Limits and known issues
- It does not tell if a limit applies. It only tells that the plot touches the area.
- Test: `src/data/ordinances.test.ts`. Browser tests: `tests/e2e/ordinances.spec.ts`.
