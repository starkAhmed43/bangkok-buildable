import type { BuildingType, LngLat } from '../types';

export interface SamplePlot {
  id: string;
  name: string;
  description: string;
  plot: LngLat[];
  buildingType: BuildingType;
}

/**
 * Three hypothetical plots. They are illustrations traced from the map data, not real parcels.
 * scripts/samples/pick_samples.py finds them. src/engine/golden.test.ts checks their results.
 */
export const SAMPLE_PLOTS: SamplePlot[] = [
  {
    id: 'sukhumvit-corner',
    name: 'Sukhumvit corner near BTS',
    description:
      'A corner plot on Sukhumvit Road and a soi, close to a BTS station. It shows the station bonus and the use rules.',
    plot: [
      [100.567206, 13.732082],
      [100.566979, 13.732238],
      [100.566495, 13.731633],
      [100.566722, 13.731476],
    ],
    buildingType: 'mixed',
  },
  {
    id: 'narrow-soi',
    name: 'Narrow soi',
    description:
      'A plot on a narrow soi, about 6 m wide. It shows how the road setback and the height plane keep the building low.',
    plot: [
      [100.546158, 13.718998],
      [100.545845, 13.71873],
      [100.545693, 13.7189],
      [100.546006, 13.719168],
    ],
    buildingType: 'condo',
  },
  {
    id: 'odd-shape-north',
    name: 'Odd-shaped plot, north',
    description:
      'An irregular plot with a concave corner in the northern ย.10 area. It shows how rows of houses fit a plot that is not a rectangle.',
    plot: [
      [100.551372, 13.796926],
      [100.551352, 13.796294],
      [100.551488, 13.796235],
      [100.551637, 13.796538],
      [100.551515, 13.796637],
      [100.551581, 13.796965],
    ],
    buildingType: 'townhouse',
  },
];
