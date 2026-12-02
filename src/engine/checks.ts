import { OPEN_SPACE_LARGEST_FLOOR_PCT } from '../rules/y10';
import type { Check } from '../types';

export const EPS = 1e-6;

/** A pass/fail row. `max` means the value must stay at or below the limit. */
export function check(
  id: string,
  label: string,
  value: number,
  limit: number,
  unit: string,
  clause: string,
  max: boolean,
  note?: string,
): Check {
  const margin = max ? limit - value : value - limit;
  return {
    id,
    label,
    value,
    limit,
    unit,
    pass: margin >= -EPS,
    margin,
    clause,
    ...(note && { note }),
  };
}

/** MR 55 ข้อ 33: open space is at least 30% of the largest floor area. */
export function openSpaceLargestFloorCheck(openM2: number, largestFloorM2: number): Check {
  return check(
    'open-largest-floor',
    'Open space vs largest floor',
    (openM2 / largestFloorM2) * 100,
    OPEN_SPACE_LARGEST_FLOOR_PCT.value,
    '%',
    OPEN_SPACE_LARGEST_FLOOR_PCT.clause,
    false,
  );
}
