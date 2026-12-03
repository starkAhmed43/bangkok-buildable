#!/usr/bin/env bash
# Run the full data pipeline. Safe to rerun: downloads and S3 queries are cached in data/.
set -euo pipefail
cd "$(dirname "$0")/../.."
run() { conda run --no-capture-output -n bkk python -I "scripts/data/$1"; }
run zoning.py      # needs the network on first run only
run planned.py
run ordinances.py  # needs y10-areas.geojson from zoning.py
# Optional: Google building heights (needs Earth Engine login). Skipped if tiles exist.
if [ -s data/raw/gob/manifest.json ]; then
  echo "Google height tiles exist, skipping gob_download.py"
elif conda run -n bkk python -I -c "import ee; ee.Initialize()" >/dev/null 2>&1; then
  run gob_download.py
else
  echo "Earth Engine is not authenticated, skipping gob_download.py (heights fall back to 9 m)"
fi
run buildings.py
run osm.py
run cells.py
run calibration.py  # writes scripts/data/road_calibration.md
run sources.py    # writes public/data/SOURCES.json
