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

const CONE_M = 60;
const CONE_HALF_DEG = 45;
const DEFAULT_H = 10;

const polyCoords = (f: GeoJSON.Feature) => {
  const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
  return (g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0]) as LngLat[];
};

const inside = (ring: LngLat[], [x, y]: LngLat) =>
  ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
      ? !odd
      : odd;
  }, false);

/**
 * Compass bearing for the camera. It starts from the frontage side and also tries the two sides
 * at 90 degrees. The camera stands opposite its look direction, so the best view is the one with
 * the least building height in the 60 m cone behind the plot, between the camera and the plot.
 */
export function cameraBearing(
  ring: LngLat[],
  frontages: RoadFrontage[],
  buildings: GeoJSON.Feature[],
): number {
  const front = frontBearing(ring, frontages);
  if (frontages.length === 0) return front;
  const c = centroid(ring);
  const kx = 111320 * Math.cos((c[1] * Math.PI) / 180);
  const local = ([x, y]: LngLat) => [(x - c[0]) * kx, (y - c[1]) * 110574];
  const radius = Math.max(...ring.map((p) => Math.hypot(...local(p))));
  const near = buildings.flatMap((f) => {
    const p = polyCoords(f)[0];
    const [x, y] = local(p);
    const d = Math.hypot(x, y);
    return d <= radius + CONE_M && !inside(ring, p)
      ? [{ angle: (Math.atan2(x, y) * 180) / Math.PI, h: Number(f.properties?.h) || DEFAULT_H }]
      : [];
  });
  const blocked = (bearing: number) =>
    near.reduce((sum, b) => {
      const diff = Math.abs(((((b.angle - (bearing + 180)) % 360) + 540) % 360) - 180);
      return diff <= CONE_HALF_DEG ? sum + b.h : sum;
    }, 0);
  return [front, front + 90, front - 90]
    .map((b) => (b + 360) % 360)
    .reduce((best, b) => (blocked(b) < blocked(best) ? b : best));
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
  /** Free height in pixels and the envelope height. The zoom then also keeps the roof in view. */
  fit?: { freeHeightPx: number; heightM: number },
): { center: LngLat; zoom: number } {
  const center = centroid(ring);
  const cos = Math.cos((center[1] * Math.PI) / 180);
  const b = (bearing * Math.PI) / 180;
  // Screen right is the direction at bearing + 90 degrees.
  const across = ring.map((p) => p[0] * 111320 * cos * Math.cos(b) - p[1] * 110574 * Math.sin(b));
  const widthM = Math.max(...across) - Math.min(...across);
  const mPerPx = widthM / (share * freeWidthPx);
  let zoom = Math.min(Math.log2((M_PER_PX_Z0 * cos) / mPerPx), MAX_TILT_ZOOM);
  if (fit) {
    // Along the view, the ground foreshortens by cos(pitch) and a vertical wall shows at sin(pitch).
    const along = ring.map((p) => p[0] * 111320 * cos * Math.sin(b) + p[1] * 110574 * Math.cos(b));
    const depthM = Math.max(...along) - Math.min(...along);
    const pitch = (FRAME_PITCH * Math.PI) / 180;
    const needM = depthM * Math.cos(pitch) + fit.heightM * Math.sin(pitch);
    zoom = Math.min(zoom, Math.log2((M_PER_PX_Z0 * cos * fit.freeHeightPx) / needM));
  }
  return { center, zoom };
}
