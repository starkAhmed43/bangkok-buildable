# src/engine/shapes.ts
Geometry helpers for design floors. They work in a plan frame, place footprints inside an envelope slice, lay out house rows and find a core.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `Frame`, `Box` | none | Plan axes (s along the main road edge, t into the plot) and a box in those axes. |
| `at`, `toST`, `rect` | frame, coordinates | Point, (s,t) pair, or rectangle ring. |
| `frameOf` | edges | `{ frame, main }`. Frame along the longest road edge, or the longest edge if none faces a road. |
| `boxOf`, `centreOf` | frame, rings / rings | Box of rings. Centroid of the largest outer ring. |
| `fitTo` | `make(k)`, `within`, target m² | Rings scaled until the part inside `within` is below the target. |
| `shrinkTo` | rings, `within`, target m² | Rings scaled about their centre until below the target. |
| `lShape`, `rectOfArea`, `courtyardOf` | frame and sizes | Footprint rings (L, rectangle, rectangle with a void of a quarter of its area). |
| `rearGap` | frame, plot, rectangle | Smallest gap behind the rectangle to the plot boundary, in m. |
| `padToBox` | frame, box, rectangle | Rectangle with the box-side edges moved out by `PAD_M`. |
| `layoutRows` | frame, box, `within`, options | `RowLayout` (rects, units, longest row) or null. |
| `coreRect` | frame, rings, share % | Core rectangle that fits the floor, or null. |
| `contained` | rings, `within` | `isWithin`. |
| `SAFETY_M2`, `PAD_M` | none | 0.25 m² under the target, and 0.5 m past the envelope box. |

## How it works
1. `fitTo` and `shrinkTo` run up to 6 and 3 shrink steps. They aim at `target - SAFETY_M2`, so mm rounding never pushes a check over its limit.
2. Design rectangles reach `PAD_M` past the envelope box. The clip trims them. This avoids edges that nearly coincide (O58).
3. `layoutRows` places units from one end of the box. A row holds at most `maxUnits` and `maxLenM`. Rows keep `gapM` apart. A row may be 3 mm short of a fit. If the first (corner) unit does not fit, it returns null.
4. `coreRect` needs a core of `share`% of the floor area. It tries the plan frame, then up to 4 wing frames. In each frame it tries the centre, points toward the corners, a 5 x 5 grid, and points 2 m and 4 m in from each edge. Each point is tried with 6 length-to-width ratios.

## Rules and decisions
- Decision 23: core takes 12 to 18% of floor area.
- O43: the core is placed during the search, so L-shaped and concave plots can pass.
- O58: padding, safety area and fit tolerance.
- O34: row layout limits, passed in from `src/rules/design.ts`.

## Used by and uses
- Used by: `src/engine/designs.ts`
- Uses: `src/engine/clip.ts`, `src/engine/envelope.ts`, `src/engine/geo.ts`, `src/types.ts`

## Limits and known issues
- Tested through `src/engine/designs.test.ts` and the `rotation-*.test.ts` files.
- `fitTo` stops after 6 steps. A result may stay above the target in odd shapes. The design then fails its checks.
- The core is a rectangle. A floor with no fitting rectangle fails the core check (O59).
