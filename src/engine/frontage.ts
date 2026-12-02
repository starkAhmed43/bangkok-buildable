import type { LngLat, RoadFrontage, RoadLine, XY } from '../types';
import { meanPoint, openRing, pointInRing, signedArea, toLocal } from './geo';

const MAX_ANGLE_COS = Math.cos((25 * Math.PI) / 180);
const SLACK_M = 4;

/**
 * A road is the frontage of a plot edge when its centreline runs outside the plot,
 * nearly parallel to the edge, along at least half the edge (or 6 m), and within
 * half the road width plus 4 m. The nearest such road wins.
 */
export function detectFrontages(plot: LngLat[], roads: RoadLine[]): RoadFrontage[] {
  const open = openRing(plot);
  const origin = meanPoint(open);
  const pts = toLocal(origin, open);
  const outward = signedArea(pts) >= 0 ? -1 : 1; // sign of the left normal that points out
  const local = roads.map((road) => ({ road, xy: toLocal(origin, road.coords) }));
  const found: RoadFrontage[] = [];

  pts.forEach((a, edge) => {
    const b = pts[(edge + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: XY = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const out: XY = [-u[1] * outward, u[0] * outward];
    let best: { road: RoadLine; dist: number } | undefined;

    for (const { road, xy } of local) {
      let overlap = 0;
      let dist = Infinity;
      for (let k = 0; k + 1 < xy.length; k++) {
        const [p, q] = [xy[k], xy[k + 1]];
        const segLen = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (segLen === 0) continue;
        const tp = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
        const tq = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1];
        if (Math.abs(tq - tp) / segLen < MAX_ANGLE_COS) continue;
        const lo = Math.max(0, Math.min(tp, tq));
        const hi = Math.min(len, Math.max(tp, tq));
        if (hi <= lo) continue;
        const s = ((lo + hi) / 2 - tp) / (tq - tp);
        const m: XY = [p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])];
        const d = (m[0] - a[0]) * out[0] + (m[1] - a[1]) * out[1];
        if (d < -0.5 || d > road.widthM / 2 + SLACK_M || pointInRing(m, pts)) continue;
        overlap += hi - lo;
        dist = Math.min(dist, d);
      }
      if (overlap >= Math.min(0.5 * len, 6) && (!best || dist < best.dist)) best = { road, dist };
    }
    if (best) {
      const { id, widthM, widthSrc, name } = best.road;
      found.push({ edge, widthM, widthSrc, name, roadId: id });
    }
  });
  return found;
}
