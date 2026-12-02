import type { BuildingType } from '../types';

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
export const FAR_CAP: Rule<number> = { value: 10, clause: 'National FAR cap, MR 33 ข้อ 5' };
export const HIGH_RISE_M: Rule<number> = { value: 23, clause: 'High-rise, MR 33 ข้อ 4' };
export const EXTRA_LARGE_M2: Rule<number> = {
  value: 10000,
  clause: 'Extra-large (total floor area, all storeys), MR 33 ข้อ 4',
};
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
