# scripts/data/buildings.py

Reads Overture building footprints around each ย.10 area and gives each one a height and a height source. It writes the building file that `cells.py` and `gaps.py` use.

## Inputs and outputs

- Source: Overture Maps buildings theme, read from S3 (`overturemaps-us-west-2`) with DuckDB. Release `2026-11-18.0` at the last run. Set `OVERTURE_RELEASE` to pin it. Without it the script uses `data/cache/overture-release.txt`, or the latest release in the STAC index. Licence ODbL.
- Also reads the Google tiles in `data/raw/gob/2023/`.
- Writes `data/cache/buildings.gpkg` (EPSG:4326) with `h` (m, 1 decimal), `s` (height source 0 to 3) and `f` (floor count). Writes `data/cache/overture/<release>/<area>.parquet` and `overture-release.txt`.
- Time: not stated in the README. The S3 query runs once per area and is cached.

| Function | Takes | Gives |
|---|---|---|
| `height_rule(height, floors, google=None)` | arrays | `(h, source)`. 0 = Overture height, 1 = floors x 3.2 m, 2 = Google p90 of 2.5 m or more, 3 = 9 m default |
| `google_p90(geoms, arr, origin)` | footprints (m), 2 m raster, top-left corner | 90th percentile of non-zero pixels per footprint, NaN if none |
| `google_heights(geoms_utm)` | footprints | `google_p90` over all merged tiles |
| `latest_release()` | none | Latest Overture release from STAC |
| `fetch(con, release, area, bbox)` | DuckDB, release, area | Cached parquet for the area bbox + 1 km |
| `main()` | none | Writes the GeoPackage and prints source shares |

## How it works

1. `main()` picks the release and fetches one parquet per area.
2. It joins the areas, drops duplicate ids, and projects to EPSG:32647.
3. `google_p90` counts pixels whose centre lies in the footprint. If none do, it uses all touched pixels.
4. `height_rule` applies the source order.
5. It simplifies vertices that are collinear within 0.2 m and writes the file.

## Rules and decisions

- Decision 15 and O23: source order Overture height, floors x 3.2 m, Google 2023 p90, 9 m.
- O7: Overture height covers under 3% of buildings. Every estimate is labelled with `s`.

## Used by and uses

- Used by: `scripts/data/cells.py`, `run_all.sh`
- Uses: `common.py`, `gob_download.py` output, `duckdb`, `rasterio`
- Test: `scripts/data/tests/test_data.py` (`test_height_rule`, `test_height_order_with_google`, `test_google_p90`)

## Limits and known issues

- Without Google tiles the script fails. The README says it falls back to 9 m. See `gob_download.md`.
- DuckDB uses 32 threads. This is fixed in the code.
