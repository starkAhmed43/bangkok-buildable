import type { LineString, Point, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import type { LngLat } from '../types';
import { distanceToPlatformM, platformName } from './rail';

// A 20 m square plot near 13.735 N. 0.0001 degrees of latitude is about 11.06 m.
const plot: LngLat[] = [
  [100.56, 13.735],
  [100.56018, 13.735],
  [100.56018, 13.73518],
  [100.56, 13.73518],
];
const LNG_M = 108.3; // metres per 0.001 degree of longitude at 13.7 N, rounded

describe('distanceToPlatformM', () => {
  it('measures to the nearest part of a platform line, not its centre', () => {
    // The line runs 0.001 degrees (about 108 m) east of the plot, from far south to far north.
    const east = 100.56018 + 0.001;
    const line: LineString = {
      type: 'LineString',
      coordinates: [
        [east, 13.73],
        [east, 13.74],
      ],
    };
    expect(distanceToPlatformM(plot, line)).toBeCloseTo(LNG_M, -1);
  });
  it('measures to a platform polygon boundary and gives 0 when they overlap', () => {
    const east = 100.56018 + 0.002;
    const square = (x: number): Polygon => ({
      type: 'Polygon',
      coordinates: [
        [
          [x, 13.7349],
          [x + 0.0003, 13.7349],
          [x + 0.0003, 13.7352],
          [x, 13.7352],
          [x, 13.7349],
        ],
      ],
    });
    expect(distanceToPlatformM(plot, square(east))).toBeCloseTo(2 * LNG_M, -1);
    expect(distanceToPlatformM(plot, square(100.5599))).toBe(0);
  });
  it('measures to a platform point', () => {
    const point: Point = { type: 'Point', coordinates: [100.56018 + 0.001, 13.7351] };
    expect(distanceToPlatformM(plot, point)).toBeCloseTo(LNG_M, -1);
  });
});

describe('platformName', () => {
  const station = (name: string, x: number): Parameters<typeof platformName>[0] => ({
    name,
    kind: 'station',
    geometry: { type: 'Point', coordinates: [x, 13.735] },
  });
  const platform = (name: string | null): Parameters<typeof platformName>[0] => ({
    name,
    kind: 'platform',
    geometry: {
      type: 'LineString',
      coordinates: [
        [100.56, 13.7349],
        [100.5605, 13.7349],
      ],
    },
  });
  it('keeps the name a platform has', () => {
    expect(platformName(platform('Platform 1'), [station('Siam', 100.56)])).toBe('Platform 1');
  });
  it('takes the name of the nearest station for a platform with none', () => {
    const all = [station('Far', 100.57), station('Near', 100.5602)];
    expect(platformName(platform(null), all)).toBe('Near');
  });
  it('gives null when there is no station', () => {
    expect(platformName(platform(null), [platform(null)])).toBeNull();
  });
});
