import type { RulePlane } from '../types';

/** What the panel points at on the map. */
export interface Hover {
  /** Plot edge number, counted from 0. */
  edge?: number;
  /** The edge or the plane is water, not road. */
  water?: boolean;
  /** Ids of rule planes to show. An id with no plane is skipped when drawing. */
  planes: string[];
  /** Index of an envelope slice. */
  slice?: number;
}

/** A road or water edge, with its setback plane. Water and road setback planes share the id `setback-<i>`. */
export const edgeHover = (edge: number, water: boolean): Hover => ({
  edge,
  water,
  planes: [`setback-${edge}`],
});

/** The planes behind a rule row. Rows with no plane give an empty list. */
export function planesForRule(ruleId: string, planes: RulePlane[]): string[] {
  const ids = ruleId.startsWith('water-')
    ? [`setback-${ruleId.slice('water-'.length)}`]
    : ruleId === 'height-plane'
      ? planes.filter((p) => p.kind === 'height').map((p) => p.id)
      : [ruleId]; // setback-<i> and clearance share the plane id
  return ids.filter((id) => planes.some((p) => p.id === id));
}

/** A hover for a rule row, or null when the row has no plane. A setback row also marks its edge. */
export function ruleHover(ruleId: string, planes: RulePlane[]): Hover | null {
  const planeIds = planesForRule(ruleId, planes);
  if (!planeIds.length) return null;
  const edge = /^(?:setback|water)-(\d+)$/.exec(ruleId)?.[1];
  return {
    planes: planeIds,
    water: ruleId.startsWith('water-'),
    ...(edge && { edge: Number(edge) }),
  };
}

/** Text for the `data-highlight` test signal on the map. */
export const describeHover = (h: Hover | null): string | undefined =>
  h
    ? [
        h.edge !== undefined && `edge=${h.edge}`,
        h.water && 'water',
        h.planes.length > 0 && `planes=${h.planes.join(',')}`,
        h.slice !== undefined && `slice=${h.slice}`,
      ]
        .filter(Boolean)
        .join(' ')
    : undefined;
