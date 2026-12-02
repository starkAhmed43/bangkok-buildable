import type { LngLat, XY } from '../types';

const A = 6378137; // WGS84 semi-major axis, m
const E2 = 0.00669437999014; // WGS84 first eccentricity squared

function metresPerDegree(latDeg: number): { lng: number; lat: number } {
  const phi = (latDeg * Math.PI) / 180;
  const w = 1 - E2 * Math.sin(phi) ** 2;
  return {
    lng: ((Math.PI / 180) * A * Math.cos(phi)) / Math.sqrt(w),
    lat: ((Math.PI / 180) * A * (1 - E2)) / w ** 1.5,
  };
}

export function toLocal(origin: LngLat, ring: LngLat[]): XY[] {
  const m = metresPerDegree(origin[1]);
  return ring.map(([lng, lat]) => [(lng - origin[0]) * m.lng, (lat - origin[1]) * m.lat]);
}

export function toLngLat(origin: LngLat, xy: XY): LngLat {
  const m = metresPerDegree(origin[1]);
  return [origin[0] + xy[0] / m.lng, origin[1] + xy[1] / m.lat];
}

/** Signed shoelace area. Positive for a counter-clockwise ring. */
export function signedArea(ring: XY[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export const area = (ring: XY[]): number => Math.abs(signedArea(ring));

export function centroid(ring: XY[]): XY {
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const c = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * c;
    cy += (y1 + y2) * c;
  }
  const a6 = 6 * signedArea(ring);
  return [cx / a6, cy / a6];
}

/** Scale a ring about a point. */
export function scaleAbout(ring: XY[], c: XY, k: number): XY[] {
  return ring.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]);
}

const MIN_AREA = 1e-6; // m2

const cross = (o: XY, a: XY, b: XY): number =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

function segmentsTouch(p1: XY, p2: XY, p3: XY, p4: XY): boolean {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  const on = (a: XY, b: XY, p: XY, d: number) =>
    d === 0 &&
    Math.min(a[0], b[0]) <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) &&
    Math.min(a[1], b[1]) <= p[1] &&
    p[1] <= Math.max(a[1], b[1]);
  return on(p3, p4, p1, d1) || on(p3, p4, p2, d2) || on(p1, p2, p3, d3) || on(p1, p2, p4, d4);
}

/**
 * Drop a closing duplicate point, make the ring counter-clockwise,
 * and throw if it has fewer than 3 points, no area, a spike, or crosses itself.
 */
export function normalizeRing(ring: XY[]): XY[] {
  let r = ring.slice();
  const f = r[0];
  const l = r[r.length - 1];
  if (r.length > 1 && f[0] === l[0] && f[1] === l[1]) r.pop();
  if (r.length < 3) throw new Error('Plot needs at least 3 distinct points.');
  const n = r.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [r[i], r[(i + 1) % n], r[(i + 2) % n]];
    if (cross(a, b, c) === 0 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) {
      throw new Error('Plot outline doubles back on itself. Remove the spike or extra corner.');
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue; // neighbours share a corner
      if (segmentsTouch(r[i], r[(i + 1) % n], r[j], r[(j + 1) % n])) {
        throw new Error('Plot outline crosses itself. Redraw it without crossing lines.');
      }
    }
  }
  if (Math.abs(signedArea(r)) < MIN_AREA) {
    throw new Error('Plot has no area. Move the corners so they do not lie on one line.');
  }
  if (signedArea(r) < 0) r = r.reverse();
  return r;
}

/** Ray-casting point-in-polygon test. */
export function pointInRing(p: XY, ring: XY[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Drop a closing duplicate point. Keeps input order. */
export function openRing<T extends number[]>(ring: T[]): T[] {
  const f = ring[0];
  const l = ring[ring.length - 1];
  return ring.length > 1 && f[0] === l[0] && f[1] === l[1] ? ring.slice(0, -1) : ring;
}

export function meanPoint(ring: LngLat[]): LngLat {
  return [
    ring.reduce((s, p) => s + p[0], 0) / ring.length,
    ring.reduce((s, p) => s + p[1], 0) / ring.length,
  ];
}

/** True if the point lies inside the ring (ray casting). */
export function inRing(p: XY, ring: XY[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

/**
 * Group rings into polygons. A counter-clockwise ring is an outer ring. A clockwise ring is a hole
 * of the smallest outer ring that holds it. A hole inside no outer ring is dropped.
 */
export function groupRings(rings: XY[][]): { outer: XY[]; holes: XY[][] }[] {
  const polys = rings
    .filter((r) => signedArea(r) > 0)
    .map((outer) => ({ outer, holes: [] as XY[][] }));
  for (const hole of rings.filter((r) => signedArea(r) < 0)) {
    const owners = polys.filter((p) => hole.some((v) => inRing(v, p.outer)));
    owners.sort((a, b) => signedArea(a.outer) - signedArea(b.outer))[0]?.holes.push(hole);
  }
  return polys;
}
