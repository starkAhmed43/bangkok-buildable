# src/ui/parts.tsx
Small shared UI pieces: quantities, badges, margins, sections, fact lists, info tips, loading and error states.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `Qty` | value, unit?, digits? | a number with a lighter unit |
| `Badge` | pass | a Pass or Fail mark with an icon |
| `Margin` | check | "+1.2 m spare", "0.8 m over" or "Well within the limit" |
| `Section` | title, children | a titled section (`h2`) |
| `Facts` | rows of [label, value, hint?] | a definition list. A hint adds a `Term` |
| `Term` | th?, meaning?, label | an info button with a tooltip |
| `Skeleton` | lines (4), label | grey loading bars with `role="status"` |
| `Spinner` | label, className? | a busy line with a spinning icon |
| `ErrorBlock` | message, onRetry | an alert with a Try again button |
| `Placeholder` | waiting, text | a skeleton while waiting, else a note |

## How it works
1. `Margin` hides itself for a limit that is not finite, or a limit of 0 with margin 0. It reads "Well within the limit" when the margin is over 10 times the limit.
2. `Term` opens on hover. A click, Space or Enter pins it open. Escape or another press closes it. The tip stays inside the nearest `.tab-body`, so it never covers the tab bar.
3. `Spinner` is silent for screen readers. The panel announces its text once.

## Rules and decisions
- Decision 44: Radix Tooltip and lucide icons.
- Decision 24, O51: margin text.
- Decision 30: the Thai title shows in the tip with `lang="th"`.

## Used by and uses
- Used by: `src/ui/BonusPanel.tsx`, `CheckList.tsx`, `DesignsTab.tsx`, `EnvelopeTab.tsx`, `Panel.tsx`, `RulesTab.tsx`, `SiteTab.tsx`
- Uses: `src/ui/format.ts`, `src/types.ts`, `@radix-ui/react-tooltip`, `lucide-react`

## Limits and known issues
- No unit test. `tests/e2e/smoke.spec.ts` covers them through the tabs.
