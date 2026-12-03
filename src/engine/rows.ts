import { RETAIL_PARKING_READING } from '../rules/parking';
import { QUOTES, type Quote } from '../rules/quotes';
import { WIDTH_SOURCE } from '../rules/widthSource';
import {
  ACCESS,
  CLEARANCE_M,
  FAR_CAP,
  HOTEL_OPEN_SPACE_READING,
  isResidential,
  OPEN_SPACE_LARGEST_FLOOR_PCT,
  PERVIOUS_SHARE,
  RAIL_M,
  roadSetbackM,
  type UseCondition,
  waterSetbackM,
} from '../rules/y10';
import type { BuildingType, RoadFrontage, RuleRow } from '../types';
import { num } from '../ui/format';
import { type Edge, stripM, type Variant } from './envelope';

export type Binding =
  | 'far'
  | 'far-cap'
  | 'setback'
  | 'height'
  | 'side'
  | 'clearance'
  | 'cap'
  | 'osr'
  | 'open-plot'
  | 'open-mr55';

export interface RowCtx {
  zone: string;
  type: BuildingType;
  zoneFar: number;
  far: number;
  osrPct: number;
  plotPct: number;
  plotM2: number;
  tFarM2: number;
  usableM2: number;
  largestFloorM2: number;
  /** Open space the rules ask for, the largest of the three tests. */
  minOpenM2: number;
  edges: Edge[];
  variant: Variant;
  bigNeeded: boolean;
  access: { frontM: number; roadM: number; widthM: number } | null;
  /** Most floor area MR 33 ข้อ 2 lets this plot hold as a high-rise, when it is below the FAR limit. */
  accessCapM2: number | null;
  dropPlane: Map<number, 'corner' | 'parallel'>;
  use: { cond: UseCondition | null; maxWidthM: number; railDistanceM: number | null };
  binding: Binding;
}

const m = (v: number, digits = 1): string => num(v, digits);

function row(
  id: string,
  q: Quote,
  value: string,
  applies: boolean,
  binding: boolean,
  title = q.title,
): RuleRow {
  return {
    id,
    title,
    titleTh: q.titleTh,
    value,
    clause: q.clause,
    quoteTh: q.th,
    quoteEn: q.en,
    applies,
    binding,
  };
}

/** The Thai text is the ย.10 clause. Its translation shows the ย.10 numbers only in ย.10. */
function zoneQuote(q: Quote, zoneLimit: string, zone: string): Quote {
  return zone === 'ย.10'
    ? q
    : { ...q, en: `The quote is the ย.10 clause. Its numbers do not apply here. ${zoneLimit}.` };
}

function setbackQuote(f: RoadFrontage, covered: boolean): Quote {
  if (f.widthM < 6) return covered ? QUOTES.setbackUnder10 : QUOTES.setbackNarrow;
  if (!covered) return QUOTES.setbackLow;
  if (f.widthM < 10) return QUOTES.setbackUnder10;
  return f.widthM <= 20 ? QUOTES.setback10to20 : QUOTES.setbackOver20;
}

function waterQuote(w: Edge['water'] & object): Quote {
  if (w.kind === 'large') return QUOTES.waterLarge;
  return waterSetbackM(w) === 3 ? QUOTES.waterNarrow : QUOTES.waterWide;
}

/**
 * The id of the setback row on the edge with the widest effective distance. It stands in for the edge
 * that removes the most floor area. On a tie the road row leads.
 */
export function widestSetbackRow(edges: Edge[], variant: Variant): string | undefined {
  let best: { id: string; d: number; water: boolean } | undefined;
  edges.forEach((e, i) => {
    if (!e.water && !e.frontage) return;
    const d = stripM(e, variant);
    if (d > (best?.d ?? 0) || (d === best?.d && best.water && !e.water))
      best = { id: `${e.water ? 'water' : 'setback'}-${i}`, d, water: !!e.water };
  });
  return best?.id;
}

function parkingValue(type: BuildingType): string {
  const large =
    'A large building (over 2,000 m², or 15 m high or more and over 1,000 m²) also needs 1 stall per 120 m². The larger figure applies.';
  switch (type) {
    case 'condo':
      return `1 stall per unit of 60 m² net or more (ข้อ 84(3)). ${large}`;
    case 'hotel':
      return `10 stalls for the first 30 rooms, then 1 per 5 rooms up to 100, then 1 per 10 rooms (ข้อ 84(2)). ${large}`;
    case 'office':
      return `1 stall per 60 m² from 300 m² (ข้อ 84(6)). ${large}`;
    case 'retail':
      return `1 stall per 60 m² from 300 m² (ข้อ 84(18)). ${RETAIL_PARKING_READING} ${large}`;
    case 'mixed':
      return `Each use is counted and rounded up (ข้อ 85). Residential units: 1 per unit of 60 m² net or more. Shops: 1 per 60 m². ${RETAIL_PARKING_READING} ${large}`;
    case 'detached':
      return 'No stall count for a detached house in the bylaw. The design assumes 2 carport stalls.';
    default:
      return 'At least 1 stall per unit, or 1 per 120 m² for a unit over 240 m² (ข้อ 84(11)). A townhouse counts as a shophouse.';
  }
}

export function buildRows(c: RowCtx): RuleRow[] {
  const { covered, clearance: highRise } = c.variant;
  const res = isResidential(c.type);
  const is = (b: Binding) => c.binding === b;
  const open = (pct: number) =>
    `${pct}% of ${m(c.plotM2, 0)} m² plot = ${m((pct / 100) * c.plotM2, 0)} m²`;
  const rows: RuleRow[] = [
    row(
      'far',
      zoneQuote(QUOTES.far, `${c.zone} limit: ${c.zoneFar} : 1`, c.zone),
      `${c.far} : 1, up to ${m(c.tFarM2, 0)} m². The envelope holds ${m(c.usableM2, 0)} m².`,
      true,
      is('far'),
    ),
    row(
      'osr',
      zoneQuote(QUOTES.osr, `${c.zone} limit: ${c.osrPct}% of total floor area`, c.zone),
      `At least ${c.osrPct}% of ${m(c.usableM2, 0)} m² = ${m((c.osrPct / 100) * c.usableM2, 0)} m² open`,
      true,
      is('osr'),
    ),
    row(
      'pervious',
      QUOTES.pervious,
      `At least ${PERVIOUS_SHARE.value}% of the open space (${m(c.minOpenM2, 0)} m²) = ${m((PERVIOUS_SHARE.value / 100) * c.minOpenM2, 0)} m² planted. The design check assumes the open space on the ground can be planted.`,
      true,
      false,
    ),
    row(
      'open-mr33',
      res ? QUOTES.openMr33 : QUOTES.openMr33Other,
      `${open(c.plotPct)}${c.type === 'hotel' ? `. ${HOTEL_OPEN_SPACE_READING}` : ''}`,
      true,
      is('open-plot'),
    ),
    row(
      'open-bylaw',
      res ? QUOTES.openBylaw : QUOTES.openBylawOther,
      `${open(c.plotPct)}${c.type === 'hotel' ? `. ${HOTEL_OPEN_SPACE_READING}` : ''}`,
      true,
      is('open-plot'),
    ),
    res
      ? row(
          'open-mr55',
          QUOTES.openMr55,
          `${OPEN_SPACE_LARGEST_FLOOR_PCT.value}% of the largest floor (${m(c.largestFloorM2, 0)} m²) = ${m((OPEN_SPACE_LARGEST_FLOOR_PCT.value / 100) * c.largestFloorM2, 0)} m²`,
          true,
          is('open-mr55'),
        )
      : row(
          'open-mr55',
          QUOTES.openMr55,
          'Not a residential building: 10% of the largest floor. Our reading: the 10% plot rule always meets it.',
          false,
          false,
        ),
  ];

  c.edges.forEach((e, i) => {
    const f = e.frontage;
    if (!f) return;
    const d = roadSetbackM(f.widthM, covered);
    const title = `${setbackQuote(f, covered).title}, edge ${i + 1}${f.name ? ` (${f.name})` : ''}`;
    const road = `Road ${m(f.widthM)} m (${WIDTH_SOURCE[f.widthSrc]}).`;
    const q = setbackQuote(f, covered);
    const none = q === QUOTES.setbackLow;
    rows.push(
      row(
        `setback-${i}`,
        q,
        none
          ? `${road} No setback for a building of 2 floors and 8 m or less.`
          : `${road} ${m(d, 2)} m from the plot edge.`,
        !none,
        is('setback') && !none,
        title,
      ),
    );
  });

  c.edges.forEach((e, i) => {
    const w = e.water;
    if (!w) return;
    const what = w.kind === 'large' ? 'Large water' : `Water ${m(w.widthM)} m wide`;
    rows.push(
      row(
        `water-${i}`,
        waterQuote(w),
        `${what}. ${m(waterSetbackM(w), 2)} m from the plot edge, on every floor, with no height plane.`,
        true,
        is('setback'),
        `${waterQuote(w).title}, edge ${i + 1}`,
      ),
    );
  });

  const fronts = c.edges.flatMap((e, i) => (e.frontage ? [{ i, f: e.frontage }] : []));
  rows.push(
    row(
      'height-plane',
      QUOTES.height,
      fronts.length
        ? fronts
            .map(
              ({ i, f }) =>
                `Edge ${i + 1}: height at most 2 × (distance from plot edge + ${m(f.widthM)} m)${c.dropPlane.has(i) ? ', replaced by the wider road' : ''}.`,
            )
            .join(' ')
        : 'No road frontage found.',
      fronts.length > 0,
      is('height') && fronts.length > 0,
    ),
  );
  const kinds = new Set(c.dropPlane.values());
  for (const [kind, q] of [
    ['corner', QUOTES.heightCorner],
    ['parallel', QUOTES.heightParallel],
  ] as const) {
    if (kinds.has(kind))
      rows.push(
        row(
          `height-plane-${kind}`,
          q,
          'The wider road sets the height plane for the narrower frontage.',
          true,
          is('height'),
        ),
      );
  }

  const side = c.edges.some((e) => !e.frontage && !e.water);
  const { sideM, allRoundM } = c.variant;
  rows.push(
    row(
      'side-rear',
      QUOTES.side,
      highRise
        ? 'Replaced by the 6 m clearance.'
        : side
          ? `${sideM} m from the plot line on every floor, for a building of this height. We assume every wall has openings.`
          : 'Every edge is a road frontage or a water edge.',
      !highRise && side,
      is('side') && !highRise && side,
    ),
    row(
      'all-round',
      QUOTES.allRound,
      highRise
        ? 'Replaced by the 6 m clearance.'
        : `${allRoundM} m all round the building. On a road frontage the larger of this and the road setback applies.`,
      !highRise,
      false,
    ),
    row(
      'clearance',
      QUOTES.clearance,
      highRise
        ? `${CLEARANCE_M.value} m from every plot line and road, above and below ground.`
        : c.bigNeeded
          ? c.access && c.access.frontM >= ACCESS.frontageM - 1e-6
            ? 'Access passes, but a building under 23 m holds more floor area here.'
            : 'Would apply at 23 m or 10,000 m². Access fails, so the envelope stays below both.'
          : 'The building stays below 23 m and 10,000 m².',
      highRise,
      is('clearance') && highRise,
    ),
    row(
      'fire-road',
      QUOTES.fireRoad,
      highRise
        ? '6 m clear road all round the building. The 6 m clearance strip leaves room for it. The tool does not check the road surface.'
        : 'Only for a high-rise or extra-large building.',
      highRise,
      false,
    ),
    row(
      'access',
      QUOTES.access,
      c.access
        ? `Needs ${ACCESS.frontageM} m of frontage on a road of ${c.access.roadM} m or more. ${c.access.frontM > 0 ? `Plot has ${m(c.access.frontM)} m of frontage on a road of ${m(c.access.widthM)} m.` : 'Plot has no road frontage.'}${c.accessCapM2 === null ? '' : ` A building over ${num(ACCESS.bigAreaM2)} m² needs a road of ${ACCESS.bigRoadM} m or more, so the high-rise stops at ${num(c.accessCapM2)} m².`}`
        : 'Only for a building of 23 m or more, or 10,000 m² or more.',
      c.access !== null,
      is('cap'),
    ),
    row(
      'far-cap',
      QUOTES.farCap,
      `${FAR_CAP.value} : 1${c.zoneFar > FAR_CAP.value ? `. The zone allows ${c.zoneFar}, so the cap applies.` : ''}`,
      c.bigNeeded,
      is('far-cap'),
    ),
  );

  const { cond, maxWidthM, railDistanceM } = c.use;
  const rail =
    railDistanceM === null
      ? 'The distance to a rail platform is not known.'
      : `The nearest rail platform is ${m(railDistanceM, 0)} m away. The limit is ${RAIL_M} m.`;
  rows.push(
    cond
      ? row(
          'use',
          cond.id === 'hotel' ? QUOTES.useHotel : QUOTES.useRail,
          `${cond.label}: road of ${cond.roadM} m or more (widest here ${m(maxWidthM)} m), or within ${RAIL_M} m of a platform. ${rail}`,
          true,
          false,
        )
      : row(
          'use',
          QUOTES.useNone,
          'No road or rail condition for this type and size.',
          false,
          false,
        ),
  );
  rows.push(row('parking', QUOTES.parking, parkingValue(c.type), true, false));
  return rows;
}
