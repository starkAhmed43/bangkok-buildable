import type { BuildingType, FloorUse } from '../types';

/**
 * Design assumptions. None of these come from the law unless a clause is named.
 * The unit sizes and ratios are labelled "assumed" in the tool.
 */
/** Net sellable area over gross floor area (assumed). */
export const NET_TO_GROSS = 0.75;
/** Gross floor area per parking stall in a podium or basement, with aisles and ramps (assumed). */
export const STALL_M2 = 30;
/** Stalls the market provides per unit when the bylaw asks for fewer (listings show 0.5 to 0.83). */
export const MARKET_STALLS_PER_UNIT = 0.5;
export const BASEMENT_FLOOR_M = 3;
export const MAX_BASEMENTS = 4;
export const CORE_SHARE_PCT = { min: 12, max: 18, default: 15 };
/** Default gross floor area per unit or room (assumed from listings: studios 23-26 m², 1-beds 30-74 m²). */
export const UNIT_GROSS_M2 = { default: 45, hotelDefault: 40, min: 25, max: 120 };
export const DETACHED_MAX_FLOORS = 3;
export const SHOPHOUSE_MAX_FLOORS = 4;
export const TOWNHOUSE_MAX_FLOORS = 3;
/** Detached houses have two carport stalls (assumed). */
export const DETACHED_STALLS = 2;
/** A row house unit parks in a row of stalls across its width, in the front yard or on the ground floor (assumed). */
export const ROW_STALL_M = { width: 2.5, length: 5 };

/** Row house rules, MR 55 ข้อ 2-4, 34, 36 and bylaw ข้อ 57. */
export const ROW = {
  unitWidthM: { min: 4, max: 6 },
  /** Unit depth is 4 to 24 m. We stop at 16 m, where the light-well rule starts (ข้อ 2, 3). */
  maxDepthM: 16,
  minDepthM: 4,
  maxUnits: 10,
  maxLengthM: 40,
  gapM: 4,
  groundAreaM2: { shophouse: 30, townhouse: 24 },
  rearYardM: { shophouse: 3, townhouse: 2 },
  /** Length along the narrower road at a corner (MR 55 ข้อ 46). */
  cornerLengthM: { shophouse: 15, townhouse: 60 },
};

export const isTall = (t: BuildingType): boolean =>
  !['detached', 'townhouse', 'shophouse'].includes(t);
export const MAIN_USE: Record<BuildingType, FloorUse> = {
  condo: 'residential',
  hotel: 'hotel',
  office: 'office',
  retail: 'retail',
  mixed: 'residential',
  detached: 'residential',
  townhouse: 'residential',
  shophouse: 'residential',
};
