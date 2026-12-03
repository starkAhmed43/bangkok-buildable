# scripts/data/planned.py

Downloads the BMA planned roads and writes them as one GeoJSON file. The app does not load or show them. The file is kept for later (O24).

## Inputs and outputs

- Source: BMA MapServer layer 4 (`.../BMAGI_Planing/MapServer/4/query`), 136 features at the last run. The licence is not stated. No version pin.
- Raw cache: `data/raw/bma/layer4_<offset>.geojson`.
- Writes `public/data/planned-roads.geojson` with `code`, `name` and the planned width `w` (m). Empty values are dropped.
- Time: not stated in the README. It is a small download.

| Function | Takes | Gives |
|---|---|---|
| `fetch_pages()` | none | Paths of cached pages |
| `num(v)` | any | Float, or None |
| `main()` | none | Writes the file and prints the count |

## How it works

1. `fetch_pages()` pages through the layer in blocks of 1000 and caches each page.
2. `main()` keeps `TPL_CODE`, `TPL_NAME` and `TPL_WIDTH` as `code`, `name` and `w`.
3. It writes one compact FeatureCollection.

## Rules and decisions

- O24 and decision 9: setbacks use today's road width, so planned widths are not merged into `widths.py`.

## Used by and uses

- Used by: `scripts/data/run_all.sh`, `scripts/data/sources.py` (counts and fetch date)
- Uses: `requests`
- Test: none.

## Limits and known issues

- The page loop duplicates `zoning.fetch_pages()`.
