# src/map/hoverMesh.ts
Draws what the panel points at, on top of the 3D scene.

## Inputs and outputs
- `showHover(result | null, hover | null, plot | null)`. Null removes everything.

## How it works
1. It finds the planes of `result.planes` whose ids are in `hover.planes`.
2. For `hover.edge` it converts the plot edge to local metres (`toLocal` with `result.origin`). It draws a wall 15 m high on the edge and a band 3 m wide on the ground.
3. For each setback plane, when the edge is known, it also draws the ground strip between the plot edge and the setback line.
4. Each plane draws with 60% fill and its outline (`planeOutlines`: the holes when it has any, else the polygon). A setback plane takes the edge colour. Height and clearance planes keep their `PLANE_STYLE` colour.
5. For `hover.slice` it extrudes that envelope slice in yellow, without shadows.
6. All materials have `depthTest: false` and a high `renderOrder`, so nothing hides them. They go to group `hover`, the last group.
7. While a plane shows, `dimPlanes(true)` fades the other planes.

## Rules and decisions
- Decision 54. Road is `BRAND.pick` (yellow). Water is `BRAND.accent` (blue).
- The Terra Draw outline is a MapLibre layer drawn after the 3D layer. A line at ground level on the plot edge would sit under it. The wall and the strip stay visible.

## Used by and uses
- Used by: `src/map/scene3d.ts`, `src/App.tsx`
- Uses: `src/map/envelopeMesh.ts`, `highlight.ts`, `shape.ts`, `threeLayer.ts`, `src/engine/geo.ts`, `src/ui/tokens.ts`, `three`

## Limits and known issues
- A wall seen edge-on is thin. The ground strip and band keep the edge visible from any angle.
- Materials are cached by kind, colour and opacity and live for the whole session, so a hover leaks none. The geometry is freed by `setGroup`.
- No unit test. `tests/e2e/hover.spec.ts` tests the signal. Screenshots check the drawing.
