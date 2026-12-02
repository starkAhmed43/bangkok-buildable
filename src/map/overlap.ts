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

/** The buildings that do not touch the plot. Buildings under the plot would hide the design. */
export function withoutOverlap(
  data: FeatureCollection,
  plot: LngLat[],
  turf: Turf,
): FeatureCollection {
  const area = turf.polygon([[...plot, plot[0]]]);
  const [x0, y0, x1, y1] = turf.bbox(area);
  return {
    type: 'FeatureCollection',
    features: data.features.filter((f) => {
      const b = boxes.get(f) ?? boxOf(f);
      boxes.set(f, b);
      if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) return true;
      return !turf.booleanIntersects(area, f as Feature<Polygon>);
    }),
  };
}
