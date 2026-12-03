# src/ui/width.ts
Parses and checks a road width that the user types.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `MIN_WIDTH_M`, `MAX_WIDTH_M` | | 1 and 200 (m) |
| `parseWidth` | text | the number, or null |
| `widthProblem` | text | a message, or null if the width is usable |

## How it works
1. `parseWidth` trims the text, turns the first comma into a point, and accepts only digits with an optional decimal part. "6.5" and "6,5" give 6.5. "abc", "-5" and "1e2" give null.
2. `widthProblem` returns "Enter the width as a number, for example 6.5." for null. It returns a range message for a width below 1 m or above 200 m. The message says the last valid width stays in use.

## Rules and decisions
- O66: a text box with its own parse. Range 1 to 200 m.
- Decision 17: the user can edit the road width.

## Used by and uses
- Used by: `src/ui/Frontages.tsx`
- Uses: nothing.

## Limits and known issues
- Test: `src/ui/width.test.ts`. The e2e road width test is in `tests/e2e/smoke.spec.ts`.
