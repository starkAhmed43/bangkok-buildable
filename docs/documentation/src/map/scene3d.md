# src/map/scene3d.ts
A single entry point for all three.js code. The app loads it with one dynamic import after the first plot exists, so the map and panel show without three.js.

## Inputs and outputs
- Re-exports `buildContextMeshes`, `showDesign`, `showEnvelope`, `showHover` and `threeLayer`.

## How it works
1. `App.tsx` calls `import('./map/scene3d')` when a plot exists.
2. It adds `threeLayer` to the map and keeps the module in state.

## Rules and decisions
- Decision 12: three.js custom layer.
- Decision 42: first load under 1.5 MB gzipped. Lazy loading helps meet it.

## Used by and uses
- Used by: `src/App.tsx`, `src/ui/MapView.tsx` (debug mode)
- Uses: `src/map/context3d.ts`, `designMesh.ts`, `envelopeMesh.ts`, `hoverMesh.ts`, `threeLayer.ts`

## Limits and known issues
- The size test is in `tests/e2e/smoke.spec.ts` ("first load stays under 1.5 MB gzipped").
