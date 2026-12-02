import type { LngLat, XY } from '../types';
import { toLocal } from './geo';

export const MAX_VERTICES = 60;
const TOLERANCE_M = 0.3;

const distToSegment = ([px, py]: XY, [ax, ay]: XY, [bx, by]: XY): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

/** Indices to keep between a and b (exclusive), by Douglas-Peucker. */
function keepBetween(pts: XY[], a: number, b: number, out: Set<number>) {
  let far = -1;
  let max = TOLERANCE_M;
  for (let i = a + 1; i < b; i++) {
    const d = distToSegment(pts[i], pts[a], pts[b]);
    if (d > max) [far, max] = [i, d];
  }
  if (far < 0) return;
  out.add(far);
  keepBetween(pts, a, far, out);
  keepBetween(pts, far, b, out);
}

/** Drop corners that move the outline by 0.3 m or less. The ring is open. */
export function simplifyPlot(ring: LngLat[]): LngLat[] {
  const pts = toLocal(ring[0], ring);
  // A ring has no ends, so split it at the point farthest from the first corner.
  let split = 1;
  for (let i = 2; i < pts.length; i++)
    if (Math.hypot(...pts[i]) > Math.hypot(...pts[split])) split = i;
  const keep = new Set([0, split]);
  keepBetween(pts, 0, split, keep);
  keepBetween([...pts, pts[0]], split, pts.length, keep);
  return keep.size < 3 ? ring : ring.filter((_, i) => keep.has(i));
}
