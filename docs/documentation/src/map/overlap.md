# src/map/overlap.ts
Removes map buildings that sit under the plot and marks buildings next to it as "near".

## Inputs and outputs
- `withoutOverlap(data, plot, turf): FeatureCollection`. `turf` is passed in, so the caller loads it on demand.
- `NEAR_M = 70`: distance (m) that counts as near.

## How it works
1. It builds the plot polygon and its bounding box. The box grows by 70 m (`dx`, `dy` in degrees).
2. Each building gets a bounding box, cached in a `WeakMap`.
3. A building whose box is outside the grown box passes through unchanged.
4. Else, if its box touches the plot box and `booleanIntersects` is true, it is dropped.
5. Any other building is copied with `near: 1`.

## Rules and decisions
- Decision 12: the context buildings come from the data cells.
- O48: map buildings that overlap the plot are hidden.
- O52: buildings within 70 m of the plot draw at 25% opacity. The map layer reads `near`.

## Used by and uses
- Used by: `src/ui/MapView.tsx`, `src/map/context3d.ts` (`NEAR_M`)
- Uses: `src/types.ts`, turf (passed in)

## Limits and known issues
- Test: `src/map/overlap.test.ts`.
- The box margin is in degrees from the south edge latitude, so it is approximate.
