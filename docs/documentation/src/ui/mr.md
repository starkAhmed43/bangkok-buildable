# src/ui/mr.ts
Helpers that spell out "MR" once per list of clauses.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `spellMr` | text | the text with the first "MR" replaced by "Ministerial Regulation (MR)" |
| `firstMr` | string[] | the index of the first text that names an MR, or -1 |

## How it works
1. The caller finds the index with `firstMr`.
2. The row at that index goes through `spellMr`. Other rows keep "MR".

## Rules and decisions
- O54: "Ministerial Regulation (MR)" is spelled out once per tab, in the first clause that names it.

## Used by and uses
- Used by: `src/ui/CheckList.tsx`, `src/ui/RulesTab.tsx`
- Uses: nothing.

## Limits and known issues
- The Envelope tab text spells "Ministerial Regulation (MR)" in its own string. It does not use these helpers.
- No test.
