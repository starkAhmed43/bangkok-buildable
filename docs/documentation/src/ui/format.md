# src/ui/format.ts
Small text helpers for numbers, plurals and units.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `num` | number, digits (0) | en-US text with at most `digits` decimals |
| `count` | n, one, many? | "1 floor", "2 floors" |
| `unitFor` | n, unit | the unit in singular for 1 ("floors" to "floor", "stalls" to "stall") |
| `unitText` | n, unit | the unit with a leading space, or "%" with none |

## How it works
1. `num` uses `toLocaleString('en-US')`, so thousands have commas.
2. `unitText` calls `unitFor`, then adds a space unless the unit is "%".

## Used by and uses
- Used by: `src/ui/BindingCard.tsx`, `BonusPanel.tsx`, `CheckList.tsx`, `DesignsTab.tsx`, `Panel.tsx`, `SiteTab.tsx`, `parts.tsx`
- Uses: nothing.

## Limits and known issues
- Only "floors" and "stalls" have a singular form in `unitFor`.
- No unit test. `tests/e2e/smoke.spec.ts` shows the output.
