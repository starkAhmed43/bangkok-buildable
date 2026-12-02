import { BONUS_CAP_CLAUSE, bonusFor } from '../rules/bonus';
import {
  DETACHED_MAX_FLOORS,
  isTall,
  SHOPHOUSE_MAX_FLOORS,
  TOWNHOUSE_MAX_FLOORS,
  UNIT_GROSS_M2,
} from '../rules/design';
import {
  ACCESS,
  CLEARANCE_M,
  COVERED_TYPES,
  EXTRA_LARGE_M2,
  FAR_CAP,
  FAR_CLAUSE,
  floorHeights,
  HIGH_RISE_M,
  isResidential,
  landUseCondition,
  MAX_ENVELOPE_M,
  OPEN_SPACE_LARGEST_FLOOR_PCT,
  OPEN_SPACE_PLOT_PCT,
  OSR_CLAUSE,
  RAIL_CLAUSE,
  RAIL_M,
} from '../rules/y10';
import type {
  BuildingType,
  Check,
  EngineInput,
  EngineResult,
  FloorSlice,
  RulePlane,
  XY,
} from '../types';
import { num } from '../ui/format';
import { check, EPS, openSpaceLargestFloorCheck } from './checks';
import { band, cut, ringsArea } from './clip';
import { bestDesign, buildDesigns } from './designs';
import {
  buildSlices,
  type Edge,
  frontageRuns,
  frontSetbackM,
  type Group,
  runLength,
  VARIANTS,
  type Variant,
  widerRoadGoverns,
} from './envelope';
import { area, meanPoint, normalizeRing, openRing, signedArea, toLocal } from './geo';
import { type Binding, buildRows } from './rows';
import { toRai } from './units';
import { bindingCard, whatIfs } from './whatif';

const ACCESS_TURN_DEG = 20;
/** Floors a house type may have. Each row unit is its own building (MR 55 ข้อ 1; decision O41). */
const HOUSE_FLOORS: Partial<Record<BuildingType, number>> = {
  detached: DETACHED_MAX_FLOORS,
  townhouse: TOWNHOUSE_MAX_FLOORS,
  shophouse: SHOPHOUSE_MAX_FLOORS,
};
const OPEN_MR55 = OPEN_SPACE_LARGEST_FLOOR_PCT.value / 100;
const BELOW_EXTRA_LARGE_M2 = EXTRA_LARGE_M2.value - 0.01;

export { openSpaceLargestFloorCheck };

interface Mass {
  usable: number;
  floors: number;
  heightM: number;
  largestFloor: number;
}

/** Fill the envelope floors from the ground up until `limitM2` is used. A floor never exceeds `maxFloor`. */
function fillMass(env: FloorSlice[], limitM2: number, maxFloor: number): Mass {
  const mass = { usable: 0, floors: 0, heightM: 0, largestFloor: 0 };
  for (const s of env) {
    if (mass.usable >= limitM2 - EPS) break;
    const floor = Math.min(ringsArea(s.rings), maxFloor);
    mass.usable += Math.min(floor, limitM2 - mass.usable);
    mass.floors++;
    mass.heightM = s.z1;
    mass.largestFloor = Math.max(mass.largestFloor, floor);
  }
  return mass;
}

/** The longest run of contiguous edges on one road of at least `minRoadM`. */
function longestFrontage(edges: Edge[], minRoadM: number, maxTurnDeg?: number) {
  const runs = frontageRuns(edges, (f) => f.widthM >= minRoadM, maxTurnDeg).map((run) => ({
    len: runLength(edges, run),
    widthM: Math.max(...run.map((i) => edges[i].frontage!.widthM)),
  }));
  return runs.sort((x, y) => y.len - x.len)[0];
}

/** Frontage length on the best road wide enough for MR 33 ข้อ 2. Edges must be nearly collinear. */
function accessOf(edges: Edge[], tFarM2: number) {
  const roadM = tFarM2 > ACCESS.bigAreaM2 ? ACCESS.bigRoadM : ACCESS.roadM;
  const best = longestFrontage(edges, roadM, ACCESS_TURN_DEG);
  const widest = Math.max(0, ...edges.map((e) => e.frontage?.widthM ?? 0));
  return { frontM: best?.len ?? 0, roadM, widthM: best?.widthM ?? widest };
}

export function compute(input: EngineInput, withWhatIfs = true): EngineResult {
  const { plot, zone, buildingType, frontages, railDistanceM } = input;
  const open = openRing(plot);
  const origin = meanPoint(open);
  const pts = toLocal(origin, open); // input order, so edge i matches frontage.edge
  const ring = normalizeRing(pts);
  const plotAreaM2 = area(ring);
  const residential = isResidential(buildingType);

  const base = { requestId: input.requestId, origin, plotAreaM2, plotRai: toRai(plotAreaM2) };
  const preview = zone.zone !== 'ย.10' ? ['Only ย.10 is verified. Other zones are a preview.'] : [];

  if (zone.far <= 0) {
    return {
      ...base,
      maxFloorAreaM2: 0,
      minOpenSpaceM2: 0,
      maxHeightM: 0,
      maxFloors: 0,
      envelope: [],
      checks: [
        {
          id: 'building-rights',
          label: 'Building rights',
          value: 0,
          limit: 0,
          unit: '',
          pass: false,
          margin: 0,
          clause: FAR_CLAUSE,
          note: 'This zone allows no private building under the plan.',
          shown: 'No building allowed',
        },
      ],
      notes: preview,
      rules: [],
      planes: [],
      envelopeMode: 'none',
      designs: [],
      bonusOptions: [],
      bonusFar: 0,
      whatIfs: [],
      binding: null,
    };
  }

  const bonus = bonusFor(
    { zone: zone.zone, baseFar: zone.far, plotAreaM2, type: buildingType, railDistanceM },
    input.bonuses,
  );
  const far = Math.min(zone.far + bonus.bonusFar, FAR_CAP.value);
  const tFar = far * plotAreaM2;
  const plotRule = residential
    ? OPEN_SPACE_PLOT_PCT.residential
    : OPEN_SPACE_PLOT_PCT.nonResidential;
  const plotPct = plotRule.value;
  const edges: Edge[] = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    return {
      a,
      b,
      len: Math.hypot(b[0] - a[0], b[1] - a[1]),
      frontage: frontages.find((f) => f.edge === i) ?? null,
    };
  });
  const dropPlane = widerRoadGoverns(edges, buildingType === 'shophouse');
  const heights = floorHeights(buildingType, 80);

  // Block estimate: the slice 1 mass on the whole plot. It decides whether MR 33 applies.
  const estFootprint =
    plotAreaM2 - Math.max((zone.osrPct / 100) * tFar, (plotPct / 100) * plotAreaM2);
  const estFloors = Math.ceil(tFar / estFootprint - 1e-9);
  const estHeight = heights.slice(0, estFloors).reduce((s, h) => s + h, 0);
  // A house type is never high-rise or extra-large: each row unit is its own building.
  const house = !isTall(buildingType);
  const bigNeeded = !house && (estHeight >= HIGH_RISE_M.value || tFar >= EXTRA_LARGE_M2.value);
  // MR 33 ข้อ 2: a road of 10 m for a building up to 30,000 m², 18 m above that.
  const accessPasses = (floorM2: number) =>
    bigNeeded && accessOf(edges, floorM2).frontM >= ACCESS.frontageM - EPS;
  const accessCapM2 = !accessPasses(0)
    ? 0
    : tFar > ACCESS.bigAreaM2 && !accessPasses(tFar)
      ? ACCESS.bigAreaM2
      : tFar;
  const accessOk = accessCapM2 > 0;
  const floorCap = HOUSE_FLOORS[buildingType];
  // Variants, lowest first. The first one with the most floor area wins.
  const variants: Variant[] = [
    ...(COVERED_TYPES.includes(buildingType) ? [] : [VARIANTS['A-low']]),
    VARIANTS.A,
    VARIANTS.B15,
    ...(house ? [] : [VARIANTS.B23]),
    ...(accessOk ? [VARIANTS.C] : []),
  ].map((v) =>
    floorCap ? { ...v, maxFloors: Math.min(v.maxFloors ?? Number.POSITIVE_INFINITY, floorCap) } : v,
  );
  /** Most floor area a variant may hold. The 10,000 m² limit does not bind a house type. */
  const limitFor = (v: Variant, off?: Set<Group>) =>
    house
      ? tFar
      : v.clearance
        ? off?.has('cap')
          ? tFar
          : accessCapM2
        : Math.min(tFar, BELOW_EXTRA_LARGE_M2);

  /** Envelope and mass of the best variant, with some rule groups switched off. */
  function evaluate(off: Set<Group>) {
    let best: { v: Variant; env: FloorSlice[]; mass: Mass } | undefined;
    for (const variant of variants) {
      // Without the access limit, the building under 23 m may grow taller with the same distances.
      const lifted = off.has('cap') && variant.key === 'B23';
      const v = lifted ? { ...variant, maxM: MAX_ENVELOPE_M } : variant;
      const limit = lifted ? tFar : limitFor(v, off);
      const coverage = Math.min(
        off.has('open') ? plotAreaM2 : plotAreaM2 * (1 - plotPct / 100),
        off.has('open') || !residential ? Infinity : plotAreaM2 / (1 + OPEN_MR55),
        off.has('open') ? Infinity : plotAreaM2 - (zone.osrPct / 100) * limit,
      );
      const env = buildSlices(ring, edges, { variant: v, dropPlane, heights, off });
      const mass = fillMass(env, limit, coverage);
      if (!best || mass.usable > best.mass.usable + EPS) best = { v, env, mass };
    }
    return best!;
  }

  const main = evaluate(new Set());
  const { env, mass } = main;
  const variant = main.v;
  const highRise = variant.clearance;
  const envelopeMode = env.length === 0 ? 'none' : highRise ? 'high-rise' : 'low-rise';

  // Binding rule: the one whose removal adds the most floor area.
  let binding: Binding = zone.far + bonus.bonusFar > FAR_CAP.value ? 'far-cap' : 'far';
  if (mass.usable < tFar - 1) {
    const groups: Group[] = ['setback', 'height', 'side', 'open'];
    if (highRise) groups.push('clearance');
    if (highRise ? accessCapM2 < tFar : bigNeeded && !accessOk) groups.push('cap');
    let best = 1;
    for (const g of groups) {
      const gain = evaluate(new Set([g])).mass.usable - mass.usable;
      if (gain <= best) continue;
      best = gain;
      if (g === 'open') {
        const terms = [
          ['open-plot', plotAreaM2 * (1 - plotPct / 100)],
          ['open-mr55', residential ? plotAreaM2 / (1 + OPEN_MR55) : Infinity],
          ['osr', plotAreaM2 - (zone.osrPct / 100) * Math.min(tFar, mass.usable)],
        ] as const;
        binding = terms.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
      } else binding = g;
    }
  }

  const usable = mass.usable;
  const largest = mass.largestFloor;
  const openM2 = plotAreaM2 - largest;
  const minOpenSpaceM2 = Math.max(
    (zone.osrPct / 100) * usable,
    (plotPct / 100) * plotAreaM2,
    residential ? OPEN_MR55 * largest : 0,
  );

  const checks: Check[] = [];
  if (env.length === 0) {
    checks.push(
      check(
        'buildable-area',
        'Buildable area',
        0,
        20,
        'm²',
        'Setbacks and height plane',
        false,
        'The setbacks leave no floor of 20 m² or more.',
      ),
    );
  } else {
    checks.push(
      check('far', 'Floor area ratio', usable / plotAreaM2, far, '', FAR_CLAUSE, true),
      check(
        'osr',
        'Open space ratio',
        (openM2 / usable) * 100,
        zone.osrPct,
        '%',
        OSR_CLAUSE,
        false,
      ),
      check(
        'open-plot',
        'Open space on plot',
        (openM2 / plotAreaM2) * 100,
        plotPct,
        '%',
        plotRule.clause,
        false,
      ),
    );
    if (residential) checks.push(openSpaceLargestFloorCheck(openM2, largest));
  }
  /** The MR 33 ข้อ 2 check for a building of this floor area. */
  const accessCheckFor = (floorM2: number): Check => {
    const a = accessOf(edges, floorM2);
    return check(
      'access',
      'Access frontage, high-rise',
      a.frontM,
      ACCESS.frontageM,
      'm',
      ACCESS.clause,
      false,
      `Needs a public road with a right-of-way of ${a.roadM} m or more. The road must also join another road of that width (not checked).`,
    );
  };
  const access = bigNeeded ? accessOf(edges, usable) : null;
  if (bigNeeded) checks.push(accessCheckFor(usable));
  const rooms = (floorM2: number) => Math.floor(floorM2 / UNIT_GROSS_M2.hotelDefault);
  const cond = landUseCondition(buildingType, usable, rooms(usable));
  const maxWidthM = Math.max(0, ...frontages.map((f) => f.widthM));
  /** The Plan ข้อ 17 road or rail condition for a building of this floor area and room count. */
  const landUseCheck = (floorM2: number, roomCount: number): Check | null => {
    const c = landUseCondition(buildingType, floorM2, roomCount);
    if (!c) return null;
    const byRail = railDistanceM !== null && railDistanceM <= RAIL_M;
    // Plan ข้อ 36: a side as long as the road width, on a road of that width.
    const frontM = longestFrontage(edges, c.roadM)?.len ?? 0;
    const roadOk = frontM >= c.roadM - EPS;
    const hotelNote =
      buildingType === 'hotel'
        ? `Rooms are counted at ${UNIT_GROSS_M2.hotelDefault} m² gross per room (assumed). `
        : '';
    const orRail = `${hotelNote}Or the plot is within ${RAIL_M} m of a rail platform. ${railDistanceM === null ? 'No platform distance is known.' : `The nearest platform is ${Math.round(railDistanceM)} m away.`} Plan ข้อ 36 also asks that the road runs on to meet another road and that the plot is near the road. These two points are not checked.`;
    if (byRail && !roadOk)
      return check(
        'use-condition',
        `${c.label}: rail distance`,
        railDistanceM,
        RAIL_M,
        'm',
        `${c.clause}; ${RAIL_CLAUSE}`,
        true,
      );
    return maxWidthM >= c.roadM
      ? check(
          'use-condition',
          `${c.label}: frontage on a road of ${c.roadM} m or more`,
          frontM,
          c.roadM,
          'm',
          c.clause,
          false,
          orRail,
        )
      : check(
          'use-condition',
          `${c.label}: road width`,
          maxWidthM,
          c.roadM,
          'm',
          c.clause,
          false,
          orRail,
        );
  };
  const useMain = landUseCheck(usable, rooms(usable));
  if (useMain) checks.push(useMain);

  const notes: string[] = [];
  if (highRise) {
    notes.push(
      'High-rise rules apply: 6 m from every plot line and road, from the ground up (MR 33 ข้อ 4).',
    );
  } else if (bigNeeded && !accessOk) {
    notes.push(
      'The floor area needs a high-rise (23 m or more) or extra-large (10,000 m² or more) building. The plot fails the MR 33 ข้อ 2 access test, so the envelope stays below 23 m and 10,000 m².',
    );
  }
  if (frontages.length === 0)
    notes.push('No road frontage is set. Road setbacks and the height plane are not applied.');
  notes.push(
    'The plot edge stands in for the road boundary. Every wall counts as having openings. Road widths are estimates unless you set them.',
  );
  notes.push(
    'The bylaw front space of ข้อ 52(6), 6 m or 12 m above 3 floors, is not applied. The side and all-round distances are.',
  );
  if (env.length > 0) notes.push(variantNote(variant, mass.floors, accessOk));
  if (env.length > 0 && usable < tFar - 1)
    notes.push(
      `The envelope holds ${num(usable)} m² of floor area. The FAR limit is ${num(tFar)} m².`,
    );
  if (env.length > 0 && env.at(-1)!.z1 + heights[env.length] > MAX_ENVELOPE_M)
    notes.push(`The envelope stops at ${MAX_ENVELOPE_M} m.`);
  if (bonus.bonusFar > 0)
    notes.push(
      `FAR bonus of ${num(bonus.bonusFar, 2)} added to the base ${zone.far}. All bonuses together stay within 20% of the base (${BONUS_CAP_CLAUSE}).`,
    );
  notes.push(...preview);

  const topM = env.at(-1)?.z1 ?? 0;
  const planes = env.length ? buildPlanes(ring, edges, variant, dropPlane, topM) : [];

  const limitM2 = limitFor(variant);
  const designs = buildDesigns({
    type: buildingType,
    plot: ring,
    plotM2: plotAreaM2,
    edges,
    env,
    variant,
    far,
    baseFar: zone.far,
    bonusFar: bonus.bonusFar,
    limitM2,
    publicStalls: bonus.publicStalls,
    coverageM2: Math.min(
      plotAreaM2 * (1 - plotPct / 100),
      residential ? plotAreaM2 / (1 + OPEN_MR55) : Infinity,
      plotAreaM2 - (zone.osrPct / 100) * limitM2,
    ),
    osrPct: zone.osrPct,
    plotPct,
    plotClause: plotRule.clause,
    residential,
    access: bigNeeded ? accessCheckFor : null,
    landUseCheck,
    params: input.designParams,
  });
  const best = bestDesign(designs);
  // A design at the full FAR limit is limited by FAR, whatever the envelope would allow.
  const farCheck = best?.checks.find((c) => c.id === 'far');
  if (farCheck && farCheck.margin * plotAreaM2 <= 1)
    binding = zone.far + bonus.bonusFar > FAR_CAP.value ? 'far-cap' : 'far';

  const rules = buildRows({
    zone: zone.zone,
    type: buildingType,
    zoneFar: zone.far,
    far,
    osrPct: zone.osrPct,
    plotPct,
    plotM2: plotAreaM2,
    tFarM2: tFar,
    usableM2: usable,
    largestFloorM2: largest,
    minOpenM2: minOpenSpaceM2,
    edges,
    variant,
    bigNeeded,
    access,
    accessCapM2: highRise && accessCapM2 < tFar ? accessCapM2 : null,
    dropPlane,
    use: { cond, maxWidthM, railDistanceM },
    binding,
  });

  return {
    ...base,
    maxFloorAreaM2: tFar,
    minOpenSpaceM2,
    maxHeightM: mass.heightM,
    maxFloors: mass.floors,
    envelope: env,
    checks,
    notes,
    rules,
    planes,
    envelopeMode,
    designs,
    bonusOptions: bonus.options,
    bonusFar: bonus.bonusFar,
    whatIfs: withWhatIfs && best ? whatIfs(input, best, plotAreaM2, (i) => compute(i, false)) : [],
    binding: best ? bindingCard(binding, rules, best, tFar, usable, buildingType) : null,
  };
}

function variantNote(v: Variant, floors: number, accessOk: boolean): string {
  if (v.key === 'A-low')
    return 'The envelope is a building of 2 floors and 8 m or less. It skips the road strip on roads of 6 m or more.';
  if (v.id === 'A')
    return 'The envelope is a building up to 9 m high, with 2 m side distances. A taller building needs 3 m and holds no more floor area here.';
  if (v.id === 'C')
    return 'The envelope is a high-rise with 6 m clearance. It holds more floor area here than a building under 23 m.';
  return accessOk
    ? `A ${floors}-floor building under 23 m holds more floor area here than a tower with 6 m clearance.`
    : 'The envelope is a building under 23 m, with 3 m side distances on every floor.';
}

function buildPlanes(
  ring: XY[],
  edges: Edge[],
  variant: Variant,
  dropPlane: Map<number, unknown>,
  topM: number,
): RulePlane[] {
  const planes: RulePlane[] = [];
  const ccw = signedArea(edges.map((e) => e.a)) >= 0;
  edges.forEach((e, i) => {
    const f = e.frontage;
    if (!f) return;
    const u = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len];
    const n = ccw ? [-u[1], u[0]] : [u[1], -u[0]]; // points into the plot
    const at = (p: XY, t: number, z: number): [number, number, number] => [
      p[0] + n[0] * t,
      p[1] + n[1] * t,
      z,
    ];
    const d = frontSetbackM(f, variant);
    if (d > 0)
      planes.push({
        id: `setback-${i}`,
        label: `Road setback, edge ${i + 1}: ${num(d, 2)} m`,
        kind: 'setback',
        polygon: [at(e.a, d, 0), at(e.b, d, 0), at(e.b, d, topM), at(e.a, d, topM)],
      });
    const z0 = 2 * f.widthM; // height at the plot edge
    if (!dropPlane.has(i) && z0 < topM) {
      const t = topM / 2 - f.widthM; // distance in where the plane reaches the top
      planes.push({
        id: `height-${i}`,
        label: `Height plane, edge ${i + 1}: 2 × distance to the far road edge`,
        kind: 'height',
        polygon: [at(e.a, 0, z0), at(e.b, 0, z0), at(e.b, t, topM), at(e.a, t, topM)],
      });
    }
  });
  if (variant.clearance) {
    const inner = cut(
      ring,
      edges.map((e) => band(e.a, e.b, CLEARANCE_M.value)),
    );
    const outer = inner.sort((a, b) => ringsArea([b]) - ringsArea([a]))[0];
    if (outer)
      planes.push({
        id: 'clearance',
        label: 'High-rise clearance: 6 m from plot lines and roads',
        kind: 'clearance',
        polygon: outer.map(([x, y]) => [x, y, 0]),
      });
  }
  return planes;
}
