# src/ui/hover.ts
The link between panel rows and the map highlight.

## Inputs and outputs
- `HoverContext`: a context that holds `setHover(hover | null)`. `App.tsx` provides it.
- `useHoverProps()`: returns `{ set, props }`. `props(hover)` gives `onPointerEnter`, `onPointerLeave`, `onFocus` and `onBlur` handlers. A null hover gives no props.

## How it works
1. A row spreads `props(hover)` on its element. Mouse over and focus set the highlight. Leave and blur clear it. Pointer handlers react only when `pointerType` is `mouse`. A mouse leave does nothing while `document.activeElement` is inside the row.
2. A focus event bubbles, so a button or input inside the row sets the highlight.
3. `Panel.tsx` clears the highlight on a tab change. `App.tsx` clears it when the plot changes.

## Rules and decisions
- Decision 54.

## Used by and uses
- Used by: `src/App.tsx`, `src/ui/Panel.tsx`, `Frontages.tsx`, `RulesTab.tsx`, `BindingCard.tsx`, `EnvelopeTab.tsx`
- Uses: `src/map/highlight.ts`, `react`

## Limits and known issues
- On a phone there is no hover. Focus covers touch and keyboard.
- No unit test. `tests/e2e/hover.spec.ts` covers it, including the touch pointer case.
