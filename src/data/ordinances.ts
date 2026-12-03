import * as turf from '@turf/turf';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { LngLat } from '../types';

/** The 2548 ordinance on retail and wholesale buildings. It has its own line in the panel. */
const RETAIL_CODE = '7.1';

export interface Ordinance {
  /** BMA ordinance code. */
  code: string;
  /** English name, ours. */
  name: string;
  /** Thai short title from the BMA layer, without its year. */
  thai: string;
  /** Year in the title (B.E.). */
  year: number;
  /** The ordinance on retail and wholesale buildings. */
  retail: boolean;
}

type Props = { c: string; e: string; t: string; y: number };
type Item = { ordinance: Ordinance; area: Feature<Polygon | MultiPolygon> };

let items: Promise<Item[]> | undefined;

function load() {
  items ??= (async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}data/ordinances.geojson`);
    if (!res.ok) throw new Error('Could not load the ordinance data.');
    const data = (await res.json()) as FeatureCollection<Polygon | MultiPolygon, Props>;
    return data.features.map((f) => ({
      ordinance: {
        code: f.properties.c,
        name: f.properties.e,
        thai: f.properties.t,
        year: f.properties.y,
        retail: f.properties.c === RETAIL_CODE,
      },
      area: f,
    }));
  })().catch((e) => {
    items = undefined; // a failed load can be retried
    throw e;
  });
  return items;
}

/** The ordinance areas that the plot outline touches or overlaps. */
export async function ordinancesAt(plot: LngLat[]): Promise<Ordinance[]> {
  const all = await load();
  const outline = turf.polygon([[...plot, plot[0]]]);
  return all.filter(({ area }) => turf.booleanIntersects(outline, area)).map((i) => i.ordinance);
}
