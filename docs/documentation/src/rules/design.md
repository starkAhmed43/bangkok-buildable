# src/rules/design.ts
Constants for the concept designs: unit sizes, floor limits, row house rules and floor heights by use. Most values are assumptions, not law.

## Inputs and outputs
| Name | Value or gives |
|---|---|
| `NET_TO_GROSS` | 0.75, net over gross area (assumed). |
| `STALL_M2` | 30 m² gross per stall in a podium or basement (assumed). |
| `MARKET_STALLS_PER_UNIT` | 0.5 stalls per unit. Sizes the basement when the bylaw asks for less. |
| `BASEMENT_FLOOR_M`, `MAX_BASEMENTS` | 3 m, 4 floors. |
| `CORE_SHARE_PCT` | min 12, max 18, default 15. |
| `UNIT_GROSS_M2` | default 45, hotel 40, min 25, max 120. |
| `DETACHED_MAX_FLOORS`, `TOWNHOUSE_MAX_FLOORS`, `SHOPHOUSE_MAX_FLOORS` | 3, 3, 4. |
| `DETACHED_STALLS` | 2 carport stalls. |
| `ROW_STALL_M` | A row stall is 2.5 m wide and 5 m long. |
| `ROW` | Row house rules: unit width 4-6 m, depth 4-16 m, at most 10 units and 40 m per row, 4 m between rows, ground area 30 m² (shophouse) or 24 m² (townhouse), rear yard 3 m or 2 m, corner length 15 m or 60 m. |
| `isTall` | True for types other than detached, townhouse, shophouse. |
| `MAIN_USE` | Main floor use for each building type. |

## How it works
The file holds constants and two small helpers. It has no steps. `designs.ts` and `compute.ts` read the values.

## Rules and decisions
| Source | Use |
|---|---|
| MR 55 ข้อ 1 | Floor limit of a townhouse. |
| MR 55 ข้อ 2-4, 34, 36; bylaw ข้อ 57 | Row house limits. |
| MR 55 ข้อ 46 | Corner length on the narrower road. |
| Decisions 20, 23; O30, O34 | Podium and tower, core share, unit sizes, row rules. |

## Used by and uses
- Used by: `src/engine/compute.ts`, `src/engine/designs.ts`, `src/engine/whatif.ts`
- Uses: `src/types.ts`

## Limits and known issues
- No test file. `src/engine/designs.test.ts` uses these values.
- The unit sizes and ratios are labelled "assumed" in the tool. Unit size comes from listings.
- Row depth stops at 16 m. The legal depth is 24 m, but over 16 m a light well is needed and it is not modelled (O34).
