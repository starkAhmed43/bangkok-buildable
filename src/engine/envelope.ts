import {
  CLEARANCE_M,
  HIGH_RISE_M,
  MAX_ENVELOPE_M,
  MIN_SLICE_M2,
  roadSetbackM,
  waterSetbackM,
} from '../rules/y10';
import type { FloorSlice, RoadFrontage, WaterEdge, XY } from '../types';
import { band, cut, ringsArea } from './clip';

export interface Edge {
  a: XY;
  b: XY;
  len: number;
  frontage: RoadFrontage | null;
  /** MR 55 ข้อ 42. A water edge has no frontage and no height plane. */
  water?: WaterEdge | null;
}

/** Rule groups. Turning one off shows how much floor area it removes. */
export type Group = 'setback' | 'height' | 'side' | 'clearance' | 'cap' | 'open';

/**
 * One way to build. Side distances come from the height bracket of the whole building
 * (MR 55 ข้อ 50) and apply on every floor.
 */
export interface Variant {
  key: 'A-low' | 'A' | 'B15' | 'B23' | 'C';
  /** Name shown to the user. */
  id: 'A' | 'B' | 'C';
  /** The envelope stops at this height. */
  maxM: number;
  maxFloors?: number;
  /** MR 55 ข้อ 41 strip rules apply (false only for a building of 2 floors and 8 m or less). */
  covered: boolean;
  /** Walls with openings, MR 55 ข้อ 50. */
  sideM: number;
  /** Space all round the building, bylaw ข้อ 55. */
  allRoundM: number;
  /** MR 33 ข้อ 4: 6 m from every plot line and road. */
  clearance: boolean;
}

const BELOW_HIGH_RISE_M = HIGH_RISE_M.value - 0.01;
export const VARIANTS: Record<Variant['key'], Variant> = {
  'A-low': {
    key: 'A-low',
    id: 'A',
    maxM: 8,
    maxFloors: 2,
    covered: false,
    sideM: 2,
    allRoundM: 1,
    clearance: false,
  },
  A: { key: 'A', id: 'A', maxM: 9, covered: true, sideM: 2, allRoundM: 1, clearance: false },
  B15: { key: 'B15', id: 'B', maxM: 15, covered: true, sideM: 3, allRoundM: 1, clearance: false },
  B23: {
    key: 'B23',
    id: 'B',
    maxM: BELOW_HIGH_RISE_M,
    covered: true,
    sideM: 3,
    allRoundM: 2,
    clearance: false,
  },
  C: {
    key: 'C',
    id: 'C',
    maxM: MAX_ENVELOPE_M,
    covered: true,
    sideM: 3,
    allRoundM: 2,
    clearance: true,
  },
};

export interface EnvelopeOpts {
  variant: Variant;
  /** Edges where a wider road (MR 55 ข้อ 45-46) replaces this edge's height plane. */
  dropPlane: Map<number, 'corner' | 'parallel'>;
  heights: number[];
  off?: Set<Group>;
}

/** Road setback for one frontage: the road setback, the space all round, the high-rise clearance. */
export function frontSetbackM(f: RoadFrontage, v: Variant, off?: Set<Group>): number {
  return Math.max(
    off?.has('setback') ? 0 : roadSetbackM(f.widthM, v.covered),
    off?.has('side') ? 0 : v.allRoundM,
    v.clearance && !off?.has('clearance') ? CLEARANCE_M.value : 0,
  );
}

/** Distance in metres from one plot edge to the building, before the height plane: the strip, the clearance and the side distances. */
export function stripM(e: Edge, v: Variant, off?: Set<Group>): number {
  const clear = v.clearance && !off?.has('clearance') ? CLEARANCE_M.value : 0;
  const plain = Math.max(clear, off?.has('side') ? 0 : Math.max(v.sideM, v.allRoundM));
  if (e.water) return Math.max(plain, off?.has('setback') ? 0 : waterSetbackM(e.water));
  return e.frontage ? frontSetbackM(e.frontage, v, off) : plain;
}

/** Distance in metres from each plot edge to the building at a slice with top height z1. */
function distances(edges: Edge[], z1: number, o: EnvelopeOpts): number[] {
  const { variant: v, off } = o;
  return edges.map((e, i) => {
    const strip = stripM(e, v, off);
    if (e.water || !e.frontage) return strip;
    const plane = off?.has('height') || o.dropPlane.has(i) ? 0 : z1 / 2 - e.frontage.widthM;
    return Math.max(0, strip, plane);
  });
}

/**
 * Legal volume, one slice per floor. Each edge cuts a strip off the plot.
 * The height plane uses the slice top (strict).
 */
export function buildSlices(plot: XY[], edges: Edge[], o: EnvelopeOpts): FloorSlice[] {
  const { maxM, maxFloors = Infinity } = o.variant;
  const slices: FloorSlice[] = [];
  let z = 0;
  let key = '';
  let rings: XY[][] = [];
  for (const h of o.heights) {
    const z1 = z + h;
    if (z1 > MAX_ENVELOPE_M || z1 > maxM || slices.length >= maxFloors) break;
    const d = distances(edges, z1, o);
    const k = d.map((v) => v.toFixed(3)).join();
    if (k !== key) {
      key = k;
      rings = cut(
        plot,
        edges.flatMap((e, i) => (d[i] > 0 ? [band(e.a, e.b, d[i])] : [])),
      );
    }
    if (ringsArea(rings) < MIN_SLICE_M2) break;
    slices.push({ z0: z, z1, rings });
    z = z1;
  }
  return slices;
}

const nextOf = (i: number, n: number) => (i + 1) % n;

/**
 * Runs of contiguous plot edges on the same road. Edges join when both are frontages
 * that pass `ok`, share a road id, and turn by less than `maxTurnDeg`. Each run lists
 * edge indexes in walking order.
 */
export function frontageRuns(
  edges: Edge[],
  ok: (f: RoadFrontage) => boolean = () => true,
  maxTurnDeg = 180,
): number[][] {
  const n = edges.length;
  const unit = (e: Edge) => [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len];
  const on = (i: number) => {
    const f = edges[i].frontage;
    return f !== null && ok(f);
  };
  const joins = (i: number) => {
    const [e, g] = [edges[i], edges[nextOf(i, n)]];
    if (!on(i) || !on(nextOf(i, n))) return false;
    const id = e.frontage!.roadId;
    if (id === null || id !== g.frontage!.roadId) return false;
    const [u, v] = [unit(e), unit(g)];
    return u[0] * v[0] + u[1] * v[1] >= Math.cos((maxTurnDeg * Math.PI) / 180) - 1e-9;
  };
  const runs: number[][] = [];
  const used = new Set<number>();
  const starts = Array.from({ length: n }, (_, i) => i).filter(
    (i) => on(i) && !joins((i + n - 1) % n),
  );
  // Every edge joins its neighbour: one closed run.
  if (starts.length === 0 && on(0)) starts.push(0);
  for (const s of starts) {
    const run = [s];
    used.add(s);
    for (let i = s; joins(i) && !used.has(nextOf(i, n)); i = nextOf(i, n)) {
      run.push(nextOf(i, n));
      used.add(nextOf(i, n));
    }
    runs.push(run);
  }
  return runs;
}

export const runLength = (edges: Edge[], run: number[]): number =>
  run.reduce((s, i) => s + edges[i].len, 0);

/**
 * MR 55 ข้อ 45-46: where a wider road governs, the narrower frontage keeps no height plane.
 * Corner: the plot front on the narrower road is at most 60 m (15 m for a shophouse).
 * Parallel roads: edges face each other within 60 m and the wider front is at most 60 m.
 * Edges on one road count together, and the whole run loses its plane.
 */
export function widerRoadGoverns(
  edges: Edge[],
  shophouse: boolean,
): Map<number, 'corner' | 'parallel'> {
  const dropped = new Map<number, 'corner' | 'parallel'>();
  const n = edges.length;
  const runs = frontageRuns(edges);
  const runOf = (i: number) => runs.find((r) => r.includes(i))!;
  edges.forEach((narrow, i) => {
    edges.forEach((wide, j) => {
      if (!narrow.frontage || !wide.frontage || narrow.frontage.widthM >= wide.frontage.widthM)
        return;
      const drop = (kind: 'corner' | 'parallel') => {
        for (const k of runOf(i)) {
          if (edges[k].frontage!.widthM < wide.frontage!.widthM) dropped.set(k, kind);
        }
      };
      const adjacent = nextOf(i, n) === j || nextOf(j, n) === i;
      if (adjacent) {
        if (runLength(edges, runOf(i)) <= (shophouse ? 15 : 60)) drop('corner');
        return;
      }
      const u = [
        (narrow.b[0] - narrow.a[0]) / narrow.len,
        (narrow.b[1] - narrow.a[1]) / narrow.len,
      ];
      const v = [(wide.b[0] - wide.a[0]) / wide.len, (wide.b[1] - wide.a[1]) / wide.len];
      const facing = u[0] * v[0] + u[1] * v[1] < -Math.cos((25 * Math.PI) / 180);
      const mid = [(narrow.a[0] + narrow.b[0]) / 2, (narrow.a[1] + narrow.b[1]) / 2];
      const gap = Math.abs((mid[0] - wide.a[0]) * -v[1] + (mid[1] - wide.a[1]) * v[0]);
      if (facing && gap <= 60 && runLength(edges, runOf(j)) <= 60) drop('parallel');
    });
  });
  return dropped;
}
