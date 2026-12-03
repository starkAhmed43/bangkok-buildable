# src/data/cells.ts
Loads building and road data from the 500 m grid cells. It keeps one shared list of buildings and gives roads near a plot.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `MAP_DATA_FAILED` | | the one plain error message for any load failure |
| `boxAround` | [lng, lat], m | box [west, south, east, north] |
| `nearestCells` | cell index, box, max (9) | the cells that touch the box, nearest first |
| `loadView` | map centre | loads cells within 300 m |
| `loadAround` | plot, m | loads cells around the plot |
| `getBuildings` | | a `FeatureCollection` of all loaded buildings |
| `onBuildings` | listener | unsubscribe function. Called when new buildings arrive |
| `hasRoadData` | plot | true if a cell covers the 200 m search box |
| `loadRoads` | plot | `RoadLine[]` within 200 m of the plot |

## Files loaded
- `public/data/cells/index.json`: list of `{ k, bbox }` for each cell (453 cells).
- `public/data/cells/<k>.json`: one cell, `{ b, r }`. `b` is buildings with `h` (height, m) and `s` (height source: 0 Overture, 1 floors x 3.2 m, 2 Google, 3 default 9 m). `r` is road lines with `id`, `n` (Thai name), `ne` (English name), `w` (width, m), `ws` (width source).
- Built by `scripts/data/cells.py`. Cells come from EPSG:32647 at 500 m.

## How it works
1. `loadIndex` fetches the index once. A failed fetch can be retried.
2. `nearestCells` keeps cells that touch the box. It sorts by the gap from the box centre to the cell edge, then by centre distance, then by key. The result is the same on every call.
3. `loadCell` fetches a cell once and caches the promise. A failed load leaves the cache, so it retries.
4. `addBuildings` adds each building once. The key is the first point, the ring length and `h`. A building that crosses cells appears in both cells. New buildings call every listener.
5. `loadRoads` loads cells for a box 200 m around the plot. It keeps roads that touch the box (Liang-Barsky segment test), once per road id. Width source numbers map to `osm`, `lanes`, `class`, `gap`. A missing width becomes 6 m with source `class`.
6. Any fetch failure throws `MAP_DATA_FAILED`.

## Rules and decisions
- Decision 16, 42: one file per cell, short property names, small per-plot data.
- Decision 17, O21, O22: road widths come from the data build, capped by building gaps.
- O62: a failed road load does not block the result. `siteData.ts` handles it.
- O52: `loadAround(plot, 400)` brings shadow buildings.

## Used by and uses
- Used by: `src/ui/MapView.tsx`, `src/ui/siteData.ts`, `src/App.tsx`, `src/data/zones.ts` (error text)
- Uses: `src/types.ts`

## Limits and known issues
- Cell limit is 9, so a large area may miss far cells.
- The duplicate key could merge two different buildings with the same first point, ring length and height. This is unlikely.
- `public/data/planned-roads.geojson` is not loaded by any file in `src/`.
- Test: `src/data/cells.test.ts`.
