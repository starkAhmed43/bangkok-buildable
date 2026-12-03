# src/engine/envelope.ts
Builds the legal volume of a building as one slice per floor. It also finds where a wider road replaces a height plane.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `Edge` | none | Type: plot edge `a`, `b`, `len` (m) and its `frontage` or null, and optional `water` (`WaterEdge`). |
| `Group` | none | Rule groups that can be switched off: setback, height, side, clearance, cap, open. |
| `Variant`, `VARIANTS` | none | The five ways to build: `A-low`, `A`, `B15`, `B23`, `C`. |
| `frontSetbackM` | frontage, variant, off? | Setback on a road edge in m. |
| `stripM` | edge, variant, off? | Distance in m from one edge to the building before the height plane. `distances` and `widestSetbackRow` use it. |
| `buildSlices` | plot ring, edges, `EnvelopeOpts` | `FloorSlice[]`. |
| `frontageRuns` | edges, filter?, max turn? | Runs of contiguous edges on one road, as edge indexes. |
| `runLength` | edges, run | Sum of edge lengths in m. |
| `widerRoadGoverns` | edges, shophouse flag | Map of edge index to `'corner'` or `'parallel'` for edges that lose the height plane. |

## How it works
1. A variant has a height limit, side distance, all-round distance and a clearance flag. See the table below.
2. `buildSlices` walks the floor heights from the ground. It stops above `maxM`, above 200 m, at `maxFloors`, or when a slice has under 20 m².
3. For each slice, `distances` gives each plot edge a distance in m:
   - Road edge: the largest of the road setback (`roadSetbackM`), the all-round distance, the 6 m clearance, and the height plane `z1 / 2 - road width`. The plane uses the slice top.
   - Water edge (MR 55 ข้อ 42): the larger of the water setback (`waterSetbackM`: 3, 6 or 12 m) and the distance of an other edge. It is the same on every floor. It has no height plane.
   - Other edge: the larger of the side distance and the all-round distance, or 6 m for a high-rise.
4. Edges with distance above 0 become strips (`band`). `cut` removes them from the plot. A slice reuses the last result when the distances do not change.
5. `widerRoadGoverns` checks each narrower frontage against each wider one. Adjacent edges: a corner, if the narrower run is at most 60 m (15 m for a shophouse). Other edges: parallel roads, if they face each other within 60 m and the wider run is at most 60 m. The whole narrower run then loses its plane.
6. `frontageRuns` joins consecutive edges that are frontages, share a road id and turn by less than the given angle.

| Variant | Height limit | Side / all round | Notes |
|---|---|---|---|
| `A-low` | 8 m, 2 floors | 2 m / 1 m | No road setback strip (not covered) |
| `A` | 9 m | 2 m / 1 m | |
| `B15` | 15 m | 3 m / 1 m | |
| `B23` | just under 23 m | 3 m / 2 m | |
| `C` | 200 m | 3 m / 2 m | 6 m clearance on every edge |

## Rules and decisions
| Source | Use |
|---|---|
| MR 55 ข้อ 41 | Road setback. |
| MR 55 ข้อ 42 | Water setback. Switching the `setback` group off removes it too. |
| MR 55 ข้อ 44-46 | Height plane, and the wider road rule at corners and between parallel roads (O12). |
| MR 55 ข้อ 50, O10, O11 | Side distance from the whole-building height bracket. Every wall has openings. |
| Bylaw ข้อ 55 | All-round distance (O19). |
| MR 33 ข้อ 4 | 6 m clearance for the high-rise variant. |
| O9, O15, O25 | A-low form, 200 m and 20 m² stop rules, variant list. |
| Decision 21 | One Clipper2 slice per floor, one see-through plane per rule. |

## Used by and uses
- Used by: `src/engine/compute.ts`, `src/engine/designs.ts`, `src/engine/rows.ts`, `src/engine/shapes.ts`
- Uses: `src/rules/y10.ts`, `src/engine/clip.ts`, `src/types.ts`

## Limits and known issues
- Tested by `src/engine/envelope.test.ts`.
- Road setback and height plane start at the plot edge, not at the real road boundary (O8).
- The bylaw ข้อ 52(6) front space is not applied (O19).
- Parallel roads use the distance from the narrower edge midpoint to the wider edge line. Edges must face within 25 degrees.
- A basement copies the ground slice (designs), so the water strip also bounds every basement.
