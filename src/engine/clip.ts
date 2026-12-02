import { Clipper, FillRule, type Path64 } from 'clipper2-js';
import type { XY } from '../types';
import { signedArea } from './geo';

const SCALE = 1000; // Clipper works on integers, so 1 unit = 1 mm
const MIN_RING_M2 = 0.5;

const toPath = (ring: XY[]): Path64 =>
  Clipper.makePath(ring.flatMap(([x, y]) => [Math.round(x * SCALE), Math.round(y * SCALE)]));
const fromPath = (path: Path64): XY[] => path.map((p) => [p.x / SCALE, p.y / SCALE]);

/**
 * Counter-clockwise strip of half-width `d` around the segment a-b. Both ends reach `d`
 * past the segment, so the strip also covers the corners next to the edge.
 */
export function band(a: XY, b: XY, d: number): XY[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const [p, q] = [
    [a[0] - ux * d, a[1] - uy * d],
    [b[0] + ux * d, b[1] + uy * d],
  ];
  return [
    [p[0] + uy * d, p[1] - ux * d],
    [q[0] + uy * d, q[1] - ux * d],
    [q[0] - uy * d, q[1] + ux * d],
    [p[0] - uy * d, p[1] + ux * d],
  ];
}

/** Plot (counter-clockwise) minus the strips. Outer rings are counter-clockwise, holes clockwise. */
export function cut(plot: XY[], bands: XY[][]): XY[][] {
  return Clipper.Difference([toPath(plot)], bands.map(toPath), FillRule.NonZero)
    .map(fromPath)
    .filter((r) => Math.abs(signedArea(r)) >= MIN_RING_M2);
}

export const ringsArea = (rings: XY[][]): number => rings.reduce((s, r) => s + signedArea(r), 0);

const clean = (paths: Path64[]): XY[][] =>
  paths.map(fromPath).filter((r) => Math.abs(signedArea(r)) >= MIN_RING_M2);

/** Area shared by two sets of rings. Both sets use counter-clockwise outers and clockwise holes. */
export function intersect(a: XY[][], b: XY[][]): XY[][] {
  return clean(Clipper.Intersect(a.map(toPath), b.map(toPath), FillRule.NonZero));
}

/** Area of `a` that lies outside `b`. */
export function outsideArea(a: XY[][], b: XY[][]): number {
  return ringsArea(clean(Clipper.Difference(a.map(toPath), b.map(toPath), FillRule.NonZero)));
}
