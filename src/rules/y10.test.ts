import { expect, it } from 'vitest';
import { floorHeights, isResidential } from './y10';

it('counts mixed and shophouse as residential, hotel and office as not', () => {
  expect(['mixed', 'shophouse', 'condo'].every((t) => isResidential(t as never))).toBe(true);
  expect(isResidential('hotel') || isResidential('office')).toBe(false);
});

it('gives floor heights by type', () => {
  // mixed 3 floors: 3.5 + 3.0 + 3.0; office 2 floors: 3.5 + 3.5
  expect(floorHeights('mixed', 3)).toEqual([3.5, 3, 3]);
  expect(floorHeights('office', 2)).toEqual([3.5, 3.5]);
});
