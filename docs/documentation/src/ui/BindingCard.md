# src/ui/BindingCard.tsx
The card at the top of the Designs tab. It names the rule that limits the design and lists what-if changes with an Apply button.

## Inputs and outputs
- Component `BindingCard({ result, onApply })`.
- `result` is the `EngineResult`. `onApply(whatIf)` runs when the user presses Apply.
- It renders nothing when `result.binding` is empty.

## How it works
1. It shows `binding.title` and `binding.explanation` from the engine.
2. For each what-if it shows the label and the outcome: "passes", "+N m²", or both.
3. Hovering or focusing the card highlights the plane of the binding rule (`ruleHover(binding.ruleId)`), if it has one.
4. Apply calls `onApply`. `App.tsx` then updates frontages or bonuses and the engine runs again.

## Rules and decisions
- Decision 26: a binding-constraint card with 2-3 automatic what-ifs and an Apply button.
- O36, O37, O60: the engine picks the binding rule and the what-ifs. This file only shows them. The gain is the change in GFA of the best passing design.

## Used by and uses
- Used by: `src/ui/DesignsTab.tsx`
- Uses: `src/types.ts` (`EngineResult`, `WhatIf`), `src/ui/format.ts`, `src/ui/hover.ts`, `src/map/highlight.ts`

## Limits and known issues
- No unit test. `tests/e2e/smoke.spec.ts` covers the Designs tab. `src/engine/whatif.test.ts` covers the what-if data.
