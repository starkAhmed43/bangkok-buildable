# src/ui/siteData.ts
Loads everything the app needs about a plot site: zone, roads and rail. It sits in its own file so `App.tsx` loads turf only after a plot exists.

## Inputs and outputs
- `loadSite(plot, previous): Promise<SiteData>`. `previous` is the earlier `Edits` or null.
- `SiteData`: `zone`, `warning`, `detected`, `frontages`, `platform`, `railNote`, `noRoadData`, `roadsFailed`, `edits`.
- `RAIL_FAILED`: "The rail data did not load, so the rail distance is unknown."

## How it works
1. It runs three loads in parallel: `lookupZone`, roads (`loadRoads` and `hasRoadData`) and `nearestPlatform`.
2. A road failure gives no roads, `roadsFailed: true`. A rail failure gives no platform and `railNote`. A zone failure rejects the whole call.
3. `detectFrontages` finds the road edges.
4. If `previous` exists, `applyEdits` carries the user's edits onto the new detection.
5. `deriveEdits` returns the new edit record for the next call.

## Rules and decisions
- Decision 19: automatic frontage detection, with user edits kept.
- O62: a failed road file does not block the zone and rules.
- O6: zone lookup uses a point inside the plot.

## Used by and uses
- Used by: `src/App.tsx` (dynamic import)
- Uses: `src/data/cells.ts`, `src/data/rail.ts`, `src/data/zones.ts`, `src/engine/edits.ts`, `src/engine/frontage.ts`, `src/types.ts`

## Limits and known issues
- A zone fetch error shows to the user as an error. The user can retry.
- No direct test. `src/engine/golden.test.ts` and `tests/e2e/smoke.spec.ts` cover the path.
