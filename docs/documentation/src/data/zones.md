# src/data/zones.ts
Finds the zoning at a plot, with its FAR and OSR.

## Inputs and outputs
- `lookupZone(plot): Promise<{ zone: ZoneInfo | null, warning?: string }>`.
- `loadAreas()`: loads the ย.10 areas file.
- `ZoneInfo`: `zone`, `far`, `osrPct`, `areaId` (or null), `source: 'bma'`.

## Files loaded
- `public/data/y10-areas.geojson` (about 14 KB): the 13 ย.10 areas, with `zone`, `far`, `osrPct`, `areaId`.
- `public/data/zoning.geojson` (about 1 MB): all 607 BMA zoning polygons, with `zone`, `far`, `osrPct`. It loads only when the point is outside every ย.10 area.
- Both are built by `scripts/data/zoning.py`, simplified to 2 m.

## How it works
1. It picks a point inside the plot (`pointOnFeature`).
2. It looks for that point in the ย.10 areas, first by bounding box, then by `booleanPointInPolygon`.
3. If found, it checks every plot corner against the area. A corner outside gives the warning "The plot crosses zones. Rules use the zone at a point inside the plot."
4. If not found, it loads `zoning.geojson` and repeats. A corner with a different zone gives the same warning. No hit gives `zone: null`.
5. Each file loads once. A failed load can be retried and throws `MAP_DATA_FAILED`.

## Rules and decisions
- Decision 4: gazette over BMA data where they differ. The data fixes are not applied here (O4).
- Decision 11, O61: other zones are a preview only.
- O6: zone lookup uses a point inside the plot.
- O3: zones with FAR 0 are handled in the engine and tabs.

## Used by and uses
- Used by: `src/ui/siteData.ts`, `src/engine/golden.test.ts`, `src/engine/collinear.test.ts`
- Uses: `@turf/turf`, `src/data/cells.ts` (`MAP_DATA_FAILED`), `src/types.ts`

## Limits and known issues
- A plot that crosses a zone boundary uses one zone only (O6).
- The BMA data errors (ย.9 FAR 6 / OSR 5, ย.1 link) are not corrected (O4). They affect only the non-ย.10 preview.
- No own unit test. The golden tests call it.
