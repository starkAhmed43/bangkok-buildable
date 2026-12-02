import { expect, it } from 'vitest';
import { floorHeights, isResidential, landUseCondition, roadSetbackM } from './y10';

it('counts mixed and shophouse as residential, hotel and office as not', () => {
  expect(['mixed', 'shophouse', 'condo'].every((t) => isResidential(t as never))).toBe(true);
  expect(isResidential('hotel') || isResidential('office')).toBe(false);
});

it('gives floor heights by type', () => {
  // mixed 3 floors: 3.5 + 3.0 + 3.0; office 2 floors: 3.5 + 3.5
  expect(floorHeights('mixed', 3)).toEqual([3.5, 3, 3]);
  expect(floorHeights('office', 2)).toEqual([3.5, 3.5]);
});

it('gives the MR 55 ข้อ 41 road setback from the plot edge', () => {
  // W 4 low: 3 - 2 = 1; W 4 covered: 6 - 2 = 4; W 8 covered: 6 - 4 = 2; W 8 low: 0
  // W 15: 15/10 = 1.5; W 20: 2.0; W 25: 2
  expect([4, 8].map((w) => roadSetbackM(w, false))).toEqual([1, 0]);
  expect([4, 8, 15, 20, 25].map((w) => roadSetbackM(w, true))).toEqual([4, 2, 1.5, 2, 2]);
});

it('finds use conditions by type and floor area', () => {
  // office needs over 10,000 m2; commerce 5,000 m2 -> 12 m, 10,000 m2 -> 16 m; condo none
  expect(landUseCondition('office', 9000, 0)).toBeNull();
  expect(landUseCondition('office', 12000, 0)?.roadM).toBe(12);
  expect([6000, 12000].map((a) => landUseCondition('retail', a, 0)?.roadM)).toEqual([12, 16]);
  expect(landUseCondition('condo', 50000, 0)).toBeNull();
  // A hotel has a condition only above 80 rooms.
  expect(landUseCondition('hotel', 3000, 80)).toBeNull();
  expect(landUseCondition('hotel', 3000, 81)?.roadM).toBe(12);
});
