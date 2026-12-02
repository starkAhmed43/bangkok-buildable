import {
  EXTRA_LARGE_M2,
  FAR_CAP,
  FAR_CLAUSE,
  floorHeights,
  HIGH_RISE_M,
  isResidential,
  OPEN_SPACE_LARGEST_FLOOR_PCT,
  OPEN_SPACE_PLOT_PCT,
  OSR_CLAUSE,
} from '../rules/y10';
import type { Check, EngineInput, EngineResult, FloorSlice, LngLat } from '../types';
import { area, centroid, normalizeRing, scaleAbout, toLocal } from './geo';
import { toRai } from './units';

const EPS = 1e-6;

function check(
  id: string,
  label: string,
  value: number,
  limit: number,
  unit: string,
  clause: string,
  max: boolean,
): Check {
  const margin = max ? limit - value : value - limit;
  return { id, label, value, limit, unit, pass: margin >= -EPS, margin, clause };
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

export function compute(input: EngineInput): EngineResult {
  const { plot, zone, buildingType } = input;
  const open =
    plot.length > 1 && plot[0][0] === plot.at(-1)![0] && plot[0][1] === plot.at(-1)![1]
      ? plot.slice(0, -1)
      : plot;
  const origin: LngLat = [
    open.reduce((s, p) => s + p[0], 0) / open.length,
    open.reduce((s, p) => s + p[1], 0) / open.length,
  ];
  const ring = normalizeRing(toLocal(origin, open));
  const plotAreaM2 = area(ring);
  const residential = isResidential(buildingType);

  const base = { requestId: input.requestId, origin, plotAreaM2, plotRai: toRai(plotAreaM2) };
  const preview = zone.zone !== 'ย.10' ? ['Only ย.10 is verified. Other zones are a preview.'] : [];

  if (zone.far <= 0) {
    return {
      ...base,
      maxFloorAreaM2: 0,
      minOpenSpaceM2: 0,
      maxHeightM: 0,
      maxFloors: 0,
      envelope: [],
      checks: [
        {
          id: 'building-rights',
          label: 'Building rights',
          value: 0,
          limit: 0,
          unit: '',
          pass: false,
          margin: 0,
          clause: FAR_CLAUSE,
          note: 'This zone allows no private building under the plan.',
        },
      ],
      notes: preview,
    };
  }

  const far = Math.min(zone.far, FAR_CAP.value);
  const maxFloorAreaM2 = far * plotAreaM2;
  const plotRule = residential
    ? OPEN_SPACE_PLOT_PCT.residential
    : OPEN_SPACE_PLOT_PCT.nonResidential;
  const plotPct = plotRule.value;
  const osrM2 = (zone.osrPct / 100) * maxFloorAreaM2;
  const minOpenSpaceM2 = Math.max(osrM2, (plotPct / 100) * plotAreaM2);
  const footprintM2 = plotAreaM2 - minOpenSpaceM2;

  const footprint = scaleAbout(ring, centroid(ring), Math.sqrt(footprintM2 / plotAreaM2));
  const maxFloors = Math.ceil(maxFloorAreaM2 / footprintM2 - 1e-9);
  const heights = floorHeights(buildingType, maxFloors);
  let z = 0;
  const envelope: FloorSlice[] = heights.map((h) => {
    const slice = { z0: z, z1: z + h, rings: [footprint] };
    z += h;
    return slice;
  });
  const maxHeightM = z;

  // The last floor may be partial, so usable floor area stops at the FAR limit.
  const floorAreaM2 = Math.min(maxFloors * footprintM2, maxFloorAreaM2);
  const openM2 = plotAreaM2 - footprintM2;
  const checks = [
    check('far', 'Floor area ratio', floorAreaM2 / plotAreaM2, far, '', FAR_CLAUSE, true),
    check(
      'osr',
      'Open space ratio',
      (openM2 / floorAreaM2) * 100,
      zone.osrPct,
      '%',
      OSR_CLAUSE,
      false,
    ),
    check(
      'open-plot',
      'Open space on plot',
      (openM2 / plotAreaM2) * 100,
      plotPct,
      '%',
      plotRule.clause,
      false,
    ),
  ];
  if (residential) checks.push(openSpaceLargestFloorCheck(openM2, footprintM2));

  const notes = [
    'Slice 1 uses the FAR limit only. The footprint is the plot shrunk toward its centre. It is a placeholder until setbacks arrive in slice 2.',
    'Not yet applied: road and boundary setbacks, height plane, road width rules, FAR bonus.',
  ];
  if (maxHeightM >= HIGH_RISE_M.value)
    notes.push('The building is high-rise (23 m or more). MR 33 rules apply from slice 2.');
  if (floorAreaM2 >= EXTRA_LARGE_M2.value)
    notes.push('The building is extra-large (10,000 m² or more). MR 33 rules apply from slice 2.');
  notes.push(...preview);

  return {
    ...base,
    maxFloorAreaM2,
    minOpenSpaceM2,
    maxHeightM,
    maxFloors,
    envelope,
    checks,
    notes,
  };
}
