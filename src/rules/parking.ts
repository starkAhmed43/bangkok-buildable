import type { BuildingType } from '../types';

export const PARKING_CLAUSE = 'Parking, bylaw 2544 ข้อ 84';
export const RETAIL_PARKING_READING =
  'Assumed reading: general commerce uses ข้อ 84(18), 1 stall per 60 m². The department-store rate of ข้อ 84(5), 1 per 20 m², is not used.';
/** Condominium units of this net area or more need 1 stall each (ข้อ 83(3), 84(3)). */
export const CONDO_UNIT_M2 = 60;
/**
 * A large building (อาคารขนาดใหญ่, bylaw ข้อ 5(101)) has over 2,000 m² of floor area, or is 15 m
 * high or more with over 1,000 m². It also needs 1 stall per 120 m² (ข้อ 84(16)).
 */
export const LARGE_BUILDING = { m2: 2000, tallM: 15, tallM2: 1000 };
export const isLargeBuilding = (floorM2: number, heightM: number): boolean =>
  floorM2 > LARGE_BUILDING.m2 ||
  (heightM >= LARGE_BUILDING.tallM && floorM2 > LARGE_BUILDING.tallM2);

/** Hotel stalls, bylaw ข้อ 84(2). Each fraction counts as 1 stall (ข้อ 85). */
export function hotelStalls(rooms: number): number {
  if (rooms <= 0) return 0;
  if (rooms <= 30) return 10;
  if (rooms <= 100) return 10 + Math.ceil((rooms - 30) / 5);
  return 24 + Math.ceil((rooms - 100) / 10);
}

/** A shophouse unit above this floor area needs 1 stall per 120 m² (ข้อ 84(11)). */
export const ROW_BIG_UNIT_M2 = 240;

/**
 * Stalls for one shophouse or townhouse unit, bylaw ข้อ 84(11): at least 1. A unit above 240 m²
 * of building area (all floors) needs 1 per 120 m², and a fraction counts as 1 (ข้อ 85).
 */
export const rowUnitStalls = (floorAreaM2: number): number =>
  floorAreaM2 > ROW_BIG_UNIT_M2 ? Math.ceil(floorAreaM2 / 120) : 1;

export interface ParkingUse {
  units: number;
  /** Stalls for row houses, summed over the units with `rowUnitStalls`. */
  rowStalls: number;
  unitNetM2: number;
  hotelRooms: number;
  /** Floor area by use, parking floors excluded. */
  officeM2: number;
  retailM2: number;
  buildingM2: number;
  heightM: number;
}

/**
 * Stalls the bylaw asks for. Each use is counted on its own and rounded up, the uses are
 * added (ข้อ 85), and a large building takes the larger of that and 1 per 120 m² (ข้อ 84(16)).
 * Offices and commerce of 300 m² or more need 1 stall per 60 m² (ข้อ 84(6), (18)).
 * Row houses count as shophouses (decision 2 of the parking note). Detached houses need none.
 */
export function requiredStalls(type: BuildingType, u: ParkingUse): number {
  const condo = u.unitNetM2 >= CONDO_UNIT_M2 ? u.units : 0;
  const per60 = (m2: number) => (m2 >= 300 ? Math.ceil(m2 / 60) : 0);
  const byUse = {
    condo,
    hotel: hotelStalls(u.hotelRooms),
    office: per60(u.officeM2),
    retail: per60(u.retailM2),
    mixed: condo + per60(u.retailM2),
    townhouse: u.rowStalls,
    shophouse: u.rowStalls,
    detached: 0,
  }[type];
  return isLargeBuilding(u.buildingM2, u.heightM)
    ? Math.max(byUse, Math.ceil(u.buildingM2 / 120))
    : byUse;
}
