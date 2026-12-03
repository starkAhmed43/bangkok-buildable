# src/ui/DesignsTab.tsx
The Designs tab. It shows the binding card, one card per concept design with sliders and a floor list, a colour legend, the checklist and the bonus panel.

## Inputs and outputs
- Default export `DesignsTab(props: DesignsProps)`.
- Exported type `DesignsProps`.

| Prop | Meaning |
|---|---|
| `result`, `farLimit` | Engine result and the FAR limit shown on each card (base plus bonus, capped by `FAR_CAP`) |
| `selected`, `onSelect(id)` | The open design |
| `onParam(designId, paramId, value)` | Slider change |
| `onApply`, `bonuses`, `onBonus` | Passed to `BindingCard` and `BonusPanel` |
| `onFailing(floors)` | Floor indexes to draw red in 3D |
| `picked`, `onPick(floor\|null)` | Floor to draw yellow in 3D |

## How it works
1. With no designs it shows "No concept design fits this plot."
2. The open design is `selected`, or the first one.
3. `Card` shows name, pass badge, summary and stats: GFA (m²), floors and height (m), units, FAR against the limit, parking provided against needed.
4. The open design shows a `SliderRow` for each parameter. A slider sends its value 150 ms after the last move (`useDebounced`).
5. `Floors` is a collapsible list. Basements are named B1, B2 from the bottom. Hovering or focusing a floor calls `onPick`.
6. `Checklist` keeps a hover id and a pinned id. With no row chosen, all failing floors go to `onFailing`. A chosen row sends only its own floors. It clears them on unmount.
7. The legend lists the floor-use colours, the core colour and the failing-floor colour from `tokens.ts`.

## Rules and decisions
- Decision 22, 23: three designs per type, adjusted by sliders. Floor colours by use.
- Decision 24: failing rows highlight floors in 3D.

## Used by and uses
- Used by: `src/ui/Panel.tsx` (lazy import)
- Uses: `src/ui/BindingCard.tsx`, `BonusPanel.tsx`, `CheckList.tsx`, `parts.tsx`, `format.ts`, `tokens.ts`, `useDebounced.ts`, `@radix-ui/react-slider`, `@radix-ui/react-collapsible`

## Limits and known issues
- The `Checklist` is keyed by design id and floor count, so its pin resets when the floor count changes.
- Test: `tests/e2e/smoke.spec.ts` ("designs tab shows cards and a checklist").
