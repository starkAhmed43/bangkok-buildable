# src/types.ts
Shared types for the engine and the UI. They define what goes into the engine and what comes back.

## Inputs and outputs
| Type | Meaning |
|---|---|
| `LngLat`, `XY` | `[lng, lat]` and local metres (x east, y north, origin = `EngineResult.origin`). |
| `BuildingType` | `condo`, `hotel`, `office`, `retail`, `mixed`, `detached`, `townhouse`, `shophouse`. |
| `ZoneInfo` | Zone name, FAR, OSR %, BMA area id, source `'bma'`. |
| `WidthSrc` | Where a road width comes from: `osm`, `lanes`, `class`, `gap`, `user`. |
| `RoadLine` | A road: id, name, width in m, width source, line coordinates. |
| `RoadFrontage` | A plot edge on a road. Edge i = plot corner i to i+1, in input order. |
| `WaterEdge` | A plot edge along public water (MR 55 ข้อ 42): edge index, and `kind` `'channel'` with `widthM`, or `'large'`. |
| `EngineInput` | Request: id, plot, zone, building type, frontages, optional `waterEdges`, rail distance, bonuses, design values. |
| `EngineResult` | Reply: plot area and rai, FAR floor area, envelope slices and area, open space, height and floors, checks, notes, rule rows, planes, mode, designs, bonus options, what-ifs, binding card. |
| `Check`, `DesignCheck` | One pass/fail row: value, limit, unit, margin, clause, note, optional `shown` text. `DesignCheck` adds `failFloors`. |
| `FloorSlice`, `DesignFloor`, `FloorUse` | Floor rings with heights. A design floor adds use, area and core. |
| `Design`, `DesignParam` | A concept design: kind, summary, sliders, floors, metrics, checks, pass, binding check. |
| `BonusOption`, `WhatIf` | A FAR bonus option, and a change the user can apply. |
| `RuleRow`, `RulePlane` | A Rules tab row, and a see-through plane (setback, height, clearance) in local metres. A plane can have `holes`: the clearance plane is the plot ring with the inner 6 m rings as holes. |

## Rules and decisions
- Decision 36: the request and reply cross the worker boundary, so the types hold plain data.
- Decision 24: `Check` carries value, limit, margin and clause.
- O51: `shown` replaces "value / limit" when that would mislead.
- `waterEdges` is optional, so callers and golden tests that omit it are unchanged.
- `envelopeMode` is `high-rise`, `low-rise` or `none` (O14).

## Used by and uses
- Used by: about 64 files in `src/` (engine, rules, data, map, UI).
- Uses: no other file

## Limits and known issues
- No test file. The compiler checks it (`tsc` in the pre-commit hook).
- `EngineResult.binding` is null when no design exists.
- `ZoneInfo.source` allows only `'bma'`.
