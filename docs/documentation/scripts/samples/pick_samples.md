# scripts/samples/pick_samples.py

Searches the map data for three hypothetical sample plots and prints them as JSON. The plots are illustrations, not real parcels.

## Inputs and outputs

Run `conda run -n bkk python scripts/samples/pick_samples.py`. It prints one JSON object with keys `corner`, `soi` and `odd`. Each has `areaM2`, `buildingShare`, `roadIds` and `plot` (lon/lat ring). A person copies the result into `src/data/samples.ts`. A failed search prints "no candidate" to stderr.

| Function | Takes | Gives |
|---|---|---|
| `corner_plot()` | none | Best parallelogram at a main road and soi junction |
| `soi_plot()` | none | Best rectangle on a soi of 6 m or less |
| `odd_plot()` | none | Best six-corner plot with one concave corner in area 8 |
| `edge_offset(r)` | road | Distance (m) from centreline to road edge. For a divided road, (w - gap to twin) / 2 |
| `twin_side`, `clean`, `platform_gap`, `frames`, `place`, `straight`, `dir_at`, `lnglat` | | Helpers for placing and checking a plot |

## How it works

1. Each finder tries many positions and sizes. Plot edges lie on the road edge.
2. `clean` rejects a plot that leaves its area or comes within a margin of a road it does not face.
3. It keeps plots with building share of 20% or less (`MAX_BLD_SHARE`). The lowest share wins, then the area closest to the target.
4. Corner plot: 2500 to 4000 m², target 3200 m², within 400 m of an operating platform. Soi plot: 800 to 1500 m², target 1100 m². Odd plot: 1500 to 3000 m², target 2200 m².

## Rules and decisions

- Decisions 34, 35 and O39: three hypothetical plots. Corner (mixed use), narrow soi (condo), odd shape (townhouse) in area ย.10-1 on a 6 m road.
- The 400 m platform limit is below the 500 m rule, to cover the metric approximation.

## Used by and uses

- Used by: `src/data/samples.ts` (holds the output), `src/engine/golden.test.ts` (checks the results)
- Uses: `scripts/samples/geodata.py`
- Test: none for the script.

## Limits and known issues

- O39 says the corner plot is on Sukhumvit Road. The code does not check the road name. It takes any road of 16 m or more in the areas, so the result depends on the data.
- `NORTH_AREA = 8` depends on the area numbering from `zoning.py`.
- The search is slow and has no cache.
