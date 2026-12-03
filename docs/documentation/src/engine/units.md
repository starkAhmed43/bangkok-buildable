# src/engine/units.ts
Converts an area in m² to Thai land units (rai, ngan, wah). The Site tab shows plot area in both.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `Rai` | none | Type `{ rai, ngan, wah }`. |
| `toRai` | area in m² | `Rai`. `wah` has one decimal. |

## How it works
1. Convert m² to square wah (1 square wah = 4 m²) in tenths, rounded. Rounding first lets a carry move up to ngan and rai correctly.
2. 1 rai = 4000 tenths, 1 ngan = 1000 tenths.
3. `rai` and `ngan` are whole numbers. `wah` is the rest divided by 10.

## Rules and decisions
- Decision 18: show area in m² and in rai-ngan-wah.
- 1 rai = 400 square wah = 1600 m². 1 ngan = 100 square wah.

## Used by and uses
- Used by: `src/engine/compute.ts` (sets `plotRai` in the result)
- Uses: no other file

## Limits and known issues
- Tested in `src/engine/engine.test.ts`.
