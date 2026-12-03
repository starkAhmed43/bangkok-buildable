# src/ui/BonusPanel.tsx
The "FAR bonus" section of the Designs tab. The user types an amount for each bonus option and the engine reruns.

## Inputs and outputs
- Component `BonusPanel({ result, bonuses, onBonus })`.
- `bonuses` maps option id to amount. `onBonus(id, amount)` reports a change.
- It renders nothing when `result.bonusOptions` is empty.

## How it works
1. For each option it shows the English and Thai title, the clause, and a number input with the unit.
2. `AmountInput` keeps the typed text and sends `max(0, Number(text))` after 300 ms (`useDebounced`).
3. An option that is not available has a disabled input and shows its `reason`. A `note` also shows if present.
4. The footer shows `result.bonusFar` ("Bonus FAR +x, cap 20% of base").

## Rules and decisions
- Decision 27: the bonus panel updates live, capped at 20% of base FAR. The station parking bonus shows only near listed stations.
- Decision 5, O26, O27: the formulas, the cap and the availability rules live in `src/rules/bonus.ts`, not here.

## Used by and uses
- Used by: `src/ui/DesignsTab.tsx`
- Uses: `src/ui/parts.tsx` (`Section`), `src/ui/useDebounced.ts`, `src/ui/format.ts`, `src/types.ts`

## Limits and known issues
- An empty or non-numeric box gives `Number('') = 0`, so it counts as 0. The engine also drops bad amounts (O64).
- No direct test. `src/rules/bonus.test.ts` covers the bonus rules.
