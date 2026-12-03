import { describe, expect, it } from 'vitest';
import type { XY } from '../types';
import { ringsArea } from './clip';
import { accessOf, compute } from './compute';
import { buildSlices, type Edge, VARIANTS, widerRoadGoverns } from './envelope';
import { front, input, rectXY, ZONE } from './test-utils';

const low = { ...ZONE, far: 1.5 }; // 3 floors fill the FAR
const mid = { ...ZONE, far: 4 }; // needs 7 floors, so the building under 23 m wins
const sliceArea = (r: ReturnType<typeof compute>, i: number) => ringsArea(r.envelope[i].rings);
const near = (v: number, expected: number) =>
  expect(Math.abs(v - expected) / expected).toBeLessThan(0.002);

const edgesWith = (plot: XY[], fronts: ReturnType<typeof front>[] = []): Edge[] =>
  plot.map((a, i) => {
    const b = plot[(i + 1) % plot.length];
    return {
      a,
      b,
      len: Math.hypot(b[0] - a[0], b[1] - a[1]),
      frontage: fronts.find((f) => f.edge === i) ?? null,
    };
  });
/** Ground floor of one variant. The shown variant is the one with the best design, so tests that study a rule pick the variant. */
const groundOf = (
  key: keyof typeof VARIANTS,
  fronts: ReturnType<typeof front>[],
  plot = rectXY(40, 50),
) => {
  const edges = edgesWith(plot, fronts);
  return buildSlices(plot, edges, {
    variant: VARIANTS[key],
    dropPlane: widerRoadGoverns(edges, false),
    heights: Array(30).fill(3),
  });
};

describe('road setback, MR 55 ข้อ 41 (40 x 50 plot, edge 0 on the road, condo)', () => {
  // Ground floor, top 3 m: side and rear 2 m, so x = 36. Road strip d, so y = 50 - d - 2.
  it.each([
    [4, 4, 44], // road < 6 m, covered: 6 - 4/2 = 4
    [8, 2, 46], // road < 10 m: 6 - 8/2 = 2
    [15, 1.5, 46.5], // 10-20 m: 15/10 = 1.5
    [25, 2, 46], // > 20 m: 2
  ])('road %s m gives a %s m strip', (w, _d, y) => {
    near(ringsArea(groundOf('A', [front(0, w)])[0].rings), 36 * y);
  });
  it('lets a low building skip the strip on a road of 6 m or more', () => {
    // Detached, FAR 0.8: 1600 m2 fits in 2 floors under 8 m. Road 8 m: no strip, but 1 m all round (bylaw ข้อ 55), so y = 50 - 1 - 2 = 47.
    const slices = groundOf('A-low', [front(0, 8)]);
    expect(slices).toHaveLength(2);
    near(ringsArea(slices[0].rings), 36 * 47);
  });
  it('keeps 3 m from the centreline of a road under 6 m for a low building', () => {
    // Road 4 m: 3 - 4/2 = 1 m, so y = 50 - 1 - 2 = 47
    near(ringsArea(groundOf('A-low', [front(0, 4)])[0].rings), 36 * 47);
  });
});

describe('height plane, MR 55 ข้อ 44', () => {
  it('cuts the upper floors on an 8 m soi', () => {
    // Top 21 m: 21/2 - 8 = 2.5 m from the plot edge (strip 6 - 4 = 2 is smaller).
    // Side tier above 9 m is 3 m, so x = 34. y = 50 - 2.5 - 3 = 44.5. Area 34 x 44.5 = 1513.
    // Top 18 m: 9 - 8 = 1 < 2, so the strip stays 2: y = 45, area 34 x 45 = 1530.
    const r = compute(input({ zone: mid, frontages: [front(0, 8)] }));
    expect(r.envelope).toHaveLength(7);
    near(sliceArea(r, 6), 1513);
    near(sliceArea(r, 5), 1530);
  });
  it('lets the wider road govern at a corner (ข้อ 46)', () => {
    // South road 12 m, east road 8 m, east front 50 m <= 60 m, so the east plane is dropped.
    // Top 21 m: south strip 1.2 (plane 10.5 - 12 < 0), east strip 2 (plane 2.5 dropped).
    // x: west 3 m side distance, east 2 m (strip 2 m, plane dropped): 40 - 3 - 2 = 35.
    // y: south strip 1.2 m, but 2 m all round above 15 m (bylaw ข้อ 55): 50 - 2 - 3 = 45. Area 1575.
    const r = compute(input({ zone: mid, frontages: [front(0, 12), front(1, 8)] }));
    near(sliceArea(r, 6), 35 * 45);
    expect(r.planes.filter((p) => p.kind === 'height')).toHaveLength(0);
    expect(r.rules.map((x) => x.id)).toContain('height-plane-corner');
  });
});

describe('side and rear distance, MR 55 ข้อ 50', () => {
  it('is 2 m for a building up to 9 m and 3 m on every floor of a taller one', () => {
    // No road. Building up to 9 m: 36 x 46 = 1656 on its 3 floors.
    const a = compute(input({ zone: low }));
    expect(a.envelope).toHaveLength(3);
    near(sliceArea(a, 0), 36 * 46);
    near(sliceArea(a, 2), 36 * 46);
    // Building of 9-23 m: 34 x 44 = 1496, ground floor included.
    const b = compute(input({ zone: mid }));
    near(sliceArea(b, 0), 34 * 44);
    near(sliceArea(b, 6), 34 * 44);
  });
  it('adds 2 m all round on a frontage of a building over 15 m (bylaw ข้อ 55)', () => {
    // Road 12 m: strip 1.2 m, but 2 m all round. y = 50 - 2 - 3 = 45, x = 34.
    const r = compute(input({ zone: mid, frontages: [front(0, 12)] }));
    near(sliceArea(r, 0), 34 * 45);
  });
});

describe('high-rise, MR 33', () => {
  const r = compute(input({ frontages: [front(0, 12)] }));
  it('keeps 6 m from every plot line from the ground up', () => {
    // Road 12 m on a 40 m edge passes the access test. Ground floor: (40 - 12) x (50 - 12) = 28 x 38 = 1064.
    expect(r.envelopeMode).toBe('high-rise');
    near(sliceArea(r, 0), 28 * 38);
    expect(r.planes.find((p) => p.kind === 'clearance')).toBeDefined();
    const access = r.checks.find((c) => c.id === 'access');
    expect(access?.pass).toBe(true);
    expect(access?.value).toBeCloseTo(40, 3);
  });
  const clearance = (r: ReturnType<typeof compute>) =>
    r.planes.find((p) => p.kind === 'clearance')!;
  const stripArea = (r: ReturnType<typeof compute>) => {
    const { polygon, holes = [] } = clearance(r);
    const xy = (ring: number[][]): XY[] => ring.map(([x, y]) => [x, y]);
    return ringsArea([xy(polygon)]) - holes.reduce((s, h) => s + ringsArea([xy(h)]), 0);
  };
  it('shades the 6 m strip between the plot edge and the clearance line', () => {
    // 40 x 50 = 2000 m2 minus the inner 28 x 38 = 1064 m2.
    const plane = clearance(r);
    near(stripArea(r), 2000 - 1064);
    expect(plane.holes).toHaveLength(1);
    expect(plane.polygon.every((p) => p[2] === 0)).toBe(true);
  });
  it('shades the strip of a concave plot, with the inner line as the hole', () => {
    // L of two 20 m arms, 2000 m2. Inner L: 48 x 8 + 8 x 40 = 704 m2.
    const plotXY: XY[] = [
      [0, 0],
      [60, 0],
      [60, 20],
      [20, 20],
      [20, 60],
      [0, 60],
    ];
    const l = compute(
      input({
        plotXY,
        zone: { ...ZONE, far: 20 },
        frontages: [front(0, 30)],
        buildingType: 'office',
      }),
    );
    expect(l.envelopeMode).toBe('high-rise');
    near(stripArea(l), 2000 - 704);
  });
  it('shows no clearance plane for a low-rise envelope', () => {
    const lowRise = compute(input({ plotXY: rectXY(12, 50), frontages: [front(0, 12)] }));
    expect(lowRise.envelopeMode).toBe('low-rise');
    expect(lowRise.planes.some((p) => p.kind === 'clearance')).toBe(false);
  });
  it('shows the fire road row for a high-rise and not for a low-rise, MR 33 ข้อ 3', () => {
    expect(r.rules.find((x) => x.id === 'fire-road')?.applies).toBe(true);
    const low = compute(input({ frontages: [front(0, 6)] }));
    expect(low.rules.find((x) => x.id === 'fire-road')?.applies).toBe(false);
  });
  it('fills the mass from the ground up to the FAR limit', () => {
    // Coverage cap min(1400, 1538, 2000 - 4% x 16000 = 1360) = 1360, but the floor is 1064 or less.
    expect(r.checks.find((c) => c.id === 'far')?.value).toBeCloseTo(8, 6);
    expect(r.maxFloors).toBeGreaterThanOrEqual(16); // 16000 / 1064 = 15.04
  });
  it('fails access on a 6 m soi and stays below 23 m and 10,000 m2', () => {
    // Road 6 m < 10 m: no access. Strip 6 - 3 = 3 m; ground 36 x (50 - 3 - 2) = 36 x 45.
    // Floors 3 m: z1 up to 21 (7 floors). Coverage 1400, each floor >= 1400, usable 7 x 1400 = 9800.
    const s = compute(input({ frontages: [front(0, 6)] }));
    expect(s.envelopeMode).toBe('low-rise');
    // 9,800 m² and 21 m: the building is below both thresholds, so no access check shows.
    expect(s.checks.find((c) => c.id === 'access')).toBeUndefined();
    expect(s.envelope.at(-1)?.z1).toBeCloseTo(21, 9);
    expect(s.checks.find((c) => c.id === 'far')?.value).toBeCloseTo(9800 / s.plotAreaM2, 2);
    expect(s.notes.join(' ')).toMatch(/fails the MR 33 ข้อ 2 access test/);
    expect(s.rules.find((x) => x.id === 'access')).toMatchObject({ applies: true, binding: true });
  });
  it('caps the building at 30,000 m² on a road under 18 m, MR 33 ข้อ 2', () => {
    // 60 x 80 = 4,800 m² at FAR 8 allows 38,400 m². A 12 m road holds a high-rise up to 30,000 m².
    const run = (roadM: number) =>
      compute(input({ plotXY: rectXY(60, 80), frontages: [front(0, roadM)] }), false);
    const narrow = run(12);
    expect(narrow.envelopeMode).toBe('high-rise');
    expect(narrow.maxFloorAreaM2).toBeCloseTo(38400, 0);
    const gfa = narrow.designs.map((d) => d.metrics.gfaM2);
    expect(Math.max(...gfa)).toBeLessThanOrEqual(30000);
    expect(Math.max(...gfa)).toBeGreaterThan(29000);
    const note = (r: typeof narrow) => r.designs[0].checks.find((c) => c.id === 'access')?.note;
    expect(note(narrow)).toMatch(/right-of-way of 10 m/);
    expect(narrow.rules.find((x) => x.id === 'access')?.value).toMatch(/stops at 30,000/);
    // A road of 18 m lifts the cap. The design check then asks for that road, as the design is over 30,000 m².
    const wide = run(18);
    expect(Math.max(...wide.designs.map((d) => d.metrics.gfaM2))).toBeGreaterThan(36000);
    expect(note(wide)).toMatch(/right-of-way of 18 m/);
  });
  it('gives no high-rise on a road under 10 m', () => {
    const r = compute(input({ plotXY: rectXY(60, 80), frontages: [front(0, 8)] }), false);
    expect(r.envelopeMode).toBe('low-rise');
    expect(r.checks.find((c) => c.id === 'access')).toBeUndefined();
    expect(r.rules.find((x) => x.id === 'access')).toMatchObject({ applies: true });
  });
});

describe('plot shapes', () => {
  it('measures a concave L-shaped plot', () => {
    // L = 60 x 20 + 20 x 30. Inset 2 m: arm 56 x 16 plus arm 16 x 46 minus overlap 16 x 16:
    // 896 + 736 - 256 = 1376
    const l: XY[] = [
      [0, 0],
      [60, 0],
      [60, 20],
      [20, 20],
      [20, 50],
      [0, 50],
    ];
    near(ringsArea(groundOf('A', [], l)[0].rings), 1376);
  });
});

describe('use conditions, Plan ข้อ 17', () => {
  const hotel = (railDistanceM: number | null) =>
    compute(input({ buildingType: 'hotel', frontages: [front(0, 8)], railDistanceM }));
  const condCheck = (r: ReturnType<typeof compute>) =>
    r.checks.find((c) => c.id === 'use-condition');
  it('fails a hotel on an 8 m road with no rail', () => {
    expect(condCheck(hotel(null))).toMatchObject({ pass: false, value: 8, limit: 12 });
  });
  it('passes a hotel on an 8 m road within 500 m of a platform', () => {
    expect(condCheck(hotel(300))).toMatchObject({ pass: true, value: 300, limit: 500 });
  });
  it('fails a hotel on an 8 m road 800 m from a platform', () => {
    expect(condCheck(hotel(800))?.pass).toBe(false);
  });
  it('passes a hotel on a 12 m road', () => {
    const r = compute(input({ buildingType: 'hotel', frontages: [front(0, 12)] }));
    expect(condCheck(r)?.pass).toBe(true);
  });
  it('has no condition for a condo', () => {
    expect(condCheck(compute(input({ frontages: [front(0, 8)] })))).toBeUndefined();
    expect(compute(input()).rules.find((x) => x.id === 'use')?.applies).toBe(false);
  });
});

describe('rule rows and planes', () => {
  it('gives a setback and a height plane per frontage', () => {
    const r = compute(input({ zone: mid, frontages: [front(0, 8)] }));
    // Setback plane sits 2 m in from the south edge (y = -25 + 2 = -23)
    const s = r.planes.find((p) => p.id === 'setback-0')!;
    expect(s.polygon.map((p) => p[2])).toEqual([0, 0, 21, 21]);
    expect(s.polygon[0][1]).toBeCloseTo(-23, 1);
    // Height plane starts at 2 x 8 = 16 m at the plot edge and reaches 21 m at 21/2 - 8 = 2.5 m in
    const h = r.planes.find((p) => p.id === 'height-0')!;
    expect(h.polygon[0][2]).toBe(16);
    expect(h.polygon[3][1]).toBeCloseTo(-25 + 2.5, 1);
    expect(r.rules.find((x) => x.id === 'setback-0')?.quoteTh).toContain('กึ่งกลางถนน');
  });
  it('marks FAR as binding when the envelope holds the full FAR area', () => {
    const r = compute(input({ zone: low }));
    expect(r.rules.find((x) => x.binding)?.id).toBe('far');
  });
});

describe('height variants', () => {
  it('builds a low-rise envelope on a 12 x 50 plot with a 12 m road on the short edge', () => {
    // A (up to 9 m, 2 m sides): 3 floors of 8 x 47 = 376. B (under 23 m, 3 m sides): 7 floors of 6 x 45 = 270.
    // B holds 7 x 270 = 1890 against 1128, so B wins. A tower with 6 m clearance has no floor (12 - 12 = 0).
    const r = compute(input({ plotXY: rectXY(12, 50), frontages: [front(0, 12)] }));
    expect(r.envelopeMode).toBe('low-rise');
    expect(r.envelope.at(-1)?.z1).toBe(21);
    expect(r.notes.join(' ')).toMatch(/under 23 m/);
  });
  it('picks the tower on a large plot with a 30 m road', () => {
    // 60 x 80 = 4800 m2, FAR 8 = 38,400 m2. Building under 23 m holds under 10,000 m2.
    const r = compute(input({ plotXY: rectXY(60, 80), frontages: [front(0, 30)] }));
    expect(r.envelopeMode).toBe('high-rise');
    expect(r.planes.find((p) => p.kind === 'clearance')).toBeDefined();
    expect(r.notes.join(' ')).toMatch(/high-rise with 6 m clearance/);
  });
  it('says why the building under 23 m wins when the tower is allowed', () => {
    // 40 x 50 on a 12 m road: the tower has 28 x 38 = 1064 m2 floors and holds 16,000 m2, so it wins.
    // On a 50 x 60 plot with FAR 3: 9,000 m2 fits under 23 m, so the lower variant wins.
    const r = compute(
      input({ plotXY: rectXY(50, 60), zone: { ...ZONE, far: 3 }, frontages: [front(0, 12)] }),
    );
    expect(r.envelopeMode).toBe('low-rise');
    expect(r.notes.join(' ')).not.toMatch(/high-rise with 6 m clearance/);
  });
  it('returns none when no variant has a floor of 20 m2', () => {
    expect(compute(input({ plotXY: rectXY(4, 50) })).envelopeMode).toBe('none');
  });
});

// Edges for a plot ring. `roads[i]` is the [roadId, width] of edge i, or null.
const edgesOf = (ring: XY[], roads: ([string, number] | null)[]): Edge[] =>
  ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const r = roads[i];
    return {
      a,
      b,
      len: Math.hypot(b[0] - a[0], b[1] - a[1]),
      frontage: r ? { edge: i, widthM: r[1], widthSrc: 'user', name: null, roadId: r[0] } : null,
    };
  });
const N: [string, number] = ['n', 8];
const W: [string, number] = ['w', 12];

describe('corner and parallel roads, MR 55 ข้อ 45-46', () => {
  const corner = (xs: number[], shophouse = false) =>
    // South edge split at xs on the narrow road, east edge on the wide road.
    widerRoadGoverns(
      edgesOf(
        [...xs.map((x): XY => [x, 0]), [xs.at(-1)!, 40], [0, 40]],
        [...xs.slice(1).map(() => N), W, null, null],
      ),
      shophouse,
    );
  it('drops the narrow plane when the front on the narrow road is 60 m or less', () => {
    expect([...corner([0, 55]).entries()]).toEqual([[0, 'corner']]);
  });
  it('adds edges on the same road before the 60 m test', () => {
    // 40 m + 30 m = 70 m: the plane stays, although each edge is under 60 m.
    expect(corner([0, 40, 70]).size).toBe(0);
  });
  it('drops the plane on every edge of a split front of 60 m or less', () => {
    // 25 m + 25 m: only the second edge touches the wide road, both lose the plane.
    expect([...corner([0, 25, 50]).keys()].sort()).toEqual([0, 1]);
  });
  it('uses 15 m for a shophouse (ข้อ 46 para 2)', () => {
    expect(corner([0, 20], false).size).toBe(1);
    expect(corner([0, 20], true).size).toBe(0);
    expect(corner([0, 12], true).size).toBe(1);
  });
  it('adds the wide edges of parallel roads before the 60 m test', () => {
    // South 8 m road, north 12 m road 40 m away, facing each other.
    const parallel = (xs: number[]) =>
      widerRoadGoverns(
        edgesOf(
          [
            [0, 0],
            [xs.at(-1)!, 0],
            ...xs
              .map((x): XY => [x, 40])
              .reverse()
              .slice(0, -1),
            [0, 40],
          ],
          [N, null, ...xs.slice(1).map(() => W), null],
        ),
        false,
      );
    expect(parallel([0, 55]).get(0)).toBe('parallel');
    expect(parallel([0, 35, 70]).size).toBe(0); // 35 + 35 = 70 m on the wider road
  });
});

describe('access frontage, MR 33 ข้อ 2', () => {
  const access = (xy: XY[], fronts: ReturnType<typeof front>[]) =>
    accessOf(edgesWith(xy, fronts), 0);
  it('adds collinear edges on one road', () => {
    // 16 x 4 plot, south edge split into 8 m + 8 m on one road of 12 m.
    const xy: XY[] = [
      [0, 0],
      [8, 0],
      [16, 0],
      [16, 4],
      [0, 4],
    ];
    expect(access(xy, [front(0, 12, 'r'), front(1, 12, 'r')]).frontM).toBeCloseTo(16, 3);
  });
  it('does not add edges around a corner, even on one road id', () => {
    const r = access(rectXY(8, 8), [front(0, 12, 'r'), front(1, 12, 'r')]);
    expect(r.frontM).toBeCloseTo(8, 3);
  });
  it('shows no access check for a low building on a plot with no frontage', () => {
    const r = compute(input({ plotXY: rectXY(10, 25) }));
    expect(r.checks.find((c) => c.id === 'access')).toBeUndefined();
  });
  it('shows a passing access check for a high-rise', () => {
    const r = compute(input({ plotXY: rectXY(60, 80), frontages: [front(0, 12)] }), false);
    expect(r.envelopeMode).toBe('high-rise');
    expect(r.checks.find((c) => c.id === 'access')).toMatchObject({ pass: true });
  });
});

describe('use conditions, frontage length (Plan ข้อ 36)', () => {
  // A flag plot: a front of `w` m on the road, then a body of 34 m x 50 m. At FAR 5 the building
  // holds 5,000 to 10,000 m², so commerce over 5,000 m² needs a 12 m road.
  const flag = (w: number): XY[] => [
    [0, 0],
    [w, 0],
    [w, 10],
    [34, 10],
    [34, 60],
    [0, 60],
  ];
  const shop = (
    xy: XY[],
    fronts: ReturnType<typeof front>[],
    railDistanceM: number | null = null,
  ) =>
    compute(
      input({
        plotXY: xy,
        zone: { ...ZONE, far: 5 },
        buildingType: 'retail',
        frontages: fronts,
        railDistanceM,
      }),
    ).checks.find((c) => c.id === 'use-condition')!;
  it('fails 3 m of frontage on a 12 m road', () => {
    const c = shop(flag(3), [front(0, 12)]);
    expect(c).toMatchObject({ pass: false, limit: 12 });
    expect(c.value).toBeCloseTo(3, 3);
    expect(c.note).toMatch(/not checked/);
  });
  it('passes 12 m of frontage on a 12 m road, also in two edges', () => {
    expect(shop(flag(12.5), [front(0, 12)]).pass).toBe(true);
    const split: XY[] = [
      [0, 0],
      [6.1, 0],
      [12.2, 0],
      [12.2, 10],
      [34, 10],
      [34, 60],
      [0, 60],
    ];
    expect(shop(split, [front(0, 12, 'r'), front(1, 12, 'r')]).pass).toBe(true);
  });
  it('lets a platform within 500 m pass, 500 m included', () => {
    expect(shop(flag(3), [front(0, 12)], 500)).toMatchObject({ pass: true, value: 500 });
    expect(shop(flag(3), [front(0, 12)], 500.5).pass).toBe(false);
  });
});
