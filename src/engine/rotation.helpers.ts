import { describe, expect, it } from 'vitest';
import type { BuildingType, EngineResult, XY } from '../types';
import { ringsArea } from './clip';
import { compute } from './compute';
import { usableM2 } from './designs';
import { inRing } from './geo';
import { front, input } from './test-utils';

const TYPES: BuildingType[] = [
  'condo',
  'hotel',
  'office',
  'retail',
  'mixed',
  'detached',
  'townhouse',
  'shophouse',
];
export const SHAPES: Record<string, XY[]> = {
  rect: [
    [-20, -25],
    [20, -25],
    [20, 25],
    [-20, 25],
  ],
  L: [
    [0, 0],
    [60, 0],
    [60, 20],
    [20, 20],
    [20, 60],
    [0, 60],
  ],
  U: [
    [0, 0],
    [60, 0],
    [60, 50],
    [40, 50],
    [40, 15],
    [20, 15],
    [20, 50],
    [0, 50],
  ],
  T: [
    [20, 0],
    [40, 0],
    [40, 40],
    [70, 40],
    [70, 60],
    [0, 60],
    [0, 40],
    [20, 40],
  ],
  C: [
    [0, 0],
    [50, 0],
    [50, 10],
    [10, 10],
    [10, 40],
    [50, 40],
    [50, 50],
    [0, 50],
  ],
};
export const rotate = (xy: XY[], deg: number): XY[] => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return xy.map(([x, y]) => [x * c - y * s, x * s + y * c]);
};

const best = (r: EngineResult) => {
  const pass = r.designs.filter((d) => d.pass);
  return pass.length ? Math.max(...pass.map(usableM2)) : 0;
};
const near = (a: number, b: number, what: string) =>
  expect(Math.abs(a - b), `${what}: ${a} vs ${b}`).toBeLessThanOrEqual(0.01 * b + 1);

/** Distance in metres from a point to a ring edge. */
const edgeDistance = (p: XY, ring: XY[]) =>
  Math.min(
    ...ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(
        0,
        Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
      );
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    }),
  );
/** True if the point is inside the slice, or within 1 cm of its edge. */
const within = (p: XY, rings: XY[][]) =>
  rings.some((r) => edgeDistance(p, r) < 0.01) ||
  rings.filter((r) => inRing(p, r)).length % 2 === 1;

/** Every design floor lies in its envelope slice. Basements use the ground slice. */
export function expectInside(r: EngineResult) {
  for (const d of r.designs)
    d.floors.forEach((f) => {
      const slice =
        r.envelope[
          Math.max(
            0,
            r.envelope.findIndex((s) => s.z1 > f.z0 + 1e-6),
          )
        ];
      for (const ring of f.rings)
        for (const p of ring) expect(within(p, slice.rings), `${d.id} floor at ${f.z0}`).toBe(true);
    });
}

export function expectSame(a: EngineResult, b: EngineResult, what: string) {
  expect(b.envelope.length, `${what}: floors`).toBe(a.envelope.length);
  expect(b.envelopeMode, `${what}: mode`).toBe(a.envelopeMode);
  a.envelope.forEach((s, i) => {
    near(ringsArea(b.envelope[i].rings), ringsArea(s.rings), `${what}: slice ${i}`);
  });
  near(best(b), best(a), `${what}: best GFA`);
  expect(
    b.designs.map((d) => [d.id, d.pass]),
    `${what}: pass or fail`,
  ).toEqual(a.designs.map((d) => [d.id, d.pass]));
}

/** Rotate a plot in steps of 15 degrees. Every building type keeps its envelope and its pass or fail. */
export function sweep(shape: string) {
  describe(`rotating a ${shape} plot`, () => {
    for (const type of TYPES)
      it(`keeps the result, ${type}`, { timeout: 120_000 }, () => {
        const run = (deg: number) =>
          compute(
            input({
              plotXY: rotate(SHAPES[shape], deg),
              buildingType: type,
              frontages: [front(0, 12)],
            }),
            false,
          );
        const ref = run(0);
        for (let deg = 15; deg < 360; deg += 15) {
          const r = run(deg);
          expectSame(ref, r, `${deg} degrees`);
          expectInside(r);
        }
        expectInside(ref);
      });
  });
}
