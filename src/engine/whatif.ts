import {
  DETACHED_MAX_FLOORS,
  MAX_BASEMENTS,
  SHOPHOUSE_MAX_FLOORS,
  TOWNHOUSE_MAX_FLOORS,
} from '../rules/design';
import type {
  BuildingType,
  Design,
  DesignCheck,
  EngineInput,
  EngineResult,
  RuleRow,
  WhatIf,
} from '../types';
import { num } from '../ui/format';
import { bestDesign } from './designs';
import type { Binding } from './rows';

const fmt = (n: number) => num(n);
/** A unit with the space before it. A percent sign has none. */
const spaced = (unit: string) => (unit === '%' ? unit : unit ? ` ${unit}` : '');

const LEAD: Record<Binding, string> = {
  far: 'The floor area ratio is the limit',
  'far-cap': 'The national FAR cap of 10 is the limit',
  setback: 'The road setback takes the most floor area',
  height: 'The height plane takes the most floor area',
  side: 'The distance to the plot lines takes the most floor area',
  clearance: 'The 6 m clearance around a high-rise takes the most floor area',
  cap: 'The access road limits the building size',
  osr: 'The open space ratio takes the most floor area',
  'open-plot': 'The open space rule for the plot takes the most floor area',
  'open-mr55': 'The open space rule for the largest floor takes the most floor area',
};

const WATER_LEAD = 'The water setback takes the most floor area';

const HOUSE_CAP: Partial<Record<BuildingType, [string, number]>> = {
  detached: ['Detached houses', DETACHED_MAX_FLOORS],
  townhouse: ['Townhouses', TOWNHOUSE_MAX_FLOORS],
  shophouse: ['Shophouses', SHOPHOUSE_MAX_FLOORS],
};

const basements = (d: Design) => d.floors.filter((f) => f.z1 <= 0).length;
const atBasementCap = (d: Design) => basements(d) >= MAX_BASEMENTS;
const capSentence = (d: Design) =>
  `The basement stops at ${MAX_BASEMENTS} floors (${fmt(d.metrics.parkingProvided)} stalls). More floor area would need more stalls. Try podium parking or larger units.`;

/** One plain sentence for a failing check. */
function failSentence(c: DesignCheck, d: Design): string {
  const n = (v: number) => num(v, 1);
  if (c.id === 'core' && c.note) return c.note;
  if (c.id === 'use-condition') {
    if (c.label.includes('road width'))
      return `The use condition needs a ${n(c.limit)} m road; this one is ${n(c.value)} m.`;
    if (c.label.includes('frontage'))
      return `The use condition needs ${n(c.limit)} m of frontage on a road of ${n(c.limit)} m or more; this plot has ${n(c.value)} m.`;
    return `The use condition needs a rail platform within ${n(c.limit)} m; the nearest is ${n(c.value)} m.`;
  }
  if (c.id === 'parking')
    return atBasementCap(d)
      ? capSentence(d)
      : `The design has ${fmt(c.value)} parking stalls and needs ${fmt(c.limit)}.`;
  const unit = spaced(c.unit);
  return `${c.label} is ${n(c.value)}${unit}; the limit is ${n(c.limit)}${unit}.`;
}

/** The rule that limits the best design most, in one plain sentence. A failing design gets its failing checks first. */
export function bindingCard(
  binding: Binding,
  rows: RuleRow[],
  best: Design,
  tFarM2: number,
  envelopeM2: number,
  type: BuildingType,
  setbackRowId?: string,
): NonNullable<EngineResult['binding']> {
  const gfa = fmt(best.metrics.gfaM2);
  const failed = best.checks.filter((c) => !c.pass);
  if (failed.length)
    return {
      ruleId: failed[0].id,
      title: failed[0].label,
      explanation: `No design passes. ${failed
        .slice(0, 2)
        .map((c) => failSentence(c, best))
        .join(' ')}`,
    };
  const tight = best.checks.find((c) => c.id === best.bindingCheckId);
  const short = best.metrics.gfaM2 < 0.9 * Math.min(tFarM2, envelopeM2);
  // A house design stops at its floor limit, well before the envelope or FAR does.
  const house = HOUSE_CAP[type];
  if (house && best.metrics.floors >= house[1] && short)
    return {
      ruleId: 'low-rise-limit',
      title: 'Low-rise floor limit',
      explanation: `${house[0]} are limited to ${house[1]} floors here. The best design has ${gfa} m² of the ${fmt(envelopeM2)} m² the envelope holds.`,
    };
  if (tight?.id === 'parking' && atBasementCap(best) && short)
    return { ruleId: 'parking', title: tight.label, explanation: capSentence(best) };
  // The design may stop short of what the envelope or FAR allows. Then its own tightest check limits it.
  if (tight && short) {
    const n1 = (v: number) => num(v, 1);
    const show = (v: number) => `${n1(v)}${spaced(tight.unit)}`;
    return {
      ruleId: tight.id,
      title: tight.label,
      explanation: `The tightest check is ${tight.label.toLowerCase()}. The best design has ${show(tight.value)} against a limit of ${show(tight.limit)}.`,
    };
  }
  // Several setback rows can bind. The one with the widest strip leads.
  const row =
    (binding === 'setback' && rows.find((r) => r.id === setbackRowId)) ||
    rows.find((r) => r.binding);
  const lead = row?.id.startsWith('water-') ? WATER_LEAD : LEAD[binding];
  return {
    ruleId: row?.id ?? binding,
    title: row?.title ?? binding,
    explanation: `${lead}. The best design has ${gfa} m² of the ${fmt(tFarM2)} m² that the FAR allows.`,
  };
}

const ROADS = [10, 12, 16, 20, 30];
/** Checks that read the widest road. The others, such as the height plane, read the narrowest. */
const WIDEST_ROAD_CHECKS = ['use-condition', 'access'];

/**
 * Up to 3 changes to the input. A change stays if the best design passes with it and either it
 * fixes a failing result or it adds floor area. Each one runs `run` on the changed input.
 */
export function whatIfs(
  input: EngineInput,
  best: Design,
  plotAreaM2: number,
  run: (i: EngineInput) => EngineResult,
): WhatIf[] {
  const tries: Omit<WhatIf, 'gainM2' | 'passes'>[] = [];
  const relevant = [...best.checks.filter((c) => !c.pass).map((c) => c.id), best.bindingCheckId];
  const widest = relevant.some((id) => id && WIDEST_ROAD_CHECKS.includes(id));
  const onWater = (edge: number) => input.waterEdges?.some((w) => w.edge === edge);
  const target = input.frontages.reduce<EngineInput['frontages'][number] | null>(
    (a, f) =>
      onWater(f.edge) ? a : !a || (widest ? f.widthM > a.widthM : f.widthM < a.widthM) ? f : a,
    null,
  );
  // A failing use condition names the road width it needs, so skip the widths below it.
  const needM = best.checks.find((c) => !c.pass && c.id === 'use-condition')?.limit ?? 0;
  const wider = target && ROADS.find((r) => r > target.widthM + 1e-6 && r >= needM);
  if (target && wider)
    tries.push({
      id: 'road',
      label: `If the road were ${wider} m wide (now ${num(target.widthM, 1)} m)`,
      apply: {
        frontages: input.frontages.map((f) =>
          f === target ? { ...f, widthM: wider, widthSrc: 'user' as const } : f,
        ),
      },
    });
  const bonus = (id: string, amount: number, label: string) => {
    if (input.bonuses.some((b) => b.id === id && b.amount >= amount)) return;
    tries.push({
      id: `bonus-${id}`,
      label,
      apply: { bonuses: [...input.bonuses.filter((b) => b.id !== id), { id, amount }] },
    });
  };
  bonus('energy', 4, 'Use the energy-saving FAR bonus, level 4 (up to +20%)');
  const tank = Math.ceil((2 * plotAreaM2) / 50);
  bonus('rain-tank', tank, `Use the rain tank FAR bonus with ${tank} m³ (up to +10%)`);

  const score = (d: Design | null) => (d?.pass ? 1 : 0);
  return tries
    .flatMap((t) => {
      const next = bestDesign(run({ ...input, ...t.apply }).designs);
      if (!next?.pass) return [];
      const passes = score(next) > score(best);
      // The same figure the cards show, so the gain matches the result after Apply.
      const gainM2 = Math.round(next.metrics.gfaM2 - best.metrics.gfaM2);
      return passes || gainM2 > 0 ? [{ ...t, gainM2, passes }] : [];
    })
    .sort((a, b) => Number(b.passes) - Number(a.passes) || b.gainM2 - a.gainM2)
    .slice(0, 3);
}
