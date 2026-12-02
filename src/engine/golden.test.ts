/// <reference types="node" />
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadRoads } from '../data/cells';
import { nearestPlatform } from '../data/rail';
import { SAMPLE_PLOTS, type SamplePlot } from '../data/samples';
import { lookupZone } from '../data/zones';
import type { EngineInput, RoadFrontage } from '../types';
import { ringsArea } from './clip';
import { compute } from './compute';
import { detectFrontages } from './frontage';

const DATA = join(__dirname, '../../public/data');
const GOLDEN = join(__dirname, '__golden__');
const TOLERANCE = 0.005;
const round = (v: number, digits = 1) => Number(v.toFixed(digits));

/** Serve public/data from disk, so the real loaders in src/data run unchanged. */
beforeAll(() => {
  vi.stubGlobal('fetch', async (url: string) => {
    const body = readFileSync(join(DATA, url.split('/data/')[1]), 'utf8');
    return { ok: true, json: async () => JSON.parse(body) };
  });
});

async function snapshot({ plot, buildingType }: SamplePlot, type = buildingType) {
  const { zone, warning } = await lookupZone(plot);
  const frontages: RoadFrontage[] = detectFrontages(plot, await loadRoads(plot));
  const railDistanceM = (await nearestPlatform(plot))?.distanceM ?? null;
  const input: EngineInput = {
    requestId: 1,
    plot,
    zone: zone!,
    buildingType: type,
    frontages,
    railDistanceM,
    bonuses: [],
    designParams: {},
  };
  const r = compute(input);
  const golden = {
    frontages: frontages.map(({ edge, widthM, widthSrc, name }) => ({
      edge,
      widthM,
      widthSrc,
      name,
    })),
    exact: {
      envelopeMode: r.envelopeMode,
      maxFloors: r.maxFloors,
      envelopeFloors: r.envelope.length,
      designs: r.designs.map((d) => ({
        id: d.id,
        kind: d.kind,
        floors: d.metrics.floors,
        pass: d.pass,
      })),
      checks: r.checks.map((c) => ({ id: c.id, pass: c.pass })),
      bindingRuleId: r.binding?.ruleId ?? null,
      whatIfs: r.whatIfs.map((w) => w.id),
    },
    approx: {
      railDistanceM: railDistanceM === null ? null : round(railDistanceM),
      maxHeightM: round(r.maxHeightM),
      envelopeAreasM2: r.envelope.map((s) => round(ringsArea(s.rings))),
      designGfaM2: r.designs.map((d) => round(d.metrics.gfaM2)),
      designFar: r.designs.map((d) => round(d.metrics.far, 2)),
    },
  };
  return { zone: zone?.zone, warning, golden };
}

const close = (a: number | null, e: number | null) =>
  a === null || e === null ? a === e : Math.abs(a - e) <= TOLERANCE * Math.abs(e) + 0.05;

describe('golden outputs for the sample plots', () => {
  for (const sample of SAMPLE_PLOTS) {
    it(sample.name, { timeout: 120_000 }, async () => {
      const { zone, warning, golden: actual } = await snapshot(sample);
      const file = join(GOLDEN, `${sample.id}.json`);
      if (process.env.UPDATE_GOLDEN) {
        writeFileSync(file, `${JSON.stringify(actual, null, 2)}\n`);
        return;
      }
      const golden: typeof actual = JSON.parse(readFileSync(file, 'utf8'));
      expect(zone).toBe('ย.10');
      expect(warning).toBeUndefined();
      expect(actual.frontages).toEqual(golden.frontages);
      expect(actual.exact).toEqual(golden.exact);
      for (const key of Object.keys(golden.approx) as (keyof typeof golden.approx)[]) {
        const [a, e] = [actual.approx[key], golden.approx[key]];
        if (Array.isArray(e)) {
          expect(a).toHaveLength(e.length);
          e.forEach((v, i) => {
            expect(
              close((a as number[])[i], v),
              `${key}[${i}]: ${(a as number[])[i]} vs ${v}`,
            ).toBe(true);
          });
        } else expect(close(a as number | null, e), `${key}: ${a} vs ${e}`).toBe(true);
      }
    });
  }
});

describe('sample plots', () => {
  const find = (id: string, type?: SamplePlot['buildingType']) =>
    snapshot(SAMPLE_PLOTS.find((s) => s.id === id)!, type);
  it('corner plot has two frontages, one on a main road, within 500 m of a platform', async () => {
    const s = (await find('sukhumvit-corner')).golden;
    expect(s.frontages).toHaveLength(2);
    expect(Math.max(...s.frontages.map((f) => f.widthM))).toBeGreaterThanOrEqual(16);
    expect(s.approx.railDistanceM).toBeLessThanOrEqual(500);
  });
  it('narrow soi plot has one frontage of 6 m or less', async () => {
    const s = (await find('narrow-soi')).golden;
    expect(s.frontages).toHaveLength(1);
    expect(s.frontages[0].widthM).toBeLessThanOrEqual(6);
  });
  it('odd plot has one frontage', async () => {
    expect((await find('odd-shape-north')).golden.frontages).toHaveLength(1);
  });
  it('odd plot gives a passing design as a condo', async () => {
    const { golden } = await find('odd-shape-north', 'condo');
    expect(golden.exact.designs.some((d) => d.pass)).toBe(true);
  });
});
