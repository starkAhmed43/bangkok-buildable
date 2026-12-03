# src/engine/frontage.ts
Finds which plot edges face a road. It matches each edge to the nearest road line that runs along it.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `detectFrontages` | plot (`LngLat[]`), `RoadLine[]` | `RoadFrontage[]`, one per edge that has a road. Edge i = plot corner i to i+1. |

## How it works
1. Open the ring, set the origin to its mean point, convert plot and roads to local metres.
2. Find which side is outside from the ring direction (`outward`).
3. For each edge, test each road segment:
   - It must run within 25 degrees of the edge direction (`MAX_ANGLE_COS`).
   - It must overlap the edge along its length.
   - Its midpoint over the overlap must be 0.5 m inside to at most (road width / 2 + 4 m) outside the edge, and not inside the plot.
4. Sum the overlap per road. A road counts when the overlap is at least the smaller of half the edge or 6 m.
5. The road with the smallest distance wins. Its id, width, width source and name go into the frontage.

## Rules and decisions
- Decision 19: detect frontage edges automatically. Corner plots and several roads work.
- O8: the plot edge stands in for the road boundary. Road width is a right-of-way width (decision 9).

## Used by and uses
- Used by: `src/ui/siteData.ts`
- Uses: `src/engine/geo.ts`, `src/types.ts`

## Limits and known issues
- Tested by `src/engine/frontage.test.ts` and `src/engine/collinear.test.ts`.
- A road drawn through the plot is not handled (O8).
- The 25 degree, 4 m and 6 m limits are tuning values with no law source.
