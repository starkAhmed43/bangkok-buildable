import type { Feature, FeatureCollection, LineString } from 'geojson';
import type { LngLat, RoadLine, WidthSrc } from '../types';

type Box = [number, number, number, number]; // west, south, east, north
type RoadProps = { id: number; n: string; ne?: string; w?: number; ws?: number };
interface Cell {
  b: FeatureCollection;
  r: FeatureCollection<LineString, RoadProps>;
}

const BASE = import.meta.env.BASE_URL;
const WIDTH_SRC: WidthSrc[] = ['osm', 'lanes', 'class'];
const DEFAULT_WIDTH_M = 6;

let index: Promise<{ k: string; bbox: Box }[]> | undefined;
const cells = new Map<string, Promise<Cell>>();
const seen = new Set<string>();
const buildings: Feature[] = [];
const listeners = new Set<() => void>();

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}data/${path}`);
  if (!res.ok) throw new Error('Could not load the map data.');
  return res.json();
}

function loadIndex() {
  index ??= fetchJson<{ k: string; bbox: Box }[]>('cells/index.json').catch((e) => {
    index = undefined; // a failed load can be retried
    throw e;
  });
  return index;
}

/** Add buildings once. A feature that crosses cells appears in each one. */
function addBuildings(cell: Cell) {
  let added = false;
  for (const f of cell.b.features) {
    const ring = (f.geometry as unknown as { coordinates: number[][][][] }).coordinates[0][0];
    const [x, y] = ring[0];
    const key = `${x.toFixed(5)},${y.toFixed(5)},${ring.length},${f.properties?.h}`;
    if (seen.has(key)) continue;
    seen.add(key);
    buildings.push(f);
    added = true;
  }
  if (added) for (const fn of listeners) fn();
  return cell;
}

function loadCell(key: string): Promise<Cell> {
  let load = cells.get(key);
  if (!load) {
    load = fetchJson<Cell>(`cells/${key}.json`).then(addBuildings);
    cells.set(key, load);
    load.catch(() => cells.delete(key));
  }
  return load;
}

/** Load the cells that touch `box`, the ones nearest its centre first, at most `max`. */
async function loadCells(box: Box, max = 9): Promise<Cell[]> {
  const cx = (box[0] + box[2]) / 2;
  const cy = (box[1] + box[3]) / 2;
  const near = (await loadIndex())
    .filter(({ bbox: b }) => b[0] <= box[2] && b[2] >= box[0] && b[1] <= box[3] && b[3] >= box[1])
    .map((c) => ({
      ...c,
      d: Math.hypot((c.bbox[0] + c.bbox[2]) / 2 - cx, (c.bbox[1] + c.bbox[3]) / 2 - cy),
    }))
    .sort((a, b) => a.d - b.d)
    .slice(0, max);
  return Promise.all(near.map((c) => loadCell(c.k)));
}

/** Load the cells in the map view. Used to show context buildings before a plot exists. */
export const loadView = (box: Box) => loadCells(box, 4).then(() => undefined);

export const getBuildings = (): FeatureCollection => ({
  type: 'FeatureCollection',
  features: buildings,
});

export function onBuildings(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Liang-Barsky test: does the segment p-q touch the box? */
function segmentHitsBox([x0, y0]: LngLat, [x1, y1]: LngLat, box: Box): boolean {
  let t0 = 0;
  let t1 = 1;
  const [dx, dy] = [x1 - x0, y1 - y0];
  const sides = [
    [-dx, x0 - box[0]],
    [dx, box[2] - x0],
    [-dy, y0 - box[1]],
    [dy, box[3] - y0],
  ];
  for (const [p, q] of sides) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

/** Load the cells within 200 m of the plot and return their roads. */
export async function loadRoads(plot: LngLat[]): Promise<RoadLine[]> {
  const xs = plot.map((p) => p[0]);
  const ys = plot.map((p) => p[1]);
  const dLat = 200 / 110574;
  const dLng = 200 / (111320 * Math.cos((ys[0] * Math.PI) / 180));
  const box: Box = [
    Math.min(...xs) - dLng,
    Math.min(...ys) - dLat,
    Math.max(...xs) + dLng,
    Math.max(...ys) + dLat,
  ];
  const roads = new Map<number, RoadLine>();
  for (const cell of await loadCells(box)) {
    for (const { properties: p, geometry } of cell.r.features) {
      if (roads.has(p.id)) continue;
      const coords = geometry.coordinates as LngLat[];
      if (!coords.some((c, i) => segmentHitsBox(coords[Math.max(i - 1, 0)], c, box))) continue;
      roads.set(p.id, {
        id: String(p.id),
        name: p.ne ?? p.n ?? null,
        widthM: p.w ?? DEFAULT_WIDTH_M,
        widthSrc: p.w == null ? 'class' : (WIDTH_SRC[p.ws ?? 2] ?? 'class'),
        coords,
      });
    }
  }
  return [...roads.values()];
}
