import { describe, expect, it } from 'vitest';
import type { Design, DesignCheck, EngineInput, EngineResult, RuleRow } from '../types';
import { front, input } from './test-utils';
import { bindingCard, whatIfs } from './whatif';

const chk = (
  id: string,
  label: string,
  value: number,
  limit: number,
  pass: boolean,
): DesignCheck => ({
  id,
  label,
  value,
  limit,
  unit: '',
  pass,
  margin: pass ? 1 : -1,
  clause: '',
  failFloors: [],
});
const floor = (z0: number, areaM2: number) => ({
  z0,
  z1: z0 + 3,
  rings: [],
  use: 'residential' as const,
  areaM2,
  core: null,
});
const design = (over: Partial<Design> & { usable?: number } = {}): Design => ({
  id: 'd',
  kind: 'd',
  name: 'D',
  summary: '',
  params: [],
  floors: [floor(0, over.usable ?? 1000)],
  metrics: {
    gfaM2: over.usable ?? 1000,
    far: 1,
    heightM: 10,
    floors: 3,
    footprintM2: 300,
    openSpaceM2: 700,
    units: null,
    parkingRequired: 0,
    parkingProvided: 0,
  },
  checks: [],
  pass: true,
  bindingCheckId: null,
  ...over,
});
const basements = (n: number) => Array.from({ length: n }, (_, i) => floor(-3 * (n - i), 500));
const ROW = { id: 'x', binding: true } as RuleRow;

describe('bindingCard', () => {
  it('leads with the failing checks when the best design fails', () => {
    const best = design({
      pass: false,
      checks: [
        chk('far', 'Floor area ratio', 7, 8, true),
        chk('use-condition', 'Hotel: road width', 12, 16, false),
      ],
    });
    const card = bindingCard('far', [ROW], best, 8000, 8000, 'hotel');
    expect(card.ruleId).toBe('use-condition');
    expect(card.explanation).toBe(
      'No design passes. The use condition needs a 16 m road; this one is 12 m.',
    );
  });
  it('names the basement cap when parking limits the design', () => {
    const floors = [...basements(4), floor(0, 500)];
    const metrics = { ...design().metrics, gfaM2: 2000, floors: 5, parkingProvided: 120 };
    const parking = chk('parking', 'Parking stalls', 120, 100, true);
    const note =
      'The basement stops at 4 floors (120 stalls). More floor area would need more stalls. Try podium parking or larger units.';
    const passing = design({ floors, metrics, checks: [parking], bindingCheckId: 'parking' });
    expect(bindingCard('far', [ROW], passing, 8000, 8000, 'condo').explanation).toBe(note);
    const failing = design({
      floors,
      metrics,
      pass: false,
      checks: [chk('parking', 'Parking stalls', 120, 150, false)],
    });
    expect(bindingCard('far', [ROW], failing, 8000, 8000, 'condo').explanation).toBe(
      `No design passes. ${note}`,
    );
  });
  it('names the floor limit of a house type', () => {
    const metrics = { ...design().metrics, gfaM2: 800, floors: 4 };
    const best = design({
      metrics,
      checks: [chk('far', 'Floor area ratio', 0.4, 8, true)],
      bindingCheckId: 'far',
    });
    const card = bindingCard('far', [ROW], best, 16000, 9000, 'shophouse');
    expect(card.ruleId).toBe('low-rise-limit');
    expect(card.explanation).toMatch(/^Shophouses are limited to 4 floors here\./);
    const three = design({ metrics: { ...metrics, floors: 3 } });
    expect(bindingCard('far', [ROW], three, 16000, 9000, 'detached').explanation).toMatch(
      /^Detached houses are limited to 3 floors here\./,
    );
  });
});

describe('bindingCard setback lead', () => {
  const road = { id: 'setback-0', title: 'Road setback, edge 1', binding: true } as RuleRow;
  const water = { id: 'water-1', title: 'Water setback, edge 2', binding: true } as RuleRow;
  const best = design();
  it('names the water setback when a water row leads', () => {
    const card = bindingCard('setback', [road, water], best, 8000, 4000, 'condo', 'water-1');
    expect(card.ruleId).toBe('water-1');
    expect(card.explanation).toMatch(/^The water setback takes the most floor area\./);
  });
  it('names the road setback when a road row leads', () => {
    const card = bindingCard('setback', [road, water], best, 8000, 4000, 'condo', 'setback-0');
    expect(card.ruleId).toBe('setback-0');
    expect(card.explanation).toMatch(/^The road setback takes the most floor area\./);
  });
  it('falls back to the first binding row without an id', () => {
    expect(bindingCard('setback', [water, road], best, 8000, 4000, 'condo').ruleId).toBe('water-1');
  });
});

describe('whatIfs', () => {
  const pass = (usable: number) => design({ usable });
  const fail = (usable: number) => design({ usable, pass: false });
  const run = (pick: (i: EngineInput) => Design) => (i: EngineInput) =>
    ({ designs: [pick(i)] }) as unknown as EngineResult;
  const roads = (...w: number[]) => w.map((m, i) => front(i, m));

  it('keeps a change that turns a failing result into a passing one', () => {
    const i = input({ frontages: roads(8) });
    const out = whatIfs(
      i,
      fail(1000),
      2000,
      run((x) => (x.frontages[0].widthM >= 10 ? pass(900) : fail(2000))),
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'road', passes: true });
  });
  it('keeps a gain only if the result still passes', () => {
    const i = input({ frontages: roads(8) });
    const out = whatIfs(
      i,
      pass(1000),
      2000,
      run((x) =>
        x.bonuses.some((b) => b.id === 'energy')
          ? pass(1200)
          : x.bonuses.some((b) => b.id === 'rain-tank')
            ? fail(5000)
            : x.frontages[0].widthM > 8
              ? pass(900)
              : pass(1000),
      ),
    );
    expect(out.map((w) => [w.id, w.gainM2, w.passes])).toEqual([['bonus-energy', 200, false]]);
  });
  it('never changes the building type', () => {
    const i = input({ buildingType: 'detached', frontages: roads(8) });
    const out = whatIfs(
      i,
      pass(1000),
      2000,
      run((x) => pass(x.bonuses.length ? 1500 : 1000)),
    );
    expect(out.length).toBeGreaterThan(0);
    for (const w of out) expect(w.apply).not.toHaveProperty('buildingType');
  });
  it('widens the road that a failing use condition reads, the widest', () => {
    const best = design({
      pass: false,
      checks: [chk('use-condition', 'Hotel: road width', 12, 16, false)],
    });
    const out = whatIfs(
      input({ frontages: roads(8, 12) }),
      best,
      2000,
      run(() => pass(1500)),
    );
    const road = out.find((w) => w.id === 'road')!;
    expect(road.label).toBe('If the road were 16 m wide (now 12 m)');
    expect(road.apply.frontages?.map((f) => f.widthM)).toEqual([8, 16]);
  });
  it('widens the narrowest road when another rule binds', () => {
    const best = design({ bindingCheckId: 'envelope' });
    const out = whatIfs(
      input({ frontages: roads(8, 12) }),
      best,
      2000,
      run(() => pass(1500)),
    );
    const road = out.find((w) => w.id === 'road')!;
    expect(road.label).toBe('If the road were 10 m wide (now 8 m)');
    expect(road.apply.frontages?.map((f) => f.widthM)).toEqual([10, 12]);
  });
  it('skips a frontage on a water edge', () => {
    const best = design({ bindingCheckId: 'envelope' });
    const out = whatIfs(
      input({ frontages: roads(8, 12), waterEdges: [{ edge: 0, kind: 'channel', widthM: 5 }] }),
      best,
      2000,
      run(() => pass(1500)),
    );
    const road = out.find((w) => w.id === 'road')!;
    expect(road.label).toBe('If the road were 16 m wide (now 12 m)');
    expect(road.apply.frontages?.map((f) => f.widthM)).toEqual([8, 16]);
  });
  it('offers no road change when every frontage is on water', () => {
    const out = whatIfs(
      input({ frontages: roads(8), waterEdges: [{ edge: 0, kind: 'large' }] }),
      design({ bindingCheckId: 'envelope' }),
      2000,
      run(() => pass(1500)),
    );
    expect(out.some((w) => w.id === 'road')).toBe(false);
  });
});
