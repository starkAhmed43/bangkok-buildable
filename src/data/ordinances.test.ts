import type { Feature, FeatureCollection, Polygon } from 'geojson';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LngLat } from '../types';
import { ordinancesAt } from './ordinances';

// An area from 100.00 to 100.01 E and 13.00 to 13.01 N.
const area: Feature<Polygon> = {
  type: 'Feature',
  properties: { c: '2.1', e: 'Test area', t: 'ไทย', y: 2522 },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [100, 13],
        [100.01, 13],
        [100.01, 13.01],
        [100, 13.01],
        [100, 13],
      ],
    ],
  },
};
// The same area with a hole from 100.004 to 100.006 E and 13.004 to 13.006 N.
const holed: Feature<Polygon> = {
  ...area,
  geometry: {
    type: 'Polygon',
    coordinates: [
      ...area.geometry.coordinates,
      [
        [100.004, 13.004],
        [100.004, 13.006],
        [100.006, 13.006],
        [100.006, 13.004],
        [100.004, 13.004],
      ],
    ],
  },
};
const data: FeatureCollection = { type: 'FeatureCollection', features: [area] };
const square = (x: number, y: number, d = 0.0002): LngLat[] => [
  [x, y],
  [x + d, y],
  [x + d, y + d],
  [x, y + d],
];
const answer = (body: unknown, ok = true) =>
  vi.fn().mockResolvedValue({ ok, json: async () => body });

afterEach(() => vi.unstubAllGlobals());

describe('ordinancesAt', () => {
  it('fails with a plain message, then loads on a retry', async () => {
    vi.stubGlobal('fetch', answer(null, false));
    await expect(ordinancesAt(square(100.005, 13.005))).rejects.toThrow(
      'Could not load the ordinance data.',
    );
    const ok = answer(data);
    vi.stubGlobal('fetch', ok);
    expect(await ordinancesAt(square(100.005, 13.005))).toHaveLength(1);
    await ordinancesAt(square(100.005, 13.005));
    expect(ok).toHaveBeenCalledTimes(1); // the file loads once
  });

  it('matches a plot inside, and gives the names', async () => {
    vi.stubGlobal('fetch', answer(data));
    expect(await ordinancesAt(square(100.005, 13.005))).toEqual([
      { code: '2.1', name: 'Test area', thai: 'ไทย', year: 2522, retail: false },
    ]);
  });

  it('matches a plot that crosses the edge, with no corner inside', async () => {
    vi.stubGlobal('fetch', answer(data));
    // A thin strip that cuts the area edge: both ends lie outside the area.
    const strip: LngLat[] = [
      [99.99, 13.005],
      [100.02, 13.005],
      [100.02, 13.0051],
      [99.99, 13.0051],
    ];
    expect(await ordinancesAt(strip)).toHaveLength(1);
    expect(await ordinancesAt(square(100.0099, 13.005))).toHaveLength(1); // one corner out
  });

  it('gives nothing for a plot outside', async () => {
    vi.stubGlobal('fetch', answer(data));
    expect(await ordinancesAt(square(100.02, 13.02))).toEqual([]);
    expect(await ordinancesAt(square(100.0101, 13.005))).toEqual([]); // just east of the edge
  });

  it('matches a plot that fully contains the area', async () => {
    vi.stubGlobal('fetch', answer(data));
    expect(await ordinancesAt(square(99.99, 12.99, 0.03))).toHaveLength(1);
  });

  it('gives nothing for a plot inside a hole, and matches one that reaches the ring', async () => {
    vi.stubGlobal('fetch', answer({ type: 'FeatureCollection', features: [holed] }));
    vi.resetModules(); // the file loads once for each module copy
    const { ordinancesAt: fresh } = await import('./ordinances');
    expect(await fresh(square(100.0045, 13.0045, 0.001))).toEqual([]);
    expect(await fresh(square(100.0035, 13.0045, 0.001))).toHaveLength(1); // crosses the hole edge
  });
});
