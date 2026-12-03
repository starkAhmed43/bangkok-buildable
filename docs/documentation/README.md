# Code documentation

One `.md` file for each code file. The tree mirrors the repo: `src/engine/compute.ts` is described in `src/engine/compute.md`. Tests, golden files, `test-utils.ts` and `rotation.helpers.ts` have no doc. Rules and decisions are in `docs/decisions.md`.

## Folder map

- `src/`: the web app. See the lists below.
- `scripts/data/`: Python data pipeline. Downloads sources and writes `public/data/`.
- `scripts/samples/`: finds the three sample plots.
- `.github/workflows/`: CI and deploy.
- Root config: [vite.config.md](vite.config.md), [playwright.config.md](playwright.config.md), [environment.md](environment.md), [pre-commit-config.md](pre-commit-config.md).
- Not documented here: `public/data/` (generated data), `research/` (source notes), `tests/e2e/` (browser tests), `data/` (raw and cache, not committed).

## Data flow

1. Data scripts ([run_all.md](scripts/data/run_all.md)) download BMA zoning and ordinance areas, Overture buildings, Geofabrik OSM and Google heights. They write GeoJSON and 500 m cell files to `public/data/`. [sources.md](scripts/data/sources.md) records versions in `SOURCES.json`.
2. Loaders in `src/data/` fetch those files in the browser: [cells.md](src/data/cells.md) (buildings and roads), [zones.md](src/data/zones.md) (zoning), [rail.md](src/data/rail.md) (stations), [samples.md](src/data/samples.md) (sample plots), [ordinances.md](src/data/ordinances.md) (special building-control areas, a warning only).
3. The engine ([compute.md](src/engine/compute.md)) runs in a web worker ([worker.md](src/engine/worker.md)). The main thread talks to it through [client.md](src/engine/client.md). It uses the rule values in `src/rules/` and returns the envelope, designs and checks.
4. The UI in `src/ui/` shows the results as panels. The 3D map in `src/map/` draws the envelope, the designs and the shadows with MapLibre and three.js. [MapView.md](src/ui/MapView.md) joins the two.

## Data scripts

- [scripts/data/zoning.md](scripts/data/zoning.md)
- [scripts/data/planned.md](scripts/data/planned.md)
- [scripts/data/ordinances.md](scripts/data/ordinances.md)
- [scripts/data/gob_download.md](scripts/data/gob_download.md)
- [scripts/data/buildings.md](scripts/data/buildings.md)
- [scripts/data/osm.md](scripts/data/osm.md)
- [scripts/data/widths.md](scripts/data/widths.md)
- [scripts/data/gaps.md](scripts/data/gaps.md)
- [scripts/data/cells.md](scripts/data/cells.md)
- [scripts/data/calibration.md](scripts/data/calibration.md)
- [scripts/data/sources.md](scripts/data/sources.md)
- [scripts/data/common.md](scripts/data/common.md)
- [scripts/data/run_all.md](scripts/data/run_all.md)
- Existing: [scripts/data/README.md](../../scripts/data/README.md), [road_calibration.md](../../scripts/data/road_calibration.md)

## Sample scripts

- [scripts/samples/pick_samples.md](scripts/samples/pick_samples.md)
- [scripts/samples/geodata.md](scripts/samples/geodata.md)

## CI and config

- [.github/workflows/ci.md](.github/workflows/ci.md)

## Source files

### src

App entry and shared types.

- [src/App.tsx](src/App.md)
- [src/main.tsx](src/main.md)
- [src/types.ts](src/types.md)

### src/data

Loaders for the files in `public/data/`.

- [src/data/cells.ts](src/data/cells.md)
- [src/data/ordinances.ts](src/data/ordinances.md)
- [src/data/rail.ts](src/data/rail.md)
- [src/data/samples.ts](src/data/samples.md)
- [src/data/zones.ts](src/data/zones.md)

### src/engine

Geometry and rule engine. Runs in a web worker.

- [src/engine/checks.ts](src/engine/checks.md)
- [src/engine/client.ts](src/engine/client.md)
- [src/engine/clip.ts](src/engine/clip.md)
- [src/engine/compute.ts](src/engine/compute.md)
- [src/engine/designs.ts](src/engine/designs.md)
- [src/engine/edits.ts](src/engine/edits.md)
- [src/engine/envelope.ts](src/engine/envelope.md)
- [src/engine/frontage.ts](src/engine/frontage.md)
- [src/engine/geo.ts](src/engine/geo.md)
- [src/engine/plot.ts](src/engine/plot.md)
- [src/engine/rows.ts](src/engine/rows.md)
- [src/engine/shapes.ts](src/engine/shapes.md)
- [src/engine/units.ts](src/engine/units.md)
- [src/engine/whatif.ts](src/engine/whatif.md)
- [src/engine/worker.ts](src/engine/worker.md)

### src/map

3D map layers (MapLibre and three.js).

- [src/map/context3d.ts](src/map/context3d.md)
- [src/map/designMesh.ts](src/map/designMesh.md)
- [src/map/draw.ts](src/map/draw.md)
- [src/map/envelopeMesh.ts](src/map/envelopeMesh.md)
- [src/map/frame.ts](src/map/frame.md)
- [src/map/highlight.ts](src/map/highlight.md)
- [src/map/hoverMesh.ts](src/map/hoverMesh.md)
- [src/map/overlap.ts](src/map/overlap.md)
- [src/map/scene3d.ts](src/map/scene3d.md)
- [src/map/shape.ts](src/map/shape.md)
- [src/map/sun.ts](src/map/sun.md)
- [src/map/threeLayer.ts](src/map/threeLayer.md)

### src/rules

Rule values and formulas for ย.10.

- [src/rules/bonus.ts](src/rules/bonus.md)
- [src/rules/design.ts](src/rules/design.md)
- [src/rules/parking.ts](src/rules/parking.md)
- [src/rules/quotes.ts](src/rules/quotes.md)
- [src/rules/widthSource.ts](src/rules/widthSource.md)
- [src/rules/y10.ts](src/rules/y10.md)

### src/styles

CSS tokens, fonts and app styles.

- [src/styles/app.css](src/styles/app.md)
- [src/styles/fonts.css](src/styles/fonts.md)
- [src/styles/tokens.css](src/styles/tokens.md)

### src/ui

React panels and helpers.

- [src/ui/AboutData.tsx](src/ui/AboutData.md)
- [src/ui/BindingCard.tsx](src/ui/BindingCard.md)
- [src/ui/BonusPanel.tsx](src/ui/BonusPanel.md)
- [src/ui/CheckList.tsx](src/ui/CheckList.md)
- [src/ui/DesignsTab.tsx](src/ui/DesignsTab.md)
- [src/ui/EnvelopeTab.tsx](src/ui/EnvelopeTab.md)
- [src/ui/ErrorBoundary.tsx](src/ui/ErrorBoundary.md)
- [src/ui/Frontages.tsx](src/ui/Frontages.md)
- [src/ui/MapKey.tsx](src/ui/MapKey.md)
- [src/ui/MapView.tsx](src/ui/MapView.md)
- [src/ui/Panel.tsx](src/ui/Panel.md)
- [src/ui/RulesTab.tsx](src/ui/RulesTab.md)
- [src/ui/ShadowControls.tsx](src/ui/ShadowControls.md)
- [src/ui/SiteTab.tsx](src/ui/SiteTab.md)
- [src/ui/format.ts](src/ui/format.md)
- [src/ui/glossary.ts](src/ui/glossary.md)
- [src/ui/hover.ts](src/ui/hover.md)
- [src/ui/mr.ts](src/ui/mr.md)
- [src/ui/parts.tsx](src/ui/parts.md)
- [src/ui/siteData.ts](src/ui/siteData.md)
- [src/ui/tokens.ts](src/ui/tokens.md)
- [src/ui/useDebounced.ts](src/ui/useDebounced.md)
- [src/ui/width.ts](src/ui/width.md)
