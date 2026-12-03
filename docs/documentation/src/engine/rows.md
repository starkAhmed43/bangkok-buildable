# src/engine/rows.ts
Builds the rows of the Rules tab. Each row has a title, a value for this plot, a clause, the Thai quote and its English text, and flags for applies and binding.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `Binding` | none | The rules that can bind: `far`, `far-cap`, `setback`, `height`, `side`, `clearance`, `cap`, `osr`, `open-plot`, `open-mr55`. |
| `RowCtx` | none | The values compute passes in: zone, type, FAR, areas, edges, variant, access, drop-plane map, use condition, binding. |
| `buildRows` | `RowCtx` | `RuleRow[]`. |
| `widestSetbackRow` | edges, variant | The id of the setback row (`setback-<i>` or `water-<i>`) on the edge with the widest distance, or undefined. The distance is `stripM` from `envelope.ts`: the strip, the clearance and the side distances. On a tie the road row leads. |

## How it works
1. Rows in order: `far`, `osr`, `pervious`, `open-mr33`, `open-bylaw`, `open-mr55`.
2. One `setback-<i>` row for each road edge. The quote comes from `setbackQuote`, by road width and `covered`. A low building on a road of 6 m or more gets "no setback" and `applies` false.
3. A `height-plane` row, plus a row for the corner and parallel-road rules when an edge lost its plane.
3a. One `water-<i>` row for each water edge. The quote comes from `waterQuote` (3 m channel, 6 m channel, 12 m large water). `binding` follows the `setback` group.
4. `side-rear`, `all-round`, `clearance`, `fire-road`, `access`, `far-cap`. The `fire-road` row (MR 33 ข้อ 3) applies only to the high-rise variant. It says a 6 m clear road all round the building, that the clearance strip leaves room for it, and that the road surface is not checked (decision 52). For the high-rise variant, side and all-round rows say "Replaced by the 6 m clearance".
5. A `use` row from the use condition, or a "no condition" row.
6. A `parking` row. `parkingValue` gives the text by building type.
7. `zoneQuote` keeps the Thai quote but replaces the English text with the zone's own limit when the zone is not ย.10.
8. The `binding` flag comes from `ctx.binding`.

## Rules and decisions
| Source | Use |
|---|---|
| Plan ข้อ 17(1), 17(2) | FAR, OSR, planting rows. |
| MR 33 ข้อ 2, 3, 4, 5, 6 | Access, fire road, clearance, FAR cap, open space. |
| MR 55 ข้อ 33, 41, 42, 44-46, 50 | Open space, road setback, water setback, height plane, side distance. |
| Bylaw 2544 ข้อ 52, 55, 84 | Open space, all-round distance, parking. |
| O46 | Two assumed readings (hotel open space, retail parking) carry a note. |
| O47 | Rules tab shows zone numbers around the ย.10 quotes. |
| O65, O54 | Quote format and wording. |

## Used by and uses
- Used by: `src/engine/compute.ts`; `src/engine/whatif.ts` (type `Binding`)
- Uses: `src/rules/quotes.ts`, `src/rules/y10.ts`, `src/rules/parking.ts`, `src/rules/widthSource.ts`, `src/engine/envelope.ts`, `src/ui/format.ts`, `src/types.ts`

## Limits and known issues
- No test file of its own. `src/engine/engine.test.ts` and `src/engine/golden.test.ts` cover it.
- Imports `num` from `src/ui/format.ts`, so the engine depends on a UI file.
- The non-residential `open-mr55` row says the 10% plot rule "always meets" the 10% largest-floor rule. This is our reading, not a check.
