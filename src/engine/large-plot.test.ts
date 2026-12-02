import { describe, expect, it } from 'vitest';
import { compute } from './compute';
import { floorRange } from './designs';
import { front, input, rectXY } from './test-utils';

// A plot of about 13,000 m² on two narrow roads. The access test fails, so the building is low
// and capped at 10,000 m². A basement as big as the plot used to eat that whole limit.
describe('large plot on narrow roads', () => {
  for (const type of ['condo', 'office', 'hotel'] as const) {
    it(`${type} designs keep their basement parking`, () => {
      const r = compute(
        input({
          plotXY: rectXY(120, 110),
          buildingType: type,
          frontages: [front(0, 8.5), front(1, 6)],
        }),
        false,
      );
      expect(r.designs.length).toBeGreaterThan(0);
      for (const d of r.designs) {
        expect(d.metrics.parkingProvided, d.id).toBeGreaterThanOrEqual(d.metrics.parkingRequired);
        expect(d.metrics.floors, d.id).toBeGreaterThan(0);
        expect(d.metrics.gfaM2, d.id).toBeLessThanOrEqual(10000 + 1);
        const basement = d.floors.filter((f) => f.z1 <= 0);
        expect(basement.length, d.id).toBeGreaterThan(0);
        for (const f of basement) expect(f.areaM2).toBeGreaterThan(0);
      }
    });
  }
});

describe('floorRange', () => {
  it('joins runs of floors and names basements one by one', () => {
    expect(floorRange(['9', '10', '11', '12', '13'])).toBe('Floors 9-13 are');
    expect(floorRange(['4'])).toBe('Floor 4 is');
    expect(floorRange(['B2', 'B1', '1', '2', '5'])).toBe('Floors B2, B1, 1-2, 5 are');
  });
});
