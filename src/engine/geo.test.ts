import { describe, expect, it } from 'vitest';
import type { XY } from '../types';
import { groupRings } from './geo';

const sq = (x0: number, y0: number, x1: number, y1: number): XY[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

describe('groupRings', () => {
  it('gives a courtyard ring to the outer ring around it', () => {
    const outer = sq(0, 0, 20, 20);
    const court = sq(5, 5, 15, 15).reverse();
    expect(groupRings([outer, court])).toEqual([{ outer, holes: [court] }]);
  });
  it('keeps two separate buildings apart and puts a hole with its own building', () => {
    const a = sq(0, 0, 10, 10);
    const b = sq(30, 0, 50, 20);
    const hole = sq(35, 5, 45, 15).reverse();
    const out = groupRings([a, hole, b]);
    expect(out).toHaveLength(2);
    expect(out.find((p) => p.outer === a)?.holes).toEqual([]);
    expect(out.find((p) => p.outer === b)?.holes).toEqual([hole]);
  });
  it('gives a hole to the smallest outer ring that holds it', () => {
    const big = sq(0, 0, 100, 100);
    const island = sq(20, 20, 80, 80);
    const pond = sq(40, 40, 60, 60).reverse();
    const out = groupRings([big, island, pond]);
    expect(out.find((p) => p.outer === island)?.holes).toEqual([pond]);
    expect(out.find((p) => p.outer === big)?.holes).toEqual([]);
  });
});
