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
  waterSetbackM,
} from '../rules/y10';
import type {
  BuildingType,
  Check,
  Design,
  EngineInput,
  EngineResult,
  FloorSlice,
  RulePlane,
  WaterEdge,
  XY,
} from '../types';
import { num } from '../ui/format';
import { check, EPS, openSpaceLargestFloorCheck } from './checks';
import { band, cut, ringsArea } from './clip';
import { bestDesign, buildDesigns, usableM2 } from './designs';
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
import { type Binding, buildRows, widestSetbackRow } from './rows';
import { toRai } from './units';
import { bindingCard, whatIfs } from './whatif';

const ACCESS_TURN_DEG = 20;
/** Floors a house type may have. Each row unit is its own building (MR 55 ข้อ 1; decision O40). */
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
export function accessOf(edges: Edge[], tFarM2: number) {
  const roadM = tFarM2 > ACCESS.bigAreaM2 ? ACCESS.bigRoadM : ACCESS.roadM;
  const best = longestFrontage(edges, roadM, ACCESS_TURN_DEG);
  const widest = Math.max(0, ...edges.map((e) => e.frontage?.widthM ?? 0));
  return { frontM: best?.len ?? 0, roadM, widthM: best?.widthM ?? widest };
}

interface Candidate {
  v: Variant;
  env: FloorSlice[];
  mass: Mass;
}
interface Option extends Candidate {
  designs: Design[];
  best: Design | null;
}

/** Variants within 0.5% of the best count as equal. */
const TIE = 0.005;

/**
 * Picks the variant to show: the one whose best passing design has the most floor area. A tie
 * goes to the taller envelope. With no passing design, the best design of any kind decides.
 * Only variants that could win get designs: those near the largest envelope floor area, and the
 * best one below high-rise (the tall tower can be a poor choice).
 */
function chooseVariant(all: Candidate[], top: Candidate, build: (o: Candidate) => Option): Option {
  const low = all.filter((o) => !o.v.clearance);
  const lowTop = low.reduce((a, b) => (b.mass.usable > a.mass.usable + EPS ? b : a), low[0]);
  const near = (o: { mass: Mass }) => o.mass.usable >= top.mass.usable * (1 - TIE);
  const built = all.filter((o) => o.env.length > 0 && (near(o) || o === lowTop)).map(build);
  if (built.length === 0) return { ...top, designs: [], best: null };
  const score = (o: Option) => (o.best ? usableM2(o.best) : 0);
  const pool = built.some((o) => o.best?.pass) ? built.filter((o) => o.best?.pass) : built;
  const most = Math.max(...pool.map(score));
  return pool.filter((o) => score(o) >= most * (1 - TIE)).at(-1)!;
}

export const TOO_LARGE =
  'This plot is too large for the tool. It must be under 1 km² and 2 km wide.';
const MAX_PLOT_M2 = 1_000_000;
const MAX_PLOT_SPAN_M = 2000;

/** Input that cannot be used is dropped, and the notes say so. */
function cleanInput(input: EngineInput, edgeCount: number) {
  const dropped: string[] = [];
  // The last entry for an edge wins, and an edge that does not exist is ignored.
  const byEdge = new Map(input.frontages.map((f) => [f.edge, f]));
  const frontages = [...byEdge.values()].filter(
    (f) =>
      Number.isInteger(f.edge) &&
      f.edge >= 0 &&
      f.edge < edgeCount &&
      Number.isFinite(f.widthM) &&
      f.widthM > 0,
  );
  if (frontages.length < input.frontages.length)
    dropped.push('A road frontage that cannot be used was ignored.');
  // The last entry for an edge wins. A channel needs a width above 0.
  const byWater = new Map((input.waterEdges ?? []).map((w) => [w.edge, w]));
  const waterEdges = [...byWater.values()].filter(
    (w) =>
      Number.isInteger(w.edge) &&
      w.edge >= 0 &&
      w.edge < edgeCount &&
      (w.kind === 'large' || (Number.isFinite(w.widthM) && w.widthM > 0)),
  );
  if (waterEdges.length < (input.waterEdges?.length ?? 0))
    dropped.push('A water edge that cannot be used was ignored.');
  const bonuses = input.bonuses.filter((b) => Number.isFinite(b.amount) && b.amount >= 0);
  if (bonuses.length < input.bonuses.length)
    dropped.push('A FAR bonus amount that is not a number of 0 or more was ignored.');
  const railOk =
    input.railDistanceM === null ||
    (Number.isFinite(input.railDistanceM) && input.railDistanceM >= 0);
  if (!railOk) dropped.push('A rail distance that is not a number of 0 or more was ignored.');
  return {
    input: {
      ...input,
      frontages,
      waterEdges,
      bonuses,
      railDistanceM: railOk ? input.railDistanceM : null,
    },
    dropped,
  };
}

export function compute(raw: EngineInput, withWhatIfs = true): EngineResult {
  if (!raw.plot.every((p) => p.length === 2 && p.every(Number.isFinite)))
    throw new Error('A corner of the plot is not a number.');
  const open = openRing(raw.plot);
  const origin = meanPoint(open);
  const pts = toLocal(origin, open); // input order, so edge i matches frontage.edge
  const span = (axis: 0 | 1) =>
    Math.max(...pts.map((p) => p[axis])) - Math.min(...pts.map((p) => p[axis]));
  if (Math.max(span(0), span(1)) > MAX_PLOT_SPAN_M) throw new Error(TOO_LARGE);
  const ring = normalizeRing(pts);
  const plotAreaM2 = area(ring);
  if (plotAreaM2 > MAX_PLOT_M2) throw new Error(TOO_LARGE);
  const { input, dropped } = cleanInput(raw, pts.length);
  const { zone, buildingType, railDistanceM } = input;
  const waterEdges: WaterEdge[] = input.waterEdges!;
  // MR 55 ข้อ 42: on an edge that is both, the water setback wins and the road frontage is dropped.
  const frontages = input.frontages.filter((f) => !waterEdges.some((w) => w.edge === f.edge));
  if (frontages.length < input.frontages.length)
    dropped.push(
      'An edge marked as water and as a road frontage counts as water only. The road setback and height plane are not applied there.',
    );
  const residential = isResidential(buildingType);

  const base = { requestId: input.requestId, origin, plotAreaM2, plotRai: toRai(plotAreaM2) };
  const preview = zone.zone !== 'ย.10' ? ['Only ย.10 is verified. Other zones are a preview.'] : [];

  if (zone.far <= 0) {
    return {
      ...base,
      maxFloorAreaM2: 0,
      envelopeUsableM2: 0,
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
          margin: -1,
          clause: FAR_CLAUSE,
          note: 'This zone allows no private building under the plan.',
          shown: 'No building allowed',
        },
      ],
      notes: [...dropped, ...preview],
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
      water: waterEdges.find((w) => w.edge === i) ?? null,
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

  /** Envelope and mass of every variant, with some rule groups switched off. */
  function evaluateAll(off: Set<Group>): Candidate[] {
    return variants.map((variant) => {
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
      return { v, env, mass: fillMass(env, limit, coverage) };
    });
  }
  /** The variant with the most envelope floor area. The first one wins a tie. */
  const evaluate = (off: Set<Group>) =>
    evaluateAll(off).reduce((a, b) => (b.mass.usable > a.mass.usable + EPS ? b : a));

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
  const rooms = (floorM2: number) => Math.floor(floorM2 / UNIT_GROSS_M2.hotelDefault);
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

  /** The designs for one variant, and the best of them. */
  function withDesigns(o: Candidate): Option {
    const limitM2 = limitFor(o.v);
    const designs = buildDesigns({
      type: buildingType,
      plot: ring,
      plotM2: plotAreaM2,
      edges,
      env: o.env,
      variant: o.v,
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
      access: house ? null : accessCheckFor,
      landUseCheck,
      params: input.designParams,
    });
    return { ...o, designs, best: bestDesign(designs) };
  }
  const topMass = evaluate(new Set());
  const chosen = chooseVariant(evaluateAll(new Set()), topMass, withDesigns);
  const { env, mass, designs } = chosen;
  const best = chosen.best ?? null;
  const variant = chosen.v;
  const highRise = variant.clearance;
  const envelopeMode = env.length === 0 ? 'none' : highRise ? 'high-rise' : 'low-rise';

  // Binding rule: the one whose removal adds the most floor area.
  let binding: Binding = zone.far + bonus.bonusFar > FAR_CAP.value ? 'far-cap' : 'far';
  if (topMass.mass.usable < tFar - 1) {
    const groups: Group[] = ['setback', 'height', 'side', 'open'];
    const topHighRise = topMass.v.clearance;
    if (topHighRise) groups.push('clearance');
    if (topHighRise ? accessCapM2 < tFar : bigNeeded && !accessOk) groups.push('cap');
    let bestGain = 1;
    for (const g of groups) {
      const gain = evaluate(new Set([g])).mass.usable - topMass.mass.usable;
      if (gain <= bestGain) continue;
      bestGain = gain;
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
  // MR 33 ข้อ 2 applies to the realised building, not to the block estimate.
  const needsAccess =
    !house && (highRise || usable >= EXTRA_LARGE_M2.value || mass.heightM >= HIGH_RISE_M.value);
  if (needsAccess) checks.push(accessCheckFor(usable));
  const cond = landUseCondition(buildingType, usable, rooms(usable));
  const useMain = landUseCheck(usable, rooms(usable));
  if (useMain) checks.push(useMain);

  const notes: string[] = [];
  if (highRise) {
    notes.push(
      'High-rise rules apply: 6 m from every plot line and road, above and below ground (MR 33 ข้อ 4).',
    );
  } else if (bigNeeded && !accessOk && usable < tFar - 1) {
    notes.push(
      'The floor area needs a high-rise (23 m or more) or extra-large (10,000 m² or more) building. The plot fails the MR 33 ข้อ 2 access test, so the envelope stays below 23 m and 10,000 m².',
    );
  }
  if (frontages.length === 0)
    notes.push('No road frontage is set. Road setbacks and the height plane are not applied.');
  notes.push(
    'The plot edge stands in for the road boundary. We assume every wall has openings. Road widths are estimates unless you set them.',
  );
  notes.push(
    'The bylaw front space of ข้อ 52(6), 6 m or 12 m above 3 floors, is not applied. The side and all-round distances are applied.',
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
      `FAR bonus of ${num(bonus.bonusFar, 2)} added to the base FAR of ${zone.far} : 1. All bonuses together stay within 20% of the base (${BONUS_CAP_CLAUSE}).`,
    );
  notes.push(...dropped, ...preview);

  const topM = env.at(-1)?.z1 ?? 0;
  const planes = env.length ? buildPlanes(ring, edges, variant, dropPlane, topM) : [];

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
    access: bigNeeded ? accessOf(edges, usable) : null,
    accessCapM2: highRise && accessCapM2 < tFar ? accessCapM2 : null,
    dropPlane,
    use: { cond, maxWidthM, railDistanceM },
    binding,
  });

  return {
    ...base,
    maxFloorAreaM2: tFar,
    envelopeUsableM2: usable,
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
    binding: best
      ? bindingCard(
          binding,
          rules,
          best,
          tFar,
          usable,
          buildingType,
          widestSetbackRow(edges, variant),
        )
      : null,
  };
}

function variantNote(v: Variant, floors: number, accessOk: boolean): string {
  if (v.key === 'A-low')
    return 'The envelope is a building of 2 floors and 8 m or less. It skips the road setback on roads of 6 m or more.';
  if (v.id === 'A')
    return 'The envelope is a building up to 9 m high, with 2 m side distances. A taller building needs 3 m and holds no more floor area here.';
  if (v.id === 'C')
    return 'The envelope is a high-rise with 6 m clearance. It holds more floor area here than a building under 23 m.';
  return accessOk
    ? `A ${floors}-floor building under 23 m holds more floor area here than a high-rise with 6 m clearance.`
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
    if (!f && !e.water) return;
    const u = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len];
    const n = ccw ? [-u[1], u[0]] : [u[1], -u[0]]; // points into the plot
    const at = (p: XY, t: number, z: number): [number, number, number] => [
      p[0] + n[0] * t,
      p[1] + n[1] * t,
      z,
    ];
    if (e.water) {
      const d = waterSetbackM(e.water);
      planes.push({
        id: `setback-${i}`,
        label: `Water setback, edge ${i + 1}: ${num(d, 2)} m`,
        kind: 'setback',
        polygon: [at(e.a, d, 0), at(e.b, d, 0), at(e.b, d, topM), at(e.a, d, topM)],
      });
      return;
    }
    if (!f) return;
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
    // The strip kept clear: the plot minus every inner ring. The inner rings are the holes.
    const inner = cut(
      ring,
      edges.map((e) => band(e.a, e.b, CLEARANCE_M.value)),
    );
    planes.push({
      id: 'clearance',
      label: 'High-rise clearance: 6 m from plot lines and roads',
      kind: 'clearance',
      polygon: ring.map(([x, y]) => [x, y, 0]),
      ...(inner.length && { holes: inner.map((r) => r.map(([x, y]) => [x, y, 0])) }),
    });
  }
  return planes;
}
