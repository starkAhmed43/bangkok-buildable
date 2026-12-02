# Data pipeline

Run `conda env create -f environment.yml`, then `bash scripts/data/run_all.sh`. Reruns skip finished downloads and queries.

- `zoning.py` exports all BMA zoning polygons. It writes `public/data/zoning.geojson` (simplified to 2 m) and `y10-areas.geojson` (13 ย.10 areas with area and bbox). Both use the same 2 m simplification. The map loads `y10-areas.geojson` first. It loads `zoning.geojson` only for plots outside every ย.10 area.
- `buildings.py` reads Overture buildings for each area plus 1 km, straight from S3 with DuckDB. It sets height from `height`, else floors x 3.2 m, else 9 m. Output goes to `data/cache/buildings.gpkg`.
- `osm.py` downloads the Geofabrik Thailand extract. It writes `data/cache/roads.gpkg`, `public/data/rail.geojson` and `public/data/platforms.geojson`.
- `cells.py` joins buildings and roads into 500 m grid cells (EPSG:32647) in `public/data/cells/`, with `index.json`.
- `sources.py` writes `public/data/SOURCES.json`: Overture release, Geofabrik file date and sha256, BMA fetch date and feature counts.
- Raw downloads go to `data/raw/`, caches to `data/cache/`. Both are not committed.

Sources and licences:
- BMA zoning layer, https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/1. The licence is not stated.
- Overture Maps buildings, https://overturemaps.org. Licence ODbL for the buildings theme. Sources inside carry their own terms.
- OpenStreetMap via Geofabrik, https://download.geofabrik.de/asia/thailand.html. Licence ODbL, credit "OpenStreetMap contributors".

To refresh data, delete the file in `data/raw` or `data/cache` and rerun. The Overture release is the latest one in the STAC index at the first run.

Tests: `pytest scripts/data/tests`.
