# scripts/data/osm.py

Extracts roads, rail lines and rail platforms for the ย.10 areas from the Geofabrik Thailand file. It marks platforms that are not open.

## Inputs and outputs

- Source: Geofabrik `thailand-latest.osm.pbf` by default (it changes every day). Set `OSM_PBF_URL` to a dated file such as `thailand-YYMMDD.osm.pbf` to pin it. The file at the last run was dated 2026-12-02. `sources.py` records its sha256. Licence ODbL, credit "OpenStreetMap contributors".
- Raw cache: `data/raw/osm/<file>.osm.pbf` and `.meta.json` (Last-Modified header).
- Writes `data/cache/roads.gpkg` (compact keys: `id`, `n`, `ne`, `ref`, `hw`, `w`, `ln`, `ow`, `br`, `tn`, `ly`), `public/data/rail.geojson` and `public/data/platforms.geojson`.
- Time: not stated in the README. The download is large and runs once.

| Function | Takes | Gives |
|---|---|---|
| `platform_status(tags, on_construction, on_operating)` | OSM tags, two flags | `"construction"` or `"operating"` |
| `download()` | none | Downloads the PBF if missing |
| `width(v)` | OSM width text | Metres, or None |
| `to_int(v)` | text | Leading integer, or None |
| `main()` | none | Reads the PBF once and writes three files |

## How it works

1. `download()` streams the file to `.part` and renames it.
2. `main()` scans nodes and ways with pyosmium. It keeps stations, platforms, rail ways (subway, light_rail, rail, monorail, and construction or proposed lines) and roads that are not in `SKIP_HW` (footways, paths and similar).
3. It keeps only features that touch the union bbox of all areas + 1 km.
4. A platform is `construction` if its tags or name say so, or if it lies within 30 m of construction lines and no operating line.
5. It writes rail and platforms clipped to the bbox.

## Rules and decisions

- Plan ข้อ 36 and 37: the 500 m rail test counts only operating platforms.

## Used by and uses

- Used by: `scripts/data/cells.py`, `sources.py` (imports `PBF`), `src/data/rail.ts`
- Uses: `common.py`, `osmium`, `geopandas`
- Test: `scripts/data/tests/test_data.py` (`test_platform_status`)

## Limits and known issues

- The status text test knows English and Thai wording only.
- The default URL is not reproducible. Pin it for a repeatable build.
