#!/usr/bin/env bash
# Run the full data pipeline. Safe to rerun: downloads and S3 queries are cached in data/.
set -euo pipefail
cd "$(dirname "$0")/../.."
run() { conda run --no-capture-output -n bkk python -I "scripts/data/$1"; }
run zoning.py      # needs the network on first run only
run buildings.py
run osm.py
run cells.py
run sources.py    # writes public/data/SOURCES.json
