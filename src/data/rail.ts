import * as turf from '@turf/turf';
import type { Feature, FeatureCollection, LineString, Point, Polygon } from 'geojson';
import type { LngLat } from '../types';

type PlatformGeometry = Point | LineString | Polygon;

export interface Platform {
  name: string | null;
  geometry: PlatformGeometry;
  distanceM: number;
}

let platforms: Promise<{ name: string | null; geometry: PlatformGeometry }[]> | undefined;

function loadPlatforms() {
  platforms ??= (async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}data/platforms.geojson`);
    if (!res.ok) throw new Error('Could not load the rail data.');
    const data = (await res.json()) as FeatureCollection;
    // Only open platforms count for the 500 m test.
    return data.features
      .filter((f: Feature) => f.properties?.status === 'operating')
      .map((f) => ({
        name: (f.properties?.nameEn ?? f.properties?.name ?? null) as string | null,
        geometry: f.geometry as PlatformGeometry,
      }));
  })().catch((e) => {
    platforms = undefined; // a failed load can be retried
    throw e;
  });
  return platforms;
}

const vertices = (g: PlatformGeometry): LngLat[] =>
  g.type === 'Point'
    ? [g.coordinates as LngLat]
    : ((g.type === 'Polygon' ? g.coordinates[0] : g.coordinates) as LngLat[]);

/** Shortest distance in metres between the plot and a platform point, line or polygon. */
export function distanceToPlatformM(plot: LngLat[], g: PlatformGeometry): number {
  const polygon = turf.polygon([[...plot, plot[0]]]);
  if (turf.booleanIntersects(polygon, g)) return 0;
  const units = { units: 'meters' } as const;
  const toPlot = vertices(g).map((v) =>
    Math.abs(turf.pointToPolygonDistance(turf.point(v), polygon, units)),
  );
  // The shortest gap runs between a vertex of one shape and the other shape.
  const toPlatform = plot.map((p) =>
    g.type === 'Point'
      ? turf.distance(p, g, units)
      : turf.pointToLineDistance(p, turf.lineString(vertices(g)), units),
  );
  return Math.min(...toPlot, ...toPlatform);
}

/** The open platform nearest to the plot, or null when there is none. */
export async function nearestPlatform(plot: LngLat[]): Promise<Platform | null> {
  let best: Platform | null = null;
  for (const p of await loadPlatforms()) {
    const distanceM = distanceToPlatformM(plot, p.geometry);
    if (!best || distanceM < best.distanceM) best = { ...p, distanceM };
  }
  return best;
}
