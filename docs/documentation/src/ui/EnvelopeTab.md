# src/ui/EnvelopeTab.tsx
The Envelope tab. It explains the mode of the envelope, lets the user toggle rule surfaces, hosts the shadow controls and lists the floor slices.

## Inputs and outputs
- Default export `EnvelopeTab({ result, zone, kinds, onKinds, shadows })`. Type `EnvelopeProps`.
- `kinds` is the set of visible plane kinds (setback, height, clearance). `onKinds` replaces it.
- `shadows` is a `ShadowProps` object passed to `ShadowControls`.

## How it works
1. A lead line shows by mode: high-rise, low-rise or none. A zone with FAR 0 shows "This zone allows no private building under the plan."
2. "Rule surfaces" has one checkbox per plane kind, with the colour from `PLANE_STYLE`. `App` starts with only the height plane checked.
3. "Sun and shadows" renders `ShadowControls`.
4. "Floors" shows a table of each envelope slice: floor number, height range (m) and area (m²). The area is the sum of the ring areas of the slice (`ringArea`, shoelace formula). The note gives `envelopeUsableM2`. A mouse over a row, or focus on the button in its floor-number cell ("Show floor N on the map"), highlights that slice on the map. The button does nothing on click. Focus keeps the highlight.

## Rules and decisions
- Decision 21: the envelope is made of per-floor slices with see-through planes.
- Decision 29: date and time slider for shadows.
- O3: FAR 0 zones show "no building rights".
- O54: "MR" is spelled out in the low-rise text.

## Used by and uses
- Used by: `src/ui/Panel.tsx` (kept mounted so Play a day runs on other tabs)
- Uses: `src/ui/ShadowControls.tsx`, `parts.tsx`, `tokens.ts`, `hover.ts`, `src/types.ts`

## Limits and known issues
- `ringArea` sums all rings of a slice with their signs and takes the absolute value. Hole rings reduce the area only if their winding is opposite.
- Test: `tests/e2e/smoke.spec.ts`.
