# src/data/rail.ts
Finds the nearest open rail platform to a plot and its distance. The Plan's use rules and station bonus need this.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `nearestPlatform` | plot | `Platform` or null: `{ name, geometry, distanceM }` |
| `distanceToPlatformM` | plot, geometry | shortest distance in m. 0 if they touch |
| `platformName` | platform, all platforms | its name, else the name of the nearest station |

## Files loaded
- `public/data/platforms.geojson`: OSM platforms and stations. Each has `name`, `nameEn`, `kind` (station or platform), `status` (operating, construction and so on). Built by `scripts/data/osm.py`.
- `public/data/rail.geojson` is the line layer. `MapView.tsx` loads it, not this file.

## How it works
1. The first call loads the file once. Only `status: operating` items count. A failed load can be retried.
2. For each platform it finds the shortest distance between the plot and the shape. It checks each platform vertex against the plot polygon and each plot corner against the platform.
3. The nearest platform wins. An unnamed platform takes the name of the nearest named station.
4. English name is preferred over Thai.

## Rules and decisions
- Decision 28: platform edges from OSM. Operating lines by default. A 500 m ring.
- Plan ข้อ 17, 36, 37, 54 and O27: the engine uses `distanceM` for the 500 m tests.
- O48: an unnamed platform takes the name of the nearest station.

## Used by and uses
- Used by: `src/ui/siteData.ts`, `src/ui/SiteTab.tsx` (type), `src/App.tsx` (type)
- Uses: `@turf/turf`, `src/types.ts`

## Limits and known issues
- The distance is a straight line, not a walking route.
- The station list in ข้อ 54 is not checked (O27).
- Test: `src/data/rail.test.ts`.
