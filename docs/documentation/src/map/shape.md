# src/map/shape.ts
Helpers that turn engine rings into three.js shapes and extruded solids.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `meshable` | ring | true if it has 3 or more points and all numbers are finite |
| `ringShape` | ring | a `THREE.Shape` |
| `shapesOf` | rings | one shape per outer ring, with holes |
| `solid` | shape, z0, z1, material | an extruded mesh from z0 to z1 (m) that casts and receives shadows |

## How it works
1. `shapesOf` drops rings that are not meshable. `groupRings` (from `src/engine/geo.ts`) sorts them: counter-clockwise rings are outer, clockwise rings are holes.
2. `solid` extrudes by `z1 - z0` and moves the geometry up by `z0`.

## Rules and decisions
- O59: the 3D scene skips rings that are not finite. A NaN would give THREE a NaN radius.

## Used by and uses
- Used by: `src/map/designMesh.ts`, `src/map/envelopeMesh.ts`
- Uses: `src/engine/geo.ts`, `three`

## Limits and known issues
- No unit test.
