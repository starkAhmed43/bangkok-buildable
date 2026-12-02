import type { EngineInput, LngLat, RoadFrontage, RoadLine, XY } from '../types';
import { toLngLat } from './geo';

export const O: LngLat = [100.56, 13.735];
export const toLL = (ring: XY[]): LngLat[] => ring.map((p) => toLngLat(O, p));

/** w x h rectangle centred on the origin, counter-clockwise from the south-west corner. */
export const rectXY = (w: number, h: number): XY[] => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, h / 2],
  [-w / 2, h / 2],
];

export const ZONE = { zone: 'ย.10', far: 8, osrPct: 4, areaId: null, source: 'bma' as const };

export const front = (edge: number, widthM: number, roadId = `r${edge}`): RoadFrontage => ({
  edge,
  widthM,
  widthSrc: 'user',
  name: null,
  roadId,
});

export const road = (id: string, widthM: number, from: XY, to: XY): RoadLine => ({
  id,
  name: null,
  widthM,
  widthSrc: 'user',
  coords: toLL([from, to]),
});

export const input = (over: Partial<EngineInput> & { plotXY?: XY[] } = {}): EngineInput => {
  const { plotXY, ...rest } = over;
  return {
    requestId: 1,
    plot: toLL(plotXY ?? rectXY(40, 50)),
    zone: ZONE,
    buildingType: 'condo',
    frontages: [],
    railDistanceM: null,
    bonuses: [],
    designParams: {},
    ...rest,
  };
};
