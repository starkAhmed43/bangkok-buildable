# scripts/data/widths.py

Estimates the right-of-way width of each road from OSM tags, dual carriageway pairs and the gap between buildings.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `own_width(hw, ln, oneway, tag_w)` | road class, lanes, one-way flag, OSM width | `(w, ws)`. `ws` 0 = width tag, 1 = lanes, 2 = class default |
| `pair_gap(a, b)` | two lines (m) | Median centreline gap (8 to 40 m) if they run side by side and parallel, else None |
| `estimate(roads, geoms)` | road table, lines (m) | Table with `w` (m), `ws`, `dc`, `pair` |
| `apply_gap(est, gap, hw)` | estimate, building gap per road, road class | Table with `gp`, `wf`, and `w` capped at the gap |

No download. It writes nothing itself. `cells.py` calls it.

## How it works

1. `own_width` uses the OSM `width` tag as given. Otherwise it uses lanes x 3.25 m plus footpaths and shoulders, or the class default. The class table is in `scripts/data/README.md`.
2. One-way ways of motorway to tertiary use half of both values.
3. `estimate` looks for pairs. Two one-way ways with the same name or ref, an angle under 20 degrees and 8 to 40 m between centrelines form a dual carriageway. Both get `dc = 1` and w = centreline gap + (w1 + w2) / 2.
4. `apply_gap` sets `w = gp` and `ws = 3` when `w` is above `gp`. When `gp` is over 2.5 x `w` on a road that is not a service road, `w` stays and `wf = 1`.

## Rules and decisions

- Decision 9: width means right-of-way, plot line to plot line.
- O7: OSM widths cover under 1% of roads, so most widths are estimates, labelled by `ws`.

## Used by and uses

- Used by: `scripts/data/cells.py`
- Uses: `gaps.py` output (through `cells.py`)
- Test: `scripts/data/tests/test_data.py` (`test_width_from_lanes`, `test_dual_carriageway_pairing`, `test_gap_caps_width_and_flags_narrow`)
- See also: `scripts/data/README.md`, `scripts/data/road_calibration.md`

## Limits and known issues

- Class defaults are assumptions, not measurements. They need a check on site.
- An OSM width tag can be the carriageway only, so the true right-of-way can be wider.
- The gap includes front setbacks, so `gp` is an upper bound.
