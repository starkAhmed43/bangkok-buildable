/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, it, vi } from 'vitest';
import { loadRoads } from '../data/cells';
import { nearestPlatform } from '../data/rail';
import { SAMPLE_PLOTS } from '../data/samples';
import { lookupZone } from '../data/zones';
import type { EngineInput, RoadFrontage } from '../types';
import { compute } from './compute';
import { detectFrontages } from './frontage';
import { expectInside, expectSame } from './rotation.helpers';

describe('a collinear vertex on a sample plot', () => {
  beforeAll(() => {
    vi.stubGlobal('fetch', async (url: string) => {
      const body = readFileSync(
        join(__dirname, '../../public/data', url.split('/data/')[1]),
        'utf8',
      );
      return { ok: true, json: async () => JSON.parse(body) };
    });
  });
  for (const sample of SAMPLE_PLOTS)
    it(sample.name, { timeout: 120_000 }, async () => {
      const { plot } = sample;
      const { zone } = await lookupZone(plot);
      const frontages: RoadFrontage[] = detectFrontages(plot, await loadRoads(plot));
      const base: EngineInput = {
        requestId: 1,
        plot,
        zone: zone!,
        buildingType: sample.buildingType,
        frontages,
        railDistanceM: (await nearestPlatform(plot))?.distanceM ?? null,
        bonuses: [],
        designParams: {},
      };
      const ref = compute(base, false);
      for (let i = 0; i < plot.length; i++) {
        const [a, b] = [plot[i], plot[(i + 1) % plot.length]];
        const split = [
          ...plot.slice(0, i + 1),
          [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          ...plot.slice(i + 1),
        ];
        const moved = frontages.flatMap((f) =>
          f.edge < i
            ? [f]
            : f.edge === i
              ? [f, { ...f, edge: i + 1 }]
              : [{ ...f, edge: f.edge + 1 }],
        );
        const r = compute({ ...base, plot: split as typeof plot, frontages: moved }, false);
        expectSame(ref, r, `edge ${i}`);
        expectInside(r);
      }
    });
});
