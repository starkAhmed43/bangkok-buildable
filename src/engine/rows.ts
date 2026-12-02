import { QUOTES, type Quote } from '../rules/quotes';
import {
  ACCESS,
  CLEARANCE_M,
  FAR_CAP,
  isResidential,
  OPEN_SPACE_LARGEST_FLOOR_PCT,
  RAIL_M,
  roadSetbackM,
  type UseCondition,
} from '../rules/y10';
import type { BuildingType, RoadFrontage, RuleRow } from '../types';
import type { Edge, Variant } from './envelope';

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
  type: BuildingType;
  zoneFar: number;
  far: number;
  osrPct: number;
  plotPct: number;
  plotM2: number;
  tFarM2: number;
  usableM2: number;
  largestFloorM2: number;
  edges: Edge[];
  variant: Variant;
  bigNeeded: boolean;
  access: { frontM: number; roadM: number; widthM: number } | null;
  dropPlane: Map<number, 'corner' | 'parallel'>;
  use: { cond: UseCondition | null; maxWidthM: number; railDistanceM: number | null };
  binding: Binding;
}

const m = (v: number, digits = 1): string => `${Number(v.toFixed(digits))}`;
const SRC = { osm: 'OSM tag', lanes: 'from lanes', class: 'class estimate', user: 'set by user' };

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

function setbackQuote(f: RoadFrontage, covered: boolean): Quote {
  if (f.widthM < 6) return covered ? QUOTES.setbackUnder10 : QUOTES.setbackNarrow;
  if (!covered) return QUOTES.setbackLow;
  if (f.widthM < 10) return QUOTES.setbackUnder10;
  return f.widthM <= 20 ? QUOTES.setback10to20 : QUOTES.setbackOver20;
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
      QUOTES.far,
      `${c.far} : 1, up to ${m(c.tFarM2, 0)} m². The mass uses ${m(c.usableM2, 0)} m².`,
      true,
      is('far'),
    ),
    row(
      'osr',
      QUOTES.osr,
      `At least ${c.osrPct}% of ${m(c.usableM2, 0)} m² = ${m((c.osrPct / 100) * c.usableM2, 0)} m² open`,
      true,
      is('osr'),
    ),
    row(
      'open-mr33',
      res ? QUOTES.openMr33 : QUOTES.openMr33Other,
      open(c.plotPct),
      true,
      is('open-plot'),
    ),
    row(
      'open-bylaw',
      res ? QUOTES.openBylaw : QUOTES.openBylawOther,
      open(c.plotPct),
      true,
      is('open-plot'),
    ),
    res
      ? row(
          'open-mr55',
          QUOTES.openMr55,
          `${OPEN_SPACE_LARGEST_FLOOR_PCT.value}% of the largest floor (${m(c.largestFloorM2, 0)} m²) = ${m(0.3 * c.largestFloorM2, 0)} m²`,
          true,
          is('open-mr55'),
        )
      : row(
          'open-mr55',
          QUOTES.openMr55,
          'Not a home: 10% of the largest floor. The 10% plot rule always meets it.',
          false,
          false,
        ),
  ];

  c.edges.forEach((e, i) => {
    const f = e.frontage;
    if (!f) return;
    const d = roadSetbackM(f.widthM, covered);
    const title = `${setbackQuote(f, covered).title}, edge ${i + 1}${f.name ? ` (${f.name})` : ''}`;
    const road = `Road ${m(f.widthM)} m (${SRC[f.widthSrc]}).`;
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

  const side = c.edges.some((e) => !e.frontage);
  const { sideM, allRoundM } = c.variant;
  rows.push(
    row(
      'side-rear',
      QUOTES.side,
      highRise
        ? 'Replaced by the 6 m clearance.'
        : side
          ? `${sideM} m from the plot line on every floor, for a building of this height. Every wall counts as having openings.`
          : 'Every edge is a road frontage.',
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
        ? `${CLEARANCE_M.value} m from every plot line and road, from the ground up.`
        : c.bigNeeded
          ? c.access && c.access.frontM >= ACCESS.frontageM - 1e-6
            ? 'Access passes, but a building under 23 m holds more floor area here.'
            : 'Would apply at 23 m or 10,000 m². Access fails, so the envelope stays below both.'
          : 'The building stays below 23 m and 10,000 m².',
      highRise,
      is('clearance') && highRise,
    ),
    row(
      'access',
      QUOTES.access,
      c.access
        ? `Needs ${ACCESS.frontageM} m of frontage on a road of ${c.access.roadM} m or more. Plot has ${m(c.access.frontM)} m on a road of ${m(c.access.widthM)} m.`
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
      ? 'No rail platform distance.'
      : `Rail platform ${m(railDistanceM, 0)} m away (limit ${RAIL_M} m).`;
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
  return rows;
}
