import type { BonusOption, BuildingType } from '../types';

/** Plan ข้อ 57: all bonuses together add at most 20% of the base FAR (decision 5). */
export const BONUS_CAP_PCT = 20;
export const BONUS_CAP_CLAUSE = 'Plan ข้อ 57';
const STATION_M = 500;
const PUBLIC_SPACE_ZONES = ['ย.8', 'ย.9', 'ย.10', 'พ.2', 'พ.3', 'พ.4', 'พ.5'];
/**
 * ข้อ 53 and 54 name อาคารสาธารณะ, defined in the Building Control Act. Our reading: buildings
 * that people outside the owner enter. Housing is not one. ข้อ 52, 55 and 56 name no type.
 */
const PUBLIC_BUILDINGS: BuildingType[] = ['hotel', 'office', 'retail', 'mixed'];
const PUBLIC_ONLY = 'This bonus applies to public buildings: hotel, office, retail and mixed use.';

export interface BonusCtx {
  zone: string;
  baseFar: number;
  plotAreaM2: number;
  type: BuildingType;
  railDistanceM: number | null;
}

interface BonusSpec extends Omit<BonusOption, 'available' | 'reason'> {
  /** Why the bonus does not apply here, or null. */
  unavailable: (c: BonusCtx) => string | null;
  /** FAR the bonus adds for this amount, before the total cap. Each clause has its own cap. */
  gainFar: (amount: number, c: BonusCtx) => number;
}

/** Extra floor area per unit of the input, capped at 20% of the base FAR (ข้อ 52, 53, 54). */
const perUnit = (factor: number) => (amount: number, c: BonusCtx) =>
  Math.min((factor * amount) / c.plotAreaM2, (BONUS_CAP_PCT / 100) * c.baseFar);

export const BONUSES: BonusSpec[] = [
  {
    id: 'low-income',
    title: 'Housing for low-income residents',
    titleTh: 'ที่อยู่อาศัยสำหรับผู้มีรายได้น้อย',
    clause: 'Plan ข้อ 52',
    inputLabel: 'Floor area of the low-income housing',
    unit: 'm²',
    unavailable: () => null,
    // Extra floor area is at most 4 times the housing area.
    gainFar: perUnit(4),
  },
  {
    id: 'public-space',
    title: 'Public open space',
    titleTh: 'ที่โล่งเพื่อประโยชน์สาธารณะ',
    clause: 'Plan ข้อ 53',
    inputLabel: 'Area of the public open space',
    unit: 'm²',
    unavailable: (c) =>
      !PUBLIC_BUILDINGS.includes(c.type)
        ? PUBLIC_ONLY
        : PUBLIC_SPACE_ZONES.includes(c.zone)
          ? null
          : 'This bonus applies only in ย.8 to ย.10 and พ.2 to พ.5.',
    // Extra floor area is at most 5 times the open space.
    gainFar: perUnit(5),
  },
  {
    id: 'station-parking',
    title: 'Public parking near a rail station',
    titleTh: 'ที่จอดรถยนต์สำหรับประชาชนทั่วไป',
    clause: 'Plan ข้อ 54',
    inputLabel: 'Extra public parking stalls',
    unit: 'stalls',
    note: `Counts any rail platform within ${STATION_M} m. The plan lists named stations; the list is not checked yet.`,
    unavailable: (c) =>
      !PUBLIC_BUILDINGS.includes(c.type)
        ? PUBLIC_ONLY
        : c.railDistanceM !== null && c.railDistanceM <= STATION_M
          ? null
          : `The plot must be within ${STATION_M} m of a rail platform.`,
    // Extra floor area is at most 30 m² per extra stall.
    gainFar: perUnit(30),
  },
  {
    id: 'rain-tank',
    title: 'Rain water tank',
    titleTh: 'พื้นที่รับน้ำ',
    clause: 'Plan ข้อ 55',
    inputLabel: 'Tank volume',
    unit: 'm³',
    unavailable: () => null,
    // 1 m³ per 50 m² of land gives 5%. A larger tank gives more in proportion, up to 10%.
    gainFar: (amount, c) => {
      const ratio = amount / (c.plotAreaM2 / 50);
      return ratio < 1 ? 0 : (Math.min(10, 5 * ratio) / 100) * c.baseFar;
    },
  },
  {
    id: 'energy',
    title: 'Energy-saving building',
    titleTh: 'อาคารประหยัดพลังงาน',
    clause: 'Plan ข้อ 56',
    inputLabel: 'Energy level (1 to 4)',
    unit: 'level',
    unavailable: () => null,
    // Level 1 to 4 gives 5%, 10%, 15%, 20%.
    gainFar: (amount, c) => ((5 * Math.min(4, Math.max(0, Math.round(amount)))) / 100) * c.baseFar,
  },
];

export interface BonusResult {
  options: BonusOption[];
  /** Total FAR added, capped at 20% of the base FAR. */
  bonusFar: number;
  /** Extra public stalls chosen for the station bonus, 0 if it does not apply. */
  publicStalls: number;
}

/** Bonus options for the plot, and the FAR the chosen amounts add. Unavailable options add nothing. */
export function bonusFor(c: BonusCtx, chosen: { id: string; amount: number }[]): BonusResult {
  const options: BonusOption[] = [];
  let sum = 0;
  let publicStalls = 0;
  for (const { unavailable, gainFar, ...o } of BONUSES) {
    const reason = unavailable(c);
    options.push({ ...o, available: reason === null, ...(reason && { reason }) });
    if (reason !== null) continue;
    const amount = chosen
      .filter((x) => x.id === o.id)
      .reduce((s, x) => s + Math.max(0, x.amount), 0);
    if (amount > 0) sum += gainFar(amount, c);
    if (o.id === 'station-parking') publicStalls = amount;
  }
  return { options, bonusFar: Math.min(sum, (BONUS_CAP_PCT / 100) * c.baseFar), publicStalls };
}
