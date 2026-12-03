import type { XY } from '../types';
import { intersect, isWithin, ringsArea } from './clip';
import type { Edge } from './envelope';
import { centroid, pointInRing, scaleAbout, signedArea } from './geo';

/** Plan axes: s runs along the main road edge, t runs from that edge into the plot. */
export interface Frame {
  u: XY;
  n: XY;
}
export interface Box {
  s0: number;
  s1: number;
  t0: number;
  t1: number;
}

/** Area kept below a target, so that rounding to a millimetre never pushes a check over its limit. */
export const SAFETY_M2 = 0.25;
/**
 * Design rectangles reach this far past the envelope box, so their edges never lie on an
 * envelope edge. Clipper2 can fail when two edges nearly coincide. The clip trims the excess.
 */
export const PAD_M = 0.5;
/** Envelope edges are rounded to 1 mm, so a row that fits by this much still fits. */
const FIT_TOL_M = 0.003;

export const at = (f: Frame, s: number, t: number): XY => [
  s * f.u[0] + t * f.n[0],
  s * f.u[1] + t * f.n[1],
];
export const toST = (f: Frame, p: XY): [number, number] => [
  p[0] * f.u[0] + p[1] * f.u[1],
  p[0] * f.n[0] + p[1] * f.n[1],
];
export const rect = (f: Frame, s0: number, s1: number, t0: number, t1: number): XY[] => [
  at(f, s0, t0),
  at(f, s1, t0),
  at(f, s1, t1),
  at(f, s0, t1),
];

/** Frame along the longest road edge, or the longest edge if no edge faces a road. */
export function frameOf(edges: Edge[]): { frame: Frame; main: number } {
  const ids = edges.flatMap((e, i) => (e.frontage ? [i] : []));
  const pool = ids.length ? ids : edges.map((_, i) => i);
  const main = pool.reduce((a, b) => (edges[b].len > edges[a].len ? b : a));
  const e = edges[main];
  const k = signedArea(edges.map((x) => x.a)) >= 0 ? 1 : -1;
  const u: XY = [(k * (e.b[0] - e.a[0])) / e.len, (k * (e.b[1] - e.a[1])) / e.len];
  return { frame: { u, n: [-u[1], u[0]] }, main };
}

export function boxOf(f: Frame, rings: XY[][]): Box {
  const st = rings.flat().map((p) => toST(f, p));
  return {
    s0: Math.min(...st.map((p) => p[0])),
    s1: Math.max(...st.map((p) => p[0])),
    t0: Math.min(...st.map((p) => p[1])),
    t1: Math.max(...st.map((p) => p[1])),
  };
}

const outer = (rings: XY[][]): XY[] | undefined =>
  rings.filter((r) => signedArea(r) > 0).sort((a, b) => signedArea(b) - signedArea(a))[0];

export const centreOf = (rings: XY[][]): XY => centroid(outer(rings) ?? rings[0]);

/** Shrink `make(k)` (its area grows with k) until the part inside `within` is below `target`. */
export function fitTo(make: (k: number) => XY[][], within: XY[][], target: number): XY[][] {
  let k = 1;
  let rings = intersect(make(k), within);
  for (let i = 0; i < 6; i++) {
    const a = ringsArea(rings);
    if (a <= target - SAFETY_M2) break;
    k *= ((target - SAFETY_M2) / a) * (i < 4 ? 1 : 0.97);
    rings = intersect(make(k), within);
  }
  return rings;
}

/** Scale a floor about its centre until it is below `target`. Used for a partial top floor. */
export function shrinkTo(rings: XY[][], within: XY[][], target: number): XY[][] {
  const c = centreOf(rings);
  const a0 = ringsArea(rings);
  let k = Math.sqrt((target - SAFETY_M2) / a0);
  let out = intersect(
    rings.map((r) => scaleAbout(r, c, k)),
    within,
  );
  for (let i = 0; i < 3 && ringsArea(out) > target - SAFETY_M2; i++) {
    k *= 0.98;
    out = intersect(
      rings.map((r) => scaleAbout(r, c, k)),
      within,
    );
  }
  return out;
}

/** L-shaped footprint at the s0 end of the box: a bar along the road and an arm into the plot. */
export function lShape(f: Frame, b: Box, depth: number, lenS: number, lenT: number): XY[] {
  const l1 = Math.max(lenS, depth + 0.5);
  const l2 = Math.max(lenT, depth + 0.5);
  return [
    at(f, b.s0 - PAD_M, b.t0 - PAD_M),
    at(f, b.s0 + l1 + PAD_M, b.t0 - PAD_M),
    at(f, b.s0 + l1 + PAD_M, b.t0 + depth),
    at(f, b.s0 + depth, b.t0 + depth),
    at(f, b.s0 + depth, b.t0 + l2 + PAD_M),
    at(f, b.s0 - PAD_M, b.t0 + l2 + PAD_M),
  ];
}

/** Rectangle of the given area and long-to-short ratio, centred on c, long side along the road. */
export function rectOfArea(f: Frame, c: XY, areaM2: number, ratio: number): XY[] {
  const [s, t] = toST(f, c);
  const w = Math.sqrt(ratio * areaM2);
  const h = areaM2 / w;
  return rect(f, s - w / 2, s + w / 2, t - h / 2, t + h / 2);
}

/** Rectangle with a rectangular void of a quarter of its area. The void ring runs clockwise. */
export function courtyardOf(f: Frame, c: XY, footprintM2: number, ratio: number): XY[][] {
  const o = rectOfArea(f, c, footprintM2 / 0.75, ratio);
  const hole = rectOfArea(f, c, footprintM2 / 3, ratio);
  return [o, hole.reverse()];
}

export const contained = (rings: XY[][], within: XY[][]): boolean => isWithin(rings, within);

/**
 * Smallest distance behind the rear edge of rectangle `r` (an `rect` in frame `f`) to the plot
 * boundary, measured along t. The gap is least at a rectangle end or at a plot vertex under the
 * rectangle, so those are the places we test.
 */
export function rearGap(f: Frame, plot: XY[], r: XY[]): number {
  const rst = r.map((p) => toST(f, p));
  const rt = Math.max(...rst.map((p) => p[1]));
  const s0 = Math.min(...rst.map((p) => p[0]));
  const s1 = Math.max(...rst.map((p) => p[0]));
  const ring = plot.map((p) => toST(f, p));
  const samples = [s0, s1, ...ring.map((p) => p[0]).filter((x) => x > s0 && x < s1)];
  let gap = Number.POSITIVE_INFINITY;
  for (const s of samples)
    ring.forEach(([ps, pt], i) => {
      const [qs, qt] = ring[(i + 1) % ring.length];
      if (ps === qs || s < Math.min(ps, qs) - 1e-9 || s > Math.max(ps, qs) + 1e-9) return;
      const t = pt + ((s - ps) / (qs - ps)) * (qt - pt);
      if (t >= rt - 1e-6) gap = Math.min(gap, t - rt);
    });
  return gap;
}

/** A rectangle of the frame with the edges on the box (road side and ends) moved out by `PAD_M`. */
export function padToBox(f: Frame, b: Box, r: XY[]): XY[] {
  const st = r.map((p) => toST(f, p));
  const [s0, s1] = [Math.min(...st.map((p) => p[0])), Math.max(...st.map((p) => p[0]))];
  const [t0, t1] = [Math.min(...st.map((p) => p[1])), Math.max(...st.map((p) => p[1]))];
  return rect(
    f,
    s0 - (s0 <= b.s0 + 1e-6 ? PAD_M : 0),
    s1 + (s1 >= b.s1 - 1e-6 ? PAD_M : 0),
    t0 - (t0 <= b.t0 + 1e-6 ? PAD_M : 0),
    t1,
  );
}

export interface RowLayout {
  rects: XY[][];
  units: number;
  longestM: number;
}

/**
 * Units side by side along the road, from one end of the box. A row holds at most `maxUnits`
 * units and `maxLenM`, and rows keep `gapM` between them. Every unit lies inside `within`.
 * `firstW` sets the width of the first unit (a corner unit). Null if that unit does not fitTo.
 */
export function layoutRows(
  f: Frame,
  b: Box,
  within: XY[][],
  o: {
    w: number;
    depth: number;
    maxUnits: number;
    maxLenM: number;
    gapM: number;
    fromEnd: boolean;
    firstW?: number;
  },
): RowLayout | null {
  const dir = o.fromEnd ? -1 : 1;
  const span = (a: number, len: number) => (dir > 0 ? [a, a + len] : [a - len, a]);
  const row = (a: number, len: number) => {
    const [s0, s1] = span(a, len);
    return rect(f, s0, s1, b.t0, b.t0 + o.depth);
  };
  const out: RowLayout = { rects: [], units: 0, longestM: 0 };
  const end = o.fromEnd ? b.s0 : b.s1;
  let s = o.fromEnd ? b.s1 : b.s0;
  let first = o.firstW;
  while (dir * (end - s) >= o.w - FIT_TOL_M) {
    const extra = first ? first - o.w : 0;
    const room = dir * (end - s) - extra;
    let n = Math.min(
      o.maxUnits,
      Math.floor((o.maxLenM - extra) / o.w + 1e-9),
      Math.floor((room + FIT_TOL_M) / o.w),
    );
    while (n > 0) {
      const len = n * o.w + extra;
      const r = row(s, len);
      if (contained([r], within)) {
        out.rects.push(r);
        out.units += n;
        out.longestM = Math.max(out.longestM, len);
        s += dir * (len + o.gapM);
        first = undefined;
        break;
      }
      n--;
    }
    if (n === 0) {
      if (first) return null;
      s += dir * o.w;
    }
  }
  return out.units > 0 ? out : null;
}

/** Frames aligned to the longest edges of a ring, one per direction. An L or concave floor has one per wing. */
function wingFrames(ring: XY[]): Frame[] {
  const seen = new Set<number>();
  return ring
    .map((a, i) => ({ a, b: ring[(i + 1) % ring.length] }))
    .sort(
      (x, y) =>
        Math.hypot(y.b[0] - y.a[0], y.b[1] - y.a[1]) - Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]),
    )
    .flatMap(({ a, b }): Frame[] => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) return [];
      const u: XY = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      // A direction and its turn by 90 degrees give the same rectangles.
      const deg = Math.round((Math.atan2(u[1], u[0]) * 180) / Math.PI + 360) % 90;
      if (seen.has(deg)) return [];
      seen.add(deg);
      return [{ u, n: [-u[1], u[0]] }];
    })
    .slice(0, 4);
}

/**
 * Rectangle of the core, near the floor centre. It tries the plan frame first, then a frame along
 * each wing. In each frame it tries the centre, points toward the corners, a grid of points inside
 * the floor, then points in from each edge. Null if none fits.
 */
export function coreRect(f: Frame, rings: XY[][], sharePct: number): XY[] | null {
  const big = outer(rings);
  if (!big) return null;
  const a = (sharePct / 100) * ringsArea(rings);
  const c = centroid(big);
  const toward = big
    .slice(0, 8)
    .map((v): XY => [c[0] + 0.3 * (v[0] - c[0]), c[1] + 0.3 * (v[1] - c[1])]);
  const grid = (frame: Frame): XY[] => {
    const b = boxOf(frame, [big]);
    const cells = Array.from(
      { length: 25 },
      (_, i): XY =>
        at(
          frame,
          b.s0 + ((Math.floor(i / 5) + 0.5) / 5) * (b.s1 - b.s0),
          b.t0 + (((i % 5) + 0.5) / 5) * (b.t1 - b.t0),
        ),
    );
    return cells.filter((p) => pointInRing(p, big));
  };
  // Points 2 m and 4 m in from the middle of each edge. They reach a narrow wing that the grid misses.
  const inward = big.flatMap((a, i): XY[] => {
    const b = big[(i + 1) % big.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1) return [];
    const n: XY = [(a[1] - b[1]) / len, (b[0] - a[0]) / len];
    const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return [2, 4]
      .map((h): XY => [mid[0] + n[0] * h, mid[1] + n[1] * h])
      .filter((p) => pointInRing(p, big));
  });
  for (const frame of [f, ...wingFrames(big)]) {
    for (const p of [c, ...toward, ...grid(frame), ...inward]) {
      for (const ratio of [1.3, 1 / 1.3, 2.5, 0.4, 5, 0.2]) {
        const r = rectOfArea(frame, p, a, ratio);
        if (r.flat().every(Number.isFinite) && contained([r], rings)) return r;
      }
    }
  }
  return null;
}
