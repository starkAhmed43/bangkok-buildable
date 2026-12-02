import { expect, it } from 'vitest';
import type { LngLat } from './types';

it('holds a lng/lat pair', () => {
  const p: LngLat = [100.56, 13.735];
  expect(p).toHaveLength(2);
});
