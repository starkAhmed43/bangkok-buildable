# src/engine/clip.ts
Polygon operations on Clipper2, with checks on every result. Clipper2 can return a wrong polygon when two edges nearly coincide, so each operation tries again until a result passes a test.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `band` | segment a-b, half-width d | Counter-clockwise strip around the segment. |
| `cut` | plot ring, strips | Plot minus the strips. Outers counter-clockwise, holes clockwise. |
| `intersect` | rings a, rings b | Shared area of two ring sets. |
| `isWithin` | rings a, rings b | True if a lies in b to within 1 cm. Uses no clipping. |
| `ringsArea` | rings | Sum of signed areas in m² (holes subtract). |

## How it works
1. Clipper works on integers, so coordinates scale by 1000 (1 unit = 1 mm). Rings under 0.5 m² are dropped. Corners within 6 mm merge (`dedupe`).
2. `band` makes a strip whose ends reach `d + 4 mm` past the segment. The ends then never lie on the long side of the next strip.
3. `checked` runs a list of attempts and keeps the first result that its `valid` test accepts. If none does, the last result stands.
4. `cut` tries the plain clip, then two inputs shifted by under 2 mm (`NUDGES`), then one strip at a time. A result is valid when its probe points (corners and edge middles) touch the plot, none lies deep inside a strip, and `gridAgrees`.
5. `gridAgrees` tests points on a grid of up to 400 points over the plot. A point more than 1 cm from every edge must lie in the result exactly when it lies in the plot and in no strip. This finds lost area.
6. `intersect` clips separate shapes one at a time (`groupRings`). Attempts: the plain clip, two shifted clips, then a clip against `b` grown by 1 cm. A result is valid when its probe points touch both inputs.
7. `isWithin` probes points every 0.5 m along each edge of `a`, and checks that no corner of `b` sticks into `a`. Non-finite input gives false.

## Rules and decisions
- Decision 21: envelope is per-floor Clipper2 slices.
- O20: concave corners get square joins. Each strip has square ends.
- O58: clip results are checked and retried. Whether a floor lies in its slice uses `isWithin` with 1 cm tolerance.

## Used by and uses
- Used by: `src/engine/compute.ts`, `src/engine/envelope.ts`, `src/engine/shapes.ts`, `src/engine/designs.ts`
- Uses: `clipper2-js`, `src/engine/geo.ts`, `src/types.ts`

## Limits and known issues
- Tested by `src/engine/clip.test.ts`, `src/engine/robust.test.ts`, `src/engine/collinear.test.ts` and the `rotation-*.test.ts` files.
- If every attempt fails the test, the last result is returned with no error.
- Concave inner corners lose up to 0.9 m² compared with a round cut (O20).
