# scripts/data/run_all.sh

Runs the full data pipeline in order. Reruns are safe because downloads and S3 queries are cached under `data/`.

## How it works

Each step runs as `conda run -n bkk python -I scripts/data/<name>`.

1. `zoning.py`
2. `planned.py`
3. `ordinances.py`
4. `gob_download.py`, only if `data/raw/gob/manifest.json` is missing and `ee.Initialize()` works. Otherwise it prints a skip message.
5. `buildings.py`
6. `osm.py`
7. `cells.py`
8. `calibration.py`
9. `sources.py`

The script stops on the first error (`set -euo pipefail`). Setup and environment variables (`OVERTURE_RELEASE`, `OSM_PBF_URL`) are in `scripts/data/README.md`. Total run time is not stated there.

## Used by and uses

- Used by: a person, from the repo root
- Uses: every script in `scripts/data/`, the conda env in `environment.yml`

## Limits and known issues

- When Earth Engine is skipped, `buildings.py` and `sources.py` still need the Google tiles and manifest. See `gob_download.md`.
