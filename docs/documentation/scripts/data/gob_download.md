# scripts/data/gob_download.py

Downloads Google Open Buildings 2.5D Temporal heights for 2023 as GeoTIFF tiles. `buildings.py` uses them to fill heights that Overture lacks.

## Inputs and outputs

- Source: Earth Engine dataset `GOOGLE/Research/open-buildings-temporal/v1`, band `building_height`, year 2023, mosaic of the year's images. It needs Earth Engine login and a Google Cloud project. The licence is not stated in the repository.
- Writes `data/raw/gob/2023/e<x>_n<y>.tif` (2 m pixels, EPSG:32647, 4 km tiles) and `data/raw/gob/manifest.json` (file, bbox, size, sha256, fetch time).
- Time: not stated in the README. Twelve workers download in parallel. Reruns skip valid tiles.

| Function | Takes | Gives |
|---|---|---|
| `tiles()` | none | South-west corners (m) of 4 km tiles that touch any area bbox + 1 km |
| `valid(f)` | tile path | True if the file is a 2000 x 2000 single-band raster |
| `image()` | none | Earth Engine image for 2023, gaps set to 0 |
| `fetch(img, x, y)` | image, corner | Manifest entry. Downloads the tile if needed, 6 tries with growing waits |
| `main()` | none | Downloads all tiles and writes the manifest |

## How it works

1. `tiles()` builds the grid from the ย.10 areas.
2. `fetch()` asks Earth Engine for a download URL, saves the tile to `.tmp`, renames it, and checks it with `valid()`.
3. `main()` collects the manifest entries.

## Rules and decisions

- Decision 15 and O23: Google height is the third source after Overture height and floor count.

## Used by and uses

- Used by: `scripts/data/run_all.sh` (only if the manifest is missing and Earth Engine is logged in), `buildings.py` (reads the tiles), `sources.py` (reads the manifest)
- Uses: `common.py`, `earthengine-api`, `rasterio`
- Test: none.

## Limits and known issues

- A fresh build without Earth Engine does not reproduce the committed heights.
- The README says heights fall back to 9 m without the tiles. The code does not do this. `buildings.google_heights()` merges an empty tile list and fails, and `sources.py` fails when `manifest.json` is missing. Reported to the primary agent.
