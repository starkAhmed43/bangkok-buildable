# scripts/data/ordinances.py

Downloads the BMA building-control ordinance areas that touch a ย.10 area. It writes them as one small GeoJSON file. The app only warns about them. It applies no limit from them.

## Inputs and outputs

- Source: BMA MapServer layer 2 (`.../BMAGI_Planing/MapServer/2/query`), 147 features on 3 Dec 2026. The licence is not stated. Fields: `BD_CODE`, `BD_FULLNAME`, `BD_SHORTNAME`, `BD_SITE`, `BD_URL1`, `OBJECTID`.
- Raw cache: `data/raw/bma/layer2_<offset>.geojson`.
- Needs `public/data/y10-areas.geojson` from `zoning.py`.
- Writes `public/data/ordinances.geojson`: 5 polygons, 51 KB, 15 KB gzipped. Properties: `c` (BD_CODE), `e` (English name), `t` (Thai short title, without its "พ.ศ. …" tail), `y` (year, B.E.).

| Name | Takes | Gives |
|---|---|---|
| `SHOWN` | none | BD_CODE to (English name, year) for each ordinance the app shows |
| `EXCLUDED` | none | BD_CODE to the reason for each ordinance left out |
| `fetch_pages()` | none | Paths of cached pages |
| `select(raw, y10)` | raw layer (WGS84), ย.10 geometry | One polygon per kept BD_CODE, 1 m simplified |
| `main()` | none | Writes the file and prints count and size |

## How it works

1. `fetch_pages()` pages through the layer in blocks of 1000 and caches each page.
2. `select()` keeps the features that intersect a ย.10 area.
3. A code in neither `SHOWN` nor `EXCLUDED` stops the run with a message. A person then decides on it.
4. It drops `EXCLUDED` codes: 3.1 (2502 and 2505 municipal acts and the 2525 use ban, marked repealed by ASA in March 2566) and 7.2 (signs only).
5. It cuts the "พ.ศ. …" tail from the Thai short title, because the panel shows the year once, in B.E.
6. It merges the zones of one ordinance (บริเวณที่ 1, 2 ...) into one polygon, simplifies it to 1 m in EPSG:32647, and rounds to 6 decimals in WGS84.

## Rules and decisions

- The key is `BD_CODE`. It names one ordinance and all its zones carry it. `OBJECTID` is a row id of the service and can change when the BMA republishes the layer.
- The English names and years are ours. The layer `UPDATE_YEAR` is 2564 on every row, so the year comes from the ordinance title. The 2.2 year is 2525, as the short title and ASA say. The full title says 2526.
- We could not read the gazette texts, so no limit number is stored.
- `select()` keeps only the zones that touch ย.10 (`raw.intersects(y10)`). It does not clip them. For the retail ordinance (7.1) this keeps 1 of 4 zones. Inside ย.10 the output matches the raw layer. A plot outside ย.10 (preview mode) may get no warning even when it lies in a control area.
- The decision log entries for this slice are in `docs/decisions.md`.

## Used by and uses

- Used by: `scripts/data/run_all.sh`, `scripts/data/sources.py` (count and fetch date), `src/data/ordinances.ts`
- Uses: `common.py`, `geopandas`, `shapely`, `requests`
- Test: `scripts/data/tests/test_data.py` (`test_ordinances_*`, including the Thai name test).

## Limits and known issues

- The page loop copies `zoning.fetch_pages()`.
- The layer text is data, not checked against the gazette. The ASA "repealed" note for 3.1 is a secondary source.
- A new ordinance that touches ย.10 after a BMA update stops the run until it is added to one of the tables.
