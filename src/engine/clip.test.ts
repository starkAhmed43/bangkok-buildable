import { expect, it } from 'vitest';
import type { XY } from '../types';
import { cut, ringsArea } from './clip';
import { signedArea } from './geo';
import { rectXY } from './test-utils';

it('returns the outer ring counter-clockwise and the hole clockwise', () => {
  // 40 x 50 plot with a 10 x 10 strip inside: 2000 - 100 = 1900
  const hole = rectXY(10, 10);
  const rings = cut(rectXY(40, 50), [hole]);
  expect(rings.map((r) => Math.sign(signedArea(r))).sort()).toEqual([-1, 1]);
  expect(ringsArea(rings)).toBeCloseTo(1900, 6);
});

it('measures a U-shaped cut from the signed areas', () => {
  // 40 x 50 plot minus a 10 x 30 notch from the north edge: 2000 - 300 = 1700
  const notch: XY[] = [
    [-5, -5],
    [5, -5],
    [5, 30],
    [-5, 30],
  ];
  expect(ringsArea(cut(rectXY(40, 50), [notch]))).toBeCloseTo(1700, 6);
});
