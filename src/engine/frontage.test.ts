import { describe, expect, it } from 'vitest';
import type { XY } from '../types';
import { detectFrontages } from './frontage';
import { road, toLL } from './test-utils';

// Plot x 0..20, y 0..30, counter-clockwise. Edge 0 is the south side.
const plot: XY[] = [
  [0, 0],
  [20, 0],
  [20, 30],
  [0, 30],
];

describe('detectFrontages', () => {
  it('matches the south edge of a rectangle with one road', () => {
    // Road 5 m south of the edge, 8 m wide: 5 <= 8/2 + 4
    const r = detectFrontages(toLL(plot), [road('a', 8, [-10, -5], [30, -5])]);
    expect(r).toEqual([{ edge: 0, widthM: 8, widthSrc: 'user', name: null, roadId: 'a' }]);
  });
  it('numbers edges in input order when the plot runs clockwise', () => {
    // Reversed plot: (0,0) (0,30) (20,30) (20,0). South side is edge 3.
    const cw = [plot[0], plot[3], plot[2], plot[1]];
    const r = detectFrontages(toLL(cw), [road('a', 8, [-10, -5], [30, -5])]);
    expect(r.map((f) => f.edge)).toEqual([3]);
  });
  it('finds two frontages on a corner plot', () => {
    // South road 5 m away (8 m wide), east road 5 m away (12 m wide)
    const r = detectFrontages(toLL(plot), [
      road('s', 8, [-10, -5], [30, -5]),
      road('e', 12, [25, -10], [25, 40]),
    ]);
    expect(r.map((f) => [f.edge, f.roadId])).toEqual([
      [0, 's'],
      [1, 'e'],
    ]);
  });
  it('ignores a road behind the plot and a road that is not parallel', () => {
    // North road at y=45 is 15 m from the north edge: 15 > 8/2 + 4. The vertical road at
    // x=-5 is 90 degrees to the south and north edges, so it only matches the west edge.
    const r = detectFrontages(toLL(plot), [
      road('behind', 8, [-10, 45], [30, 45]),
      road('side', 8, [-5, -10], [-5, 40]),
    ]);
    expect(r.map((f) => f.edge)).toEqual([3]);
  });
  it('needs overlap of half the edge or 6 m', () => {
    // Road covers x 15..30 of a 20 m edge: 5 m < 10 m and < 6 m, so no match
    expect(detectFrontages(toLL(plot), [road('a', 8, [15, -5], [30, -5])])).toEqual([]);
    // x 13..30 overlaps 7 m >= 6 m
    expect(detectFrontages(toLL(plot), [road('a', 8, [13, -5], [30, -5])])).toHaveLength(1);
  });
  it('picks the nearest road for an edge', () => {
    const r = detectFrontages(toLL(plot), [
      road('far', 12, [-10, -9], [30, -9]),
      road('near', 8, [-10, -4], [30, -4]),
    ]);
    expect(r[0].roadId).toBe('near');
  });
});
