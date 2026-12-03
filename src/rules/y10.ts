import type { BuildingType, WaterEdge } from '../types';

export interface Rule<T> {
  value: T;
  clause: string;
}

export const OPEN_SPACE_PLOT_PCT = {
  residential: { value: 30, clause: 'Open space, MR 33 ข้อ 6; bylaw 2544 ข้อ 52' },
  nonResidential: { value: 10, clause: 'Open space, MR 33 ข้อ 6; bylaw 2544 ข้อ 52' },
};
export const OPEN_SPACE_LARGEST_FLOOR_PCT: Rule<number> = {
  value: 30,
  clause: 'Open space, MR 55 ข้อ 33',
};
/** Planting area (pervious) is at least this share of the open space, Plan ข้อ 17(2). */
export const PERVIOUS_SHARE: Rule<number> = {
  value: 50,
  clause: 'Planting area, Plan ข้อ 17(2)',
};
export const FAR_CAP: Rule<number> = { value: 10, clause: 'National FAR cap, MR 33 ข้อ 5' };
export const HIGH_RISE_M: Rule<number> = { value: 23, clause: 'High-rise, MR 33 ข้อ 4' };
export const EXTRA_LARGE_M2: Rule<number> = {
  value: 10000,
  clause: 'Extra-large (total floor area, all storeys), MR 33 ข้อ 4',
};
export const HOTEL_OPEN_SPACE_READING =
  'Assumed reading: a hotel is not a dwelling (MR 33 ข้อ 6), so the 10% rule applies.';
export const FAR_CLAUSE = 'Floor area ratio, Plan ข้อ 17(1)';
export const OSR_CLAUSE = 'Open space ratio, Plan ข้อ 17(2)';

/** Mixed use counts as residential because it contains housing (MR 33 ข้อ 6(2)). */
const RESIDENTIAL: BuildingType[] = ['condo', 'detached', 'townhouse', 'shophouse', 'mixed'];
export const isResidential = (t: BuildingType): boolean => RESIDENTIAL.includes(t);

export const FLOOR_HEIGHT_CLAUSE = 'Floor-to-floor, assumed minimum, MR 55 ข้อ 22';
/** Design floor-to-floor heights in metres. The legal minimum for homes and hotel rooms is 2.6 m. */
const GROUND_3_5: BuildingType[] = ['retail', 'mixed'];
export function floorHeights(type: BuildingType, floors: number): number[] {
  return Array.from({ length: floors }, (_, i) => {
    if (type === 'office') return 3.5;
    return GROUND_3_5.includes(type) && i === 0 ? 3.5 : 3.0;
  });
}

export const CLEARANCE_M: Rule<number> = { value: 6, clause: 'High-rise clearance, MR 33 ข้อ 4' };
export const ACCESS = {
  frontageM: 12,
  roadM: 10,
  bigRoadM: 18,
  bigAreaM2: 30000,
  clause: 'Access, MR 33 ข้อ 2',
};
export const HOTEL_ROOM_LIMIT = 80;
/** An environmental impact assessment (EIA) is usually needed from this many homes or rooms. Not checked. */
// Source: secondary sources; ONEP EIA announcement 2566 not read.
export const EIA_UNITS = 80;
export const RAIL_M = 500;
export const RAIL_CLAUSE = 'Plan ข้อ 37';
/** The envelope stops at this height, or when a floor is smaller than MIN_SLICE_M2. */
export const MAX_ENVELOPE_M = 200;
export const MIN_SLICE_M2 = 20;
/** MR 55 ข้อ 41 covers these types at any height. Hotel and office count as public or commercial. */
export const COVERED_TYPES: BuildingType[] = [
  'hotel',
  'office',
  'retail',
  'mixed',
  'shophouse',
  'townhouse',
];

/**
 * Road setback from the plot edge, in metres. The plot edge stands in for the road boundary.
 * MR 55 ข้อ 41. `covered` is true for a building over 2 floors or 8 m, or a listed type.
 */
export function roadSetbackM(widthM: number, covered: boolean): number {
  if (widthM < 6) return Math.max(0, (covered ? 6 : 3) - widthM / 2);
  if (!covered) return 0;
  if (widthM < 10) return Math.max(0, 6 - widthM / 2);
  return widthM <= 20 ? widthM / 10 : 2;
}

export const WATER_CLAUSE = 'Water setback, MR 55 ข้อ 42';
/** MR 55 ข้อ 42: setback from public water, for a building of any height. */
export const WATER_SETBACK_M = { channelNarrow: 3, channelWide: 6, large: 12, wideFromM: 10 };

/** Setback from a water edge, in metres. A channel of 10 m or more counts as wide. */
export function waterSetbackM(w: WaterEdge): number {
  if (w.kind === 'large') return WATER_SETBACK_M.large;
  return w.widthM < WATER_SETBACK_M.wideFromM
    ? WATER_SETBACK_M.channelNarrow
    : WATER_SETBACK_M.channelWide;
}

export interface UseCondition {
  id: string;
  label: string;
  roadM: number;
  clause: string;
}

/** Plan ข้อ 17 conditions for non-residential uses. Null when the type has none at this size. */
export function landUseCondition(
  type: BuildingType,
  floorAreaM2: number,
  rooms: number,
): UseCondition | null {
  if (type === 'hotel' && rooms > HOTEL_ROOM_LIMIT)
    return {
      id: 'hotel',
      label: `Hotel over ${HOTEL_ROOM_LIMIT} rooms`,
      roadM: 12,
      clause: 'Plan ข้อ 17 item 8',
    };
  if (type === 'office' && floorAreaM2 > 10000)
    return {
      id: 'office',
      label: 'Office over 10,000 m²',
      roadM: 12,
      clause: 'Plan ข้อ 17 item 10',
    };
  if (type === 'retail' || type === 'mixed') {
    if (floorAreaM2 > 10000)
      return {
        id: 'commerce',
        label: 'Commerce over 10,000 m²',
        roadM: 16,
        clause: 'Plan ข้อ 17 item 9(ข)',
      };
    if (floorAreaM2 > 5000)
      return {
        id: 'commerce',
        label: 'Commerce over 5,000 m²',
        roadM: 12,
        clause: 'Plan ข้อ 17 item 9(ก)',
      };
  }
  return null;
}
