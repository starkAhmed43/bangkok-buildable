# src/data/samples.ts
Three hypothetical sample plots. The user loads them from the Site tab.

## Inputs and outputs
- `SAMPLE_PLOTS: SamplePlot[]`. Each has `id`, `name`, `description`, `plot` (ring of [lng, lat]) and `buildingType`.
- Type `SamplePlot`.

## Files loaded
- None. The plots are inline. `scripts/samples/pick_samples.py` finds them from the map data.

## How it works
1. `sukhumvit-corner`: a corner plot at Sukhumvit Road and a soi, near a BTS station. Type: mixed use.
2. `narrow-soi`: a plot on a soi about 6 m wide. Type: condominium.
3. `odd-shape-north`: a concave plot in a northern ย.10 area. Type: townhouse.
4. `App.tsx` sets the building type, clears edits and calls `setPlot`. The normal pipeline then runs.

## Rules and decisions
- Decision 34, O39: three plots, hypothetical, not real parcels.
- O63: a sample tapped before the map is ready waits.

## Used by and uses
- Used by: `src/ui/SiteTab.tsx`, `src/App.tsx`, `src/engine/golden.test.ts`
- Uses: `src/types.ts`

## Limits and known issues
- If the data build changes (road widths, zones), the golden outputs in `src/engine/golden.test.ts` change too.
- Test: `src/engine/golden.test.ts`.
