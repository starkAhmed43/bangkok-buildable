# src/engine/compute.ts
The engine entry point. It turns an `EngineInput` (plot, zone, building type, frontages, bonuses, design values) into an `EngineResult`: envelope, checks, rule rows, designs, bonus options, what-ifs and the binding card. It is pure TypeScript, so tests call it directly.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `compute` | `EngineInput`, `withWhatIfs = true` | `EngineResult`. Throws a plain message for a bad plot. |
| `accessOf` | edges, floor area (m²) | `{ frontM, roadM, widthM }` for MR 33 ข้อ 2. |
| `TOO_LARGE` | none | Error text for a plot of 1 km² or more, or wider than 2 km. |
| `openSpaceLargestFloorCheck` | re-export from `checks.ts` | |

## How it works
1. Reject a plot with a corner that is not a number, a span above 2000 m, or area above 1,000,000 m². Make local metres around the mean point. `normalizeRing` validates the ring. `cleanInput` drops bad frontages, bad water edges, bonus amounts and rail distance, and adds a note (O64). A water edge is bad when its edge is not a whole number of an existing edge, or when a channel width is not a number above 0. The last entry for an edge wins.
2. A zone with FAR 0 returns a result with a "Building rights" check and mode `none` (O3).
3. `bonusFor` gives the bonus FAR. Effective FAR = min(base + bonus, 10) (O28). `tFar` = FAR x plot area.
4. Drop any road frontage on a water edge, with a note: the water setback wins and the edge has no road setback or height plane. Build `Edge`s (with `frontage` and `water`) and `widerRoadGoverns`.
5. Block estimate: floors and height of a mass on the whole plot. This sets `bigNeeded` (23 m or more, or 10,000 m² or more). A house type is never big (O40). `accessCapM2` is 0 when access fails, 30,000 m² when the plot passes at 10 m only, else `tFar` (O41).
6. Variants: `A-low` (not for covered types), `A`, `B15`, `B23` (not for houses), `C` (only if access passes). Houses get a floor cap (3, 3, 4).
7. `evaluateAll` builds the envelope and fills a mass for each variant (`fillMass`). Each floor is the smaller of the slice and the coverage cap. Coverage cap = the smallest of the plot minus its open space share (30% residential, 10% other), plot / 1.3 (residential) and plot minus OSR x limit (O16).
8. `chooseVariant` builds designs only for variants within 0.5% of the largest mass, and for the best variant below 23 m. It shows the variant whose best passing design has the most usable floor area. A tie goes to the taller envelope. With no passing design, the best of any kind decides (O14, decision 45).
9. Binding rule: switch off each group in turn (`evaluate`) and take the one that adds the most floor area. If the design already reaches the FAR limit, FAR binds (O17, O45).
10. Checks on the envelope mass: FAR, OSR, open space on plot, open space on largest floor (residential), access (only for 23 m or more, or 10,000 m² or more, O38) and use condition (`landUseCheck`).
11. Notes, `buildPlanes` (setback, height and clearance planes; a water edge gets a setback plane and no height plane; the clearance plane is the plot ring at z = 0 with every inner 6 m ring as a hole, decision 58), `buildRows`, what-ifs and `bindingCard` (it also gets `widestSetbackRow`, so a water edge can lead the card).

## Rules and decisions
| Source | Use |
|---|---|
| Plan ข้อ 17, 36, 37 | FAR, OSR, use conditions, rail test. |
| Plan ข้อ 51-57 | Bonus FAR through `bonusFor`. |
| MR 33 ข้อ 2, 4, 5, 6 | Access, clearance, FAR cap, open space. |
| MR 55 ข้อ 33, 41, 42, 50 | Open space, road setback, water setback, side distance. |
| Decision 45; O14, O16, O17 | Variant choice, mass, binding rule. |
| Decision 58 | The clearance plane is the 6 m strip (plot minus inner rings). |
| O3, O9, O25, O28, O38-O41, O45, O49, O55, O64 | See decisions.md. |

## Used by and uses
- Used by: `src/engine/worker.ts`, `src/engine/rotation.helpers.ts`; what-ifs call `compute` again with `withWhatIfs = false`
- Uses: `src/rules/*` (`bonus`, `design`, `y10`), `src/engine/{checks,clip,designs,envelope,geo,rows,units,whatif}.ts`, `src/ui/format.ts`, `src/types.ts`

## Limits and known issues
- Tested by `src/engine/engine.test.ts`, `src/engine/golden.test.ts`, `src/engine/large-plot.test.ts` and `src/engine/robust.test.ts`.
- The joining-road test of MR 33 ข้อ 2 is not done. The check says "not checked" (O13).
- The result of the mass has no basements. A design can differ from the envelope mass (O29, O45).
- Imports `num` from `src/ui/format.ts`, so the engine depends on a UI file.
- Each plot runs the engine several times (variants, group switch-off, what-ifs). The 20 s timeout in `client.ts` guards it.
