import type { LngLat, RoadFrontage, WaterEdge } from '../types';

/** What the user changed on the road frontages of one plot: set widths, added edges, removed edges. */
export interface Edits {
  plot: LngLat[];
  set: RoadFrontage[];
  removed: { edge: number; roadId: string | null }[];
}

const BARELY_MOVED_M = 3;

/** The offset from `o` to `p`, in metres east and north. */
const offset = (p: LngLat, o: LngLat): [number, number] => [
  (p[0] - o[0]) * 111320 * Math.cos((o[1] * Math.PI) / 180),
  (p[1] - o[1]) * 110574,
];
const metres = (a: LngLat, b: LngLat) => Math.hypot(...offset(a, b));

/** Distance in metres from `p` to the segment `a` to `b`. */
function toSegment(p: LngLat, a: LngLat, b: LngLat): number {
  const [px, py] = offset(p, a);
  const [bx, by] = offset(b, a);
  const t = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by || 1)));
  return Math.hypot(px - t * bx, py - t * by);
}

/** The user's changes: frontages set by the user, and detected frontages that are gone. */
export function deriveEdits(
  plot: LngLat[],
  detected: RoadFrontage[],
  current: RoadFrontage[],
): Edits {
  return {
    plot,
    set: current.filter((f) => f.widthSrc === 'user'),
    removed: detected
      .filter((d) => !current.some((f) => f.edge === d.edge))
      .map(({ edge, roadId }) => ({ edge, roadId })),
  };
}

/**
 * Apply the user's changes to a fresh detection on a moved plot. A change follows its road id,
 * or its edge index when the edge moved by less than 3 m.
 */
export function applyEdits(edits: Edits, detected: RoadFrontage[], plot: LngLat[]): RoadFrontage[] {
  const n = plot.length;
  const barelyMoved = (i: number) =>
    edits.plot.length === n &&
    [i, (i + 1) % n].every((k) => metres(edits.plot[k], plot[k]) < BARELY_MOVED_M);
  const find = (pool: RoadFrontage[], e: { edge: number; roadId: string | null }) =>
    pool.find((f) => e.roadId !== null && f.roadId === e.roadId && f.edge === e.edge) ??
    pool.find((f) => e.roadId !== null && f.roadId === e.roadId) ??
    pool.find((f) => f.edge === e.edge && barelyMoved(e.edge));

  let out = detected.slice();
  for (const r of edits.removed) {
    const hit = find(out, r);
    if (hit) out = out.filter((f) => f !== hit);
  }
  const done = new Set<RoadFrontage>();
  for (const u of edits.set) {
    const hit = find(
      out.filter((f) => !done.has(f)),
      u,
    );
    if (hit) {
      out = out.map((f) => (f === hit ? { ...f, widthM: u.widthM, widthSrc: 'user' } : f));
      done.add(out.find((f) => f.edge === hit.edge)!);
    } else if (u.roadId === null && barelyMoved(u.edge)) out.push(u);
  }
  return out.sort((a, b) => a.edge - b.edge);
}

const SAME_SIDE_DEG = 25;

/**
 * Move water edges to a plot with another corner count. A new edge keeps the water of an old edge
 * when it lies along it: both ends of the new edge are within 3 m of the old edge, or both ends of
 * the old edge are within 3 m of the new edge. A new edge under 3 m long needs half the old length.
 * When the count changes by one corner, the new edge also keeps water in two more cases.
 * A corner added on a water edge gives water to both new edges, wherever the user drags the corner.
 * A removed corner gives water to a new edge that shares an end with the old edge and runs within
 * 25 degrees of it. An edge that matches nothing is dropped.
 */
export function remapWater(old: LngLat[], water: WaterEdge[], plot: LngLat[]): WaterEdge[] {
  const near = (a: LngLat, b: LngLat, c: LngLat, d: LngLat) =>
    toSegment(a, c, d) < BARELY_MOVED_M && toSegment(b, c, d) < BARELY_MOVED_M;
  const same = (a: LngLat, b: LngLat) => metres(a, b) < BARELY_MOVED_M;
  const angle = (a: LngLat, b: LngLat, c: LngLat, d: LngLat) => {
    const [x, y] = offset(b, a);
    const [u, v] = offset(d, c);
    return (
      (Math.acos(Math.abs(x * u + y * v) / (Math.hypot(x, y) * Math.hypot(u, v))) * 180) / Math.PI
    );
  };
  const n = plot.length;
  const step = n - old.length;
  const out = new Map<number, WaterEdge>();
  for (const w of water) {
    const [a, b] = [old[w.edge], old[(w.edge + 1) % old.length]];
    const keep = (i: number) => out.set(i, { ...w, edge: i });
    plot.forEach((p, i) => {
      const q = plot[(i + 1) % n];
      const len = metres(p, q);
      const inside = near(p, q, a, b) && len >= Math.min(BARELY_MOVED_M, metres(a, b) / 2);
      const shared = [p, q].some((e) => same(e, a) || same(e, b));
      if (
        inside ||
        near(a, b, p, q) ||
        (step === -1 && shared && angle(a, b, p, q) <= SAME_SIDE_DEG)
      )
        keep(i);
      // The corner p was added on the old edge: both new edges keep its water.
      if (step === 1 && same(plot[(i + n - 1) % n], a) && same(q, b)) {
        keep(i);
        keep((i + n - 1) % n);
      }
    });
  }
  return [...out.values()].sort((x, y) => x.edge - y.edge);
}
