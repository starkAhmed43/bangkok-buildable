# src/rules/parking.ts
Parking stall counts of BMA bylaw 2544 ข้อ 83-85. It gives the stalls a design must provide.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `PARKING_CLAUSE`, `RETAIL_PARKING_READING` | none | Clause text and the note for the retail reading. |
| `CONDO_UNIT_M2` | none | 60 m² net. |
| `LARGE_BUILDING`, `isLargeBuilding` | floor area, height | Over 2,000 m², or 15 m high or more and over 1,000 m². |
| `hotelStalls` | rooms | Stalls by ข้อ 84(2). |
| `ROW_BIG_UNIT_M2`, `rowUnitStalls` | none; unit area (all floors) | 240 m²; stalls for one row unit. |
| `ParkingUse` | none | The use mix: units, row stalls, unit net area, hotel rooms, office, retail, building area, height. |
| `requiredStalls` | type, `ParkingUse` | Stalls the bylaw needs. |

## How it works
1. Each use is counted alone and rounded up.
   - Condo: 1 per unit of 60 m² net or more.
   - Hotel: 10 stalls up to 30 rooms, 1 per 5 rooms up to 100, then 1 per 10 rooms.
   - Office and retail: 1 per 60 m² from 300 m².
   - Mixed: condo plus retail.
   - Townhouse and shophouse: the row stalls. A unit needs 1, or 1 per 120 m² if over 240 m².
   - Detached: none.
2. The uses are added (ข้อ 85).
3. A large building takes the larger of that count and 1 per 120 m² of its area (ข้อ 84(16)).

## Rules and decisions
| Source | Use |
|---|---|
| Bylaw ข้อ 83(3), 84(2), 84(3), 84(6), 84(11), 84(16), 84(18), 85 | Stall rules and rounding. |
| Bylaw ข้อ 5(101) | Large building definition. |
| O31 | Parking readings: net area for the 60 m² test, hotel rooms from gross size, townhouse as shophouse. |
| O46 | General commerce uses ข้อ 84(18), not the department-store rate of ข้อ 84(5). |

## Used by and uses
- Used by: `src/engine/designs.ts`, `src/engine/rows.ts`
- Uses: `src/types.ts`

## Limits and known issues
- Tested by `src/rules/parking.test.ts`.
- The retail rate is an assumed reading (`RETAIL_PARKING_READING`).
- Office area counts all area, not only work rooms (O31).
- Detached houses have no stall rule in the bylaw. The design assumes 2 stalls (`src/rules/design.ts`).
