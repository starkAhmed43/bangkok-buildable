import * as turf from '@turf/turf';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { LngLat, ZoneInfo } from '../types';
import { MAP_DATA_FAILED } from './cells';

type ZoneProps = { zone: string; far: number; osrPct: number; areaId?: number };
type ZoneFeature = Feature<Polygon | MultiPolygon, ZoneProps>;
type Indexed = { feature: ZoneFeature; bbox: [number, number, number, number] };

const CROSS_WARNING = 'The plot crosses zones. Rules use the zone at a point inside the plot.';
const BASE = import.meta.env.BASE_URL;
const loads = new Map<string, Promise<Indexed[]>>();

function fetchIndexed(name: string): Promise<Indexed[]> {
  const load = (async () => {
    let data: FeatureCollection<Polygon | MultiPolygon, ZoneProps>;
    try {
      const res = await fetch(`${BASE}data/${name}`);
      if (!res.ok) throw new Error();
      data = await res.json();
    } catch {
      throw new Error(MAP_DATA_FAILED);
    }
    return data.features.map((feature) => ({
      feature,
      bbox: turf.bbox(feature) as Indexed['bbox'],
    }));
  })();
  loads.set(name, load);
  load.catch(() => loads.delete(name)); // a failed load can be retried
  return load;
}

const loadOnce = (name: string) => loads.get(name) ?? fetchIndexed(name);

/** Fetch the ย.10 areas. The map and the first lookup need only these. */
export const loadAreas = () => loadOnce('y10-areas.geojson');

function find(list: Indexed[], [x, y]: LngLat): ZoneFeature | undefined {
  const pt = turf.point([x, y]);
  return list.find(
    ({ feature, bbox }) =>
      x >= bbox[0] &&
      x <= bbox[2] &&
      y >= bbox[1] &&
      y <= bbox[3] &&
      turf.booleanPointInPolygon(pt, feature),
  )?.feature;
}

const info = ({ properties: { zone, far, osrPct, areaId } }: ZoneFeature): ZoneInfo => ({
  zone,
  far,
  osrPct,
  areaId: areaId ?? null,
  source: 'bma',
});

/**
 * Find the zone at a point inside the plot. The small ย.10 file answers first.
 * The full zoning file loads only when the point is outside every ย.10 area.
 */
export async function lookupZone(
  plot: LngLat[],
): Promise<{ zone: ZoneInfo | null; warning?: string }> {
  const closed = plot[0][0] === plot.at(-1)![0] && plot[0][1] === plot.at(-1)![1];
  const point = turf.pointOnFeature(turf.polygon([closed ? plot : [...plot, plot[0]]])).geometry
    .coordinates as LngLat;
  const area = find(await loadAreas(), point);
  if (area) {
    const outside = plot.some((p) => !turf.booleanPointInPolygon(turf.point(p), area));
    return { zone: info(area), warning: outside ? CROSS_WARNING : undefined };
  }
  const zones = await loadOnce('zoning.geojson');
  const hit = find(zones, point);
  if (!hit) return { zone: null };
  const crosses = plot.some((p) => find(zones, p)?.properties.zone !== hit.properties.zone);
  return { zone: info(hit), warning: crosses ? CROSS_WARNING : undefined };
}
