import type { Feature, FeatureCollection, Polygon } from 'geojson';
import type { LngLat } from '../types';

type Turf = typeof import('@turf/turf');
type Box = [number, number, number, number];

const boxOf = (f: Feature): Box => {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  const walk = (c: unknown): void => {
    if (typeof (c as number[])[0] === 'number') {
      const [x, y] = c as number[];
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    } else for (const part of c as unknown[]) walk(part);
  };
  walk((f.geometry as Polygon).coordinates);
  return box;
};

const boxes = new WeakMap<Feature, Box>();

/** Buildings this close to the plot (metres) count as near and get `near: 1`. */
export const NEAR_M = 70;

/**
 * The buildings that do not touch the plot. Buildings under the plot would hide the design.
 * Buildings within NEAR_M of the plot are copied with `near: 1`, so the map can draw them see-through.
 */
export function withoutOverlap(
  data: FeatureCollection,
  plot: LngLat[],
  turf: Turf,
): FeatureCollection {
  const area = turf.polygon([[...plot, plot[0]]]);
  const [x0, y0, x1, y1] = turf.bbox(area);
  const dy = NEAR_M / 110574;
  const dx = NEAR_M / (111320 * Math.cos((y0 * Math.PI) / 180));
  const features: Feature[] = [];
  for (const f of data.features) {
    const b = boxes.get(f) ?? boxOf(f);
    boxes.set(f, b);
    if (b[2] < x0 - dx || b[0] > x1 + dx || b[3] < y0 - dy || b[1] > y1 + dy) {
      features.push(f);
      continue;
    }
    const apart = b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1;
    if (!apart && turf.booleanIntersects(area, f as Feature<Polygon>)) continue;
    features.push({ ...f, properties: { ...f.properties, near: 1 } });
  }
  return { type: 'FeatureCollection', features };
}
