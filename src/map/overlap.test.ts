import * as turf from '@turf/turf';
import type { Feature, FeatureCollection, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import type { LngLat } from '../types';
import { withoutOverlap } from './overlap';

const square = (x: number, y: number, id: string): Feature<Polygon> => ({
  type: 'Feature',
  properties: { id },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, y],
        [x + 0.0002, y],
        [x + 0.0002, y + 0.0002],
        [x, y + 0.0002],
        [x, y],
      ],
    ],
  },
});
const plot: LngLat[] = [
  [100, 13],
  [100.0005, 13],
  [100.0005, 13.0005],
  [100, 13.0005],
];

describe('withoutOverlap', () => {
  it('drops buildings that overlap or sit inside the plot and keeps the others', () => {
    const data: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        square(100.0001, 13.0001, 'inside'),
        square(100.0004, 13.0004, 'crossing the edge'),
        square(100.001, 13.001, 'outside'),
        square(100.0005, 13.0, 'touching the edge'),
      ],
    };
    const kept = withoutOverlap(data, plot, turf).features.map((f) => f.properties?.id);
    expect(kept).toEqual(['outside']);
  });

  it('marks buildings within 70 m of the plot as near', () => {
    const data: FeatureCollection = {
      type: 'FeatureCollection',
      features: [square(100.0007, 13.0, 'near'), square(100.002, 13.0, 'far')],
    };
    const out = withoutOverlap(data, plot, turf).features;
    expect(out.map((f) => f.properties?.near)).toEqual([1, undefined]);
  });
});
