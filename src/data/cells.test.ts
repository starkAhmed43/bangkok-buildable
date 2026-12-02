import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LngLat } from '../types';

const PLOT: LngLat[] = [
  [100.5549, 13.7349],
  [100.5551, 13.7349],
  [100.5551, 13.7351],
  [100.5549, 13.7351],
];
const BOX = [100.54, 13.72, 100.57, 13.75];

const building = (x: number, y: number, vertices: number, h: number) => ({
  type: 'Feature',
  properties: { h },
  geometry: {
    type: 'MultiPolygon',
    coordinates: [[Array.from({ length: vertices }, (_, i) => [x + i * 1e-5, y])]],
  },
});
const road = (id: number, coords: number[][]) => ({
  type: 'Feature',
  properties: { id, n: `Road ${id}`, w: 12 },
  geometry: { type: 'LineString', coordinates: coords },
});

let calls: string[];
let failing: Set<string>;

beforeEach(() => {
  calls = [];
  failing = new Set();
  const files: Record<string, unknown> = {
    'cells/index.json': [
      { k: 'a', bbox: BOX },
      { k: 'b', bbox: BOX },
    ],
    'cells/a.json': {
      b: {
        type: 'FeatureCollection',
        features: [building(100.55, 13.73, 5, 9), building(100.551, 13.73, 5, 12)],
      },
      r: {
        type: 'FeatureCollection',
        features: [
          // Passes through the search box with no vertex inside it.
          road(1, [
            [100.5, 13.735],
            [100.6, 13.735],
          ]),
          road(2, [
            [100.5, 13.7],
            [100.6, 13.7],
          ]),
        ],
      },
    },
    'cells/b.json': {
      b: {
        type: 'FeatureCollection',
        features: [
          building(100.55, 13.73, 5, 9), // repeat of a building in cell a
          building(100.55, 13.73, 6, 9), // same corner, other outline
          building(100.55, 13.73, 5, 15), // same corner, other height
        ],
      },
      r: { type: 'FeatureCollection', features: [] },
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = url.replace('/data/', '');
      calls.push(path);
      if (failing.delete(path)) return { ok: false };
      return { ok: true, json: async () => files[path] };
    }),
  );
  vi.resetModules();
});
afterEach(() => vi.unstubAllGlobals());

describe('cells', () => {
  it('keeps a building once, and keeps buildings that differ by outline or height', async () => {
    const { loadRoads, getBuildings } = await import('./cells');
    await loadRoads(PLOT);
    // a: 2 buildings. b: 1 repeat dropped, 2 new ones.
    expect(getBuildings().features).toHaveLength(4);
  });

  it('keeps a road that crosses the search box without a vertex inside it', async () => {
    const { loadRoads } = await import('./cells');
    expect((await loadRoads(PLOT)).map((r) => r.id)).toEqual(['1']);
  });

  it('retries the index and a cell after a failed load', async () => {
    const { loadRoads } = await import('./cells');
    failing.add('cells/index.json');
    await expect(loadRoads(PLOT)).rejects.toThrow('Could not load');
    failing.add('cells/a.json');
    await expect(loadRoads(PLOT)).rejects.toThrow('Could not load');
    expect(await loadRoads(PLOT)).toHaveLength(1);
    expect(calls.filter((c) => c === 'cells/index.json')).toHaveLength(2);
    expect(calls.filter((c) => c === 'cells/a.json')).toHaveLength(2);
  });
});
