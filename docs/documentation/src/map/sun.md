# src/map/sun.ts
Sun position for the shadow study.

## Inputs and outputs
- `sunPosition(date, lat, lng): { azimuthRad, altitudeRad }`. Azimuth runs clockwise from north.
- `bangkokAt(now, hour): Date`: the instant at `hour` o'clock Bangkok time (UTC+7) on the Bangkok calendar day of `now`.

## How it works
1. It computes the Julian date and the sun's mean longitude, anomaly and equation of centre (NOAA low-precision formulas).
2. It finds declination and the equation of time (min).
3. True solar time comes from UTC minutes, the equation of time and 4 min per degree of longitude. This gives the hour angle.
4. It finds altitude from latitude, declination and hour angle. Azimuth comes from the east and north parts of the sun direction.

## Used by and uses
- Used by: `src/App.tsx`, `src/ui/ShadowControls.tsx`
- Uses: nothing.

## Limits and known issues
- Low-precision formulas. There is no refraction correction.
- Test: `src/map/sun.test.ts`.
