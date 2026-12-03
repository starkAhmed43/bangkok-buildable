# src/engine/whatif.ts
Writes the binding card and the what-if changes. The card names the rule that limits the best design. What-ifs rerun the engine on a changed input.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `bindingCard` | binding, rule rows, best design, FAR floor area, envelope floor area, type, widest setback row id (optional) | `{ ruleId, title, explanation }`. |
| `whatIfs` | input, best design, plot area, `run` | Up to 3 `WhatIf` objects. |

## How it works
`bindingCard` picks the first case that applies:
1. The best design fails. Lead with its first two failing checks (`failSentence`).
2. A house design has its floor limit (3 floors, 4 for a shophouse) and holds under 90% of the smaller of FAR area and envelope area. Name the floor limit.
3. Parking binds at 4 basement floors and the design is short. Say so and suggest podium parking or larger units.
4. The design is short and has a tightest check. Name that check.
5. Otherwise name the envelope rule from the rows, with the `LEAD` sentence for it. When the setback binds, the row with the widest strip leads (`widestSetbackRow`). We use the widest strip instead of the floor area each edge removes, which would need one envelope run per edge. A water row gives "The water setback takes the most floor area".

`whatIfs` builds up to three changes:
1. The next road width from 10, 12, 16, 20, 30 m. It skips a road on an edge that is also a water edge. It targets the widest road if a use or access check fails or binds, otherwise the narrowest road. A failing use condition skips widths below its need.
2. Energy bonus at level 4.
3. Rain tank of twice the required volume.
4. Each change runs `run` (which is `compute` without what-ifs). It stays if the best design passes and either it fixes a failing result or adds floor area above ground.
5. Gain is the change in GFA of the best design, rounded. The list puts fixes first, then sorts by gain.

## Rules and decisions
| Decision | Use |
|---|---|
| Decision 26 | Binding card with 2-3 what-ifs and an Apply button. |
| O36 | Card order. |
| O37 | What-if rules. It never changes the building type. |
| O60 | Gain matches the result after Apply. |
| O17, O45 | The binding value comes from compute. |

## Used by and uses
- Used by: `src/engine/compute.ts`
- Uses: `src/engine/designs.ts` (`bestDesign`), `src/engine/rows.ts` (type `Binding`), `src/rules/design.ts`, `src/ui/format.ts`, `src/types.ts`

## Limits and known issues
- Tested by `src/engine/whatif.test.ts`.
- Imports `num` from `src/ui/format.ts`, so the engine depends on a UI file.
- Each what-if runs the full engine, so up to 3 more runs per request.
