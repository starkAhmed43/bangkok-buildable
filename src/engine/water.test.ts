import { describe, expect, it } from 'vitest';
import type { EngineInput, WaterEdge, XY } from '../types';
import { compute } from './compute';
import { VARIANTS } from './envelope';
import { widestSetbackRow } from './rows';
import { front, input, rectXY } from './test-utils';

// 40 m x 50 m plot centred on the origin. Edge 0 is the south side, y = -25.
const SOUTH = -25;
const run = (waterEdges: WaterEdge[], over: Partial<EngineInput> & { plotXY?: XY[] } = {}) =>
  compute(input({ waterEdges, ...over }), false);
const canal = (widthM: number, edge = 0): WaterEdge => ({ edge, kind: 'channel', widthM });
const southest = (rings: XY[][]) => Math.min(...rings.flat().map((p) => p[1]));

describe('water setback, MR 55 ข้อ 42', () => {
  it.each([
    [canal(5), 3],
    [canal(9.99), 3],
    [canal(10), 6],
    [canal(25), 6],
    [{ edge: 0, kind: 'large' } as WaterEdge, 12],
  ])('keeps every floor out of the strip: %j gives %d m', (w, d) => {
    const r = run([w]);
    expect(r.envelope.length).toBeGreaterThan(0);
    for (const s of r.envelope) expect(southest(s.rings)).toBeGreaterThanOrEqual(SOUTH + d - 1e-6);
    const row = r.rules.find((x) => x.id === 'water-0')!;
    expect(row.value).toContain(`${d} m from the plot edge`);
    expect(row.clause).toBe('MR 55 ข้อ 42');
    expect(row.quoteTh).toMatch(/แหล่งน้ำสาธารณะ/);
    expect(row.applies).toBe(true);
  });

  it('is exactly 12 m on every floor for a large water body', () => {
    const r = run([{ edge: 0, kind: 'large' }]);
    for (const s of r.envelope) expect(southest(s.rings)).toBeCloseTo(SOUTH + 12, 6);
  });

  it('is exactly 3 m on a low building and 6 m from 10 m width', () => {
    // A 2-floor type has the low variant, so the 3 m strip shows without the 6 m clearance.
    const narrow = run([canal(9.99)], { buildingType: 'detached' });
    const wide = run([canal(10)], { buildingType: 'detached' });
    expect(southest(narrow.envelope[0].rings)).toBeCloseTo(SOUTH + 3, 6);
    expect(southest(wide.envelope[0].rings)).toBeCloseTo(SOUTH + 6, 6);
  });

  it('gives no height plane for a water edge', () => {
    const r = run([canal(5)]);
    expect(r.planes.some((p) => p.id.startsWith('height-'))).toBe(false);
    expect(r.planes.find((p) => p.id === 'setback-0')?.label).toContain('Water setback');
  });

  it('uses the water setback when an edge is also a road frontage', () => {
    const both = run([canal(5)], { frontages: [front(0, 8)] });
    const water = run([canal(5)]);
    expect(both.envelope).toEqual(water.envelope);
    expect(both.rules.some((x) => x.id === 'setback-0')).toBe(false);
    expect(both.rules.some((x) => x.id === 'water-0')).toBe(true);
    expect(both.notes.some((n) => n.includes('counts as water only'))).toBe(true);
    expect(water.notes.some((n) => n.includes('counts as water only'))).toBe(false);
  });

  it('keeps the road frontage on another edge', () => {
    const r = run([canal(5)], { frontages: [front(0, 8), front(2, 8)] });
    expect(r.rules.some((x) => x.id === 'setback-2')).toBe(true);
    expect(r.planes.some((p) => p.id === 'height-2')).toBe(true);
  });

  it('drops a water edge that cannot be used, with a note', () => {
    const bad: WaterEdge[] = [
      canal(5, 7),
      canal(5, -1),
      canal(5, 1.5),
      canal(Number.NaN, 1),
      canal(0, 2),
      canal(-3, 3),
    ];
    const r = run(bad);
    expect(r.rules.some((x) => x.id.startsWith('water-'))).toBe(false);
    expect(
      r.notes.filter((n) => n === 'A water edge that cannot be used was ignored.'),
    ).toHaveLength(1);
    expect(r.envelope).toEqual(run([]).envelope);
  });

  it('keeps the last entry for an edge', () => {
    const r = run([canal(5), canal(12)]);
    expect(r.rules.find((x) => x.id === 'water-0')?.title).toContain('10 m or wider');
  });

  it('changes nothing when there are no water edges', () => {
    const [a, b] = [compute(input(), false), compute(input({ waterEdges: [] }), false)];
    expect(b).toEqual(a);
  });

  it('keeps every design floor, basements included, out of the strip', () => {
    for (const w of [canal(5), canal(10), { edge: 0, kind: 'large' } as WaterEdge]) {
      const d = w.kind === 'large' ? 12 : w.widthM < 10 ? 3 : 6;
      for (const type of ['condo', 'office', 'townhouse'] as const) {
        const r = run([w], { buildingType: type });
        expect(r.designs.length).toBeGreaterThan(0);
        for (const design of r.designs)
          for (const f of design.floors) {
            expect(southest(f.rings)).toBeGreaterThanOrEqual(SOUTH + d - 1e-6);
          }
      }
    }
  });

  it('keeps a basement out of the strip', () => {
    const r = run([{ edge: 0, kind: 'large' }]);
    const params = Object.fromEntries(r.designs.map((d) => [d.id, { basement: 1 }]));
    const withBasement = compute(
      input({ waterEdges: [{ edge: 0, kind: 'large' }], designParams: params }),
      false,
    );
    const floors = withBasement.designs.flatMap((d) => d.floors.filter((f) => f.z1 <= 0));
    expect(floors.length).toBeGreaterThan(0);
    for (const f of floors) expect(southest(f.rings)).toBeGreaterThanOrEqual(SOUTH + 12 - 1e-6);
  });

  it('keeps the water strip with the high-rise variant', () => {
    const large: WaterEdge = { edge: 0, kind: 'large' };
    const r = run([large], { frontages: [front(2, 12)] });
    expect(r.envelopeMode).toBe('high-rise');
    for (const s of r.envelope) expect(southest(s.rings)).toBeGreaterThanOrEqual(SOUTH + 12 - 1e-6);
    expect(r.rules.find((x) => x.id === 'water-0')?.applies).toBe(true);
    expect(r.rules.find((x) => x.id === 'clearance')?.applies).toBe(true);
  });

  it('gives no envelope, and no crash, when a 12 m strip takes the plot', () => {
    const r = run([{ edge: 0, kind: 'large' }], { plotXY: rectXY(40, 12) });
    expect(r.envelopeMode).toBe('none');
    expect(r.envelope).toEqual([]);
    expect(r.designs.every((d) => !d.pass)).toBe(true);
  });

  it('runs the what-ifs with water set', () => {
    const r = compute(input({ waterEdges: [canal(5)], frontages: [front(0, 8), front(2, 8)] }));
    expect(Array.isArray(r.whatIfs)).toBe(true);
    // Edge 0 is water, so a road what-if widens the road on edge 2.
    const road = r.whatIfs.find((w) => w.id === 'road');
    if (road) expect(road.apply.frontages?.find((f) => f.edge === 0)?.widthM).toBe(8);
    expect(r.whatIfs.every((w) => w.passes || w.gainM2 > 0)).toBe(true);
  });

  it('leads with the widest strip when the setback binds', () => {
    const A = VARIANTS.A;
    const edges = (
      [
        [{ widthM: 8 }, null],
        [null, { edge: 1, kind: 'large' }],
        [null, { edge: 2, kind: 'channel', widthM: 5 }],
      ] as const
    ).map(([frontage, water]) => ({
      a: [0, 0] as XY,
      b: [1, 0] as XY,
      len: 1,
      frontage: frontage as never,
      water: water as WaterEdge | null,
    }));
    expect(widestSetbackRow(edges, A)).toBe('water-1');
    expect(widestSetbackRow(edges.slice(2), A)).toBe('water-0');
    expect(widestSetbackRow(edges.slice(0, 1), A)).toBe('setback-0');
    expect(widestSetbackRow([], A)).toBeUndefined();
  });

  it('leads with the road when the high-rise clearance beats a narrow water strip', () => {
    const edge = (frontage: unknown, water: WaterEdge | null) => ({
      a: [0, 0] as XY,
      b: [1, 0] as XY,
      len: 1,
      frontage: frontage as never,
      water,
    });
    const edges = [edge(null, canal(5, 0)), edge({ widthM: 12 }, null)];
    // Both edges keep 6 m from the clearance, so the road row leads.
    expect(widestSetbackRow(edges, VARIANTS.C)).toBe('setback-1');
    expect(widestSetbackRow(edges, VARIANTS.B23)).toBe('water-0');
  });
});
