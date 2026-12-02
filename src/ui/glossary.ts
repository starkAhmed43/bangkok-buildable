/** The floor area ratio in plain words. */
export const FAR_HINT =
  'Floor area ratio: total floor area divided by plot area. A limit of 8 : 1 means the floor area may be up to 8 times the plot area.';

/** One-line meanings for rule terms, matched on the start of the rule id. */
const MEANINGS: [string, string][] = [
  ['far-cap', 'The national upper limit on total floor area for high-rise buildings.'],
  ['far', FAR_HINT],
  ['osr', 'Open space divided by total floor area.'],
  ['pervious', 'Ground that lets water soak in and holds plants.'],
  ['parking', 'The number of car stalls a building must provide.'],
  ['open', 'Land that stays free of buildings.'],
  ['setback', 'The distance a building keeps back from the road.'],
  ['height-plane', 'Height at any point is at most twice its distance to the far road edge.'],
  ['side-rear', 'The gap a low building keeps from the side and rear plot lines.'],
  ['all-round', 'A clear gap on every side of the building.'],
  ['clearance', 'A clear strip round a high-rise building, above and below ground.'],
  ['access', 'The road frontage a high-rise building needs to reach the road.'],
  ['use', 'The road width or rail distance this use needs.'],
];

export const meaningOf = (ruleId: string) =>
  MEANINGS.find(([prefix]) => ruleId.startsWith(prefix))?.[1];
