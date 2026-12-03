# src/map/threeLayer.ts
A MapLibre custom layer that draws a three.js scene in the map's GL context. It is one shared instance, `threeLayer`.

## Inputs and outputs
- `threeLayer` (id `3d-objects`, 3D rendering mode).
- `replaceGroup(group, objects)`: swaps the children of a group and frees the old geometry. It does not free materials. Callers share or cache them.
- Type `GroupName`: `envelope`, `planes`, `design`, `context`, `hover`. `hover` is the last group.

| Method | Does |
|---|---|
| `setGroup(name, objects)` | Replaces a group and repaints |
| `setSun(azimuthRad, altitudeRad)` | Places the light 800 m away. Below the horizon the light is off |
| `setShadows(on)` | Turns shadow maps and the ground shadow plane on or off |
| `setOrigin(lngLat)` | Sets the local-metre origin |
| `setObjects`, `addDebugBox` | Debug use |

## How it works
1. The scene has an ambient light (2), a directional sun light (1.2) and a ground plane that shows only shadows at 30% opacity (400 m radius, 2048 px shadow map, `normalBias` 0.6 m). three.js lights do not scale by pi, so a lit roof shows its own colour and a shaded face shows about 60% of it. Every face keeps the ambient part, so none turns darker as the sun climbs.
2. `onAdd` makes a `WebGLRenderer` on the map canvas and GL context.
3. `render` builds a model matrix from the origin: translate to the origin in mercator units, scale metres to mercator (y flipped, z up). It multiplies this by the MapLibre matrix and draws.
4. The shadow map updates only after a change (`shadowsDirty`), not every frame.

## Rules and decisions
- Decision 12: MapLibre with a three.js custom layer.
- Decision 29: shadows follow the sun position.
- Decision 56: the shadow look.

## Used by and uses
- Used by: `src/map/scene3d.ts`, `designMesh.ts`, `envelopeMesh.ts`, `src/App.tsx`, `src/ui/MapView.tsx`
- Uses: `maplibre-gl`, `three`, `src/types.ts`

## Limits and known issues
- The default origin is [100.56, 13.735] until a result sets it.
- Shadows reach 400 m only.
- Debug code (`addDebugBox`, `setObjects`) ships in the bundle. `?debug3d` uses it.
- No unit test. `tests/e2e/smoke.spec.ts` covers shadows.
