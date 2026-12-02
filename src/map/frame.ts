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

/** MapLibre metres per pixel at zoom 0 on the equator (512 px tiles). */
const M_PER_PX_Z0 = 78271.517;
export const MAX_FRAME_ZOOM = 18.5;
export const MAX_TILT_ZOOM = 18.2;
export const FRAME_PITCH = 50;

/**
 * Plot centre and the zoom at which the plot's width on screen takes `share` of `freeWidthPx`.
 * The camera turns to `bearing`, so the width is the extent across the view direction.
 * The zoom stops at MAX_TILT_ZOOM, so a very small plot still shows with its surroundings.
 */
export function cameraFor(
  ring: LngLat[],
  freeWidthPx: number,
  share: number,
  bearing: number,
): { center: LngLat; zoom: number } {
  const center = centroid(ring);
  const cos = Math.cos((center[1] * Math.PI) / 180);
  const b = (bearing * Math.PI) / 180;
  // Screen right is the direction at bearing + 90 degrees.
  const across = ring.map((p) => p[0] * 111320 * cos * Math.cos(b) - p[1] * 110574 * Math.sin(b));
  const widthM = Math.max(...across) - Math.min(...across);
  const mPerPx = widthM / (share * freeWidthPx);
  const zoom = Math.log2((M_PER_PX_Z0 * cos) / mPerPx);
  return { center, zoom: Math.min(zoom, MAX_TILT_ZOOM) };
}
