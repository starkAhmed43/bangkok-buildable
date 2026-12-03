# src/rules/quotes.ts
The law quotes shown in the Rules tab. Each entry has a Thai quote, an English translation, a clause and our own labels.

## Inputs and outputs
| Name | Gives |
|---|---|
| `Quote` | Type: `title`, `titleTh` (our labels, not law text), `clause`, `th`, `en`. |
| `QUOTES` | An object of 29 quotes, checked with `satisfies Record<string, Quote>`. |

Quote keys by topic:

| Topic | Keys |
|---|---|
| Plan | `far`, `osr`, `pervious`, `useHotel`, `useRail`, `useNone` |
| Open space | `openMr33`, `openMr33Other`, `openBylaw`, `openBylawOther`, `openMr55` |
| Parking | `parking` |
| Road setback | `setbackNarrow`, `setbackUnder10`, `setback10to20`, `setbackOver20`, `setbackLow` |
| Water setback | `waterNarrow`, `waterWide`, `waterLarge` |
| Height plane | `height`, `heightParallel`, `heightCorner` |
| Distances | `side`, `allRound`, `clearance` |
| MR 33 | `access`, `fireRoad`, `farCap` |

## How it works
The file is data only. `src/engine/rows.ts` picks a quote by key and by case, for example `setbackQuote` chooses by road width.

Format rules:
1. Thai text is copied from the research notes, with Thai digits written as Arabic digits.
2. A quote that is only part of a clause starts or ends with "…".
3. English is our own translation.
4. A reading that the quote does not state begins "Our reading:".

## Rules and decisions
| Source | Use |
|---|---|
| Plan ข้อ 17, 17(1), 17(2) | FAR, OSR, planting, use conditions. |
| MR 33 ข้อ 2, 3, 4, 5, 6 | Access, fire road, clearance, FAR cap, open space. |
| MR 55 ข้อ 33, 41, 42, 44-46, 50 | Open space, road setback, water setback, height plane, side distance. |
| Bylaw 2544 ข้อ 52, 55, 84 | Open space, all-round distance, parking. |
| Decision 30, O65 | Thai quote with an English translation. Quote format. |

## Used by and uses
- Used by: `src/engine/rows.ts`
- Uses: no other file

## Limits and known issues
- No test file. `src/engine/engine.test.ts` and `src/engine/golden.test.ts` cover the rows that use it.
- `useRail` quotes only the rail phrase of Plan ข้อ 17 items 9 and 10, because the notes give the rest as a paraphrase (O18).
- The `setbackLow` text is our reading (O9).
- The water quotes copy ข้อ 42 without the exemptions list. `waterLarge` names the exemptions in its English text. They do not change the envelope.
- `fireRoad` is the verified text of MR 33 ข้อ 3 (consolidated scan p.2, amended by MR 50).
- Quotes come from research notes. The gazette text of MR 33 is not checked (decision 8).
