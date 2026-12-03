# src/ui/CheckList.tsx
A list of pass/fail checks. It shows value, limit, margin and the clause for each row. It is used for the plot checks and for each design.

## Inputs and outputs
- Component `CheckList({ checks, bindingId, activeId, onHover, onToggle })`.
- `checks` are `Check` or `DesignCheck` rows. `bindingId` marks the binding row. `activeId` marks the chosen row.
- `onHover(id|null)` and `onToggle(id)` are optional. They make failing rows with floors into buttons.

## How it works
1. `valueText` builds the value. A `shown` string wins. A limit that is not finite reads "No limit applies". A limit of 0 shows the count alone. Otherwise it shows "value / limit" with the unit.
2. Each row shows a Pass/Fail badge, the label, a "Binding" chip, the value, the margin, the clause and an optional note.
3. A failing row that has `failFloors` is a button. Hover, focus and click report the id, so the 3D scene can show those floors. It adds the hint "Select to show the floors in 3D".
4. `firstMr` finds the first clause that names "MR". That clause is written as "Ministerial Regulation (MR)".

## Rules and decisions
- Decision 24: rows show value, limit and margin. The failing part is highlighted in 3D. Each row cites the clause.
- O51: no limit, a limit of 0, and "well within" margins (in `valueText` and `Margin`).
- O54: "MR" is spelled out once per list.

## Used by and uses
- Used by: `src/ui/SiteTab.tsx`, `src/ui/DesignsTab.tsx`
- Uses: `src/ui/parts.tsx` (`Badge`, `Margin`), `src/ui/format.ts`, `src/ui/mr.ts`, `src/types.ts`

## Limits and known issues
- Covered by `tests/e2e/smoke.spec.ts` only.
