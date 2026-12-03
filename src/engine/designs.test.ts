import { describe, expect, it } from 'vitest';
import type { BuildingType, EngineInput, XY } from '../types';
import { isWithin, ringsArea } from './clip';
import { compute } from './compute';
import { bestDesign, eiaNote } from './designs';
import { coreRect, type Frame, layoutRows, rearGap } from './shapes';
import { front, input, rectXY, ZONE } from './test-utils';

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
const L_SHAPE: XY[] = [
  [-20, -25],
  [20, -25],
  [20, 0],
  [0, 0],
  [0, 25],
  [-20, 25],
];
const SCENES: [string, Partial<EngineInput> & { plotXY?: XY[] }][] = [
  ['no road', {}],
  ['soi 8 m', { frontages: [front(0, 8)] }],
  ['corner 12 m and 8 m', { frontages: [front(0, 12), front(1, 8)] }],
  ['main road 30 m', { frontages: [front(0, 30)] }],
  ['L plot', { plotXY: L_SHAPE, frontages: [front(0, 12)] }],
];

describe('bonus in compute', () => {
  it('adds the capped bonus to the FAR limit', () => {
    // 2,000 m² plot, base 8, energy level 4 = +20% of 8 = 1.6, so FAR 9.6 and 19,200 m²
    const r = compute(input({ bonuses: [{ id: 'energy', amount: 4 }] }));
    expect(r.bonusFar).toBeCloseTo(1.6, 9);
    expect(r.maxFloorAreaM2).toBeCloseTo(9.6 * r.plotAreaM2, 6);
    expect(r.checks.find((c) => c.id === 'far')?.limit).toBeCloseTo(9.6, 9);
    expect(r.bonusOptions).toHaveLength(5);
  });
  it('stops at the national cap of 10', () => {
    // Zone FAR 9.5 + 1.9 = 11.4, capped at 10
    const r = compute(
      input({ zone: { ...ZONE, far: 9.5 }, bonuses: [{ id: 'energy', amount: 4 }] }),
    );
    expect(r.maxFloorAreaM2).toBeCloseTo(10 * r.plotAreaM2, 6);
  });
  it('offers the station parking bonus only near a station', () => {
    const opt = (rail: number | null) =>
      compute(input({ buildingType: 'office', railDistanceM: rail })).bonusOptions.find(
        (o) => o.id === 'station-parking',
      );
    expect(opt(400)?.available).toBe(true);
    expect(opt(900)?.available).toBe(false);
    expect(opt(null)?.available).toBe(false);
  });
});

describe('row layout, MR 55 ข้อ 4, 34 and bylaw ข้อ 57', () => {
  const f = { u: [1, 0] as XY, n: [0, 1] as XY };
  const box = { s0: 0, s1: 100, t0: 0, t1: 30 };
  const within = [
    [
      [0, 0],
      [100, 0],
      [100, 30],
      [0, 30],
    ],
  ] as XY[][];
  const o = { depth: 15, maxUnits: 10, maxLenM: 40, gapM: 4, fromEnd: false };
  it('keeps rows to 10 units and 40 m, with a 4 m gap', () => {
    // 5 m units: 8 per row (40 m). Rows 0-40, 44-84, then 88-100 holds 2 units. Total 18.
    const a = layoutRows(f, box, within, { ...o, w: 5 })!;
    expect(a.units).toBe(18);
    expect(a.rects).toHaveLength(3);
    expect(a.longestM).toBeCloseTo(40, 9);
    // 4 m units: 10 per row (40 m). Rows 0-40, 44-84, then 88-100 holds 3 units. Total 23.
    expect(layoutRows(f, box, within, { ...o, w: 4 })!.units).toBe(23);
  });
  it('puts a wider first unit at the corner', () => {
    // First unit 8 m, then 5 m units: 7 units in 8 + 6 x 5 = 38 m (a 40 m row has no room for an 8th)
    const a = layoutRows(f, box, within, { ...o, w: 5, firstW: 8 })!;
    expect(a.rects[0][1][0]).toBeCloseTo(38, 9);
    // Then 42-82 holds 8 units and 86-100 holds 2. Total 7 + 8 + 2 = 17.
    expect(a.units).toBe(17);
  });
});

describe('designs', () => {
  it('gives 3 designs for a tall type and at least 2 for a house type', () => {
    expect(compute(input({ frontages: [front(0, 12)] })).designs.map((d) => d.id)).toEqual([
      'slab',
      'podium-tower',
      'l-shape',
    ]);
    expect(
      compute(input({ buildingType: 'detached', frontages: [front(0, 8)] })).designs.map(
        (d) => d.id,
      ),
    ).toEqual(['compact', 'wide', 'courtyard']);
    const rows = compute(input({ buildingType: 'shophouse', frontages: [front(0, 12)] })).designs;
    expect(rows.length).toBeGreaterThanOrEqual(2);
    // The corner unit design needs a second road
    expect(rows.map((d) => d.id)).not.toContain('corner-unit');
    expect(
      compute(
        input({ buildingType: 'shophouse', frontages: [front(0, 12), front(1, 8)] }),
      ).designs.map((d) => d.id),
    ).toContain('corner-unit');
  });

  it.each(SCENES.flatMap(([name, over]) => TYPES.map((t) => [name, t, over] as const)))(
    'keeps every floor inside its envelope slice: %s, %s',
    (_name, type, over) => {
      const r = compute(input({ ...over, buildingType: type }), false);
      for (const d of r.designs) {
        d.floors.forEach((fl) => {
          // Basements sit under the ground slice.
          const slice =
            r.envelope.find((s) => fl.z0 >= s.z0 - 1e-9 && fl.z1 <= s.z1 + 1e-9) ?? r.envelope[0];
          expect(isWithin(fl.rings, slice.rings)).toBe(true);
          expect(fl.areaM2).toBeCloseTo(ringsArea(fl.rings), 6);
        });
        expect(d.checks.find((c) => c.id === 'envelope')?.pass).toBe(true);
        expect(JSON.stringify(d)).not.toMatch(/NaN|Infinity/);
        expect(d.metrics.gfaM2).toBeLessThanOrEqual(r.maxFloorAreaM2 + 1e-6);
      }
    },
  );

  it('returns the same designs twice', () => {
    const i = input({ buildingType: 'mixed', frontages: [front(0, 12), front(1, 8)] });
    expect(compute(i).designs).toEqual(compute(i).designs);
  });

  it('uses the user value for a parameter and searches the rest', () => {
    const i = input({ frontages: [front(0, 12)], designParams: { slab: { depth: 20 } } });
    const slab = compute(i, false).designs.find((d) => d.id === 'slab')!;
    expect(slab.params.find((p) => p.id === 'depth')?.value).toBe(20);
    expect(slab.summary).toContain('20 m deep');
    const free = compute(input({ frontages: [front(0, 12)] }), false).designs.find(
      (d) => d.id === 'slab',
    )!;
    expect(free.params.find((p) => p.id === 'depth')?.value).not.toBe(20);
  });

  it('places a core of 12 to 18% of the floor area on tall floors', () => {
    const r = compute(input({ frontages: [front(0, 12)] }), false);
    for (const d of r.designs) {
      for (const fl of d.floors) {
        expect(fl.core).not.toBeNull();
        const share = ringsArea([fl.core!]) / fl.areaM2;
        expect(share).toBeGreaterThan(0.12);
        expect(share).toBeLessThan(0.18);
      }
      expect(d.checks.find((c) => c.id === 'core')?.pass).toBe(true);
    }
    const house = compute(input({ buildingType: 'detached', frontages: [front(0, 8)] }), false);
    expect(house.designs[0].floors.every((fl) => fl.core === null)).toBe(true);
  });

  it('puts parking in a basement below z = 0, or in podium floors', () => {
    const r = compute(
      input({ frontages: [front(0, 12)], designParams: { 'podium-tower': { basement: 1 } } }),
      false,
    );
    const base = r.designs.find((d) => d.id === 'podium-tower')!;
    expect(base.floors.some((f) => f.z1 <= 0 && f.use === 'parking')).toBe(true);
    expect(base.floors.filter((f) => f.z0 >= 0).some((f) => f.use === 'parking')).toBe(false);
    const pod = compute(
      input({
        frontages: [front(0, 12)],
        designParams: { 'podium-tower': { basement: 0, podium: 5 } },
      }),
      false,
    ).designs.find((d) => d.id === 'podium-tower')!;
    expect(pod.floors.every((f) => f.z0 >= 0)).toBe(true);
    expect(pod.floors.filter((f) => f.use === 'parking')).toHaveLength(4); // floors 2 to 5 of the podium
  });

  it('fails the parking check when stalls fall short', () => {
    // Units of 100 m² gross are 75 m² net, so every unit needs a stall. No parking floors fit in a 2-floor podium.
    const r = compute(
      input({
        frontages: [front(0, 12)],
        designParams: { 'podium-tower': { basement: 0, podium: 2, unit: 100 } },
      }),
      false,
    );
    const d = r.designs.find((x) => x.id === 'podium-tower')!;
    const c = d.checks.find((x) => x.id === 'parking')!;
    expect(c.pass).toBe(false);
    expect(c.value).toBe(d.metrics.parkingProvided);
    expect(c.limit).toBe(d.metrics.parkingRequired);
    expect(d.pass).toBe(false);
    expect(d.checks.find((x) => x.id === 'far')?.pass).toBe(true);
  });

  it('keeps the rear yard of a shophouse row at 3 m or more (MR 55 ข้อ 34)', () => {
    // 30 x 20 plot, road 12 m on the south edge. The back of the plot is at y = 10.
    // Depth is the smaller of 16 and (10 - 3 - front of the envelope), so the rear yard is 3 m.
    const r = compute(
      input({
        plotXY: rectXY(30, 20),
        buildingType: 'shophouse',
        frontages: [front(0, 12)],
        designParams: { row: { depth: 16, w: 5, floors: 2 } },
      }),
      false,
    );
    const row = r.designs.find((d) => d.id === 'row')!;
    const yard = row.checks.find((c) => c.id === 'rear-yard')!;
    expect(yard.limit).toBe(3);
    expect(yard.value).toBeCloseTo(3, 1);
    expect(yard.pass).toBe(true);
  });

  it('keeps units 4 m wide or more, rows within 40 m and ground floors above the minimum', () => {
    const r = compute(input({ buildingType: 'townhouse', frontages: [front(0, 12)] }), false);
    for (const d of r.designs) {
      expect(d.checks.find((c) => c.id === 'unit-width')?.value).toBeGreaterThanOrEqual(4);
      expect(d.checks.find((c) => c.id === 'row-length')?.value).toBeLessThanOrEqual(40);
      expect(d.checks.find((c) => c.id === 'unit-area')?.limit).toBe(24);
    }
  });

  it('sizes shophouse parking per unit from its floor area, ข้อ 84(11)', () => {
    const run = (floors: number) => {
      const r = compute(
        input({
          buildingType: 'shophouse',
          frontages: [front(0, 12)],
          designParams: { row: { w: 6, depth: 16, floors } },
        }),
        false,
      );
      const d = r.designs.find((x) => x.id === 'row')!;
      return { d, c: d.checks.find((x) => x.id === 'parking')! };
    };
    // 6 m x 16 m x 2 floors = 192 m², so 1 stall per unit. A 6 m unit fits 2 stalls across its width.
    const small = run(2);
    expect(small.d.metrics.floors).toBe(2);
    expect(small.c.limit).toBe(small.d.metrics.units);
    expect(small.c.value).toBe(2 * small.d.metrics.units!);
    expect(small.c.pass).toBe(true);
    // 6 m x 16 m x 4 floors = 384 m², so ceil(384 / 120) = 4 stalls per unit. Only 2 fit.
    const big = run(4);
    expect(big.d.metrics.floors).toBe(4);
    expect(big.c.limit).toBe(4 * big.d.metrics.units!);
    expect(big.c.value).toBe(2 * big.d.metrics.units!);
    expect(big.c.pass).toBe(false);
    expect(big.c.failFloors).toEqual([]); // no parking floors in a row house
  });

  it('measures the rear yard to the plot boundary, not to its bounding box', () => {
    // The road is the south edge. The back edge runs from (20, 40) down to (-20, 20).
    const f: Frame = { u: [1, 0], n: [0, 1] };
    const plot: XY[] = [
      [-20, 0],
      [20, 0],
      [20, 40],
      [-20, 20],
    ];
    const unit = (s0: number, s1: number): XY[] => [
      [s0, 2],
      [s1, 2],
      [s1, 10],
      [s0, 10],
    ];
    // The boundary is at t = 30 + s / 2. Under a row from s = -10 to 10 it is closest at s = -10: t = 25.
    expect(rearGap(f, plot, unit(-10, 10))).toBeCloseTo(15, 9);
    expect(rearGap(f, plot, unit(0, 10))).toBeCloseTo(20, 9);
    // The bounding box would give 40 - 10 = 30.
    const r = compute(
      input({
        plotXY: plot,
        buildingType: 'shophouse',
        frontages: [front(0, 12)],
        designParams: { row: { depth: 16, w: 5, floors: 2 } },
      }),
      false,
    );
    const yard = r.designs.find((d) => d.id === 'row')!.checks.find((c) => c.id === 'rear-yard')!;
    expect(yard.value).toBeLessThan(40 - 2 - 16);
    expect(yard.value).toBeGreaterThan(0);
  });

  it('counts basement floor area in FAR and GFA', () => {
    const r = compute(
      input({
        frontages: [front(0, 12)],
        designParams: { 'podium-tower': { basement: 1 } },
      }),
      false,
    );
    const d = r.designs.find((x) => x.id === 'podium-tower')!;
    const below = d.floors.filter((f) => f.z1 <= 0).reduce((s, f) => s + f.areaM2, 0);
    const all = d.floors.reduce((s, f) => s + f.areaM2, 0);
    expect(below).toBeGreaterThan(0);
    expect(d.metrics.gfaM2).toBeCloseTo(all, 6);
    expect(d.checks.find((c) => c.id === 'far')!.value).toBeCloseTo(all / r.plotAreaM2, 9);
    expect(d.metrics.gfaM2).toBeLessThanOrEqual(r.maxFloorAreaM2 + 1e-6);
    // Open space still comes from the largest floor above ground.
    expect(d.metrics.footprintM2).toBeLessThan(all);
  });

  it('stops at 4 basement floors and leaves top floors out until the parking fits', () => {
    // 80 m² gross units are 60 m² net, so each unit needs a stall. 4 basement floors hold too few for the full height.
    const r = compute(
      input({
        frontages: [front(0, 12)],
        designParams: { 'podium-tower': { basement: 1, podium: 2, unit: 80 } },
      }),
      false,
    );
    const d = r.designs.find((x) => x.id === 'podium-tower')!;
    expect(d.floors.filter((f) => f.z1 <= 0)).toHaveLength(4);
    const c = d.checks.find((x) => x.id === 'parking')!;
    expect(c.pass).toBe(true);
    expect(c.value).toBeGreaterThanOrEqual(c.limit);
    expect(d.metrics.gfaM2).toBeLessThan(r.maxFloorAreaM2 - 1000);
    expect(d.summary).toMatch(/floors are left out so that the parking fits in 4 basement floors/);
  });

  it('leaves the extra public parking of the station bonus out of FAR, for public buildings only', () => {
    // 40 extra stalls x 30 m² = 1,200 m² of parking area that does not count.
    const base = { frontages: [front(0, 12)], railDistanceM: 300 };
    const params = { 'podium-tower': { basement: 1 } };
    const run = (type: 'office' | 'condo', stalls: number) =>
      compute(
        input({
          ...base,
          buildingType: type,
          designParams: params,
          bonuses: stalls ? [{ id: 'station-parking', amount: stalls }] : [],
        }),
        false,
      );
    const d = run('office', 40).designs.find((x) => x.id === 'podium-tower')!;
    const all = d.floors.reduce((s, f) => s + f.areaM2, 0);
    const far = d.checks.find((c) => c.id === 'far')!;
    expect(far.value * run('office', 40).plotAreaM2).toBeCloseTo(all - 1200, 6);
    expect(far.note).toContain('not counted');
    expect(d.metrics.parkingRequired).toBeGreaterThanOrEqual(40);
    const condo = run('condo', 40).designs.find((x) => x.id === 'podium-tower')!;
    const condoAll = condo.floors.reduce((s, f) => s + f.areaM2, 0);
    expect(condo.checks.find((c) => c.id === 'far')!.value * 2000).toBeCloseTo(condoAll, 6);
  });

  it('limits the corner shophouse to 15 m along the narrower road (MR 55 ข้อ 46)', () => {
    const r = compute(
      input({
        buildingType: 'shophouse',
        frontages: [front(0, 12), front(1, 8)],
        designParams: { 'corner-unit': { depth: 16 } },
      }),
      false,
    );
    const c = r.designs
      .find((d) => d.id === 'corner-unit')!
      .checks.find((x) => x.id === 'corner-length')!;
    expect(c).toMatchObject({ value: 16, limit: 15, pass: false });
  });

  it('names the check with the smallest relative margin', () => {
    const r = compute(input({ frontages: [front(0, 12)] }), false);
    for (const d of r.designs) {
      const live = d.checks.filter(
        (c) => c.pass && c.limit > 0 && !['unit-width', 'core'].includes(c.id),
      );
      const tightest = live.reduce((a, b) => (b.margin / b.limit < a.margin / a.limit ? b : a));
      expect(d.bindingCheckId).toBe(d.pass ? tightest.id : d.checks.find((c) => !c.pass)!.id);
    }
  });
});

describe('binding card and what-ifs', () => {
  it('names the rule that limits the best design', () => {
    const r = compute(input({ frontages: [front(0, 12)] }), false);
    expect(r.binding?.title.length).toBeGreaterThan(0);
    expect(r.binding?.explanation).toMatch(/\.$/);
  });
  it('lists only what-ifs that keep a pass and add floor area, each matching a rerun', () => {
    const i = input({ frontages: [front(0, 12)] });
    const r = compute(i);
    expect(r.whatIfs.length).toBeGreaterThan(0);
    for (const w of r.whatIfs) {
      expect(w.gainM2).toBeGreaterThan(0);
      expect(w.apply).not.toHaveProperty('buildingType');
      const again = compute({ ...i, ...w.apply }, false);
      // The gain is the change in the GFA of the best passing design, as the cards show it.
      const gfa = (x: typeof r) => bestDesign(x.designs)!.metrics.gfaM2;
      expect(Math.round(gfa(again) - gfa(r))).toBe(w.gainM2);
    }
  });
  it('proposes the next road width and drops a bonus already used', () => {
    const i = input({ frontages: [front(0, 8)], bonuses: [{ id: 'energy', amount: 4 }] });
    const ids = compute(i).whatIfs.map((w) => w.id);
    expect(ids).not.toContain('bonus-energy');
    const road = compute(input({ buildingType: 'office', frontages: [front(0, 8)] })).whatIfs.find(
      (w) => w.id === 'road',
    );
    if (road) expect(road.label).toBe('If the road were 10 m wide (now 8 m)');
  });
  it('does not run what-ifs inside what-ifs', () => {
    expect(compute(input({ frontages: [front(0, 8)] }), false).whatIfs).toEqual([]);
  });
});

describe('scaled-down designs', () => {
  const passing = (r: ReturnType<typeof compute>) => r.designs.filter((d) => d.pass);
  it('scales a hotel on a 6 m road down to 80 rooms, from the room count of the design', () => {
    const r = compute(input({ buildingType: 'hotel', frontages: [front(0, 6)] }), false);
    expect(passing(r).length).toBeGreaterThanOrEqual(1);
    for (const d of passing(r)) {
      expect(d.metrics.units).toBeLessThanOrEqual(80);
      expect(d.checks.find((c) => c.id === 'use-condition')).toBeUndefined();
    }
    const wide = compute(input({ buildingType: 'hotel', frontages: [front(0, 12)] }), false);
    const rooms = (x: typeof r) => Math.max(...passing(x).map((d) => d.metrics.units ?? 0));
    expect(rooms(wide)).toBeGreaterThan(80);
    const use = passing(wide)[0].checks.find((c) => c.id === 'use-condition')!;
    expect(use.note).toContain('40 m² gross per room');
  });
  it('scales an office on a 10 m road down to 10,000 m²', () => {
    const r = compute(input({ buildingType: 'office', frontages: [front(0, 10)] }), false);
    expect(passing(r).length).toBeGreaterThanOrEqual(1);
    for (const d of passing(r)) {
      expect(d.metrics.gfaM2).toBeLessThanOrEqual(10000);
      expect(d.summary).toContain('Scaled down to 10,000 m²');
    }
  });
  it('lets 20 x 40 retail on a 12 m road pass with fewer floors', () => {
    const r = compute(
      input({ plotXY: rectXY(20, 40), buildingType: 'retail', frontages: [front(0, 12)] }),
      false,
    );
    expect(passing(r).length).toBeGreaterThanOrEqual(1);
    for (const d of passing(r)) {
      expect(d.metrics.floors).toBeLessThanOrEqual(r.envelope.length);
      expect(d.checks.find((c) => c.id === 'parking')?.pass).toBe(true);
    }
  });
});

describe('house types', () => {
  const best = (r: ReturnType<typeof compute>) =>
    Math.max(...r.designs.map((d) => d.metrics.gfaM2));
  it('skip the high-rise variant and the access check', () => {
    for (const type of ['detached', 'townhouse', 'shophouse'] as const) {
      const r = compute(
        input({ plotXY: rectXY(60, 80), buildingType: type, frontages: [front(0, 12)] }),
        false,
      );
      expect(r.envelopeMode).toBe('low-rise');
      expect(r.checks.find((c) => c.id === 'access')).toBeUndefined();
      expect(r.rules.find((x) => x.id === 'clearance')?.applies).toBe(false);
      expect(r.designs.every((d) => !d.checks.some((c) => c.id === 'access'))).toBe(true);
    }
  });
  it('give a detached house on a 12 m road at least as much as on a 6 m road', () => {
    const run = (roadM: number) =>
      compute(
        input({ plotXY: rectXY(20, 40), buildingType: 'detached', frontages: [front(0, roadM)] }),
        false,
      );
    expect(best(run(12))).toBeGreaterThanOrEqual(best(run(6)));
    expect(best(run(12))).toBeGreaterThan(0);
  });
  it('let a shophouse on a 60 x 80 plot reach its 4-floor cap', () => {
    const r = compute(
      input({ plotXY: rectXY(60, 80), buildingType: 'shophouse', frontages: [front(0, 12)] }),
      false,
    );
    expect(r.designs.some((d) => d.pass && d.metrics.floors === 4)).toBe(true);
    expect(r.maxFloors).toBe(4);
  });
});

describe('core placement in the search', () => {
  const L40: XY[] = [
    [-20, -20],
    [20, -20],
    [20, 0],
    [0, 0],
    [0, 20],
    [-20, 20],
  ];
  // Six vertices, one concave corner, about 1,700 m².
  const CONCAVE: XY[] = [
    [-25, -20],
    [25, -20],
    [25, 0],
    [0, 0],
    [0, 28],
    [-25, 28],
  ];
  it.each([
    ['L-shape, 12 m road', L40, 12],
    ['concave plot, 6 m road', CONCAVE, 6],
  ] as const)('gives a passing condo design on an %s', (_name, plotXY, roadM) => {
    const r = compute(input({ plotXY: [...plotXY], frontages: [front(0, roadM)] }), false);
    const ok = r.designs.filter((d) => d.pass);
    expect(ok.length).toBeGreaterThanOrEqual(1);
    for (const d of ok) {
      expect(d.checks.find((c) => c.id === 'core')?.pass).toBe(true);
      expect(d.floors.every((f) => f.core !== null)).toBe(true);
    }
  });
  it('finds a core along a wing of a turned floor', () => {
    // An L with 6 m wings turned by 30 degrees. No core that follows the plan axes fits in a wing.
    const t = (x: number, y: number): XY => [
      x * Math.cos(Math.PI / 6) - y * Math.sin(Math.PI / 6),
      x * Math.sin(Math.PI / 6) + y * Math.cos(Math.PI / 6),
    ];
    const ring = [t(0, 0), t(30, 0), t(30, 6), t(6, 6), t(6, 30), t(0, 30)];
    const core = coreRect({ u: [1, 0], n: [0, 1] }, [ring], 15);
    expect(core).not.toBeNull();
    expect(ringsArea([core!]) / ringsArea([ring])).toBeCloseTo(0.15, 2);
    expect(isWithin([core!], [ring])).toBe(true);
  });
});

describe('planting area, Plan ข้อ 17(2)', () => {
  it('adds a pervious check to every design, at 50% of the open space the rules ask for', () => {
    const r = compute(input({ frontages: [front(0, 12)] }), false);
    for (const d of r.designs) {
      const c = d.checks.find((x) => x.id === 'pervious')!;
      expect(c.pass).toBe(true);
      expect(c.limit).toBeGreaterThan(0);
      expect(c.value).toBeGreaterThanOrEqual(c.limit);
      expect(c.note).toContain('can be planted');
    }
    expect(r.rules.find((x) => x.id === 'pervious')?.quoteTh).toContain('ร้อยละห้าสิบ');
  });
});

describe('binding when the design uses the full FAR', () => {
  it('names FAR, not a geometric rule, when the best design has all the floor area FAR allows', () => {
    // 2,000 m² plot, 12 m road: the podium and tower design reaches the 16,000 m² limit with its basement counted.
    const r = compute(input({ frontages: [front(0, 12)] }), false);
    const best = r.designs.find((d) => d.id === 'podium-tower')!;
    expect(best.checks.find((c) => c.id === 'far')!.margin * r.plotAreaM2 <= 1).toBe(true);
    expect(r.rules.find((x) => x.binding)?.id).toBe('far');
    expect(r.binding?.explanation).toMatch(/^The floor area ratio is the limit/);
  });
});

describe('assumed readings', () => {
  it('label the hotel open space and the retail parking', () => {
    const hotel = compute(input({ buildingType: 'hotel', frontages: [front(0, 12)] }), false);
    expect(hotel.designs[0].checks.find((c) => c.id === 'open-plot')?.note).toContain(
      'Assumed reading',
    );
    expect(hotel.rules.find((x) => x.id === 'open-mr33')?.value).toContain('Assumed reading');
    const retail = compute(input({ buildingType: 'retail', frontages: [front(0, 12)] }), false);
    expect(retail.designs[0].checks.find((c) => c.id === 'parking')?.note).toContain('84(18)');
    expect(retail.rules.find((x) => x.id === 'parking')?.value).toContain('84(5)');
    const condo = compute(input({ frontages: [front(0, 12)] }), false);
    expect(condo.designs[0].checks.find((c) => c.id === 'open-plot')?.note).toBeUndefined();
  });
});

describe('quotes for another zone', () => {
  it('shows the ย.10 numbers only in ย.10', () => {
    const rows = (zone: typeof ZONE) =>
      compute(input({ zone, frontages: [front(0, 12)] }), false).rules;
    const here = rows(ZONE).find((r) => r.id === 'far')!;
    expect(here.quoteEn).toContain('8 : 1');
    const other = rows({ ...ZONE, zone: 'ย.7', far: 7, osrPct: 5 });
    expect(other.find((r) => r.id === 'far')?.quoteEn).not.toContain('8 : 1');
    expect(other.find((r) => r.id === 'far')?.quoteEn).toContain('ย.7 limit: 7 : 1');
    expect(other.find((r) => r.id === 'osr')?.quoteEn).toContain('5%');
    expect(other.find((r) => r.id === 'far')?.quoteTh).toBe(here.quoteTh);
  });
});

describe('speed', () => {
  it('computes a 2,000 m² plot in under 300 ms without what-ifs', () => {
    const i = input({ buildingType: 'mixed', frontages: [front(0, 12), front(1, 8)] });
    compute(i, false);
    const t = performance.now();
    compute(i, false);
    expect(performance.now() - t).toBeLessThan(300);
  });
});

describe('environmental review note', () => {
  it('shows from 80 units, and from 80 hotel rooms', () => {
    expect(eiaNote(79, 'condo')).toBe('');
    expect(eiaNote(null, 'office')).toBe('');
    expect(eiaNote(80, 'condo')).toContain('80 or more units');
    expect(eiaNote(80, 'mixed')).toContain('environmental impact assessment (EIA)');
    expect(eiaNote(79, 'hotel')).toBe('');
    expect(eiaNote(80, 'hotel')).toContain('80 or more rooms');
  });
  it('reaches the design summary only when the design has 80 or more homes', () => {
    const designs = compute(
      input({ plotXY: rectXY(60, 80), frontages: [front(0, 30)], buildingType: 'condo' }),
    ).designs;
    const homes = designs.map((d) => d.metrics.units ?? 0);
    expect(Math.max(...homes)).toBeGreaterThanOrEqual(80);
    designs.forEach((d, i) => {
      expect(d.summary.includes('(EIA)')).toBe(homes[i] >= 80);
    });
  });
});
