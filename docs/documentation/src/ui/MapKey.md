# src/ui/MapKey.tsx
A small key on the map. It says what the brown zone shading means and how to turn or tilt the view.

## Inputs and outputs
- Default export `MapKey()`. No props. `MapView.tsx` renders it.

## How it works
1. Line 1 has a swatch and the text "Zone ย.10 (very high density residential): checked in full". The swatch is a 20 by 10 px strip with a solid `--zone` border and a 30% `--zone` fill. The swatch has no text, so the line carries the meaning.
2. Line 2 is muted. It has two spans. "Control + drag to turn or tilt the view" shows by default. "Two fingers to turn or tilt" shows under `@media (pointer: coarse)`.
3. `MapView.tsx` renders the key in a portal inside a MapLibre control in the bottom right container. The control is added after the attribution, so MapLibre stacks the key above it and they never overlap. On a phone (767 px or less) the container sits above the sheet at its low height and the key fits 320 px. At the middle and full sheet heights `.app:has(.panel:not([data-sheet="peek"]))` hides it.
4. `pointer-events: none` lets the map take drags under the key.

## Rules and decisions
- Decision 55.

## Used by and uses
- Used by: `src/ui/MapView.tsx`
- Uses: `src/styles/app.css` (`.map-key`), `src/ui/tokens.ts` (through CSS variables)

## Limits and known issues
- The key sits at the right, not the left, because the attribution is in the bottom right container.
- Tests: `tests/e2e/hover.spec.ts` (text, hidden above the peek height), `tests/e2e/smoke.spec.ts` (axe).
