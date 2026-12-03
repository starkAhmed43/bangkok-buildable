# src/map/context3d.ts
Builds three.js meshes for nearby buildings, so they cast shadows in the shadow view.

## Inputs and outputs
- `buildContextMeshes(buildings, origin, radiusM = 400, plot?): THREE.Object3D[]`.
- `buildings` are GeoJSON features with height `h` (m). `origin` is the scene origin (lng, lat). Meshes use local metres.

## How it works
1. For each polygon it converts the rings to local metres (`toLocal`). It skips a polygon whose first outer point is more than `radiusM` from the origin.
2. It skips a building that overlaps the plot (`booleanIntersects`). Without a plot it skips the building under the origin.
3. It extrudes the outline (with holes) to height `h`, or 10 m if `h` is missing.
4. A building with a corner inside the plot box grown by `NEAR_M` (70 m) uses a material at 25% opacity. Others use a solid grey. All cast and receive shadows.

## Rules and decisions
- Decision 12: nearby buildings are mirrored into three.js so they cast shadows.
- O52: buildings within 70 m of the plot are see-through but still cast shadows.

## Used by and uses
- Used by: `src/map/scene3d.ts`, then `src/App.tsx`
- Uses: `src/engine/geo.ts` (`toLocal`), `src/map/overlap.ts` (`NEAR_M`), `@turf/turf`, `three`

## Limits and known issues
- The radius test uses one point per polygon, not the whole outline.
- The near test is a box test with corners only, as O52 says.
- No unit test. `tests/e2e/smoke.spec.ts` checks that shadow meshes build.
