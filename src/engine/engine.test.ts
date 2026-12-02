import { describe, expect, it, vi } from 'vitest';
import type { EngineInput, LngLat, XY } from '../types';
import { ringsArea } from './clip';
import { compute, openSpaceLargestFloorCheck } from './compute';
import { area, normalizeRing, signedArea, toLngLat, toLocal } from './geo';
import { front, input, rectXY } from './test-utils';
import { toRai } from './units';

const O: LngLat = [100.56, 13.735];
const rect = (w: number, h: number): LngLat[] =>
  (
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ] as XY[]
  ).map((p) => toLngLat(O, p));
const zone = { zone: 'ย.10', far: 8, osrPct: 4, areaId: null, source: 'bma' as const };
const run = (buildingType: EngineInput['buildingType'], z = zone) =>
  compute(input({ buildingType, zone: z }));

describe('geo', () => {
  it('measures a 40 m x 50 m rectangle as 2000 m2', () => {
    // 40 * 50 = 2000
    expect(area(toLocal(O, rect(40, 50)))).toBeCloseTo(2000, -1);
    expect(Math.abs(area(toLocal(O, rect(40, 50))) - 2000) / 2000).toBeLessThan(0.005);
  });
  it('round-trips local and lng/lat', () => {
    // (12, -7) m out and back
    const [x, y] = toLocal(O, [toLngLat(O, [12, -7])])[0];
    expect([x, y].map((v) => Math.round(v * 1000) / 1000)).toEqual([12, -7]);
  });
  it('makes a clockwise ring counter-clockwise and drops the closing point', () => {
    // CW unit square has area -1; after the fix it is +1 with 4 points
    const cw: XY[] = [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ];
    expect(signedArea(cw.slice(0, 4))).toBe(-1);
    const r = normalizeRing(cw);
    expect(r).toHaveLength(4);
    expect(signedArea(r)).toBe(1);
  });
  it('rejects a ring with zero area', () => {
    expect(() =>
      normalizeRing([
        [0, 0],
        [1, 0],
        [0, 1e-7],
      ]),
    ).toThrow(/no area/);
  });
  it('rejects a collinear spike', () => {
    // (2,0) -> (1,0) doubles back over (0,0) -> (2,0)
    expect(() =>
      normalizeRing([
        [0, 0],
        [2, 0],
        [1, 0],
        [1, 1],
      ]),
    ).toThrow(/doubles back/);
  });
  it('rejects a bow-tie', () => {
    // edges (0,0)-(1,1) and (1,0)-(0,1) cross
    expect(() =>
      normalizeRing([
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 1],
      ]),
    ).toThrow(/crosses itself/);
  });
});

describe('units', () => {
  it('converts 2000 m2 to 1 rai 1 ngan 0 wah', () => {
    // 2000 / 4 = 500 wah = 400 + 100
    expect(toRai(2000)).toEqual({ rai: 1, ngan: 1, wah: 0 });
  });
  it('rounds wah to 1 decimal and carries', () => {
    // 1.3 m2 = 0.325 wah -> 0.3; 399.98 wah rounds up to 400.0 = 1 rai
    expect(toRai(1.3).wah).toBe(0.3);
    expect(toRai(1599.9)).toEqual({ rai: 1, ngan: 0, wah: 0 });
  });
});

describe('compute', () => {
  it('condo on 2000 m2 at FAR 8, no road set', () => {
    const r = run('condo');
    // No road: access fails, so low-rise below 23 m: 7 floors of 3.0 m = 21 m.
    // Coverage cap = min(30% open 1400, 2000/1.3 = 1538, 2000 - 4% of 9999.99 = 1600) = 1400
    // Envelope floor: 34 x 44 = 1496 on every floor (3 m side distance for a building of 9-23 m). It exceeds 1400.
    // Usable = 7 x 1400 = 9800 (below 10,000)
    expect(r.plotAreaM2).toBeCloseTo(2000, -1);
    expect(r.plotRai).toEqual({ rai: 1, ngan: 1, wah: 0 });
    expect(r.maxFloorAreaM2).toBeCloseTo(8 * r.plotAreaM2, 6);
    expect(r.envelopeMode).toBe('low-rise');
    expect(r.maxFloors).toBe(7);
    expect(r.maxHeightM).toBeCloseTo(21, 9);
    expect(r.envelope).toHaveLength(7);
    expect(r.minOpenSpaceM2).toBeCloseTo(600, 0); // max(4% x 9800 = 392, 30% of plot = 600, 30% x 1400 = 420)
    expect(r.checks.find((c) => c.id === 'far')?.value).toBeCloseTo(9800 / r.plotAreaM2, 2);
    expect(r.checks.filter((c) => !c.pass).map((c) => c.id)).toEqual(['access']);
  });
  it('office on the same plot', () => {
    const r = run('office');
    // Heights 3.5 m: 6 floors reach 21 m. Coverage = min(90% = 1800, 1600) = 1600.
    // The whole building is 9-23 m, so every floor keeps 3 m: 34 x 44 = 1496. Usable = 6 x 1496 = 8976
    expect(r.maxFloors).toBe(6);
    expect(r.maxHeightM).toBeCloseTo(21, 9);
    expect(r.checks.find((c) => c.id === 'far')?.value).toBeCloseTo(8976 / r.plotAreaM2, 2);
    expect(r.minOpenSpaceM2).toBeCloseTo(0.04 * 8976, 0); // 359
  });
  it('retail has a 3.5 m ground floor then 3.0 m', () => {
    // 3.5 + 6 x 3.0 = 21.5; the next floor would end at 24.5
    expect(run('retail').maxHeightM).toBeCloseTo(21.5, 9);
  });
  it('caps FAR at 10', () => {
    // far 12 -> 10 * 2000 = 20000
    const r = run('condo', { ...zone, far: 12 });
    expect(r.maxFloorAreaM2).toBeCloseTo(10 * r.plotAreaM2, 6);
    expect(r.rules.find((x) => x.id === 'far-cap')?.applies).toBe(true);
  });
  it('flags zones other than ย.10', () => {
    expect(run('condo', { ...zone, zone: 'ย.5' }).notes).toContain(
      'Only ย.10 is verified. Other zones are a preview.',
    );
    expect(run('condo').notes).not.toContain('Only ย.10 is verified. Other zones are a preview.');
  });
  it('shrinks the ground floor by 3 m on every side without roads', () => {
    // 34 x 44 = 1496
    expect(ringsArea(run('condo').envelope[0].rings)).toBeCloseTo(1496, -1);
  });
});

describe('compute edge cases', () => {
  it('returns no building rights for a zone with FAR 0', () => {
    const r = run('condo', { ...zone, zone: 'ขาว', far: 0, osrPct: 0 });
    expect(r.maxFloorAreaM2).toBe(0);
    expect(r.maxFloors).toBe(0);
    expect(r.envelope).toEqual([]);
    expect(r.envelopeMode).toBe('none');
    expect(r.checks).toHaveLength(1);
    expect(r.checks[0]).toMatchObject({
      label: 'Building rights',
      pass: false,
      note: 'This zone allows no private building under the plan.',
    });
    // `binding` is null by contract when there is no design.
    expect(r.binding).toBeNull();
    expect(JSON.stringify({ ...r, binding: undefined })).not.toMatch(/NaN|null/);
  });
  it('returns mode none when the setbacks leave no floor', () => {
    // 10 x 10 plot, 2 m road: strip 6 - 2/2 = 5 m. Floor = (10 - 2 - 2) x (10 - 5 - 2) = 6 x 3 = 18 < 20
    const r = compute(
      input({
        plotXY: rectXY(10, 10),
        buildingType: 'office',
        frontages: [front(0, 2)],
        zone: { ...zone, far: 1 },
      }),
    );
    expect(r.envelopeMode).toBe('none');
    expect(r.planes).toEqual([]);
    expect(r.checks[0]).toMatchObject({ id: 'buildable-area', pass: false });
  });
  it('checks open space against the largest floor for homes only', () => {
    expect(run('condo').checks.map((c) => c.id)).toContain('open-largest-floor');
    expect(run('office').checks.map((c) => c.id)).not.toContain('open-largest-floor');
  });
  it('fails MR 55 ข้อ 33 when open space is under 30% of the largest floor', () => {
    // 200 m2 open on a 1000 m2 floor = 20% < 30%
    const c = openSpaceLargestFloorCheck(200, 1000);
    expect(c.value).toBeCloseTo(20, 9);
    expect(c.pass).toBe(false);
    expect(openSpaceLargestFloorCheck(300, 1000).pass).toBe(true);
  });
  it('uses the capped FAR as the FAR check limit', () => {
    const c = run('condo', { ...zone, far: 12 }).checks.find((k) => k.id === 'far')!;
    expect(c.limit).toBe(10);
  });
});

class FakeWorker {
  static last: FakeWorker;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  posted: { requestId: number }[] = [];
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(m: { requestId: number }) {
    this.posted.push(m);
  }
  terminate() {}
}

describe('engine client', () => {
  it('drops stale requests, rejects on error replies and on worker errors', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { runEngine } = await import('./client');
    const req = {
      plot: rect(20, 20),
      zone,
      buildingType: 'condo' as const,
      frontages: [],
      railDistanceM: null,
      bonuses: [],
      designParams: {},
    };
    const first = runEngine(req);
    const second = runEngine(req);
    await expect(first).resolves.toBeNull();
    const w = FakeWorker.last;
    w.onmessage?.({ data: { requestId: w.posted[0].requestId, error: 'bad plot' } });
    await expect(second).rejects.toThrow('bad plot');

    const third = runEngine(req);
    w.onerror?.({ message: 'worker crashed' });
    await expect(third).rejects.toThrow('worker crashed');
    vi.unstubAllGlobals();
  });
});
