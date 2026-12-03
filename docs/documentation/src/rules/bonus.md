# src/rules/bonus.ts
FAR bonus options of Plan ข้อ 52-57 and the FAR each one adds. The sum stays within 20% of the base FAR.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `BONUS_CAP_PCT`, `BONUS_CAP_CLAUSE` | none | `20` and `'Plan ข้อ 57'`. |
| `BonusCtx` | none | zone, base FAR, plot area, building type, rail distance. |
| `BONUSES` | none | Five specs: `low-income`, `public-space`, `station-parking`, `rain-tank`, `energy`. |
| `BonusResult` | none | `{ options, bonusFar, publicStalls }`. |
| `bonusFor` | `BonusCtx`, chosen `{ id, amount }[]` | `BonusResult`. |

## How it works
1. For each spec, `unavailable(ctx)` gives a reason or null. The option list carries `available` and `reason`.
2. For an available option, add up the chosen amounts (negative amounts count as 0). If the sum is above 0, `gainFar` gives the FAR it adds.
3. The total is capped at 20% of the base FAR.
4. `publicStalls` is the amount chosen for the station bonus, 0 if it does not apply.

| Bonus | Gain | Applies |
|---|---|---|
| Low-income housing, ข้อ 52 | Up to 4 x housing area, over plot area | Any type |
| Public open space, ข้อ 53 | Up to 5 x space | Public buildings in ย.8-ย.10, พ.2-พ.5 |
| Public parking near rail, ข้อ 54 | Up to 30 m² per stall | Public buildings within 500 m of a platform |
| Rain tank, ข้อ 55 | Nothing under 1 m³ per 50 m² of land. At that ratio 5%, in proportion up to 10% of base FAR | Any type |
| Energy saving, ข้อ 56 | Level 1 to 4 gives 5, 10, 15, 20% of base FAR | Any type |

The first three each cap at 20% of base FAR before the total cap. Public buildings are hotel, office, retail and mixed use.

## Rules and decisions
| Source | Use |
|---|---|
| Plan ข้อ 52-57 | Bonus clauses. |
| Decision 5 | "ร้อยละ 20" means 20% of base FAR. |
| Decision 27 | The panel updates live. |
| O26, O27 | Formulas, station list unchecked, public building reading. |

## Used by and uses
- Used by: `src/engine/compute.ts`
- Uses: `src/types.ts`

## Limits and known issues
- Tested by `src/rules/bonus.test.ts`.
- The station bonus counts any rail platform within 500 m. The named station list of ข้อ 54 is not checked.
- The public building reading (hotel, office, retail, mixed) is ours.
- The rain tank formula is our smaller reading. The plan says "in proportion" with no formula.
