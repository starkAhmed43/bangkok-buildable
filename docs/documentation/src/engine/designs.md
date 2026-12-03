# src/engine/designs.ts
Builds the concept designs for one envelope variant. For each design kind it searches a small grid, keeps the best result and checks it. The set of kinds depends on the building type.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `DesignCtx` | none | Everything a design needs: type, plot, envelope slices, variant, FAR, floor area limit, coverage cap, access and use-condition check functions, user params. |
| `buildDesigns` | `DesignCtx` | `Design[]`, one per kind. Empty if the envelope has no floors. |
| `bestDesign` | `Design[]` | The passing design with the most usable area. If none passes, the one with the most. |
| `usableM2` | `Design` | Floor area above ground, parking floors left out. |
| `floorRange` | floor names | Text such as "Floors 9-13 are". |
| `eiaNote` | units, type | The environmental review note for 80 or more homes or hotel rooms, else an empty string. |

Kinds: tall types (condo, hotel, office, retail, mixed) have Slab, Podium and tower, L-shape. Detached has Compact, Wide, Courtyard. Townhouse and shophouse have Row, Row with rear yard, Row with corner unit.

## How it works
1. `buildDesigns` makes a frame and box from the ground slice (`frameOf`, `boxOf`) and a `Geo` object with caches. Equal slices share results.
2. For each kind, `search` tries every grid combination of its parameters (`PSpec.grid`). A value the user set replaces the grid and is clamped to the slider range.
3. Each candidate runs `build` (`tallPlan` or `housePlan`) and `checksOf`. The search assumes the envelope fit is fine and checks the core only for a candidate that passes the rest (`coreFailOf`, O43).
4. `better` ranks candidates: passing first, then more usable area (more than 1 m² apart), then fewer floors, then the first grid value.
5. If nothing passes, `capsOf` gives smaller designs: 10,000 m² (office, retail, mixed), 5,000 m² (retail, mixed), 80 rooms (hotel). The search stops at the first cap that passes (O42).
6. `tallPlan` stacks floors from the ground (`stack`). The last floor may be partial (`shrinkTo`). It sizes basements from the stalls: the fewest floors that fit, up to 4. At the cap it leaves out top floors until stalls fit. Basements take at most half of the floor area limit (O49).
7. `housePlan` makes one house block, or rows of units (`layoutRows`). A corner unit design needs a road on an adjacent edge.
7a. `tallSummary` writes the summary of a tall design. It ends with `eiaNote` when the design has 80 or more homes (condo, mixed use) or hotel rooms (decision 51). The tool does not check the assessment.
8. `finish` turns the plan into a `Design`. It tests each floor with `isWithin` and places the core. It then runs `checksOf` with the real failures.
9. `checksOf` builds the list: FAR, OSR, open space on plot, open space on largest floor (residential), planting, envelope, height, parking, access, use condition, core, and row rules. `bindingOf` names the failing check furthest over its limit, or the tightest passing one.

## Rules and decisions
| Source | Use |
|---|---|
| Plan ข้อ 17(1), 17(2), 54 | FAR, OSR, planting, public parking exemption. |
| MR 33 ข้อ 2, 5, 6 | Access, floor area cap, open space. |
| MR 55 ข้อ 2, 3, 4, 34, 36, 46 | Row house rules. |
| Bylaw ข้อ 84, 85 | Parking (through `src/rules/parking.ts`). |
| Decisions 20, 22, 23, 51 | Podium and tower, three kinds, core. |
| O29-O35, O42-O44, O49, O50, O58, O59 | See decisions.md. |

## Used by and uses
- Used by: `src/engine/compute.ts`, `src/engine/whatif.ts`, `src/engine/rotation.helpers.ts`
- Uses: `src/rules/design.ts`, `src/rules/parking.ts`, `src/rules/y10.ts`, `src/engine/{checks,clip,envelope,shapes}.ts`, `src/ui/format.ts`, `src/types.ts`

## Limits and known issues
- Tested by `src/engine/designs.test.ts`, `src/engine/large-plot.test.ts`, `src/engine/robust.test.ts` and the `rotation-*.test.ts` files.
- Basements count in FAR (O29). If the gazette exempts parking floors, this must change.
- The planting check passes whenever the open space checks pass (O44).
- Row houses over 16 m deep, the front yard of a row off a road, and the 1/8 frontage share are not modelled (O34).
- The search is a small grid, not an optimiser. A better design may exist.
- Imports `count` and `num` from `src/ui/format.ts`, so the engine depends on a UI file.
