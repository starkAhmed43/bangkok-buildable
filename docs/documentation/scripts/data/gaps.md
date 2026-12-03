# scripts/data/gaps.py

Measures the gap between the buildings on both sides of each road. `widths.apply_gap` uses it to cap road width.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `stations(line, partner)` | road line (m), optional partner line | List of `(x, y, nx, ny)` every 10 m. With a partner, the point is the mid-line |
| `gap_p25(geoms, partners, building_geoms, no_cross)` | road lines, partner rows, footprints, bridge/tunnel mask | Gap per road (m), NaN if fewer than 3 valid stations |

`_first_hit` is internal. All geometry is in EPSG:32647.

## How it works

1. `stations` places a point every 10 m along the centreline with the left normal.
2. `gap_p25` casts a ray up to 60 m each way and takes the first building hit on each side (STRtree).
3. It also finds the first road centreline the ray crosses. Own way, partner way, bridges and tunnels do not count.
4. A station is valid when both sides hit a building before any other road. The station gap is left + right.
5. A road needs 3 valid stations. Its gap is the 25th percentile. A dual carriageway pair pools both ways and shares one value.

## Rules and decisions

- O7: widths are estimates. This gap limits them from above.

## Used by and uses

- Used by: `scripts/data/cells.py`
- Uses: `shapely`, `numpy`
- Test: `scripts/data/tests/test_data.py` (`test_gap_between_buildings`, `test_gap_skips_junction_and_open_sides`, `test_gap_dual_carriageway_uses_mid_line`)

## Limits and known issues

- The gap includes front setbacks, so it is an upper bound on the right-of-way.
- A road with an open side (no building within 60 m) gets no gap.
