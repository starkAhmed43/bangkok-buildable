# scripts/data/cells.py

Joins buildings and roads into 500 m grid cells. The browser loads these cells one by one for the plot area.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `cell_of(x, y)` | EPSG:32647 metres | Cell `(ix, iy)` using floor |
| `cell_key(ix, iy)` | indices | `"ix_iy"` |
| `clean(props)` | dict | Dict without None and NaN, numpy values converted |
| `feature(geom, props)` | geometry, dict | GeoJSON feature at 1e-6 precision |
| `assign(gdf, key, cells)` | table, `"b"` or `"r"`, cell map | Adds each feature to every cell its bbox touches |
| `main()` | none | Builds and writes everything |

Reads `data/cache/roads.gpkg` and `data/cache/buildings.gpkg`. Writes `public/data/cells/<ix>_<iy>.json` (`{b, r}` feature collections), `public/data/cells/index.json` (cell key and lon/lat bbox), and `data/cache/roads-width.gpkg` for `calibration.py`. Time: not stated in the README.

## How it works

1. Keep roads that touch an area bbox + 1 km.
2. `widths.estimate`, then `gaps.gap_p25`, then `widths.apply_gap` give `w`, `ws`, `dc`, `gp`, `wf`.
3. `assign` copies each building and road into every cell it touches.
4. The script deletes the old `cells/` folder and writes one file per cell with compact keys.
5. It prints gzip sizes. It also prints the size of the 9 cells around 100.5588, 13.7354.

## Rules and decisions

- Decision 42: per-plot data under 1 MB gzipped, 500 m cells, short property names.

## Used by and uses

- Used by: `src/data/cells.ts`, `scripts/samples/geodata.py`, `calibration.py`
- Uses: `common.py`, `widths.py`, `gaps.py`
- Test: `scripts/data/tests/test_data.py` (`test_cell_of_uses_floor_for_negative_and_boundary_values`)

## Limits and known issues

- A feature that crosses a cell edge is stored in each cell, so the loader must remove duplicates.
- Cell size and the sample point are fixed in the code.
