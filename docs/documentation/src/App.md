# src/App.tsx
The root component. It holds all app state and connects the map, the data loaders, the engine worker, the 3D scene and the panel.

## Inputs and outputs
- Default export `App()`. No props. It renders `<MapView>` (which holds the map key) and `<Panel>` inside `<main className="app">`.

## How it works
1. `changePlot` is the one entry for every plot (drawn, edited, sample, test hook). It simplifies the ring (`simplifyPlot`). More than 60 corners sets `tooMany` and drops the plot. It also resets design parameters. When the corner count changes, it moves the water edges to the new edges (`remapWater`). If a water edge matches no new edge, it sets `waterLost`, and the Site tab shows a note.
2. When the plot or `attempt` changes, it dynamically imports `siteData.ts` and runs `loadSite`. The result goes to `site`. Edits to frontages carry over through `edits`.
3. When `site.zone` exists, it calls `runEngine` with the plot, zone, type, frontages, water edges, rail distance (m), bonuses and design parameters. A stale answer is ignored. The rail note is added to the notes.
4. Errors go through `plainError`. Technical fetch errors become `MAP_DATA_FAILED`. On that error, the browser `online` event retries.
5. After the first plot, it loads `scene3d` and adds the three.js layer. Effects then call `showEnvelope` and `showDesign` (with failing floors and the picked floor). On the Envelope tab the design is hidden (`showDesign(null, ...)`) and the envelope is drawn at full strength. On the other tabs the envelope is faint when a design shows. `tab` follows `Panel` through `onTab`. `kinds` starts as the height plane only.
6. With shadows on, it hides the flat map buildings, loads cells within 400 m, builds context meshes and sets the sun from `sunPosition` at the plot centroid. A build error keeps the flat buildings and sets `shadowError`.
7. Once a result exists for a new plot, it picks `cameraBearing` and frames the plot. A change of sheet height frames it again.
8. Other effects: show the platform ring, hide buildings under the plot, toggle construction rail.
9. `applyWhatIf` applies new frontages or bonuses from a what-if card. A sample tapped before the map is ready is queued and shown on ready.
10. The water edges live in `App` state. `WaterContext.Provider` passes them to `Frontages`. A sample load or a cleared plot clears them and the `waterLost` flag. A new corner count remaps them. Adding a water edge clears `waterLost`.
11. `hover` state holds what the map highlights. `HoverContext.Provider` gives its setter to the panel. An effect calls `showHover(result, hover, plot)`. A new or cleared plot sets it to null. With `?test`, `MapView` shows it in `data-highlight` (`describeHover`).
12. `farLimit` for the Designs tab is the smaller of zone FAR plus bonus FAR and `FAR_CAP`.

## Rules and decisions
- Decision 36: the engine runs in a Web Worker (via `runEngine`). Stale results are dropped.
- Decision 45, O14: the shown result comes from the engine.
- Decision 12, 29: 3D layer and shadows.
- O5: `?test` exposes `__contextMeshes` for tests.
- Decision 54: panel hover shows on the map. Decision 55: map key.
- O55: 60-corner limit. O62: retry on failed load. O63: queued sample. O48, O52: camera and framing.

## Used by and uses
- Used by: `src/main.tsx`
- Uses: `src/data/cells.ts`, `src/engine/client.ts`, `edits.ts`, `plot.ts`, `src/map/frame.ts`, `highlight.ts`, `sun.ts`, `scene3d.ts`, `src/rules/y10.ts`, `src/ui/MapView.tsx`, `Panel.tsx`, `hover.ts`, `siteData.ts`, `tokens.ts`

## Limits and known issues
- One large component with about 25 state values.
- `SHADOW_RADIUS_M` (400) is repeated in `src/map/threeLayer.ts`.
- Several effects carry `biome-ignore` comments for hook dependencies.
- Tests: `tests/e2e/smoke.spec.ts`, `tests/e2e/water.spec.ts` and `tests/e2e/hover.spec.ts`. The engine paths have their own tests in `src/engine/`.
