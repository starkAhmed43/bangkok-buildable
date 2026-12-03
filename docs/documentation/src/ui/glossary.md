# src/ui/glossary.ts
Plain-English meanings for rule terms. They feed the info buttons in the Rules and Site tabs.

## Inputs and outputs
- `FAR_HINT`: text that explains floor area ratio. "8 : 1" means up to 8 times the plot area.
- `meaningOf(ruleId)`: gives the meaning whose prefix matches the start of the rule id, or `undefined`.

## How it works
1. `MEANINGS` is an ordered list of [prefix, text]. The first match wins.
2. `far-cap` comes before `far`, so the cap gets its own text.

## Rules and decisions
- O54: the FAR hint explains "8 : 1" as "up to 8 times the plot area".

## Used by and uses
- Used by: `src/ui/RulesTab.tsx`, `src/ui/SiteTab.tsx`
- Uses: nothing.

## Limits and known issues
- A new rule id needs a matching prefix here, or its info button shows only the Thai title.
- Order matters. A shorter prefix before a longer one hides the longer one. Example: `open` and `osr` are safe, but `far` must stay after `far-cap`.
- No test.
