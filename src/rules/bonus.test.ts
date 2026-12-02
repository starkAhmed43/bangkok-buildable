import { describe, expect, it } from 'vitest';
import { BONUS_CAP_PCT, type BonusCtx, bonusFor } from './bonus';

// Plot 2,000 m², base FAR 8. The 20% cap is 1.6 FAR.
const ctx: BonusCtx = {
  zone: 'ย.10',
  baseFar: 8,
  plotAreaM2: 2000,
  type: 'office',
  railDistanceM: 300,
};
const gain = (id: string, amount: number, c = ctx) => bonusFor(c, [{ id, amount }]).bonusFar;

describe('FAR bonus, Plan ข้อ 51-57', () => {
  it('caps all bonuses at 20% of the base FAR', () => {
    expect(BONUS_CAP_PCT).toBe(20);
    // 0.6 + 0.5 + 1.2 = 2.3 FAR, capped at 8 x 20% = 1.6
    const r = bonusFor(ctx, [
      { id: 'low-income', amount: 300 },
      { id: 'public-space', amount: 200 },
      { id: 'energy', amount: 3 },
    ]);
    expect(r.bonusFar).toBeCloseTo(1.6, 9);
  });
  it('ข้อ 52: extra floor area is at most 4 times the housing area', () => {
    // 300 m² x 4 = 1,200 m² / 2,000 = 0.6
    expect(gain('low-income', 300)).toBeCloseTo(0.6, 9);
  });
  it('ข้อ 53: extra floor area is at most 5 times the public open space', () => {
    // 200 m² x 5 = 1,000 m² / 2,000 = 0.5
    expect(gain('public-space', 200)).toBeCloseTo(0.5, 9);
  });
  it('ข้อ 53: applies in ย.8 to ย.10 only', () => {
    const other = { ...ctx, zone: 'ย.5' };
    expect(gain('public-space', 200, other)).toBe(0);
    expect(bonusFor(other, []).options.find((o) => o.id === 'public-space')).toMatchObject({
      available: false,
    });
  });
  it('ข้อ 54: extra floor area is at most 30 m² per extra stall, within 500 m of a station', () => {
    // 40 stalls x 30 m² = 1,200 m² / 2,000 = 0.6
    expect(gain('station-parking', 40)).toBeCloseTo(0.6, 9);
    const far = { ...ctx, railDistanceM: 700 };
    expect(gain('station-parking', 40, far)).toBe(0);
    expect(gain('station-parking', 40, { ...ctx, railDistanceM: null })).toBe(0);
    expect(bonusFor(far, []).options.find((o) => o.id === 'station-parking')).toMatchObject({
      available: false,
      reason: expect.stringContaining('500 m'),
    });
  });
  it('ข้อ 53 and 54: apply to public buildings only, not to housing', () => {
    const condo = { ...ctx, type: 'condo' as const };
    expect(gain('public-space', 200, condo)).toBe(0);
    expect(gain('station-parking', 40, condo)).toBe(0);
    for (const o of bonusFor(condo, []).options.filter((x) =>
      ['public-space', 'station-parking'].includes(x.id),
    ))
      expect(o).toMatchObject({ available: false, reason: expect.stringContaining('public') });
    expect(gain('low-income', 300, condo)).toBeCloseTo(0.6, 9);
    expect(gain('energy', 4, condo)).toBeCloseTo(1.6, 9);
  });
  it('returns the extra public stalls and a note that the station list is not checked', () => {
    expect(bonusFor(ctx, [{ id: 'station-parking', amount: 40 }]).publicStalls).toBe(40);
    expect(
      bonusFor({ ...ctx, railDistanceM: 900 }, [{ id: 'station-parking', amount: 40 }])
        .publicStalls,
    ).toBe(0);
    expect(bonusFor(ctx, []).options.find((o) => o.id === 'station-parking')?.note).toContain(
      'list is not checked',
    );
  });
  it('ข้อ 55: a rain tank of 1 m³ per 50 m² gives 5%, more gives more in proportion, up to 10%', () => {
    // Required volume = 2,000 / 50 = 40 m³
    expect(gain('rain-tank', 30)).toBe(0);
    expect(gain('rain-tank', 40)).toBeCloseTo(0.4, 9); // 5% of 8
    expect(gain('rain-tank', 60)).toBeCloseTo(0.6, 9); // ratio 1.5, 7.5% of 8
    expect(gain('rain-tank', 100)).toBeCloseTo(0.8, 9); // capped at 10% of 8
  });
  it('ข้อ 56: energy levels 1 to 4 give 5, 10, 15 and 20%', () => {
    expect([1, 2, 3, 4].map((l) => gain('energy', l))).toEqual(
      [0.4, 0.8, 1.2, 1.6].map((v) => expect.closeTo(v, 9)),
    );
    expect(gain('energy', 9)).toBeCloseTo(1.6, 9);
  });
  it('lists the five options with Thai titles and clauses', () => {
    const o = bonusFor(ctx, []).options;
    expect(o.map((x) => x.clause)).toEqual([
      'Plan ข้อ 52',
      'Plan ข้อ 53',
      'Plan ข้อ 54',
      'Plan ข้อ 55',
      'Plan ข้อ 56',
    ]);
    expect(o.every((x) => x.titleTh.length > 0)).toBe(true);
  });
});
