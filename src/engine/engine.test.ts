import { describe, expect, it, vi } from 'vitest';
import type { EngineInput, LngLat, XY } from '../types';
import { compute, openSpaceLargestFloorCheck } from './compute';
import { area, normalizeRing, signedArea, toLngLat, toLocal } from './geo';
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
  compute({ requestId: 1, plot: rect(40, 50), zone: z, buildingType });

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
  it('condo on 2000 m2 at FAR 8', () => {
    const r = run('condo');
    // floor 8*2000=16000; open max(4%*16000=640, 30%*2000=600)=640; footprint 1360; floors ceil(11.76)=12; height 12*3.0=36
    expect(r.plotAreaM2).toBeCloseTo(2000, -1);
    expect(r.plotRai).toEqual({ rai: 1, ngan: 1, wah: 0 });
    expect(r.maxFloorAreaM2).toBeCloseTo(8 * r.plotAreaM2, 6);
    expect(r.minOpenSpaceM2).toBeCloseTo(0.04 * r.maxFloorAreaM2, 6);
    expect(r.maxFloors).toBe(12);
    expect(r.maxHeightM).toBeCloseTo(36, 9);
    expect(r.envelope).toHaveLength(12);
    expect(r.envelope[11].z1).toBeCloseTo(36, 9);
    expect(r.checks.every((c) => c.pass)).toBe(true);
    expect(r.notes.some((n) => n.includes('high-rise'))).toBe(true);
  });
  it('office on the same plot', () => {
    const r = run('office');
    // open max(640, 10%*2000=200)=640; floors 12 at 3.5 m = 42
    expect(r.minOpenSpaceM2).toBeCloseTo(0.04 * r.maxFloorAreaM2, 6);
    expect(r.maxFloors).toBe(12);
    expect(r.maxHeightM).toBeCloseTo(42, 9);
  });
  it('retail has a 3.5 m ground floor then 3.0 m', () => {
    // 3.5 + 11*3.0 = 36.5
    expect(run('retail').maxHeightM).toBeCloseTo(36.5, 9);
  });
  it('caps FAR at 10', () => {
    // far 12 -> 10 * 2000 = 20000
    const r = run('condo', { ...zone, far: 12 });
    expect(r.maxFloorAreaM2).toBeCloseTo(10 * r.plotAreaM2, 6);
  });
  it('flags zones other than ย.10', () => {
    expect(run('condo', { ...zone, zone: 'ย.5' }).notes).toContain(
      'Only ย.10 is verified. Other zones are a preview.',
    );
    expect(run('condo').notes).not.toContain('Only ย.10 is verified. Other zones are a preview.');
  });
  it('footprint area equals plot minus open space', () => {
    // 2000 - 640 = 1360
    const r = run('condo');
    expect(area(r.envelope[0].rings[0])).toBeCloseTo(r.plotAreaM2 - r.minOpenSpaceM2, 6);
  });
});

describe('compute edge cases', () => {
  it('returns no building rights for a zone with FAR 0', () => {
    const r = run('condo', { ...zone, zone: 'ขาว', far: 0, osrPct: 0 });
    expect(r.maxFloorAreaM2).toBe(0);
    expect(r.maxFloors).toBe(0);
    expect(r.envelope).toEqual([]);
    expect(r.checks).toHaveLength(1);
    expect(r.checks[0]).toMatchObject({
      label: 'Building rights',
      pass: false,
      note: 'This zone allows no private building under the plan.',
    });
    expect(JSON.stringify(r)).not.toMatch(/NaN|null/);
  });
  it('measures an L-shaped plot', () => {
    // 60 x 20 + 20 x 30 = 1800
    const l: XY[] = [
      [0, 0],
      [60, 0],
      [60, 20],
      [20, 20],
      [20, 50],
      [0, 50],
    ];
    const r = compute({
      requestId: 1,
      plot: l.map((p) => toLngLat(O, p)),
      zone,
      buildingType: 'condo',
    });
    expect(Math.abs(r.plotAreaM2 - 1800) / 1800).toBeLessThan(0.005);
    expect(area(r.envelope[0].rings[0])).toBeCloseTo(r.plotAreaM2 - r.minOpenSpaceM2, 6);
    expect(r.checks.every((c) => c.pass)).toBe(true);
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
  it('notes an extra-large building', () => {
    // 8 * 2000 = 16000 >= 10000; 8 * 400 = 3200
    expect(run('condo').notes.some((n) => n.includes('extra-large'))).toBe(true);
    const small = compute({
      requestId: 1,
      plot: rect(20, 20),
      zone,
      buildingType: 'condo',
    });
    expect(small.notes.some((n) => n.includes('extra-large'))).toBe(false);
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
}

describe('engine client', () => {
  it('drops stale requests, rejects on error replies and on worker errors', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { runEngine } = await import('./client');
    const input = { plot: rect(20, 20), zone, buildingType: 'condo' as const };
    const first = runEngine(input);
    const second = runEngine(input);
    await expect(first).resolves.toBeNull();
    const w = FakeWorker.last;
    w.onmessage?.({ data: { requestId: w.posted[1].requestId, error: 'bad plot' } });
    await expect(second).rejects.toThrow('bad plot');

    const third = runEngine(input);
    w.onerror?.({ message: 'worker crashed' });
    await expect(third).rejects.toThrow('worker crashed');
    vi.unstubAllGlobals();
  });
});
