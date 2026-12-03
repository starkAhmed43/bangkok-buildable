# src/ui/MapView.tsx
The MapLibre map. It owns the basemap, the zone and rail layers, the context buildings, the drawing tool and the camera. It gives the app one imperative `MapHandle`.

## Inputs and outputs
- Default export `MapView({ onPlot, handle, onReady, highlight? })`. `handle.current` is set when the map loads.
- Constants `STYLE_URL` (OpenFreeMap positron) and `START_CENTER` ([100.56, 13.735]).

| `MapHandle` method | Does |
|---|---|
| `start`, `clear`, `setPlot`, `stop` | Terra Draw control (from `PlotDraw`) |
| `frame(ring, bearing, view?)` | Moves the camera so the plot sits in the free map area |
| `add3d(layer)` | Adds the three.js layer below the `td-` drawing layers |
| `setRing(platform)` | Draws a 500 m ring around a platform |
| `showConstruction(on)` | Adds rail lines under construction |
| `hideUnder(ring)` | Hides map buildings that overlap the plot |
| `showContext(on)` | Shows or hides the flat context buildings |

## How it works
1. It creates the map at zoom 15, flat. It adds the map key (`MapKey`, through a portal) as a control in the bottom right, after the attribution. Attribution is compact. On a phone (width 767 px or less) it sits top right and starts folded.
2. On load it adds the ย.10 areas (`y10-areas.geojson`) as a fill and line.
3. Context buildings come from `getBuildings()` in two extrusion layers: normal, and "near" (`near: 1`) at 25% opacity. `onBuildings` refreshes the source. `withoutOverlap` (loads turf on demand) removes buildings under the plot.
4. After each move that ends at zoom 15 or more, it waits 400 ms and calls `loadView` for the cells within 300 m of the centre.
5. Rail lines (`rail.geojson`) load the first time they are needed. Operating lines show by default, others in grey when construction is on.
6. Terra Draw loads by dynamic import. Handle calls wait for it.
7. `frame` with a bearing calls `cameraFor`, then `easeTo` with pitch 50. With a null bearing it uses `fitBounds`, flat and north up. Padding keeps the plot clear of the panel (400 px) or the phone sheet (capped at the middle height).

## Rules and decisions
- Decision 12, 14: MapLibre with a three.js layer. Basemap tiles are the only live call.
- Decision 28: rail lines and a 500 m ring.
- O48: tilt to 50 degrees, plot at about 30% of free width (60% on a phone), overlapping buildings hidden.
- O52: buildings near the plot are see-through.
- O53: attribution moves on a phone.
- O5: with `?test`, `window.__setPlot` is set once the map is ready. With `?debug3d`, a debug box shows.

## Used by and uses
- Used by: `src/App.tsx`
- Uses: `src/data/cells.ts`, `src/ui/MapKey.tsx`, `src/map/draw.ts`, `frame.ts`, `overlap.ts`, `scene3d.ts`, `src/ui/tokens.ts`, `public/data/y10-areas.geojson`, `public/data/rail.geojson`

## Limits and known issues
- `highlight` is a test signal. With `?test` it becomes the `data-highlight` attribute of the map container. The highlight itself is drawn by `src/map/hoverMesh.ts`. An old MapLibre line layer for it was removed. It sat under the plot outline and the 3D layer.
- The zone colour and fill opacity come from `tokens.ts` (`BRAND.zone`, `ZONE_FILL_OPACITY`). The map key uses the same values. Rail colour and building colours are fixed in this file.
- Drawing and 3D need WebGL. Tests: `tests/e2e/smoke.spec.ts`.
