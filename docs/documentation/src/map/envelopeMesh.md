# src/map/envelopeMesh.ts
Shows the allowed envelope and the rule planes in 3D.

## Inputs and outputs
- `showEnvelope(result | null, kinds: ReadonlySet<PlaneKind>, faint = false)`. Null removes everything.
- `mergeSlices(slices)`: joins consecutive slices with equal rings into blocks. Type `PlaneKind` (setback, height, clearance).
- `dimPlanes(on)`: fades all rule planes to 5% fill and 15% line, or restores them. `planeGeometry(plane)` and `planeOutlines(plane, material)` are exported for `hoverMesh.ts`.

## How it works
1. It frees old geometry.
2. It merges consecutive slices (`z0` to `z1`, in m) into blocks when every ring has the same vertex count and every vertex is within 1 cm, and the slices touch. It extrudes each block with a blue see-through fill and edge lines. Unless `faint`, it also draws pale lines at each floor level inside a block. With `faint` the fill is nearly clear (4%), the lines are pale and there are no floor lines, so a design shows inside.
3. For each rule plane of a visible kind it triangulates the flat 3D polygon and its holes (`planeGeometry`). It drops the axis where the plane normal is largest, then runs `ShapeUtils.triangulateShape` on the other two. The plane has a 30% fill and a line loop in the kind colour. A plane with holes (the clearance strip) outlines its holes, so the line follows the inner 6 m boundary.
4. It sends blocks to group `envelope` and planes to group `planes`, then sets the layer origin to `result.origin`.

## Rules and decisions
- Decision 21: per-floor slices and a see-through plane for each rule.
- Decision 57: merged blocks with floor lines.
- Decision 58: the clearance plane has holes.
- Colours come from `BRAND` and `PLANE_STYLE` in `src/ui/tokens.ts`.

## Used by and uses
- Used by: `src/map/scene3d.ts`, `src/map/hoverMesh.ts`, `src/App.tsx` (faint when a design shows)
- Uses: `src/map/shape.ts`, `src/map/threeLayer.ts`, `src/ui/tokens.ts`, `three`

## Limits and known issues
- A plane that is not meshable (fewer than 3 points or a bad number) is skipped without a message.
- `mergeSlices` and `planeGeometry` have unit tests (`envelopeMesh.test.ts`). `tests/e2e/smoke.spec.ts` covers rendering.
- The hover highlight of a floor uses the original slices, not the blocks.
