# scripts/samples/geodata.py

Loads the ย.10 areas, roads, buildings and operating platforms in metres (EPSG:32647). `pick_samples.py` uses it to search for sample plots.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `metric(geom)` | lon/lat geometry | Geometry in metres |
| `areas()` | none | `{areaId: polygon}` from `y10-areas.geojson` |
| `platforms()` | none | `[(name, geometry)]` for platforms with status `operating` |
| `world()` | none | `(roads by id, building polygons, STRtree of buildings)` from every cell file |
| `building_share(poly, tree, blds)` | plot, tree, buildings | Share of the plot (0 to 1) covered by buildings |
| `TO_M`, `TO_LL` | coordinates | Transformers to and from EPSG:32647 |

`areas()`, `platforms()` and `world()` are cached.

## How it works

1. Read files from `public/data/` and `public/data/cells/`.
2. `world()` removes duplicate roads (by id) and buildings (by WKB) that appear in several cells.
3. A road without `w` gets 6 m and without `ws` gets 2. This matches `src/data/cells.ts`.

## Used by and uses

- Used by: `scripts/samples/pick_samples.py`
- Uses: files written by `scripts/data/zoning.py`, `osm.py` and `cells.py`
- Test: none.

## Limits and known issues

- `DEFAULT_WIDTH_M = 6` is copied from `src/data/cells.ts`. Change both together.
- `world()` reads every cell file into memory.
