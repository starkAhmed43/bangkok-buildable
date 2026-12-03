# src/ui/ShadowControls.tsx
The shadow study controls in the Envelope tab: a toggle, a date, a time slider, presets and Play a day.

## Inputs and outputs
- Named export `ShadowControls(props: ShadowProps)`. Exported type `ShadowProps`.
- `on`, `onChange(on)`: shadows on or off.
- `date`, `onDate(d)`: the instant, as a `Date`.
- `lat`, `lng`: sun position point. It defaults to Bangkok (13.75, 100.5). `App.tsx` passes the plot centre.
- `error`: shows a warning when the shadow buildings failed.

## How it works
1. Dates hold the instant. Helpers read and write Bangkok wall-clock parts by adding 7 h (`TZ_MS`).
2. The date box and the time slider (0 to 23:59, 5 min steps) call `onDate`.
3. Nine presets: 21 Mar, 21 Jun and 21 Dec at 09:00, 12:00 and 15:00.
4. Play a day runs the sun from 06:00 to 18:00 in 10 s with `requestAnimationFrame`. It starts at 06:00 if the time is 18:00 or later. A slider or preset move stops it. Turning shadows off stops it.
5. It shows the sun altitude and azimuth (degrees, clockwise from north) from `sunPosition`, or "The sun is below the horizon."

## Rules and decisions
- Decision 29: date and time slider, presets and play-a-day. The sun-hours map is a stretch item.
- O52: the shadow view draws nearby buildings see-through (done in `src/map/`).

## Used by and uses
- Used by: `src/ui/EnvelopeTab.tsx`
- Uses: `src/map/sun.ts`

## Limits and known issues
- Time zone is fixed at UTC+7.
- Tests: `src/map/sun.test.ts` covers the sun maths. `tests/e2e/smoke.spec.ts` covers the shadow build.
