import { Clipper, EndType, FillRule, JoinType, type Path64 } from 'clipper2-js';
import type { XY } from '../types';
import { groupRings, inRing, signedArea } from './geo';

const SCALE = 1000; // Clipper works on integers, so 1 unit = 1 mm
const MIN_RING_M2 = 0.5;

/** Shifts that change the millimetre rounding, for a retry after a bad Clipper result. */
const NUDGES: XY[] = [
  [0.0013, 0.0007],
  [-0.0011, 0.0019],
];
const DEDUPE_M = 0.006;
const GROW_M = 0.01;

const toPath = (ring: XY[], [dx, dy]: XY = [0, 0]): Path64 =>
  Clipper.makePath(
    ring.flatMap(([x, y]) => [Math.round((x + dx) * SCALE), Math.round((y + dy) * SCALE)]),
  );

/** A ring without consecutive points that lie within 6 mm of each other. */
function dedupe(ring: XY[]): XY[] {
  const out = ring.filter(
    (p, i) =>
      Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]) >
      DEDUPE_M,
  );
  return out.length < 3 ? ring : out;
}

const clean = (paths: Path64[], [dx, dy]: XY = [0, 0]): XY[][] =>
  paths
    .map((path): XY[] => dedupe(path.map((p) => [p.x / SCALE - dx, p.y / SCALE - dy])))
    .filter((r) => Math.abs(signedArea(r)) >= MIN_RING_M2);

const edgeDistance = (p: XY, ring: XY[]): number =>
  Math.min(
    ...ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(
        0,
        Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
      );
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    }),
  );

/** True if the point is in the rings (even-odd) or within 1 cm of an edge. */
const touches = (p: XY, rings: XY[][]): boolean =>
  rings.filter((r) => inRing(p, r)).length % 2 === 1 ||
  rings.some((r) => edgeDistance(p, r) <= GROW_M);

/** True if the point is more than 1 cm inside a counter-clockwise convex ring. */
const deepInside = (p: XY, ring: XY[]): boolean =>
  ring.every((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const side = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    return side > GROW_M * Math.hypot(b[0] - a[0], b[1] - a[1]);
  });

/** The vertices of the rings and the middle of each edge. */
const probes = (rings: XY[][]): XY[] =>
  rings.flatMap((r) =>
    r.flatMap((p, i): XY[] => {
      const q = r[(i + 1) % r.length];
      return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]];
    }),
  );

/**
 * Clipper2 can return a wrong polygon when two edges nearly coincide. Each attempt is a way to
 * run the same clip. The first one whose result `valid` accepts wins. The last result is the
 * answer if none does.
 */
function checked(attempts: (() => XY[][])[], valid: (out: XY[][]) => boolean): XY[][] {
  let out: XY[][] = [];
  for (const run of attempts) {
    out = run();
    if (valid(out)) break;
  }
  return out;
}

/**
 * Counter-clockwise strip of half-width `d` around the segment a-b. Both ends reach `d`
 * past the segment, so the strip also covers the corners next to the edge. The ends reach 4 mm
 * further, so they never lie on the long side of the next strip.
 */
export function band(a: XY, b: XY, d: number): XY[] {
  const reach = d + 0.004;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const [p, q] = [
    [a[0] - ux * reach, a[1] - uy * reach],
    [b[0] + ux * reach, b[1] + uy * reach],
  ];
  return [
    [p[0] + uy * d, p[1] - ux * d],
    [q[0] + uy * d, q[1] - ux * d],
    [q[0] - uy * d, q[1] + ux * d],
    [p[0] - uy * d, p[1] + ux * d],
  ];
}

const GRID_MAX_POINTS = 400;

/**
 * Tests a result of `cut` at points on a grid over the plot. A point more than 1 cm from every edge
 * must lie in the result exactly when it lies in the plot and in no strip. This finds a result that
 * lost area, which the corner and edge probes cannot.
 */
function gridAgrees(plot: XY[], bands: XY[][], out: XY[][]): boolean {
  const xs = plot.map((p) => p[0]);
  const ys = plot.map((p) => p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
  const step = Math.max(0.5, Math.sqrt((w * h) / GRID_MAX_POINTS));
  // Each strip edge as a point and a unit direction, for the signed distance of a grid point.
  const strips = bands.map((b) =>
    b.map((a, i) => {
      const q = b[(i + 1) % b.length];
      const len = Math.hypot(q[0] - a[0], q[1] - a[1]);
      return { a, ux: (q[0] - a[0]) / len, uy: (q[1] - a[1]) / len };
    }),
  );
  for (let x = x0 + step / 2; x < x0 + w; x += step) {
    for (let y = y0 + step / 2; y < y0 + h; y += step) {
      const p: XY = [x, y];
      let inStrip = false;
      let unsure = false;
      for (const edges of strips) {
        let min = Number.POSITIVE_INFINITY;
        let max = Number.NEGATIVE_INFINITY;
        for (const { a, ux, uy } of edges) {
          const d = ux * (p[1] - a[1]) - uy * (p[0] - a[0]);
          min = Math.min(min, d);
          max = Math.max(max, d);
        }
        // Inside the strip if on the left of every edge. Near an edge, the point proves nothing.
        if (min > GROW_M) inStrip = true;
        else if (min > -GROW_M && max > -GROW_M) unsure = true;
      }
      if (unsure) continue;
      const expected = inRing(p, plot) && !inStrip;
      const actual = out.filter((r) => inRing(p, r)).length % 2 === 1;
      if (expected === actual) continue;
      // A mismatch within 1 cm of an edge is rounding. Anywhere else the result is wrong.
      if ([plot, ...out].every((r) => edgeDistance(p, r) > GROW_M)) return false;
    }
  }
  return true;
}

const NUDGED: XY[] = [[0, 0], ...NUDGES];

/** Plot (counter-clockwise) minus the strips. Outer rings are counter-clockwise, holes clockwise. */
export function cut(plot: XY[], bands: XY[][]): XY[][] {
  const direct = (sh: XY) =>
    clean(
      Clipper.Difference(
        [toPath(plot, sh)],
        bands.map((b) => toPath(b, sh)),
        FillRule.NonZero,
      ),
      sh,
    );
  // One strip at a time, in case the strips together confuse Clipper2.
  const oneByOne = () => {
    let paths: Path64[] = [toPath(plot)];
    for (const b of bands) paths = Clipper.Difference(paths, [toPath(b)], FillRule.NonZero);
    return clean(paths);
  };
  return checked(
    [...NUDGED.map((sh) => () => direct(sh)), oneByOne],
    (out) =>
      probes(out).every((p) => touches(p, [plot]) && !bands.some((b) => deepInside(p, b))) &&
      gridAgrees(plot, bands, out),
  );
}

export const ringsArea = (rings: XY[][]): number => rings.reduce((s, r) => s + signedArea(r), 0);

// A miter or square join can shrink an outline that has sharp corners, so the growth is round.
const grow = (rings: XY[][], m: number): Path64[] =>
  Clipper.InflatePaths(
    rings.map((r) => toPath(r)),
    m * SCALE,
    JoinType.Round,
    EndType.Polygon,
  );

/**
 * Area shared by two sets of rings. Both sets use counter-clockwise outers and clockwise holes.
 * The last attempt clips against `b` grown by 1 cm. It keeps a shape that lies in `b` whole when
 * its edges coincide with those of `b`.
 */
export function intersect(a: XY[][], b: XY[][]): XY[][] {
  // Clipper2 can lose area when it clips several separate shapes at once, so each shape goes alone.
  const shapes = groupRings(a);
  if (shapes.length > 1)
    return shapes.flatMap(({ outer, holes }) => intersect([outer, ...holes], b));
  const clip = (sh: XY, clipper = b.map((r) => toPath(r, sh))) =>
    clean(
      Clipper.Intersect(
        a.map((r) => toPath(r, sh)),
        clipper,
        FillRule.NonZero,
      ),
      sh,
    );
  return checked(
    [...NUDGED.map((sh) => () => clip(sh)), () => clip([0, 0], grow(b, GROW_M))],
    (out) => probes(out).every((p) => touches(p, a) && touches(p, b)),
  );
}

const PROBE_STEP_M = 0.5;

/**
 * True if `a` lies in `b`, to within 1 cm. The test uses no clipping, so shapes that share edges
 * with `b` give a sure answer. It checks points along every edge of `a`, and that no corner of
 * `b` sticks into `a`. Non-finite input is never within.
 */
export function isWithin(a: XY[][], b: XY[][]): boolean {
  if (!a.flat(2).every(Number.isFinite)) return false;
  const along = a.flatMap((r) =>
    r.flatMap((p, i): XY[] => {
      const q = r[(i + 1) % r.length];
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / PROBE_STEP_M));
      return Array.from(
        { length: n },
        (_, k): XY => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n],
      );
    }),
  );
  const sticks = (p: XY) =>
    a.filter((r) => inRing(p, r)).length % 2 === 1 && a.every((r) => edgeDistance(p, r) > GROW_M);
  return along.every((p) => touches(p, b)) && !b.flat().some(sticks);
}
