import type { LngLat, RoadFrontage } from '../types';

/** What the user changed on the road frontages of one plot: set widths, added edges, removed edges. */
export interface Edits {
  plot: LngLat[];
  set: RoadFrontage[];
  removed: { edge: number; roadId: string | null }[];
}

const BARELY_MOVED_M = 3;

const metres = (a: LngLat, b: LngLat) =>
  Math.hypot((a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110574);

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
