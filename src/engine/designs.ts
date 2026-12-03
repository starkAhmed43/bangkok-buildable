import {
  BASEMENT_FLOOR_M,
  CORE_SHARE_PCT,
  DETACHED_MAX_FLOORS,
  DETACHED_STALLS,
  isTall,
  MAIN_USE,
  MARKET_STALLS_PER_UNIT,
  MAX_BASEMENTS,
  NET_TO_GROSS,
  ROW,
  ROW_STALL_M,
  SHOPHOUSE_MAX_FLOORS,
  STALL_M2,
  TOWNHOUSE_MAX_FLOORS,
  UNIT_GROSS_M2,
} from '../rules/design';
import {
  PARKING_CLAUSE,
  RETAIL_PARKING_READING,
  ROW_BIG_UNIT_M2,
  requiredStalls,
  rowUnitStalls,
} from '../rules/parking';
import {
  EIA_UNITS,
  EXTRA_LARGE_M2,
  FAR_CLAUSE,
  HIGH_RISE_M,
  HOTEL_OPEN_SPACE_READING,
  HOTEL_ROOM_LIMIT,
  MIN_SLICE_M2,
  OPEN_SPACE_LARGEST_FLOOR_PCT,
  OSR_CLAUSE,
  PERVIOUS_SHARE,
} from '../rules/y10';
import type {
  BuildingType,
  Check,
  Design,
  DesignCheck,
  DesignFloor,
  DesignParam,
  FloorSlice,
  FloorUse,
  XY,
} from '../types';
import { count, num } from '../ui/format';
import { check, EPS, openSpaceLargestFloorCheck } from './checks';
import { intersect, isWithin, ringsArea } from './clip';
import type { Edge, Variant } from './envelope';
import {
  at,
  type Box,
  boxOf,
  centreOf,
  coreRect,
  courtyardOf,
  type Frame,
  fitTo,
  frameOf,
  layoutRows,
  lShape,
  PAD_M,
  padToBox,
  type RowLayout,
  rearGap,
  rect,
  rectOfArea,
  SAFETY_M2,
  shrinkTo,
  toST,
} from './shapes';

export interface DesignCtx {
  type: BuildingType;
  plot: XY[];
  plotM2: number;
  edges: Edge[];
  env: FloorSlice[];
  variant: Variant;
  /** Effective FAR: base plus bonus, capped. */
  far: number;
  baseFar: number;
  bonusFar: number;
  /** Most floor area this building may have, basements included. */
  limitM2: number;
  /** Extra public stalls of the station bonus. Their floor area is not counted (Plan ข้อ 54). */
  publicStalls: number;
  /** Most area one floor may cover, from the three open space tests. */
  coverageM2: number;
  osrPct: number;
  plotPct: number;
  plotClause: string;
  residential: boolean;
  /** The MR 33 ข้อ 2 access check for a building of this floor area. Null for a house type. */
  access: ((gfaM2: number) => Check) | null;
  /** The Plan ข้อ 17 use condition for this floor area and hotel room count. */
  landUseCheck: (gfaM2: number, rooms: number) => Check | null;
  params: Record<string, Record<string, number>>;
}

const ENVELOPE_CLAUSE = 'Envelope: MR 55 ข้อ 41-50; MR 33 ข้อ 4';
const fmt = (n: number) => num(n);

interface Layer {
  use: FloorUse;
  rings: XY[][];
  z0: number;
  z1: number;
  area: number;
}
interface RowInfo {
  unitW: number;
  depth: number;
  rows: number;
  longestM: number;
  rearM: number;
  rearMinM: number;
  cornerLenM: number | null;
}
interface Plan {
  layers: Layer[];
  basement: number;
  /** Floor area of all basement floors. It counts in FAR like every other floor. */
  basementM2: number;
  /** The footprint of each basement floor. It is smaller than the envelope floor when basements would use up the floor area limit. */
  basementRings: XY[][];
  /** Parking floor area left out of FAR and OSR: the extra public stalls (Plan ข้อ 54 para 2). */
  exemptM2: number;
  /** Floors left out at the top so that the parking fits in the basement cap. */
  trimmed: number;
  coreShare: number | null;
  units: number | null;
  required: number;
  target: number;
  provided: number;
  row?: RowInfo;
}
type P = Record<string, number>;
interface PSpec extends Omit<DesignParam, 'value'> {
  /** Values the search tries, the preferred one first. */
  grid: number[];
}
interface Cand {
  p: P;
  plan: Plan;
  checks: DesignCheck[];
  pass: boolean;
  gfa: number;
  /** Floor area without parking floors. The search maximises this. */
  usable: number;
}

interface Geo {
  ctx: DesignCtx;
  f: Frame;
  main: number;
  box: Box;
  e0: XY[][];
  plotT1: number;
  memo: Map<XY[][], XY[][][]>;
  masters: Map<string, XY[][]>;
  shapes: Map<string, Map<XY[][], XY[][]>>;
  layouts: Map<string, RowLayout | null>;
  cores: Map<XY[][], Map<number, XY[] | null>>;
}

/** The master footprint cut to floor k of the envelope. Equal slices share one result. */
function floorRings(g: Geo, master: XY[][], k: number): XY[][] {
  const m = g.memo.get(master) ?? [];
  g.memo.set(master, m);
  if (!m[k]) {
    const same = k > 0 && g.ctx.env[k].rings === g.ctx.env[k - 1].rings;
    // A master already cut to the ground slice stays as it is, so no edge is cut twice.
    m[k] =
      g.ctx.env[k].rings === g.e0
        ? master
        : same
          ? floorRings(g, master, k - 1)
          : intersect(master, g.ctx.env[k].rings);
  }
  return m[k];
}

function master(g: Geo, key: string, make: () => XY[][]): XY[][] {
  const m = g.masters.get(key) ?? make();
  g.masters.set(key, m);
  return m;
}

/** A shape built inside one envelope slice. Equal slices share one result. */
function shapeAt(g: Geo, key: string, shape: (e: XY[][]) => XY[][], e: XY[][]): XY[][] {
  const byKey = g.shapes.get(key) ?? new Map<XY[][], XY[][]>();
  g.shapes.set(key, byKey);
  const hit = byKey.get(e);
  if (hit) return hit;
  const made = shape(e);
  byKey.set(e, made);
  return made;
}

/** The core of a floor, or null if none fits. Equal floors share one result. */
function coreAt(g: Geo, rings: XY[][], sharePct: number): XY[] | null {
  const byShare = g.cores.get(rings) ?? new Map<number, XY[] | null>();
  g.cores.set(rings, byShare);
  if (!byShare.has(sharePct)) byShare.set(sharePct, coreRect(g.f, rings, sharePct));
  return byShare.get(sharePct)!;
}

/** Indexes of the floors (basements first) where no core fits. */
function coreFailOf(g: Geo, plan: Plan): number[] {
  const rings = [
    ...Array(plan.basement).fill(plan.basementRings),
    ...plan.layers.map((l) => l.rings),
  ];
  return rings.flatMap((r, i) => (coreAt(g, r, plan.coreShare!) ? [] : [i]));
}

/**
 * Stack floors from the ground up until `limitM2`. The last floor may be partial.
 * `useCap` limits the floor area of one use, such as the hotel rooms.
 */
function stack(
  g: Geo,
  footprint: (k: number) => XY[][],
  use: (k: number) => FloorUse,
  limitM2: number,
  useCap?: { use: FloorUse; m2: number },
): Layer[] {
  const { env } = g.ctx;
  const layers: Layer[] = [];
  let gfa = 0;
  for (let k = 0; k < env.length; k++) {
    let rings = footprint(k);
    let area = ringsArea(rings);
    let room = limitM2 - gfa;
    if (useCap && use(k) === useCap.use)
      room = Math.min(room, useCap.m2 - sumUse(layers, useCap.use));
    if (area < MIN_SLICE_M2 || room < MIN_SLICE_M2) break;
    if (area > room - SAFETY_M2) {
      rings = shrinkTo(rings, env[k].rings, room);
      area = ringsArea(rings);
    }
    layers.push({ use: use(k), rings, z0: env[k].z0, z1: env[k].z1, area });
    gfa += area;
  }
  return layers;
}

const sumUse = (layers: Layer[], u: FloorUse) =>
  layers.filter((l) => l.use === u).reduce((s, l) => s + l.area, 0);

function tallPlan(g: Geo, kind: string, p: P): Plan | null {
  const { ctx, f, e0 } = g;
  const { type } = ctx;
  const cap = ctx.coverageM2;
  const main = MAIN_USE[type];
  const ground: FloorUse = type === 'retail' || type === 'mixed' ? 'retail' : 'lobby';
  const shop = type === 'mixed' || type === 'retail';
  // Each floor gets its own shape inside its own slice, so a tower steps back under the height plane.
  const slab = (e: XY[][]) => {
    const b = boxOf(f, e);
    const sm = (b.s0 + b.s1) / 2;
    const w = b.s1 - b.s0;
    return fitTo(
      (k) => [
        rect(f, sm - (k * w) / 2 - PAD_M, sm + (k * w) / 2 + PAD_M, b.t0 - PAD_M, b.t0 + p.depth),
      ],
      e,
      cap,
    );
  };
  const lShaped = (e: XY[][]) => {
    const b = boxOf(f, e);
    return fitTo(
      (k) => [lShape(f, b, p.depth, k * (b.s1 - b.s0), (k * p.arm * (b.t1 - b.t0)) / 100)],
      e,
      cap,
    );
  };
  const podium = (e: XY[][]) => {
    const b = boxOf(f, e);
    const sm = (b.s0 + b.s1) / 2;
    const w = b.s1 - b.s0;
    return fitTo(
      (k) => [rect(f, sm - (k * w) / 2 - PAD_M, sm + (k * w) / 2 + PAD_M, b.t0 - 1, b.t1 + 1)],
      e,
      cap,
    );
  };
  const podiumAt = (e: XY[][]) => shapeAt(g, 'podium', podium, e);
  const tower = (e: XY[][]) => {
    const pod = podiumAt(e);
    if (pod.length === 0) return [];
    const a = (p.share / 100) * ringsArea(podiumAt(e0));
    return intersect([rectOfArea(f, centreOf(pod), a, 1.5)], pod);
  };
  let footprint: (k: number) => XY[][];
  let use: (k: number) => FloorUse;
  let inBasement = true;
  if (kind === 'podium-tower') {
    inBasement = p.basement === 1;
    footprint = (k) =>
      k < p.podium
        ? shapeAt(g, 'podium', podium, g.ctx.env[k].rings)
        : shapeAt(g, `tower${p.share}`, tower, g.ctx.env[k].rings);
    use = (k) =>
      k === 0
        ? ground
        : k >= p.podium
          ? main
          : inBasement
            ? shop
              ? 'retail'
              : main
            : shop && k < 2
              ? 'retail'
              : 'parking';
  } else {
    const [key, shape] =
      kind === 'slab' ? [`slab${p.depth}`, slab] : [`l${p.depth}-${p.arm}`, lShaped];
    footprint = (k) => shapeAt(g, key, shape, g.ctx.env[k].rings);
    use = (k) => (k === 0 ? ground : k < (type === 'mixed' ? 2 : 0) ? 'retail' : main);
  }

  const baseM2 = ringsArea(e0);
  const exemptStallsM2 = ctx.publicStalls * STALL_M2;
  const gross = p.unit ?? 0;
  const perFloor = (area: number) => Math.floor((area * (1 - p.core / 100)) / STALL_M2);
  // A scaled-down design: `p.cap` limits the floor area, `p.rooms` the hotel rooms.
  const limit = Math.min(ctx.limitM2 + exemptStallsM2, p.cap ?? Number.POSITIVE_INFINITY);
  const useCap = p.rooms ? { use: 'hotel' as const, m2: p.rooms * gross } : undefined;
  /** The plan with `b` basement floors, and at most `keep` floors above. Basements use floor area. */
  const withBasements = (b: number, keep = Number.POSITIVE_INFINITY): Plan | null => {
    // Basements count in FAR. They take at most half of the floor area limit.
    const basementRings = b * baseM2 > limit / 2 ? shrinkTo(e0, e0, limit / (2 * b)) : e0;
    const bM2 = ringsArea(basementRings);
    const all = stack(g, footprint, use, limit - b * bM2, useCap);
    const layers = all.slice(0, keep);
    if (layers.length === 0) return null;
    const gfa = layers.reduce((s, l) => s + l.area, 0);
    const homes =
      type === 'condo' || type === 'mixed' ? Math.floor(sumUse(layers, 'residential') / gross) : 0;
    const rooms = type === 'hotel' ? Math.floor(sumUse(layers, 'hotel') / gross) : 0;
    const required =
      ctx.publicStalls +
      requiredStalls(type, {
        units: homes,
        rowStalls: 0,
        unitNetM2: gross * NET_TO_GROSS,
        hotelRooms: rooms,
        officeM2: sumUse(layers, 'office') + (type === 'office' ? sumUse(layers, 'lobby') : 0),
        retailM2: sumUse(layers, 'retail'),
        buildingM2: gfa - sumUse(layers, 'parking'),
        heightM: layers.at(-1)!.z1,
      });
    const target = Math.max(required, Math.ceil(MARKET_STALLS_PER_UNIT * (homes + rooms)));
    const provided = inBasement
      ? b * perFloor(bM2)
      : layers.filter((l) => l.use === 'parking').reduce((s, l) => s + perFloor(l.area), 0);
    const parkingM2 = b * bM2 + sumUse(layers, 'parking');
    return {
      layers,
      basement: b,
      basementM2: b * bM2,
      basementRings,
      exemptM2: Math.min(exemptStallsM2, parkingM2),
      trimmed: all.length - layers.length,
      coreShare: p.core,
      units: type === 'hotel' ? rooms : homes > 0 ? homes : null,
      required,
      target,
      provided,
    };
  };
  if (!inBasement || perFloor(baseM2) <= 0) return withBasements(0);
  // The fewest basement floors that give the stalls, up to the cap.
  let plan: Plan | null = null;
  for (let b = 0; b <= MAX_BASEMENTS; b++) {
    const next = withBasements(b);
    if (!next) break;
    plan = next;
    if (next.provided >= next.target) break;
  }
  // At the basement cap, leave out top floors until the stalls fit.
  if (plan && plan.basement === MAX_BASEMENTS && plan.provided < plan.target)
    for (let n = plan.layers.length - 1; n >= 1; n--) {
      const next = withBasements(MAX_BASEMENTS, n);
      if (next && next.provided >= next.target) return next;
    }
  return plan;
}

function housePlan(g: Geo, kind: string, p: P): Plan | null {
  const { ctx, f, box, e0 } = g;
  const { type, env } = ctx;
  let rows: RowInfo | undefined;
  let m: XY[][];
  let units = 1;
  let widths: number[] = [];
  if (type === 'detached') {
    const c = at(f, (box.s0 + box.s1) / 2, (box.t0 + box.t1) / 2);
    const a = (p.footprint / 100) * ctx.plotM2;
    m = master(g, `${kind}${p.footprint}`, () =>
      intersect(
        kind === 'courtyard'
          ? courtyardOf(f, c, a, 1.4)
          : [rectOfArea(f, c, a, kind === 'wide' ? 2.2 : 1)],
        e0,
      ),
    );
  } else {
    const t = type as 'townhouse' | 'shophouse';
    const rearMin = ROW.rearYardM[t];
    const rear = kind === 'row-rear-yard' ? Math.max(p.rear, rearMin) : rearMin;
    const depth = Math.min(p.depth, ROW.maxDepthM, g.plotT1 - rear - box.t0);
    if (depth < ROW.minDepthM) return null;
    const corner = kind === 'corner-unit' ? cornerEnd(g) : null;
    if (kind === 'corner-unit' && corner === null) return null;
    const key = `${kind}|${p.w}|${depth}|${p.cornerW}`;
    if (!g.layouts.has(key))
      g.layouts.set(
        key,
        layoutRows(f, box, e0, {
          w: p.w,
          depth,
          maxUnits: ROW.maxUnits,
          maxLenM: ROW.maxLengthM,
          gapM: ROW.gapM,
          fromEnd: corner === 'end',
          ...(corner && { firstW: p.cornerW }),
        }),
      );
    const layout = g.layouts.get(key);
    if (!layout) return null;
    m = intersect(
      layout.rects.map((r) => padToBox(f, box, r)),
      e0,
    );
    units = layout.units;
    widths = Array.from({ length: units }, (_, i) => (corner && i === 0 ? p.cornerW : p.w));
    rows = {
      unitW: p.w,
      depth,
      rows: layout.rects.length,
      longestM: layout.longestM,
      rearM: Math.min(...layout.rects.map((r) => rearGap(g.f, ctx.plot, r))),
      rearMinM: rearMin,
      cornerLenM: corner ? depth : null,
    };
  }
  const layers: Layer[] = [];
  for (let k = 0; k < Math.min(p.floors, env.length); k++) {
    const rings = floorRings(g, m, k);
    const area = ringsArea(rings);
    if (area < MIN_SLICE_M2) break;
    layers.push({
      use: type === 'shophouse' && k === 0 ? 'retail' : 'residential',
      rings,
      z0: env[k].z0,
      z1: env[k].z1,
      area,
    });
  }
  if (layers.length === 0) return null;
  // Each unit has all floors of the building. Stalls fit in one row across the unit width.
  const required = requiredStalls(type, {
    units,
    rowStalls: widths.reduce(
      (s, w) => s + rowUnitStalls(w * (rows?.depth ?? 0) * layers.length),
      0,
    ),
    unitNetM2: 0,
    hotelRooms: 0,
    officeM2: 0,
    retailM2: 0,
    buildingM2: 0,
    heightM: 0,
  });
  const provided =
    type === 'detached'
      ? DETACHED_STALLS
      : widths.reduce((s, w) => s + Math.floor(w / ROW_STALL_M.width), 0);
  return {
    layers,
    basement: 0,
    basementM2: 0,
    basementRings: e0,
    exemptM2: 0,
    trimmed: 0,
    coreShare: null,
    units,
    required,
    target: required,
    provided,
    row: rows,
  };
}

/** Which end of the main edge the corner is at, from the adjacent road edge. Null if none. */
function cornerEnd(g: Geo): 'start' | 'end' | null {
  const { edges } = g.ctx;
  const n = edges.length;
  const side = [(g.main + 1) % n, (g.main + n - 1) % n].find((i) => edges[i].frontage);
  if (side === undefined) return null;
  const e = edges[side];
  const s = toST(g.f, [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2])[0];
  return s > (g.box.s0 + g.box.s1) / 2 ? 'end' : 'start';
}

const dc = (c: Check, failFloors: number[] = []): DesignCheck => ({
  ...c,
  failFloors: c.pass ? [] : failFloors,
});

/** Index of the floors whose area is within 0.5 m² of the largest. */
const largest = (areas: number[], offset: number) => {
  const top = Math.max(...areas);
  return areas.flatMap((a, i) => (a >= top - 0.5 ? [i + offset] : []));
};

/** Floor names as the panel shows them: B2, B1, 1, 2... Basements come first. */
const floorLabel = (plan: Plan, i: number) =>
  i < plan.basement ? `B${plan.basement - i}` : `${i - plan.basement + 1}`;

/** "Floors 9-13 are", "Floor 4 is", "Floors 2, 5-6 are". Runs of floors join. */
export function floorRange(names: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < names.length; i++) {
    let j = i;
    while (Number(names[j + 1]) === Number(names[j]) + 1) j++;
    parts.push(j > i ? `${names[i]}-${names[j]}` : names[i]);
    i = j;
  }
  return `${names.length > 1 ? 'Floors' : 'Floor'} ${parts.join(', ')} ${names.length > 1 ? 'are' : 'is'}`;
}

/**
 * All checks of a plan. `envFail` and `coreFail` index into the floor list (basements first).
 * The search assumes both are empty. The chosen plan gets them from the real geometry.
 */
function checksOf(g: Geo, plan: Plan, envFail: number[], coreFail: number[]): DesignCheck[] {
  const { ctx } = g;
  const { layers } = plan;
  // Every floor counts, basements too (Plan ข้อ 4). Only the extra public parking of the station bonus does not.
  const gfa = layers.reduce((s, l) => s + l.area, 0) + plan.basementM2;
  const counted = gfa - plan.exemptM2;
  const areas = layers.map((l) => l.area);
  // A basement lies under the ground, so it does not cover open space.
  const foot = Math.max(...areas);
  const open = ctx.plotM2 - foot;
  const top = largest(areas, plan.basement);
  // The largest of the three open space tests. Planting is a share of it (Plan ข้อ 17(2)).
  const openNeeded = Math.max(
    (ctx.osrPct / 100) * counted,
    (ctx.plotPct / 100) * ctx.plotM2,
    ctx.residential ? (OPEN_SPACE_LARGEST_FLOOR_PCT.value / 100) * foot : 0,
  );
  const farNotes = [
    ctx.bonusFar > 0
      ? `Base FAR of ${ctx.baseFar} : 1 plus a bonus of ${num(ctx.bonusFar, 2)} (Plan ข้อ 51-57).`
      : '',
    plan.exemptM2 > 0
      ? `The ${fmt(plan.exemptM2)} m² of extra public parking is not counted (Plan ข้อ 54).`
      : '',
  ].filter(Boolean);
  const out: DesignCheck[] = [
    dc(
      check(
        'far',
        'Floor area ratio',
        counted / ctx.plotM2,
        ctx.far,
        '',
        FAR_CLAUSE,
        true,
        farNotes.join(' ') || undefined,
      ),
    ),
    dc(
      check('osr', 'Open space ratio', (open / counted) * 100, ctx.osrPct, '%', OSR_CLAUSE, false),
      top,
    ),
    dc(
      check(
        'open-plot',
        'Open space on plot',
        (open / ctx.plotM2) * 100,
        ctx.plotPct,
        '%',
        ctx.plotClause,
        false,
        ctx.type === 'hotel' ? HOTEL_OPEN_SPACE_READING : undefined,
      ),
      top,
    ),
  ];
  if (ctx.residential) out.push(dc(openSpaceLargestFloorCheck(open, foot), top));
  out.push(
    dc(
      check(
        'pervious',
        'Planting area on the ground',
        open,
        (PERVIOUS_SHARE.value / 100) * openNeeded,
        'm²',
        PERVIOUS_SHARE.clause,
        false,
        `Assumes all open space on the ground can be planted. Paving, pools and basement decks are not taken off. The limit is ${PERVIOUS_SHARE.value}% of the open space the rules ask for.`,
      ),
      top,
    ),
  );
  const outside = envFail.length;
  out.push(
    dc(
      check('envelope', 'Floors outside the envelope', outside, 0, 'floors', ENVELOPE_CLAUSE, true),
      envFail,
    ),
    dc(
      check(
        'height-class',
        'Height within the envelope',
        layers.at(-1)!.z1,
        ctx.variant.maxM,
        'm',
        ENVELOPE_CLAUSE,
        true,
      ),
    ),
  );
  const parkingFloors = [
    ...Array.from({ length: plan.basement }, (_, i) => i),
    ...layers.flatMap((l, i) => (l.use === 'parking' ? [i + plan.basement] : [])),
  ];
  out.push(
    dc(
      check(
        'parking',
        'Parking stalls',
        plan.provided,
        plan.required,
        'stalls',
        PARKING_CLAUSE,
        false,
        isTall(ctx.type)
          ? `Stalls come from ${STALL_M2} m² per stall in podium or basement floors (assumed). A basement counts in FAR. The basement stops at ${MAX_BASEMENTS} floors.${ctx.type === 'retail' || ctx.type === 'mixed' ? ` ${RETAIL_PARKING_READING}` : ''}`
          : ctx.type === 'detached'
            ? `The house has ${DETACHED_STALLS} carport stalls (assumed).`
            : `One row of stalls, ${ROW_STALL_M.width} m by ${ROW_STALL_M.length} m each, fits across each unit width in the front yard or on the ground floor (assumed). A unit of more than ${ROW_BIG_UNIT_M2} m² needs 1 stall per 120 m².`,
      ),
      parkingFloors,
    ),
  );
  // MR 33 ข้อ 2 applies to a building of 23 m or more, or 10,000 m² or more.
  if (ctx.access && (layers.at(-1)!.z1 >= HIGH_RISE_M.value || gfa >= EXTRA_LARGE_M2.value))
    out.push(dc(ctx.access(gfa)));
  const use = ctx.landUseCheck(gfa, plan.units ?? 0);
  if (use) out.push(dc(use));
  if (plan.coreShare !== null) {
    const v = plan.coreShare;
    const { min, max } = CORE_SHARE_PCT;
    const margin = Math.min(v - min, max - v);
    const range = `${min}-${max}%`;
    const base = check(
      'core',
      'Core share',
      v,
      v > max ? max : min,
      '%',
      `Core ${min} to ${max}% of floor area (assumed)`,
      false,
      'The core holds lifts, stairs and shafts.',
    );
    out.push(
      dc(
        coreFail.length === 0
          ? { ...base, pass: margin >= -EPS, margin, shown: `${v}% (range ${range})` }
          : {
              // On the failing floors no core fits, so the share there is 0.
              ...base,
              value: 0,
              limit: min,
              pass: false,
              margin: -min,
              shown: `0% on those floors (range ${range})`,
              note:
                coreFail.length === plan.basement + layers.length
                  ? `No ${range} core fits this floor shape.`
                  : `${floorRange(coreFail.map((i) => floorLabel(plan, i)))} too narrow for a ${range} core.`,
            },
        coreFail,
      ),
    );
  }
  const r = plan.row;
  if (r) {
    const t = ctx.type as 'townhouse' | 'shophouse';
    const clause = t === 'shophouse' ? 'MR 55 ข้อ 2, 4, 34' : 'MR 55 ข้อ 3, 4, 36';
    out.push(
      dc(check('unit-width', 'Unit width', r.unitW, ROW.unitWidthM.min, 'm', clause, false)),
      dc(
        check(
          'unit-area',
          'Ground floor per unit',
          r.unitW * r.depth,
          ROW.groundAreaM2[t],
          'm²',
          clause,
          false,
        ),
      ),
      dc(
        check(
          'row-length',
          'Longest row',
          r.longestM,
          ROW.maxLengthM,
          'm',
          clause,
          true,
          `A row holds at most ${ROW.maxUnits} units and ${ROW.maxLengthM} m. Rows keep ${ROW.gapM} m between them.`,
        ),
      ),
      dc(check('rear-yard', 'Rear yard', r.rearM, r.rearMinM, 'm', clause, false)),
    );
    if (r.cornerLenM !== null)
      out.push(
        dc(
          check(
            'corner-length',
            'Length along the narrower road',
            r.cornerLenM,
            ROW.cornerLengthM[t],
            'm',
            'MR 55 ข้อ 46',
            true,
          ),
        ),
      );
  }
  return out;
}

const better = (a: Cand, b: Cand): boolean => {
  if (a.pass !== b.pass) return a.pass;
  if (Math.abs(a.usable - b.usable) > 1) return a.usable > b.usable;
  return a.plan.layers.length < b.plan.layers.length;
};

/** Floor area and room limits where a use condition stops. A scaled-down design stays within one. */
function capsOf(g: Geo): P[] {
  const { type, limitM2 } = g.ctx;
  const m2 =
    type === 'office' ? [10000] : type === 'retail' || type === 'mixed' ? [10000, 5000] : [];
  return [
    ...(type === 'hotel' ? [{ rooms: HOTEL_ROOM_LIMIT }] : []),
    ...m2.filter((v) => v < limitM2).map((cap) => ({ cap })),
  ];
}

function search(g: Geo, kind: string, specs: PSpec[], build: (p: P) => Plan | null): Cand | null {
  const over = g.ctx.params[kind] ?? {};
  let all: P[] = [{}];
  for (const s of specs) {
    // A value outside the slider range is moved to the nearest end. One that is not a number is ignored.
    const set = Number.isFinite(over[s.id])
      ? Math.min(s.max, Math.max(s.min, over[s.id]))
      : undefined;
    const vals = set !== undefined ? [set] : s.grid;
    all = all.flatMap((p) => vals.map((v) => ({ ...p, [s.id]: v })));
  }
  const bestOf = (extra: P): Cand | null => {
    let best: Cand | null = null;
    for (const grid of all) {
      const p = { ...grid, ...extra };
      const plan = build(p);
      if (!plan) continue;
      let checks = checksOf(g, plan, [], []);
      let pass = checks.every((c) => c.pass);
      // The core is placed only for a design that passes the rest.
      const coreFail = pass && plan.coreShare !== null ? coreFailOf(g, plan) : [];
      if (coreFail.length > 0) {
        checks = checksOf(g, plan, [], coreFail);
        pass = false;
      }
      const cand: Cand = {
        p,
        plan,
        checks,
        pass,
        gfa: plan.layers.reduce((s, l) => s + l.area, 0) + plan.basementM2,
        usable: plan.layers.filter((l) => l.use !== 'parking').reduce((s, l) => s + l.area, 0),
      };
      if (!best || better(cand, best)) best = cand;
    }
    return best;
  };
  let best = bestOf({});
  // If nothing passes, try smaller designs. Each limit is a use condition that may be the cause.
  if (!best?.pass)
    for (const extra of capsOf(g)) {
      const cand = bestOf(extra);
      if (cand && (!best || better(cand, best))) best = cand;
      if (best?.pass) break;
    }
  return best;
}

/** The failing check furthest over its limit, or if all pass, the one with the least margin. */
function bindingOf(checks: DesignCheck[]): string | null {
  const rel = (c: DesignCheck) => c.margin / (c.limit || 1);
  const failed = checks.filter((c) => !c.pass);
  if (failed.length) return failed.reduce((a, b) => (rel(b) < rel(a) ? b : a)).id;
  const live = checks.filter(
    (c) => c.pass && c.limit > 0 && !['unit-width', 'core'].includes(c.id),
  );
  return live.length ? live.reduce((a, b) => (rel(b) < rel(a) ? b : a)).id : null;
}

interface Kind {
  id: string;
  name: string;
  specs: PSpec[];
  build: (g: Geo, p: P) => Plan | null;
  /** Plain description of the result. */
  say: (g: Geo, c: Cand) => string;
}

const spec = (
  id: string,
  label: string,
  unit: string,
  min: number,
  max: number,
  step: number,
  grid: number[],
): PSpec => ({ id, label, unit, min, max, step, grid });

function parkingSentence(plan: Plan): string {
  const pod = plan.layers.filter((l) => l.use === 'parking').length;
  if (plan.basement > 0) return `Parking in ${count(plan.basement, 'basement floor')}.`;
  return pod > 0 ? `Parking in ${count(pod, 'podium floor')}.` : '';
}

/** Homes (condo, mixed use) or hotel rooms. Empty below the threshold. */
export function eiaNote(units: number | null, type: BuildingType): string {
  if (units === null || units < EIA_UNITS) return '';
  return `A building with ${EIA_UNITS} or more ${type === 'hotel' ? 'rooms' : 'units'} usually needs an environmental impact assessment (EIA) before a permit. The tool does not check this.`;
}

function tallSummary(lead: string, c: Cand, type: BuildingType): string {
  const { plan } = c;
  const units =
    plan.units === null ? '' : `About ${count(plan.units, 'unit')}, assumed ${c.p.unit} m² each.`;
  const scaled = [
    c.p.rooms ? `Scaled down to ${c.p.rooms} rooms to stay within the use condition.` : '',
    c.p.cap ? `Scaled down to ${fmt(c.p.cap)} m² to stay within the use condition.` : '',
    plan.trimmed > 0
      ? `The top ${count(plan.trimmed, 'floor')} ${plan.trimmed === 1 ? 'is' : 'are'} left out so that the parking fits in ${count(MAX_BASEMENTS, 'basement floor')}.`
      : '',
  ];
  return [
    lead,
    `${count(plan.layers.length, 'floor')}, ${fmt(c.gfa - plan.basementM2)} m² above ground.`,
    parkingSentence(plan),
    units,
    ...scaled,
    eiaNote(plan.units, type),
  ]
    .filter(Boolean)
    .join(' ');
}

function tallKinds(type: BuildingType): Kind[] {
  const shop = type === 'mixed' || type === 'retail';
  const common: PSpec[] = [
    ...(type === 'condo' || type === 'mixed' || type === 'hotel'
      ? [
          spec(
            'unit',
            type === 'hotel' ? 'Room size, gross (assumed)' : 'Unit size, gross (assumed)',
            'm²',
            UNIT_GROSS_M2.min,
            UNIT_GROSS_M2.max,
            5,
            [type === 'hotel' ? UNIT_GROSS_M2.hotelDefault : UNIT_GROSS_M2.default],
          ),
        ]
      : []),
    spec('core', 'Core share of floor area (assumed)', '%', 10, 20, 1, [CORE_SHARE_PCT.default]),
  ];
  const kinds: Kind[] = [
    {
      id: 'slab',
      name: 'Slab',
      specs: [spec('depth', 'Bar depth', 'm', 10, 30, 1, [18, 15, 22, 12]), ...common],
      build: (g, p) => tallPlan(g, 'slab', p),
      say: (_, c) => tallSummary(`One bar, ${c.p.depth} m deep, along the main road.`, c, type),
    },
    {
      id: 'podium-tower',
      name: 'Podium and tower',
      specs: [
        spec(
          'podium',
          'Podium floors',
          'floors',
          1,
          8,
          1,
          shop ? [3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8],
        ),
        spec('share', 'Tower share of podium', '%', 30, 90, 5, [80, 70, 60, 50, 40]),
        spec('basement', 'Parking in basement (1) or podium (0)', '', 0, 1, 1, [1, 0]),
        ...common,
      ],
      build: (g, p) => tallPlan(g, 'podium-tower', p),
      say: (_, c) => {
        const podium = Math.min(c.p.podium, c.plan.layers.length);
        return tallSummary(
          c.plan.layers.length > podium
            ? `A ${podium}-floor podium with a tower on top. The tower is ${c.p.share}% of the podium.`
            : `A ${podium}-floor podium with no tower.`,
          c,
          type,
        );
      },
    },
    {
      id: 'l-shape',
      name: 'L-shape',
      specs: [
        spec('depth', 'Bar depth', 'm', 10, 24, 1, [15, 18, 12]),
        spec('arm', 'Arm length', '% of plot depth', 40, 100, 5, [70, 100, 50]),
        ...common,
      ],
      build: (g, p) => tallPlan(g, 'l-shape', p),
      // The L fits more plot shapes than twin towers, and keeps the open space in one piece.
      say: (_, c) =>
        tallSummary(
          `Two bars joined at a corner, each ${c.p.depth} m deep. This keeps the open space in one piece.`,
          c,
          type,
        ),
    },
  ];
  return kinds;
}

function houseKinds(g: Geo): Kind[] {
  const { type, env } = g.ctx;
  if (type === 'detached') {
    const capPct = Math.floor(((g.ctx.coverageM2 / g.ctx.plotM2) * 100) / 5) * 5;
    const grid = [...new Set([capPct, 50, 40, 30, 20, 10])].filter((v) => v <= capPct && v >= 5);
    const maxF = Math.min(DETACHED_MAX_FLOORS, env.length);
    const floors = Array.from({ length: maxF }, (_, i) => maxF - i);
    const specs = [
      spec('floors', 'Floors', 'floors', 1, DETACHED_MAX_FLOORS, 1, floors),
      spec('footprint', 'Footprint', '% of plot', 5, 80, 5, grid),
    ];
    const say = (shape: string) => (_: Geo, c: Cand) =>
      `${shape} ${count(c.plan.layers.length, 'floor')}, ${fmt(c.gfa)} m². It covers ${c.p.footprint}% of the plot.`;
    return [
      {
        id: 'compact',
        name: 'Compact house',
        specs,
        build: (g2, p) => housePlan(g2, 'compact', p),
        say: say('A square block.'),
      },
      {
        id: 'wide',
        name: 'Wide house',
        specs,
        build: (g2, p) => housePlan(g2, 'wide', p),
        say: say('A long block along the road.'),
      },
      {
        id: 'courtyard',
        name: 'Courtyard house',
        specs,
        build: (g2, p) => housePlan(g2, 'courtyard', p),
        say: say('A block around an open court.'),
      },
    ];
  }
  const t = type as 'townhouse' | 'shophouse';
  const maxF = Math.min(
    t === 'shophouse' ? SHOPHOUSE_MAX_FLOORS : TOWNHOUSE_MAX_FLOORS,
    env.length,
  );
  const floors = Array.from({ length: maxF }, (_, i) => maxF - i).filter(
    (v) => v >= Math.min(2, maxF),
  );
  const noun = t === 'shophouse' ? 'shophouse' : 'townhouse';
  const base = [
    spec('floors', 'Floors', 'floors', 1, maxF, 1, floors),
    spec('w', 'Unit width', 'm', ROW.unitWidthM.min, ROW.unitWidthM.max, 0.5, [5, 4, 6]),
  ];
  const depth = spec(
    'depth',
    'Unit depth',
    'm',
    ROW.minDepthM,
    ROW.maxDepthM,
    1,
    t === 'shophouse' ? [15, 12, 8] : [16, 12, 8],
  );
  const say = (extra: (r: RowInfo, c: Cand) => string) => (_: Geo, c: Cand) => {
    const r = c.plan.row!;
    return `${count(c.plan.units!, `${noun} unit`)}, each ${r.unitW} m wide and ${r.depth} m deep, in ${count(r.rows, 'row')}. ${count(c.plan.layers.length, 'floor')}, ${fmt(c.gfa)} m². ${extra(r, c)}`.trim();
  };
  const rearSay = (r: RowInfo) => `The rear yard is ${num(r.rearM, 1)} m.`;
  return [
    {
      id: 'row',
      name: `${noun[0].toUpperCase()}${noun.slice(1)} row`,
      specs: [...base, depth],
      build: (g2, p) => housePlan(g2, 'row', p),
      say: say(rearSay),
    },
    {
      id: 'row-rear-yard',
      name: 'Row with rear yard',
      // A shorter row that leaves a large rear yard for shared open space.
      specs: [
        ...base,
        { ...depth, grid: [12, 8] },
        spec('rear', 'Rear yard', 'm', ROW.rearYardM[t], 20, 1, [10, 6, 15]),
      ],
      build: (g2, p) => housePlan(g2, 'row-rear-yard', p),
      say: say(rearSay),
    },
    {
      id: 'corner-unit',
      name: 'Row with corner unit',
      specs: [...base, depth, spec('cornerW', 'Corner unit width', 'm', 6, 12, 1, [8, 6, 10])],
      build: (g2, p) => housePlan(g2, 'corner-unit', p),
      say: say((_r, c) => `The corner unit is ${c.p.cornerW} m wide.`),
    },
  ];
}

/** Turn the chosen plan into a design, with real geometry checks for the envelope and the core. */
function finish(g: Geo, kind: Kind, c: Cand): Design {
  const { ctx } = g;
  const { plan } = c;
  const floors: DesignFloor[] = [];
  const base = plan.basement > 0 ? plan.basementM2 / plan.basement : 0;
  for (let i = plan.basement; i >= 1; i--)
    floors.push({
      z0: -BASEMENT_FLOOR_M * i,
      z1: -BASEMENT_FLOOR_M * (i - 1),
      rings: plan.basementRings,
      use: 'parking',
      areaM2: base,
      core: null,
    });
  for (const l of plan.layers)
    floors.push({ z0: l.z0, z1: l.z1, rings: l.rings, use: l.use, areaM2: l.area, core: null });
  const envFail: number[] = [];
  const coreFail: number[] = [];
  floors.forEach((fl, i) => {
    const k = i - plan.basement;
    if (!isWithin(fl.rings, ctx.env[Math.max(0, k)].rings)) envFail.push(i);
    if (plan.coreShare !== null) {
      fl.core = coreAt(g, fl.rings, plan.coreShare);
      if (!fl.core) coreFail.push(i);
    }
  });
  const checks = checksOf(g, plan, envFail, coreFail);
  const gfa = c.gfa;
  const foot = Math.max(...plan.layers.map((l) => l.area));
  return {
    id: kind.id,
    kind: kind.id,
    name: kind.name,
    summary: kind.say(g, c),
    params: kind.specs.map(({ grid: _, ...s }) => ({ ...s, value: c.p[s.id] })),
    floors,
    metrics: {
      gfaM2: gfa,
      far: (gfa - plan.exemptM2) / ctx.plotM2,
      heightM: plan.layers.at(-1)!.z1,
      floors: plan.layers.length,
      footprintM2: foot,
      openSpaceM2: ctx.plotM2 - foot,
      units: plan.units,
      parkingRequired: plan.required,
      parkingProvided: plan.provided,
    },
    checks,
    pass: checks.every((k) => k.pass),
    bindingCheckId: bindingOf(checks),
  };
}

/** One design per kind for the building type. Each is the best of a small grid, or the user's values. */
export function buildDesigns(ctx: DesignCtx): Design[] {
  if (ctx.env.length === 0) return [];
  const e0 = ctx.env[0].rings;
  const { frame, main } = frameOf(ctx.edges);
  const box = boxOf(frame, e0);
  const g: Geo = {
    ctx,
    f: frame,
    main,
    box,
    e0,
    plotT1: boxOf(frame, [ctx.plot]).t1,
    memo: new Map(),
    masters: new Map(),
    shapes: new Map(),
    layouts: new Map(),
    cores: new Map(),
  };
  const designs: Design[] = [];
  for (const kind of isTall(ctx.type) ? tallKinds(ctx.type) : houseKinds(g)) {
    const best = search(g, kind.id, kind.specs, (p) => kind.build(g, p));
    if (best) designs.push(finish(g, kind, best));
  }
  return designs;
}

/** Floor area above ground without parking floors. */
export const usableM2 = (d: Design): number =>
  d.floors.filter((f) => f.z0 >= 0 && f.use !== 'parking').reduce((s, f) => s + f.areaM2, 0);

/** The passing design with the most usable floor area, or the one with the most if none pass. */
export function bestDesign(designs: Design[]): Design | null {
  let best: Design | null = null;
  for (const d of designs)
    if (!best || (d.pass !== best.pass ? d.pass : usableM2(d) > usableM2(best))) best = d;
  return best;
}
