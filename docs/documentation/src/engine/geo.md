# src/engine/geo.ts
Plane geometry for the engine: lng/lat to local metres, ring area and centre, ring checks, and ring grouping.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `toLocal` | origin, ring of `LngLat` | Ring in local metres (x east, y north). |
| `toLngLat` | origin, `XY` | `LngLat`. |
| `signedArea`, `area` | ring | Shoelace area in m². Positive for counter-clockwise. `area` is absolute. |
| `centroid` | ring | Area centroid. |
| `scaleAbout` | ring, point, factor | Scaled ring. |
| `normalizeRing` | ring | Open, counter-clockwise ring. Throws on a bad plot. |
| `pointInRing`, `inRing` | point, ring | True if inside (ray casting). |
| `openRing` | ring | Ring without a closing duplicate point. Keeps order. |
| `meanPoint` | ring of `LngLat` | Mean of the corners. The engine origin. |
| `groupRings` | rings | `{ outer, holes }[]`. Counter-clockwise rings are outers. Clockwise rings are holes of the smallest outer that holds one of their points. A hole in no outer is dropped. |

## How it works
1. `toLocal` and `toLngLat` use WGS84 metres per degree at the origin latitude (`metresPerDegree`).
2. `normalizeRing` drops a closing point, then throws for: fewer than 3 points, a spike (three collinear points that double back), a self-crossing (`segmentsTouch` on non-neighbour edges), or area below 1e-6 m². It reverses a clockwise ring.
3. The errors are plain messages, for example "Plot outline crosses itself. Redraw it without crossing lines."

## Rules and decisions
- Decision 18: plot input is a drawn polygon. `normalizeRing` is the validation behind it.
- Edge i of the plot is the segment from corner i to corner i+1 in input order, so compute reads the input ring before `normalizeRing` changes its direction.

## Used by and uses
- Used by: `src/engine/compute.ts`, `src/engine/frontage.ts`, `src/engine/plot.ts`, `src/engine/clip.ts`, `src/engine/shapes.ts`, `src/map/shape.ts`, `src/map/context3d.ts`
- Uses: `src/types.ts`

## Limits and known issues
- Tested by `src/engine/geo.test.ts`.
- `pointInRing` and `inRing` have the same code. One of them could go.
- `normalizeRing` uses exact zero tests for collinear points, so a near-collinear spike passes.
