# scripts/data/common.py

Shared paths, the lon/lat to UTM transforms and the list of ย.10 areas. Most data scripts import it.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `ROOT`, `PUBLIC`, `RAW`, `CACHE` | none | Paths: repo root, `public/data`, `data/raw`, `data/cache` |
| `HEADERS` | none | HTTP `User-Agent` for downloads |
| `_to_utm`, `_to_ll` | lon/lat or metres | EPSG:4326 to EPSG:32647 (UTM 47N) and back |
| `expand_bbox(bbox, metres=1000)` | lon/lat bbox | Bbox grown by `metres` on each side, as (w, s, e, n) |
| `areas()` | none | List of `(areaId, bbox + 1 km)` for each ย.10 area |

## How it works

1. `areas()` reads `public/data/y10-areas.geojson`, which `zoning.py` writes.
2. `expand_bbox` projects the bbox to metres, buffers it by 1 km with mitre joins, and projects it back.

## Used by and uses

- Used by: `scripts/data/buildings.py`, `cells.py`, `calibration.py`, `gob_download.py`, `osm.py`, `sources.py`
- Uses: `public/data/y10-areas.geojson`

## Limits and known issues

- `areas()` fails if `zoning.py` has not run.
- `zoning.py` and `planned.py` define their own `ROOT` and `HEADERS` and do not import this file.
- No test covers this file directly. `scripts/data/tests/test_data.py` uses it through the other scripts.
