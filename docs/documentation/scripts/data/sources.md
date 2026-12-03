# scripts/data/sources.py

Writes `public/data/SOURCES.json`, which records where the data came from, when, and how much there is.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `utc(ts)` | timestamp | Date `YYYY-MM-DD` |
| `sha256(path)` | file | Hex digest |
| `pbf_date()` | none | `(date, origin)`. Uses the Geofabrik Last-Modified header, else the file date |
| `count(path)` | `.gpkg` or `.geojson` | Feature count |
| `main()` | none | Writes and prints the file |

Output fields: `overture.release`, `osm` (file, date, sha256), `google_open_buildings` (dataset, year, scale), `bma`, `bma_planned_roads` and `bma_ordinances` (fetch date from the oldest cached page), and `counts` for zoning, areas, buildings, roads, rail, planned roads, ordinances, platforms and cells. The UI reads it in `src/ui/AboutData.tsx`.

## Rules and decisions

- O57: the "About the data" block names every source.

## Used by and uses

- Used by: `scripts/data/run_all.sh`, `src/ui/AboutData.tsx`
- Uses: `common.py`, `osm.PBF`, caches and outputs of the other scripts
- Test: none.

## Limits and known issues

- It fails if `data/raw/gob/manifest.json` is missing. See `gob_download.md`.
- Any missing earlier output stops it.
