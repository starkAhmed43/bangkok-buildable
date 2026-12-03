# src/rules/widthSource.ts
Text that tells the user where a road width comes from.

## Inputs and outputs
| Name | Gives |
|---|---|
| `WIDTH_SOURCE` | `Record<WidthSrc, string>`: `osm` "from OSM width tag", `lanes` "estimated from lanes", `class` "class default", `gap` "capped by building gap", `user` "your value". |

## Rules and decisions
- Decisions 17, O21, O22: width order is OSM tag, lanes, class default. A building gap caps it. The user can set it.
- O66: a width capped by the building gap shows "capped by building gap".

## Used by and uses
- Used by: `src/engine/rows.ts`, `src/ui/Frontages.tsx`
- Uses: `src/types.ts`

## Limits and known issues
- No test file.
