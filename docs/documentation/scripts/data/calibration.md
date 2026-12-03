# scripts/data/calibration.py

Writes a report that shows width estimates for 22 named roads and width coverage per area. It helps a person check the estimates.

## Inputs and outputs

- Reads `data/cache/roads-width.gpkg`, which `cells.py` writes.
- Writes `scripts/data/road_calibration.md`. See [that file](../../../../scripts/data/road_calibration.md) and `scripts/data/README.md`.
- Functions: `tags(g)` formats the OSM tags of a road group. `main()` builds both tables.

## How it works

1. For each name in `NAMES` (Sukhumvit, Rama IV, Phetchaburi and others), it filters roads by `ne`.
2. It prints the median `w` before the gap cap, the median gap `gp`, the median final `w`, the range, the counts per `ws`, and the counts of `dc`, capped and `wf`.
3. For each area it prints the share of roads per `ws`, and the share with `dc`, a gap and `wf`.

## Used by and uses

- Used by: `scripts/data/run_all.sh`
- Uses: `common.py`, `roads-width.gpkg`
- Test: none.

## Limits and known issues

- All values are unverified estimates.
- Roads missing from the data are skipped without a message.
