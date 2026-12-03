# src/engine/edits.ts
Keeps the user's frontage changes, and water edges, when the plot changes. It records what the user set or removed, then replays those changes on a fresh road detection.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `Edits` | none | Type: `plot`, `set` (user frontages), `removed` (detected edges now gone). |
| `deriveEdits` | plot, detected frontages, current frontages | `Edits`. `set` holds frontages with `widthSrc === 'user'`. `removed` holds detected edges missing from the current list. |
| `remapWater` | old plot, water edges, new plot | Water edges on the new plot. A new edge gets the water of an old edge when both ends of one lie within 3 m of the other. A new edge under 3 m long also needs half the old length. A corner added on a water edge gives water to both new edges, however far the user drags it. A corner removed gives water to a new edge that shares an end with the old edge and runs within 25° of it. An edge with no match is dropped. |
| `applyEdits` | `Edits`, new detection, new plot | A frontage list sorted by edge index. |

## How it works
1. `deriveEdits` compares the detected list with the current list.
2. `applyEdits` finds a match for each change in this order: same road id and same edge, same road id, or same edge index when both ends of the edge moved less than 3 m (`barelyMoved`). A match by edge index needs the same corner count.
3. Each removed change deletes its match from the detection.
4. Each set change copies the user width onto its match and marks it `user`. A match is used once.
5. A set change with no road id and no match is added when its edge barely moved.
6. `remapWater` runs when the corner count changes. Water has no road id to follow, so it follows the geometry. With the same corner count, `App` keeps the water edges by index.

## Rules and decisions
- Decision 19: the user can adjust the detected frontages.
- Decision 17: the user can edit road width.

## Used by and uses
- Used by: `src/App.tsx`, `src/ui/siteData.ts`
- Uses: `src/types.ts`

## Limits and known issues
- Tested by `src/engine/edits.test.ts`.
- The 25° and 3 m values in `remapWater` are our choice, not a rule.
- The metre conversion in `metres` is a flat approximation (111320 and 110574 m per degree). It is good enough for the 3 m test.
- A removed edge with no road id and a moved edge is not tracked.
