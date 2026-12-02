import type { LngLat, RoadFrontage } from '../types';

const centroid = (ring: LngLat[]): LngLat => [
  ring.reduce((s, p) => s + p[0], 0) / ring.length,
  ring.reduce((s, p) => s + p[1], 0) / ring.length,
];

/**
 * Compass bearing for a camera that looks at the plot from its widest road frontage.
 * Returns 0 when the plot has no frontage.
 */
export function frontBearing(ring: LngLat[], frontages: RoadFrontage[]): number {
  const main = frontages.reduce<RoadFrontage | null>(
    (best, f) => (!best || f.widthM > best.widthM ? f : best),
    null,
  );
  if (!main) return 0;
  const [a, b] = [ring[main.edge], ring[(main.edge + 1) % ring.length]];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const c = centroid(ring);
  const dx = (c[0] - mid[0]) * Math.cos((c[1] * Math.PI) / 180);
  const dy = c[1] - mid[1];
  return ((((Math.atan2(dx, dy) * 180) / Math.PI) % 360) + 360) % 360;
}
