import { describe, expect, it } from 'vitest';
import type { XY } from '../types';
import { compute, TOO_LARGE } from './compute';
import { bestDesign, usableM2 } from './designs';
import { front, input, rectXY, ZONE } from './test-utils';

const C: XY[] = [
  [0, 0],
  [50, 0],
  [50, 10],
  [10, 10],
  [10, 40],
  [50, 40],
  [50, 50],
  [0, 50],
];
const T: XY[] = [
  [20, 0],
  [40, 0],
  [40, 40],
  [70, 40],
  [70, 60],
  [0, 60],
  [0, 40],
  [20, 40],
];
const best = (r: ReturnType<typeof compute>) => {
  const d = bestDesign(r.designs);
  return d?.pass ? usableM2(d) : 0;
};

describe('the shown height variant', () => {
  it('gives a 15 x 30 condo at least the same floor area on a wider road', () => {
    let last = 0;
    for (const road of [6, 8, 10, 12, 16, 20, 24, 30, 36, 40]) {
      const r = compute(input({ plotXY: rectXY(15, 30), frontages: [front(0, road)] }), false);
      expect(best(r), `road ${road} m`).toBeGreaterThanOrEqual(last - 1);
      last = best(r);
    }
  });
  it('gives a deeper plot at least the floor area of a shallower one', () => {
    let last = 0;
    for (const depth of [30, 45, 60]) {
      const r = compute(input({ plotXY: rectXY(15, depth), frontages: [front(0, 12)] }), false);
      expect(best(r), `depth ${depth} m`).toBeGreaterThanOrEqual(last - 1);
      last = best(r);
    }
  });
});

describe('concave floors', () => {
  it.each([
    ['C', C],
    ['T', T],
  ])('give no NaN in a %s plot, and a failing core says why', (_, plotXY) => {
    const r = compute(input({ plotXY, frontages: [front(0, 12)] }), false);
    for (const d of r.designs) {
      for (const f of d.floors) {
        expect(f.rings.flat(2).every(Number.isFinite)).toBe(true);
        if (f.core) expect(f.core.flat().every(Number.isFinite)).toBe(true);
      }
      const core = d.checks.find((c) => c.id === 'core');
      if (core && !core.pass && core.failFloors.length === d.floors.length)
        expect(core.note).toBe('No 12-18% core fits this floor shape.');
    }
  });
});

describe('input checks', () => {
  const run = (over: Parameters<typeof input>[0]) => compute(input(over), false);
  it('rejects a corner that is not a number', () => {
    const plot = input().plot;
    expect(() => compute({ ...input(), plot: [[Number.NaN, 0], ...plot.slice(1)] })).toThrow(
      /not a number/,
    );
  });
  it('rejects a plot over 1 km² or wider than 2 km', () => {
    expect(() => run({ plotXY: rectXY(1100, 1100) })).toThrow(TOO_LARGE);
    expect(() => run({ plotXY: rectXY(2100, 10) })).toThrow(TOO_LARGE);
  });
  it('moves design values into the slider range', () => {
    const r = run({ frontages: [front(0, 12)], designParams: { slab: { depth: 1000 } } });
    expect(
      r.designs.find((d) => d.id === 'slab')?.params.find((p) => p.id === 'depth')?.value,
    ).toBe(30);
  });
  it('ignores a bonus, a width and a rail distance that cannot be used, and says so', () => {
    const r = run({
      frontages: [front(0, Number.NaN)],
      bonuses: [{ id: 'energy', amount: -3 }],
      railDistanceM: -1,
    });
    expect(r.bonusFar).toBe(0);
    expect(r.notes.join(' ')).toMatch(/frontage that cannot be used/);
    expect(r.notes.join(' ')).toMatch(/bonus amount/);
    expect(r.notes.join(' ')).toMatch(/rail distance/);
  });
  it('lets the last entry for an edge win', () => {
    const r = run({ frontages: [front(0, 6), front(0, 20)] });
    expect(r.rules.find((x) => x.id === 'setback-0')?.value).toMatch(/Road 20 m/);
  });
  it('gives a failing building-rights check a negative margin', () => {
    const r = run({ zone: { ...ZONE, far: 0 } });
    expect(r.checks[0]).toMatchObject({ pass: false, margin: -1 });
  });
});
