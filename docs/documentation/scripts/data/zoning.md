# scripts/data/zoning.py

Downloads all BMA land-use zoning polygons and writes the zoning map and the 13 ย.10 areas. Every later data step starts from the ย.10 areas file.

## Inputs and outputs

- Source: BMA MapServer layer 1 (`.../BMAGI_Planing/MapServer/1/query`), fetched in pages of 1000. The licence is not stated. There is no version pin. The fetch date is in `public/data/SOURCES.json`.
- Raw cache: `data/raw/bma/layer1_<offset>.geojson`.
- Writes `public/data/zoning.geojson`: `zone`, `far`, `osrPct`, `colour`.
- Writes `public/data/y10-areas.geojson`: the same fields plus `id`, `subzone`, `areaId`, `areaM2` (m²) and `bbox` (lon/lat).
- Time: not stated in the README. Reruns skip cached pages.

| Function | Takes | Gives |
|---|---|---|
| `fetch_pages()` | none | Paths of the cached page files |
| `normalize_zone(z)` | zone text | Zone code with Thai digits turned into ASCII and spaces removed |
| `num(v)` | any | Float, or None |
| `main()` | none | Writes both files and prints counts |
| `y10(zoning)` | GeoDataFrame | Writes `y10-areas.geojson` |

## How it works

1. `fetch_pages()` pages through the layer until a page is empty and caches each page.
2. `main()` renames the BMA columns (`LUP_ZONE`, `LUP_FAR`, `LUP_OSR`, `LUP_SUBZON`, `LUP_COLOUR`, `LUP_ID`).
3. It simplifies all geometry to 2 m in EPSG:32647. The ย.10 areas share these edges, so they match the zoning map.
4. It writes `zoning.geojson` without `id` and `subzone`.
5. `y10()` keeps zone `ย.10`, sorts by centroid longitude, numbers the areas 1 to 13 from the west, and adds `areaM2` and `bbox`.

## Rules and decisions

- Decision 4 and O4: the script copies the BMA values as they are. It does not correct the ย.9 FAR 6 / OSR 5 polygon.
- Decision 42: the 2 m simplification keeps the files small.

## Used by and uses

- Used by: `scripts/data/run_all.sh`, every script that calls `common.areas()`, `src/data/zones.ts`
- Uses: `requests`, `geopandas`
- Test: `scripts/data/tests/test_data.py` covers `normalize_zone` only.

## Limits and known issues

- `areaId` depends on the BMA data. A new BMA release can change the numbers, and `scripts/samples/pick_samples.py` uses `NORTH_AREA = 8`.
- The fetch has no retry.
