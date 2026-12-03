# src/engine/checks.ts
Builds one pass/fail row (`Check`) and holds the open-space check for the largest floor. Compute and designs share it, so every checklist row has the same shape.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `EPS` | none | Constant `1e-6`. The tolerance for "at the limit" and for float noise. |
| `check` | `id, label, value, limit, unit, clause, max, note?` | A `Check`. `max` true means the value must stay at or below the limit. |
| `openSpaceLargestFloorCheck` | open space (m²), largest floor (m²) | A `Check` named `open-largest-floor`. The value is a percentage. |

## How it works
1. `check` sets `margin` to `limit - value` when `max` is true, else `value - limit`.
2. A row passes when `margin >= -EPS`.
3. The note is added only when given.
4. `openSpaceLargestFloorCheck` divides open space by the largest floor, times 100, and compares it with 30%.

## Rules and decisions
| Source | Use |
|---|---|
| MR 55 ข้อ 33 | Open space at least 30% of the largest floor (value from `OPEN_SPACE_LARGEST_FLOOR_PCT` in `y10.ts`). |
| Decision 24 | Each row shows value, limit and margin, and cites the clause. |

## Used by and uses
- Used by: `src/engine/compute.ts`, `src/engine/designs.ts`
- Uses: `src/rules/y10.ts`, `src/types.ts`

## Limits and known issues
- No test file of its own. `src/engine/engine.test.ts` and `src/engine/designs.test.ts` cover it through `compute` and `buildDesigns`.
- `openSpaceLargestFloorCheck` divides by the largest floor with no zero guard. Callers always pass a floor above 0.
