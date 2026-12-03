# src/ui/SiteTab.tsx
The Site tab. The user picks a building type, draws or loads a plot, edits road frontages and sees plot facts, basic checks and notes.

## Inputs and outputs
- Default export `SiteTab(props: SiteProps)`. Exported `TYPES` (the eight building types with labels) and type `SiteProps`.
- `SiteProps` holds the plot, type, zone, warnings, frontages, rail platform, `result`, draw state and the callbacks (`onDraw`, `onClear`, `onSample`, `onFrontages`, `onRetry`, `focusResult`).

## How it works
1. With no plot it shows an intro, draw instructions and the sample plots (open).
2. The building type select, Draw and Clear buttons come next. While drawing, a status line shows.
3. A plot with more than 60 corners shows "too many corners". The count comes from `tooMany`.
4. With a plot but no zone it shows a skeleton while loading, or "outside the zoning map".
5. With a zone it shows the zone name, a road-data failure callout with a retry, `Frontages`, and the nearest open platform with its distance (m).
6. With a result it shows "Plot and limits" (area in m² and rai-ngan-wah, FAR limit, max floor area, minimum open space, floors and height), the "Checks" list and collapsed notes.
7. A sample tapped before the map is ready says "The sample opens when the map is ready."
8. `AboutData` closes the tab.

## Rules and decisions
- Decision 18: area in m² and rai-ngan-wah. Three sample plots.
- Decision 19: frontage edit.
- O55: 60 corner limit (`MAX_VERTICES` from `src/engine/plot.ts`).
- O62, O63: road failure note, queued sample.
- O57: "About the data".

## Used by and uses
- Used by: `src/ui/Panel.tsx`
- Uses: `src/data/samples.ts`, `src/data/rail.ts` (type), `src/engine/plot.ts`, `AboutData.tsx`, `CheckList.tsx`, `Frontages.tsx`, `glossary.ts`, `parts.tsx`, `format.ts`

## Limits and known issues
- `ZONE_NAMES` knows only ย.10. Other zones show the code alone.
- Tests: `tests/e2e/smoke.spec.ts` (sample, plot, too many corners, road width, data sources).
