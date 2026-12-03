# src/ui/RulesTab.tsx
The Rules tab. It lists every rule the engine found, each with its value, clause and Thai quote.

## Inputs and outputs
- Default export `RulesTab({ result })`. It reads `result.rules`.

## How it works
1. Each rule is a collapsible row. The head shows the title, the Thai title, the value and the clause. A rule that does not apply starts with "Does not apply:". A binding rule gets a "Binding" chip.
2. An info button (`Term`) shows the Thai title and a one-line meaning from `meaningOf(rule.id)`.
3. Opening a row shows the Thai quote and "Our translation".
4. `firstMr` and `spellMr` spell out "Ministerial Regulation (MR)" in the first clause that names it.
5. A row that has a rule plane highlights it on the map on mouse over and on focus (`ruleHover`). These are the road setback rows, the water rows, the height plane row and the clearance row. A setback or water row also marks its edge. Other rows do nothing.

## Rules and decisions
- Decision 24, 30: each row cites the Thai clause. Citations quote Thai with a translation.
- O47: the Thai quote stays exact. Zone-specific text comes from the engine.
- O54: "MR" is spelled out once per tab.
- O65: quotes use Arabic digits. This is in the rule data, not here.

## Used by and uses
- Used by: `src/ui/Panel.tsx`
- Uses: `src/map/highlight.ts`, `src/ui/hover.ts`, `src/ui/glossary.ts`, `src/ui/mr.ts`, `src/ui/parts.tsx`, `@radix-ui/react-collapsible`

## Limits and known issues
- No direct test. `tests/e2e/smoke.spec.ts` opens the tabs. `tests/e2e/hover.spec.ts` tests the hover. `src/rules/y10.test.ts` covers the rule data.
