# src/map/frame.ts
Camera maths. It picks a view direction and a zoom so the plot and its envelope sit in the free part of the map.

## Inputs and outputs

| Name | Takes | Gives |
|---|---|---|
| `frontBearing` | ring, frontages | compass bearing (deg) of a camera that looks at the plot from its widest frontage. 0 if none |
| `cameraBearing` | ring, frontages, buildings | the best of three bearings: front, front +90, front -90 |
| `cameraFor` | ring, freeWidthPx, share, bearing, fit? | `{ center, zoom }` |
| `MAX_FRAME_ZOOM` 18.5, `MAX_TILT_ZOOM` 18.2, `FRAME_PITCH` 50 | | constants |

## How it works
1. `frontBearing` takes the widest frontage. The look direction runs from the middle of that edge toward the plot centroid.
2. `cameraBearing` sums building heights (m) inside a 60 m, 90-degree cone behind the plot for each candidate bearing. It takes the bearing with the least. Buildings inside the plot are ignored. Missing heights count as 10 m.
3. `cameraFor` finds the plot width across the view. It sets the zoom so this width takes `share` of the free width. The zoom stops at 18.2.
4. With `fit`, it also keeps the roof in view. Along the view the ground shrinks by cos(50 deg). A vertical wall shows at sin(50 deg). The zoom is the lower of the two results.

## Rules and decisions
- O48: tilt to 50 degrees, the plot at about 30% of free width (60% on a phone), zoom stops at 18.2.
- O52: camera starts from the frontage side and also tries both sides at 90 degrees. It takes the side with the least building height in the 60 m cone.

## Used by and uses
- Used by: `src/App.tsx`, `src/ui/MapView.tsx`
- Uses: `src/types.ts`

## Limits and known issues
- Distances use flat-earth constants (111320 m and 110574 m per degree). This is fine at plot scale.
- `cameraBearing` tests only the first vertex of each building.
- Test: `src/map/frame.test.ts`.
