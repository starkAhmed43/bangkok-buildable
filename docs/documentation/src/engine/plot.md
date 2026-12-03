# src/engine/plot.ts
Simplifies a drawn plot ring. It removes corners that change the outline by 0.3 m or less, so the engine gets fewer corners and runs faster.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `MAX_VERTICES` | none | `60`. The most corners a plot may have. The UI checks it. |
| `simplifyPlot` | open ring of `LngLat` | A ring with some corners dropped. The input if fewer than 3 corners would stay. |

## How it works
1. Convert the ring to local metres with the first corner as origin.
2. A ring has no ends, so split it at the corner farthest from the first one.
3. Run Douglas-Peucker (`keepBetween`) on each half. A corner stays when it lies more than 0.3 m from the line between the half's ends.
4. Return the kept corners in input order.

## Rules and decisions
- O55: simplify to 0.3 m and limit to 60 corners. Every plot path (drawn, edited, sample, test hook) uses the same check. Run time grows fast with corner count.

## Used by and uses
- Used by: `src/App.tsx`, `src/ui/SiteTab.tsx`
- Uses: `src/engine/geo.ts` (`toLocal`), `src/types.ts`

## Limits and known issues
- Tested by `src/engine/plot.test.ts`.
- The file only exports the limit. The "too many corners" message and the block on the engine run live in the UI.
- Simplifying can move the plot area by a small amount.
