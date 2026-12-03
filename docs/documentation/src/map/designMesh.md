# src/map/designMesh.ts
Shows one concept design in 3D, floor by floor.

## Inputs and outputs
- `showDesign(design | null, failing: ReadonlySet<number>, picked: number | null)`. Null removes the design.

## How it works
1. It frees the geometry of the old meshes.
2. For each floor it picks a material. Failing floors are red. The picked floor is yellow. Other floors use the colour of their use. Floors below ground (`z1 <= 0`) are at 25% opacity.
3. It extrudes each ring group (`shapesOf`) from `z0` to `z1` (m) and adds edge lines. Basement lines are faint.
4. A floor with a core gets a grey box, 5 cm taller than the floor. Basements have no core mesh. A core with bad numbers is skipped (`meshable`).
5. It hands the meshes to `threeLayer.setGroup('design', ...)`.

## Rules and decisions
- Decision 23: floor lines, colours by use, core shown.
- Decision 24: the failing part is highlighted in 3D.
- O59: rings that are not finite are skipped.

## Used by and uses
- Used by: `src/map/scene3d.ts`, `src/App.tsx`
- Uses: `src/map/shape.ts`, `src/map/threeLayer.ts`, `src/ui/tokens.ts`, `three`

## Limits and known issues
- The material sets are shared across calls. Only geometry is freed.
- No unit test. `tests/e2e/smoke.spec.ts` covers the Designs tab.
