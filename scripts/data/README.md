# Data pipeline

Run `conda env create -f environment.yml`, then `bash scripts/data/run_all.sh`. Reruns skip finished downloads and queries.

- `zoning.py` exports all BMA zoning polygons. It writes `public/data/zoning.geojson` (simplified to 2 m) and `y10-areas.geojson` (13 ย.10 areas with area and bbox). Both use the same 2 m simplification. The map loads `y10-areas.geojson` first. It loads `zoning.geojson` only for plots outside every ย.10 area.
- `gob_download.py` downloads Google Open Buildings 2.5D Temporal heights (2023, 2 m) as GeoTIFF tiles in `data/raw/gob/2023/`. It needs Earth Engine login and a Google Cloud project. Without Earth Engine, the heights fall back to the 9 m default (source 3). A fresh build without it does not reproduce the committed heights. `run_all.sh` runs it only if the tiles are missing and Earth Engine is authenticated.
- `buildings.py` reads Overture buildings for each area plus 1 km, straight from S3 with DuckDB. It reuses the release in `data/cache/overture-release.txt`. Height `h` (m, 1 decimal) and source `s` follow this order: 0 = Overture `height`, 1 = floor count x 3.2 m, 2 = Google 2023 p90, 3 = 9 m default. The Google value is the 90th percentile of non-zero `building_height` pixels whose centres lie inside the footprint (all touched pixels if none do). It counts only with at least one non-zero pixel and a value of 2.5 m or more. Output goes to `data/cache/buildings.gpkg`.
- `osm.py` downloads the Geofabrik Thailand extract. It writes `data/cache/roads.gpkg`, `public/data/rail.geojson` and `public/data/platforms.geojson`. Platforms and stations carry `status`: `construction` if `railway=construction`, a `construction`, `proposed`, `planned`, `disused` or `abandoned` tag, a name or note that says it is not open, or the platform lies within 30 m of construction lines and no operating line. Otherwise `operating`. The app counts only operating platforms for the 500 m test.
- `widths.py` estimates the right-of-way `w` (m, 1 decimal) for every road. `ws` is the source: 0 = OSM `width` tag, 1 = lanes x 3.25 m plus footpaths and shoulders, 2 = class default, 3 = capped by the building gap. Two one-way ways of a major class (motorway to tertiary) with the same name or ref, an angle under 20 degrees and 8-40 m between centrelines form a dual carriageway. Both get `dc: 1` and the outer-edge-to-outer-edge width: centreline gap + (w1 + w2) / 2.
- `gaps.py` measures the gap between buildings on both sides of each road. Every 10 m along the centreline it casts perpendicular rays up to 60 m each way and takes the first Overture footprint hit on each side. The station gap is left + right. A station is skipped when a side hits no building, or when the ray first crosses another road centreline (junction). Bridges and tunnels do not block rays. A way needs at least 3 valid stations. Its `gp` is the 25th percentile of the station gaps (m, 1 decimal). A dual carriageway pair is one corridor: both ways pool their stations, with rays from the mid-line, and share one `gp`. The gap includes front setbacks, so it is an upper bound on the right-of-way.
- `widths.apply_gap` combines `gp` with the estimate. If `w` is above `gp`, `w` becomes `gp` and `ws` is 3. If `gp` is more than 2.5 x `w` on a road that is not a service road, `w` stays and `wf: 1` means the estimate may be too narrow. Roads without a gap keep their estimate.
- `planned.py` exports the BMA planned roads (MapServer layer 4, 136 features) to `public/data/planned-roads.geojson` with `code`, `name` and the planned width `w` (m). They are not merged into the current widths.
- `ordinances.py` exports the BMA building-control ordinance areas (MapServer layer 2) that touch a ย.10 area to `public/data/ordinances.geojson` (5 polygons, 1 m simplified). It keeps one polygon per `BD_CODE`. A table in the script excludes repealed and sign-only ordinances. A new code stops the run. The app only warns about these areas.
- `cells.py` joins buildings and roads into 500 m grid cells (EPSG:32647) in `public/data/cells/`, with `index.json`. It calls `widths.py` and `gaps.py`, and writes `data/cache/roads-width.gpkg` for `calibration.py`. Road properties are `w`, `ws`, `dc`, `gp` and `wf`.
- `calibration.py` writes `road_calibration.md`: estimates for named roads (before and after the gap cap, with the median `gp`) and width coverage per area. The values are unverified.
- `sources.py` writes `public/data/SOURCES.json`: Overture release, Google height dataset, Geofabrik file date and sha256, BMA fetch dates (zoning, planned roads and ordinances) and feature counts.
- Raw downloads go to `data/raw/`, caches to `data/cache/`. Both are not committed.

Road width assumptions (not measured; Thai and Bangkok practice as judged, to be checked). Metres, for a two-way road. One-way ways of motorway to tertiary use half of both values, because they are usually one carriageway of a divided road.

| Class | Default right-of-way | Footpaths and shoulders added to lanes x 3.25 m |
|---|---|---|
| motorway | 24 | 4 |
| trunk, primary | 30 | 6 |
| secondary | 20 | 5 |
| tertiary | 14 | 4 |
| unclassified | 10 | 2 |
| residential (soi) | 8 | 2 |
| service | 6 | 0 |
| motorway and trunk/primary links | 8 | 2 |
| secondary link | 7 | 2 |
| tertiary link | 6 | 2 |
| other | 8 | 2 |

An OSM `width` tag is used as given. Some tags are the carriageway only, so the right-of-way can be wider.

Sources and licences:
- BMA zoning layer, https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/1. The licence is not stated.
- Overture Maps buildings, https://overturemaps.org. Licence ODbL for the buildings theme. Sources inside carry their own terms.
- BMA planned roads layer, https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/4. The licence is not stated.
- BMA building-control ordinance areas, https://cpudgiapp.bangkok.go.th/arcgis/rest/services/GI_Platform/BMAGI_Planing/MapServer/2. The licence is not stated.
- OpenStreetMap via Geofabrik, https://download.geofabrik.de/asia/thailand.html. Licence ODbL, credit "OpenStreetMap contributors".

To refresh data, delete the file in `data/raw` or `data/cache` and rerun. The Overture release is the latest one in the STAC index at the first run.

Environment variables:
- `OVERTURE_RELEASE` pins the Overture release, for example `2026-11-18.0`. Without it, `buildings.py` uses the cached release, or the latest.
- `OSM_PBF_URL` sets the Geofabrik extract, for example a dated `thailand-YYMMDD.osm.pbf`. The default is `thailand-latest.osm.pbf`, which changes every day. `SOURCES.json` records the sha256 of the file used.

Google 2.5D Temporal licence: the repository does not state it. See the dataset terms.

Tests: `pytest scripts/data/tests`.
