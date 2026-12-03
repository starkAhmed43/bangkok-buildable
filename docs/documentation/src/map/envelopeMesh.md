# src/map/envelopeMesh.ts
Shows the allowed envelope and the rule planes in 3D.

## Inputs and outputs
- `showEnvelope(result | null, kinds: ReadonlySet<PlaneKind>, faint = false)`. Null removes everything.
- Type `PlaneKind` (setback, height, clearance).
- `dimPlanes(on)`: fades all rule planes to 5% fill and 15% line, or restores them. `planeGeometry(points)` is exported for `hoverMesh.ts`.

## How it works
1. It frees old geometry.
2. For each envelope slice (`z0` to `z1`, in m) it extrudes the rings with a blue see-through fill and edge lines. With `faint` the fill is nearly clear (4%) and the lines pale, so a design shows inside.
3. For each rule plane of a visible kind it triangulates the flat 3D polygon (`planeGeometry`). It drops the axis where the plane normal is largest, then runs `ShapeUtils.triangulateShape` on the other two. The plane has a 30% fill and a line loop in the kind colour.
4. It sends slices to group `envelope` and planes to group `planes`, then sets the layer origin to `result.origin`.

## Rules and decisions
- Decision 21: per-floor slices and a see-through plane for each rule.
- Colours come from `BRAND` and `PLANE_STYLE` in `src/ui/tokens.ts`.

## Used by and uses
- Used by: `src/map/scene3d.ts`, `src/map/hoverMesh.ts`, `src/App.tsx` (faint when a design shows)
- Uses: `src/map/shape.ts`, `src/map/threeLayer.ts`, `src/ui/tokens.ts`, `three`

## Limits and known issues
- A plane that is not meshable (fewer than 3 points or a bad number) is skipped without a message.
- `planeGeometry` ignores holes.
- No unit test. `tests/e2e/smoke.spec.ts` covers rendering.
