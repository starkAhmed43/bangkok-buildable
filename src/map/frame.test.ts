import { describe, expect, it } from 'vitest';
import type { LngLat, RoadFrontage } from '../types';
import { frontBearing } from './frame';

// Edge 0 runs along the south side, edge 2 along the north side.
const ring: LngLat[] = [
  [100, 13],
  [100.001, 13],
  [100.001, 13.001],
  [100, 13.001],
];
const road = (edge: number, widthM: number): RoadFrontage => ({
  edge,
  widthM,
  widthSrc: 'user',
  name: null,
  roadId: null,
});

describe('frontBearing', () => {
  it('looks north from a road on the south edge', () => {
    expect(frontBearing(ring, [road(0, 12)])).toBeCloseTo(0, 5);
  });
  it('looks south from a road on the north edge', () => {
    expect(frontBearing(ring, [road(2, 12)])).toBeCloseTo(180, 5);
  });
  it('uses the widest road', () => {
    expect(frontBearing(ring, [road(0, 8), road(2, 20)])).toBeCloseTo(180, 5);
  });
  it('is 0 without a frontage', () => {
    expect(frontBearing(ring, [])).toBe(0);
  });
});
